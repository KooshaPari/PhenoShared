package space.phenotype.pose

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMetadataRetriever
import android.os.Build
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import io.flutter.plugin.common.BinaryMessenger
import io.flutter.plugin.common.MethodChannel
import io.flutter.plugin.common.StandardMethodCodec
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import java.nio.ByteBuffer
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.abs

/** Actual production RecapRenderer, encoder, muxer, extractor and frame decoder.
 * Inputs are generated geometry only. This test cannot pass without Android.
 */
@RunWith(AndroidJUnit4::class)
class RecapRendererSmokeTest {
    @Test(timeout=240_000L)
    fun actualSegmentsHaveCorrectSamplesTimestampsAndOrientation() {
        val instrumentation=InstrumentationRegistry.getInstrumentation()
        val context=instrumentation.targetContext
        val directory=File(context.filesDir,"renderer-runtime").apply{mkdirs()}
        val fixture=File(directory,"four-corners.png")
        writeFixture(fixture)
        val referenceFixture=File(directory,"reference-corners.png")
        val photoFixture=File(directory,"photo-corners.png")
        writeFixture(referenceFixture,sourcePalette("reference"))
        writeFixture(photoFixture,sourcePalette("final"))
        val receipt=JSONObject().put("status","RUNNING")
            .put("fixture","three generated 720x1280 four-quadrant PNGs with distinct source-role palettes; no user photos")
            .put("sourceRoles",JSONObject().put("spin","wheel").put("reference","reference").put("final","photo"))
            .put("sdk",Build.VERSION.SDK_INT).put("device",Build.MODEL).put("hardware",Build.HARDWARE)
        val segments=JSONArray();receipt.put("segments",segments)
        val receiptFile=File(directory,"receipt.json")
        receiptFile.writeText(receipt.toString(2))
        val renderer=RecapRenderer(MethodChannel(NoopMessenger(),"renderer-smoke"))
        try {
            val cases=listOf(Triple("spin",61,20),Triple("reference",31,12),Triple("final",62,20))
            for((name,expectedFrames,markerFrame) in cases){
                val output=File(directory,"$name.mp4")
                val latch=CountDownLatch(1)
                val outcome=AtomicReference<String?>(null)
                instrumentation.runOnMainSync {
                    renderer.render(mapOf("wheel" to fixture.path,"reference" to referenceFixture.path,"photo" to photoFixture.path,
                        "output" to output.path,"start" to 0.0,"travel" to 0.0,"target" to 0.0,
                        "style" to "snap","segment" to name),object:MethodChannel.Result {
                        override fun success(result:Any?){outcome.set(if(result==output.path)"OK" else "Unexpected output: $result");latch.countDown()}
                        override fun error(code:String,message:String?,details:Any?){outcome.set("$code: $message");latch.countDown()}
                        override fun notImplemented(){outcome.set("notImplemented");latch.countDown()}
                    })
                }
                assertTrue("$name callback deadline",latch.await(70,TimeUnit.SECONDS))
                assertEquals("$name encoder result","OK",outcome.get())
                assertTrue("$name output missing",output.isFile&&output.length()>0)
                val measurements=measure(output,expectedFrames)
                measurements.put("segment",name)
                measurements.put("decodedMarkerFrame",markerFrame)
                measurements.put("decodedCorners",checkCorners(output,name,markerFrame))
                measurements.put("decodedTemporalFrames",checkTemporalFrames(output,name))
                segments.put(measurements);receiptFile.writeText(receipt.toString(2))
            }
            receipt.put("status","PASS")
        }catch(error:Throwable){
            receipt.put("status","FAIL").put("error",error.toString())
            throw error
        }finally{
            instrumentation.runOnMainSync{renderer.cancel()}
            receiptFile.writeText(receipt.toString(2))
        }
    }

    @Test(timeout=150_000L)
    fun cancelledJobCannotReviveOrPublishIntoNewJob(){
        val instrumentation=InstrumentationRegistry.getInstrumentation()
        val directory=File(instrumentation.targetContext.filesDir,"renderer-runtime").apply{mkdirs()}
        val fixture=File(directory,"cancellation-fixture.png");writeFixture(fixture)
        val cancellationTriggered=AtomicBoolean(false)
        val submittedProgress=AtomicReference<Double?>(null)
        val activeEncoderWitness=AtomicReference<JSONObject?>(null)
        lateinit var renderer:RecapRenderer
        lateinit var launchReplacement:()->Unit
        val messenger=NoopMessenger { method,value ->
            val progress=(value as? Number)?.toDouble()
            if(method=="recapProgress" && progress!=null && progress.isFinite() && progress>=0.0 && progress<1.0 && !cancellationTriggered.get()) {
                // A queued progress message alone can arrive after all encoding.
                // Require a simultaneous worker-stack witness of frame drawing or
                // EGL submission before triggering cancellation. No witness means
                // try a later progress event; completion without one must fail.
                val witness=Thread.getAllStackTraces().entries.firstOrNull { entry ->
                    entry.value.any { it.className=="space.phenotype.pose.RecapRenderer" && it.methodName=="encode" } &&
                        entry.value.any {
                            (it.className=="space.phenotype.pose.RecapRenderer" && it.methodName=="drawFrame") ||
                                (it.className=="space.phenotype.pose.EncoderBitmapInput" && it.methodName=="submit")
                        }
                }
                if(witness!=null && cancellationTriggered.compareAndSet(false,true)) {
                    val stack=JSONArray()
                    witness.value.forEach{stack.put(it.toString())}
                    activeEncoderWitness.set(JSONObject().put("thread",witness.key.name)
                        .put("progress",progress).put("stack",stack)
                        .put("observedAtNanos",System.nanoTime()))
                    submittedProgress.set(progress)
                    renderer.cancel()
                    launchReplacement()
                }
            }
        }
        renderer=RecapRenderer(MethodChannel(messenger,"renderer-cancel-smoke"))
        val oldOutput=File(directory,"cancelled-old.mp4");val newOutput=File(directory,"after-cancel.mp4")
        val oldOutcome=AtomicReference<String?>(null);val newOutcome=AtomicReference<String?>(null)
        val latch=CountDownLatch(2)
        val oldSettled=CountDownLatch(1)
        fun arguments(output:File)=mapOf("wheel" to fixture.path,"reference" to fixture.path,"photo" to fixture.path,
            "output" to output.path,"start" to 0.0,"travel" to 0.0,"target" to 0.0,"style" to "snap","segment" to "spin")
        fun reply(outcome:AtomicReference<String?>,output:File)=object:MethodChannel.Result {
            override fun success(result:Any?){outcome.set(if(result==output.path)"OK" else "Wrong path");if(outcome===oldOutcome)oldSettled.countDown();latch.countDown()}
            override fun error(code:String,message:String?,details:Any?){outcome.set(code);if(outcome===oldOutcome)oldSettled.countDown();latch.countDown()}
            override fun notImplemented(){outcome.set("notImplemented");if(outcome===oldOutcome)oldSettled.countDown();latch.countDown()}
        }
        launchReplacement={renderer.render(arguments(newOutput),reply(newOutcome,newOutput))}
        val receipt=JSONObject().put("status","RUNNING")
        val receiptFile=File(directory,"cancellation-receipt.json")
        receiptFile.writeText(receipt.toString(2))
        try {
            instrumentation.runOnMainSync{
                renderer.render(arguments(oldOutput),reply(oldOutcome,oldOutput))
            }
            // Progress is posted only after production EGL submission and drain.
            // Start the replacement in that same main-thread observer immediately
            // after cancellation, while the old encoder may still be cleaning up.
            assertTrue("Old render callback deadline",oldSettled.await(60,TimeUnit.SECONDS))
            assertTrue("Cancellation requires an observed active encode/draw-or-submit worker stack; queued progress alone is insufficient",cancellationTriggered.get())
            assertNotNull("Active encoder stack evidence missing",activeEncoderWitness.get())
            assertTrue("Both render callers must settle",latch.await(60,TimeUnit.SECONDS))
            assertEquals("Old render must stay cancelled","RECAP_CANCELLED",oldOutcome.get())
            assertEquals("New render must complete","OK",newOutcome.get())
            assertFalse("Cancelled output must be removed",oldOutput.exists())
            receipt.put("cancellationTrigger","production recapProgress after EGL submission")
                .put("submittedProgress",submittedProgress.get())
                .put("activeEncoderWitness",activeEncoderWitness.get())
                .put("witnessLimitation","Worker can advance between stack observation and cancel; does not prove blocked-driver cancellation")
                .put("replacementTrigger","same progress callback immediately after cancel; no old-completion wait")
            receipt.put("newVideo",measure(newOutput,61))
            receipt.put("newCorners",checkCorners(newOutput,"spin",20))
            receipt.put("newTemporalFrames",checkTemporalFrames(newOutput,"spin"))
            // Repeat after decoding the successor, so a late old publication or
            // callback observed during those checks cannot escape the assertions.
            assertEquals("Old render must remain cancelled after successor validation","RECAP_CANCELLED",oldOutcome.get())
            assertFalse("Cancelled output must remain absent after successor validation",oldOutput.exists())
            receipt.put("oldResult",oldOutcome.get()).put("newResult",newOutcome.get()).put("status","PASS")
        }catch(error:Throwable){receipt.put("status","FAIL").put("error",error.toString());throw error}
        finally{
            // Preserve the observed witness and callback state even when a
            // deadline or successor assertion fails; failure evidence matters.
            receipt.put("cancellationTriggered",cancellationTriggered.get())
                .put("submittedProgress",submittedProgress.get() ?: JSONObject.NULL)
                .put("activeEncoderWitness",activeEncoderWitness.get() ?: JSONObject.NULL)
                .put("oldResult",oldOutcome.get() ?: JSONObject.NULL)
                .put("newResult",newOutcome.get() ?: JSONObject.NULL)
                .put("remainingCallbacks",latch.count)
                .put("oldOutputPresentAtCleanup",oldOutput.exists())
                .put("witnessLimitation","Worker can advance between stack observation and cancel; does not prove blocked-driver cancellation")
            instrumentation.runOnMainSync{renderer.cancel()}
            receiptFile.writeText(receipt.toString(2))
        }
    }

    // Each role has a different quadrant permutation, so substituting another
    // source fails decoded-pixel checks as well as an orientation regression.
    private fun sourcePalette(segment:String):List<Int> = when(segment){
        "spin"->listOf(Color.RED,Color.GREEN,Color.BLUE,Color.YELLOW)
        "reference"->listOf(Color.RED,Color.BLUE,Color.YELLOW,Color.GREEN)
        "final"->listOf(Color.RED,Color.GREEN,Color.YELLOW,Color.BLUE)
        else->throw IllegalArgumentException("Unknown segment: $segment")
    }

    private fun writeFixture(file:File,palette:List<Int> = sourcePalette("spin")){
        val bitmap=Bitmap.createBitmap(720,1280,Bitmap.Config.ARGB_8888)
        try {
            val canvas=Canvas(bitmap)
            val paint=Paint()
            val rectangles=listOf(floatArrayOf(0f,0f,360f,640f),floatArrayOf(360f,0f,720f,640f),
                floatArrayOf(0f,640f,360f,1280f),floatArrayOf(360f,640f,720f,1280f))
            for((rectangle,color) in rectangles.zip(palette)){
                paint.color=color;canvas.drawRect(rectangle[0],rectangle[1],rectangle[2],rectangle[3],paint)
            }
            file.outputStream().use{assertTrue(bitmap.compress(Bitmap.CompressFormat.PNG,100,it))}
        }finally{bitmap.recycle()}
    }

    private fun measure(file:File,expectedFrames:Int):JSONObject {
        val extractor=MediaExtractor()
        try {
            extractor.setDataSource(file.path)
            var track=-1
            for(index in 0 until extractor.trackCount){
                val mime=extractor.getTrackFormat(index).getString(MediaFormat.KEY_MIME)?:""
                assertFalse("Unexpected audio track",mime.startsWith("audio/"))
                if(mime.startsWith("video/")){assertEquals("One video track expected",-1,track);track=index}
            }
            assertTrue("No video track",track>=0)
            val format=extractor.getTrackFormat(track)
            assertEquals("video/avc",format.getString(MediaFormat.KEY_MIME))
            assertEquals(720,format.getInteger(MediaFormat.KEY_WIDTH));assertEquals(1280,format.getInteger(MediaFormat.KEY_HEIGHT))
            extractor.selectTrack(track)
            val timestamps=mutableListOf<Long>()
            while(extractor.sampleTime>=0){timestamps.add(extractor.sampleTime);if(!extractor.advance())break}
            assertEquals("Encoded sample count",expectedFrames,timestamps.size)
            assertEquals("Zero origin",0L,timestamps.first())
            for((index,time) in timestamps.withIndex()){
                if(index>0)assertTrue("Monotonic PTS at $index",time>timestamps[index-1])
                val expected=index*1_000_000L/24
                assertTrue("24fps PTS at $index: $time vs $expected",abs(time-expected)<=2L)
            }
            return JSONObject().put("width",720).put("height",1280).put("mime","video/avc")
                .put("actualSampleCount",timestamps.size).put("ptsUs",JSONArray(timestamps))
                .put("zeroOrigin",true).put("monotonic24fps",true).put("audioTracks",0)
        }finally{extractor.release()}
    }

    private fun checkCorners(file:File,segment:String,frameIndex:Int):JSONArray {
        val retriever=MediaMetadataRetriever()
        try {
            retriever.setDataSource(file.path)
            val bitmap=retriever.getFrameAtTime(frameIndex*1_000_000L/24,MediaMetadataRetriever.OPTION_CLOSEST)
                ?:throw AssertionError("Could not decode $segment marker frame")
            try {
                return checkBitmapCorners(bitmap,segment)
            }finally{bitmap.recycle()}
        }finally{retriever.release()}
    }

    // Local indices span early, middle and late scene content. Reference local
    // frame 0 is still the wheel (absolute 61/24 < 2.55), and indices >=25 enter
    // the ref/photo transition, so neither is mislabeled as a pure reference.
    private fun temporalFrames(segment:String):List<Int> = when(segment){
        "spin"->listOf(0,12,20,40,60)
        "reference"->listOf(1,6,12,18,24)
        "final"->listOf(0,12,20,40,61)
        else->throw IllegalArgumentException("Unknown segment: $segment")
    }

    private fun checkTemporalFrames(file:File,segment:String):JSONArray {
        val retriever=MediaMetadataRetriever()
        try {
            retriever.setDataSource(file.path)
            val result=JSONArray()
            for(frameIndex in temporalFrames(segment)){
                // API 28+ retrieves the requested stream frame by exact index.
                // Older supported devices use nearest-PTS selection; record that
                // limitation instead of claiming an exact decoded frame there.
                val selection=if(Build.VERSION.SDK_INT>=28)"exact-frame-index" else "nearest-requested-pts"
                val bitmap=if(Build.VERSION.SDK_INT>=28)retriever.getFrameAtIndex(frameIndex)
                    else retriever.getFrameAtTime(frameIndex*1_000_000L/24,MediaMetadataRetriever.OPTION_CLOSEST)
                if(bitmap==null)throw AssertionError("Could not decode $segment temporal frame $frameIndex")
                try {
                    result.put(JSONObject().put("requestedLocalFrame",frameIndex)
                        .put("requestedPtsUs",frameIndex*1_000_000L/24)
                        .put("selection",selection).put("corners",checkBitmapCorners(bitmap,segment)))
                }finally{bitmap.recycle()}
            }
            return result
        }finally{retriever.release()}
    }

    private fun checkBitmapCorners(bitmap:Bitmap,segment:String):JSONArray {
                assertEquals(720,bitmap.width);assertEquals(1280,bitmap.height)
                // Wheel is contained in its 560px square; other scenes use a
                // large portrait image. Points avoid captions and overlays.
                val points=if(segment=="spin")listOf(260 to 440,460 to 440,260 to 760,460 to 760)
                    else listOf(200 to 300,530 to 300,200 to 900,530 to 900)
                val result=JSONArray()
                for((index,point) in points.withIndex()){
                    val rgb=bitmap.getPixel(point.first,point.second)
                    val red=Color.red(rgb);val green=Color.green(rgb);val blue=Color.blue(rgb)
                    val expectedColor=sourcePalette(segment)[index]
                    val valid=when(expectedColor){
                        Color.RED->red>60&&red>green*1.8&&red>blue*1.8
                        Color.GREEN->green>60&&green>red*1.8&&green>blue*1.8
                        Color.BLUE->blue>60&&blue>red*1.8&&blue>green*1.8
                        Color.YELLOW->red>60&&green>60&&blue<minOf(red,green)*.45
                        else->false
                    }
                    assertTrue("$segment corner $index source/orientation mismatch expected=$expectedColor RGB=$red,$green,$blue",valid)
                    result.put(JSONObject().put("x",point.first).put("y",point.second)
                        .put("expectedColorArgb",expectedColor).put("red",red).put("green",green).put("blue",blue))
                }
                return result
    }

    private class NoopMessenger(private val onMethod:((String,Any?)->Unit)?=null):BinaryMessenger {
        override fun send(channel:String,message:ByteBuffer?){
            if(message!=null && onMethod!=null) {
                val copy=message.duplicate().apply{flip()}
                val call=StandardMethodCodec.INSTANCE.decodeMethodCall(copy)
                onMethod.invoke(call.method,call.arguments)
            }
        }
        override fun send(channel:String,message:ByteBuffer?,callback:BinaryMessenger.BinaryReply?){send(channel,message);callback?.reply(null)}
        override fun setMessageHandler(channel:String,handler:BinaryMessenger.BinaryMessageHandler?){}
    }
}

