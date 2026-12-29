package com.omwallet.feature.security

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.text.input.KeyboardType
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.omwallet.core.design.ChipTone
import com.omwallet.core.design.ErrorState
import com.omwallet.core.design.FieldError
import com.omwallet.core.design.GlassCard
import com.omwallet.core.design.LogoMark
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmDialog
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmPrimaryButton
import com.omwallet.core.design.OmSecondaryButton
import com.omwallet.core.design.SkeletonRows
import com.omwallet.core.design.SuccessMark
import com.omwallet.core.design.pressable
import com.omwallet.core.design.rememberOmHaptics
import com.omwallet.core.network.ApiException
import com.omwallet.core.ui.OmPage
import com.omwallet.core.ui.OmTextField
import com.omwallet.core.ui.QrCode
import com.omwallet.core.ui.R
import com.omwallet.core.ui.copySecret
import com.omwallet.core.ui.errorText
import com.omwallet.core.ui.loadError
import com.omwallet.core.ui.omGraph
import com.omwallet.core.ui.omViewModel
import com.omwallet.core.ui.qrMatrix
import com.omwallet.core.ui.sixDigits
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private val Side = Modifier.padding(horizontal = 16.dp)

/* a finished state: the check in its disc, then the words */
@Composable
private fun Done(text: String) = Column(Modifier.fillMaxWidth().padding(top = 36.dp, bottom = 10.dp, start = 24.dp, end = 24.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(18.dp)) {
    SuccessMark(size = 84.dp)
    Text(text, style = MaterialTheme.typography.headlineSmall, color = OmColors.Ink, textAlign = TextAlign.Center)
}

/* ---------- two-step verification ---------- */
@Composable
fun TwoStepsScreen(onBack: () -> Unit) {
    val m = omViewModel("two-steps") { TwoStepsModel(it) }
    val s by m.state.collectAsStateWithLifecycle()
    val ctx = LocalContext.current; val haptics = rememberOmHaptics()
    var none by remember { mutableStateOf(false) }; var stop by remember { mutableStateOf(false) }
    LaunchedEffect(s.wrong, s.done, s.off) { if (s.wrong) haptics.warn(); if (s.done || s.off) haptics.confirm(); if (s.off) onBack() }
    OmPage(stringResource(R.string.sec_two), onBack, step = s.on, tag = "sec_page") {
        val set = s.setup
        when {
            s.loading || s.off -> item { SkeletonRows(4, Modifier.padding(20.dp)) }
            s.on -> {
                item { Done(stringResource(R.string.two_done)) }
                item { Column(Side) { FieldError(s.error?.let { errorText(it) }); OmSecondaryButton(stringResource(R.string.two_off), Modifier.testTag("two_stop"), enabled = !s.busy) { stop = true } } }
            }
            set == null -> item { ErrorState(loadError(s.error ?: "uncertain"), stringResource(R.string.retry), Modifier.padding(16.dp)) { m.load() } }
            else -> {
                item { Column(Side, verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    OmPrimaryButton(stringResource(R.string.two_app), Modifier.testTag("two_open")) { none = !openAuthenticator(ctx, set.uri) }
                    FieldError(if (none) stringResource(R.string.two_none) else null)
                } }
                item { GlassCard(Side, spacing = 14.dp) {
                    Text(stringResource(R.string.two_other), style = MaterialTheme.typography.titleSmall, color = OmColors.InkSecondary)
                    Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) { QrCode(remember(set.uri) { qrMatrix(set.uri) }, Modifier.size(196.dp).clip(RoundedCornerShape(16.dp)).testTag("two_qr")) }
                    SecretKey(set.secret)
                } }
                item { Column(Side, verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OmTextField(s.code, { m.code(sixDigits(it)) }, stringResource(R.string.two_code), "two_code", bad = s.wrong, keyboard = KeyboardType.Number, code = true, onDone = { m.finish() })
                    FieldError(if (s.wrong) stringResource(R.string.two_bad) else s.error?.let { errorText(it) })
                    OmPrimaryButton(stringResource(R.string.two_go), Modifier.testTag("two_go"), enabled = s.code.length == 6, loading = s.busy) { m.finish() }
                } }
            }
        }
    }
    if (stop) OmDialog(stringResource(R.string.two_off_q), "", stringResource(R.string.two_off), { stop = false; m.turnOff() }, stringResource(R.string.cancel), { stop = false }, ChipTone.Pending)
}

/* the key to type by hand, in groups of four; copied as a secret (never shown by the keyboard, gone from the clipboard after a minute) */
@Composable
private fun SecretKey(secret: String) {
    val ctx = LocalContext.current; val haptics = rememberOmHaptics(); val copy = stringResource(R.string.two_key_copied); val name = stringResource(R.string.two_key)
    var done by remember { mutableStateOf(false) }
    LaunchedEffect(done) { if (done) { delay(1800); done = false } }
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).pressable(role = Role.Button) { copySecret(ctx, secret); haptics.confirm(); done = true }.semantics { contentDescription = "$name $secret" }.padding(horizontal = 4.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        Text(if (done) copy else secret.chunked(4).joinToString(" "), Modifier.weight(1f), style = MaterialTheme.typography.titleSmall.copy(textDirection = if (done) TextDirection.Content else TextDirection.Ltr), color = if (done) OmColors.Success else OmColors.Ink, textAlign = TextAlign.Center)
        OmIcon(if (done) OmIcons.Check else OmIcons.Copy, null, tint = if (done) OmColors.Success else OmColors.InkSecondary, size = 20.dp)
    }
}
private fun openAuthenticator(ctx: Context, uri: String): Boolean = try { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(uri))); true } catch (_: ActivityNotFoundException) { false }

/* ---------- the second step at sign-in ---------- */
@Composable
fun TwoStepsGate(onLeave: () -> Unit) {
    val g = omGraph(); val scope = rememberCoroutineScope(); val haptics = rememberOmHaptics()
    var code by remember { mutableStateOf("") }; var busy by remember { mutableStateOf(false) }; var error by remember { mutableStateOf<String?>(null) }
    fun send() { if (code.length != 6 || busy) return; busy = true; error = null; scope.launch {
        try { if (g.auth.confirmCode(code)) haptics.confirm() else { haptics.warn(); code = ""; error = "two" } } catch (e: ApiException) { haptics.warn(); error = e.code } finally { busy = false }
    } }
    Column(Modifier.fillMaxSize().statusBarsPadding().imePadding().verticalScroll(rememberScrollState()).padding(horizontal = 22.dp, vertical = 40.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        LogoMark(size = 76.dp); Spacer(Modifier.height(30.dp))
        Text(stringResource(R.string.sec_two), style = MaterialTheme.typography.headlineMedium, color = OmColors.Ink, textAlign = TextAlign.Center); Spacer(Modifier.height(8.dp))
        Text(stringResource(R.string.two_gate), style = MaterialTheme.typography.bodyLarge, color = OmColors.InkSecondary, textAlign = TextAlign.Center); Spacer(Modifier.height(26.dp))
        OmTextField(code, { code = sixDigits(it); error = null; if (code.length == 6) send() }, stringResource(R.string.two_code), "gate_code", bad = error != null, keyboard = KeyboardType.Number, code = true, onDone = { send() })
        FieldError(error?.let { if (it == "two") stringResource(R.string.two_bad) else errorText(it) }); Spacer(Modifier.height(16.dp))
        OmPrimaryButton(stringResource(R.string.two_enter), Modifier.testTag("gate_go"), enabled = code.length == 6, loading = busy) { send() }; Spacer(Modifier.height(10.dp))
        OmSecondaryButton(stringResource(R.string.acc_logout), Modifier.testTag("gate_out"), enabled = !busy, onClick = onLeave)
    }
}

/* ---------- password ---------- */
@Composable
fun PasswordScreen(onBack: () -> Unit) {
    val m = omViewModel("password") { PasswordModel(it) }
    val s by m.state.collectAsStateWithLifecycle(); val haptics = rememberOmHaptics()
    LaunchedEffect(s.done, s.error) { if (s.done) haptics.confirm() else if (s.error != null) haptics.warn() }
    OmPage(stringResource(R.string.sec_pw), onBack, step = s.done, tag = "sec_page") {
        if (s.done) { item { Done(stringResource(R.string.pw_done)) }; item { Column(Side) { OmPrimaryButton(stringResource(R.string.back), onClick = onBack) } } }
        else item { Column(Side.padding(top = 6.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            OmTextField(s.now, { v -> m.edit { it.copy(now = v) } }, stringResource(R.string.pw_now), "pw_now", secret = true, bad = s.error == "now"); if (s.error == "now") FieldError(stringResource(R.string.pw_e_now))
            OmTextField(s.new, { v -> m.edit { it.copy(new = v) } }, stringResource(R.string.pw_new), "pw_new", secret = true, bad = s.error in listOf("short", "same", "weak"))
            when (s.error) { "short" -> FieldError(stringResource(R.string.pw_e_short)); "same" -> FieldError(stringResource(R.string.pw_e_same)); "weak" -> FieldError(stringResource(R.string.pw_e_weak)) }
            OmTextField(s.again, { v -> m.edit { it.copy(again = v) } }, stringResource(R.string.pw_again), "pw_again", secret = true, bad = s.error == "diff", onDone = { m.save() }); if (s.error == "diff") FieldError(stringResource(R.string.pw_e_diff))
            if (s.error != null && s.error !in listOf("now", "short", "same", "weak", "diff")) FieldError(errorText(s.error!!))
            OmPrimaryButton(stringResource(R.string.pw_save), Modifier.testTag("pw_save"), loading = s.busy) { m.save() }
        } }
    }
}
