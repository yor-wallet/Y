package com.omwallet.core.design

import android.app.ActivityManager
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.os.Build
import android.os.PowerManager
import androidx.annotation.DrawableRes
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import java.lang.ref.SoftReference
import java.util.concurrent.ConcurrentHashMap
import kotlin.math.roundToInt

/* 16.0.0 — RIBBONS: the site's own moving backgrounds (css/amvora-ribbons.css), same drawings (tools/make-ribbons.py), same colours, same course.
   The drawing slides by exactly one of its own heights in 72 s, so the loop has no seam; a second drawing, the same one lit otherwise, comes and goes over it in 18 s.
   Only two numbers change (a position and an opacity), written on layers the graphics chip already holds, thirty times a second: no page is drawn or laid out again.
   Every page reads the same clock: a page that slides over another shows one continuous background.
   Still with « remove animations », in battery saver, and as soon as the app is out of sight. */
enum class RibbonTone {
    /* the background of the pages (white by day, night blue by night) · blue: opening, highlights · black: the wallet card */
    Sky, Blue, Black;
    fun art(dark: Boolean): List<Int> = when (this) {
        Sky -> listOf(if (dark) R.drawable.ribbon_black_a else R.drawable.ribbon_snow_a)
        Blue -> listOf(R.drawable.ribbon_blue_a, R.drawable.ribbon_blue_b)
        Black -> listOf(R.drawable.ribbon_black_a, R.drawable.ribbon_black_b)
    }
}

const val RIBBON_RUN_MS = 72_000L
/* the position (0–1 of the drawing's height) and the light (0–1) at a given moment */
fun ribbonAt(ms: Long): Pair<Float, Float> {
    val k = (ms % 18_000L) / 9_000f; val x = if (k <= 1f) k else 2f - k
    return (ms % RIBBON_RUN_MS) / RIBBON_RUN_MS.toFloat() to x * x * (3f - 2f * x)
}

private fun base(t: RibbonTone, dark: Boolean) = when (t) { RibbonTone.Blue -> Color(0xFF0A3DBE); RibbonTone.Black -> Color(0xFF030A1F); RibbonTone.Sky -> if (dark) Color(0xFF030A1F) else Color(0xFFE6EEFC) }
private fun veilStops(t: RibbonTone, dark: Boolean): List<Pair<Float, Float>>? = when (t) {
    RibbonTone.Blue -> listOf(0f to .70f, .72f to .60f, 1f to .34f); RibbonTone.Black -> listOf(0f to .72f, .58f to .52f, 1f to .14f); RibbonTone.Sky -> if (dark) listOf(0f to .78f, 1f to .78f) else null
}
private fun veilColor(t: RibbonTone) = if (t == RibbonTone.Blue) Color(0xFF031058) else Color(0xFF030A1F)
/* the veil over the drawing at [x] (0: the side where the words start), which keeps the words readable at every moment of the course (LookTest measures it) */
fun ribbonVeil(t: RibbonTone, dark: Boolean, x: Float): Color {
    val s = veilStops(t, dark) ?: return Color.Transparent
    val i = s.indexOfLast { it.first <= x }.coerceIn(0, s.size - 2); val (a, b) = s[i] to s[i + 1]
    return veilColor(t).copy(alpha = a.second + (b.second - a.second) * ((x - a.first) / (b.first - a.first)).coerceIn(0f, 1f))
}

/* the drawings, decoded once for the whole app, away from the screen's thread and at the exact width of the phone (never a dot too many in memory); given back when the
   phone needs memory. [chip]: kept by the graphics chip alone, without a second copy (the app itself asks for it; a picture drawn without the chip could not use them). */
object RibbonArt {
    private val kept = ConcurrentHashMap<Int, SoftReference<ImageBitmap>>(); private val one = Mutex()
    @Volatile var chip = false
    private const val DRAWN = 1290                                                             /* the width of the drawings */
    fun ready(@DrawableRes id: Int): ImageBitmap? = kept[id]?.get()
    suspend fun load(ctx: Context, @DrawableRes id: Int): ImageBitmap = ready(id) ?: withContext(Dispatchers.IO) { one.withLock {
        ready(id) ?: BitmapFactory.decodeResource(ctx.resources, id, BitmapFactory.Options().apply {
            val m = ctx.resources.displayMetrics; val w = minOf(m.widthPixels, m.heightPixels).coerceIn(360, DRAWN)
            val poor = (ctx.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager)?.isLowRamDevice == true
            inDensity = DRAWN; inTargetDensity = if (poor) w / 2 else w; inScreenDensity = inTargetDensity
            if (chip && Build.VERSION.SDK_INT >= 28) inPreferredConfig = Bitmap.Config.HARDWARE
        }).asImageBitmap().also { it.prepareToDraw(); kept[id] = SoftReference(it) }
    } }
    /* called while the opening screen is still up, so that the first page is complete at once */
    suspend fun warm(ctx: Context, dark: Boolean) { (RibbonTone.Sky.art(dark) + RibbonTone.Black.art(dark)).distinct().forEach { load(ctx, it) } }
}

/* true while the app is on screen */
@Composable
internal fun rememberSeen(): Boolean {
    val owner = LocalLifecycleOwner.current
    var seen by remember(owner) { mutableStateOf(owner.lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)) }
    DisposableEffect(owner) {
        val o = LifecycleEventObserver { _, _ -> seen = owner.lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED) }
        owner.lifecycle.addObserver(o); onDispose { owner.lifecycle.removeObserver(o) }
    }
    return seen
}
/* nothing moves by itself with « remove animations » or in battery saver */
@Composable
internal fun rememberStill(): Boolean { val ctx = LocalContext.current; val saver = remember { (ctx.getSystemService(Context.POWER_SERVICE) as? PowerManager)?.isPowerSaveMode == true }; return LocalOmMotion.current.reduced || saver }

@Composable
fun Ribbons(tone: RibbonTone, modifier: Modifier = Modifier) {
    val ctx = LocalContext.current; val dark = OmColors.IsDark
    val art = remember(tone, dark) { tone.art(dark) }
    val pictures by produceState(art.map { RibbonArt.ready(it) }, art) { value = art.map { RibbonArt.load(ctx, it) } }
    val here = remember(art) { pictures.all { it != null } }                                     /* already in memory: no fade */
    val shown by animateFloatAsState(if (here || pictures.all { it != null }) 1f else 0f, tween(if (here) 0 else 260), label = "ribbons")
    val clock = rememberAmbient()
    val rtl = LocalLayoutDirection.current == LayoutDirection.Rtl
    val stops = remember(tone, dark) { veilStops(tone, dark)?.map { (x, a) -> x to veilColor(tone).copy(alpha = a) }?.toTypedArray() }
    Box(modifier.clipToBounds().background(base(tone, dark)).graphicsLayer { scaleX = if (rtl) -1f else 1f }) {
        pictures.forEachIndexed { i, p -> if (p != null) Spacer(
            Modifier.fillMaxSize()
                .graphicsLayer {
                    val (shift, light) = ribbonAt(clock.longValue)
                    compositingStrategy = CompositingStrategy.ModulateAlpha
                    translationY = -(shift * turn(size.width, size.height, p)).roundToInt().toFloat(); alpha = shown * (if (i == 0) 1f else light)
                }
                .drawBehind {
                    val h = turn(size.width, size.height, p); val to = IntSize(size.width.roundToInt(), h)
                    for (k in 0..1) drawImage(p, IntOffset.Zero, IntSize(p.width, p.height), IntOffset(0, k * h), to, filterQuality = FilterQuality.Medium)
                },
        ) }
        if (stops != null) Spacer(Modifier.fillMaxSize().drawBehind { drawRect(Brush.horizontalGradient(*stops)) })
    }
}
/* the height of one turn, in whole pixels: the drawing at its own shape, or taller when the place is taller */
private fun turn(w: Float, h: Float, p: ImageBitmap): Int = maxOf(w * p.height / p.width, h).roundToInt().coerceAtLeast(1)
