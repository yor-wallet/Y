package com.omwallet.app

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToNode
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import com.omwallet.core.design.OmTheme

/* The one-time notification prompt after the first sign-in (Android 13+), the lock row and the hidden Google button. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class PhoneFlowTest : ScreenTestBase() {
    private val ctx get() = ApplicationProvider.getApplicationContext<Context>()

    @Test fun the_notification_prompt_comes_once_in_context_and_later_leaves_the_app_usable() {
        ctx.getSharedPreferences("om_app", Context.MODE_PRIVATE).edit().clear().commit()
        compose.setContent { OmTheme(reducedMotion = true) { OmRoot() } }
        waitText("Restez informé")
        assertTrue(has("Activer les notifications") && has("Plus tard"))
        shot("40_notify_prompt")
        click("Plus tard")
        waitText("Solde total")                                      /* the app opens, nothing was forced */
        assertTrue(AppPrefs.notifyAsked(ctx))
    }

    @Test fun without_a_google_client_id_the_sign_in_has_no_google_button() {
        runBlocking { g.auth.signOut() }
        OnboardingPrefs.markSeen(ctx)
        compose.setContent { OmTheme(reducedMotion = true) { OmRoot() } }
        waitText("Bon retour")
        assertFalse(has("Continuer avec Google"))
    }

    /* 16.0.0: the lock lives in More → Security */
    @Test fun the_fingerprint_lock_is_in_security_and_it_follows_what_the_phone_can_do() {
        compose.setContent { OmTheme(reducedMotion = true) { OmRoot() } }
        waitText("Solde total")
        compose.onNodeWithTag("home_account").performClick()
        compose.onNodeWithTag("more_list").performScrollToNode(androidx.compose.ui.test.hasText("Se déconnecter"))       /* the last row clears the floating bar */
        compose.onNodeWithTag("more_list").performScrollToNode(androidx.compose.ui.test.hasTestTag("more_security")); compose.onNodeWithTag("more_security").performClick()
        compose.onNodeWithTag("sec_page").performScrollToNode(androidx.compose.ui.test.hasTestTag("sec_lock")); compose.onAllNodesWithTag("sec_lock").onFirst().performClick()
        idle(600)
        /* the switch turns the lock on only when the phone really has a fingerprint / face / screen lock to ask */
        org.junit.Assert.assertEquals(AppLock.available(ctx), AppPrefs.lockOn(ctx))
    }
}
