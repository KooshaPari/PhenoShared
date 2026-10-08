package space.phenotype.pose

import android.graphics.*
import android.media.*
import android.os.Handler
import android.os.Looper
import android.view.Surface
import android.opengl.EGL14
import android.opengl.EGLExt
import android.opengl.GLES20
import android.opengl.GLUtils
import java.nio.ByteBuffer
import java.nio.ByteOrder
import io.flutter.plugin.common.MethodChannel
import java.io.File
import java.util.concurrent.atomic.AtomicLong
import kotlin.math.*

class RecapRenderer(private val channel: MethodChannel) {
    private val generation = AtomicLong(0)
    private val publicationLock=Any()
    private fun owns(token:Long)=generation.get()==token
    fun cancel() { synchronized(publicationLock){generation.incrementAndGet()} }

    private fun validateAngles(start:Double,travel:Double) {
        require(start.isFinite()&&travel.isFinite()&&(start+travel).isFinite()){
            "Recap angles and their endpoint must be finite"
        }
    }

    private fun rotationDegrees(start:Double,travel:Double,progress:Float):Float {
        // Reduce radians before converting to Float degrees: a finite Double
        // angle can otherwise overflow the Canvas rotation representation.
        val radians=start+travel*progress.toDouble()
        return ((radians%(2.0*Math.PI))*180.0/Math.PI).toFloat()
    }

    private fun destinationFor(output:String,inputs:List<String>):File {
        val destination=File(output).canonicalFile
        require(inputs.none{File(it).canonicalFile==destination}){
            "Recap output must not replace an original source image"
        }
        return destination
    }

    // Cancellation and publication share one lock: a cancelled older job can
    // remove only its unique stage, never a successor's published destination.
    private fun publishStage(stage:File,destination:File,token:Long):Boolean=synchronized(publicationLock){
        if(!owns(token)){stage.delete();false}
        else{
            check(stage.isFile&&stage.length()>0){"Encoder stage is missing or empty"}
            check(stage.renameTo(destination)){"Could not publish recap output"}
            true
        }
    }

    fun render(args: Map<String, Any?>, reply: MethodChannel.Result) {
        val token=synchronized(publicationLock){generation.incrementAndGet()}
        Thread {
            var ownedStage:File?=null
            try {
                val wheel = required(args, "wheel")
                val reference = required(args, "reference")
                val photo = required(args, "photo")
                val output = required(args, "output")
                val destination=destinationFor(output,listOf(wheel,reference,photo))
                val start = (args["start"] as? Number)?.toDouble() ?: 0.0
                val travel = (args["travel"] as? Number)?.toDouble() ?: (Math.PI * 10)
                validateAngles(start,travel)
                val stage=File.createTempFile(".pose-recap-$token-",".mp4",destination.parentFile)
                ownedStage=stage
                val style = args["style"] as? String ?: "snap"
                val segment = args["segment"] as? String ?: "full"
                encode(wheel, reference, photo, stage.path, start, travel, style, segment, token)
                main {
                    try{
                        if(publishStage(stage,destination,token)){
                            channel.invokeMethod("recapProgress",1.0)
                            reply.success(output)
                        }
                        else reply.error("RECAP_CANCELLED", "Video export superseded. The photo was not changed.", null)
                    }catch(error:Exception){
                        reply.error("RECAP",error.message?:"Video publication failed",null)
                    }finally{
                        stage.delete()
                    }
                }
            } catch (e: java.util.concurrent.CancellationException) {
                ownedStage?.delete()
                main { reply.error("RECAP_CANCELLED", "Video export cancelled. The photo was not changed.", null) }
            } catch (e: Exception) {
                ownedStage?.delete()
                main { reply.error("RECAP", e.message ?: "Video export failed", null) }
            }
        }.start()
    }

    private fun required(args: Map<String, Any?>, key: String) =
        args[key] as? String ?: throw IllegalArgumentException("Missing $key")

    private fun main(block: () -> Unit) = Handler(Looper.getMainLooper()).post(block)

    private fun decode(path: String, maxSide: Int = 1800): Bitmap {
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(path, bounds)
        var sample = 1
        while (max(bounds.outWidth, bounds.outHeight) / sample > maxSide * 2) sample *= 2
        val opts = BitmapFactory.Options().apply {
            inSampleSize = sample
            inPreferredConfig = Bitmap.Config.ARGB_8888
        }
        val bitmap = BitmapFactory.decodeFile(path, opts)
            ?: throw IllegalArgumentException("Could not decode ${File(path).name}")
        if (max(bitmap.width, bitmap.height) <= maxSide) return orient(bitmap,path)
        val k = maxSide.toFloat() / max(bitmap.width, bitmap.height)
        try {
            val scaled = Bitmap.createScaledBitmap(bitmap, max(1, (bitmap.width*k).roundToInt()), max(1, (bitmap.height*k).roundToInt()), true)
            if (scaled !== bitmap) bitmap.recycle()
            return orient(scaled,path)
        } catch (e: Throwable) {
            bitmap.recycle()
            throw e
        }
    }

    // BitmapFactory returns stored pixels; camera/gallery JPEGs may describe
    // their displayed orientation only in EXIF. Transform decoded pixels, never
    // the unchanged original, before drawing any segment.
    private fun orient(bitmap:Bitmap,path:String):Bitmap {
        val orientation=try {
            ExifInterface(path).getAttributeInt(ExifInterface.TAG_ORIENTATION,ExifInterface.ORIENTATION_NORMAL)
        }catch(_:java.io.IOException){ExifInterface.ORIENTATION_NORMAL}
        val matrix=Matrix()
        when(orientation){
            ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> matrix.setScale(-1f,1f)
            ExifInterface.ORIENTATION_ROTATE_180 -> matrix.setRotate(180f)
            ExifInterface.ORIENTATION_FLIP_VERTICAL -> matrix.setScale(1f,-1f)
            ExifInterface.ORIENTATION_TRANSPOSE -> {matrix.setRotate(90f);matrix.postScale(-1f,1f)}
            ExifInterface.ORIENTATION_ROTATE_90 -> matrix.setRotate(90f)
            ExifInterface.ORIENTATION_TRANSVERSE -> {matrix.setRotate(90f);matrix.postScale(1f,-1f)}
            ExifInterface.ORIENTATION_ROTATE_270 -> matrix.setRotate(270f)
            else -> return bitmap
        }
        try {
            val corrected=Bitmap.createBitmap(bitmap,0,0,bitmap.width,bitmap.height,matrix,true)
            if(corrected!==bitmap)bitmap.recycle()
            return corrected
        }catch(error:Throwable){bitmap.recycle();throw error}
    }

    private fun palette(style: String): IntArray = when(style) {
        "editorial" -> intArrayOf(Color.rgb(246,241,230), Color.rgb(24,22,21), Color.rgb(189,63,51), Color.rgb(35,34,31))
        "chaos" -> intArrayOf(Color.rgb(18,10,26), Color.WHITE, Color.rgb(214,255,72), Color.rgb(255,73,179))
        else -> intArrayOf(Color.rgb(17,14,22), Color.WHITE, Color.rgb(218,177,247), Color.rgb(184,255,122))
    }

    private fun easeOut(t: Float): Float = 1f - (1f-t.coerceIn(0f,1f)).pow(4)
    private fun smooth(t: Float): Float { val x=t.coerceIn(0f,1f); return x*x*(3f-2f*x) }

    private fun drawContain(c: Canvas, bmp: Bitmap, box: RectF, paint: Paint, scale: Float = 1f) {
        val k = min(box.width()/bmp.width, box.height()/bmp.height)*scale
        val w=bmp.width*k; val h=bmp.height*k
        val dst=RectF(box.centerX()-w/2, box.centerY()-h/2, box.centerX()+w/2, box.centerY()+h/2)
        c.drawBitmap(bmp,null,dst,paint)
    }
    private fun drawCover(c: Canvas, bmp: Bitmap, box: RectF, paint: Paint, scale: Float = 1f) {
        val k = max(box.width()/bmp.width, box.height()/bmp.height)*scale
        val w=bmp.width*k; val h=bmp.height*k
        val dst=RectF(box.centerX()-w/2, box.centerY()-h/2, box.centerX()+w/2, box.centerY()+h/2)
        c.save(); c.clipRect(box); c.drawBitmap(bmp,null,dst,paint); c.restore()
    }
    private fun rounded(c: Canvas, rect: RectF, radius: Float, color: Int, alpha: Int = 255) {
        c.drawRoundRect(rect,radius,radius,Paint(Paint.ANTI_ALIAS_FLAG).apply{this.color=color;this.alpha=alpha})
    }
    private fun text(c: Canvas, value: String, x: Float, y: Float, size: Float, color: Int, align: Paint.Align = Paint.Align.LEFT, bold: Boolean = true, alpha: Int = 255) {
        c.drawText(value,x,y,Paint(Paint.ANTI_ALIAS_FLAG).apply{
            textSize=size;this.color=color;textAlign=align;this.alpha=alpha
            typeface=Typeface.create("sans-serif",if(bold)Typeface.BOLD else Typeface.NORMAL)
        })
    }
    private fun sticker(c: Canvas, value:String, cx:Float, cy:Float, colors:IntArray, rotation:Float=0f, scale:Float=1f){
        val p=Paint(Paint.ANTI_ALIAS_FLAG).apply{textSize=28f*scale;typeface=Typeface.create("sans-serif",Typeface.BOLD)}
        val w=p.measureText(value)+38f*scale;val h=54f*scale
        c.save();c.translate(cx,cy);c.rotate(rotation)
        rounded(c,RectF(-w/2,-h/2,w/2,h/2),18f*scale,colors[2])
        text(c,value,0f,10f*scale,28f*scale,colors[0],Paint.Align.CENTER,true)
        c.restore()
    }

    private fun drawFrame(canvas: Canvas, wheel:Bitmap, ref:Bitmap, photo:Bitmap, frame:Int, fps:Int, start:Double, travel:Double, style:String){
        val t=frame.toFloat()/fps
        val colors=palette(style); val w=canvas.width.toFloat();val h=canvas.height.toFloat()
        canvas.drawColor(colors[0])
        val imagePaint=Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
        val bg=Paint(Paint.ANTI_ALIAS_FLAG).apply{color=colors[2];alpha=18}
        for(i in 0..5){
            val yy=((i*260f + t*95f)%1500f)-100f
            canvas.drawRoundRect(RectF(-80f,yy,w+80f,yy+70f),35f,35f,bg)
        }

        if(t < 2.55f){
            val p=(t/2.55f).coerceIn(0f,1f)
            text(canvas,"POSE ROULETTE",42f,78f,24f,colors[1],bold=true,alpha=185)
            text(canvas,if(style=="chaos")"WHO GETS PICKED?" else "SPIN / MATCH / SHOOT",42f,116f,15f,colors[1],bold=false,alpha=120)
            val cx=w/2;val cy=h*.48f;val size=560f
            for(g in 3 downTo 1){
                val gp=max(0f,p-g*.012f)
                val a=rotationDegrees(start,travel,easeOut(gp))
                canvas.save();canvas.translate(cx,cy);canvas.rotate(a)
                imagePaint.alpha=25
                drawContain(canvas,wheel,RectF(-size/2,-size/2,size/2,size/2),imagePaint)
                canvas.restore()
            }
            val a=rotationDegrees(start,travel,easeOut(p))
            val pulse=1f+.035f*sin(p*18f)
            canvas.save();canvas.translate(cx,cy);canvas.rotate(a);canvas.scale(pulse,pulse)
            imagePaint.alpha=255;drawContain(canvas,wheel,RectF(-size/2,-size/2,size/2,size/2),imagePaint);canvas.restore()
            val pointer=Path().apply{moveTo(cx,cy-size/2-8);lineTo(cx-24,cy-size/2-48);lineTo(cx+24,cy-size/2-48);close()}
            canvas.drawPath(pointer,Paint(Paint.ANTI_ALIAS_FLAG).apply{color=colors[3]})
            if(t>.35f) sticker(canvas,if(style=="editorial")"random is the brief" else "LET IT PICK",w/2,h*.82f,colors,-3f+sin(t*5f)*2f,.9f)
        } else if(t < 3.55f){
            val p=smooth((t-2.55f)/1f)
            if(t<2.68f) canvas.drawColor(Color.argb(((2.68f-t)/.13f*210).roundToInt().coerceIn(0,210),255,255,255))
            val box=RectF(58f,128f,w-58f,h-118f)
            val sc=.84f+.16f*p
            canvas.save();canvas.translate(w/2,h/2);canvas.scale(sc,sc);canvas.translate(-w/2,-h/2)
            rounded(canvas,RectF(box.left-10,box.top-10,box.right+10,box.bottom+10),34f,colors[1],35)
            drawContain(canvas,ref,box,imagePaint)
            canvas.restore()
            sticker(canvas,if(style=="editorial")"SELECTED" else "POSE LOCKED",w/2,112f,colors,if(style=="chaos")5f else -2f,1f)
            text(canvas,"match the shape, then make it yours",w/2,h-62f,18f,colors[1],Paint.Align.CENTER,false,190)
        } else if(t < 3.82f){
            val p=(t-3.55f)/.27f
            val shift=p*w*1.4f
            imagePaint.alpha=255
            drawCover(canvas,ref,RectF(-shift,0f,w-shift,h),imagePaint,1.03f)
            drawCover(canvas,photo,RectF(w-shift,0f,2*w-shift,h),imagePaint,1.02f)
            val streak=Paint().apply{color=colors[2];alpha=(120*(1-p)).roundToInt()}
            for(i in 0..4)canvas.drawRect(0f,h*(.13f+i*.17f),w, h*(.14f+i*.17f),streak)
        } else {
            val p=((t-3.82f)/(6.40f-3.82f)).coerceIn(0f,1f)
            val zoom=1f+.055f*smooth(p)
            imagePaint.alpha=255
            drawCover(canvas,photo,RectF(0f,0f,w,h),imagePaint,zoom)
            val shade=Paint().apply{shader=LinearGradient(0f,h*.55f,0f,h,Color.TRANSPARENT,Color.argb(175,0,0,0),Shader.TileMode.CLAMP)}
            canvas.drawRect(0f,h*.45f,w,h,shade)
            val pop=smooth(min(1f,p*5f))
            sticker(canvas,if(style=="editorial")"FINAL FRAME" else if(style=="chaos")"NAILED IT" else "SHOT ✓",126f,h-176f,colors,-4f,.82f+.18f*pop)
            text(canvas,"POSE ROULETTE",42f,h-76f,20f,Color.WHITE,bold=true,alpha=225)
            text(canvas,"spin → pose → photo",42f,h-43f,14f,Color.WHITE,bold=false,alpha=160)
            if(style=="chaos"){
                val spark=Paint(Paint.ANTI_ALIAS_FLAG).apply{color=colors[3]}
                for(i in 0..8){val xx=(w*.12f+i*73f)%w;val yy=(h*.16f+i*119f)%h;canvas.drawCircle(xx,yy,4f+(i%3)*2f,spark)}
            }
        }
    }

    private fun encode(wheelPath:String, referencePath:String, photoPath:String, output:String, start:Double, travel:Double, style:String, segment:String, token:Long){
        if(!owns(token))throw java.util.concurrent.CancellationException()
        val range = when(segment) {
            "full" -> 0 until 154
            "spin" -> 0 until 61
            "reference" -> 61 until 92
            "final" -> 92 until 154
            else -> throw IllegalArgumentException("Unknown recap segment")
        }
        var ownedWheel:Bitmap?=null;var ownedReference:Bitmap?=null;var ownedPhoto:Bitmap?=null
        var ownedCodec:MediaCodec?=null;var ownedSurface:Surface?=null;var ownedMuxer:MediaMuxer?=null
        var ownedInput:EncoderBitmapInput?=null
        var completed=false;var muxerStopped=false;var started=false
        try {
            File(output).delete()
            val wheel=decode(wheelPath,1000).also{ownedWheel=it}
            if(!owns(token))throw java.util.concurrent.CancellationException()
            val ref=decode(referencePath).also{ownedReference=it}
            if(!owns(token))throw java.util.concurrent.CancellationException()
            val photo=decode(photoPath).also{ownedPhoto=it}
            if(!owns(token))throw java.util.concurrent.CancellationException()
            val width=720;val height=1280;val fps=24;val frames=range.count()
            val format=MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC,width,height).apply{
                setInteger(MediaFormat.KEY_COLOR_FORMAT,MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface)
                setInteger(MediaFormat.KEY_BIT_RATE,4_500_000)
                setInteger(MediaFormat.KEY_FRAME_RATE,fps)
                setInteger(MediaFormat.KEY_I_FRAME_INTERVAL,1)
            }
            val codec=MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_VIDEO_AVC).also{ownedCodec=it}
            codec.configure(format,null,null,MediaCodec.CONFIGURE_FLAG_ENCODE)
            val surface:Surface=codec.createInputSurface().also{ownedSurface=it}
            val input=EncoderBitmapInput(surface,width,height).also{ownedInput=it}
            val muxer=MediaMuxer(output,MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4).also{ownedMuxer=it}
            val info=MediaCodec.BufferInfo();var track=-1;var eos=false
            var firstSampleUs:Long?=null;var previousSampleUs=-1L;var samples=0
            val encodeDeadlineNs=System.nanoTime()+120_000_000_000L
            var endDeadlineNs=Long.MAX_VALUE
            fun checkExport(){
                if(!owns(token))throw java.util.concurrent.CancellationException()
                val now=System.nanoTime()
                if(now>=encodeDeadlineNs||now>=endDeadlineNs)throw IllegalStateException("Video encoder timed out")
            }
            fun drain(end:Boolean){
                while(true){
                    checkExport()
                    val index=codec.dequeueOutputBuffer(info,if(end)10000 else 0)
                    if(index==MediaCodec.INFO_TRY_AGAIN_LATER){if(!end)return else if(eos)return}
                    else if(index==MediaCodec.INFO_OUTPUT_FORMAT_CHANGED){
                        if(started)throw IllegalStateException("Encoder format changed twice")
                        val actual=codec.outputFormat
                        if(actual.getInteger(MediaFormat.KEY_WIDTH)!=width||actual.getInteger(MediaFormat.KEY_HEIGHT)!=height)
                            throw IllegalStateException("Encoder output dimensions do not match the template")
                        track=muxer.addTrack(actual);muxer.start();started=true
                    }else if(index>=0){
                        val data=codec.getOutputBuffer(index)?:throw IllegalStateException("Encoder returned no buffer")
                        if(info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG !=0)info.size=0
                        if(info.size>0){
                            if(!started)throw IllegalStateException("Muxer not started")
                            if(samples>=frames)throw IllegalStateException("Encoder returned too many video samples")
                            val origin=firstSampleUs?:info.presentationTimeUs.also{firstSampleUs=it}
                            val normalized=info.presentationTimeUs-origin
                            if(normalized<0L||normalized<=previousSampleUs)
                                throw IllegalStateException("Encoder returned unsafe video timestamps")
                            info.presentationTimeUs=normalized
                            data.position(info.offset);data.limit(info.offset+info.size);muxer.writeSampleData(track,data,info)
                            previousSampleUs=normalized;samples++
                        }
                        eos=info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM !=0
                        codec.releaseOutputBuffer(index,false)
                        if(eos)return
                    }
                }
            }
            checkExport();codec.start()
            for(localFrame in 0 until frames){
                val frame=range.first+localFrame
                checkExport();drain(false)
                input.submit(localFrame*1_000_000_000L/fps,
                    {canvas->drawFrame(canvas,wheel,ref,photo,frame,fps,start,travel,style)},::checkExport)
                drain(false)
                if(localFrame%12==0)main{if(owns(token))channel.invokeMethod("recapProgress",localFrame.toDouble()/frames)}
            }
            checkExport()
            endDeadlineNs=System.nanoTime()+30_000_000_000L
            codec.signalEndOfInputStream()
            while(!eos)drain(true)
            if(!started||samples!=frames)throw IllegalStateException("Encoder did not preserve all template frames")
            checkExport()
            muxer.stop();muxerStopped=true;completed=true
        }finally{
            try{ownedInput?.close()}catch(_:Exception){}
            try{ownedCodec?.stop()}catch(_:Exception){}
            try{ownedCodec?.release()}catch(_:Exception){}
            try{ownedSurface?.release()}catch(_:Exception){}
            try{if(started&&!muxerStopped)ownedMuxer?.stop()}catch(_:Exception){}
            try{ownedMuxer?.release()}catch(_:Exception){}
            ownedWheel?.recycle();ownedReference?.recycle();ownedPhoto?.recycle()
            if(!completed||!owns(token))File(output).delete()
        }
    }
}


/** Canvas renders into one CPU bitmap; GLES is the encoder-surface producer. */
private class EncoderBitmapInput(private val target:Surface,private val width:Int,private val height:Int) {
    private var display=EGL14.EGL_NO_DISPLAY
    private var context=EGL14.EGL_NO_CONTEXT
    private var window=EGL14.EGL_NO_SURFACE
    private var texture=0;private var program=0;private var closed=false
    private var position=-1;private var uv=-1;private var sampler=-1
    private var bitmap:Bitmap?=null
    private var canvas:Canvas?=null
    private val vertices=floats(floatArrayOf(-1f,-1f,1f,-1f,-1f,1f,1f,1f))
    // Bitmap row 0 uploads at texture v=0. Top screen vertices sample v=0;
    // bottom vertices sample v=1, preserving Canvas's top-down orientation.
    private val coordinates=floats(floatArrayOf(0f,1f,1f,1f,0f,0f,1f,0f))

    init {
        try {
            bitmap=Bitmap.createBitmap(width,height,Bitmap.Config.ARGB_8888)
            canvas=Canvas(bitmap!!)
            display=encoderDisplay()
            require(EGL14.eglBindAPI(EGL14.EGL_OPENGL_ES_API)){"Encoder GLES API binding failed"}
            val configs=arrayOfNulls<android.opengl.EGLConfig>(1);val count=IntArray(1)
            val attributes=intArrayOf(EGL14.EGL_RED_SIZE,8,EGL14.EGL_GREEN_SIZE,8,EGL14.EGL_BLUE_SIZE,8,
                EGL14.EGL_ALPHA_SIZE,8,EGL14.EGL_RENDERABLE_TYPE,EGL14.EGL_OPENGL_ES2_BIT,
                EGL14.EGL_SURFACE_TYPE,EGL14.EGL_WINDOW_BIT,0x3142,1,EGL14.EGL_NONE) // EGL_RECORDABLE_ANDROID
            require(EGL14.eglChooseConfig(display,attributes,0,configs,0,1,count,0)&&count[0]>0){"No recordable EGL config"}
            val config=configs[0]?:throw IllegalStateException("Missing encoder EGL config")
            context=EGL14.eglCreateContext(display,config,EGL14.EGL_NO_CONTEXT,
                intArrayOf(EGL14.EGL_CONTEXT_CLIENT_VERSION,2,EGL14.EGL_NONE),0)
            require(context!=EGL14.EGL_NO_CONTEXT){"Could not create encoder EGL context"}
            window=EGL14.eglCreateWindowSurface(display,config,target,intArrayOf(EGL14.EGL_NONE),0)
            require(window!=EGL14.EGL_NO_SURFACE){"Could not create encoder EGL surface"}
            current()
            program=makeProgram()
            position=GLES20.glGetAttribLocation(program,"position")
            uv=GLES20.glGetAttribLocation(program,"uv")
            sampler=GLES20.glGetUniformLocation(program,"image")
            require(position>=0&&uv>=0&&sampler>=0){"Encoder shader inputs unavailable"}
            val textures=IntArray(1);GLES20.glGenTextures(1,textures,0);texture=textures[0]
            require(texture!=0){"Encoder texture allocation failed"}
            GLES20.glBindTexture(GLES20.GL_TEXTURE_2D,texture)
            GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D,GLES20.GL_TEXTURE_MIN_FILTER,GLES20.GL_LINEAR)
            GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D,GLES20.GL_TEXTURE_MAG_FILTER,GLES20.GL_LINEAR)
            GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D,GLES20.GL_TEXTURE_WRAP_S,GLES20.GL_CLAMP_TO_EDGE)
            GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D,GLES20.GL_TEXTURE_WRAP_T,GLES20.GL_CLAMP_TO_EDGE)
            GLES20.glPixelStorei(GLES20.GL_UNPACK_ALIGNMENT,4)
            GLUtils.texImage2D(GLES20.GL_TEXTURE_2D,0,bitmap!!,0)
            glCheck()
        } catch(e:Throwable) { close();throw e }
    }

    fun submit(timeNs:Long,draw:(Canvas)->Unit,check:()->Unit){
        check();require(!closed){"Encoder input already closed"};current();draw(canvas!!);check()
        GLES20.glViewport(0,0,width,height)
        GLES20.glUseProgram(program)
        GLES20.glActiveTexture(GLES20.GL_TEXTURE0)
        GLES20.glBindTexture(GLES20.GL_TEXTURE_2D,texture)
        GLUtils.texSubImage2D(GLES20.GL_TEXTURE_2D,0,0,0,bitmap!!)
        GLES20.glUniform1i(sampler,0)
        vertices.position(0);coordinates.position(0)
        GLES20.glEnableVertexAttribArray(position);GLES20.glEnableVertexAttribArray(uv)
        GLES20.glVertexAttribPointer(position,2,GLES20.GL_FLOAT,false,0,vertices)
        GLES20.glVertexAttribPointer(uv,2,GLES20.GL_FLOAT,false,0,coordinates)
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP,0,4)
        GLES20.glDisableVertexAttribArray(position);GLES20.glDisableVertexAttribArray(uv)
        glCheck();check()
        require(EGLExt.eglPresentationTimeANDROID(display,window,timeNs)){"Encoder presentation timestamp failed"}
        require(EGL14.eglSwapBuffers(display,window)){"Encoder EGL buffer submission failed"}
        check()
    }

    private fun current(){require(EGL14.eglMakeCurrent(display,window,window,context)){"Encoder EGL context unavailable"}}
    private fun glCheck(){val error=GLES20.glGetError();check(error==GLES20.GL_NO_ERROR){"Encoder GL error $error"}}
    private fun shader(type:Int,source:String):Int {
        val id=GLES20.glCreateShader(type);require(id!=0){"Encoder shader allocation failed"}
        GLES20.glShaderSource(id,source);GLES20.glCompileShader(id)
        val status=IntArray(1);GLES20.glGetShaderiv(id,GLES20.GL_COMPILE_STATUS,status,0)
        if(status[0]==0){val detail=GLES20.glGetShaderInfoLog(id);GLES20.glDeleteShader(id);throw IllegalStateException("Encoder shader failed: $detail")}
        return id
    }
    private fun makeProgram():Int {
        var vertex=0;var fragment=0;var result=0
        try {
            vertex=shader(GLES20.GL_VERTEX_SHADER,"attribute vec2 position; attribute vec2 uv; varying vec2 tex; void main(){gl_Position=vec4(position,0.0,1.0);tex=uv;}")
            fragment=shader(GLES20.GL_FRAGMENT_SHADER,"precision mediump float; varying vec2 tex; uniform sampler2D image; void main(){gl_FragColor=texture2D(image,tex);}")
            result=GLES20.glCreateProgram();require(result!=0){"Encoder program allocation failed"}
            GLES20.glAttachShader(result,vertex);GLES20.glAttachShader(result,fragment);GLES20.glLinkProgram(result)
            val status=IntArray(1);GLES20.glGetProgramiv(result,GLES20.GL_LINK_STATUS,status,0)
            require(status[0]!=0){"Encoder shader link failed: ${GLES20.glGetProgramInfoLog(result)}"}
            return result
        }catch(e:Throwable){if(result!=0)GLES20.glDeleteProgram(result);throw e}
        finally{if(vertex!=0)GLES20.glDeleteShader(vertex);if(fragment!=0)GLES20.glDeleteShader(fragment)}
    }

    fun close(){
        if(closed)return;closed=true
        if(display!=EGL14.EGL_NO_DISPLAY){
            if(context!=EGL14.EGL_NO_CONTEXT&&window!=EGL14.EGL_NO_SURFACE&&EGL14.eglMakeCurrent(display,window,window,context)){
                if(texture!=0)GLES20.glDeleteTextures(1,intArrayOf(texture),0)
                if(program!=0)GLES20.glDeleteProgram(program)
            }
            EGL14.eglMakeCurrent(display,EGL14.EGL_NO_SURFACE,EGL14.EGL_NO_SURFACE,EGL14.EGL_NO_CONTEXT)
            if(window!=EGL14.EGL_NO_SURFACE)EGL14.eglDestroySurface(display,window)
            if(context!=EGL14.EGL_NO_CONTEXT)EGL14.eglDestroyContext(display,context)
            EGL14.eglReleaseThread()
        }
        bitmap?.recycle();bitmap=null;canvas=null
    }

    companion object {
        private var sharedDisplay=EGL14.EGL_NO_DISPLAY
        // One process-lived display; terminating it per job could invalidate a
        // concurrent encoder or Flutter's EGL contexts. Job resources are closed.
        @Synchronized private fun encoderDisplay():android.opengl.EGLDisplay {
            if(sharedDisplay==EGL14.EGL_NO_DISPLAY){
                val display=EGL14.eglGetDisplay(EGL14.EGL_DEFAULT_DISPLAY)
                require(display!=EGL14.EGL_NO_DISPLAY){"Encoder EGL display unavailable"}
                val versions=IntArray(2)
                require(EGL14.eglInitialize(display,versions,0,versions,1)){"Encoder EGL initialization failed"}
                sharedDisplay=display
            }
            return sharedDisplay
        }
        private fun floats(values:FloatArray):java.nio.FloatBuffer =
            ByteBuffer.allocateDirect(values.size*4).order(ByteOrder.nativeOrder()).asFloatBuffer().apply{put(values);position(0)}
    }
}
