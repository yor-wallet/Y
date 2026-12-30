package com.omwallet.app

import android.graphics.Bitmap
import android.graphics.Color
import androidx.compose.ui.test.assertIsOff
import androidx.compose.ui.test.assertIsOn
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextReplacement
import androidx.test.core.app.ApplicationProvider
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.ByteArrayOutputStream

/* 16.0.0 — Admin Control: the same work as the console of the site, page by page. Everything shown comes from the server, everything done is asked once. */
abstract class AdminTestBase : ScreenTestBase() {
    protected val desk get() = backend.console
    protected fun sent(fn: String, k: String) = com.omwallet.core.network.OmJson.parseToJsonElement(backend.bodyOf(fn)!!).jsonObject[k]!!.jsonPrimitive.contentOrNull
    /* the app, « Plus », Admin Control, then that page */
    protected fun hub() { openFromMenu("more_admin"); waitTag("admin") }
    protected fun open(row: String, page: String = "adm_list") { hub(); tapOn("admin", row); waitTag(page) }
    protected fun sheet(text: String) { waitTag("sheet_text"); compose.onNodeWithTag("sheet_text").performTextReplacement(text); compose.onNodeWithTag("sheet_ok").performClick(); pause() }
    protected fun enabled(tag: String) = androidx.compose.ui.semantics.SemanticsProperties.Disabled !in compose.onNodeWithTag(tag).fetchSemanticsNode().config
    protected fun asOwner() { desk.owner = true; backend.vault.free = true }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class AdminHubTest : AdminTestBase() {
    @Test fun the_hub_shows_the_real_figures_and_what_waits() {
        val lists = listOf("tx", "svc", "kyc", "bank", "crypto", "payouts"); hub(); until { lists.all { there("n_$it") } }
        assertEquals("128", read("fig_people")); assertEquals("7", read("fig_today")); assertEquals("451", read("fig_total")); assertEquals("997,612.450 OMR", read("fig_bal"))
        assertEquals("what waits, list by list", listOf("2", "3", "1", "1", "2", "1"), lists.map { show("admin", "go_$it"); read("n_$it") })
        shot("40_admin_hub")
        assertFalse("the rules belong to the owner alone", there("go_rules"))
        /* nothing left to do: no number at all */
        desk.identities.clear(); compose.onNodeWithTag("admin_refresh").performClick(); until { !there("n_kyc") }
    }
    @Test fun the_owner_finds_the_rules_and_the_switch_asks_before_closing_the_withdrawals() {
        asOwner(); hub(); show("admin", "go_rules"); show("admin", "wd_switch"); compose.onNodeWithTag("wd_switch").assertIsOn()
        compose.onNodeWithTag("wd_switch").performClick(); pause(); waitText("Désactivés, aucune nouvelle demande", substring = true); assertTrue("nothing before the answer", desk.settings.isEmpty())
        click("Annuler"); pause(); assertTrue(desk.settings.isEmpty()); compose.onNodeWithTag("wd_switch").assertIsOn()
        compose.onNodeWithTag("wd_switch").performClick(); pause(); click("Confirmer"); until { desk.settings.isNotEmpty() }
        assertEquals(listOf("withdraw_enabled" to "false"), desk.settings.toList()); compose.onNodeWithTag("wd_switch").assertIsOff()
    }

    /* ---------- the transactions between members ---------- */
    @Test fun a_transaction_is_confirmed_once_and_its_row_stays_in_place() {
        open("go_tx"); waitTag("case_atx-1")
        assertTrue("the names of two people are hidden", has("Ami###ushi", substring = true) && has("Sar###alid", substring = true) && !has("Amina Al Balushi", substring = true))
        shot("41_admin_tx")
        tapOn("adm_list", "pause_atx-1"); until { backend.called("admin_tx_pause") == 1 }; until { !there("pause_atx-1") }; assertTrue(has("En pause")); assertTrue("still to decide", there("no_atx-1"))
        tapOn("adm_list", "yes_atx-1"); waitText("Confirmer", substring = true); assertEquals("a question first", 0, backend.called("admin_tx_confirm")); shot("41b_admin_tx_question")
        compose.onNodeWithTag("ask_yes").performClick(); until { backend.called("admin_tx_confirm") == 1 }; until { !there("yes_atx-1") }
        assertTrue("still in its place, no button under the finger", there("case_atx-1") && !there("no_atx-1") && has("Confirmé")); shot("41c_admin_tx_done")
        /* read again, it is with the confirmed ones, with its e-mail */
        tapOn("adm_list", "f_1"); until { has("E-mail envoyé", substring = true) }; assertTrue(there("case_atx-1") && !there("case_atx-2"))
    }
    @Test fun a_swap_says_what_is_given_what_is_received_and_at_what_price() {
        open("go_tx"); show("adm_list", "case_atx-2")
        assertTrue(has("50 USDT", substring = true) && has("0.00054803 BTC", substring = true) && has("0.0000109607", substring = true))
        tapOn("adm_list", "no_atx-2"); sheet("ab"); assertTrue("a reason of three letters", backend.called("admin_tx_reject") == 0 && has("Indiquez un motif", substring = true))
        sheet("prix dépassé"); until { backend.called("admin_tx_reject") == 1 }; assertEquals("prix dépassé", sent("admin_tx_reject", "p_reason")); until { !there("no_atx-2") }; assertTrue(there("case_atx-2"))
    }
    @Test fun new_transactions_are_announced_never_pushed_under_the_finger() {
        open("go_tx"); waitTag("case_atx-1"); assertFalse(there("adm_new"))
        desk.transactions += FakeConsole.Case("atx-3", "PENDING", desk.transactions[0].body.replace("OMW-24A1", "OMW-24A3"))
        val t = System.currentTimeMillis(); while (!there("adm_new") && System.currentTimeMillis() - t < 20_000) { compose.mainClock.advanceTimeBy(2_000); idle(2_000) }
        assertTrue(has("Nouvelles transactions (1) — actualiser")); assertFalse(there("case_atx-3"))
        tapOn("adm_list", "adm_new"); show("adm_list", "case_atx-3"); assertFalse(there("adm_new"))
    }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class AdminCasesTest : AdminTestBase() {
    /* ---------- services ---------- */
    @Test fun a_service_is_paid_by_hand_then_confirmed_here_or_refused_with_a_reason() {
        open("go_svc"); waitTag("case_s-1")
        assertTrue("the whole name, to compare with the account", has("Sara Khalfan")); assertTrue(has("Ooredoo") && has("+968 9290 7955", substring = true) && has("12.500 OMR"))
        shot("42_admin_services")
        tapOn("adm_list", "yes_s-1"); waitTag("sheet_text"); assertEquals(0, backend.called("admin_service_decide")); sheet("OO-8871")
        until { !there("yes_s-1") }; assertEquals(listOf("s-1", "true", "OO-8871"), listOf("p_id", "p_confirm", "p_ext_ref").map { sent("admin_service_decide", it) }); assertTrue(there("case_s-1"))
        /* the reference of the provider is optional */
        tapOn("adm_list", "yes_s-2"); waitTag("sheet_text"); compose.onNodeWithTag("sheet_ok").performClick(); until { backend.called("admin_service_decide") == 2 }; assertEquals(null, sent("admin_service_decide", "p_ext_ref"))
        tapOn("adm_list", "no_s-3"); sheet("carte épuisée"); until { backend.called("admin_service_decide") == 3 }; assertEquals(listOf("false", "carte épuisée"), listOf("p_confirm", "p_note").map { sent("admin_service_decide", it) })
        /* decided somewhere else meanwhile: said, nothing pretended */
        desk.services += FakeConsole.Case("s-4", "PENDING", desk.services[0].body); tapOn("adm_list", "adm_refresh"); waitTag("case_s-4"); desk.services.last().status = "CANCELLED"
        tapOn("adm_list", "yes_s-4"); compose.onNodeWithTag("sheet_ok").performClick(); waitText("Son statut a changé entre-temps."); assertTrue(there("case_s-4"))
    }

    /* ---------- identities ---------- */
    private fun photo(c: Int) = ByteArrayOutputStream().also { Bitmap.createBitmap(640, 400, Bitmap.Config.ARGB_8888).apply { eraseColor(c) }.compress(Bitmap.CompressFormat.JPEG, 90, it) }.toByteArray()
    private fun documents() { desk.documents["u-9/front-1.jpg"] = photo(Color.rgb(20, 90, 200)); desk.documents["u-9/back-1.jpg"] = photo(Color.rgb(200, 90, 20)); desk.documents["u-9/selfie-1.mp4"] = ByteArray(2048) { 7 } }
    @Test fun the_documents_of_an_identity_are_read_when_asked_and_never_kept() {
        documents(); open("go_kyc"); waitTag("case_k-1"); assertTrue(has("Sara Khalfan") && has("+968 9290 7955", substring = true)); assertTrue("nothing is read before it is asked", desk.opened.isEmpty())
        tapOn("adm_list", "docs_k-1"); until { desk.opened.size == 3 }; show("adm_list", "doc_u-9/front-1.jpg"); show("adm_list", "doc_u-9/back-1.jpg"); show("adm_list", "doc_u-9/selfie-1.mp4"); shot("43_admin_identity")
        /* a photo is opened whole */
        tapOn("adm_list", "doc_u-9/front-1.jpg"); waitTag("doc_full"); shot("43b_admin_identity_photo"); compose.onNodeWithTag("doc_close").performClick(); pause(); assertFalse(there("doc_full"))
        val ctx = ApplicationProvider.getApplicationContext<android.content.Context>()
        assertTrue("no file on the phone", listOf(ctx.filesDir, ctx.cacheDir).flatMap { it.walkTopDown().toList() }.none { it.isFile && (it.extension in setOf("jpg", "mp4") || it.length() in desk.documents.values.map { d -> d.size.toLong() }) })
        tapOn("adm_list", "docs_k-1"); until { !there("doc_u-9/front-1.jpg") }
    }
    @Test fun an_identity_is_accepted_and_the_person_told_at_the_hour_the_server_says() {
        documents(); desk.held = true; open("go_kyc"); tapOn("adm_list", "yes_k-1"); assertEquals(0, backend.called("admin_kyc_decide")); compose.onNodeWithTag("ask_yes").performClick()
        until { backend.called("admin_kyc_decide") == 1 }; waitText("Décision enregistrée — publiée", substring = true); assertTrue(has("Acceptation", substring = true)); assertFalse("decided: no button left", there("yes_k-1") || there("no_k-1"))
        /* read again: still decided, still waiting for its hour */
        tapOn("adm_list", "adm_refresh"); waitTag("case_k-1"); waitText("Décision enregistrée — publiée", substring = true); assertFalse(there("yes_k-1"))
    }
    @Test fun a_document_that_does_not_open_is_said_and_can_be_asked_again() {
        open("go_kyc"); tapOn("adm_list", "docs_k-1"); waitText("Les documents n’ont pas pu être ouverts."); documents()
        tapOn("adm_list", "docs_k-1"); waitTag("doc_u-9/front-1.jpg")
        tapOn("adm_list", "no_k-1"); sheet("photo floue"); until { backend.called("admin_kyc_decide") == 1 }; assertEquals(listOf("false", "photo floue"), listOf("p_approve", "p_reason").map { sent("admin_kyc_decide", it) })
    }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class AdminPayTest : AdminTestBase() {
    /* ---------- withdrawals ---------- */
    @Test fun a_bank_withdrawal_is_approved_then_paid_with_the_reference_of_the_bank() {
        open("go_bank"); waitTag("case_b-1"); assertFalse("those already paid are elsewhere", there("case_b-2"))
        assertTrue(has("120.500 OMR") && has("Sara Khalfan") && has("SARA KHALFAN") && has("0315001234567", substring = true) && has("OM810270315001234567000", substring = true)); shot("44_admin_bank")
        tapOn("adm_list", "yes_b-1"); until { backend.called("admin_withdrawal_decide") == 1 }; waitText("Marquer payé")
        tapOn("adm_list", "yes_b-1"); sheet("FT26364XYZ"); until { backend.called("admin_withdrawal_mark_paid") == 1 }; assertEquals("FT26364XYZ", sent("admin_withdrawal_mark_paid", "p_bank_ref")); until { !there("yes_b-1") }
        tapOn("adm_list", "f_1"); waitTag("case_b-2"); assertTrue(has("FT2636200011", substring = true) && has("FT26364XYZ", substring = true))
    }
    @Test fun a_crypto_withdrawal_is_closed_only_by_a_hash_the_server_accepts() {
        open("go_crypto"); waitTag("case_cw-1"); assertTrue(has("0.1 ETH") && has("0x52908400098527886E0F7030069857D2E4169EE7")); shot("45_admin_crypto")
        tapOn("adm_list", "yes_cw-1"); sheet("pas un hash du tout, seulement des mots"); waitText("Ce hash ne correspond pas", substring = true)
        tapOn("adm_list", "yes_cw-1"); sheet(FakeConsole.USED); waitText("Ce hash est déjà utilisé par un autre retrait.")
        tapOn("adm_list", "yes_cw-1"); sheet(FakeConsole.HASH); until { !there("yes_cw-1") }; assertTrue(there("case_cw-1"))
        /* a destination that needs a memo says it, before anything is sent there */
        show("adm_list", "case_cw-2"); assertTrue(has("104587")); tapOn("adm_list", "yes_cw-2"); until { backend.called("admin_crypto_withdrawal_process") == 1 }; until { desk.crypto[1].status == "PROCESSING" }
    }

    /* ---------- payouts made by hand ---------- */
    @Test fun a_payout_is_marked_paid_with_the_reference_of_the_operator_and_its_sms_followed() {
        open("go_payouts"); waitTag("case_p-1"); assertTrue(has("10.000 OMR", substring = true) && has("15,650 XOF", substring = true) && has("Moussa Traoré", substring = true) && has("+223 70 12 34 56", substring = true)); shot("46_admin_payouts")
        tapOn("adm_list", "yes_p-1"); sheet("OMT2612290001"); assertTrue("one of our own references is not the operator's", has("Cela ressemble à une référence interne", substring = true)); assertEquals(0, backend.called("admin_payout_confirm"))
        sheet("ab"); assertTrue(has("Saisissez la référence Orange Money", substring = true)); sheet(" PP261229.0912.B7 "); until { backend.called("admin_payout_confirm") == 1 }; assertEquals("PP261229.0912.B7", sent("admin_payout_confirm", "p_paid_ref"))
        until { !there("yes_p-1") }; assertTrue(there("case_p-1"))
        val t = System.currentTimeMillis(); while (!has("SMS : envoyé") && System.currentTimeMillis() - t < 20_000) { compose.mainClock.advanceTimeBy(1_000); idle(1_000) }; assertTrue(has("SMS : envoyé"))
        tapOn("adm_list", "f_1"); waitTag("case_p-2"); assertTrue(has("no credit", substring = true)); tapOn("adm_list", "yes_p-2"); compose.onNodeWithTag("ask_yes").performClick(); until { backend.called("admin_payout_resend_notice") == 1 }
    }

    /* ---------- when something goes wrong ---------- */
    @Test fun a_list_that_does_not_come_says_it_and_can_be_asked_again() {
        backend.silent = setOf("admin_withdrawal_list"); open("go_bank"); waitText("Le serveur ne répond pas", substring = true); backend.silent = emptySet(); click("Réessayer"); waitTag("case_b-1")
    }
    @Test fun somebody_who_is_not_an_administrator_never_gets_there() {
        backend.admin = false; runBlocking { g.auth.restore() }; startApp(); waitTag("tab_account"); compose.onNodeWithTag("tab_account").performClick(); waitTag("more_list"); assertFalse(there("more_admin"))
    }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class AdminPeopleTest : AdminTestBase() {
    private fun person(id: String = "YOR-ABC123") { open("go_people", "people"); if (id != "YOR-ABC123") { compose.onNodeWithTag("people_q").performTextReplacement("mohamed"); idle(400) }; waitTag("who_$id"); tapOn("people", "who_$id"); waitTag("person"); waitTag("person_id") }

    @Test fun somebody_is_found_by_what_one_knows_of_them() {
        open("go_people", "people"); waitTag("who_YOR-ABC123"); val hidden = com.omwallet.core.data.Names.mask("Sara Khalfan")
        assertTrue("hidden like everywhere", has(hidden) && !has("Sara Khalfan")); assertTrue(has("À confirmer") && has("+968 9290 7955", substring = true) && has("sara@example.com", substring = true)); shot("47_admin_people")
        /* a pause in the writing, then one question, with the whole word */
        compose.onNodeWithTag("people_q").performTextReplacement("moh"); idle(120); compose.onNodeWithTag("people_q").performTextReplacement("mohamed"); idle(120); assertEquals("still writing", 0, backend.called("admin_search_users")); idle(300); waitTag("who_YOR-V5XQAL"); assertEquals(1, backend.called("admin_search_users")); assertEquals("mohamed", sent("admin_search_users", "p_query"))
        compose.onNodeWithTag("people_q").performTextReplacement("zzz"); idle(400); waitText("Aucun utilisateur trouvé.")
    }
    @Test fun the_page_of_a_person_says_what_the_server_knows_and_confirms_their_account_once() {
        person(); assertTrue(has("Jamais") && has("Non") && has("sara@example.com")); shot("48_admin_person"); show("person", "balance_OMR"); assertTrue(has("12.500 OMR", substring = true)); show("person", "op_t-1"); assertTrue(has("Facture") && has("BMCT0021", substring = true)); shot("48b_admin_person_end")
        tapOn("person", "person_confirm"); until { backend.called("admin_user_confirm") == 1 }; until { !there("person_confirm") }; assertEquals("YOR-ABC123", sent("admin_user_confirm", "p_yor_id")); assertTrue(desk.recentConfirmed)
    }
    @Test fun the_access_of_a_person_changes_only_with_a_reason() {
        person(); show("person", "access_apply"); assertFalse("nothing changed yet", enabled("access_apply"))
        tapOn("person", "access_RESTRICTED"); assertTrue(enabled("access_apply")); tapOn("person", "access_apply"); assertTrue(has("Indiquez un motif", substring = true)); assertEquals(0, backend.called("admin_user_set_status"))
        writeIn("person", "access_reason", "fraude signalée"); tapOn("person", "access_apply"); until { backend.called("admin_user_set_status") == 1 }
        assertEquals(listOf("YOR-ABC123", "RESTRICTED", "fraude signalée"), listOf("p_yor_id", "p_status", "p_reason").map { sent("admin_user_set_status", it) })
        until { !enabled("access_apply") }; show("person", "log_0"); assertTrue("what was decided stays written", has("fraude signalée"))
        /* giving the access back needs no reason */
        tapOn("person", "access_ACTIVE"); tapOn("person", "access_apply"); until { desk.recentStatus == "ACTIVE" }
    }
    @Test fun the_access_of_an_administrator_is_never_changed_here() {
        person("YOR-V5XQAL"); waitText("Compte administrateur", substring = true); assertFalse(there("access_apply") || there("access_SUSPENDED")); show("person", "no_op"); assertFalse("already confirmed", there("person_confirm"))
    }
    @Test fun a_place_is_shown_only_when_the_person_shared_it() {
        person(); show("person", "person_map"); assertTrue(has("23.588, 58.3829", substring = true)); compose.onNodeWithTag("person_map").performClick(); pause()
        val i = org.robolectric.Shadows.shadowOf(ApplicationProvider.getApplicationContext<android.app.Application>()).nextStartedActivity ?: org.robolectric.Shadows.shadowOf(compose.activity).nextStartedActivity
        assertEquals("https://www.google.com/maps?q=23.588,58.3829", i.dataString)
        compose.runOnUiThread { compose.activity.onBackPressedDispatcher.onBackPressed() }; pause(); desk.place = null; waitTag("people"); tapOn("people", "who_YOR-ABC123"); waitText("Position pas partagée pour l’instant.")
    }

}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class AdminRulesTest : AdminTestBase() {
    @Test fun the_sentinel_shows_its_quarantine_and_frees_an_address() {
        open("go_sentinel", "sentinel"); waitTag("free_203.0.113.7"); assertEquals(listOf("6", "9", "2", "42"), listOf("sn_refused", "sn_blocked", "sn_quar", "sn_total").map { read(it) }); shot("49_admin_sentinel")
        tapOn("sentinel", "free_203.0.113.7"); until { backend.called("admin_security_unblock_ip") == 1 }; until { read("sn_quar") == "1" }; assertEquals("203.0.113.7", sent("admin_security_unblock_ip", "p_ip")); assertFalse(there("free_203.0.113.7"))
        /* an alert about an account opens that account */
        tapOn("sentinel", "event_1"); waitTag("person"); waitTag("person_id")
    }

    /* ---------- the owner's rules ---------- */
    @Test fun the_owner_changes_the_rules_with_one_code_and_only_what_changed_leaves() {
        asOwner(); open("go_rules", "rules"); show("rules", "rule_open"); assertFalse("nothing to save yet", there("rules_save")); shot("50_admin_rules")
        tapOn("rules", "rule_member"); tapOn("rules", "wait_48"); tapOn("rules", "exit_BTC_bitcoin"); waitTag("exit_fee"); assertEquals("0.0002", typed("exit_fee")); shot("50b_admin_rules_exit")
        compose.onNodeWithTag("exit_fee").performTextReplacement("1000000"); compose.onNodeWithTag("exit_ok").performClick(); pause(); assertTrue(has("Entrez des frais valides."))
        compose.onNodeWithTag("exit_fee").performTextReplacement("0,0003"); compose.onNodeWithTag("exit_max").performTextReplacement("1.5"); compose.onNodeWithTag("exit_ok").performClick(); pause(); assertFalse(there("exit_fee"))
        assertEquals("nothing leaves before the code", 0, desk.ruled); compose.onNodeWithTag("rules_save").performClick(); code(); until { desk.ruled == 1 }; waitText("Vos règles sont en place")
        assertEquals("""{"ext_wallet_required":false,"ext_wallet_wait_hours":48,"exits":[{"asset":"BTC","network":"bitcoin","fee":0.0003,"max":1.5}]}""", com.omwallet.core.network.OmJson.parseToJsonElement(backend.bodyOf("owner_rules_set")!!).jsonObject["p_rules"].toString())
        until { !there("rules_save") }
    }
    @Test fun somebody_who_is_no_longer_the_owner_changes_nothing() {
        asOwner(); open("go_rules", "rules"); tapOn("rules", "rule_free"); desk.owner = false; compose.onNodeWithTag("rules_save").performClick(); code(); waitText("Seul le propriétaire peut changer les règles."); waitTag("admin"); assertEquals(0, desk.ruled)
    }
}
