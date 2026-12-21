package com.omwallet.core.design

import androidx.compose.animation.Crossfade
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.foundation.layout.size
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/* ==========================================================================================================================================
   15.6.0 — the three honest faces of a result.
   « Pending » is an orbit that keeps turning: it never shows a check, because nothing is confirmed yet (only the server, through the administrator,
   decides). « Done » is the SuccessMark. « Failed » is a ring that closes, a cross that is written, and one short shake with a warning tick.
   Everything is drawn (Canvas / graphicsLayer); under « remove animations » each mark is its final picture at once and nothing turns.
   ========================================================================================================================================== */

enum class Outcome { Pending, Done, Failed }

/** What a list of steps says about the whole: any failed step fails it, all done completes it, anything else is still on its way. */
fun outcomeOf(steps: List<StepState>): Outcome = when {
    steps.any { it == StepState.Failed } -> Outcome.Failed
    steps.isNotEmpty() && steps.all { it == StepState.Done } -> Outcome.Done
    else -> Outcome.Pending
}

/** The mark of a result. When the outcome changes (« In progress » → « Confirmed ») the old mark fades out and the new one writes itself. */
@Composable
fun OutcomeMark(outcome: Outcome, modifier: Modifier = Modifier, size: Dp = 76.dp) {
    Crossfade(outcome, modifier, animationSpec = tween(if (LocalOmMotion.current.reduced) 0 else 240), label = "outcome") { o ->
        when (o) {
            Outcome.Pending -> PendingMark(size = size)
            Outcome.Done -> SuccessMark(size = size)
            Outcome.Failed -> FailedMark(size = size)
        }
    }
}

/** « In progress »: a soft disc that breathes, a thin ring, and a comet that turns around it. Still (a quarter of the ring drawn) under « remove animations ». */
@Composable
fun PendingMark(modifier: Modifier = Modifier, size: Dp = 76.dp, color: Color = OmColors.Blue600) {
    val reduced = LocalOmMotion.current.reduced
    val clock = if (reduced) null else rememberInfiniteTransition(label = "pending")
    val spin = clock?.animateFloat(0f, 360f, infiniteRepeatable(tween(1500, easing = LinearEasing)), label = "spin")
    val breath = clock?.animateFloat(0f, 1f, infiniteRepeatable(tween(2200, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "breath")
    Canvas(modifier.size(size)) {
        val w = this.size.width; val stroke = w * 0.065f; val r = (w - stroke) / 2f - w * 0.06f; val c = center
        val b = breath?.value ?: 0f
        drawCircle(color.copy(alpha = 0.10f + 0.07f * b), radius = r * (0.96f + 0.04f * b), center = c)
        drawCircle(color.copy(alpha = 0.20f), radius = r, center = c, style = Stroke(stroke))
        rotate(spin?.value ?: -50f, c) {
            val tail = Brush.sweepGradient(colorStops = arrayOf(0f to color.copy(alpha = 0f), 0.7f to color.copy(alpha = 0.85f), 1f to color), center = c)
            drawArc(tail, startAngle = 0f, sweepAngle = if (reduced) 110f else 360f, useCenter = false, topLeft = Offset(c.x - r, c.y - r), size = Size(r * 2, r * 2), style = Stroke(stroke, cap = StrokeCap.Round))
            drawCircle(color, radius = stroke * 0.8f, center = Offset(c.x + r, c.y))
        }
        drawCircle(color, radius = w * 0.045f * (0.85f + 0.3f * b), center = c)
    }
}

/** « Refused / failed »: the ring closes in the error colour, a cross is written inside, then one short shake and a warning tick. */
@Composable
fun FailedMark(modifier: Modifier = Modifier, size: Dp = 76.dp, color: Color = OmColors.Error) {
    val reduced = LocalOmMotion.current.reduced
    val haptics = rememberOmHaptics()
    val t = remember { Animatable(if (reduced) 1f else 0f) }
    LaunchedEffect(Unit) {
        if (reduced) return@LaunchedEffect
        launch { delay(520); haptics.warn() }
        t.animateTo(1f, tween(900, easing = LinearEasing))
    }
    Canvas(
        modifier.size(size).graphicsLayer {
            val s = seg(t.value, 0.66f, 1f)
            translationX = kotlin.math.sin(s * Math.PI.toFloat() * 5f) * (1f - s) * 6.dp.toPx()
        },
    ) {
        val p = t.value
        val w = this.size.width; val stroke = w * 0.065f; val r = (w - stroke) / 2f - w * 0.06f; val c = center
        drawCircle(color.copy(alpha = 0.14f * seg(p, 0.25f, 0.6f)), radius = r, center = c)
        drawArc(color, -90f, 360f * seg(p, 0f, 0.42f), false, Offset(c.x - r, c.y - r), Size(r * 2, r * 2), style = Stroke(stroke, cap = StrokeCap.Round))
        val a = w * 0.34f; val b = w * 0.66f
        val k = seg(p, 0.42f, 0.8f)
        val half = k.coerceAtMost(0.5f) * 2f; val rest = ((k - 0.5f) * 2f).coerceAtLeast(0f)       // first stroke, then the second
        drawLine(color, Offset(a, a), Offset(a + (b - a) * half, a + (b - a) * half), stroke * 1.15f, StrokeCap.Round)
        if (rest > 0f) drawLine(color, Offset(b, a), Offset(b - (b - a) * rest, a + (b - a) * rest), stroke * 1.15f, StrokeCap.Round)
    }
}
