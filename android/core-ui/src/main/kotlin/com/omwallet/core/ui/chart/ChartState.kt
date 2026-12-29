package com.omwallet.core.ui.chart

import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import com.omwallet.core.design.LocalOmMotion
import com.omwallet.core.network.Ohlc
import kotlinx.coroutines.channels.Channel
import kotlin.math.abs
import kotlin.math.exp

@Composable
fun rememberChartState(key: Any? = null): ChartState { val still = LocalOmMotion.current.reduced; return remember(key, still) { ChartState(still) } }

/** The chart in motion. A finger, a glide or a live price only redraws the drawing ([turn] is read there and nowhere else): the screen around it is not recomposed. */
@Stable
class ChartState(private val still: Boolean) {
    internal val view = ChartView()
    internal var turn by mutableIntStateOf(0); private set
    /** the candle being read; null: the last one */
    var aimed by mutableStateOf<Int?>(null); private set
    /** the present is off screen */
    var away by mutableStateOf(false); private set
    /** a line instead of candles */
    var line by mutableStateOf(false)
    val data: List<Ohlc> get() = view.data
    fun average(i: Int, n: Int) = view.average(i, n)

    internal var aimY: Float? = null; private set
    internal var plot = 1f; internal var side = 0f                        /* the width of the drawing and of the prices, as last drawn */
    internal var low = 0.0; private set; internal var high = 1.0; private set; internal var volume = 1.0; private set
    internal var shown = 1f; private set
    /** less than one screen of candles before the first one */
    internal val short: Boolean get() = view.data.isNotEmpty() && view.left <= view.span

    private var key: Any? = null
    private var pinned = false; private var soft = false; private var finger = false
    private class Glide(var fromLeft: Float, val fromSpan: Float, var toLeft: Float, val toSpan: Float) { var t = 0f }
    private var glide: Glide? = null
    private var speed = 0f                                                /* candles per ms, after the finger has left */
    private val wake = Channel<Unit>(Channel.CONFLATED)

    /** The candles of the market. Another [key] (pair, duration): a new drawing. The same one: only what changed. */
    fun show(key: Any, rows: List<Ohlc>) {
        val d = view.data
        if (key != this.key || d.isEmpty() || rows.isEmpty()) {
            this.key = key; aim(null, null); glide = null; speed = 0f; soft = false; view.set(rows, keep = false)
            if (rows.isNotEmpty() && !still) { shown = 0f; wake.trySend(Unit) }
            return redraw()
        }
        val reading = aimed?.let { d.getOrNull(it)?.time }; val from = view.left
        val before = rows.binarySearchBy(d.first().time) { it.time }; val end = before + d.lastIndex
        if (before >= 0 && rows.getOrNull(end)?.time == d.last().time) {
            if (before > 0) view.older(rows.subList(0, before))
            var fresh = before > 0
            for (i in end..rows.lastIndex) if (i > end || rows[i] != d.last()) fresh = view.tick(rows[i]) || fresh
            if (!fresh) return
        } else view.set(rows, keep = true)
        glide?.let { val by = view.left - from; it.fromLeft += by; it.toLeft += by }
        if (reading != null) aimed = d.binarySearchBy(reading) { it.time }.takeIf { it >= 0 }
        redraw()
    }

    /* ---------- the finger ---------- */
    internal fun touch(down: Boolean) { finger = down; if (down) { glide = null; speed = 0f } else ask() }
    internal fun pan(dx: Float) { soft = !still; view.move(view.left - dx / bar()); redraw(); ask() }
    internal fun pinch(k: Float, x: Float, dx: Float) { soft = !still; val (l, s) = view.zoomed(k, x / plot); view.window(l - dx / plot * s, s); redraw(); ask() }
    /** the finger leaves at [v] px per ms */
    internal fun fling(v: Float, dp: Float) { if (!still && abs(v / dp) > .12f) { speed = (v / dp).coerceIn(-3.5f, 3.5f) * dp / bar(); ask() } }
    internal fun tap(x: Float, y: Float) { if (pinned || x > plot || at(x) > view.data.lastIndex) aim(null, null) else { pinned = true; aim(x, y) } }
    /** true: another candle than before */
    internal fun aim(x: Float?, y: Float?): Boolean {
        val i = x?.let { at(it).coerceIn(0, maxOf(0, view.data.lastIndex)) }.takeIf { view.data.isNotEmpty() }
        val other = i != aimed; aimed = i; aimY = y; pinned = i != null; redraw(); return other
    }
    private fun at(x: Float) = kotlin.math.floor(view.left + x.coerceIn(0f, plot - .01f) / bar()).toInt()
    private fun bar() = plot / view.span

    /* ---------- the buttons ---------- */
    fun zoom(k: Float) { val g = glide; val (l, s) = view.zoomed(k, 1f); if (g != null) view.window(g.toLeft, g.toSpan); glideTo(l, s) }
    /** back to the present, with the first zoom */
    fun home() { val (l, s) = view.present(60f); glideTo(l, s) }
    fun toEnd() { val (l, s) = view.present(); glideTo(l, s) }
    private fun glideTo(l: Float, s: Float) {
        speed = 0f; soft = !still
        val left = view.left; val span = view.span; view.window(l, s)
        if (still) return redraw()
        glide = Glide(left, span, view.left, view.span); view.window(left, span); ask()
    }

    /* ---------- the movement ---------- */
    private fun redraw() { turn++; away = view.data.isNotEmpty() && !view.atEnd }
    private fun ask() { if (!still) wake.trySend(Unit) }
    /** one loop, asleep when nothing moves */
    internal suspend fun run() {
        for (u in wake) { var before = withFrameNanos { it }; do { val now = withFrameNanos { it }; val more = step((now - before) / 1e6f); before = now } while (more) }
    }
    private fun step(dt: Float): Boolean {
        var more = false; val g = glide
        if (g != null) {
            g.t += dt; val k = (g.t / 260f).coerceAtMost(1f); val e = 1 - (1 - k) * (1 - k) * (1 - k)
            view.window(g.fromLeft + (g.toLeft - g.fromLeft) * e, g.fromSpan + (g.toSpan - g.fromSpan) * e)
            if (k < 1f) more = true else glide = null
        } else if (speed != 0f) {
            val from = view.left; val q = exp(-dt / 320f); view.move(from - speed * 320f * (1 - q)); speed *= q
            if (abs(speed) * bar() < .015f || abs(view.left - from) < 1e-4f) speed = 0f else more = true
        }
        if (shown < 1f) { shown = (shown + dt / 520f).coerceAtMost(1f); more = more || shown < 1f }
        if (soft) {                                                       /* the prices follow a gesture smoothly; a live price never moves them slowly */
            val (l, h, v) = wanted(); val k = 1 - exp(-dt / 45f); low += (l - low) * k; high += (h - high) * k; volume += (v - volume) * k
            if (abs(l - low) + abs(h - high) > (h - l) * .003) more = true else { low = l; high = h; volume = v; if (!finger && !more) soft = false }
        }
        redraw(); return more
    }
    internal fun wanted(): Triple<Double, Double, Double> {
        val r = view.range(line); val m = ((r.high - r.low) * .07).takeIf { it > 0 } ?: (r.high * .0015).takeIf { it > 0 } ?: 1.0
        return Triple(r.low - m, r.high + m, r.volume.takeIf { it > 0 } ?: 1.0)
    }
    /** called by the drawing: the exact scale, unless it is following a gesture */
    internal fun settle() { if (!soft) { val (l, h, v) = wanted(); low = l; high = h; volume = v } }
}
