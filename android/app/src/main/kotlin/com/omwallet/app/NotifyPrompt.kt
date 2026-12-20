package com.omwallet.app

import android.Manifest
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmPrimaryButton
import com.omwallet.core.design.OmSecondaryButton
import com.omwallet.core.design.rememberOmHaptics
import com.omwallet.core.ui.R

/* Shown once after the first sign-in, in context (never at launch): turns on the notification of transaction results. Before Android 13 no permission is needed,
   so the check just starts. The person can say « Not now »; it is not asked again. */
@Composable
fun NotifyGate(content: @Composable () -> Unit) {
    val ctx = LocalContext.current
    val needsAsk = Build.VERSION.SDK_INT >= 33 && !Notifier.canPost(ctx) && !AppPrefs.notifyAsked(ctx)
    var show by remember { mutableStateOf(needsAsk) }
    val haptics = rememberOmHaptics()
    LaunchedEffect(Unit) { if (!needsAsk) { Notifier.ensureChannel(ctx); if (Notifier.canPost(ctx)) TxWatchWorker.schedule(ctx) } }
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { ok ->
        AppPrefs.markNotifyAsked(ctx); show = false
        if (ok) { Notifier.ensureChannel(ctx); TxWatchWorker.schedule(ctx); haptics.confirm() }
    }
    if (!show) { content(); return }
    Column(Modifier.fillMaxSize().background(OmColors.Nav).statusBarsPadding().navigationBarsPadding().padding(28.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
        OmIcon(OmIcons.Bell, null, tint = OmColors.Blue600, size = 52.dp)
        Text(stringResource(R.string.notif_prompt_title), style = MaterialTheme.typography.headlineMedium, color = OmColors.Ink, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 20.dp))
        Text(stringResource(R.string.notif_prompt_body), style = MaterialTheme.typography.bodyLarge, color = OmColors.InkSecondary, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 10.dp, bottom = 28.dp))
        OmPrimaryButton(stringResource(R.string.notif_enable), Modifier.fillMaxWidth()) { launcher.launch(Manifest.permission.POST_NOTIFICATIONS) }
        OmSecondaryButton(stringResource(R.string.notif_later), Modifier.fillMaxWidth().padding(top = 10.dp)) { AppPrefs.markNotifyAsked(ctx); show = false }
    }
}
