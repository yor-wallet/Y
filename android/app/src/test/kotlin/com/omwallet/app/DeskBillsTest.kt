package com.omwallet.app

import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/* 16.0.0 — the bills paid by the administrator: the amount comes from the operator and is good for five minutes; it is typed only when nobody could be asked. Nothing is « paid » before the server said so. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class AdminBillsTest : DeskTestBase() {
    private val fn = "admin_bill_pay_quote"
    private fun page() = open("go_bills", "bills")
    private fun ask(operator: String = "OMANTEL", number: String = "92907955") { tapOn("bills", "tile_$operator"); writeIn("bills", "bl_number", number); tapOn("bills", "bl_look") }
    /* the digits of the field, which shows them in groups */
    private fun number() = typed("bl_number").filterNot { it.isWhitespace() }
    private fun looked(k: String) = desk.lookups.last()[k]?.jsonPrimitive?.contentOrNull

    @Test fun a_bill_is_looked_up_then_paid_once() {
        page(); tapOn("bills", "bl_look"); waitText("Choisissez un opérateur."); assertTrue(has("Saisissez un numéro omanais (8 chiffres) ou une référence de compte.")); assertEquals("nobody was asked", 0, desk.lookups.size); shot("70_bills_errors")
        ask(); assertFalse("the messages are gone", has("Choisissez un opérateur.")); waitTag("bl_ticket")
        assertEquals(listOf("OMANTEL", "96892907955", "PHONE"), listOf("operator", "target", "kind").map(::looked))
        assertTrue(texts(), has("+968 9290 7955", substring = true) && has("14.350", substring = true) && has("MOHAMED S.") && has("5 janvier 2027") && has("Gratuit")); assertTrue("the time left: " + read("bl_left"), Regex("4:[0-5]\\d|5:00").matches(read("bl_left")))
        show("bills", "bl_pay"); shot("71_bill_found"); assertEquals(0, backend.called(fn))
        slide("bills", "bl_pay"); waitText("Facture payée"); assertEquals(1, backend.called(fn)); assertEquals("q-1", sent(fn, "p_quote")); assertTrue(has("BMCT0031", substring = true) && has("14.350", substring = true)); assertFalse("no way back to a second payment", there("bl_pay"))
        /* the messages, as the network answers for each of them */
        until { idle(3_000); has("Remis", substring = true) }; assertTrue(has("Vous") && has("Titulaire de la ligne") && has("+968****411", substring = true) && has("تمت عملية تحويل", substring = true)); shot("72_bill_paid")
        tapOn("bills", "bl_again"); waitTag("bl_number"); assertEquals("", typed("bl_number")); show("bills", "bill_bill-1"); assertTrue(has("Payée") && has("14.350 OMR", substring = true)); shot("73_bills_list")
    }
    @Test fun another_number_or_another_operator_forgets_the_amount() {
        page(); ask(); waitTag("bl_ticket"); writeIn("bills", "bl_number", "92907956"); assertFalse(there("bl_ticket")); assertFalse(there("bl_pay"))
        tapOn("bills", "bl_look"); waitTag("bl_ticket"); tapOn("bills", "tile_OOREDOO"); assertFalse(there("bl_ticket")); assertEquals("the number stays", "92907956", number())
        /* and while the operator is being asked: the answer is about the number that was asked */
        backend.slow = mapOf("bill-lookup" to 900L); tapOn("bills", "bl_look"); writeIn("bills", "bl_number", "92907957"); Thread.sleep(1400); pause(); assertFalse("an answer about another number", there("bl_ticket")); assertEquals(0, backend.called(fn))
    }
    @Test fun what_the_operator_could_not_answer() {
        page(); ask(number = "92900000"); waitText("Numéro ou compte introuvable"); assertFalse(there("bl_pay"))
        writeIn("bills", "bl_number", "92901111"); tapOn("bills", "bl_look"); waitText("Aucune facture à payer"); writeIn("bills", "bl_number", "92902222"); tapOn("bills", "bl_look"); waitText("Trop de consultations")
        writeIn("bills", "bl_number", "92903333"); tapOn("bills", "bl_look"); waitText("Montant indisponible"); shot("74_bill_unavailable"); val n = desk.lookups.size; tapOn("bills", "bl_retry"); until { desk.lookups.size == n + 1 }
        waitText("Montant indisponible"); tapOn("bills", "bl_hand"); waitTag("bl_amount"); assertEquals("the number is not typed again", "92903333", number())
    }
    @Test fun an_amount_out_of_date_is_never_paid() {
        desk.dueSeconds = 2; page(); ask(); waitTag("bl_ticket"); until { compose.mainClock.advanceTimeBy(300); has("Expiré") }; assertFalse("nothing to slide any more", there("bl_pay")); assertTrue(has("Ce montant n’est plus valable. Consultez à nouveau la facture.")); shot("75_bill_expired")
        desk.dueSeconds = 300; tapOn("bills", "bl_renew"); until { there("bl_pay") }; assertFalse(has("Expiré"))
        /* the phone still has time, the server has not */
        desk.quoteGone = true; slide("bills", "bl_pay"); waitText("Expiré"); assertFalse(there("bl_pay")); assertFalse(has("Facture payée"))
    }
    @Test fun by_hand_when_there_is_nobody_to_ask() {
        desk.billsOff = true; page(); ask(number = "+968 9290 7955"); waitTag("bl_amount"); assertTrue(has("La consultation n’est pas encore disponible : saisissez le montant.")); assertEquals("92907955", number()); assertFalse("asking again would change nothing", there("bl_auto"))
        slide("bills", "bl_add"); waitText("Saisissez un montant."); assertEquals(0, backend.called("admin_bill_create"))
        writeIn("bills", "bl_amount", "3,5"); assertTrue(texts(), has("Glisser pour payer", substring = true) && has("3.500 OMR", substring = true)); shot("76_bill_by_hand"); slide("bills", "bl_add"); waitText("Facture payée")
        assertEquals(listOf("OMANTEL", "96892907955", "3.5"), listOf("p_operator", "p_phone", "p_amount").map { sent("admin_bill_create", it) })
    }
    @Test fun a_lost_answer_is_asked_again_with_the_same_key() {
        page(); ask(); waitTag("bl_ticket"); backend.silent = setOf(fn); slide("bills", "bl_pay"); waitText("Pas de réponse du serveur. Vérifiez la liste avant de recommencer."); assertFalse(has("Facture payée"))
        backend.silent = emptySet(); slide("bills", "bl_pay"); waitText("Facture payée"); assertEquals(2, backend.called(fn)); assertEquals("one payment, asked twice", 1, keys(fn).toSet().size); assertEquals(1, desk.bills.size)
    }
    @Test fun an_account_of_awasr_has_no_country_code() {
        page(); tapOn("bills", "tile_AWASR"); assertTrue(has("Numéro de mobile ou référence de compte")); assertFalse(has("+968")); writeIn("bills", "bl_number", "4000 0003 0384"); tapOn("bills", "bl_look"); waitTag("bl_ticket")
        assertEquals(listOf("AWASR", "400000030384", "ACCOUNT"), listOf("operator", "target", "kind").map(::looked)); slide("bills", "bl_pay"); waitText("Facture payée"); assertTrue(has("400000030384", substring = true)); assertFalse(has("+400", substring = true)); shot("77_bill_awasr")
        /* a mobile number is a mobile number there too; and an account cannot become a mobile number */
        tapOn("bills", "bl_again"); ask("AWASR", "92907955"); waitTag("bl_ticket"); assertEquals("PHONE", looked("kind")); writeIn("bills", "bl_number", "400000030384"); tapOn("bills", "tile_OMANTEL"); assertEquals("", typed("bl_number"))
    }
    @Test fun a_payment_without_any_message_says_so() {
        desk.smsNone = true; page(); ask(); waitTag("bl_ticket"); slide("bills", "bl_pay"); waitText("Facture payée"); waitText("En attente du serveur SMS…")
        until(20_000) { idle(3_000); compose.mainClock.advanceTimeBy(3_000); has("Aucun SMS enregistré pour ce paiement.") }; val n = backend.called("admin_sms_status"); assertTrue("read for a minute: $n", n in 15..21)
        idle(9_000); compose.mainClock.advanceTimeBy(9_000); pause(); assertEquals("then left alone", n, backend.called("admin_sms_status"))
    }
}
