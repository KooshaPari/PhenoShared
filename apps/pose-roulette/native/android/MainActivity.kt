package space.phenotype.poseroulette

import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import android.content.ContentValues
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.Matrix
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.view.KeyEvent
import androidx.exifinterface.media.ExifInterface
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.io.File
import java.nio.FloatBuffer
import java.util.concurrent.Executors
import kotlin.math.*

class MainActivity : FlutterActivity() {
    private lateinit var channel: MethodChannel
    private val jobs = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())
    @Volatile private var cancelVideo = false
    private var shutterEnabled = false
    override fun configureFlutterEngine(engine: FlutterEngine) {
        super.configureFlutterEngine(engine)
        channel = MethodChannel(engine.dartExecutor.binaryMessenger, "space.phenotype.pose/native")
        channel.setMethodCallHandler { call, result ->
            if (call.method == "cameraActive") {
                shutterEnabled = call.argument<Boolean>("active") == true; result.success(null)
            } else if (call.method == "cancelRecap") {
                cancelVideo = true; result.success(null)
            } else {
                val args = call.arguments as? Map<*, *> ?: emptyMap<String, Any>()
                if (call.method !in listOf("matte", "recap", "saveMedia")) {
                    result.notImplemented(); return@setMethodCallHandler
                }
                if (call.method == "recap") cancelVideo = false
                jobs.execute {
                    try {
                        val value: Any = when (call.method) {
                            "matte" -> matte(local(args["input"]), local(args["output"]))
                            "saveMedia" -> saveMedia(local(args["path"]), args["video"] == true)
                            else -> PoseCodec.encode(
                                local(args["wheel"]), local(args["reference"]), local(args["photo"]),
                                local(args["output"]), (args["start"] as Number).toDouble(),
                                (args["travel"] as Number).toDouble(), { cancelVideo },
                                { value -> main.post { channel.invokeMethod("recapProgress", value) } }
                            )
                        }
                        main.post { result.success(value) }
                    } catch (e: Exception) {
                        main.post { result.error("NATIVE_OPERATION_FAILED", e.message ?: e.javaClass.simpleName, null) }
                    }
                }
            }
        }
    }
    private fun local(value: Any?): File {
        val file = File(value as? String ?: error("Missing local file path")).canonicalFile
        require(file.path.startsWith(File(applicationInfo.dataDir).canonicalPath + File.separator)) {
            "The operation must stay inside this app's private storage."
        }
        return file
    }
    override fun onKeyDown(keyCode: Int, event: KeyEvent): Boolean {
        if (shutterEnabled && keyCode in listOf(KeyEvent.KEYCODE_VOLUME_UP, KeyEvent.KEYCODE_VOLUME_DOWN, KeyEvent.KEYCODE_CAMERA)) {
            if (event.repeatCount == 0) channel.invokeMethod("shutter", null)
            return true
        }
        return super.onKeyDown(keyCode, event)
    }
    override fun onKeyUp(keyCode: Int, event: KeyEvent): Boolean {
        if (shutterEnabled && keyCode in listOf(KeyEvent.KEYCODE_VOLUME_UP, KeyEvent.KEYCODE_VOLUME_DOWN, KeyEvent.KEYCODE_CAMERA)) return true
        return super.onKeyUp(keyCode, event)
    }
    private fun saveMedia(file: File, video: Boolean): Boolean {
        require(file.exists() && file.length() > 0) { "The original file is unavailable." }
        val mime = if (video) "video/mp4" else when (file.extension.lowercase()) {
            "png" -> "image/png"; "heic", "heif" -> "image/heic"; "webp" -> "image/webp"; else -> "image/jpeg"
        }
        val collection = if (video) MediaStore.Video.Media.EXTERNAL_CONTENT_URI else MediaStore.Images.Media.EXTERNAL_CONTENT_URI
        val values = ContentValues().apply {
            put(MediaStore.MediaColumns.DISPLAY_NAME, file.name)
            put(MediaStore.MediaColumns.MIME_TYPE, mime)
            put(MediaStore.MediaColumns.RELATIVE_PATH, if (video) "Movies/Pose Roulette" else "Pictures/Pose Roulette")
            put(MediaStore.MediaColumns.IS_PENDING, 1)
        }
        val uri = contentResolver.insert(collection, values) ?: error("Could not create a photo-library item.")
        try {
            val stream = contentResolver.openOutputStream(uri, "w") ?: error("Photo-library write was denied.")
            stream.use { out -> file.inputStream().use { it.copyTo(out) } }
            contentResolver.update(uri, ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }, null, null)
            return true
        } catch (e: Exception) { contentResolver.delete(uri, null, null); throw e }
    }
    private fun matte(input: File, output: File): String {
        val original = decodeUpright(input, 1280)
        try {
            val factor = 768.0 / max(original.width, original.height)
            val w = max(32, (original.width * factor / 32).roundToInt() * 32)
            val h = max(32, (original.height * factor / 32).roundToInt() * 32)
            val resized = Bitmap.createScaledBitmap(original, w, h, true)
            val pixels = IntArray(w * h); resized.getPixels(pixels, 0, w, 0, 0, w, h)
            if (resized !== original) resized.recycle()
            val count = w * h; val inputFloats = FloatArray(count * 3)
            for (i in 0 until count) {
                inputFloats[i] = Color.red(pixels[i]) / 127.5f - 1f
                inputFloats[count + i] = Color.green(pixels[i]) / 127.5f - 1f
                inputFloats[count * 2 + i] = Color.blue(pixels[i]) / 127.5f - 1f
            }
            val model = File(noBackupFilesDir, "modnet-pinned.onnx")
            if (!model.exists()) {
                val temporary = File(noBackupFilesDir, "modnet-pinned.tmp")
                assets.open("modnet.onnx").use { source -> temporary.outputStream().use { source.copyTo(it) } }
                check(temporary.renameTo(model)) { "Could not install the bundled person model." }
            }
            val environment = OrtEnvironment.getEnvironment()
            val alpha = FloatArray(count)
            OrtSession.SessionOptions().use { options ->
                options.setIntraOpNumThreads(2)
                options.setOptimizationLevel(OrtSession.SessionOptions.OptLevel.ALL_OPT)
                environment.createSession(model.path, options).use { session ->
                    OnnxTensor.createTensor(environment, FloatBuffer.wrap(inputFloats), longArrayOf(1, 3, h.toLong(), w.toLong())).use { tensor ->
                        session.run(mapOf(session.inputNames.first() to tensor)).use { result ->
                            val buffer = (result[0] as OnnxTensor).floatBuffer
                            require(buffer.remaining() == count) { "Unexpected mask dimensions from the model." }
                            buffer.get(alpha)
                        }
                    }
                }
            }
            require(alpha.count { it > .2f } > count / 1000) { "No usable person mask was found. Try Crop for AI or draw a mask." }
            val color = IntArray(count) { Color.argb((alpha[it].coerceIn(0f, 1f) * 255).roundToInt(), 255, 255, 255) }
            val small = Bitmap.createBitmap(color, w, h, Bitmap.Config.ARGB_8888)
            val large = Bitmap.createScaledBitmap(small, original.width, original.height, true)
            if (small !== large) small.recycle()
            val refined = refineMask(original, large); if (refined !== large) large.recycle()
            try { output.outputStream().use { check(refined.compress(Bitmap.CompressFormat.PNG, 100, it)) } }
            finally { refined.recycle() }
            return output.path
        } finally { original.recycle() }
    }
    private fun boxMean(a: FloatArray, w: Int, h: Int, r: Int): FloatArray {
        val temp = FloatArray(a.size); val out = FloatArray(a.size)
        for (y in 0 until h) {
            var sum = 0f; var left = 0; var right = -1
            for (x in 0 until w) {
                val end = min(w - 1, x + r); val start = max(0, x - r)
                while (right < end) { right++; sum += a[y * w + right] }
                while (left < start) { sum -= a[y * w + left]; left++ }
                temp[y * w + x] = sum / (right - left + 1)
            }
        }
        for (x in 0 until w) {
            var sum = 0f; var top = 0; var bottom = -1
            for (y in 0 until h) {
                val end = min(h - 1, y + r); val start = max(0, y - r)
                while (bottom < end) { bottom++; sum += temp[bottom * w + x] }
                while (top < start) { sum -= temp[top * w + x]; top++ }
                out[y * w + x] = sum / (bottom - top + 1)
            }
        }
        return out
    }
    private fun refineMask(image: Bitmap, mask: Bitmap): Bitmap {
        val w = image.width; val h = image.height; val n = w * h
        val rgb = IntArray(n); val rgba = IntArray(n)
        image.getPixels(rgb, 0, w, 0, 0, w, h); mask.getPixels(rgba, 0, w, 0, 0, w, h)
        val luminance = FloatArray(n) { (.2126f * Color.red(rgb[it]) + .7152f * Color.green(rgb[it]) + .0722f * Color.blue(rgb[it])) / 255f }
        val alpha = FloatArray(n) { Color.alpha(rgba[it]) / 255f }
        val r = max(2, max(w, h) / 260)
        val meanI = boxMean(luminance, w, h, r); val meanP = boxMean(alpha, w, h, r)
        val covariance = boxMean(FloatArray(n) { luminance[it] * alpha[it] }, w, h, r)
        val variance = boxMean(FloatArray(n) { luminance[it] * luminance[it] }, w, h, r)
        for (i in 0 until n) {
            covariance[i] = (covariance[i] - meanI[i] * meanP[i]) / (max(0f, variance[i] - meanI[i] * meanI[i]) + .002f)
            variance[i] = meanP[i] - covariance[i] * meanI[i]
        }
        val a = boxMean(covariance, w, h, r); val b = boxMean(variance, w, h, r)
        for (i in 0 until n) {
            val q = if (alpha[i] < .005f) 0f else if (alpha[i] > .995f) 1f else (a[i] * luminance[i] + b[i]).coerceIn(0f, 1f)
            rgba[i] = Color.argb((q * 255).roundToInt(), 255, 255, 255)
        }
        return Bitmap.createBitmap(rgba, w, h, Bitmap.Config.ARGB_8888)
    }
}

fun decodeUpright(file: File, maximum: Int): Bitmap {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(file.path, bounds)
    require(bounds.outWidth > 0 && bounds.outHeight > 0) { "Unsupported photo format." }
    var sample = 1
    while (max(bounds.outWidth, bounds.outHeight) / sample > maximum * 2) sample *= 2
    var bitmap = BitmapFactory.decodeFile(file.path, BitmapFactory.Options().apply { inSampleSize = sample })
        ?: error("Could not decode the photo.")
    val transform = Matrix()
    when (ExifInterface(file).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)) {
        ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> transform.setScale(-1f, 1f)
        ExifInterface.ORIENTATION_ROTATE_180 -> transform.setRotate(180f)
        ExifInterface.ORIENTATION_FLIP_VERTICAL -> transform.setScale(1f, -1f)
        ExifInterface.ORIENTATION_TRANSPOSE -> { transform.setRotate(90f); transform.postScale(-1f, 1f) }
        ExifInterface.ORIENTATION_ROTATE_90 -> transform.setRotate(90f)
        ExifInterface.ORIENTATION_TRANSVERSE -> { transform.setRotate(-90f); transform.postScale(-1f, 1f) }
        ExifInterface.ORIENTATION_ROTATE_270 -> transform.setRotate(-90f)
    }
    if (!transform.isIdentity) {
        val rotated = Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, transform, true)
        if (rotated !== bitmap) bitmap.recycle(); bitmap = rotated
    }
    val factor = min(1.0, maximum.toDouble() / max(bitmap.width, bitmap.height))
    if (factor < 1) {
        val scaled = Bitmap.createScaledBitmap(bitmap, max(1, (bitmap.width * factor).roundToInt()), max(1, (bitmap.height * factor).roundToInt()), true)
        if (scaled !== bitmap) bitmap.recycle(); bitmap = scaled
    }
    return bitmap
}
