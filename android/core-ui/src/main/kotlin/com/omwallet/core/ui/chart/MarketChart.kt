package com.omwallet.core.ui.chart

import android.graphics.Canvas as Page
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Shader
import android.graphics.Typeface
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.util.VelocityTracker
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalFontFamilyResolver
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmHaptics
import com.omwallet.core.design.rememberOmHaptics
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.filter
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.round
import kotlin.math.sign

data class ChartAverage(val length: Int, val color: Color)
/** the colours of the averages of 7, 25 and 99 candles, the same as on the website */
fun averageColor(n: Int): Color = when (n) { 7 -> Color(0xFFD97706); 25 -> Color(0xFF7B61FF); else -> OmColors.InkSecondary }

/**
 * 16.0.0 — the interactive chart: candles or a line, volume, moving averages, highest and lowest, the live price, and the candle under the finger.
 * One finger goes back in time, two fingers zoom, a touch or a held finger reads a candle, a double touch comes back to the present; up and down still scroll the page.
 * [bar]: duration of a candle. [price]: a price as text, with this many decimals (−1: as many as usual). [onOlder]: candles from before the first one are needed.
 */
@Composable
fun MarketChart(state: ChartState, bar: Long, price: (Double, Int) -> String, label: String, modifier: Modifier = Modifier, averages: List<ChartAverage> = emptyList(), reading: String = "", onOlder: () -> Unit = {}) {
    val density = LocalDensity.current; val haptics = rememberOmHaptics(); val locale = LocalConfiguration.current.locales[0]
    val family = androidx.compose.material3.MaterialTheme.typography.labelSmall.fontFamily
    val face by LocalFontFamilyResolver.current.resolve(family, FontWeight.SemiBold)
    val pen = remember(face, density, locale) { ChartPen(density.density, face as? Typeface ?: Typeface.DEFAULT_BOLD, density.density * density.fontScale.coerceAtMost(1.3f) * (if (locale.language == "ar") 11.5f else 10.5f), locale) }
    val look = remember(OmColors.IsDark) { ChartLook() }
    LaunchedEffect(state) { state.run() }
    val older by rememberUpdatedState(onOlder)
    LaunchedEffect(state) { snapshotFlow { state.turn; state.short }.distinctUntilChanged().filter { it }.collect { older() } }
    Canvas(modifier.semantics { contentDescription = label; stateDescription = reading }.chartGestures(state, haptics)) {
        state.turn                                                          /* the only place that listens to the movement */
        drawIntoCanvas { pen.draw(it.nativeCanvas, size.width, size.height, state, look, averages, bar, price) }
    }
}

/** when a candle of [bar] ms opened, as the charts say it */
fun chartTime(t: Long, bar: Long, locale: Locale): String = DateTimeFormatter.ofPattern(if (bar >= ChartScale.DAY) "d MMM yyyy" else "d MMM HH:mm", locale).format(Instant.ofEpochMilli(t).atZone(ZoneId.systemDefault()))

private enum class Hand { Undecided, Pan, Read, Pinch, Page }

private fun Modifier.chartGestures(state: ChartState, haptics: OmHaptics): Modifier = pointerInput(state) {
    val slop = 7.dp.toPx(); val near = 26.dp.toPx(); val dp = density
    var tapped = 0L; var tappedAt = Offset.Zero
    awaitEachGesture {
        val first = awaitFirstDown(requireUnconsumed = false); state.touch(true)
        val speed = VelocityTracker(); speed.addPosition(first.uptimeMillis, first.position)
        var hand = Hand.Undecided; var last = first.position; var gap = 1f; var now = first.uptimeMillis
        try {
            while (true) {
                val e = if (hand == Hand.Undecided) withTimeoutOrNull((280 - (now - first.uptimeMillis)).coerceAtLeast(1)) { awaitPointerEvent() } else awaitPointerEvent()
                if (e == null) { hand = Hand.Read; haptics.tap(); state.aim(last.x, last.y); continue }             /* held: it reads */
                now = e.changes.first().uptimeMillis; val down = e.changes.filter { it.pressed }
                if (down.isEmpty()) {
                    if (hand == Hand.Pan) state.fling(speed.calculateVelocity().x / 1000f, dp)
                    if (hand == Hand.Undecided) {
                        if (now - tapped < 320 && (first.position - tappedAt).getDistance() < near) { tapped = 0; state.aim(null, null); state.home() }
                        else { tapped = now; tappedAt = first.position; haptics.tick(); state.tap(first.position.x, first.position.y) }
                    }
                    if (hand != Hand.Page) e.changes.forEach { it.consume() }
                    break
                }
                if (down.size > 1) {
                    val a = down[0].position; val b = down[1].position; val d = max(12 * dp, (a - b).getDistance()); val x = (a.x + b.x) / 2
                    if (hand == Hand.Pinch) state.pinch(d / gap, x, x - last.x) else { hand = Hand.Pinch; state.aim(null, null) }
                    gap = d; last = Offset(x, 0f); e.changes.forEach { it.consume() }; continue
                }
                val c = down[0]
                if (hand == Hand.Pinch) { hand = Hand.Pan; last = c.position; speed.resetTracking() }                /* one finger left: it goes on moving */
                if (hand == Hand.Undecided) {
                    val d = c.position - first.position
                    if (c.isConsumed) hand = Hand.Page
                    else if (d.getDistance() > slop) { if (abs(d.y) > abs(d.x)) hand = Hand.Page else { hand = Hand.Pan; state.aim(null, null); last = first.position + Offset(sign(d.x) * slop, 0f) } }
                }
                if (hand == Hand.Pan) { speed.addPosition(c.uptimeMillis, c.position); state.pan(c.position.x - last.x); c.consume() }
                else if (hand == Hand.Read) { if (state.aim(c.position.x, c.position.y)) haptics.tick(); c.consume() }
                last = c.position
            }
        } finally { state.touch(false) }
    }
}

internal class ChartLook {
    private val dark = OmColors.IsDark
    val up = OmColors.Success.toArgb(); val down = OmColors.Error.toArgb(); val ink = OmColors.InkTertiary.toArgb(); val grid = OmColors.Edge.toArgb(); val cross = OmColors.Ink.toArgb(); val card = OmColors.Card.toArgb()
    val hair = (if (dark) Color(243, 246, 252, 117) else Color(15, 26, 51, 107)).toArgb(); val tag = (if (dark) Color(0xFF05130E) else Color.White).toArgb()
}

/** The drawing itself, straight on the native canvas, always from the past (left) to the present (right). Its paints are made once. */
internal class ChartPen(private val u: Float, face: Typeface, size: Float, locale: Locale) {
    private val fill = Paint(); private val round = Paint(Paint.ANTI_ALIAS_FLAG); private val text = Paint(Paint.ANTI_ALIAS_FLAG).apply { typeface = face; textSize = size; fontFeatureSettings = "tnum" }
    private val stroke = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeJoin = Paint.Join.ROUND; strokeCap = Paint.Cap.ROUND }
    private val way = Path(); private val under = Path(); private var dashes = FloatArray(0)
    private val middle = -(text.fontMetrics.ascent + text.fontMetrics.descent) / 2
    private val zone: ZoneId = ZoneId.systemDefault()
    private val hour = DateTimeFormatter.ofPattern("HH:mm", locale); private val day = DateTimeFormatter.ofPattern("d MMM", locale); private val month = DateTimeFormatter.ofPattern("MMM", locale); private val year = DateTimeFormatter.ofPattern("yyyy", locale)
    private val full = DateTimeFormatter.ofPattern("d MMM HH:mm", locale); private val date = DateTimeFormatter.ofPattern("d MMM yyyy", locale)
    private fun say(t: Long, f: DateTimeFormatter) = f.format(Instant.ofEpochMilli(t).atZone(zone))
    private val thin = max(1f, floor(u))
    private var shade: Shader? = null; private var shadeOf: Any? = null

    fun draw(c: Page, w: Float, h: Float, s: ChartState, k: ChartLook, averages: List<ChartAverage>, bar: Long, price: (Double, Int) -> String) {
        val v = s.view; val d = v.data; if (d.isEmpty() || w <= 0 || h <= 0) return
        s.settle(); val lo = s.low; val hi = s.high; val r = v.range(s.line); val line = s.line; val last = d.last()
        val foot = 22 * u; val vh = round((h - foot) * .17f); val top = 16 * u; val base = h - foot; val bot = base - vh - 10 * u
        val st = ChartScale.nice((hi - lo) / max(2, ((bot - top) / (42 * u)).toInt())); val dec = ChartScale.decimals(st)
        val need = ceil(max(text.measureText(price(last.close, -1)), text.measureText(price(hi, dec))) + 15 * u); if (need > s.side || need < s.side - 9 * u) s.side = need
        val plot = w - s.side; s.plot = max(1f, plot); val bw = plot / v.span
        fun x(i: Int) = (i + .5f - v.left) * bw
        fun y(p: Double) = top + ((hi - p) / (hi - lo) * (bot - top)).toFloat()
        fun rect(l: Float, t: Float, a: Float, b: Float, col: Int) { fill.color = col; val x0 = round(l); val y0 = round(t); c.drawRect(x0, y0, x0 + a, y0 + b, fill) }
        fun write(t: String, l: Float, yy: Float, col: Int) { text.color = col; c.drawText(t, l, yy + middle, text) }
        fun tag(l: Float, t: Float, a: Float, col: Int) { round.color = col; round.shader = null; c.drawRoundRect(l, t, l + a, t + 18 * u, 5 * u, 5 * u, round) }
        fun dash(across: Boolean, at: Float, to: Float, col: Int) {
            val n = (to / (6 * u)).toInt() + 1; if (dashes.size < n * 4) dashes = FloatArray(n * 4)
            for (i in 0 until n) { val a = i * 6 * u; val b = min(to, a + 3 * u); dashes[4 * i] = if (across) a else at; dashes[4 * i + 1] = if (across) at else a; dashes[4 * i + 2] = if (across) b else at; dashes[4 * i + 3] = if (across) at else b }
            fill.color = col; fill.strokeWidth = thin; c.drawLines(dashes, 0, n * 4, fill)
        }
        val trend = if (last.close >= (if (line) d[r.first].close else last.open)) k.up else k.down; val ly = y(last.close); val inside = ly >= top - 8 * u && ly <= bot + 8 * u
        val aimed = s.aimed?.let(d::getOrNull); val hx = s.aimed?.let(::x) ?: 0f; val seen = aimed != null && hx in 0f..plot
        val hy = if (!seen) -99 * u else if (line || s.aimY == null) y(aimed!!.close) else s.aimY!!.coerceIn(top - 6 * u, bot + 4 * u)
        val when_ = if (seen) say(aimed!!.time, if (bar >= ChartScale.DAY) date else full) else ""; val ww = text.measureText(when_) + 14 * u; val wl = (hx - ww / 2).coerceIn(u, max(u, plot - ww - u))

        /* prices, at round values */
        var g = ceil(lo / st) * st
        while (g < hi) { val yy = y(g); if (yy >= top - 4 * u && yy <= bot + 2 * u) { rect(0f, yy, plot, thin, k.grid); if ((!inside || abs(yy - ly) > 15 * u) && abs(yy - hy) > 15 * u) write(price(g, dec), plot + 7 * u, yy, k.ink) }; g += st }
        /* hours: the first candle of each round slot */
        val slot = ChartScale.step(bar, bw, 52 * u); var before: Long? = null; var free = -u
        for (i in max(1, r.first)..r.last) {
            val t = d[i].time; if (ChartScale.slot(t, slot, zone) == ChartScale.slot(d[i - 1].time, slot, zone)) continue
            val today = ChartScale.slot(t, ChartScale.DAY, zone)
            val f = if (slot >= ChartScale.MONTH) (if (slot >= 12 * ChartScale.MONTH || Instant.ofEpochMilli(t).atZone(zone).monthValue == 1) year else month) else if (slot >= ChartScale.DAY || (before != null && before != today)) day else hour
            before = today; val lab = say(t, f); val lw = text.measureText(lab); val cx = x(i); rect(cx, top - 6 * u, thin, base - top + 6 * u, k.grid)
            if (cx - lw / 2 < free + 8 * u || cx + lw / 2 > plot || cx - lw / 2 < 0 || (seen && cx + lw / 2 > wl - 5 * u && cx - lw / 2 < wl + ww + 5 * u)) continue
            write(lab, cx - lw / 2, h - foot / 2 + u, k.ink); free = cx + lw / 2
        }

        c.save(); c.clipRect(0f, 0f, plot * (1 - (1 - s.shown) * (1 - s.shown) * (1 - s.shown)), base + u)
        var body = max(thin, floor(bw * .7f)); if ((body - thin) % 2 != 0f) body += if (body + 1 <= bw - 1) 1 else -1; body = max(thin, body)
        for (i in r.first..r.last) {
            val b = d[i]; val col = if (b.close >= b.open) k.up else k.down; val l = round(x(i) - thin / 2); val left = l - (body - thin) / 2; val q = max(1f, (b.volume / s.volume).toFloat() * vh)
            fill.color = col and 0xFFFFFF or (66 shl 24); c.drawRect(left, round(base - q), left + body, base, fill)
            if (line) continue
            val yh = round(y(b.high)); val yl = round(y(b.low)); val y1 = round(y(max(b.open, b.close))); val y2 = max(y1 + thin, round(y(min(b.open, b.close)))); fill.color = col
            if (yl > yh) c.drawRect(l, yh, l + thin, yl, fill)
            if (body >= 6 * u && y2 - y1 >= 4 * u) { round.shader = null; round.color = col; c.drawRoundRect(left, y1, left + body, y2, 1.5f * u, 1.5f * u, round) } else if (body > thin) c.drawRect(left, y1, left + body, y2, fill)
        }
        val a = max(0, r.first - 1); val b = min(d.lastIndex, r.last + 1)
        if (line) {
            way.rewind(); for (i in a..b) if (i == a) way.moveTo(x(i), y(d[i].close)) else way.lineTo(x(i), y(d[i].close))
            under.set(way); under.lineTo(x(b), bot + 4 * u); under.lineTo(x(a), bot + 4 * u); under.close()
            val key = Triple(trend, top, bot); if (shadeOf != key) { shadeOf = key; shade = LinearGradient(0f, top, 0f, bot + 4 * u, trend and 0xFFFFFF or (66 shl 24), trend and 0xFFFFFF, Shader.TileMode.CLAMP) }
            round.color = trend; round.shader = shade; c.drawPath(under, round); round.shader = null
            stroke.color = trend; stroke.strokeWidth = 2.6f * u; c.drawPath(way, stroke)
        }
        stroke.strokeWidth = 1.5f * u
        averages.forEach { m -> way.rewind(); var on = false; for (i in a..b) { val p = v.average(i, m.length) ?: continue; if (on) way.lineTo(x(i), y(p)) else way.moveTo(x(i), y(p)); on = true }; stroke.color = m.color.toArgb(); c.drawPath(way, stroke) }
        c.restore()

        /* the highest and the lowest on screen */
        if (s.shown == 1f && r.last - r.first > 4) for (up in listOf(true, false)) {
            val i = if (up) r.highest else r.lowest; val p = if (line) d[i].close else if (up) d[i].high else d[i].low; val cx = x(i); if (cx < 0 || cx > plot) continue
            val yy = y(p) + (if (up) -7 else 7) * u; val t = price(p, -1); val toRight = cx < plot / 2
            rect(if (toRight) cx else cx - 12 * u, yy, 12 * u, thin, k.ink); write(t, if (toRight) cx + 16 * u else cx - 16 * u - text.measureText(t), yy, k.ink)
        }
        /* the live price */
        val yy = ly.coerceIn(top - 6 * u, bot + 6 * u); if (inside) dash(true, ly, plot, trend)
        tag(plot + u, yy - 9 * u, s.side - 2 * u, trend); write(price(last.close, -1), plot + 7 * u, yy, k.tag)
        /* the candle being read */
        if (seen) {
            dash(false, hx, base, k.hair); dash(true, hy, plot, k.hair)
            if (line) { round.shader = null; round.color = k.card; c.drawCircle(hx, hy, 6.5f * u, round); round.color = trend; c.drawCircle(hx, hy, 4.5f * u, round) }
            tag(plot + u, hy - 9 * u, s.side - 2 * u, k.cross); write(price(if (line) aimed!!.close else hi - (hy - top) / (bot - top) * (hi - lo), -1), plot + 7 * u, hy, k.card)
            tag(wl, h - foot + 2 * u, ww, k.cross); write(when_, wl + 7 * u, h - foot / 2 + u, k.card)
        }
    }
}
