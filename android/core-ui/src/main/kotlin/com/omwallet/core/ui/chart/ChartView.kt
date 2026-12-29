package com.omwallet.core.ui.chart

import com.omwallet.core.network.Ohlc
import java.time.Instant
import java.time.ZoneId
import kotlin.math.abs
import kotlin.math.floor
import kotlin.math.log10
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.round
import kotlin.math.roundToInt

/* 16.0.0 — the arithmetic of the interactive chart, the same rules as the website's (js/crypto/pro-chart.js): a window over a series of real candles.
   Positions are counted in candles: [left] is the first one seen (with its fraction), [span] how many fit in the width. No Android here: tested on its own. */
class ChartView(private val home: Float = 60f, private val least: Float = 8f, private val most: Float = 400f, private val room: Float = 2f) {
    private val list = ArrayList<Ohlc>()
    private var sums = DoubleArray(1)                                   /* sums[i] = the closes before candle i: any moving average in one subtraction */
    val data: List<Ohlc> get() = list
    var left = 0f; private set
    var span = home; private set
    val atEnd: Boolean get() = left + span >= list.size - .05f

    private fun widest() = max(home, min(list.size + room, most))
    private fun bound() {
        span = span.coerceIn(min(least, widest()), widest())
        val n = list.size; val rest = n + room - span
        left = left.coerceIn(min(rest, -span * .12f), max(rest, n - span * .7f))
    }
    fun window(left: Float, span: Float) { this.left = left; this.span = span; bound() }
    fun move(to: Float) = window(to, span)
    /** where the present is, with this zoom or with the first one */
    fun present(zoom: Float = span): Pair<Float, Float> = (list.size + room - zoom) to zoom
    fun reset() { val (l, s) = present(home); window(l, s) }
    /** the window after a zoom by [k] around the point at [at] (0 = left edge, 1 = right edge): the candle there does not move */
    fun zoomed(k: Float, at: Float): Pair<Float, Float> { val i = left + at * span; val s = (span / k).coerceIn(min(least, widest()), widest()); return (i - at * s) to s }
    /** the candle at a fraction of the width */
    fun at(x: Float): Int = floor(left + x * span).toInt().coerceIn(0, max(0, list.lastIndex))

    /** [keep]: the same candles read again — whoever was reading the past stays on the same hour */
    fun set(rows: List<Ohlc>, keep: Boolean) {
        val had = keep && list.isNotEmpty() && rows.isNotEmpty()
        val near = left.roundToInt(); val fraction = left - near; val gap = list.size - left
        val hour = if (had && !atEnd) list[near.coerceIn(0, list.lastIndex)].time else null
        list.clear(); list.addAll(rows); count()
        if (!had) reset() else move(if (hour != null) find(hour) + fraction else rows.size - gap)
    }
    /** the candle being made: it changes, or the next one opens. False: an old message, nothing changed. */
    fun tick(k: Ohlc): Boolean {
        val last = list.lastOrNull() ?: return false
        if (k.time < last.time) return false
        if (k.time == last.time) list[list.lastIndex] = k else { val follow = atEnd; list += k; if (follow) left++ }
        val n = list.size; if (sums.size <= n) sums = sums.copyOf(n + 256); sums[n] = sums[n - 1] + k.close
        return true
    }
    /** candles from before the first one: what is on screen does not move. Returns how many were really older. */
    fun older(rows: List<Ohlc>): Int {
        val first = list.firstOrNull()?.time ?: return 0
        val more = rows.filter { it.time < first }
        if (more.isNotEmpty()) { list.addAll(0, more); left += more.size; count() }
        return more.size
    }
    private fun count() { sums = DoubleArray(list.size + 256); list.forEachIndexed { i, k -> sums[i + 1] = sums[i] + k.close } }
    private fun find(time: Long): Int = list.binarySearchBy(time) { it.time }.let { if (it >= 0) it else min(-it - 1, list.lastIndex) }

    /** the average of the last [p] closes at candle [i]; nothing before there are enough of them */
    fun average(i: Int, p: Int): Double? = if (i < p - 1 || i >= list.size) null else (sums[i + 1] - sums[i + 1 - p]) / p

    data class Range(val first: Int, val last: Int, val low: Double, val high: Double, val volume: Double, val lowest: Int, val highest: Int)
    /** the lowest and the highest price on screen, and where they are */
    fun range(line: Boolean): Range {
        val n = list.size; val a = floor(left).toInt().coerceIn(0, max(0, n - 1)); val b = (kotlin.math.ceil(left + span).toInt() - 1).coerceIn(a, max(a, n - 1))
        var low = Double.MAX_VALUE; var high = -Double.MAX_VALUE; var vol = 0.0; var il = a; var ih = a
        for (i in a..min(b, n - 1)) { val k = list[i]; val p = if (line) k.close else k.low; val q = if (line) k.close else k.high
            if (p < low) { low = p; il = i }; if (q > high) { high = q; ih = i }; if (k.volume > vol) vol = k.volume }
        return Range(a, b, low, high, vol, il, ih)
    }
}

/** Round graduations for the prices and for the hours. */
object ChartScale {
    private const val MIN = 60_000L; private const val HOUR = 60 * MIN; const val DAY = 24 * HOUR; const val MONTH = 30 * DAY
    private val STEPS = longArrayOf(MIN, 5 * MIN, 10 * MIN, 15 * MIN, 30 * MIN, HOUR, 2 * HOUR, 3 * HOUR, 4 * HOUR, 6 * HOUR, 12 * HOUR, DAY, 2 * DAY, 4 * DAY, 7 * DAY, 14 * DAY, MONTH, 2 * MONTH, 3 * MONTH, 6 * MONTH, 12 * MONTH, 24 * MONTH)

    /** 1, 2, 2.5 or 5 times a power of ten, just above [x] */
    fun nice(x: Double): Double { val p = 10.0.pow(floor(log10(x))); val k = x / p; return (if (k <= 1) 1.0 else if (k <= 2) 2.0 else if (k <= 2.5) 2.5 else if (k <= 5) 5.0 else 10.0) * p }
    fun decimals(step: Double): Int { var d = 0; while (d < 8) { val v = step * 10.0.pow(d); if (abs(round(v) - v) < 1e-6 * max(1.0, v) && round(v) >= 1) break; d++ }; return d }
    /** the shortest round duration whose labels have [room] px, for candles of [bar] ms drawn [width] px wide */
    fun step(bar: Long, width: Float, room: Float): Long = STEPS.firstOrNull { it.toDouble() / bar * width >= room } ?: STEPS.last()
    /** the number of the round slot (hour, day, week from Monday, month…) that holds [t], in the time of the phone */
    fun slot(t: Long, step: Long, zone: ZoneId): Long {
        val z = Instant.ofEpochMilli(t).atZone(zone)
        if (step >= MONTH) return Math.floorDiv(z.year * 12L + z.monthValue - 1, round(step.toDouble() / MONTH).toLong())
        val local = t + z.offset.totalSeconds * 1000L
        return Math.floorDiv(if (step % (7 * DAY) == 0L) local + 3 * DAY else local, step)
    }
}
