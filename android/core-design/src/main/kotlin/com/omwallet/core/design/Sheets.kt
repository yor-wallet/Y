package com.omwallet.core.design

import android.os.Build
import android.view.WindowManager
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.statusBars
import androidx.compose.runtime.DisposableEffect
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.window.DialogWindowProvider
import java.util.function.Consumer
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog

/* true while the app is locked: a sheet or a dialog is a window of its own and would show above the lock, so they are closed until it opens again */
val LocalCovered = androidx.compose.runtime.staticCompositionLocalOf { false }

/* 16.0.0 — the site's windows (css/amvora-iphone.css): a sheet of glass, 8 dp away from every side, corners of 40, a hairline of light. What is behind is really blurred by the
   phone (Android 12 and later, off in battery saver); where the phone cannot, the glass is simply more opaque and the words stay as readable. */
@Composable
private fun rememberGlass(): Color {
    val view = LocalView.current; val dark = OmColors.IsDark
    val window = (view as? DialogWindowProvider ?: view.parent as? DialogWindowProvider)?.window
    var blurred by remember { mutableStateOf(false) }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) DisposableEffect(window) {
        val wm = view.context.getSystemService(WindowManager::class.java); val radius = (22 * view.resources.displayMetrics.density).toInt()
        val on = Consumer<Boolean> { can -> blurred = can && window != null; if (can) window?.apply { addFlags(WindowManager.LayoutParams.FLAG_BLUR_BEHIND); attributes = attributes.apply { blurBehindRadius = radius } } }
        wm.addCrossWindowBlurEnabledListener(on); onDispose { wm.removeCrossWindowBlurEnabledListener(on) }
    }
    return if (dark) Color(0xFF141C34).copy(alpha = if (blurred) .82f else .97f) else Color(0xFFFAFCFF).copy(alpha = if (blurred) .84f else .985f)
}
private val GlassLine: Color @Composable get() = if (OmColors.IsDark) Color(0x24FFFFFF) else Color(0x8CFFFFFF)

/* Bottom sheet: handle, title, content. It rises with a soft spring; a drag or a touch outside closes it. [mark]: what the sheet is about, drawn before its title; [note]: a line under it. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun OmSheet(title: String, onDismiss: () -> Unit, dismissible: Boolean = true, note: String? = null, mark: (@Composable () -> Unit)? = null, content: @Composable ColumnScope.() -> Unit) {
    if (LocalCovered.current) return
    val state = rememberModalBottomSheetState(skipPartiallyExpanded = true, confirmValueChange = { dismissible })
    ModalBottomSheet(
        onDismissRequest = { if (dismissible) onDismiss() }, sheetState = state,
        containerColor = Color.Transparent, contentColor = OmColors.Ink, scrimColor = OmColors.Scrim, tonalElevation = 0.dp,
        shape = RectangleShape, dragHandle = null, contentWindowInsets = { WindowInsets.statusBars },
    ) {
        val shape = RoundedCornerShape(OmRadius.Sheet)
        Column(
            Modifier.fillMaxWidth().navigationBarsPadding().imePadding().padding(start = 8.dp, end = 8.dp, bottom = 8.dp)
                .clip(shape).background(rememberGlass()).border(1.dp, GlassLine, shape).testTag("sheet").padding(horizontal = 20.dp).padding(top = 10.dp, bottom = 22.dp),
        ) {
            Box(Modifier.align(Alignment.CenterHorizontally).size(width = 36.dp, height = 5.dp).clip(CircleShape).background(OmColors.InkTertiary.copy(alpha = .45f)))
            Spacer(Modifier.height(14.dp))
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                if (mark == null && note == null) Text(title, style = MaterialTheme.typography.headlineSmall, color = OmColors.Ink)
                else Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                    mark?.invoke()
                    Column(Modifier.weight(1f)) {
                        Text(title, style = MaterialTheme.typography.headlineSmall, color = OmColors.Ink)
                        if (note != null) Text(note, style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary)
                    }
                }
                content()
            }
        }
    }
}

/* Glass dialog: always a title, context and at least one action — never an empty window. */
@Composable
fun OmDialog(title: String, body: String, confirm: String, onConfirm: () -> Unit, dismiss: String? = null, onDismiss: () -> Unit, tone: ChipTone = ChipTone.Neutral) {
    if (LocalCovered.current) return
    Dialog(onDismissRequest = onDismiss) {
        val reduced = LocalOmMotion.current.reduced
        var shown by remember { mutableStateOf(false) }
        val scale by animateFloatAsState(if (shown || reduced) 1f else 0.94f, OmSprings.spatial(), label = "dlg")
        androidx.compose.runtime.LaunchedEffect(Unit) { shown = true }
        val shape = RoundedCornerShape(36.dp)
        Column(
            Modifier.graphicsLayer { scaleX = scale; scaleY = scale }.clip(shape).background(rememberGlass()).border(1.dp, GlassLine, shape).padding(horizontal = 22.dp, vertical = 24.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp), horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            val dot = when (tone) { ChipTone.Success -> OmColors.Success; ChipTone.Failed -> OmColors.Error; ChipTone.Pending -> OmColors.Warning; ChipTone.Neutral -> null }
            if (dot != null) Box(Modifier.size(12.dp).clip(CircleShape).background(dot))
            Text(title, style = MaterialTheme.typography.titleLarge, color = OmColors.Ink, textAlign = TextAlign.Center)
            if (body.isNotBlank()) Text(body, style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary, textAlign = TextAlign.Center)
            Spacer(Modifier.height(2.dp))
            OmPrimaryButton(confirm, Modifier.testTag("ask_yes"), onClick = onConfirm)
            if (dismiss != null) OmSecondaryButton(dismiss, Modifier.testTag("ask_no"), onClick = onDismiss)
        }
    }
}

/* 6-digit code pad. The code is checked by the SERVER (verify_pin → one-time grant); this only collects it.
   16.0.0: round keys as on a phone, dots that fill with a spring, a short shake when the code is refused. The digits keep their order (1 2 3 left to right) in Arabic too. */
@Composable
fun PinPad(title: String, subtitle: String, error: String?, busy: Boolean, onComplete: (String) -> Unit, onCancel: () -> Unit, cancelLabel: String, deleteLabel: String = "delete") {
    var code by remember { mutableStateOf("") }
    val haptics = rememberOmHaptics(); val reduced = LocalOmMotion.current.reduced
    val shake = remember { Animatable(0f) }
    LaunchedEffect(error, busy, code.length == 6) {
        if (error == null || busy || code.length < 6) return@LaunchedEffect
        haptics.warn()
        if (!reduced) for (x in listOf(11f, -9f, 6f, -3f, 0f)) shake.animateTo(x, tween(52))
        code = ""
    }
    /* four rows of keys must fit under the dots on a small phone too */
    val key = ((androidx.compose.ui.platform.LocalConfiguration.current.screenHeightDp - 372) / 4 - 12).coerceIn(54, 76).dp
    Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(14.dp)) {
        if (title.isNotEmpty()) Text(title, style = MaterialTheme.typography.headlineSmall, color = OmColors.Ink, textAlign = TextAlign.Center)
        if (subtitle.isNotEmpty()) Text(subtitle, style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary, textAlign = TextAlign.Center)
        androidx.compose.runtime.CompositionLocalProvider(androidx.compose.ui.platform.LocalLayoutDirection provides LayoutDirection.Ltr) {
            Row(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.height(24.dp).graphicsLayer { translationX = shake.value * density }.semantics { contentDescription = "${code.length} / 6" }) {
                repeat(6) { i ->
                    val on by animateFloatAsState(if (i < code.length) 1f else 0f, if (reduced) tween(0) else OmSprings.expressive(), label = "dot")
                    val fill = if (error != null) OmColors.Error else OmColors.Fill; val empty = OmColors.Sky300
                    Box(Modifier.size(14.dp).drawBehind {
                        drawCircle(empty, size.minDimension / 2f - 1.dp.toPx(), style = androidx.compose.ui.graphics.drawscope.Stroke(1.6.dp.toPx()))
                        if (on > 0.01f) drawCircle(fill, size.minDimension / 2f * on.coerceAtMost(1.25f))
                    })
                }
            }
        }
        FieldError(error)
        androidx.compose.runtime.CompositionLocalProvider(androidx.compose.ui.platform.LocalLayoutDirection provides LayoutDirection.Ltr) {
            Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
                listOf("123", "456", "789", " 0<").forEach { row ->
                    Row(horizontalArrangement = Arrangement.spacedBy(22.dp)) {
                        row.forEach { k ->
                            if (k == ' ') Spacer(Modifier.size(key))
                            else {
                                val del = k == '<'; val can = !busy && (if (del) code.isNotEmpty() else code.length < 6)
                                Box(
                                    Modifier.size(key).clip(CircleShape).then(if (del) Modifier else Modifier.background(OmColors.GlassStrong).border(1.dp, OmColors.Edge, CircleShape))
                                        .pressable(enabled = can) { if (del) code = code.dropLast(1) else { code += k; if (code.length == 6) onComplete(code) } }
                                        .semantics { contentDescription = if (del) deleteLabel else k.toString() },
                                    contentAlignment = Alignment.Center,
                                ) {
                                    if (del) OmIcon(OmIcons.Delete, null, tint = if (code.isEmpty()) OmColors.InkTertiary else OmColors.Ink, size = 28.dp)
                                    else Text(k.toString(), style = MaterialTheme.typography.headlineMedium, color = OmColors.Ink)
                                }
                            }
                        }
                    }
                }
            }
        }
        OmSecondaryButton(cancelLabel, enabled = !busy, onClick = onCancel)
    }
}

/* Real-status steps: done / current / to do / failed. The check is written when a step becomes done; the current step breathes (only when motion is allowed).
   15.6.0: the steps are one line — a thin track joins the badges and draws itself up to the step being handled (success colour; the error colour when the
   next step failed); while a step is current, a short light travels on the stretch that follows it, so « in progress » is seen to be alive. [animate] = false
   (rows of a list that scrolls in and out) shows the track already drawn. Still under « remove animations ». */
enum class StepState { Done, Current, Todo, Failed }
@Composable
fun StatusSteps(steps: List<Pair<String, StepState>>, modifier: Modifier = Modifier, animate: Boolean = true) {
    val reduced = LocalOmMotion.current.reduced
    val n = steps.size
    var k = 0
    while (k < n - 1 && steps[k].second == StepState.Done && steps[k + 1].second != StepState.Todo) k++
    val still = reduced || !animate
    val fill = remember { Animatable(if (still) k.toFloat() else 0f) }
    LaunchedEffect(k, still) { if (still) fill.snapTo(k.toFloat()) else fill.animateTo(k.toFloat(), tween(480 + 140 * k, delayMillis = 160, easing = FastOutSlowInEasing)) }
    val current = steps.indexOfFirst { it.second == StepState.Current }
    val travel = if (!still && current in 0 until n - 1) rememberInfiniteTransition(label = "steps").animateFloat(0f, 1f, infiniteRepeatable(tween(1600, easing = LinearEasing)), label = "travel") else null
    val track = OmColors.Edge2; val ok = OmColors.Success; val bad = OmColors.Error; val live = OmColors.Blue600
    Row(
        modifier.fillMaxWidth().drawBehind {
            if (n < 2) return@drawBehind
            val rtl = layoutDirection == LayoutDirection.Rtl
            val col = size.width / n; val y = 11.dp.toPx(); val inset = 14.dp.toPx(); val sw = 2.dp.toPx()
            val dir = if (rtl) -1f else 1f
            fun x(i: Int): Float { val v = (i + 0.5f) * col; return if (rtl) size.width - v else v }
            for (i in 0 until n - 1) {
                val x0 = x(i) + dir * inset; val x1 = x(i + 1) - dir * inset
                drawLine(track, Offset(x0, y), Offset(x1, y), sw, StrokeCap.Round)
                val f = (fill.value - i).coerceIn(0f, 1f)
                if (f > 0f) drawLine(if (steps[i + 1].second == StepState.Failed) bad else ok, Offset(x0, y), Offset(x0 + (x1 - x0) * f, y), sw, StrokeCap.Round)
            }
            travel?.let { tv ->
                val x0 = x(current) + dir * inset; val x1 = x(current + 1) - dir * inset
                val half = kotlin.math.abs(x1 - x0) * 0.16f
                val cx = x0 + (x1 - x0) * tv.value
                clipRect(left = minOf(x0, x1), top = 0f, right = maxOf(x0, x1), bottom = size.height) {
                    drawLine(Brush.horizontalGradient(listOf(Color.Transparent, live, Color.Transparent), startX = cx - half, endX = cx + half), Offset(cx - half, y), Offset(cx + half, y), sw, StrokeCap.Round)
                }
            }
        },
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        steps.forEach { (label, st) ->
            Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
                StepBadge(st)
                Text(label, style = MaterialTheme.typography.labelSmall, color = if (st == StepState.Todo) OmColors.InkSecondary else OmColors.Ink, textAlign = TextAlign.Center)
            }
        }
    }
}
