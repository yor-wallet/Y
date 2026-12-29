package com.omwallet.feature.usbkey

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.absolutePadding
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.AbsoluteAlignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.imageResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import com.omwallet.core.design.LocalOmMotion
import com.omwallet.core.design.rememberOmHaptics
import com.omwallet.core.ui.R as Ui
import androidx.compose.ui.res.stringResource
import kotlin.math.PI
import kotlin.math.sin

/* ============================================================
   16.0.0 — THE PORT, LIVE. The bottom of a phone and the Amvora key, rendered in 3D once (tools/key3d) and moved here at the screen's own refresh rate.
   What it shows is the real port: the key hovers while nothing is plugged in, slides into the socket when Android reports the stick, comes out when it is pulled,
   and the line of light on its glass is the real progress of the writing.
   Coordinates: the images are 1600 × 940, 160 px for 1 cm; the socket's mouth is at (496, 470); one centimetre along the key is (139, 28) px on the picture.
   ============================================================ */
private const val W = 1600f; private const val H = 940f; private const val CM = 160f
private const val LIP = 485f                                    // left of this line, the phone's edge hides the plug
private fun at(x: Float, y: Float = 0f, z: Float = 0f) = Offset(496f + CM * (0.8678f * x - 0.4969f * z), 470f + CM * (0.1751f * x - 0.9359f * y + 0.3057f * z))

internal enum class StageMode { Port, Writing, Done }

@Composable
internal fun KeyStage(port: Port, modifier: Modifier = Modifier, mode: StageMode = StageMode.Port, progress: Float = 0f) {
    val res = LocalContext.current.resources; val reduced = LocalOmMotion.current.reduced; val haptics = rememberOmHaptics()
    val phone = remember(res) { ImageBitmap.imageResource(res, R.drawable.usb_phone) }; val stick = remember(res) { ImageBitmap.imageResource(res, R.drawable.usb_stick) }
    val inside = port !is Port.Empty
    /* how far the plug is from its place, in centimetres: 1.75 away, −0.66 fully in */
    val gap = animateFloatAsState(if (inside) -0.66f else 1.75f, if (reduced) snap() else spring(dampingRatio = 0.74f, stiffness = 190f), label = "plug")
    val lit = animateFloatAsState(if (port is Port.Ready) 1f else 0f, tween(if (reduced) 0 else 520), label = "lit")
    val done = animateFloatAsState(if (mode == StageMode.Done) 1f else 0f, tween(if (reduced) 0 else 420), label = "done")
    val sent = animateFloatAsState(if (mode == StageMode.Port) 0f else progress, tween(if (reduced) 0 else 420), label = "sent")
    /* the clock runs only while something moves: the key hovering, or data going through */
    val moving = !reduced && (!inside || mode == StageMode.Writing || port is Port.Reading)
    val clock = if (moving) rememberInfiniteTransition(label = "stage").animateFloat(0f, 1f, infiniteRepeatable(tween(4200, easing = LinearEasing)), label = "clock") else null
    LaunchedEffect(port is Port.Ready) { if (port is Port.Ready) haptics.confirm() }

    Box(modifier.fillMaxWidth().aspectRatio(W / H).clip(RoundedCornerShape(32.dp)).background(Brush.linearGradient(listOf(Color(0xFF0A1F5C), Color(0xFF030A1F))))) {
        Canvas(Modifier.fillMaxSize()) {
            val k = size.width / W; val t = clock?.value ?: 0f; val wave = sin(t * 2 * PI).toFloat()
            val cm = gap.value + if (inside) 0f else 0.16f * wave
            val move = Offset((at(cm).x - at(0f).x) * k, (at(cm).y - at(0f).y) * k + if (inside) 0f else -5f * k * wave)
            fun DrawScope.glow(p: Offset, r: Float, c: Color) = drawCircle(Brush.radialGradient(listOf(c, Color.Transparent), p, r), r, p, blendMode = BlendMode.Plus)
            val mouth = at(0.05f) * k
            glow(Offset(mouth.x + 210 * k, mouth.y), 620 * k, Color(0xFF2F6CF6).copy(alpha = 0.20f + 0.16f * lit.value))
            image(phone, Offset.Zero, k)
            image(stick, move, k)
            clipRect(right = LIP * k) { image(phone, Offset.Zero, k) }
            /* light around the socket once the stick answers */
            if (lit.value > 0f) glow(mouth, (120 + 50 * lit.value) * k, Color(0xFF6D9CFF).copy(alpha = 0.55f * lit.value))
            /* the line on the glass: what has been written so far; green once it has been read back */
            val a = at(2.72f, 0f, 0.446f) * k + move; val b = at(4.02f, 0f, 0.446f) * k + move; val green = Color(0xFF35E0A1); val violet = Color(0xFF9CC0FF)
            val line = androidx.compose.ui.graphics.lerp(violet, green, done.value)
            if (sent.value > 0f || mode == StageMode.Writing) {
                drawLine(Color.White.copy(alpha = 0.12f), a, b, 9 * k, StrokeCap.Round)
                val p = androidx.compose.ui.geometry.lerp(a, b, sent.value.coerceIn(0.02f, 1f)); drawLine(line, a, p, 9 * k, StrokeCap.Round); glow(p, 46 * k, line.copy(alpha = 0.7f))
            }
            val led = at(4.28f, 0f, 0.446f) * k + move
            if (inside) glow(led, (30 + 12 * (if (mode == StageMode.Writing) sin(t * 26 * PI).toFloat() else 0f)) * k, line.copy(alpha = 0.9f))
            /* data really on its way: beads of light from the phone into the key */
            if (mode == StageMode.Writing && !reduced) repeat(5) { i -> val u = (t * 3f + i / 5f) % 1f; val p = androidx.compose.ui.geometry.lerp(at(0.7f, 0f, 0.42f) * k + move, a, u); glow(p, 20 * k, violet.copy(alpha = (0.9f * sin(u * PI)).toFloat().coerceIn(0f, 1f))) }
        }
        Column(Modifier.align(AbsoluteAlignment.TopRight).fillMaxWidth(0.62f).absolutePadding(top = 18.dp, right = 18.dp).semantics { liveRegion = LiveRegionMode.Polite }, verticalArrangement = Arrangement.spacedBy(3.dp)) {
            val line = when { mode == StageMode.Writing -> stringResource(Ui.string.uk_writing); mode == StageMode.Done -> stringResource(Ui.string.uk_unplug)
                port is Port.Ready -> stringResource(Ui.string.uk_port_ready); port is Port.Reading -> stringResource(Ui.string.uk_port_reading); port is Port.Unreadable -> stringResource(Ui.string.uk_port_bad); else -> stringResource(Ui.string.uk_port_empty) }
            AnimatedContent(line, transitionSpec = { (fadeIn(tween(220)) + slideInVertically { it / 3 }) togetherWith (fadeOut(tween(120)) + slideOutVertically { -it / 3 }) }, label = "port") { s ->
                Text(s, style = MaterialTheme.typography.titleMedium, color = Color.White, maxLines = 3)
            }
            (port as? Port.Ready)?.takeIf { mode == StageMode.Port }?.let { Text(it.drive.name, style = MaterialTheme.typography.bodySmall, color = Color.White.copy(alpha = 0.72f), maxLines = 1) }
        }
    }
}

private fun DrawScope.image(b: ImageBitmap, by: Offset, k: Float) =
    drawImage(b, IntOffset.Zero, IntSize(b.width, b.height), IntOffset(by.x.toInt(), by.y.toInt()), IntSize((W * k).toInt(), (H * k).toInt()), filterQuality = FilterQuality.High)
