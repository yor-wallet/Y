package com.omwallet.core.ui.chart

import com.omwallet.core.network.Ohlc
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDateTime
import java.time.ZoneId
import java.time.ZoneOffset

/* The window of the interactive chart: what is seen, what a finger does to it, what a live price does to it. */
class ChartViewTest {
    private val hour = 3_600_000L
    private fun bars(n: Int, from: Int = 0) = (from until from + n).map { i -> val c = 100.0 + i; Ohlc(i * hour, c - 1, c + 2, c - 2, c, 10.0 + i) }
    private fun view(n: Int) = ChartView().apply { set(bars(n), keep = false) }

    @Test fun it_opens_on_the_last_candles_with_a_little_room_after_them() {
        val v = view(300)
        assertEquals(60f, v.span, 0f); assertEquals(242f, v.left, 0f); assertTrue(v.atEnd)
    }
    @Test fun a_short_series_still_ends_on_the_right() {
        val v = view(20)
        assertEquals(60f, v.span, 0f); assertEquals(20 + 2 - 60f, v.left, 0f); assertTrue(v.atEnd)
    }
    @Test fun the_finger_goes_back_in_time_but_never_loses_the_candles() {
        val v = view(300)
        v.move(100f); assertEquals(100f, v.left, 0f); assertFalse(v.atEnd)
        v.move(-500f); assertEquals("a small margin before the first candle", -7.2f, v.left, .001f)
        v.move(5_000f); assertEquals("a third of the window at least keeps candles", 300 - 42f, v.left, .001f)
    }
    @Test fun zooming_keeps_the_candle_under_the_finger() {
        val v = view(300); v.move(100f)
        val before = v.left + .25f * v.span
        val (l, s) = v.zoomed(2f, .25f); v.window(l, s)
        assertEquals(30f, v.span, .001f); assertEquals(before, v.left + .25f * v.span, .001f)
        repeat(9) { val (a, b) = v.zoomed(2f, .5f); v.window(a, b) }; assertEquals("not less than 8 candles", 8f, v.span, 0f)
        repeat(12) { val (a, b) = v.zoomed(.5f, .5f); v.window(a, b) }; assertEquals("not more than the series", 302f, v.span, 0f)
    }
    @Test fun double_tap_comes_back_to_the_present_and_the_first_zoom() {
        val v = view(300); val (l, s) = v.zoomed(3f, .5f); v.window(l, s); v.move(20f)
        v.reset(); assertEquals(60f, v.span, 0f); assertTrue(v.atEnd)
    }
    @Test fun older_candles_arrive_without_moving_what_is_seen() {
        val v = ChartView().apply { set(bars(300, from = 500), keep = false); move(10f) }
        val seen = v.data[12].time
        assertEquals("only the ones that are really older", 200, v.older(bars(210, from = 300)))
        assertEquals(500, v.data.size); assertEquals(seen, v.data[212].time); assertEquals(210f, v.left, 0f)
        assertEquals(0, v.older(bars(5, from = 700)))
    }
    @Test fun the_live_price_moves_the_last_candle_then_opens_the_next_one() {
        val v = view(300); val last = v.data.last()
        assertTrue(v.tick(last.copy(close = 777.0, high = 777.0))); assertEquals(300, v.data.size); assertEquals(777.0, v.data.last().close, 0.0)
        assertTrue(v.tick(last.copy(time = last.time + hour))); assertEquals(301, v.data.size); assertEquals("the present is followed", 243f, v.left, 0f)
        v.move(50f); assertTrue(v.tick(last.copy(time = last.time + 2 * hour))); assertEquals("someone reading the past is not moved", 50f, v.left, 0f)
        assertFalse("an old message changes nothing", v.tick(last)); assertEquals(302, v.data.size)
    }
    @Test fun the_same_series_read_again_keeps_the_same_hour_in_view() {
        val v = view(300); v.move(100.4f); val seen = v.data[100].time
        v.set(bars(300, from = 7), keep = true)
        assertEquals(seen, v.data[93].time); assertEquals(93.4f, v.left, .001f)
        val w = view(300); w.set(bars(310), keep = true); assertTrue("at the present, it stays at the present", w.atEnd)
    }
    @Test fun the_price_scale_only_looks_at_the_candles_on_screen() {
        val v = view(300); v.move(100f); val r = v.range(line = false)
        assertEquals(100, r.first); assertEquals(159, r.last); assertEquals(198.0, r.low, 0.0); assertEquals(261.0, r.high, 0.0); assertEquals(169.0, r.volume, 0.0)
        assertEquals(200.0, v.range(line = true).low, 0.0)
        assertEquals(100, r.lowest); assertEquals(159, r.highest)
    }
    @Test fun moving_averages_start_when_there_are_enough_candles_and_follow_the_live_price() {
        val v = view(30)
        assertNull(v.average(5, 7)); assertEquals((100..106).average(), v.average(6, 7)!!, 1e-9); assertEquals((123..129).average(), v.average(29, 7)!!, 1e-9)
        val last = v.data.last(); v.tick(last.copy(close = last.close + 70)); assertEquals((123..129).average() + 10, v.average(29, 7)!!, 1e-9)
        v.tick(last.copy(time = last.time + hour, close = 130.0)); assertEquals(((124..128).sum() + 199.0 + 130) / 7, v.average(30, 7)!!, 1e-9)
    }
    @Test fun the_graduations_are_round_numbers() {
        assertEquals(1.0, ChartScale.nice(.9), 1e-12); assertEquals(2.0, ChartScale.nice(1.2), 1e-12); assertEquals(2.5, ChartScale.nice(2.2), 1e-12); assertEquals(5.0, ChartScale.nice(4.0), 1e-12); assertEquals(1000.0, ChartScale.nice(730.0), 1e-9)
        assertEquals(2, ChartScale.decimals(.25)); assertEquals(0, ChartScale.decimals(50.0)); assertEquals(1, ChartScale.decimals(2.5)); assertEquals(5, ChartScale.decimals(.00005))
    }
    @Test fun the_hours_are_counted_in_the_time_of_the_phone() {
        val muscat = ZoneId.of("Asia/Muscat"); fun t(d: Int, h: Int, m: Int = 0) = LocalDateTime.of(2026, 12, d, h, m).toInstant(ZoneOffset.ofHours(4)).toEpochMilli()
        val day = 24 * hour
        assertTrue(ChartScale.slot(t(29, 0), day, muscat) != ChartScale.slot(t(28, 23, 59), day, muscat)); assertEquals(ChartScale.slot(t(29, 0), day, muscat), ChartScale.slot(t(29, 23), day, muscat))
        assertTrue(ChartScale.slot(t(29, 6), 6 * hour, muscat) != ChartScale.slot(t(29, 5, 59), 6 * hour, muscat))
        assertTrue("a week starts on Monday", ChartScale.slot(t(28, 0), 7 * day, muscat) != ChartScale.slot(t(27, 23), 7 * day, muscat))
        assertEquals("one hour candles 6 px wide: a label every 12 hours", 12 * hour, ChartScale.step(hour, 6f, 52f))
    }
}
