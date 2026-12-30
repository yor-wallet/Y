package com.omwallet.app

import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import com.omwallet.core.data.AuthState
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit

/* 16.0.0 — how the account stands, as the server says it and as the site shows it: an account that must still prove its identity, one that is restricted or closed, transfers in pause.
   The server refuses by itself in each case; the application says it before, and never lets a request leave for nothing. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class StandingTest : ScreenTestBase() {
    private val first = "Vérifiez d’abord votre identité"
    /* this phone has been used before: the opening presentation was seen */
    @org.junit.Before fun usedPhone() { OnboardingPrefs.markSeen(androidx.test.core.app.ApplicationProvider.getApplicationContext()) }
    private fun home() { startApp(); waitTag("home_page"); pause() }
    private fun pale(tag: String) = compose.onNodeWithTag(tag).fetchSemanticsNode().config.getOrNull(SemanticsProperties.StateDescription) == first
    private fun back() { compose.activityRule.scenario.onActivity { it.onBackPressedDispatcher.onBackPressed() }; pause() }
    private fun tab(name: String) { compose.onNodeWithTag("tab_$name").performClick(); pause() }
    private fun ledTo(tag: String) { compose.onNodeWithTag(tag).performClick(); waitText("Scannez votre pièce et filmez votre visage"); assertTrue("the reason is said", has(first)); back() }

    @Test fun a_new_account_proves_its_identity_before_any_money_moves() {
        backend.kyc.required = true
        home(); waitTag("id_band"); assertTrue(has("Votre identité doit être vérifiée avant d’envoyer, de retirer ou de convertir. La réponse prend au moins 24 heures."))
        listOf("home_withdraw", "home_send", "home_swap").forEach { assertTrue(it, pale(it)) }; assertFalse("money can come in", pale("home_deposit")); shot("68_identity_band")
        ledTo("home_send"); ledTo("home_withdraw"); ledTo("home_swap")
        compose.onNodeWithTag("home_deposit").performClick(); waitTag("deposit"); back()
        tapOn("home_page", "id_band_go"); waitText("Scannez votre pièce et filmez votre visage"); back()
        tab("swap"); assertTrue(pale("swap_go")); tapOn("swap", "swap_go"); waitText("Scannez votre pièce et filmez votre visage"); back()
        tab("account"); assertTrue(pale("more_send") && pale("more_withdraw") && !pale("more_deposit")); ledTo("more_send")
        tapOn("more_list", "more_spot"); waitTag("spot"); tapOn("spot", "spot_go"); waitText("Scannez votre pièce et filmez votre visage")
        assertEquals("nothing was asked for", 0, backend.called("transfer_crypto") + backend.snapshot().count { it.first.startsWith("/functions/v1/crypto-swap") })
    }
    /* a page added later must not open the way again: in the navigation, sending and withdrawing are only reached through the gate */
    @Test fun every_way_to_move_money_goes_through_the_gate() {
        val nav = java.io.File("src/main/kotlin/com/omwallet/app/Navigation.kt").readText(); val open = Regex("nav\\.navigate\\(\"(send|withdraw)").findAll(nav).map { it.value }.toList(); assertEquals(emptyList<String>(), open)
        assertTrue("and there are several", Regex("money\\(\"(send|withdraw)").findAll(nav).count() >= 8)
    }
    @Test fun once_the_documents_are_sent_the_band_says_when_the_answer_comes() {
        backend.kyc.required = true; backend.kyc.last = "PENDING"
        home(); waitTag("id_band"); assertTrue(has("Documents reçus")); assertFalse("nothing left to do", there("id_band_go")); assertTrue(pale("home_send"))
    }
    @Test fun verified_everything_opens() {
        backend.kyc.required = true; home(); waitTag("id_band"); assertTrue(pale("home_send"))
        backend.kyc.status = "VERIFIED"; tapOn("home_page", "id_band_go"); waitText("Identité vérifiée"); back(); until { !there("id_band") }
        assertFalse(pale("home_send")); compose.onNodeWithTag("home_send").performClick(); waitTag("send_to")
    }
    @Test fun an_older_account_sees_none_of_it() { home(); idle(500); assertFalse(there("id_band")); assertFalse(pale("home_send") || pale("home_withdraw") || pale("home_swap")) }

    @Test fun a_restricted_account_sees_it_on_every_page_and_nothing_is_covered() {
        backend.standing = "RESTRICTED"
        home(); waitTag("acc_band"); assertTrue(has("Votre compte est restreint : vous pouvez le consulter, mais aucune opération n’est possible. Contactez le support.")); shot("69_restricted")
        fun under(tag: String) = assertTrue(tag, compose.onNodeWithTag(tag).fetchSemanticsNode().boundsInRoot.top >= compose.onNodeWithTag("acc_band").fetchSemanticsNode().boundsInRoot.bottom)
        under("home_account"); tab("markets"); waitTag("acc_band"); tab("account"); under("more_list"); tapOn("more_list", "more_vault"); waitTag("vault"); under("vault")
        backend.standing = "ACTIVE"; compose.activityRule.scenario.moveToState(androidx.lifecycle.Lifecycle.State.CREATED); compose.activityRule.scenario.moveToState(androidx.lifecycle.Lifecycle.State.RESUMED); until { !there("acc_band") }
    }
    @Test fun a_closed_account_is_signed_out_and_told_why() {
        backend.standing = "SUSPENDED"; startApp(); until { g.auth.state.value is AuthState.SignedOut }; waitText("Ce compte est bloqué. Contactez le support."); assertFalse(there("home_page"))
    }
    @Test fun a_closed_account_cannot_sign_in() {
        backend.standing = "SUSPENDED"; startApp(); until { g.auth.state.value is AuthState.SignedOut }; backend.banned = true
        kotlinx.coroutines.runBlocking { val e = runCatching { g.auth.signIn("amina@example.com", "secret-1") }.exceptionOrNull() as com.omwallet.core.network.ApiException; assertEquals("user_banned", e.code); assertEquals(com.omwallet.core.ui.R.string.acc_blocked, com.omwallet.core.ui.errorRes(e.code)) }
    }
    @Test fun an_account_closed_meanwhile_is_told_why_when_the_application_opens() {
        backend.banned = true; kotlinx.coroutines.runBlocking { g.auth.restore() }; startApp(); waitText("Ce compte est bloqué. Contactez le support.")
        /* another person signs in on this phone: the reason is not theirs */
        backend.banned = false; kotlinx.coroutines.runBlocking { g.auth.signIn("amina@example.com", "secret-1"); g.auth.signOut() }; assertEquals(null, g.auth.closedFor)
    }
    @Test fun a_question_without_an_answer_is_asked_again() {
        backend.standing = "RESTRICTED"; backend.silent = setOf("my_account_status"); home(); idle(500); assertFalse(there("acc_band"))
        backend.silent = emptySet(); tab("markets"); waitTag("acc_band")
    }
    @Test fun the_next_person_on_the_phone_starts_from_nothing() {
        backend.kyc.required = true; home(); waitTag("id_band"); kotlinx.coroutines.runBlocking { g.auth.signOut() }; assertEquals(com.omwallet.core.data.Standing(), g.standing.state.value)
    }
}

/* the transfers in pause, and what the server refuses when a send reaches it anyway */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class PauseTest : ScreenTestBase() {
    private fun home() { startApp(); waitTag("home_page"); pause() }
    private fun recipient() { compose.onNodeWithTag("home_send").performClick(); waitTag("send"); click("USDT"); writeIn("send", "send_to", "YOR-ABC123"); idle(600); waitText("Sar###lfan", substring = true) }
    @Test fun a_pause_is_said_as_soon_as_the_recipient_is_there_and_nothing_leaves() {
        val end = Instant.now().plus(3, ChronoUnit.HOURS); backend.pausedUntil = end; val h = DateTimeFormatter.ofPattern("HH:mm").withZone(ZoneId.of("Asia/Muscat")).format(end)
        home(); recipient(); waitTag("pause"); assertTrue(has("Service technique")); assertTrue(h, has("Le service reprendra à $h (heure d’Oman).", substring = true)); assertTrue("in Arabic too", has("خدمة فنية") && has("ستعود الخدمة الساعة $h", substring = true)); shot("70_pause")
        compose.onNodeWithTag("pause_ok").performClick(); until { !there("pause") }
        writeIn("send", "send_amount", "5"); tapOn("send", "send_go"); waitTag("pause"); assertFalse(has("Saisissez votre code")); assertEquals(0, backend.called("transfer_crypto"))
        /* it ends by itself, at the hour given by the server */
        compose.onNodeWithTag("pause_ok").performClick(); until { !there("pause") }; backend.pausedUntil = null; tapOn("send", "send_go"); waitTag("send_confirm")
    }
    /* a slow server, and the amount is changed while it is being asked: no review opens by itself with a figure half typed */
    @Test fun what_is_changed_while_the_server_is_asked_opens_no_review() {
        home(); recipient(); writeIn("send", "send_amount", "5"); backend.slow = mapOf("transfers_paused_until" to 1_500); tapOn("send", "send_go"); writeIn("send", "send_amount", "50")
        Thread.sleep(1_900); idle(400); assertFalse("nothing opens by itself", there("send_confirm"))
        backend.slow = emptyMap(); tapOn("send", "send_go"); waitTag("send_confirm"); assertTrue(has("50 USDT", substring = true))
    }
    @Test fun what_the_server_refuses_is_said_in_words() {
        fun said(code: Int, why: String, text: String) { backend.refuseSend = code to why; compose.onNodeWithTag("send_confirm").performClick(); code(); waitText(text, substring = true) }
        home(); recipient(); writeIn("send", "send_amount", "5"); tapOn("send", "send_go"); waitTag("send_confirm")
        said(403, "account_restricted", "Votre compte est restreint")
        said(400, "transfers_paused", "Les transferts sont en pause")
        said(403, "kyc_required", "identité")
        assertEquals(3, backend.called("transfer_crypto"))
        /* each refused try was a send of its own: the server never takes the third for a repeat of the first */
        val keys = backend.snapshot().filter { it.first.endsWith("transfer_crypto") }.map { Regex("\"p_idempotency_key\":\"([^\"]+)\"").find(it.second)!!.groupValues[1] }; assertEquals(keys.toString(), 3, keys.toSet().size)
    }
}
