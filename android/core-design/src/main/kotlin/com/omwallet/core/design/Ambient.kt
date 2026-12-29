package com.omwallet.core.design

import android.app.ActivityManager
import android.content.Context
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.RenderEffect
import android.graphics.Shader
import android.os.Build
import android.os.SystemClock
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.IntState
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.LongState
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.asComposeRenderEffect
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.rememberGraphicsLayer
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.PointerEventType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.delay
import kotlin.math.roundToInt

/* 16.0.0 — ONE CLOCK for everything that moves by itself (backgrounds, announcements): thirty ticks a second for the whole screen, and none at all as soon as
   nothing on screen reads it. Ten moving things cost one drawing, not ten. */
class Ambient internal constructor() {
    internal var readers by mutableIntStateOf(0)
    internal val now = mutableLongStateOf(SystemClock.uptimeMillis())
    internal val touches = mutableIntStateOf(0)
}
internal val LocalAmbient = staticCompositionLocalOf { Ambient() }

/* placed once by OmTheme */
@Composable
internal fun AmbientClock(a: Ambient) { if (a.readers > 0) LaunchedEffect(a) { while (true) { a.now.longValue = SystemClock.uptimeMillis(); delay(33) } } }

/* the time, kept running while [run] is true, the app is on screen, and the person has not asked for a still phone */
@Composable
fun rememberAmbient(run: Boolean = true): LongState {
    val a = LocalAmbient.current; val on = run && !rememberStill() && rememberSeen()
    DisposableEffect(a, on) { if (on) a.readers++; onDispose { if (on) a.readers-- } }
    return a.now
}
/* how many times a finger has landed on the page: what turns by itself waits while the person is busy */
@Composable fun rememberTouches(): IntState = LocalAmbient.current.touches
@Composable internal fun Modifier.countsTouches(): Modifier { val a = LocalAmbient.current
    return pointerInput(a) { awaitPointerEventScope { while (true) if (awaitPointerEvent(PointerEventPass.Initial).type == PointerEventType.Press) a.touches.intValue++ } } }
/* true when nothing may move by itself (« remove animations », battery saver) */
@Composable fun isStill(): Boolean = rememberStill()

/* 16.0.0 — LIVE GLASS, the iPhone's: what is really behind the panel, blurred and a little richer, thirty or a hundred and twenty times a second, by the graphics chip
   (Android 12 and later). Before Android 12, on a phone short of memory or in battery saver: the panel's own colour, denser. */
@Stable class Backdrop internal constructor(internal val layer: GraphicsLayer) { internal var at by mutableStateOf(Offset.Zero) }

@Composable
fun rememberBackdrop(): Backdrop? {
    val ctx = LocalContext.current
    val able = remember { Build.VERSION.SDK_INT >= 31 && (ctx.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager)?.isLowRamDevice != true && (ctx.getSystemService(Context.POWER_SERVICE) as? android.os.PowerManager)?.isPowerSaveMode != true }
    if (!able) return null
    val l = rememberGraphicsLayer(); return remember(l) { Backdrop(l) }
}
/* on the content that passes behind. A picture of the page made without the graphics chip (some « share the screen » tools) has no layers: the page is drawn as it is. */
fun Modifier.backdrop(b: Backdrop?): Modifier = if (b == null) this else onGloballyPositioned { b.at = it.positionInRoot() }
    .drawWithContent {
        if (!drawContext.canvas.nativeCanvas.isHardwareAccelerated) { drawContent(); return@drawWithContent }
        b.layer.record { this@drawWithContent.drawContent() }; drawLayer(b.layer)
    }

/* on the panel: [tint] over the live image, [dense] without it */
@Composable
fun Modifier.glass(b: Backdrop?, shape: Shape, tint: Color, dense: Color, blur: Dp = 24.dp): Modifier {
    if (b == null) return clip(shape).drawBehind { drawRect(dense) }
    val l = rememberGraphicsLayer(); var at by remember { mutableStateOf(Offset.Zero) }
    return onGloballyPositioned { at = it.positionInRoot() }.clip(shape).drawBehind {
        if (Build.VERSION.SDK_INT < 31 || !drawContext.canvas.nativeCanvas.isHardwareAccelerated) { drawRect(dense); return@drawBehind }
        val r = blur.toPx(); val m = (r * 2).roundToInt()                                         /* a margin, so that the edge of the panel is as soft as its middle */
        l.renderEffect = RenderEffect.createColorFilterEffect(ColorMatrixColorFilter(ColorMatrix().apply { setSaturation(1.5f) }), RenderEffect.createBlurEffect(r, r, Shader.TileMode.CLAMP)).asComposeRenderEffect()
        l.record(size = IntSize(size.width.roundToInt() + 2 * m, size.height.roundToInt() + 2 * m)) { translate(b.at.x - at.x + m, b.at.y - at.y + m) { drawLayer(b.layer) } }
        translate(-m.toFloat(), -m.toFloat()) { drawLayer(l) }
        drawRect(tint)
    }
}
