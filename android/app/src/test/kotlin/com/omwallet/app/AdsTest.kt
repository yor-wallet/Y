package com.omwallet.app

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipeLeft
import androidx.compose.ui.unit.dp
import com.omwallet.core.data.Quote
import com.omwallet.core.design.OmTheme
import com.omwallet.core.design.RibbonTone
import com.omwallet.core.design.SkyBackground
import com.omwallet.core.ui.Ad
import com.omwallet.core.ui.AdBanner
import com.omwallet.core.ui.R
import com.omwallet.core.ui.homeAds
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/* 16.0.0 — the announcements of the site (js/ui/ads.js): each one opens a function that exists, nothing moves under a finger, the cross hides them for a day. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class AdsTest {
    @get:Rule val compose = createAndroidComposeRule<androidx.activity.ComponentActivity>()
    private val opened = mutableListOf<String>()
    private var now = 1_000_000_000L
    private fun ad(id: String) = Ad(id, RibbonTone.Blue, R.string.ad_send, R.string.ad_send_d, R.string.ad_send_c, listOf("USDT", "BTC")) { opened += id }
    private var on by mutableStateOf(true)
    private fun show(reduced: Boolean = false) {
        compose.mainClock.autoAdvance = false
        compose.setContent { OmTheme(reducedMotion = reduced) { SkyBackground(Modifier.fillMaxSize()) { Column { if (on) AdBanner("test", listOf(ad("a"), ad("b"), ad("c")), now = { now }); Box(Modifier.size(200.dp).testTag("elsewhere")) } } } }
        compose.mainClock.advanceTimeBy(300)
    }
    /* « 2/3 » in the corner */
    private fun at(): String = compose.onAllNodesWithTag("ad_count", useUnmergedTree = true).fetchSemanticsNodes().firstOrNull()?.config?.get(androidx.compose.ui.semantics.SemanticsProperties.Text)?.joinToString("") { it.text } ?: "none"
    private fun pass(ms: Long) = compose.mainClock.advanceTimeBy(ms)

    @Test fun the_banner_moves_on_by_itself_and_comes_back_to_the_first() {
        show(); assertEquals("1/3", at())
        pass(4_000); assertEquals("not before its time", "1/3", at())
        pass(2_200); assertEquals("2/3", at()); pass(6_000); assertEquals("3/3", at()); pass(6_000); assertEquals("1/3", at())
    }
    @Test fun a_finger_anywhere_holds_it_for_eight_seconds() {
        show(); pass(4_500)
        compose.onNodeWithTag("elsewhere").performTouchInput { down(center); up() }
        pass(7_000); assertEquals("still under the finger's pause", "1/3", at())
        pass(2_500); assertEquals("2/3", at())
    }
    @Test fun once_turned_by_hand_it_stays_where_the_person_put_it() {
        show(); compose.onNodeWithTag("ads").performTouchInput { swipeLeft(durationMillis = 120) }; pass(1_500); assertEquals("2/3", at())
        pass(30_000); assertEquals("2/3", at())
    }
    @Test fun under_remove_animations_it_never_moves_by_itself() { show(reduced = true); pass(30_000); assertEquals("1/3", at()) }

    @Test fun a_tap_opens_the_function_and_nothing_else() {
        show(); compose.onNodeWithTag("ad_a").performClick(); pass(400); assertEquals(listOf("a"), opened)
    }
    @Test fun the_cross_hides_it_for_a_day_then_it_comes_back() {
        show(); compose.onNodeWithContentDescription("Masquer").performClick(); pass(800); assertEquals("none", at()); assertTrue(opened.isEmpty())
        fun again() { compose.runOnUiThread { on = false }; pass(100); compose.runOnUiThread { on = true }; pass(300) }
        now += 23 * 3_600_000L; again(); assertEquals("none", at())
        now += 2 * 3_600_000L; again(); assertEquals("1/3", at())
    }

    @Test fun bitcoin_is_announced_only_with_its_real_price_and_the_key_only_to_who_can_use_it() {
        val btc = Quote("BTC", 69_000.0, 1.2, 70_000.0, 68_000.0, 1e9, 1L)
        fun ids(q: Quote?, usb: Boolean) = homeAds(q, com.omwallet.core.data.DisplayCurrency.USD, swap = {}, live = {}, send = {}, receive = {}, usb = if (usb) ({}) else null).map { it.id }
        assertFalse("live" in ids(null, false)); assertTrue("live" in ids(btc, false))
        assertFalse("usb" in ids(btc, false)); assertEquals("the key comes first for its owner", "usb", ids(btc, true).first())
    }
}
