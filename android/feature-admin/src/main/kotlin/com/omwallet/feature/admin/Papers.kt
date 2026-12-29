package com.omwallet.feature.admin

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.graphics.Matrix
import android.graphics.SurfaceTexture
import android.media.ExifInterface
import android.media.MediaDataSource
import android.media.MediaMetadataRetriever
import android.media.MediaPlayer
import android.os.Build
import android.view.Surface
import android.view.TextureView
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameMillis
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.omwallet.core.data.IdentityCase
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.pressable
import com.omwallet.core.network.ApiException
import com.omwallet.core.ui.R
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext
import java.io.ByteArrayInputStream
import java.nio.ByteBuffer

/* 16.0.0 — the documents of an identity. They are read when somebody asks to see them, held in the memory of the page and nowhere else: no file, no cache, nothing left on the phone. */
internal class Paper(val path: String, val film: Boolean, val bytes: ByteArray, val picture: ImageBitmap?)
internal sealed interface Papers { data object Coming : Papers; data object Lost : Papers; class Read(val all: List<Paper>) : Papers }

/* all of them or none: a decision is never taken on half a file */
internal suspend fun readPapers(x: IdentityCase, read: suspend (String) -> ByteArray): Papers = try {
    val all = coroutineScope { x.files.mapIndexed { i, path -> async { val b = read(path); val film = x.isFilm(i); Paper(path, film, b, withContext(Dispatchers.Default) { if (film) firstImage(b) else upright(b) }) } }.awaitAll() }
    if (all.isEmpty() || all.any { !it.film && it.picture == null }) Papers.Lost else Papers.Read(all)
} catch (_: ApiException) { Papers.Lost }

private const val SIDE = 2000
/* turned the right way, no larger than what a screen shows even when it is brought closer */
private fun upright(b: ByteArray): ImageBitmap? = try {
    (if (Build.VERSION.SDK_INT >= 28) ImageDecoder.decodeBitmap(ImageDecoder.createSource(ByteBuffer.wrap(b))) { d, info, _ ->
        d.allocator = ImageDecoder.ALLOCATOR_SOFTWARE; val big = maxOf(info.size.width, info.size.height)
        if (big > SIDE) d.setTargetSize((info.size.width.toLong() * SIDE / big).toInt().coerceAtLeast(1), (info.size.height.toLong() * SIDE / big).toInt().coerceAtLeast(1))
    } else {
        val size = BitmapFactory.Options().apply { inJustDecodeBounds = true }; BitmapFactory.decodeByteArray(b, 0, b.size, size)
        val raw = BitmapFactory.decodeByteArray(b, 0, b.size, BitmapFactory.Options().apply { inSampleSize = Integer.highestOneBit((maxOf(size.outWidth, size.outHeight) / SIDE).coerceAtLeast(1)) })
        val turn = when (runCatching { ExifInterface(ByteArrayInputStream(b)).getAttributeInt(ExifInterface.TAG_ORIENTATION, 0) }.getOrDefault(0)) { ExifInterface.ORIENTATION_ROTATE_90 -> 90f; ExifInterface.ORIENTATION_ROTATE_180 -> 180f; ExifInterface.ORIENTATION_ROTATE_270 -> 270f; else -> 0f }
        if (raw == null || turn == 0f) raw else Bitmap.createBitmap(raw, 0, 0, raw.width, raw.height, Matrix().apply { postRotate(turn) }, true)
    })?.asImageBitmap()
} catch (_: java.io.IOException) { null } catch (_: OutOfMemoryError) { null }

/* a film read from memory: the phone's own player never sees a file */
private class InMemory(private val b: ByteArray) : MediaDataSource() {
    override fun getSize() = b.size.toLong()
    override fun readAt(at: Long, into: ByteArray, offset: Int, size: Int): Int {
        if (at >= b.size) return -1
        val n = minOf(size, (b.size - at).toInt()); System.arraycopy(b, at.toInt(), into, offset, n); return n
    }
    override fun close() {}
}
private fun firstImage(b: ByteArray): ImageBitmap? { val r = MediaMetadataRetriever(); return try { r.setDataSource(InMemory(b)); r.getFrameAtTime(0)?.asImageBitmap() } catch (_: RuntimeException) { null } finally { runCatching { r.release() } } }

/* in the card: each document whole, never cut; touched, it fills the screen */
@Composable
internal fun PapersView(all: List<Paper>, onOpen: (Paper) -> Unit) = Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
    val shape = RoundedCornerShape(16.dp)
    all.forEach { p ->
        val ratio = p.picture?.let { (it.width.toFloat() / it.height).coerceIn(.8f, 2f) } ?: 1.6f
        Box(Modifier.fillMaxWidth().heightIn(max = 320.dp).aspectRatio(ratio).clip(shape).background(Color.Black).testTag("doc_${p.path}").pressable(role = Role.Button) { onOpen(p) }, contentAlignment = Alignment.Center) {
            p.picture?.let { Image(it, null, Modifier.fillMaxSize(), contentScale = ContentScale.Fit) }
            if (p.film) Round(OmIcons.Play, stringResource(R.string.ad_play), 60)
        }
    }
}
/* a round button over a picture: white on a dark veil, readable whatever is behind */
@Composable
private fun Round(icon: Int, label: String, size: Int, modifier: Modifier = Modifier) = Box(modifier.size(size.dp).clip(CircleShape).background(Color(0x99000000)), contentAlignment = Alignment.Center) { OmIcon(icon, label, tint = Color.White, size = (size * .42f).dp) }

@Composable
internal fun WholePaper(p: Paper, onClose: () -> Unit) = Dialog(onClose, DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false)) {
    Box(Modifier.fillMaxSize().background(Color.Black).testTag("doc_full")) {
        if (p.film) Film(p.bytes) else p.picture?.let { Closer(it) }
        Round(OmIcons.Close, stringResource(R.string.close), 46, Modifier.align(Alignment.TopEnd).safeDrawingPadding().padding(12.dp).testTag("doc_close").pressable(role = Role.Button) { onClose() })
    }
}
/* two fingers bring it closer, two touches too: a number on a document has to be read */
@Composable
private fun Closer(picture: ImageBitmap) = BoxWithConstraints(Modifier.fillMaxSize()) {
    var k by remember { mutableFloatStateOf(1f) }; var at by remember { mutableStateOf(Offset.Zero) }
    val w = constraints.maxWidth.toFloat(); val h = constraints.maxHeight.toFloat()
    fun held(o: Offset, scale: Float) = Offset(o.x.coerceIn(-w * (scale - 1) / 2, w * (scale - 1) / 2), o.y.coerceIn(-h * (scale - 1) / 2, h * (scale - 1) / 2))
    Image(picture, null, Modifier.fillMaxSize()
        .pointerInput(Unit) { detectTapGestures(onDoubleTap = { if (k > 1f) { k = 1f; at = Offset.Zero } else { k = 2.5f; at = held((Offset(w / 2, h / 2) - it) * 1.5f, 2.5f) } }) }
        .pointerInput(Unit) { detectTransformGestures { _, pan, zoom, _ -> k = (k * zoom).coerceIn(1f, 6f); at = held(at + pan, k) } }
        .graphicsLayer { scaleX = k; scaleY = k; translationX = at.x; translationY = at.y; transformOrigin = TransformOrigin.Center }, contentScale = ContentScale.Fit)
}

@Composable
private fun Film(bytes: ByteArray) = Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
    val film = remember { FilmPlayer(bytes) }; var part by remember { mutableFloatStateOf(0f) }
    AndroidView({ c -> TextureView(c).apply { surfaceTextureListener = film; film.view = this } }, Modifier.fillMaxSize(), onRelease = { film.end() })
    LaunchedEffect(film) { while (true) withFrameMillis { part = film.part() } }
    Box(Modifier.fillMaxSize().testTag("film").pressable(role = Role.Button) { film.toggle() }, contentAlignment = Alignment.Center) { if (!film.playing) Round(OmIcons.Play, stringResource(R.string.ad_play), 72) }
    Box(Modifier.align(Alignment.BottomCenter).safeDrawingPadding().padding(24.dp).fillMaxWidth().height(4.dp).clip(CircleShape).background(Color(0x55FFFFFF))) { Box(Modifier.fillMaxHeight().fillMaxWidth(part).background(OmColors.Blue600)) }
}
private class FilmPlayer(private val bytes: ByteArray) : TextureView.SurfaceTextureListener {
    var playing by mutableStateOf(false); private set
    var view: TextureView? = null
    private var player: MediaPlayer? = null
    override fun onSurfaceTextureAvailable(t: SurfaceTexture, w: Int, h: Int) {
        val p = MediaPlayer(); player = p
        try {
            p.setDataSource(InMemory(bytes)); p.setSurface(Surface(t)); p.setOnVideoSizeChangedListener { _, _, _ -> fit() }
            p.setOnPreparedListener { fit(); it.start(); playing = true }; p.setOnCompletionListener { playing = false }; p.setOnErrorListener { _, _, _ -> playing = false; true }; p.prepareAsync()
        } catch (_: Exception) { end() }
    }
    override fun onSurfaceTextureSizeChanged(t: SurfaceTexture, w: Int, h: Int) = fit()
    override fun onSurfaceTextureDestroyed(t: SurfaceTexture): Boolean { end(); return true }
    override fun onSurfaceTextureUpdated(t: SurfaceTexture) {}
    /* whole, never deformed */
    private fun fit() { val v = view ?: return; val p = player ?: return; val vw = p.videoWidth; val vh = p.videoHeight; if (vw == 0 || vh == 0 || v.width == 0) return
        val s = minOf(v.width.toFloat() / vw, v.height.toFloat() / vh); v.setTransform(Matrix().apply { setScale(vw * s / v.width, vh * s / v.height, v.width / 2f, v.height / 2f) }) }
    fun toggle() { val p = player ?: return; try { if (p.isPlaying) { p.pause(); playing = false } else { p.start(); playing = true } } catch (_: IllegalStateException) {} }
    fun part(): Float = try { player?.takeIf { it.duration > 0 }?.let { (it.currentPosition.toFloat() / it.duration).coerceIn(0f, 1f) } ?: 0f } catch (_: IllegalStateException) { 0f }
    fun end() { runCatching { player?.release() }; player = null; playing = false }
}
