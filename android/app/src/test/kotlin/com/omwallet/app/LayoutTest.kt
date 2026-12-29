package com.omwallet.app

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onAllNodesWithContentDescription
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.unit.dp
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmSecondaryButton
import com.omwallet.core.design.OmTheme
import com.omwallet.core.design.RefHeader
import com.omwallet.core.ui.R
import com.omwallet.feature.send.SendScreen
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/* 16.0.0 — « Le apk doit avoir la même apparence que le site »: what is measured on the drawn screens, not only looked at. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
open class LayoutFrTest : ScreenTestBase() {
    protected fun layout(text: String): TextLayoutResult {
        val out = mutableListOf<TextLayoutResult>()
        compose.onAllNodesWithText(text, useUnmergedTree = true).onLast().fetchSemanticsNode().config[SemanticsActions.GetTextLayoutResult].action!!.invoke(out)
        return out.single()
    }
    private val titles = listOf(R.string.sec_two, R.string.uk_restore, R.string.uk_t, R.string.withdraw_title, R.string.sec_t)

    /* « Vérification en deux étapes » ran against the back button and the logo, on two lines */
    @Test fun a_long_title_stays_on_one_line_between_the_back_button_and_the_logo() {
        var id by mutableStateOf(titles[0])
        inApp { Column { RefHeader(compose.activity.getString(id), {}, "retour") } }
        val d = compose.density.density
        titles.forEach { t ->
            id = t; compose.waitForIdle()
            val text = compose.activity.getString(t); val l = layout(text)
            assertEquals("« $text » on one line", 1, l.lineCount); assertTrue("« $text » is cut", !l.hasVisualOverflow)
            val back = compose.onNodeWithContentDescription("retour").fetchSemanticsNode().boundsInRoot
            val logo = compose.onNodeWithContentDescription("Amvora").fetchSemanticsNode().boundsInRoot
            val n = compose.onAllNodesWithText(text, useUnmergedTree = true).onLast().fetchSemanticsNode().boundsInRoot
            val ink = (l.getLineRight(0) - l.getLineLeft(0)); val mid = n.center.x; val left = mid - ink / 2; val right = mid + ink / 2
            val rtl = back.left > logo.left; val a = if (rtl) logo else back; val b = if (rtl) back else logo
            assertTrue("« $text » touches: ${a.right} · $left … $right · ${b.left}", left - a.right >= 5 * d && b.left - right >= 5 * d)
        }
    }

    /* the site's second button: a plain light pill with a hairline and dark words (it was a see-through tint, washed out on the ribbons) */
    @Test fun the_second_button_is_the_plain_pill_of_the_site() {
        inApp { Column(Modifier.padding(20.dp).testTag("b")) { OmSecondaryButton("Partager") {} } }
        val p = bitmap(); val r = compose.onNodeWithTag("b").fetchSemanticsNode().boundsInRoot
        assertEquals(Integer.toHexString(OmColors.Track.toArgb()), Integer.toHexString(p.getPixel((r.left + r.width * .12f).toInt(), r.center.y.toInt())))
        assertEquals("fully opaque", 1f, OmColors.Track.alpha, 0f)
        assertEquals(OmColors.Ink, layout("Partager").layoutInput.style.color)
    }

    /* no letter stands for an icon: the owner refuses text symbols as much as emoji */
    @Test fun no_text_symbol_stands_for_an_icon() {
        val bad = Regex("[\\u2190-\\u21FF\\u2300-\\u23FF\\u2600-\\u27BF\\u2B00-\\u2BFF]|[\\uD83C-\\uD83E][\\uDC00-\\uDFFF]")
        val files = File("..").walkTopDown().onEnter { it.name !in setOf("build", "test", "sharedTest", "androidTest", ".gradle") }.filter { it.isFile && (it.extension == "kt" || it.name == "strings.xml") }.toList()
        assertTrue("${files.size} files read", files.size > 60)
        val found = files.flatMap { f -> f.readLines().mapIndexedNotNull { i, l ->
            val code = if (f.extension == "kt") Regex("\"([^\"\\\\]|\\\\.)*\"").findAll(l.substringBefore("/*").substringBefore(" //")).joinToString(" ") { it.value } else l.replace(Regex("<!--.*?-->"), "")
            if (bad.containsMatchIn(code)) "${f.name}:${i + 1} ${code.trim().take(80)}" else null } }
        assertTrue(found.joinToString("\n"), found.isEmpty())
    }

    /* the site's exchange: everything one needs is on the screen at once, nothing under the dock */
    @Test fun the_swap_page_fits_on_the_screen_above_the_dock() {
        compose.setContent { OmTheme(reducedMotion = true) { OmRoot() } }; startMarket()
        waitText("Solde total"); compose.onNodeWithTag("tab_swap").performClick(); waitText("Vous payez")
        val dock = compose.onNodeWithTag("tab_swap").fetchSemanticsNode().boundsInRoot.top
        listOf("swap_from", "swap_amount", "swap_flip", "swap_to", "swap_out", "swap_go").forEach { t ->
            val b = compose.onNodeWithTag(t, useUnmergedTree = true).fetchSemanticsNode().boundsInRoot
            assertTrue("$t ends at ${b.bottom}, the dock starts at $dock", b.height > 0 && b.bottom <= dock)
        }
        compose.onNodeWithTag("swap_amount").performTextInput("50"); idle(300); shot("16_swap")
    }

    /* « réseau Amvora »: one line per crypto, taken from all its wallets by the server; nothing is said to be under way before it is sent */
    @Test fun a_send_between_members_goes_over_the_amvora_network() {
        backend.manyWallets = true
        runBlockingRefresh()
        inApp { SendScreen("USDT", {}, {}) }
        waitText("Crypto à envoyer")
        assertEquals("one tile for USDT", 1, compose.onAllNodes(hasTestTag("tile_USDT")).fetchSemanticsNodes().size)
        assertTrue(has("187.75", substring = true))                         /* 137.75 on TRON + 50 on BSC */
        compose.onNodeWithTag("send_to").performTextInput("sara@example.com"); idle(600); waitText("Sa###K.", substring = true)
        compose.onNodeWithTag("send_amount").performTextInput("150")
        click("Continuer")
        waitText("Vérifiez votre envoi")
        assertTrue("nothing is under way yet: " + texts(), !has("en cours", substring = true)); assertTrue(has("Réseau Amvora")); shot("13_send_review")
        compose.onNodeWithTag("send_confirm").performClick()
        code(); waitCall("transfer_crypto")
        val body = backend.bodyOf("transfer_crypto")!!
        assertTrue(body, body.contains("\"p_network\":\"Amvora\"") && body.contains("\"p_amount\":150"))
    }
    /* a member can also be found by the Wallet ID, as on the site */
    @Test fun a_member_is_found_by_the_wallet_id_too() {
        inApp { SendScreen(null, {}, {}) }
        waitText("Crypto à envoyer")
        compose.onNodeWithTag("send_to").performTextInput("yor-abc123"); idle(600); waitText("Sar###lfan", substring = true)
        assertTrue("the whole name is never shown: " + texts(), !has("Sara Khalfan", substring = true))
        assertTrue(backend.bodyOf("find_user_by_yor_id")!!.contains("YOR-ABC123"))
    }
}

/* the same measures on a narrow phone */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w360dp-h740dp-xhdpi", application = android.app.Application::class)
class LayoutSmallTest : LayoutFrTest()
