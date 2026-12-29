package com.omwallet.feature.admin

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.dp
import com.omwallet.core.data.TopupResult
import com.omwallet.core.data.TopupRules
import com.omwallet.core.design.FieldError
import com.omwallet.core.design.GlassCard
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmPrimaryButton
import com.omwallet.core.design.OmSecondaryButton
import com.omwallet.core.design.pressable
import com.omwallet.core.design.rememberOmHaptics
import com.omwallet.core.network.ApiException
import com.omwallet.core.ui.R
import com.omwallet.core.ui.omGraph
import kotlinx.coroutines.launch
import java.util.Locale

/* Oman credit transfer — in the administrator's screen only (the screen itself exists only for a server-confirmed administrator, and the server refuses anyone else).
   Form → review → the server's answer. Nothing is shown as sent unless the server says so; the idempotency key is kept when the answer is lost, so a second press can never send twice. */
@Composable
fun TopupPage(onBack: () -> Unit) = com.omwallet.core.ui.OmPage(stringResource(R.string.ad_credit), onBack, tag = "credit") { item { TopupPanel() } }
@Composable
private fun TopupPanel() {
    val g = omGraph()
    val scope = rememberCoroutineScope()
    val haptics = rememberOmHaptics()
    var op by rememberSaveable { mutableStateOf("OOREDOO") }
    var phone by rememberSaveable { mutableStateOf("") }
    var amount by rememberSaveable { mutableStateOf("") }
    var tid by rememberSaveable { mutableStateOf("") }
    var step by rememberSaveable { mutableIntStateOf(0) }
    var tried by rememberSaveable { mutableStateOf(false) }
    var busy by rememberSaveable { mutableStateOf(false) }
    var idem by rememberSaveable { mutableStateOf("") }
    var error by rememberSaveable { mutableStateOf<String?>(null) }
    var doneRef by rememberSaveable { mutableStateOf<String?>(null) }
    var doneTid by rememberSaveable { mutableStateOf<String?>(null) }

    val p = TopupRules.phone(phone); val a = TopupRules.amount(amount); val tidOk = TopupRules.tid(tid)
    val colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = OmColors.Blue600, unfocusedBorderColor = OmColors.Edge, focusedContainerColor = OmColors.Track, unfocusedContainerColor = OmColors.Card, cursorColor = OmColors.Blue600)
    val opName = TopupRules.operators.firstOrNull { it.first == op }?.second ?: op
    val amountText = a?.let { String.format(Locale.US, "%.3f OMR", it) } ?: ""

    fun send() {
        if (busy || p == null || a == null) return
        if (idem.isBlank()) idem = g.money.newIdempotencyKey()
        busy = true; error = null
        scope.launch {
            try {
                when (val r = g.admin.topupSend(op, p, a, tid.trim().ifBlank { null }, idem)) {
                    is TopupResult.Sent -> { doneRef = r.reference; doneTid = r.tid; idem = ""; step = 2; haptics.confirm(); g.auth.userId?.let { g.wallet.refresh(it) } }
                    is TopupResult.Refused -> { error = "refused:" + r.code; idem = ""; haptics.warn() }
                }
            } catch (e: ApiException) {
                if (e.uncertain) error = "uncertain" else { error = "refused:" + e.code; idem = "" }      /* uncertain: the key is kept */
                haptics.warn()
            } finally { busy = false }
        }
    }

    Column(Modifier.padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        GlassCard(Modifier.fillMaxWidth()) {
            Text(stringResource(R.string.topup_title), style = MaterialTheme.typography.titleMedium, color = OmColors.Ink)
            when (step) {
                0 -> {
                    Row(Modifier.padding(top = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        TopupRules.operators.forEach { (code, name) ->
                            val on = code == op
                            Text(name, style = MaterialTheme.typography.titleSmall, color = if (on) OmColors.OnAccent else OmColors.Ink,
                                modifier = Modifier.clip(RoundedCornerShape(14.dp)).then(if (on) Modifier.background(com.omwallet.core.design.OmBrush.Primary) else Modifier.background(OmColors.Card)).border(1.dp, OmColors.Edge, RoundedCornerShape(14.dp))
                                    .pressable { op = code }.heightIn(min = 44.dp).padding(horizontal = 14.dp, vertical = 12.dp).testTag("topup_op_$code"))
                        }
                    }
                    OutlinedTextField(phone, { phone = it.filter { c -> c.isDigit() || c == '+' }.take(12); error = null }, placeholder = { Text(stringResource(R.string.topup_phone)) }, singleLine = true,
                        isError = tried && p == null, modifier = Modifier.fillMaxWidth().padding(top = 12.dp).testTag("topup_phone"), shape = RoundedCornerShape(18.dp), colors = colors,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone), textStyle = MaterialTheme.typography.bodyLarge.copy(textDirection = TextDirection.Ltr))
                    FieldError(if (tried && p == null) stringResource(R.string.topup_e_phone) else null)
                    OutlinedTextField(amount, { amount = it.take(10); error = null }, placeholder = { Text(stringResource(R.string.topup_amount)) }, singleLine = true,
                        isError = tried && a == null, modifier = Modifier.fillMaxWidth().padding(top = 8.dp).testTag("topup_amount"), shape = RoundedCornerShape(18.dp), colors = colors,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal), textStyle = MaterialTheme.typography.bodyLarge.copy(textDirection = TextDirection.Ltr))
                    FieldError(if (tried && a == null) stringResource(R.string.topup_e_amount) else null)
                    OutlinedTextField(tid, { tid = it.take(32); error = null }, placeholder = { Text(stringResource(R.string.topup_tid)) }, singleLine = true,
                        isError = tried && !tidOk, modifier = Modifier.fillMaxWidth().padding(top = 8.dp).testTag("topup_tid"), shape = RoundedCornerShape(18.dp), colors = colors,
                        textStyle = MaterialTheme.typography.bodyLarge.copy(textDirection = TextDirection.Ltr))
                    FieldError(if (tried && !tidOk) stringResource(R.string.topup_e_tid) else null)
                    Column(Modifier.padding(top = 14.dp)) {
                        OmPrimaryButton(stringResource(R.string.topup_review), Modifier.fillMaxWidth()) { tried = true; if (p != null && a != null && tidOk) { step = 1; error = null } else haptics.warn() }
                    }
                }
                1 -> {
                    Column(Modifier.padding(top = 12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(opName, style = MaterialTheme.typography.titleLarge, color = OmColors.Ink)
                        Text("+968 " + (p ?: ""), style = MaterialTheme.typography.titleMedium.copy(textDirection = TextDirection.Ltr), color = OmColors.Ink)
                        Text(amountText, style = MaterialTheme.typography.headlineMedium.copy(textDirection = TextDirection.Ltr), color = OmColors.Blue600)
                        if (tid.isNotBlank()) Text("TID " + tid.trim(), style = MaterialTheme.typography.bodyMedium.copy(textDirection = TextDirection.Ltr), color = OmColors.InkSecondary)
                    }
                    error?.let { e ->
                        val msg = when { e == "uncertain" -> stringResource(R.string.topup_uncertain); else -> stringResource(R.string.topup_refused) + " (" + e.removePrefix("refused:") + ")" }
                        Text(msg, style = MaterialTheme.typography.bodyMedium, color = OmColors.Error, modifier = Modifier.padding(top = 10.dp))
                    }
                    Column(Modifier.padding(top = 14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        OmPrimaryButton(stringResource(R.string.topup_send), Modifier.fillMaxWidth().testTag("topup_send"), loading = busy) { send() }
                        OmSecondaryButton(stringResource(R.string.topup_back), Modifier.fillMaxWidth(), enabled = !busy) { step = 0; error = null }
                    }
                }
                else -> {
                    Column(Modifier.padding(top = 12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(stringResource(R.string.topup_sent), style = MaterialTheme.typography.titleLarge, color = OmColors.Success, modifier = Modifier.testTag("topup_done"))
                        Text("$opName · +968 " + (p ?: "") + " · " + amountText, style = MaterialTheme.typography.bodyLarge.copy(textDirection = TextDirection.Ltr), color = OmColors.Ink)
                        doneTid?.let { Text("TID " + it, style = MaterialTheme.typography.bodyMedium.copy(textDirection = TextDirection.Ltr), color = OmColors.InkSecondary) }
                        doneRef?.let { Text(stringResource(R.string.topup_ref) + " " + it, style = MaterialTheme.typography.bodyMedium.copy(textDirection = TextDirection.Ltr), color = OmColors.InkSecondary) }
                    }
                    Column(Modifier.padding(top = 14.dp)) {
                        OmSecondaryButton(stringResource(R.string.topup_again), Modifier.fillMaxWidth()) { phone = ""; amount = ""; tid = ""; tried = false; doneRef = null; doneTid = null; step = 0 }
                    }
                }
            }
        }
    }
}
