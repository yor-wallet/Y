package com.omwallet.app

import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.math.BigDecimal

/* 16.0.0 — the administrator's crypto becomes rials, his rials become USDT, as on the site: a touch only shows what will happen, « Convertir » asks once, and what is said afterwards comes from the server. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class AdminConvertTest : DeskTestBase() {
    private val rials = "admin_crypto_to_omr"; private val crypto = "admin_omr_to_usdt"
    private fun home() { startApp(); waitTag("home_page") }
    private fun swap() { home(); compose.onNodeWithTag("tab_swap").performClick(); waitTag("swap") }
    private fun touch(tag: String) { waitTag(tag); compose.onNodeWithTag(tag).performClick(); pause() }
    private fun summary() { tapOn("home_page", "to_rials"); waitTag("cv_go") }
    private fun read() = kotlinx.coroutines.runBlocking { g.wallet.refresh("u-1") }                /* what the server has now */
    private fun lots() { backend.vault.shift("USDT", "tron", BigDecimal("1862.25")); read() }      /* 2,000 USDT */

    @Test fun what_is_available_becomes_rials_once() {
        home(); show("home_page", "to_rials"); assertTrue(texts(), has("52.964 OMR", substring = true) && has("137.75 USDT", substring = true)); shot("87_convert_home")
        summary(); listOf("TRON", "137.75 USDT", "52.964 OMR", "Vous recevez").forEach { assertTrue("$it — " + texts(), has(it, substring = true)) }
        assertTrue("what stays behind is named", has("Les autres cryptos détenues (BTC, ETH) ne sont pas converties ici.", substring = true)); assertEquals("a touch sends nothing", 0, backend.called(rials)); shot("88_convert_summary")
        touch("cv_no"); until { !there("cv_go") }; assertEquals(0, backend.called(rials))
        summary(); touch("cv_go"); waitText("52.964 OMR ajoutés à votre compte."); assertEquals(1, backend.called(rials)); assertEquals("under 500 dollars nothing is asked", null, sent(rials, "p_pin_grant")); shot("89_convert_done")
        assertEquals("the account has them", "73.464", desk.rials.toPlainString()); touch("cv_done"); until { !there("cv_done") }
        until { !there("to_rials") }                                              /* nothing left to convert: no button */
    }
    @Test fun each_network_has_its_line() {
        backend.manyWallets = true; desk.usdtOn = listOf("tron", "bsc"); read(); home(); summary()
        listOf("TRON", "BNB Smart Chain", "52.964 OMR", "19.224 OMR", "72.188 OMR").forEach { assertTrue("$it — " + texts(), has(it, substring = true)) }; shot("90_convert_networks")
        touch("cv_go"); waitText("72.188 OMR ajoutés à votre compte.")
    }
    @Test fun the_hidden_balance_stays_hidden_until_the_summary() {
        kotlinx.coroutines.runBlocking { g.prefs.setHidden(true) }; home(); show("home_page", "to_rials"); assertFalse(texts(), has("52.964", substring = true) || has("137.75", substring = true))
        summary(); assertTrue("one must know what one accepts", has("52.964 OMR", substring = true))
    }
    @Test fun above_500_dollars_the_code_comes_first() {
        lots(); home(); summary(); touch("cv_go"); waitText("Saisissez votre code"); assertEquals("nothing leaves before the code", 0, backend.called(rials))
        code(); waitText("768.994 OMR ajoutés à votre compte."); assertEquals(1, backend.called(rials)); assertEquals("7d0e0c1e-0000-4000-8000-000000000001", sent(rials, "p_pin_grant"))
    }
    @Test fun the_server_may_ask_for_the_code_itself() {
        desk.alwaysCode = true; home(); summary(); touch("cv_go"); waitText("Saisissez votre code"); assertEquals(1, backend.called(rials)); assertTrue(desk.conversions.isEmpty())
        code(); waitText("52.964 OMR ajoutés à votre compte."); assertEquals(2, backend.called(rials)); assertEquals(1, desk.conversions.size)
    }
    @Test fun a_lost_answer_is_asked_again_with_the_same_key() {
        backend.silent = setOf(rials); home(); summary(); touch("cv_go"); waitText("Connexion perdue. Vérifiez votre solde avant de réessayer", substring = true); assertFalse(has("ajoutés à votre compte", substring = true)); shot("91_convert_lost")
        backend.silent = emptySet(); touch("cv_go"); waitText("52.964 OMR ajoutés à votre compte."); assertEquals("one conversion, asked twice", 1, keys(rials).toSet().size); assertEquals(1, desk.conversions.size)
    }
    @Test fun nothing_left_when_the_server_looks() {
        home(); summary(); desk.usdtOn = emptyList(); touch("cv_go"); waitText("Rien à convertir pour l’instant."); assertFalse(has("ajoutés à votre compte", substring = true)); assertTrue(desk.conversions.isEmpty())
    }
    @Test fun rials_become_usdt_from_the_exchange_page() {
        swap(); show("swap", "to_crypto"); assertTrue(texts(), has("Convertir 20.500 OMR en USDT")); assertTrue("and the other way, as on the site", there("to_rials")); shot("92_convert_swap")
        tapOn("swap", "to_crypto"); waitTag("cv_go"); assertTrue(texts(), has("20.500 OMR", substring = true) && has("53.32 USDT", substring = true)); assertEquals(0, backend.called(crypto)); shot("93_convert_back")
        touch("cv_go"); waitText("Crédit converti : 53.32 USDT."); assertEquals(1, backend.called(crypto)); assertEquals("everything that is free", null, sent(crypto, "p_amount")); assertEquals("0.000", desk.rials.toPlainString())
        touch("cv_done"); until { !there("to_crypto") }
    }
    @Test fun a_refusal_is_said_and_the_next_order_has_its_own_key() {
        swap(); tapOn("swap", "to_crypto"); waitTag("cv_go"); val had = desk.rials; desk.rials = BigDecimal.ZERO; touch("cv_go"); waitText("Conversion non faite."); assertTrue(desk.conversions.isEmpty())
        desk.rials = had; touch("cv_go"); waitText("Crédit converti : 53.32 USDT."); assertEquals(2, keys(crypto).toSet().size)
    }
    @Test fun a_member_sees_neither() {
        backend.admin = false; kotlinx.coroutines.runBlocking { g.auth.restore() }; home(); pause(); assertFalse(there("to_rials")); compose.onNodeWithTag("tab_swap").performClick(); waitTag("swap"); pause(); assertFalse(there("to_rials") || there("to_crypto"))
    }
}
