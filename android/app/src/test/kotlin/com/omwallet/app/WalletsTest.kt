package com.omwallet.app

import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.assertTextContains
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/* 16.0.0 — the wallets outside Amvora: saved with the code, proved with a signature, chosen in one touch for a withdrawal. The server decides everything. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class WalletsTest : ScreenTestBase() {
    private val tron = "TZ2nw5y4azp1wkY89kPTBqUPtRhCguWhjY"
    private val eth = "0x52908400098527886E0F7030069857D2E4169EE7"
    private fun open() { openFromMenu("more_wallets"); waitText("Mes portefeuilles") }

    @Test fun the_list_says_what_is_ready_what_waits_and_what_is_proved() {
        backend.vault.save("tron", tron, "Ledger", -1, "w-a", proven = true); backend.vault.save("ethereum", eth, "Trezor", 5, "w-b")
        open(); waitTag("wallet_w-a"); assertTrue(has("Prêt · TRON")); assertTrue(has("Prêt le", substring = true)); assertTrue(has("Signature vérifiée"))
        assertTrue("the address is shortened, read from left to right", has("\u2066TZ2nw5y4…guWhjY\u2069"))
        assertTrue("one can send only to the one that is ready", there("send_w-a") && !there("send_w-b")); assertTrue("already proved: nothing more to prove", !there("prove_w-a") && there("prove_w-b"))
        shot("42_wallets")
        show("wallets", "wallet_rules")
        listOf("Une crypto ne sort que vers le portefeuille d’un membre Amvora.", "Un nouveau portefeuille attend 24 heures avant de recevoir.", "Chaque sortie demande votre code, puis une validation.", "Un envoi parti vers l’extérieur est définitif.").forEach { assertTrue(it, has(it)) }
    }
    @Test fun the_rules_shown_are_the_ones_in_force() {
        backend.vault.free = true
        open(); waitTag("wallet_rules"); waitText("Aucun portefeuille enregistré")
        assertTrue(has("Chaque sortie demande votre code, puis une validation.")); assertTrue(!has("Une crypto ne sort que vers le portefeuille d’un membre Amvora."))
    }
    @Test fun a_wallet_is_saved_with_the_code() {
        open(); tapOn("wallets", "wallet_add"); waitText("Ajouter un portefeuille")
        tapOn("wallet_new", "wallet_save"); waitText("Choisissez un réseau."); assertTrue(has("Donnez un nom (2 lettres au moins)."))
        tapOn("wallet_new", "tile_tron"); compose.onNodeWithTag("tile_tron").assertIsSelected()
        writeIn("wallet_new", "wallet_address", eth); tapOn("wallet_new", "wallet_save"); waitText("Cette adresse n’est pas valide pour TRON.")
        writeIn("wallet_new", "wallet_address", tron); tapOn("wallet_new", "cold_Ledger"); compose.onNodeWithTag("wallet_name").assertTextContains("Ledger"); shot("43_wallet_new")
        assertEquals(0, backend.called("ext_wallet_add")); tapOn("wallet_new", "wallet_save"); code()
        waitTag("wallet_w-1"); val b = backend.bodyOf("ext_wallet_add")!!
        assertTrue(b, b.contains("\"p_network\":\"tron\"") && b.contains("\"p_address\":\"$tron\"") && b.contains("\"p_label\":\"Ledger\"") && b.contains("\"p_pin_grant\":\"7d0e0c1e"))
        assertTrue("it waits as the rule says", has("Prêt le", substring = true)); assertTrue(!there("send_w-1"))
    }
    @Test fun a_refused_wallet_says_why_and_keeps_what_was_typed() {
        backend.vault.save("tron", tron, "Ledger", -1)
        open(); tapOn("wallets", "wallet_add"); tapOn("wallet_new", "tile_tron"); writeIn("wallet_new", "wallet_address", tron); writeIn("wallet_new", "wallet_name", "Mon Ledger")
        tapOn("wallet_new", "wallet_save"); code(); waitText("Ce portefeuille est déjà enregistré."); compose.onNodeWithTag("wallet_name").assertTextContains("Mon Ledger")
    }
    @Test fun removing_asks_first() {
        backend.vault.save("tron", tron, "Ledger", -1, "w-a")
        open(); tapOn("wallets", "remove_w-a"); waitText("Supprimer « Ledger » ?"); assertEquals(0, backend.called("ext_wallet_remove"))
        compose.onNodeWithTag("remove_yes").performClick(); waitText("Aucun portefeuille enregistré"); assertTrue(backend.vault.wallets.isEmpty())
    }
    @Test fun a_signature_proves_the_wallet_and_the_server_judges() {
        backend.vault.save("ethereum", eth, "Trezor", -1, "w-b")
        open(); tapOn("wallets", "prove_w-b"); waitText("Amvora OM7731 owns $eth", substring = true); shot("44_wallet_proof")
        tapOn("wallet_proof", "proof_go"); waitText("Collez la signature donnée par votre wallet.")
        writeIn("wallet_proof", "proof_sig", "0xdead"); tapOn("wallet_proof", "proof_go"); waitText("Cette signature ne correspond pas à ce portefeuille.")
        val first = texts(); writeIn("wallet_proof", "proof_sig", "late"); tapOn("wallet_proof", "proof_go"); waitText("Ce texte a expiré. Signez le nouveau.")
        until { backend.vault.texts == 2 && has("%032x".format(2), substring = true) }; assertTrue(first.contains("%032x".format(1)))
        writeIn("wallet_proof", "proof_sig", "good"); tapOn("wallet_proof", "proof_go"); waitTag("wallet_w-b"); waitText("Signature vérifiée")
    }
    @Test fun sending_opens_the_withdrawal_already_filled() {
        backend.vault.save("tron", tron, "Ledger", -1, "w-a")
        open(); tapOn("wallets", "send_w-a"); waitTag("wd_address"); until { typed("wd_address") == tron }; pause()
        compose.onNodeWithTag("tile_USDT").assertIsSelected(); compose.onNodeWithTag("tile_tron").assertIsSelected(); waitText("Votre portefeuille")
    }
}

/* the withdrawal page: whose wallet is this address? */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class WithdrawWalletsTest : ScreenTestBase() {
    private val tron = "TZ2nw5y4azp1wkY89kPTBqUPtRhCguWhjY"
    private val other = "TJRabPrwbZy45sbavfcjinPJC18kjpRTv8"
    private fun open() { openFromMenu("more_withdraw"); click("Crypto"); waitTag("tile_USDT"); tapOn("withdraw", "tile_USDT"); tapOn("withdraw", "tile_tron") }

    @Test fun the_ready_wallets_of_the_network_are_one_touch_away() {
        backend.vault.save("tron", tron, "Ledger", -1, "w-a"); backend.vault.save("tron", other, "Trezor", 9, "w-b"); backend.vault.save("ethereum", "0x52908400098527886E0F7030069857D2E4169EE7", "BitBox", -1, "w-c")
        open(); waitTag("pick_w-a"); assertTrue("neither the one that waits nor another network's", !there("pick_w-b") && !there("pick_w-c"))
        tapOn("withdraw", "pick_w-a"); assertEquals(tron, typed("wd_address")); waitText("Votre portefeuille"); shot("45_withdraw_pick")
    }
    @Test fun an_unknown_address_can_be_saved_in_one_touch() {
        open(); writeIn("withdraw", "wd_address", other); waitText("Ce portefeuille n’appartient à aucun membre Amvora."); shot("46_withdraw_unknown")
        tapOn("withdraw", "wd_register"); waitTag("wallet_address"); assertEquals(other, typed("wallet_address")); compose.onNodeWithTag("tile_tron").assertIsSelected()
        /* saved: the withdrawal page comes back with the address still there, and says when it will be ready */
        writeIn("wallet_new", "wallet_name", "Ledger"); tapOn("wallet_new", "wallet_save"); waitText("Saisissez votre code"); code(); waitTag("wd_address"); pause(); waitText("Ce portefeuille sera prêt le", substring = true); assertEquals(other, typed("wd_address"))
    }
    @Test fun a_wallet_of_nobody_stops_before_the_review_and_the_code() {
        open(); writeIn("withdraw", "wd_address", other); writeIn("withdraw", "wd_amount", "5"); tapOn("withdraw", "wd_next"); waitText("Ce portefeuille n’appartient à aucun membre Amvora."); idle(400)
        assertTrue(!has("Vérifiez votre retrait")); assertEquals(0, backend.called("crypto_withdraw_request"))
        backend.vault.members += "tron" to other
        writeIn("withdraw", "wd_address", tron); writeIn("withdraw", "wd_address", other); tapOn("withdraw", "wd_next"); waitText("Vérifiez votre retrait")
    }
    /* a slow server, and the person changes something while the first address is still being looked at: the button answers for what is written now */
    @Test fun what_is_changed_during_the_check_is_what_gets_reviewed() {
        backend.vault.members += "tron" to other; backend.vault.members += "tron" to tron; backend.slow = mapOf("ext_wallet_check" to 1_500)
        open(); writeIn("withdraw", "wd_amount", "5"); writeIn("withdraw", "wd_address", other); tapOn("withdraw", "wd_next")
        writeIn("withdraw", "wd_address", tron); tapOn("withdraw", "wd_next"); waitText("Vérifiez votre retrait"); assertTrue("the address of the field, not the one before", has(tron, substring = true) && !has(other, substring = true))
    }
    @Test fun an_amount_changed_during_the_check_opens_no_review_of_the_old_one() {
        backend.vault.members += "tron" to other; backend.slow = mapOf("ext_wallet_check" to 1_500)
        open(); writeIn("withdraw", "wd_amount", "5"); writeIn("withdraw", "wd_address", other); tapOn("withdraw", "wd_next"); writeIn("withdraw", "wd_amount", "7")
        Thread.sleep(1_900); idle(400); assertTrue("nothing opens by itself", !has("Vérifiez votre retrait"))
        tapOn("withdraw", "wd_next"); waitText("Vérifiez votre retrait"); assertTrue("7 and the fee, not 5 and the fee", has("8 USDT", substring = true) && !has("6 USDT", substring = true))
    }
    @Test fun a_member_or_a_waiting_wallet_is_said_as_it_is() {
        backend.vault.members += "tron" to other; backend.vault.save("tron", tron, "Ledger", 7)
        open(); writeIn("withdraw", "wd_address", other); waitText("Membre Amvora vérifié")
        writeIn("withdraw", "wd_address", tron); waitText("Ce portefeuille sera prêt le", substring = true); assertTrue(!has("Membre Amvora vérifié"))
    }
    @Test fun when_no_rule_applies_nothing_is_said() {
        backend.vault.free = true
        open(); writeIn("withdraw", "wd_address", other); waitCall("ext_wallet_check"); idle(400); assertTrue(!has("Ce portefeuille n’appartient à aucun membre Amvora.") && !has("Membre Amvora vérifié"))
    }
}
