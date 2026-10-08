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
        val receipt=JSONObject().put("status","RUNNING")
            .put("fixture","generated 720x1280 four-quadrant PNG; no user photos")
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
                    renderer.render(mapOf("wheel" to fixture.path,"reference" to fixture.path,"photo" to fixture.path,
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

    @Test(timeout=120_000L)
    fun cancelledJobCannotReviveOrPublishIntoNewJob(){
        val instrumentation=InstrumentationRegistry.getInstrumentation()
        val directory=File(instrumentation.targetContext.filesDir,"renderer-runtime").apply{mkdirs()}
        val fixture=File(directory,"cancellation-fixture.png");writeFixture(fixture)
        val renderer=RecapRenderer(MethodChannel(NoopMessenger(),"renderer-cancel-smoke"))
        val oldOutput=File(directory,"cancelled-old.mp4");val newOutput=File(directory,"after-cancel.mp4")
        val oldOutcome=AtomicReference<String?>(null);val newOutcome=AtomicReference<String?>(null)
        val latch=CountDownLatch(2)
        fun arguments(output:File)=mapOf("wheel" to fixture.path,"reference" to fixture.path,"photo" to fixture.path,
            "output" to output.path,"start" to 0.0,"travel" to 0.0,"target" to 0.0,"style" to "snap","segment" to "spin")
        fun reply(outcome:AtomicReference<String?>,output:File)=object:MethodChannel.Result {
            override fun success(result:Any?){outcome.set(if(result==output.path)"OK" else "Wrong path");latch.countDown()}
            override fun error(code:String,message:String?,details:Any?){outcome.set(code);latch.countDown()}
            override fun notImplemented(){outcome.set("notImplemented");latch.countDown()}
        }
        val receipt=JSONObject().put("status","RUNNING")
        val receiptFile=File(directory,"cancellation-receipt.json")
        try {
            instrumentation.runOnMainSync{
                renderer.render(arguments(oldOutput),reply(oldOutcome,oldOutput))
                renderer.cancel()
                renderer.render(arguments(newOutput),reply(newOutcome,newOutput))
            }
            assertTrue("Both render callers must settle",latch.await(90,TimeUnit.SECONDS))
            assertEquals("Old render must stay cancelled","RECAP_CANCELLED",oldOutcome.get())
            assertEquals("New render must complete","OK",newOutcome.get())
            assertFalse("Cancelled output must be removed",oldOutput.exists())
            receipt.put("newVideo",measure(newOutput,61))
            receipt.put("newCorners",checkCorners(newOutput,"spin",20))
            receipt.put("oldResult",oldOutcome.get()).put("newResult",newOutcome.get()).put("status","PASS")
        }catch(error:Throwable){receipt.put("status","FAIL").put("error",error.toString());throw error}
        finally{instrumentation.runOnMainSync{renderer.cancel()};receiptFile.writeText(receipt.toString(2))}
    }

    private fun writeFixture(file:File){
        val bitmap=Bitmap.createBitmap(720,1280,Bitmap.Config.ARGB_8888)
        try {
            val canvas=Canvas(bitmap)
            val paint=Paint()
            for((rectangle,color) in listOf(
                Pair(floatArrayOf(0f,0f,360f,640f),Color.RED),Pair(floatArrayOf(360f,0f,720f,640f),Color.GREEN),
                Pair(floatArrayOf(0f,640f,360f,1280f),Color.BLUE),Pair(floatArrayOf(360f,640f,720f,1280f),Color.YELLOW))){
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
                assertEquals(720,bitmap.width);assertEquals(1280,bitmap.height)
                // Wheel is contained in its 560px square; other scenes use a
                // large portrait image. Points avoid captions and overlays.
                val points=if(segment=="spin")listOf(260 to 440,460 to 440,260 to 760,460 to 760)
                    else listOf(200 to 300,530 to 300,200 to 900,530 to 900)
                val result=JSONArray()
                for((index,point) in points.withIndex()){
                    val rgb=bitmap.getPixel(point.first,point.second)
                    val red=Color.red(rgb);val green=Color.green(rgb);val blue=Color.blue(rgb)
                    val valid=when(index){
                        0->red>60&&red>green*1.8&&red>blue*1.8
                        1->green>60&&green>red*1.8&&green>blue*1.8
                        2->blue>60&&blue>red*1.8&&blue>green*1.8
                        else->red>60&&green>60&&blue<minOf(red,green)*.45
                    }
                    assertTrue("$segment corner $index orientation/color mismatch RGB=$red,$green,$blue",valid)
                    result.put(JSONObject().put("x",point.first).put("y",point.second)
                        .put("red",red).put("green",green).put("blue",blue))
                }
                return result
            }finally{bitmap.recycle()}
        }finally{retriever.release()}
    }

    private class NoopMessenger:BinaryMessenger {
        override fun send(channel:String,message:ByteBuffer?){}
        override fun send(channel:String,message:ByteBuffer?,callback:BinaryMessenger.BinaryReply?){callback?.reply(null)}
        override fun setMessageHandler(channel:String,handler:BinaryMessenger.BinaryMessageHandler?){}
    }
}
