package com.omwallet.core.design

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.VectorConverter
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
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

/* 15.6.0 — the rings of the balance card, alive but quiet.
   They grow out of the top-right corner, one after the other, the first time the card is shown; when the total changes (a live price move,
   a deposit) one more ring leaves the corner and fades. Everything is drawn from Animatable values read in the DRAW phase: no recomposition,
   no continuous animation, so the card costs nothing while it sits still. Under « remove animations » the rings are simply there. */
@Composable
fun Modifier.heroRings(pulseKey: Any?): Modifier {
    val reduced = LocalOmMotion.current.reduced
    val intro = remember { Animatable(if (reduced) 1f else 0f) }
    val ping = remember { Animatable(1f) }
    LaunchedEffect(Unit) { if (!reduced) intro.animateTo(1f, tween(1250, easing = FastOutSlowInEasing)) }
    val first = remember { booleanArrayOf(true) }
    val last = remember { longArrayOf(Long.MIN_VALUE / 4) }
    LaunchedEffect(pulseKey) {
        // the first value is the card appearing, not a change: only a LATER change sends a ring out
        if (first[0]) { first[0] = false; return@LaunchedEffect }
        if (reduced || pulseKey == null) return@LaunchedEffect
        val now = System.nanoTime() / 1_000_000L
        if (now - last[0] < 2500L) return@LaunchedEffect             // a busy market never turns the card into a beacon
        last[0] = now
        ping.snapTo(0f)
        ping.animateTo(1f, tween(1000, easing = FastOutSlowInEasing))
    }
    return drawBehind {
        val c = Offset(size.width * 0.92f, size.height * 0.04f)
        val line = Stroke(1.dp.toPx())
        RINGS.forEachIndexed { i, (r, a) ->
            val p = seg(intro.value, i * 0.11f, 0.56f + i * 0.11f)          // each ring starts a little after the one inside it
            if (p > 0f) drawCircle(Color.White.copy(alpha = a * p), r.dp.toPx() * (0.5f + 0.5f * p), c, style = line)
        }
        val k = ping.value
        if (k < 1f) drawCircle(Color.White.copy(alpha = 0.22f * (1f - k)), (60f + 190f * k).dp.toPx(), c, style = line)
    }
}

/* radius in dp and strength of the four rings (the same drawing as 15.5.0) */
private val RINGS = listOf(70f to 0.11f, 112f to 0.08f, 154f to 0.058f, 196f to 0.042f)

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
