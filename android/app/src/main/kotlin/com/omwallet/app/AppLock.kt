package com.omwallet.app

import android.content.Context
import android.content.ContextWrapper
import android.os.Build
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
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmPrimaryButton
import com.omwallet.core.ui.R

/* Optional lock with the phone's own fingerprint / face (the system dialog: the app never sees a fingerprint or a face). The check is on this phone;
   the account is still protected by the server. The lock closes again after 30 s in the background. */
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
    fun mustRelock(enabled: Boolean, awayMs: Long): Boolean = enabled && awayMs > GRACE_MS
}

internal fun Context.findActivity(): FragmentActivity? { var c: Context? = this; while (c is ContextWrapper) { if (c is FragmentActivity) return c; c = c.baseContext }; return null }

@Composable
fun LockGate(content: @Composable () -> Unit) {
    val ctx = LocalContext.current
    var locked by rememberSaveable { mutableStateOf(AppPrefs.lockOn(ctx) && AppLock.available(ctx)) }
    var stoppedAt by remember { mutableLongStateOf(0L) }
    val owner = LocalLifecycleOwner.current
    DisposableEffect(owner) {
        val obs = LifecycleEventObserver { _, e ->
            if (e == Lifecycle.Event.ON_STOP) stoppedAt = System.currentTimeMillis()
            if (e == Lifecycle.Event.ON_START && stoppedAt > 0 && AppLock.mustRelock(AppPrefs.lockOn(ctx) && AppLock.available(ctx), System.currentTimeMillis() - stoppedAt)) locked = true
        }
        owner.lifecycle.addObserver(obs); onDispose { owner.lifecycle.removeObserver(obs) }
    }
    Box(Modifier.fillMaxSize()) {
        content()
        if (locked) {
            val title = stringResource(R.string.lock_prompt); val cancel = stringResource(R.string.cancel)
            fun ask() { ctx.findActivity()?.let { a -> AppLock.prompt(a, title, cancel) { locked = false } } }
            LaunchedEffect(Unit) { ask() }
            BackHandler { }
            Box(Modifier.fillMaxSize().background(OmColors.Nav).clickable(interactionSource = remember { MutableInteractionSource() }, indication = null) {}, contentAlignment = Alignment.Center) {
                Column(Modifier.fillMaxWidth().padding(32.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(18.dp)) {
                    OmIcon(OmIcons.Lock, null, tint = OmColors.Blue600, size = 44.dp)
                    Text(title, style = MaterialTheme.typography.headlineSmall, color = OmColors.Ink, textAlign = TextAlign.Center)
                    OmPrimaryButton(stringResource(R.string.lock_unlock)) { ask() }
                }
            }
        }
    }
}
