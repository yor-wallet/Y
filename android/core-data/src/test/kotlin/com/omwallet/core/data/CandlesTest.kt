package com.omwallet.core.data

import com.omwallet.core.network.Ohlc
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CandlesTest {
    private fun k(i: Int, c: Double = 100.0 + i) = Ohlc(i * 60L, c, c, c, c, 1.0)
    private fun row(from: Int, to: Int) = (from..to).map { k(it) }

    @Test fun read_again_the_series_keeps_the_past_already_loaded() {
        assertEquals((1..30).toList(), Candles.reread(row(1, 20), row(11, 30), 60).map { (it.time / 60).toInt() })
        assertEquals("the new answer wins", 7.0, Candles.reread(row(1, 20), listOf(k(20, 7.0)), 60).last().close, 0.0)
        assertEquals("never with a hole in the middle", row(40, 50), Candles.reread(row(1, 20), row(40, 50), 60))
        assertEquals("no answer changes nothing", row(1, 3), Candles.reread(row(1, 3), emptyList(), 60))
    }
    @Test fun the_live_candle_replaces_the_last_one_or_opens_the_next() {
        assertEquals(9.0, Candles.live(row(1, 3), k(3, 9.0)).last().close, 0.0); assertEquals(3, Candles.live(row(1, 3), k(3, 9.0)).size)
        assertEquals(4, Candles.live(row(1, 3), k(4)).size); assertEquals("late", row(1, 3), Candles.live(row(1, 3), k(2, 1.0)))
        assertTrue("alone it says nothing of the past", Candles.live(emptyList(), k(4)).isEmpty())
        assertTrue(Candles.hole(row(1, 3), k(6), 60)); assertFalse(Candles.hole(row(1, 3), k(4), 60))
    }
    @Test fun the_past_goes_before() { assertEquals(row(1, 9), Candles.past(row(5, 9), row(1, 6))); assertTrue(Candles.past(emptyList(), row(1, 2)).isEmpty()) }
    @Test fun an_incomplete_candle_is_made_whole() {
        val c = Candles.sane(Ohlc(0, 0.0, 0.0, 0.0, 50.0)); assertEquals(listOf(50.0, 50.0, 50.0), listOf(c.open, c.high, c.low))
    }
}
