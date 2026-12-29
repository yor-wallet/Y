package com.omwallet.app

import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.assertIsOff
import androidx.compose.ui.test.assertIsOn
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipe
import com.omwallet.feature.markets.SpotScreen
import com.omwallet.feature.markets.Trade
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/* The Spot chart under a finger: what is read, what moves, what is asked from the market. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class SpotChartTest : ScreenTestBase() {
    private val hour = 3_600_000L
    private fun open() { startMarket(); inApp { SpotScreen(PaddingValues()) }; waitText("Ouv."); compose.waitUntil(10_000) { read("ohlc_c") != "—" }; compose.onNodeWithTag("spot").performScrollToNode(hasTestTag("chart_tools")); bitmap() }      /* drawn once, as on a phone: the finger lands on what is seen */
    private fun read(tag: String): String { val n = compose.onNodeWithTag(tag, useUnmergedTree = true).fetchSemanticsNode(); return (listOf(n) + n.children).firstNotNullOfOrNull { it.config.getOrNull(SemanticsProperties.Text)?.joinToString("") { t -> t.text } } ?: "—" }
    private fun klines() = backend.snapshot().map { it.first }.filter { it.startsWith("/api/v3/klines") && it.contains("limit=300") }
    private fun touch(x: Float, y: Float = .4f, twice: Boolean = false) {
        compose.onNodeWithTag("spot_chart").performTouchInput { down(Offset(width * x, height * y)); advanceEventTime(60); up(); if (twice) { advanceEventTime(100); down(Offset(width * x, height * y)); advanceEventTime(60); up() } }
        compose.mainClock.advanceTimeBy(400); idle(50)
    }
    private fun there(tag: String) = compose.onAllNodesWithTag(tag).fetchSemanticsNodes().isNotEmpty()

    @Test fun it_reads_the_last_candle_then_the_one_that_is_touched() {
        open(); val last = NOW / hour
        assertEquals(Trade.price(backend.close(last)), read("ohlc_c")); assertEquals(Trade.price(backend.close(last - 1)), read("ohlc_o"))
        val now = read("ohlc_t"); touch(.3f)
        assertNotEquals("another hour is read", now, read("ohlc_t")); assertNotEquals(Trade.price(backend.close(last)), read("ohlc_c")); shot("15b_spot_read")
        touch(.6f); assertEquals("a second touch comes back to the last one", now, read("ohlc_t"))
    }
    @Test fun a_held_finger_reads_along_the_chart() {
        open(); val chart = compose.onNodeWithTag("spot_chart"); val now = read("ohlc_t")
        chart.performTouchInput { down(Offset(width * .2f, height * .4f)) }; compose.mainClock.advanceTimeBy(400); idle(50); val a = read("ohlc_t"); assertNotEquals(now, a)
        chart.performTouchInput { moveTo(Offset(width * .5f, height * .4f)) }; idle(50); val b = read("ohlc_t"); assertNotEquals(a, b)
        chart.performTouchInput { up() }; idle(50); assertEquals("it stays there once the finger is lifted", b, read("ohlc_t"))
    }
    @Test fun dragging_goes_back_in_time_and_asks_for_older_candles_once() {
        open(); assertEquals(1, klines().size); assertTrue(!there("chart_now"))
        fun back() { compose.onNodeWithTag("spot_chart").performTouchInput { swipe(Offset(width * .05f, height * .4f), Offset(width * .8f, height * .4f), 300) }; idle(300) }
        back(); assertTrue(there("chart_now")); repeat(3) { back() }
        compose.waitUntil(10_000) { idle(50); klines().size == 2 }
        val older = klines().last(); assertTrue(older, older.contains("endTime=${(NOW / hour - 299) * hour - 1}"))
        idle(500); assertEquals("asked once", 2, klines().size)
        compose.onNodeWithTag("chart_now").performClick(); idle(400); assertTrue(!there("chart_now"))
    }
    @Test fun a_vertical_finger_scrolls_the_page_not_the_chart() {
        open(); val at = compose.onNodeWithTag("spot_chart").fetchSemanticsNode().boundsInRoot.top
        compose.onNodeWithTag("spot_chart").performTouchInput { swipe(Offset(width * .5f, height * .8f), Offset(width * .52f, height * .2f), 300) }; idle(300)
        assertTrue("the page moved", !there("spot_chart") || compose.onNodeWithTag("spot_chart").fetchSemanticsNode().boundsInRoot.top < at - 50); assertTrue(!there("chart_now"))
    }
    @Test fun two_fingers_zoom_and_a_double_touch_restores() {
        open(); touch(.1f); val first = read("ohlc_t"); touch(.5f)
        compose.onNodeWithTag("spot_chart").performTouchInput { down(0, Offset(width * .4f, height * .4f)); down(1, Offset(width * .6f, height * .4f)); (1..10).forEach { i -> updatePointerTo(0, Offset(width * (.4f - .03f * i), height * .4f)); updatePointerTo(1, Offset(width * (.6f + .03f * i), height * .4f)); move() }; up(0); up(1) }
        idle(50); touch(.1f); assertNotEquals("fewer candles are seen", first, read("ohlc_t")); touch(.5f)
        touch(.5f, twice = true); touch(.1f); assertEquals(first, read("ohlc_t"))
    }
    @Test fun the_duration_the_averages_and_the_line_are_kept_for_the_next_time() {
        open()
        compose.onNodeWithTag("ma_7").assertIsOn(); compose.onNodeWithTag("ma_99").assertIsOff(); compose.onNodeWithTag("ma_99").performClick(); compose.onNodeWithTag("ma_99").assertIsOn()
        compose.onNodeWithContentDescription("Ligne").performClick()
        compose.onNodeWithTag("spot").performScrollToNode(hasTestTag("tf_1D")); click("1J")
        compose.waitUntil(10_000) { klines().last().contains("interval=1d") }; compose.onNodeWithTag("tf_1D").assertIsSelected()
        compose.waitUntil(5_000) { runBlocking { g.prefs.prefs.first().chart }.let { it.tf == "1D" && it.line && it.averages == setOf(7, 25, 99) } }
        idle(600); shot("15c_spot_line")
    }
    @Test fun full_screen_shows_the_same_chart_and_leaves_with_its_button() {
        open(); compose.onNodeWithContentDescription("Plein écran").performScrollTo().performClick(); idle(500)
        assertTrue(there("chart_full")); shot("15d_spot_full")
        compose.onNodeWithContentDescription("Quitter le plein écran").performClick(); idle(500); assertTrue(!there("chart_full")); assertTrue(there("spot_chart"))
    }
    @Test fun without_an_answer_it_says_so_and_tries_again() {
        backend.chartOff = true; startMarket(); inApp { SpotScreen(PaddingValues()) }
        waitText("Graphique indisponible pour le moment."); backend.chartOff = false; click("Réessayer")
        waitText("Ouv."); compose.waitUntil(10_000) { read("ohlc_c") != "—" }; assertTrue(!has("Graphique indisponible pour le moment."))
    }
}
