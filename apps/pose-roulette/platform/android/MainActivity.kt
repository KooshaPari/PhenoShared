package space.phenotype.pose

import android.content.ContentValues
import android.os.Build
import android.provider.MediaStore
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel
import java.io.File
import java.io.FileInputStream

class MainActivity: FlutterActivity() {
    private val channelName = "space.phenotype.pose/native"

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, channelName).setMethodCallHandler { call, result ->
            when (call.method) {
                "cameraActive" -> result.success(true)
                "saveMedia" -> {
                    val path = call.argument<String>("path")
                    val video = call.argument<Boolean>("video") ?: false
                    if (path == null) result.error("ARG", "Missing path", null)
                    else try { save(path, video); result.success(true) }
                    catch (e: Exception) { result.error("SAVE", e.message, null) }
                }
                "matte" -> result.error("MATTE_PENDING", "Native quality matte is not initialized in this build.", null)
                "recap" -> result.error("RECAP_PENDING", "Native recap encoder is not initialized in this build.", null)
                "cancelRecap" -> result.success(true)
                else -> result.notImplemented()
            }
        }
    }

    private fun save(path: String, video: Boolean) {
        val file = File(path)
        val values = ContentValues().apply {
            put(MediaStore.MediaColumns.DISPLAY_NAME, file.name)
            put(MediaStore.MediaColumns.MIME_TYPE, if (video) "video/mp4" else "image/jpeg")
            if (Build.VERSION.SDK_INT >= 29) {
                put(MediaStore.MediaColumns.RELATIVE_PATH, if (video) "Movies/Pose Roulette" else "Pictures/Pose Roulette")
                put(MediaStore.MediaColumns.IS_PENDING, 1)
            }
        }
        val collection = if (video) MediaStore.Video.Media.EXTERNAL_CONTENT_URI else MediaStore.Images.Media.EXTERNAL_CONTENT_URI
        val uri = contentResolver.insert(collection, values) ?: error("Could not create MediaStore item")
        contentResolver.openOutputStream(uri)?.use { out -> FileInputStream(file).use { it.copyTo(out) } } ?: error("Could not open MediaStore output")
        if (Build.VERSION.SDK_INT >= 29) {
            values.clear(); values.put(MediaStore.MediaColumns.IS_PENDING, 0); contentResolver.update(uri, values, null, null)
        }
    }
}
