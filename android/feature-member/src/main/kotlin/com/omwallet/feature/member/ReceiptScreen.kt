package com.omwallet.feature.member

import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.asComposePath
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.testTag
import androidx.compose.ui.semantics.text
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.FileProvider
import androidx.core.graphics.PathParser
import androidx.lifecycle.compose.LifecycleStartEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.omwallet.core.data.Receipt
import com.omwallet.core.data.ReceiptState
import com.omwallet.core.design.LocalOmMotion
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmPrimaryButton
import com.omwallet.core.design.OmSecondaryButton
import com.omwallet.core.design.pressable
import com.omwallet.core.design.rememberOmHaptics
import com.omwallet.core.ui.Hair
import com.omwallet.core.ui.copyText
import com.omwallet.core.ui.LocalNotices
import com.omwallet.core.ui.OmPage
import com.omwallet.core.ui.QrCode
import com.omwallet.core.ui.R
import com.omwallet.core.ui.omViewModel
import com.omwallet.core.ui.qrMatrix
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlin.math.cos
import kotlin.math.pow
import kotlin.math.sin

/* the length of the opening, in milliseconds: the ticket rises, the check is written, the amount counts up */
private const val END = 1_500f
private fun span(ms: Float, from: Float, to: Float) = ((ms - from) / (to - from)).coerceIn(0f, 1f)
private fun soft(p: Float) = 1f - (1f - p).pow(4)

/* 16.0.0 — the receipt, the site's ticket: what the server recorded, a code that opens it again, and the same thing as a picture to share or to keep. */
@Composable
fun ReceiptScreen(id: String, onBack: () -> Unit) {
    val vm = omViewModel { OperationViewModel(it, id, receipt = true) }
    val s by vm.state.collectAsStateWithLifecycle()
    LifecycleStartEffect(Unit) { vm.watch(true); onStopOrDispose { vm.watch(false) } }
    val t = s.tx; val r = remember(t, s.reason, s.prices) { t?.let { Receipt.of(it, reason = s.reason) { sym -> s.prices[sym] } } }
    OmPage(stringResource(R.string.rc_t), onBack, tag = "receipt") {
        if (r == null) { item(key = "none") { NoOperation(s, vm::retry) }; return@OmPage }
        item(key = "ticket") { val face = rememberFace(r); Column(verticalArrangement = Arrangement.spacedBy(14.dp)) { Ticket(face); Doors(face) } }
    }
}

@Composable
private fun Ticket(f: ReceiptFace) {
    val still = LocalOmMotion.current.reduced; val haptics = rememberOmHaptics()
    /* once per opening — not again when one comes back to the page — and once more when the result arrives */
    var played by rememberSaveable { mutableStateOf<ReceiptState?>(null) }
    val clock = remember { Animatable(if (still || played == f.state) END else 0f) }
    LaunchedEffect(f.state) {
        if (played == f.state) return@LaunchedEffect
        val waited = played == ReceiptState.Wait; played = f.state
        if (f.state != ReceiptState.Wait) launch { if (!still) delay(430); if (f.state == ReceiptState.Done) haptics.confirm() else haptics.warn() }
        if (still) return@LaunchedEffect
        clock.snapTo(if (waited) 160f else 0f); clock.animateTo(END, tween((END - clock.value).toInt(), easing = LinearEasing))
    }
    val now = { clock.value }
    val glow = if (OmColors.IsDark) Color(0x2E4F86FF) else Color(0x24527BFF)
    Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp).graphicsLayer { val p = soft(span(now(), 0f, 520f)); alpha = span(now(), 0f, 220f); translationY = (1f - p) * 22.dp.toPx() }) {
        Part(first = true, last = false, glow, Modifier.padding(start = 20.dp, end = 20.dp, top = 30.dp, bottom = 26.dp)) { Head(f, now) }
        Part(first = false, last = false, null, Modifier.padding(start = 20.dp, end = 20.dp, top = 24.dp, bottom = 14.dp)) { Details(f) }
        Part(first = false, last = true, null, Modifier.padding(start = 20.dp, end = 20.dp, top = 24.dp, bottom = 22.dp)) { Seal(f) }
    }
}

/* ---------- the paper: three pieces one under the other; at each seam both sides are cut by a quarter of a circle, so that the page shows through ---------- */
private fun sheet(w: Float, h: Float, first: Boolean, last: Boolean, r: Float, n: Float) = Path().apply {
    if (first) { moveTo(0f, r); arcTo(Rect(0f, 0f, 2 * r, 2 * r), 180f, 90f, false); lineTo(w - r, 0f); arcTo(Rect(w - 2 * r, 0f, w, 2 * r), 270f, 90f, false) }
    else { moveTo(0f, n); arcTo(Rect(-n, -n, n, n), 90f, -90f, false); lineTo(w - n, 0f); arcTo(Rect(w - n, -n, w + n, n), 180f, -90f, false) }
    if (last) { lineTo(w, h - r); arcTo(Rect(w - 2 * r, h - 2 * r, w, h), 0f, 90f, false); lineTo(r, h); arcTo(Rect(0f, h - 2 * r, 2 * r, h), 90f, 90f, false) }
    else { lineTo(w, h - n); arcTo(Rect(w - n, h - n, w + n, h + n), 270f, -90f, false); lineTo(n, h); arcTo(Rect(-n, h - n, n, h + n), 0f, -90f, false) }
    close()
}
/* its edge, without the seams */
private fun edge(w: Float, h: Float, first: Boolean, last: Boolean, r: Float, n: Float) = Path().apply {
    fun left() { moveTo(0f, if (first) r else n); lineTo(0f, h - if (last) r else n) }
    fun right() { moveTo(w, if (first) r else n); lineTo(w, h - if (last) r else n) }
    left(); right()
    if (first) { moveTo(0f, r); arcTo(Rect(0f, 0f, 2 * r, 2 * r), 180f, 90f, false); lineTo(w - r, 0f); arcTo(Rect(w - 2 * r, 0f, w, 2 * r), 270f, 90f, false) }
    else { moveTo(0f, n); arcTo(Rect(-n, -n, n, n), 90f, -90f, false); moveTo(w - n, 0f); arcTo(Rect(w - n, -n, w + n, n), 180f, -90f, false) }
    if (last) { moveTo(w, h - r); arcTo(Rect(w - 2 * r, h - 2 * r, w, h), 0f, 90f, false); lineTo(r, h); arcTo(Rect(0f, h - 2 * r, 2 * r, h), 90f, 90f, false) }
    else { moveTo(w, h - n); arcTo(Rect(w - n, h - n, w + n, h + n), 270f, -90f, false); moveTo(n, h); arcTo(Rect(-n, h - n, n, h + n), 0f, -90f, false) }
}

@Composable
private fun Part(first: Boolean, last: Boolean, glow: Color?, inner: Modifier, content: @Composable ColumnScope.() -> Unit) {
    val card = OmColors.Card; val line = OmColors.Edge; val dash = OmColors.Edge2
    Column(Modifier.fillMaxWidth().drawWithCache {
        val r = 28.dp.toPx(); val n = 13.dp.toPx(); val w = size.width; val h = size.height
        val paper = sheet(w, h, first, last, r, n); val rim = edge(w, h, first, last, r, n); val rimStroke = Stroke(1.dp.toPx()); val cut = PathEffect.dashPathEffect(floatArrayOf(5.dp.toPx(), 5.dp.toPx()))
        val light = glow?.let { Brush.radialGradient(listOf(it, Color.Transparent), center = Offset(w / 2f, 0f), radius = maxOf(w * .62f, 1f)) }
        onDrawBehind {
            drawPath(paper, card); light?.let { drawPath(paper, it) }; drawPath(rim, line, style = rimStroke)
            if (!first) drawLine(dash, Offset(n + 9.dp.toPx(), 0f), Offset(w - n - 9.dp.toPx(), 0f), 1.5.dp.toPx(), StrokeCap.Round, cut)
        }
    }.then(inner), content = content)
}

/* ---------- the top: the mark of the result, what happened, how much ---------- */
@Composable
private fun Head(f: ReceiptFace, now: () -> Float) = Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
    val no = f.state == ReceiptState.No; val tone = when (f.state) { ReceiptState.Done -> OmColors.Blue600; ReceiptState.Wait -> OmColors.Warning; ReceiptState.No -> OmColors.Error }
    Box(Modifier.size(72.dp), contentAlignment = Alignment.Center) { if (f.state == ReceiptState.Wait) WaitBadge() else ResultBadge(!no, now) }
    Row(Modifier.padding(top = 20.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Box(Modifier.size(7.dp).background(tone, CircleShape))
        Text(f.title, Modifier.weight(1f, fill = false).testTag("rc_title"), style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold), color = OmColors.InkSecondary, textAlign = TextAlign.Center)
    }
    Amount(f, now)
    if (f.usd != null) Text("≈ " + f.usd, Modifier.padding(top = 4.dp).testTag("rc_usd"), style = MaterialTheme.typography.bodyMedium.copy(fontSize = 14.sp, textDirection = TextDirection.Ltr), color = OmColors.InkSecondary)
    if (f.pay != null && f.got != null) Box(Modifier.fillMaxWidth().padding(top = 20.dp), contentAlignment = Alignment.Center) {
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) { Side(f.payLabel, f.pay, "rc_pay", Modifier.weight(1f)); Side(f.getLabel, f.got, "rc_get", Modifier.weight(1f)) }
        Box(Modifier.size(34.dp).background(OmColors.Card, CircleShape).border(1.dp, OmColors.Edge, CircleShape), contentAlignment = Alignment.Center) { OmIcon(OmIcons.Swap, null, tint = OmColors.Blue600, size = 17.dp) }
    }
}

/* The amount, whole, on one line whatever its length: the figures go up to the exact one the server gave. Read aloud, it is always the final one. */
@Composable
private fun Amount(f: ReceiptFace, now: () -> Float) {
    val no = f.state == ReceiptState.No; val color = if (no) OmColors.InkTertiary else OmColors.Ink; val up = OmColors.Success
    val base = MaterialTheme.typography.displayLarge.copy(textDirection = TextDirection.Ltr)
    /* the sign of what came in is green; the figure of what did not happen is struck through */
    fun said(figure: String) = buildAnnotatedString {
        if (f.sign == "+" && !no) withStyle(SpanStyle(color = up)) { append(f.sign) } else append(f.sign)
        if (no) withStyle(SpanStyle(textDecoration = TextDecoration.LineThrough)) { append(figure) } else append(figure)
    }
    val measure = androidx.compose.ui.text.rememberTextMeasurer(); val whole = f.sign + f.figure
    androidx.compose.foundation.layout.BoxWithConstraints(Modifier.fillMaxWidth().padding(top = 6.dp), contentAlignment = Alignment.Center) {
        val room = constraints.maxWidth
        fun unit(v: Float) = base.copy(fontSize = (v * .5f).coerceAtLeast(13f).sp, lineHeight = (v * .6f).sp, letterSpacing = 0.sp)
        fun figure(v: Float) = base.copy(fontSize = v.sp, lineHeight = (v * 1.16f).sp, letterSpacing = (-.022f * v).sp)
        val size = remember(whole, f.asset, room, base) {
            var v = 40f; fun wide() = measure.measure(whole, figure(v), softWrap = false, maxLines = 1).size.width + measure.measure(" " + f.asset, unit(v), softWrap = false, maxLines = 1).size.width + 12
            while (v > 15f && wide() > room) v -= .5f; v
        }
        /* always left to right: the sign, the figure, the unit */
        androidx.compose.runtime.CompositionLocalProvider(androidx.compose.ui.platform.LocalLayoutDirection provides androidx.compose.ui.unit.LayoutDirection.Ltr) {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Box(Modifier.alignByBaseline().clearAndSetSemantics { testTag = "rc_amount"; text = AnnotatedString(whole) }) {
                    /* the place of the final figure is kept from the start: nothing moves while it counts */
                    Text(whole, Modifier.graphicsLayer { alpha = 0f }, style = figure(size), maxLines = 1, softWrap = false)
                    Text(said(rising(f.figure, soft(span(now(), 380f, 1_280f)))), Modifier.matchParentSize(), style = figure(size), color = color, maxLines = 1, softWrap = false, textAlign = TextAlign.Center)
                }
                Text(f.asset, Modifier.alignByBaseline().testTag("rc_asset"), style = unit(size), color = OmColors.InkSecondary, maxLines = 1, softWrap = false)
            }
        }
    }
}

@Composable
private fun Side(label: String, value: String, tag: String, modifier: Modifier) = Column(modifier.clip(RoundedCornerShape(16.dp)).background(OmColors.Track).padding(horizontal = 14.dp, vertical = 11.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(3.dp)) {
    Text(label, style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis)
    com.omwallet.core.design.FitText(value, Modifier.fillMaxWidth().testTag(tag), style = MaterialTheme.typography.titleSmall.copy(textDirection = TextDirection.Ltr), min = 11f)
}

/* a blue disc and its white check, or a red one and its cross: written once, with a few sparks when it is a yes */
@Composable
private fun ResultBadge(yes: Boolean, now: () -> Float) {
    val disc = if (yes) Color(0xFF2F6CF6) else OmColors.Error; val spark = OmColors.Blue600
    Canvas(Modifier.size(72.dp).graphicsLayer { val p = span(now(), 60f, 460f); val k = if (p >= 1f) 1f else .6f + .4f * (1f + 2.2f * (p - 1f).pow(3) + 1.2f * (p - 1f).pow(2)); scaleX = k; scaleY = k; alpha = span(now(), 40f, 200f) }) {
        val ms = now(); val w = size.width; val c = center
        if (yes) { val b = span(ms, 420f, 1_050f); if (b > 0f && b < 1f) repeat(14) { i -> val a = i * 2.0 * Math.PI / 14 + if (i % 2 == 0) .12 else -.08; val d = w * (.54f + (if (i % 2 == 0) .34f else .22f) * soft(b)); drawCircle(spark.copy(alpha = 1f - b), w * (if (i % 3 == 0) .032f else .021f) * (1f - .5f * b), Offset(c.x + (d * cos(a)).toFloat(), c.y + (d * sin(a)).toFloat())) } }
        drawCircle(disc, w / 2f, c)
        val pen = Stroke(w * .085f, cap = StrokeCap.Round, join = StrokeJoin.Round); val p = span(ms, 300f, 640f)
        if (yes) {
            val a = Offset(w * .335f, w * .52f); val m = Offset(w * .455f, w * .635f); val z = Offset(w * .672f, w * .392f); val one = (p / .38f).coerceAtMost(1f); val two = ((p - .38f) / .62f).coerceIn(0f, 1f)
            if (p > 0f) drawPath(Path().apply { moveTo(a.x, a.y); lineTo(a.x + (m.x - a.x) * one, a.y + (m.y - a.y) * one); if (two > 0f) lineTo(m.x + (z.x - m.x) * two, m.y + (z.y - m.y) * two) }, Color.White, style = pen)
        } else { val lo = w * .37f; val hi = w * .63f; val one = (p * 2f).coerceAtMost(1f); val two = (p * 2f - 1f).coerceIn(0f, 1f)
            if (p > 0f) drawLine(Color.White, Offset(lo, lo), Offset(lo + (hi - lo) * one, lo + (hi - lo) * one), pen.width, StrokeCap.Round); if (two > 0f) drawLine(Color.White, Offset(hi, lo), Offset(hi - (hi - lo) * two, lo + (hi - lo) * two), pen.width, StrokeCap.Round) }
    }
}

/* on its way: a clock on a soft disc, and an arc that turns around it */
@Composable
private fun WaitBadge() {
    val tone = OmColors.Warning; val disc = OmColors.ChipWarn; val still = LocalOmMotion.current.reduced
    val turn = if (still) null else rememberInfiniteTransition(label = "wait").animateFloat(0f, 360f, infiniteRepeatable(tween(1_600, easing = LinearEasing)), label = "turn")
    Canvas(Modifier.size(72.dp)) {
        val w = size.width; val c = center; val pen = Stroke(w * .042f, cap = StrokeCap.Round, join = StrokeJoin.Round)
        drawCircle(disc, w * .444f, c); drawCircle(tone, w * .165f, c, style = pen)
        drawPath(Path().apply { moveTo(c.x, c.y - w * .085f); lineTo(c.x, c.y + w * .005f); lineTo(c.x + w * .06f, c.y + w * .045f) }, tone, style = pen)
        rotate(turn?.value ?: 0f, c) { drawArc(tone, -90f, 90f, false, Offset(w * .03f, w * .03f), Size(w * .94f, w * .94f), style = Stroke(w * .035f, cap = StrokeCap.Round)) }
    }
}

/* ---------- the lines ---------- */
@Composable
private fun Details(f: ReceiptFace) = Column(Modifier.fillMaxWidth()) {
    val ctx = LocalContext.current; val notices = LocalNotices.current; val copied = stringResource(R.string.copied)
    Text(f.details, Modifier.padding(bottom = 6.dp), style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold), color = OmColors.InkSecondary)
    f.lines.forEachIndexed { i, l ->
        if (i > 0) Hair()
        val row = l.copy?.let { all -> Modifier.testTag("rc_copy_" + l.line.name).pressable { copyText(ctx, all); notices.say(copied) } } ?: Modifier
        Row(row.fillMaxWidth().padding(vertical = 9.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Box(Modifier.size(32.dp).background(OmColors.AccentSoft, RoundedCornerShape(11.dp)), contentAlignment = Alignment.Center) { LineIcon(ReceiptIcons.of(l.line)) }
            Sides(Modifier.weight(1f), label = { Text(l.label, style = MaterialTheme.typography.bodyMedium.copy(fontSize = 14.sp), color = OmColors.InkSecondary) }) { Value(l) }
            if (l.copy != null) OmIcon(OmIcons.Copy, null, tint = OmColors.InkSecondary, size = 16.dp)
        }
    }
}

@Composable
private fun Value(l: FaceLine) {
    val style = if (l.proof) TextStyle(fontFamily = FontFamily.Monospace, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, textDirection = TextDirection.Ltr) else MaterialTheme.typography.titleSmall.copy(fontSize = 14.sp, fontWeight = FontWeight.Bold)
    val sub = l.sub; val quiet = OmColors.InkSecondary
    if (sub == null) Text(l.value, Modifier.testTag("rc_" + l.line.name), style = style, color = OmColors.Ink)
    else Column(horizontalAlignment = Alignment.End) { Text(l.value, Modifier.testTag("rc_" + l.line.name), style = style, color = OmColors.Ink); Text(sub, style = MaterialTheme.typography.bodySmall, color = quiet) }
}

/* the label and its value on one line when both fit whole; otherwise the value takes the line below, and nothing is cut */
@Composable
private fun Sides(modifier: Modifier, label: @Composable () -> Unit, value: @Composable () -> Unit) = Layout(content = { Box { label() }; Box { value() } }, modifier = modifier) { (a, b), c ->
    val gap = 14.dp.roundToPx(); val w = c.maxWidth; val one = a.maxIntrinsicWidth(Constraints.Infinity) + gap + b.maxIntrinsicWidth(Constraints.Infinity) <= w
    val pa = a.measure(Constraints(maxWidth = w)); val pb = b.measure(Constraints(maxWidth = if (one) w - pa.width - gap else w))
    if (one) { val h = maxOf(pa.height, pb.height); layout(w, h) { pa.placeRelative(0, (h - pa.height) / 2); pb.placeRelative(w - pb.width, (h - pb.height) / 2) } }
    else { val s = 2.dp.roundToPx(); layout(w, pa.height + s + pb.height) { pa.placeRelative(0, 0); pb.placeRelative(0, pa.height + s) } }
}

@Composable
private fun LineIcon(data: String) {
    val path = remember(data) { PathParser.createPathFromPathData(data)!!.asComposePath() }; val tint = OmColors.Blue600
    Canvas(Modifier.size(17.dp)) { val k = size.width / 24f; scale(k, k, Offset.Zero) { drawPath(path, tint, style = Stroke(1.9f, cap = StrokeCap.Round, join = StrokeJoin.Round)) } }
}

/* ---------- the code that opens the same receipt on the site ---------- */
@Composable
private fun Seal(f: ReceiptFace) = Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp)) {
    val code = remember(f.link) { qrMatrix(f.link) }
    Box(Modifier.size(84.dp).clip(RoundedCornerShape(12.dp)).background(Color.White).padding(2.dp)) { QrCode(code, Modifier.size(80.dp).testTag("rc_qr")) }
    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) { OmIcon(OmIcons.Shield, null, tint = OmColors.Blue600, size = 17.dp); Text(f.seal, style = MaterialTheme.typography.titleSmall.copy(fontSize = 14.sp, fontWeight = FontWeight.Bold), color = OmColors.Ink) }
        Text(f.sealBody, style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary)
    }
}

/* ---------- out of the application: to somebody, or among one's photos ---------- */
@Composable
private fun Doors(f: ReceiptFace) {
    val ctx = LocalContext.current; val scope = rememberCoroutineScope(); val notices = LocalNotices.current; val haptics = rememberOmHaptics(); val dark = OmColors.IsDark
    var busy by remember { mutableStateOf(false) }; val kept = stringResource(R.string.rc_saved); val lost = stringResource(R.string.rc_saved_no)
    fun said(ok: Boolean) { if (ok) haptics.confirm() else haptics.warn(); notices.say(if (ok) kept else lost, bad = !ok) }
    /* a picture begun is finished, even if the page is left meanwhile: never half a photo */
    fun <T> work(job: (Context) -> T, then: (T) -> Unit) { if (busy) return; busy = true; scope.launch { val r = withContext(Dispatchers.IO + NonCancellable) { job(ctx) }; busy = false; then(r) } }
    val place = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("image/png")) { to -> if (to != null) work({ ReceiptImage.write(it, to, ReceiptImage.draw(it, f, dark)) }, ::said) }
    Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        OmSecondaryButton(stringResource(R.string.share), Modifier.weight(1f).testTag("rc_share"), enabled = !busy, icon = OmIcons.Share) {
            work({ ReceiptImage.toShare(it, f, dark) }) { file -> if (file == null) said(false) else try { ctx.startActivity(sharing(ctx, file, f)) } catch (_: ActivityNotFoundException) { said(false) } }
        }
        OmPrimaryButton(stringResource(R.string.rc_download), Modifier.weight(1f).testTag("rc_download"), loading = busy, icon = OmIcons.Download) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) work({ ReceiptImage.toPhotos(it, f, dark) }, ::said) else try { place.launch(f.file) } catch (_: ActivityNotFoundException) { said(false) }
        }
    }
}

private fun sharing(ctx: Context, file: java.io.File, f: ReceiptFace): Intent {
    val uri = FileProvider.getUriForFile(ctx, ctx.packageName + ".photos", file)
    val i = Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM, uri).putExtra(Intent.EXTRA_TEXT, f.message).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    i.clipData = ClipData.newUri(ctx.contentResolver, "", uri)
    return Intent.createChooser(i, null)
}
