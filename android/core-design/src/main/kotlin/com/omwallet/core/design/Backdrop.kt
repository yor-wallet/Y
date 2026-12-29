package com.omwallet.core.design

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.VectorConverter
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch

/* 15.6.0 — the card answers the finger: where it lands, a flat disc and two thin rings open under it, follow it with a soft spring while it
   moves, and close when it lifts. Only OBSERVES the touch (initial pass, nothing consumed), so every control on the card and the list scroll
   keep working. Drawn behind the content, flat (no gradient, no shadow); nothing is installed under « remove animations ». */
@Composable
fun Modifier.touchRings(): Modifier {
    if (LocalOmMotion.current.reduced) return this
    val scope = rememberCoroutineScope()
    val open = remember { Animatable(0f) }
    val at = remember { Animatable(Offset.Zero, Offset.VectorConverter) }
    return this
        .pointerInput(Unit) {
            awaitEachGesture {
                val down = awaitFirstDownObserved()
                scope.launch { at.snapTo(down); open.animateTo(1f, spring(dampingRatio = 0.62f, stiffness = Spring.StiffnessMediumLow)) }
                while (true) {
                    val e = awaitPointerEventObserved()
                    val p = e.changes.firstOrNull() ?: break
                    if (!p.pressed) break
                    scope.launch { at.animateTo(p.position, spring(dampingRatio = 1f, stiffness = Spring.StiffnessMedium)) }
                }
                scope.launch { open.animateTo(0f, tween(420, easing = FastOutSlowInEasing)) }
            }
        }
        .drawBehind {
            val k = open.value
            if (k <= 0.001f) return@drawBehind
            val c = at.value
            val line = Stroke(1.dp.toPx())
            drawCircle(Color.White.copy(alpha = 0.10f * k), (22f + 46f * k).dp.toPx(), c)
            drawCircle(Color.White.copy(alpha = 0.34f * k), (30f + 52f * k).dp.toPx(), c, style = line)
            drawCircle(Color.White.copy(alpha = 0.16f * k), (44f + 86f * k).dp.toPx(), c, style = line)
        }
}

/* observe-only reads of the touch: the initial pass sees events before the children and nothing is consumed */
private suspend fun androidx.compose.ui.input.pointer.AwaitPointerEventScope.awaitFirstDownObserved(): Offset {
    while (true) {
        val e = awaitPointerEvent(PointerEventPass.Initial)
        val p = e.changes.firstOrNull { it.pressed && !it.previousPressed } ?: continue
        return p.position
    }
}

private suspend fun androidx.compose.ui.input.pointer.AwaitPointerEventScope.awaitPointerEventObserved() =
    awaitPointerEvent(PointerEventPass.Initial)
