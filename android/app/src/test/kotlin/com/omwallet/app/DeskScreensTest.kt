package com.omwallet.app

import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTextReplacement
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/* 16.0.0 — the money desk of the administrator, page by page: the same rules as the site. Something leaves only for a saved beneficiary, only once, and only the server says it has left. */
abstract class DeskTestBase : AdminTestBase() {
    protected fun slide(page: String, tag: String) { show(page, tag); compose.onNodeWithTag(tag).performSemanticsAction(SemanticsActions.OnClick); pause() }
    protected fun back() { compose.runOnUiThread { compose.activity.onBackPressedDispatcher.onBackPressed() }; pause() }
    /* the key of each call: the same one twice = the same thing asked again */
    protected fun keys(fn: String) = backend.snapshot().filter { it.first.endsWith("/$fn") }.map { Regex("\"p_idempotency_key\":\"([^\"]+)\"").find(it.second)!!.groupValues[1] }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class AdminTransferTest : DeskTestBase() {
    private val fn = "admin_transfer_send"
    private fun page() = open("go_transfer", "transfer")
    private fun amount() { page(); writeIn("transfer", "mt_number", "92907955"); waitTag("be_found"); tapOn("transfer", "mt_next"); waitTag("mt_amount") }

    @Test fun only_a_saved_number_lets_one_go_on() {
        page(); show("transfer", "mt_next"); assertFalse("nothing typed", enabled("mt_next"))
        writeIn("transfer", "mt_number", "9290795"); assertFalse(enabled("mt_next")); assertFalse("a number half typed is not judged", has("Compte introuvable"))
        writeIn("transfer", "mt_number", "+968 9290 7955"); waitTag("be_found"); assertTrue(has("MOH###SAID", substring = true) && has("+968 9290 7955", substring = true)); assertTrue(enabled("mt_next")); shot("51_transfer_number")
        writeIn("transfer", "mt_number", "92907950"); waitText("Compte introuvable"); assertFalse(enabled("mt_next")); shot("52_transfer_unknown")
        /* added on the spot, then recognised */
        tapOn("transfer", "be_add"); writeIn("transfer", "be_name", "A"); tapOn("transfer", "be_save"); waitText("Saisissez le nom (2 lettres au moins)."); assertEquals(3, desk.contacts.size)
        writeIn("transfer", "be_name", "Salim Al Harthy"); tapOn("transfer", "be_save"); until { desk.contacts.size == 4 }; waitTag("be_found"); assertTrue(has("SAL###RTHY", substring = true) && enabled("mt_next"))
        assertTrue(desk.contacts.last().second, desk.contacts.last().second.contains("\"name\":\"SALIM AL HARTHY\"") && desk.contacts.last().second.contains("\"number\":\"96892907950\""))
    }
    @Test fun the_beneficiaries_that_cannot_be_read_are_never_called_unknown() {
        backend.silent = setOf("user_items"); page(); writeIn("transfer", "mt_number", "92907955"); waitText("Le serveur ne répond pas", substring = true); assertFalse(has("Compte introuvable")); assertFalse(enabled("mt_next"))
        backend.silent = emptySet(); show("transfer", "be_retry"); click("Réessayer"); waitTag("be_found"); assertTrue(enabled("mt_next"))
    }
    @Test fun the_bar_leads_to_the_countries_and_their_services() {
        page(); tapOn("transfer", "ben_CT-1"); waitTag("be_found"); tapOn("transfer", "mt_service"); waitTag("transfer_pick"); assertTrue(there("tile_om-number") && there("tile_om-bank-muscat")); shot("53_transfer_countries")
        compose.onNodeWithTag("countries").performScrollToNode(hasTestTag("country_CI")); compose.onNodeWithTag("country_CI").performClick(); pause(); assertFalse(there("tile_om-bank-muscat")); show("transfer_pick", "tile_ci-wave"); shot("53b_transfer_ivory_coast"); tapOn("transfer_pick", "tile_ci-wave")
        waitTag("mt_number"); assertTrue(has("Wave") && has("+225") && has("Côte d’Ivoire")); assertEquals("the number of another country is gone", "", typed("mt_number"))
        compose.onNodeWithTag("mt_number").performTextReplacement("0707070"); assertFalse("a number half typed is not judged", has("Compte introuvable")); writeIn("transfer", "mt_number", "")
        assertFalse("only those of the country", there("ben_CT-1")); tapOn("transfer", "ben_CT-2"); waitTag("be_found"); assertTrue(has("AWA###KONE", substring = true))
    }
    @Test fun a_transfer_to_a_number_leaves_once_with_the_saved_name() {
        amount(); assertTrue(has("+968 9290 7955", substring = true) && has("MOH###SAID", substring = true)); assertEquals("what is really free", "20.500", read("mt_balance"))
        slide("transfer", "mt_go"); waitText("Saisissez un montant."); assertEquals("nothing leaves without an amount", 0, backend.called(fn))
        tapOn("transfer", "chip_50"); assertEquals("50", typed("mt_amount")); assertTrue("the amount is seen, not only known", ink("mt_amount") > 3000); shot("54_transfer_amount")
        slide("transfer", "mt_go"); waitText("Transfert confirmé"); assertEquals(1, backend.called(fn)); assertTrue(has("50.000", substring = true) && has("OMT2612290042", substring = true)); shot("55_transfer_done")
        assertEquals(listOf("NUMBER", "96892907955", "MOHAMED SAID", "50", "OM", null, null, null, null), listOf("p_channel", "p_phone", "p_recipient", "p_amount", "p_country", "p_service", "p_bank", "p_account", "p_tid").map { sent(fn, it) })
        /* another one: the country and the service stay, the rest starts from nothing */
        tapOn("transfer", "mt_again"); waitTag("mt_number"); assertEquals("", typed("mt_number"))
    }
    @Test fun a_transfer_to_an_account_names_the_bank() {
        page(); tapOn("transfer", "mt_service"); waitTag("transfer_pick"); tapOn("transfer_pick", "tile_om-bank-muscat"); waitTag("mt_account"); writeIn("transfer", "mt_account", "0315 0012 34567"); waitTag("be_found"); shot("56_transfer_bank")
        tapOn("transfer", "mt_next"); waitTag("mt_amount"); writeIn("transfer", "mt_amount", "12,5"); slide("transfer", "mt_go"); waitText("Transfert confirmé")
        assertEquals(listOf("BANK", null, "0315001234567", "SARA KHALFAN", "12.5", "OM", "om-bank-muscat", "Bank Muscat"), listOf("p_channel", "p_phone", "p_account", "p_recipient", "p_amount", "p_country", "p_service", "p_bank").map { sent(fn, it) })
    }
    @Test fun a_lost_answer_keeps_its_key_and_another_amount_is_another_transfer() {
        amount(); writeIn("transfer", "mt_amount", "5"); backend.silent = setOf(fn); slide("transfer", "mt_go"); waitText("Pas de réponse du serveur. Vérifiez la liste avant de recommencer.")
        slide("transfer", "mt_go"); until { backend.called(fn) == 2 }; assertEquals("the same transfer, asked again", 1, keys(fn).toSet().size)
        pause(); writeIn("transfer", "mt_amount", "6"); assertFalse("the message was about the other one", has("Pas de réponse du serveur", substring = true))
        backend.silent = emptySet(); slide("transfer", "mt_go"); waitText("Transfert confirmé"); assertEquals(2, keys(fn).toSet().size); assertEquals("6", sent(fn, "p_amount"))
    }
    @Test fun a_refusal_says_why_and_the_form_is_still_there() {
        amount(); writeIn("transfer", "mt_amount", "3001"); slide("transfer", "mt_go"); waitText("Non enregistré"); assertTrue(has("Le montant dépasse la limite.") && !has("Transfert confirmé")); shot("57_transfer_refused")
        tapOn("transfer", "mt_again"); waitTag("mt_number"); waitTag("be_found"); assertTrue(enabled("mt_next"))
    }
    @Test fun the_phone_goes_back_one_step_at_a_time() {
        amount(); back(); waitTag("mt_number"); waitTag("be_found"); tapOn("transfer", "mt_service"); waitTag("transfer_pick"); back(); waitTag("mt_number"); back(); waitTag("admin")
    }
}
