package com.omwallet.feature.member

import android.content.Context
import android.util.Size
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.Preview
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.video.FallbackStrategy
import androidx.camera.video.FileOutputOptions
import androidx.camera.video.Quality
import androidx.camera.video.QualitySelector
import androidx.camera.video.Recorder
import androidx.camera.video.VideoCapture
import androidx.camera.video.VideoRecordEvent
import androidx.camera.view.PreviewView
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.delay
import kotlinx.coroutines.suspendCancellableCoroutine
import java.io.File
import java.util.concurrent.Executors
import kotlin.coroutines.resume

/* 16.0.0 — the real camera (CameraX). It is open only while the page is there; the film has no sound. */
object PhoneCamera : CameraSource {
    /* the server takes 20 MB at most; six seconds weigh about 1 MB */
    private const val FILM_BYTES = 18L * 1024 * 1024; private const val LOOK_EVERY = 250L; private const val LOOK_FROM = 1_500L

    @Composable override fun View(face: Boolean, modifier: Modifier, onFrame: (Grey) -> Unit, onOpen: (CameraSession?) -> Unit) {
        val ctx = LocalContext.current; val owner = LocalLifecycleOwner.current; val frame by rememberUpdatedState(onFrame); val opened by rememberUpdatedState(onOpen)
        val view = remember { PreviewView(ctx).apply { implementationMode = PreviewView.ImplementationMode.COMPATIBLE; scaleType = PreviewView.ScaleType.FILL_CENTER } }
        DisposableEffect(face, owner) {
            val main = ContextCompat.getMainExecutor(ctx); val work = Executors.newSingleThreadExecutor(); var gone = false; var provider: ProcessCameraProvider? = null
            val asked = runCatching { ProcessCameraProvider.getInstance(ctx) }.getOrNull()
            if (asked == null) opened(null) else asked.addListener({
                if (gone) return@addListener
                opened(try {
                    val p = asked.get().also { provider = it }; val wanted = if (face) CameraSelector.DEFAULT_FRONT_CAMERA else CameraSelector.DEFAULT_BACK_CAMERA
                    val side = if (p.hasCamera(wanted)) wanted else if (face) CameraSelector.DEFAULT_BACK_CAMERA else CameraSelector.DEFAULT_FRONT_CAMERA
                    val preview = Preview.Builder().build().also { it.surfaceProvider = view.surfaceProvider }; p.unbindAll()
                    if (face) {
                        val video = VideoCapture.withOutput(Recorder.Builder().setQualitySelector(QualitySelector.from(Quality.SD, FallbackStrategy.higherQualityOrLowerThan(Quality.SD))).setTargetVideoEncodingBitRate(1_500_000).build())
                        p.bindToLifecycle(owner, side, preview, video); Film(ctx, video)
                    } else {
                        fun size(w: Int, h: Int) = ResolutionSelector.Builder().setResolutionStrategy(ResolutionStrategy(Size(w, h), ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER)).build()
                        val photo = ImageCapture.Builder().setCaptureMode(ImageCapture.CAPTURE_MODE_MAXIMIZE_QUALITY).setResolutionSelector(size(1920, 1440)).setJpegQuality(92).build()
                        val from = System.nanoTime() / 1_000_000 + LOOK_FROM; var last = 0L
                        val look = ImageAnalysis.Builder().setResolutionSelector(size(640, 480)).setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST).build().also { a ->
                            a.setAnalyzer(work) { i -> i.use { val now = System.nanoTime() / 1_000_000; if (now >= from && now - last >= LOOK_EVERY) { last = now; val y = i.planes[0]; val g = Grey.of(y.buffer, i.width, i.height, y.rowStride, y.pixelStride); main.execute { if (!gone) frame(g) } } } }
                        }
                        p.bindToLifecycle(owner, side, preview, photo, look); Shot(photo, work)
                    }
                } catch (_: Exception) { null })
            }, main)
            onDispose { gone = true; provider?.unbindAll(); work.shutdown() }
        }
        AndroidView({ view }, modifier)
    }

    private class Shot(private val photo: ImageCapture, private val work: java.util.concurrent.Executor) : CameraSession {
        override suspend fun photo(to: File): Boolean = suspendCancellableCoroutine { c ->
            photo.takePicture(ImageCapture.OutputFileOptions.Builder(to).build(), work, object : ImageCapture.OnImageSavedCallback {
                override fun onImageSaved(r: ImageCapture.OutputFileResults) { if (c.isActive) c.resume(true) }
                override fun onError(e: ImageCaptureException) { if (c.isActive) c.resume(false) }
            })
        }
        override suspend fun film(to: File, seconds: Int, left: (Int) -> Unit) = false
    }
    private class Film(private val ctx: Context, private val video: VideoCapture<Recorder>) : CameraSession {
        override suspend fun photo(to: File) = false
        override suspend fun film(to: File, seconds: Int, left: (Int) -> Unit): Boolean {
            val started = CompletableDeferred<Unit>(); val ended = CompletableDeferred<Boolean>()
            val r = video.output.prepareRecording(ctx, FileOutputOptions.Builder(to).setFileSizeLimit(FILM_BYTES).build()).start(ContextCompat.getMainExecutor(ctx)) { e ->
                if (e is VideoRecordEvent.Start) started.complete(Unit) else if (e is VideoRecordEvent.Finalize) { started.complete(Unit); ended.complete(!e.hasError() || e.error == VideoRecordEvent.Finalize.ERROR_FILE_SIZE_LIMIT_REACHED) }
            }
            /* the seconds count from the first picture of the film; leaving the page closes it */
            return try { started.await(); for (n in seconds downTo 1) { if (ended.isCompleted) break; left(n); delay(1_000) }; r.stop(); ended.await() && to.length() > 0 } finally { r.close() }
        }
    }
}
