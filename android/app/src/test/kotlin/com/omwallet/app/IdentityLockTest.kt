package com.omwallet.app

import android.content.Context
import androidx.compose.ui.test.onAllNodesWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.lifecycle.Lifecycle
import androidx.test.core.app.ApplicationProvider
import com.omwallet.core.data.AuthState
import com.omwallet.core.data.Standing
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/* 16.0.0 — A NEW ACCOUNT PROVES ITS IDENTITY FIRST, as on the site since 20.1.1.98: one page, the documents, then the wait. No bar, no menu, no way around it; the answer of the server
   opens the account by itself. What this phone knows of the person is kept: without the network the page stays closed. */
abstract class LockTestBase : CameraTestBase() {
    @Before fun usedPhone() = OnboardingPrefs.markSeen(ApplicationProvider.getApplicationContext<Context>())
    /* the page of the identity and nothing else of the application */
    protected fun closed() = there("identity") && listOf("tab_home", "tab_markets", "tab_swap", "tab_assets", "tab_account", "home_page").none { there(it) }
    protected fun later(ms: Long = 20_500) { compose.mainClock.advanceTimeBy(ms); idle(400) }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class IdentityLockTest : LockTestBase() {
    private val form = "Scannez votre pièce et filmez votre visage"
    private val todo = "Terminez cette étape pour ouvrir votre compte. Les autres pages s’ouvrent une fois votre identité vérifiée."
    private val wait = "Votre compte s’ouvrira tout seul une fois votre identité vérifiée. D’ici là, cette page reste en attente."

    @Test fun only_the_identity_page_opens() {
        backend.kyc.required = true; startApp(); waitText(form); waitText(todo); assertTrue(closed())
        assertTrue("nothing leads back", compose.onAllNodesWithContentDescription("Retour").fetchSemanticsNodes().isEmpty())
        compose.activityRule.scenario.onActivity { assertFalse("the back gesture leaves the application", it.onBackPressedDispatcher.hasEnabledCallbacks()) }
        shot("95_identity_lock"); show("identity", "id_leave")
    }
    @Test fun once_the_documents_are_sent_the_page_waits_still_closed() {
        backend.kyc.required = true; startApp(); waitText(form); shoot("front"); shoot("back"); film(); tapOn("identity", "id_send"); waitText("Documents reçus"); waitText(wait)
        assertTrue(closed()); assertFalse(has(todo)); assertEquals(1, backend.kyc.sent.size); shot("96_identity_wait"); later(); assertTrue(closed()); show("identity", "id_leave")
    }
    @Test fun refused_the_form_comes_back_with_the_reason_and_verified_the_account_opens_by_itself() {
        backend.kyc.required = true; backend.kyc.last = "PENDING"; startApp(); waitText("Documents reçus")
        backend.kyc.last = "REJECTED"; backend.kyc.reason = "Photo floue"; later(); waitText("Photo floue", substring = true); waitText(todo); assertTrue(closed() && there("photo_front"))
        backend.kyc.status = "VERIFIED"; later(); waitTag("home_page"); waitText("Identité vérifiée"); assertTrue(there("tab_home")); assertFalse(there("identity"))
    }
    @Test fun the_answer_is_known_at_once_on_the_way_back_to_the_application() {
        backend.kyc.required = true; backend.kyc.last = "PENDING"; startApp(); waitText("Documents reçus"); assertTrue(closed())
        backend.kyc.status = "VERIFIED"; compose.activityRule.scenario.moveToState(Lifecycle.State.CREATED); compose.activityRule.scenario.moveToState(Lifecycle.State.RESUMED); waitTag("home_page")
    }
    @Test fun without_the_network_it_stays_closed() {
        backend.kyc.required = true; runBlocking { g.standing.look(true) }; g.standing.clear()           /* the application was closed since */
        backend.silent = setOf("kyc_status", "my_account_status"); startApp(); waitTag("identity"); waitText(todo); later(5_000); assertTrue(closed()); assertFalse(has(form))
        backend.silent = emptySet(); later(); waitText(form); assertTrue(closed())
    }
    @Test fun nothing_shows_before_the_first_answer() {
        backend.kyc.required = true; backend.slow = mapOf("kyc_status" to 900); startApp(); var seen = false
        until { seen = seen || there("home_page"); there("identity") }; assertFalse("the home page showed for a moment", seen)
    }
    @Test fun an_account_this_phone_does_not_know_opens_without_the_network_and_closes_if_it_must() {
        backend.silent = setOf("kyc_status"); startApp(); idle(300); assertFalse(there("home_page")); later(2_600); waitTag("home_page")
        backend.kyc.required = true; backend.silent = emptySet(); compose.onNodeWithTag("tab_markets").performClick(); waitText(form); assertTrue(closed())
    }
    @Test fun the_way_out_is_to_sign_out_and_nothing_is_left_for_the_next_person() {
        backend.kyc.required = true; startApp(); waitText(form); shoot("front"); assertEquals(1, left().size)
        tapOn("identity", "id_leave"); until { g.auth.state.value is AuthState.SignedOut }; waitText("Se connecter"); assertEquals(Standing(), g.standing.state.value); until { left().isEmpty() }
        runBlocking { g.auth.signIn("amina@example.com", "secret-1") }; waitText(form); assertFalse("the photo of the one before", there("photo_front_ok"))
    }
    @Test fun an_account_closed_meanwhile_is_signed_out_and_told_why() {
        backend.kyc.required = true; startApp(); waitText(form); backend.standing = "SUSPENDED"; later(); until { g.auth.state.value is AuthState.SignedOut }; waitText("Ce compte est bloqué. Contactez le support.")
    }
    @Test fun an_older_account_sees_none_of_it() { startApp(); waitTag("home_page"); later(); assertTrue(there("tab_home")); assertFalse(there("identity")); assertEquals("asked once", 1, backend.called("kyc_status")) }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "ar-rOM-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class IdentityLockArabicTest : LockTestBase() {
    @Test fun in_arabic() {
        backend.kyc.required = true; startApp(); waitText("أكمل هذه الخطوة لفتح حسابك. تُفتح بقية الصفحات بعد توثيق هويتك."); assertTrue(closed()); shot("95_identity_lock")
        backend.kyc.last = "PENDING"; later(); waitText("يُفتح حسابك تلقائياً بعد توثيق هويتك. وحتى ذلك الحين تبقى هذه الصفحة قيد الانتظار."); shot("96_identity_wait")
    }
}
