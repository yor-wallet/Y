package com.omwallet.core.data

import com.omwallet.core.network.Ohlc

/** A series of candles that stays whole: read again, continued by the live one, completed by the past. Nothing is invented between two of them. */
object Candles {
    private const val MOST = 3_000
    fun sane(c: Ohlc) = c.copy(open = if (c.open > 0) c.open else c.close, high = maxOf(c.high, c.open, c.close), low = listOf(c.low, c.open, c.close).filter { it > 0 }.minOrNull() ?: c.close)
    /** [step]: ms of a candle */
    fun reread(all: List<Ohlc>, fresh: List<Ohlc>, step: Long): List<Ohlc> {
        val first = fresh.firstOrNull()?.time ?: return all; val past = all.filter { it.time < first }
        return if (past.isEmpty() || first - past.last().time > step) fresh else past + fresh
    }
    fun live(all: List<Ohlc>, k: Ohlc): List<Ohlc> { val last = all.lastOrNull() ?: return all; return if (k.time < last.time) all else if (k.time == last.time) all.dropLast(1) + k else (all + k).takeLast(MOST) }
    /** candles are missing between the last one and [k]: the series must be read again */
    fun hole(all: List<Ohlc>, k: Ohlc, step: Long) = all.isNotEmpty() && k.time - all.last().time > step * 3 / 2
    fun past(all: List<Ohlc>, older: List<Ohlc>): List<Ohlc> { val first = all.firstOrNull()?.time ?: return all; return older.filter { it.time < first } + all }
}
