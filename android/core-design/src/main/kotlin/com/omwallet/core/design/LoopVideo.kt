package com.omwallet.core.design

import android.content.Context
import android.graphics.Matrix
import android.graphics.SurfaceTexture
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.os.Process
import android.view.Surface
import android.view.TextureView
import androidx.annotation.DrawableRes
import androidx.annotation.RawRes
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.viewinterop.AndroidView

/* 16.0.0 — HD LOOPS. A short film stored in the app and played on the phone's own video decoder: no library, no network, no sound.
   The decoder is never restarted between two turns (the first image simply follows the last one), so the loop has no visible seam.
   The still image is always there underneath: it is what one sees before the first frame, with « remove animations », in battery saver, or if a phone cannot decode the film.
   Nothing runs once the screen is left. */
@Composable
fun LoopVideo(@RawRes video: Int, @DrawableRes poster: Int, modifier: Modifier = Modifier) {
    val still = rememberStill(); val visible = rememberSeen()
    Box(modifier) {
        Image(painterResource(poster), null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
        if (!still && visible) AndroidView({ c -> LoopView(c, video) }, Modifier.fillMaxSize(), onRelease = { it.stop() })
    }
}

private class LoopView(c: Context, private val video: Int) : TextureView(c), TextureView.SurfaceTextureListener {
    private var player: LoopPlayer? = null
    private var shown = false
    init { alpha = 0f; isOpaque = false; surfaceTextureListener = this }
    override fun onSurfaceTextureAvailable(t: SurfaceTexture, w: Int, h: Int) { stop(); shown = false; player = LoopPlayer(context.applicationContext, video, Surface(t)) { vw, vh -> post { crop(vw, vh) } }.also { it.start() } }
    override fun onSurfaceTextureSizeChanged(t: SurfaceTexture, w: Int, h: Int) { player?.size?.let { crop(it.first, it.second) } }
    override fun onSurfaceTextureDestroyed(t: SurfaceTexture): Boolean { stop(); return true }
    override fun onSurfaceTextureUpdated(t: SurfaceTexture) { if (!shown) { shown = true; animate().alpha(1f).setDuration(260).start() } }
    fun stop() { player?.end(); player = null }
    /* fills the view without deforming the film */
    private fun crop(vw: Int, vh: Int) {
        if (width == 0 || height == 0 || vw == 0 || vh == 0) return
        val s = maxOf(width.toFloat() / vw, height.toFloat() / vh)
        setTransform(Matrix().apply { setScale(vw * s / width, vh * s / height, width / 2f, height / 2f) })
    }
}

private class LoopPlayer(private val ctx: Context, private val video: Int, private val surface: Surface, private val onSize: (Int, Int) -> Unit) : Thread("om-loop") {
    @Volatile private var stopped = false
    @Volatile var size: Pair<Int, Int>? = null; private set
    fun end() { stopped = true; interrupt() }

    override fun run() {
        Process.setThreadPriority(Process.THREAD_PRIORITY_DISPLAY)
        val ex = MediaExtractor(); var codec: MediaCodec? = null
        try {
            ctx.resources.openRawResourceFd(video).use { ex.setDataSource(it.fileDescriptor, it.startOffset, it.length) }
            val track = (0 until ex.trackCount).first { ex.getTrackFormat(it).getString(MediaFormat.KEY_MIME)!!.startsWith("video/") }
            ex.selectTrack(track)
            val f = ex.getTrackFormat(track); val turn = f.getLong(MediaFormat.KEY_DURATION)
            val s = f.getInteger(MediaFormat.KEY_WIDTH) to f.getInteger(MediaFormat.KEY_HEIGHT); size = s; onSize(s.first, s.second)
            codec = MediaCodec.createDecoderByType(f.getString(MediaFormat.KEY_MIME)!!).apply { configure(f, surface, null, 0); start() }
            play(ex, codec, turn)
        } catch (_: InterruptedException) {
        } catch (_: Exception) {                              /* no decoder, or the surface went away: the still image stays */
        } finally { runCatching { codec?.stop() }; runCatching { codec?.release() }; ex.release(); surface.release() }
    }

    private fun play(ex: MediaExtractor, codec: MediaCodec, turn: Long) {
        val info = MediaCodec.BufferInfo(); var base = 0L; var zero = 0L; var last = -1L
        while (!stopped) {
            val i = codec.dequeueInputBuffer(0)
            if (i >= 0) {
                var n = ex.readSampleData(codec.getInputBuffer(i)!!, 0)
                if (n < 0) { ex.seekTo(0, MediaExtractor.SEEK_TO_PREVIOUS_SYNC); base += turn; n = ex.readSampleData(codec.getInputBuffer(i)!!, 0) }      /* the next turn, without stopping the decoder */
                codec.queueInputBuffer(i, 0, maxOf(n, 0), ex.sampleTime + base, 0); ex.advance()
            }
            val o = codec.dequeueOutputBuffer(info, 8_000)
            if (o < 0) continue
            val t = info.presentationTimeUs * 1000; var now = System.nanoTime()
            if (last < 0 || now - (zero + t) > 250_000_000L) zero = now - t                        /* first image, or a phone that fell behind: start the clock again */
            last = t
            val at = zero + t
            while (!stopped && at - now > 34_000_000L) { sleep(((at - now) / 1_000_000L - 24).coerceAtLeast(1)); now = System.nanoTime() }
            if (now - at > 24_000_000L) codec.releaseOutputBuffer(o, false) else codec.releaseOutputBuffer(o, at)
        }
    }
}
