package com.omwallet.app

import android.content.Context
import android.content.ContextWrapper
import android.os.Build
import android.os.SystemClock
import androidx.activity.compose.BackHandler
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_WEAK
import androidx.biometric.BiometricManager.Authenticators.DEVICE_CREDENTIAL
import androidx.biometric.BiometricPrompt
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.style.TextOverflow
import com.omwallet.core.design.BrandLockup
import com.omwallet.core.design.FilmPage
import com.omwallet.core.design.OmRadius
import com.omwallet.core.design.pressable
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.omwallet.core.design.LocalCovered
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmPrimaryButton
import com.omwallet.core.ui.R

/* Optional lock with the phone's own fingerprint / face (the system dialog: the app never sees a fingerprint or a face). The check is on this phone;
   the account is still protected by the server. The lock closes again after the time chosen on the security page (30 s at first).
   It only opens the app: a payment always asks the 6-digit code when the server wants it, never a fingerprint. */
object AppLock {
    const val GRACE_MS = 30_000L
    private fun authenticators() = if (Build.VERSION.SDK_INT >= 30) BIOMETRIC_WEAK or DEVICE_CREDENTIAL else BIOMETRIC_WEAK
    fun available(ctx: Context): Boolean = BiometricManager.from(ctx).canAuthenticate(authenticators()) == BiometricManager.BIOMETRIC_SUCCESS

    fun prompt(activity: FragmentActivity, title: String, cancel: String, onOk: () -> Unit) {
        val info = BiometricPrompt.PromptInfo.Builder().setTitle(title).setAllowedAuthenticators(authenticators()).apply { if (Build.VERSION.SDK_INT < 30) setNegativeButtonText(cancel) }.build()
        BiometricPrompt(activity, ContextCompat.getMainExecutor(activity), object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) = onOk()
        }).authenticate(info)
    }

    /* whether a return from the background after [awayMs] must ask again (pure, checked in a test) */
    fun mustRelock(enabled: Boolean, awayMs: Long, after: Long = GRACE_MS): Boolean = enabled && awayMs > after
}

/* 16.0.0 — open or closed for this run of the app: turning the phone keeps it open, but an app stopped by the phone and reopened from the recent apps starts closed
   (its saved state must never say « open »). The time away is counted by the phone's own counter, which changing the date does not move. */
internal object LockState {
    var open by mutableStateOf(false)
    var leftAt = 0L
    fun reset() { open = false; leftAt = 0L }
}

internal fun Context.findActivity(): FragmentActivity? { var c: Context? = this; while (c is ContextWrapper) { if (c is FragmentActivity) return c; c = c.baseContext }; return null }

@Composable
fun LockGate(
    available: (Context) -> Boolean = AppLock::available,
    who: String = "", onOther: (() -> Unit)? = null,
    ask: (onOk: () -> Unit) -> Unit = LocalContext.current.let { c -> val t = stringResource(R.string.lock_prompt); val no = stringResource(R.string.cancel); { ok -> c.findActivity()?.let { a -> AppLock.prompt(a, t, no, ok) } } },
    content: @Composable () -> Unit,
) {
    val ctx = LocalContext.current; val focus = LocalFocusManager.current
    var locked by remember { mutableStateOf(!LockState.open && AppPrefs.lockOn(ctx) && available(ctx)) }
    fun open() { LockState.open = true; LockState.leftAt = 0L; locked = false }
    if (!locked) SideEffect { LockState.open = true }
    val owner = LocalLifecycleOwner.current
    DisposableEffect(owner) {
        val obs = LifecycleEventObserver { _, e ->
            if (e == Lifecycle.Event.ON_STOP && !locked) LockState.leftAt = SystemClock.elapsedRealtime()
            if (e == Lifecycle.Event.ON_START && LockState.leftAt > 0) {
                val away = SystemClock.elapsedRealtime() - LockState.leftAt; LockState.leftAt = 0L
                if (AppLock.mustRelock(AppPrefs.lockOn(ctx) && available(ctx), away, AppPrefs.lockAfter(ctx))) { focus.clearFocus(true); LockState.open = false; locked = true }
            }
        }
        owner.lifecycle.addObserver(obs); onDispose { owner.lifecycle.removeObserver(obs) }
    }
    Box(Modifier.fillMaxSize()) {
        /* the page stays where it was (nothing typed is lost), but it is neither drawn nor readable, and its sheets are closed */
        CompositionLocalProvider(LocalCovered provides locked) {
            Box(Modifier.fillMaxSize().then(if (locked) Modifier.drawWithContent { }.clearAndSetSemantics { } else Modifier)) { content() }
        }
        if (locked) {
            LaunchedEffect(Unit) { ask(::open) }
            BackHandler { ctx.findActivity()?.moveTaskToBack(true) }
            LockPage(who, onOther) { ask(::open) }
        }
    }
}

/* the closed door (the site's): the film, the brand, a card with the person's own initials and name, one button */
@Composable
private fun LockPage(who: String, onOther: (() -> Unit)?, onOpen: () -> Unit) = FilmPage(Modifier.clickable(interactionSource = remember { MutableInteractionSource() }, indication = null) {}) {
    Column(Modifier.fillMaxSize().systemBarsPadding().padding(horizontal = 24.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
        BrandLockup(height = 32.dp, white = true)
        val card = RoundedCornerShape(OmRadius.XL)
        Column(Modifier.padding(top = 26.dp).fillMaxWidth().clip(card).background(OmColors.Card.copy(alpha = .92f)).border(1.dp, OmColors.Edge, card).padding(horizontal = 22.dp, vertical = 28.dp),
            horizontalAlignment = Alignment.CenterHorizontally) {
            if (who.isNotBlank()) {
                val initials = who.trim().split(Regex("\\s+")).let { w -> (w.first().take(1) + if (w.size > 1) w.last().take(1) else "").uppercase() }
                Box(Modifier.size(68.dp).clip(CircleShape).background(OmColors.Fill), contentAlignment = Alignment.Center) { Text(initials, style = MaterialTheme.typography.headlineSmall, color = Color.White) }
                Text(stringResource(R.string.login_title), style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary, modifier = Modifier.padding(top = 14.dp))
                Text(who, style = MaterialTheme.typography.headlineSmall, color = OmColors.Ink, textAlign = TextAlign.Center, maxLines = 2, overflow = TextOverflow.Ellipsis)
            } else Text(stringResource(R.string.lock_prompt), style = MaterialTheme.typography.headlineSmall, color = OmColors.Ink, textAlign = TextAlign.Center)
            OmPrimaryButton(stringResource(R.string.lock_unlock), Modifier.padding(top = 24.dp).testTag("lock_open"), onClick = onOpen)
        }
        if (onOther != null) Text(stringResource(R.string.lock_other), style = MaterialTheme.typography.titleSmall, color = Color.White, textAlign = TextAlign.Center,
            modifier = Modifier.padding(top = 18.dp).pressable(onClick = onOther).padding(horizontal = 16.dp, vertical = 12.dp).testTag("lock_other"))
    }
}
