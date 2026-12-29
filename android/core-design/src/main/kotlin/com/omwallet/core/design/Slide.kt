package com.omwallet.core.design

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.Orientation
import androidx.compose.foundation.gestures.draggable
import androidx.compose.foundation.gestures.rememberDraggableState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.disabled
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch
import kotlin.math.roundToInt

/* 16.0.0 — « slide to confirm »: a money action that cannot be done by a stray tap. The thumb follows the finger, the fill follows the thumb; released before the
   end it springs back, at the end the phone clicks and the action starts. The thumb then turns until the server has answered; [failed] sends it back.
   A screen reader confirms it with one action (double tap), as a button. */
@Composable
fun SlideToConfirm(text: String, busyText: String, busy: Boolean, modifier: Modifier = Modifier, enabled: Boolean = true, failed: Any? = null, onConfirm: () -> Unit) {
    val reduced = LocalOmMotion.current.reduced
    val haptics = rememberOmHaptics(); val scope = rememberCoroutineScope()
    val rtl = LocalLayoutDirection.current == LayoutDirection.Rtl
    val x = remember { Animatable(0f) }                                         // 0 at the start, 1 at the end
    var track by remember { mutableFloatStateOf(1f) }; var fired by remember { mutableStateOf(false) }
    val confirm by rememberUpdatedState(onConfirm)
    val thumb = 54.dp; val inset = 4.dp
    val range = with(LocalDensity.current) { (track - (thumb + inset * 2).toPx()).coerceAtLeast(1f) }
    fun fire() { if (fired || busy || !enabled) return; fired = true; haptics.confirm(); scope.launch { if (reduced) x.snapTo(1f) else x.animateTo(1f, OmSprings.standard()) }; confirm() }
    LaunchedEffect(busy, failed) { if (!busy && fired) { fired = false; if (reduced) x.snapTo(0f) else x.animateTo(0f, OmSprings.spatial()) } }
    val drag = rememberDraggableState { d -> scope.launch { x.snapTo((x.value + (if (rtl) -d else d) / range).coerceIn(0f, 1f)) } }
    val spin = if (busy && !reduced) rememberInfiniteTransition(label = "slide").animateFloat(0f, 360f, infiniteRepeatable(tween(900, easing = LinearEasing)), label = "spin") else null
    val light = if (!busy && enabled && !reduced) rememberInfiniteTransition(label = "slide-l").animateFloat(-0.4f, 1.4f, infiniteRepeatable(tween(2600, easing = LinearEasing)), label = "light") else null
    val grow by animateFloatAsState(if (busy) 1f else 0f, tween(if (reduced) 0 else 260), label = "busy")
    val shape = RoundedCornerShape(50); val ink = OmColors.Ink
    Box(
        modifier.fillMaxWidth().height(62.dp).onSizeChanged { track = it.width.toFloat() }.clip(shape).background(OmColors.Track).border(1.dp, OmColors.Edge, shape)
            .drawBehind {
                /* the fill grows behind the thumb */
                val w = (thumb + inset * 2).toPx() + range * x.value
                val p = x.value.coerceIn(0f, 1f)
                drawRoundRect(Brush.horizontalGradient(listOf(OmColors.FillHi, OmColors.FillLo)), Offset(if (rtl) size.width - w else 0f, 0f), Size(w, size.height), CornerRadius(size.height / 2), alpha = 0.25f + 0.75f * p)
            }
            .semantics(mergeDescendants = true) { role = Role.Button; contentDescription = if (busy) busyText else text; if (!enabled || busy) disabled(); onClick { fire(); true } }
            .draggable(drag, Orientation.Horizontal, enabled = enabled && !busy, onDragStopped = { if (x.value > 0.86f) fire() else if (reduced) x.snapTo(0f) else x.animateTo(0f, OmSprings.spatial()) }),
        contentAlignment = Alignment.CenterStart,
    ) {
        val at = x.value
        Text(
            if (busy) busyText else text, style = MaterialTheme.typography.labelLarge, textAlign = TextAlign.Center,
            color = if (at > 0.5f || busy) Color.White else if (enabled) ink else OmColors.InkSecondary,
            modifier = Modifier.fillMaxWidth().padding(horizontal = 66.dp).graphicsLayer { alpha = if (busy) grow else (1f - at * 1.5f).coerceIn(0f, 1f) }
                .drawBehind { },
        )
        Box(
            Modifier.offset { IntOffset(((inset.toPx() + range * x.value) * (if (rtl) -1 else 1)).roundToInt().let { if (rtl) -it else it }, 0) }.size(thumb).clip(CircleShape).background(Color.White)
                .drawBehind {
                    light?.let { l -> val c = size.width * l.value; drawRect(Brush.linearGradient(listOf(Color.Transparent, OmColors.FillHi.copy(alpha = 0.16f), Color.Transparent), Offset(c - 40f, 0f), Offset(c + 40f, size.height))) }
                    if (busy) drawArc(OmColors.FillLo, (spin?.value ?: 0f) - 90f, 270f, false, Offset(size.width * 0.24f, size.height * 0.24f), Size(size.width * 0.52f, size.height * 0.52f), style = Stroke(3.dp.toPx(), cap = StrokeCap.Round))
                },
            contentAlignment = Alignment.Center,
        ) { if (!busy) OmIcon(OmIcons.Chevron, null, tint = OmColors.FillLo, size = 24.dp) }
    }
}
