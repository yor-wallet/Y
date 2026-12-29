package com.omwallet.app

import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.onNodeWithTag
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/* 16.0.0 — the crypto vault: a part of a balance set aside, then taken back, against a server that keeps real balances. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class VaultTest : ScreenTestBase() {
    private fun open() { openFromMenu("more_vault"); waitText("Dans votre coffre") }
    private fun key() = Regex("\"p_idempotency_key\":\"([^\"]+)\"").find(backend.bodyOf("crypto_vault_move")!!)!!.groupValues[1]

    @Test fun a_part_of_a_balance_is_set_aside_then_taken_back() {
        open(); waitText("Votre coffre est vide"); assertTrue(has("Aucun mouvement pour le moment."))
        tapOn("vault", "tile_USDT|tron"); assertTrue(has("Disponible : \u2066137.75 USDT\u2069"))
        writeIn("vault", "vault_amount", "40"); shot("40_vault_form"); tapOn("vault", "vault_go")
        waitText("40 USDT mis au coffre.")
        val b = backend.bodyOf("crypto_vault_move")!!
        assertTrue(b, b.contains("\"p_asset\":\"USDT\"") && b.contains("\"p_network\":\"tron\"") && b.contains("\"p_amount\":40") && b.contains("\"p_direction\":\"in\""))
        /* the wallet and the vault are read again: what is available has really gone down */
        until { has("Disponible : \u206697.75 USDT\u2069") }; waitTag("held_USDT|tron"); shot("41_vault_full")

        tapOn("vault", "take_USDT|tron"); compose.onNodeWithTag("tile_USDT|tron").assertIsSelected(); assertTrue(has("Dans le coffre : \u206640 USDT\u2069"))
        tapOn("vault", "vault_amount_max"); tapOn("vault", "vault_go"); waitText("40 USDT repris du coffre.")
        assertEquals(listOf("in 40 USDT", "out 40 USDT"), backend.vault.moves); waitText("Votre coffre est vide")
    }
    @Test fun what_is_not_there_is_refused_before_the_server() {
        open(); tapOn("vault", "tile_USDT|tron"); tapOn("vault", "vault_go"); waitText("Saisissez un montant valide.")
        writeIn("vault", "vault_amount", "137.76"); tapOn("vault", "vault_go"); waitText("C’est plus que votre solde disponible.")
        assertEquals(0, backend.called("crypto_vault_move"))
        writeIn("vault", "vault_amount", "137.75"); assertTrue("the message leaves as soon as one corrects", !has("C’est plus que votre solde disponible."))
    }
    @Test fun without_an_answer_the_same_operation_is_sent_again_and_counts_once() {
        backend.vault.loseAnswers = 1
        open(); tapOn("vault", "tile_ETH|ethereum"); writeIn("vault", "vault_amount", "0.1"); tapOn("vault", "vault_go")
        waitText("Pas de réponse du serveur. Vérifiez votre solde avant de recommencer."); val first = key()
        tapOn("vault", "vault_go"); waitText("0.1 ETH mis au coffre."); assertEquals("the same operation", first, key())
        assertEquals("counted once", listOf("in 0.1 ETH"), backend.vault.moves)
    }
    @Test fun another_amount_is_another_operation() {
        backend.vault.loseAnswers = 1
        open(); tapOn("vault", "tile_ETH|ethereum"); writeIn("vault", "vault_amount", "0.1"); tapOn("vault", "vault_go")
        waitText("Pas de réponse du serveur. Vérifiez votre solde avant de recommencer."); val first = key()
        writeIn("vault", "vault_amount", "0.2"); tapOn("vault", "vault_go"); waitText("0.2 ETH mis au coffre."); assertNotEquals(first, key())
    }
    @Test fun a_closed_vault_says_so() {
        backend.vault.enabled = false
        open(); waitText("Le coffre n’est pas disponible pour le moment."); assertTrue(!there("vault_go"))
    }
    @Test fun a_hidden_balance_stays_hidden_in_the_vault() {
        backend.vault.held["BTC" to "bitcoin"] = java.math.BigDecimal("0.01000000")
        kotlinx.coroutines.runBlocking { g.prefs.setHidden(true) }
        open(); waitTag("held_BTC|bitcoin"); assertTrue(texts(), !has("0.01", substring = true))
    }
}

/* the same page in Arabic, right to left */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "ar-rOM-ldrtl-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class VaultArTest : ScreenTestBase() {
    @Test fun the_vault_speaks_arabic() {
        backend.vault.held["BTC" to "bitcoin"] = java.math.BigDecimal("0.01000000")
        openFromMenu("more_vault"); waitText("في خزنتك"); waitTag("held_BTC|bitcoin"); tapOn("vault", "tile_USDT|tron"); writeIn("vault", "vault_amount", "12.5")
        shot("40_vault_form")
    }
}
