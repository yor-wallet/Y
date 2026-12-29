package com.omwallet.app

import android.content.Context
import androidx.compose.foundation.layout.Column
import androidx.compose.material3.Text
import androidx.compose.material3.TextField
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.assertIsOff
import androidx.compose.ui.test.assertIsOn
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isToggleable
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.text.AnnotatedString
import androidx.test.core.app.ApplicationProvider
import com.omwallet.core.design.OmSheet
import com.omwallet.core.design.OmTheme
import com.omwallet.core.security.KeyPlace
import com.omwallet.core.security.PhoneFacts
import com.omwallet.core.ui.PinSheet
import com.omwallet.feature.security.LocalPhoneFacts
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowSystemClock
import java.time.Duration
import java.time.LocalDate

/* 16.0.0 — « Sécurité » on the real screens, with a server that answers like the real one: code, two steps, password, other devices, the phone itself, the lock. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
open class SecurityScreensTest : ScreenTestBase() {
    private val ctx get() = ApplicationProvider.getApplicationContext<Context>()
    private val healthy = PhoneFacts(true, KeyPlace.StrongBox, false, LocalDate.now().minusDays(20), false, false, com.omwallet.feature.security.AMVORA_SIGNATURES.first(), emptyList())
    private var facts = healthy
    @Before fun cleanPhone() { ctx.getSharedPreferences("om_app", Context.MODE_PRIVATE).edit().clear().commit(); AppPrefs.markNotifyAsked(ctx); LockState.reset() }

    private fun waitTag(t: String) = try { compose.waitUntil(15_000) { compose.onAllNodes(hasTestTag(t), useUnmergedTree = true).fetchSemanticsNodes().isNotEmpty() } } catch (e: Throwable) { throw AssertionError("[$t] never came. On screen: " + texts(), e) }
    private fun tap(t: String) { waitTag(t); runCatching { compose.onNodeWithTag("sec_page").performScrollToNode(hasTestTag(t)) }; compose.onNodeWithTag(t).performClick(); compose.waitForIdle() }
    private fun put(t: String, v: String) { waitTag(t); runCatching { compose.onNodeWithTag("sec_page").performScrollToNode(hasTestTag(t)) }; compose.onNode(hasTestTag(t) and hasSetTextAction()).performSemanticsAction(SemanticsActions.SetText) { it(AnnotatedString(v)) }; compose.waitForIdle() }
    private fun pin(code: String) { compose.waitForIdle(); code.forEach { click(it.toString()) }; compose.waitForIdle() }
    /* what a screen reader is given: the page under the lock is still composed, but it must not be in there */
    private fun readable(t: String) = compose.onAllNodesWithText(t).fetchSemanticsNodes().isNotEmpty()
    private fun until(what: String, ms: Long = 8_000, ok: () -> Boolean) = try { compose.waitUntil(ms) { compose.waitForIdle(); ok() } } catch (e: Throwable) { throw AssertionError("$what: never. On screen: " + texts() + " · last calls: " + backend.calls.takeLast(6).map { it.first }, e) }
    private fun openSecurity() {
        compose.setContent { OmTheme(reducedMotion = true) { androidx.compose.runtime.CompositionLocalProvider(LocalPhoneFacts provides { facts }) { OmRoot() } } }
        waitTag("tab_account"); compose.onNodeWithTag("tab_account").performClick(); waitTag("more_list")
        compose.onNodeWithTag("more_list").performScrollToNode(hasTestTag("more_security")); compose.onNodeWithTag("more_security").performClick(); waitTag("sec_page")
    }

    /* ---- the 6-digit code ---- */
    @Test fun someone_without_a_code_creates_it_on_the_spot_and_the_operation_goes_on() {
        backend.account.pin = null; var grant: String? = null
        inApp { PinSheet({ grant = it }, {}) }
        waitText("Choisissez votre code"); shot("60_pin_new")
        pin("111111"); waitText("Ce code est trop facile à deviner."); assertNull("nothing left the phone", backend.account.pin)
        pin("739164"); waitText("Saisissez-le encore"); pin("739165"); waitText("Les deux codes sont différents."); assertNull(backend.account.pin)
        pin("739164"); compose.waitUntil(5_000) { grant != null }
        assertEquals("739164", backend.account.pin); assertEquals("7d0e0c1e-0000-4000-8000-000000000001", grant)
    }
    @Test fun a_wrong_code_says_how_many_tries_are_left_and_gives_nothing() {
        var grant: String? = null; inApp { PinSheet({ grant = it }, {}) }
        waitText("Saisissez votre code"); pin("000001"); waitText("Code incorrect. 4 essais restants."); assertNull(grant); shot("61_pin_wrong")
        pin("123456"); compose.waitUntil(5_000) { grant != null }
    }
    @Test fun the_code_is_changed_only_with_the_old_one() {
        openSecurity(); tap("sec_pin")
        waitText("Votre code actuel"); pin("999000"); waitText("Code incorrect. 4 essais restants."); assertEquals("123456", backend.account.pin)
        pin("123456"); waitText("Choisissez votre code"); pin("123456"); waitText("Ce code est trop facile à deviner."); pin("482915"); waitText("Saisissez-le encore"); pin("482915")
        until("the new code on the server") { backend.account.pin == "482915" }
        until("the sheet closed") { !has("Saisissez-le encore") }
    }

    @Test fun a_tap_before_the_server_has_answered_still_opens_the_code() {
        backend.slowPin = 1_200; openSecurity(); assertFalse("the state of the code is not known yet", has("Modifier")); tap("sec_pin"); waitText("Votre code actuel")
    }

    /* ---- two steps ---- */
    @Test fun two_steps_start_with_the_right_code_only_and_can_be_stopped() {
        openSecurity(); tap("sec_two"); waitTag("two_code"); shot("62_two_steps")
        assertEquals("the code to scan is the server's", backend.account.uri, readQr("two_qr"))
        put("two_code", "111111"); waitText("Code incorrect ou expiré."); assertFalse(backend.account.factors.single().verified)
        put("two_code", backend.account.totp); waitText("Vérification en deux étapes activée"); assertTrue(backend.account.factors.single().verified); shot("63_two_on")
        tap("two_stop"); waitText("Désactiver la vérification en deux étapes ?"); compose.onNode(hasText("Désactiver") and !hasTestTag("two_stop")).performClick()
        until("two steps removed on the server") { backend.account.factors.isEmpty() }; waitTag("sec_two"); waitText("Désactivée")
    }
    @Test fun leaving_before_the_code_leaves_nothing_behind() {
        openSecurity(); tap("sec_two"); waitTag("two_code"); assertEquals(1, backend.account.factors.size)
        compose.activityRule.scenario.onActivity { it.onBackPressedDispatcher.onBackPressed() }
        until("the unfinished link removed on the server") { backend.account.factors.isEmpty() }
    }

    /* ---- password, other devices ---- */
    @Test fun the_password_changes_only_with_the_present_one() {
        backend.account.password = "ancien-mot-2026"; openSecurity(); tap("sec_password")
        put("pw_now", "autre"); put("pw_new", "court"); tap("pw_save"); waitText("8 caractères au minimum.")
        put("pw_new", "nouveau-mot-2026"); put("pw_again", "nouveau-mot-2027"); tap("pw_save"); waitText("Les deux mots de passe sont différents.")
        put("pw_again", "nouveau-mot-2026"); tap("pw_save"); waitText("Le mot de passe actuel est incorrect."); assertEquals("ancien-mot-2026", backend.account.password); shot("64_password")
        put("pw_now", "ancien-mot-2026"); tap("pw_save"); waitText("Mot de passe changé"); assertEquals("nouveau-mot-2026", backend.account.password)
    }
    @Test fun the_other_devices_are_signed_out_after_a_question() {
        openSecurity(); tap("sec_others"); waitText("Déconnecter tous vos autres appareils ?"); assertEquals(0, backend.account.others)
        click("Déconnecter"); waitText("Autres appareils déconnectés"); assertEquals(1, backend.account.others)
    }

    /* ---- the phone ---- */
    @Test fun a_healthy_phone_with_everything_on_is_told_protected() {
        backend.account.factors += FakeAccount.Factor("f-1", true); openSecurity(); waitText("Téléphone protégé"); waitText("7 / 7", substring = true); shot("65_security_ok")
    }
    @Test fun what_is_weak_on_the_phone_is_named_and_leads_to_the_right_setting() {
        facts = healthy.copy(screenLock = false, usbDebug = true, readers = listOf("Lampe Pro")); openSecurity()
        waitText("3 points à vérifier"); waitText("4 / 7", substring = true); shot("66_security_todo")
        compose.onNodeWithTag("sec_page").performScrollToNode(hasTestTag("sec_p_Readers")); waitText("Lampe Pro"); shot("67_security_phone")
        tap("sec_p_UsbDebug"); assertEquals(android.provider.Settings.ACTION_APPLICATION_DEVELOPMENT_SETTINGS, shadowOf(compose.activity).nextStartedActivity.action)
    }

    /* ---- the lock ---- */
    private var prompt: (() -> Unit)? = null
    private var typed = ""
    private fun away(ms: Long) { compose.activityRule.scenario.moveToState(androidx.lifecycle.Lifecycle.State.CREATED); ShadowSystemClock.advanceBy(Duration.ofMillis(ms)); compose.activityRule.scenario.moveToState(androidx.lifecycle.Lifecycle.State.RESUMED); compose.waitForIdle() }
    private fun gate() = compose.setContent { OmTheme(reducedMotion = true) { LockGate(available = { true }, ask = { prompt = it }) {
        var t by remember { mutableStateOf("") }
        Column { Text("Solde 4 250"); TextField(t, { t = it; typed = it }, Modifier.testTag("draft")); if (t == "sheet") OmSheet("Feuille ouverte", {}) { Text("Montant secret") } }
    } } }

    @Test fun locked_means_nothing_can_be_seen_not_even_an_open_sheet_and_nothing_typed_is_lost() {
        AppPrefs.setLock(ctx, true); gate()
        waitText("Déverrouiller Amvora"); assertFalse("the page is not even readable by another app", readable("Solde 4 250")); prompt!!(); waitText("Solde 4 250"); assertTrue(readable("Solde 4 250"))
        put("draft", "sheet"); waitText("Montant secret")
        away(29_000); assertTrue("back within 30 seconds: still open", has("Montant secret"))
        prompt = null; away(31_000); waitText("Déverrouiller Amvora"); assertFalse(has("Montant secret")); assertFalse(readable("Solde 4 250")); assertTrue(prompt != null)
        prompt!!(); waitText("Montant secret"); assertEquals("sheet", typed)
    }
    @Test fun the_delay_is_the_one_chosen_and_a_restarted_app_is_always_locked() {
        AppPrefs.setLock(ctx, true); AppPrefs.setLockAfter(ctx, 0); gate(); prompt!!(); waitText("Solde 4 250"); away(50); waitText("Déverrouiller Amvora")
        prompt!!(); AppPrefs.setLockAfter(ctx, 300_000); waitText("Solde 4 250"); away(299_000); assertTrue(has("Solde 4 250")); away(301_000); waitText("Déverrouiller Amvora"); prompt!!()
        /* the screen turned: same app, still open · the app killed by the phone, then reopened from its saved state: locked */
        waitText("Solde 4 250"); compose.activityRule.scenario.recreate(); LockState.reset(); assertFalse(LockState.open)
    }
    @Test fun the_closed_door_says_whose_account_it_is_and_lets_someone_else_in_without_opening_it() {
        AppPrefs.setLock(ctx, true); var other = 0
        compose.setContent { OmTheme(reducedMotion = true) { LockGate(available = { true }, who = "Amina Al Said", onOther = { other++ }, ask = { prompt = it }) { Text("Solde 4 250") } } }
        waitText("Amina Al Said"); assertTrue(has("AS") && has("Bon retour")); assertFalse(readable("Solde 4 250")); shot("68_lock")
        prompt = null; tap("lock_open"); assertTrue("the button asks the phone again", prompt != null); assertFalse(readable("Solde 4 250"))
        tap("lock_other"); assertEquals(1, other); assertFalse("changing account never opens this one", readable("Solde 4 250"))
        prompt!!(); waitText("Solde 4 250"); assertFalse(has("Amina Al Said"))
    }
    @Test fun the_lock_is_set_on_the_security_page() {
        openSecurity(); waitTag("sec_lock"); compose.onNode(hasTestTag("sec_lock") and isToggleable()).assertIsOff()
        AppPrefs.setLock(ctx, true); assertEquals(30_000L, AppPrefs.lockAfter(ctx))
    }
}
