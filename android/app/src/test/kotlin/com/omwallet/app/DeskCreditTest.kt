package com.omwallet.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/* 16.0.0 — credit sent to a mobile number by the administrator, on one page as on the site. A number without a saved name gets nothing; a lost answer is asked again with the same key. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class AdminCreditTest : DeskTestBase() {
    private val fn = "admin_topup_send"
    private fun page() = open("go_credit", "credit")
    private fun number() = typed("cr_number").filterNot { it.isWhitespace() }
    private fun ready(amount: String = "chip_5") { page(); writeIn("credit", "cr_number", "92907955"); waitTag("be_found"); tapOn("credit", amount) }

    @Test fun a_credit_leaves_once_with_its_number() {
        page(); assertFalse("nobody was credited yet", has("Contacts récents")); slide("credit", "cr_go"); waitText("Saisissez un numéro mobile omanais valide (8 chiffres commençant par 7 ou 9)."); assertTrue(has("Le montant n’est pas valide.")); assertEquals(0, backend.called(fn)); shot("80_credit_errors")
        writeIn("credit", "cr_number", "+968 9290 7955"); waitTag("be_found"); assertTrue(has("MOH###SAID", substring = true)); assertFalse("the message is gone", has("Saisissez un numéro mobile omanais valide", substring = true)); tapOn("credit", "chip_5"); assertEquals("5", typed("cr_amount")); assertTrue(ink("cr_amount") > 1500); shot("81_credit_ready")
        slide("credit", "cr_go"); waitText("Crédit envoyé"); assertEquals(1, backend.called(fn)); assertEquals(listOf("OOREDOO", "96892907955", "5"), listOf("p_operator", "p_phone", "p_amount").map { sent(fn, it) })
        assertTrue(texts(), listOf("5.000", "Ooredoo", "+968 9290 7955", "MOH###SAID", "TID778899").all { has(it, substring = true) }); assertFalse("no way back to a second sending", there("cr_go"))
        until { idle(3_000); has("Remis", substring = true) }; assertTrue(has("Vous") && has("Numéro crédité")); shot("82_credit_sent")
        /* the next one starts empty, at the same operator */
        tapOn("credit", "cr_again"); waitTag("cr_number"); assertEquals("", number()); assertEquals("", typed("cr_amount")); assertEquals(1, backend.called(fn))
    }
    @Test fun a_number_without_a_saved_name_gets_nothing() {
        page(); writeIn("credit", "cr_number", "92907950"); waitText("Compte introuvable"); tapOn("credit", "chip_10"); slide("credit", "cr_go"); waitText("Compte introuvable. Ajoutez d’abord le bénéficiaire."); assertEquals(0, backend.called(fn)); shot("83_credit_unknown")
        tapOn("credit", "be_add"); writeIn("credit", "be_name", "Salim Al Harthy"); tapOn("credit", "be_save"); waitTag("be_found"); assertFalse(has("Compte introuvable. Ajoutez d’abord le bénéficiaire.")); slide("credit", "cr_go"); waitText("Crédit envoyé"); assertEquals("96892907950", sent(fn, "p_phone"))
    }
    @Test fun a_recent_number_is_one_tap() {
        backend.credits += listOf(credit("c-1", "OMANTEL", "Omantel", "96892907955"), credit("c-2", "VODAFONE", "Vodafone", "96891234567"), credit("c-3", "OOREDOO", "Ooredoo", "96892907955"))
        page(); waitText("Contacts récents"); assertTrue(there("rc_96892907955") && there("rc_96891234567")); assertTrue("the end of a number that has no name", has("4567"))
        tapOn("credit", "rc_96892907955"); waitTag("be_found"); assertEquals("92907955", number()); shot("84_credit_recent"); tapOn("credit", "chip_1"); slide("credit", "cr_go"); waitText("Crédit envoyé"); assertEquals("the operator of last time", "OMANTEL", sent(fn, "p_operator"))
    }
    @Test fun a_refused_credit_says_why_and_keeps_what_was_typed() {
        desk.creditNo = "tid_in_use"; ready(); writeIn("credit", "cr_tid", "OM-2231.7"); slide("credit", "cr_go"); waitText("Non envoyé"); assertTrue(has("Ce TID est déjà utilisé par un autre transfert.")); assertFalse(has("Crédit envoyé")); shot("85_credit_refused")
        desk.creditNo = null; tapOn("credit", "cr_again"); waitTag("cr_number"); assertEquals("92907955", number()); assertEquals("OM-2231.7", typed("cr_tid")); writeIn("credit", "cr_tid", "OM-2231.8"); slide("credit", "cr_go"); waitText("Crédit envoyé")
        assertTrue("the number of the operator", has("OM-2231.8", substring = true)); assertEquals("a refusal is over: the next order has its own key", 2, keys(fn).toSet().size)
    }
    @Test fun a_number_of_the_operator_that_cannot_be_one() {
        ready(); writeIn("credit", "cr_tid", "ab"); slide("credit", "cr_go"); waitText("Le TID n’est pas valide (4 à 32 lettres, chiffres, . _ -)."); assertEquals(0, backend.called(fn))
    }
    @Test fun a_lost_answer_is_asked_again_with_the_same_key() {
        backend.silent = setOf(fn); ready(); slide("credit", "cr_go"); waitText("Aucune réponse du serveur. Vérifiez l’Activité avant de réessayer : le même transfert n’est jamais compté deux fois."); assertFalse(has("Crédit envoyé")); assertTrue("one stays on the page", there("cr_go")); shot("86_credit_lost")
        backend.silent = emptySet(); slide("credit", "cr_go"); waitText("Crédit envoyé"); assertEquals(2, backend.called(fn)); assertEquals("one credit, asked twice", 1, keys(fn).toSet().size); assertEquals(1, desk.topups.size)
    }
    private fun credit(id: String, code: String, name: String, phone: String) = """{"id":"$id","reference":"$id","kind":"CREDIT_TOPUP","direction":"SELF","asset":"OMR","amount":"1","fee":"0","total":"1","status":"CONFIRMED","meta":{"confirm":"DIRECT","topup":{"operator":"$code","operatorName":"$name","phone":"$phone","tid":"1$id"}},"created_at":"2026-12-28T10:42:07+00:00"}"""
}
