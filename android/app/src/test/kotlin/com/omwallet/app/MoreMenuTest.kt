package com.omwallet.app

import androidx.compose.ui.test.assertIsNotSelected
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToNode
import androidx.test.core.app.ApplicationProvider
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/* 15.7.0 — the main menu: every page lights a tab, « Plus » holds the shortcuts and the groups, the appearance is a real choice. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class MoreMenuTest : ScreenTestBase() {
    private fun open() {
        compose.setContent { OmTheme(reducedMotion = true, darkTheme = AppPrefs.forcedDark(ApplicationProvider.getApplicationContext())) { OmRoot() } }
        waitText("Solde total")
        compose.onNodeWithTag("tab_account").performClick(); waitText("Admin Control")
    }

    @Test fun every_page_of_the_menu_lights_its_tab() {
        assertEquals(Tab.More, tabOf("account")); assertEquals(Tab.More, tabOf("activity")); assertEquals(Tab.Markets, tabOf("spot"))
        assertEquals(Tab.Home, tabOf("home")); assertNull(tabOf("deposit?asset={asset}")); assertNull(tabOf(null))
        open()
        compose.onNodeWithTag("tab_account").assertIsSelected(); compose.onNodeWithTag("tab_home").assertIsNotSelected()
        compose.onNodeWithTag("more_activity").performClick(); idle(900)
        compose.onNodeWithTag("tab_account").assertIsSelected(); shot("20_activity")
        compose.onNodeWithTag("tab_account").performClick(); idle(900)
        compose.onNodeWithTag("more_list").performScrollToNode(hasTestTag("more_spot")); compose.onNodeWithTag("more_spot").performClick(); waitText("BTC/USDT", substring = true)
        compose.onNodeWithTag("tab_markets").assertIsSelected()
    }

    @Test fun the_shortcuts_open_the_real_screens() {
        open()
        listOf("more_deposit", "more_withdraw", "more_send").forEach { t ->
            compose.onNodeWithTag(t).performClick(); idle(900)
            compose.onNodeWithTag("tab_account").assertDoesNotExist()                /* a page opened on top hides the bar */
            compose.activityRule.scenario.onActivity { it.onBackPressedDispatcher.onBackPressed() }; idle(900)
            compose.onNodeWithTag("tab_account").assertIsSelected()
        }
    }

    @Test fun the_appearance_is_applied_at_once_and_kept() {
        val ctx = ApplicationProvider.getApplicationContext<android.content.Context>()
        AppPrefs.setTheme(ctx, "auto")
        try {
            open()
            compose.onNodeWithTag("more_list").performScrollToNode(hasTestTag("more_theme")); compose.onNodeWithTag("more_theme").performClick()
            waitText("Sombre"); shot("21_theme"); click("Sombre"); idle(900)
            assertEquals("dark", ctx.getSharedPreferences("om_app", 0).getString("theme", null))
            assertTrue("the palette really changed", OmColors.IsDark); shot("22_more_dark")
        } finally { AppPrefs.setTheme(ctx, "auto") }
    }
}
