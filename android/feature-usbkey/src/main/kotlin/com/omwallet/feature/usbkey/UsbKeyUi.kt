package com.omwallet.feature.usbkey

import android.app.Activity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.dp
import com.omwallet.core.data.KeyBalance
import com.omwallet.core.data.KeyOp
import com.omwallet.core.design.AssetLogo
import com.omwallet.core.design.FieldError
import com.omwallet.core.design.GlassCard
import com.omwallet.core.design.IosGroup
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmPrimaryButton
import com.omwallet.core.design.OmRadius
import com.omwallet.core.design.RefHeader
import com.omwallet.core.design.pressable
import com.omwallet.core.ui.OmPage
import com.omwallet.core.ui.OmTextField
import com.omwallet.core.ui.R
import com.omwallet.core.ui.dateTime
import com.omwallet.core.ui.ltr
import java.math.BigDecimal

/* the phone's USB port; replaced by a stick in memory in the tests */
val LocalKeyStorage = staticCompositionLocalOf<KeyStorage?> { null }
@Composable internal fun rememberKeyStorage(): KeyStorage { val c = LocalContext.current; val l = LocalKeyStorage.current; return remember(c, l) { l ?: AndroidKeyStorage(c) } }

@Composable internal fun say(code: String?): String? = when (code) {
    null -> null
    "pw_short" -> R.string.uk_e_pw_short; "pw_diff" -> R.string.uk_e_pw_diff; "label_required" -> R.string.uk_e_label_required; "words" -> R.string.uk_e_words; "check" -> R.string.uk_e_check
    "file" -> R.string.uk_e_file; "pass" -> R.string.uk_e_pass; "key_unknown" -> R.string.uk_e_key_unknown; "key_disabled" -> R.string.uk_e_key_disabled; "key_not_proven" -> R.string.uk_e_key_not_proven
    "insufficient_balance" -> R.string.uk_e_insufficient_balance; "invalid_amount" -> R.string.uk_e_invalid_amount; "recipient_not_found" -> R.string.uk_e_recipient_not_found; "self_transfer" -> R.string.uk_e_self_transfer
    "transfers_paused" -> R.string.uk_e_transfers_paused; "account_inactive" -> R.string.uk_e_account_inactive; "mfa_required" -> R.string.uk_e_mfa_required; "expired" -> R.string.uk_e_expired
    "nonce_old" -> R.string.uk_e_nonce_old; "nonce_used" -> R.string.uk_e_nonce_used; "usb_disabled" -> R.string.uk_e_usb_disabled; "too_many_keys" -> R.string.uk_e_too_many_keys; "forbidden" -> R.string.uk_e_forbidden
    "bad_signature" -> R.string.uk_e_bad_signature; "network", "uncertain", "timeout" -> R.string.uk_e_network; "not_found" -> R.string.uk_e_not_found; "no_access" -> R.string.uk_e_no_access; "not_the_stick" -> R.string.uk_e_not_the_stick
    "full" -> R.string.uk_e_full; "mismatch" -> R.string.uk_e_mismatch
    "locked" -> R.string.uk_locked; "pulled" -> R.string.uk_pulled; "checkHist" -> R.string.uk_check_hist; "closed" -> R.string.uk_e_nonce_old
    else -> R.string.uk_e_unknown
}?.let { stringResource(it) }

/* a key's figures are shown whole, never rounded: « Max » is exactly what one sees */
internal fun qty(b: BigDecimal, asset: String): String = java.text.DecimalFormat("#,##0.########", java.text.DecimalFormatSymbols(java.util.Locale.US)).format(b) + " " + asset

@Composable
internal fun Page(title: String, onBack: () -> Unit, step: Any? = null, content: LazyListScope.() -> Unit) = OmPage(title, onBack, step, "uk_page", content)
internal val Side = Modifier.padding(horizontal = 16.dp)

@Composable
internal fun KeyField(value: String, onValue: (String) -> Unit, label: String, tag: String, modifier: Modifier = Modifier, secret: Boolean = false, words: Boolean = false, lines: Int = 1, bad: Boolean = false, keyboard: KeyboardType = KeyboardType.Text) =
    OmTextField(value, onValue, label, tag, modifier, secret, words, lines, bad, keyboard)

/* the coins of a wallet or of a key, one tap each */
@Composable
internal fun CoinPicker(coins: List<Coin>, selected: String?, onPick: (String) -> Unit) {
    LazyRow(contentPadding = PaddingValues(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        items(coins, key = { it.asset }) { c ->
            val on = c.asset == selected; val shape = RoundedCornerShape(24.dp)
            Column(
                Modifier.clip(shape).background(if (on) OmColors.AccentSoft else OmColors.SurfaceBright).border(if (on) 1.5.dp else 1.dp, if (on) OmColors.Blue600 else OmColors.Edge, shape)
                    .semantics { this.selected = on }.pressable(role = Role.RadioButton) { onPick(c.asset) }.testTag("uk_coin_${c.asset}").padding(horizontal = 16.dp, vertical = 12.dp),
                horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp),
            ) { AssetLogo(c.asset, 34.dp); Text(c.asset, style = MaterialTheme.typography.labelLarge, color = if (on) OmColors.Blue600 else OmColors.Ink) }
        }
    }
}

/* the amount, large, with « Max » and what is really available */
@Composable
internal fun AmountCard(asset: String, amount: String, max: BigDecimal, error: String?, onAmount: (String) -> Unit) {
    GlassCard(Side, strong = true, spacing = 10.dp) {
        OutlinedTextField(
            amount, onAmount, Modifier.fillMaxWidth().testTag("uk_amount"), label = { Text(stringResource(R.string.uk_amt)) }, singleLine = true, isError = error != null, shape = RoundedCornerShape(OmRadius.S),
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal), textStyle = MaterialTheme.typography.headlineSmall.copy(textDirection = TextDirection.Ltr, fontWeight = FontWeight.Bold),
            leadingIcon = { AssetLogo(asset, 28.dp) },
            trailingIcon = { Box(Modifier.padding(end = 8.dp).clip(RoundedCornerShape(50)).background(OmColors.AccentSoft).pressable(role = Role.Button) { onAmount(max.toPlainString()) }.testTag("uk_max").heightIn(min = 40.dp).padding(horizontal = 14.dp), contentAlignment = Alignment.Center) { Text(stringResource(R.string.uk_max), style = MaterialTheme.typography.labelLarge, color = OmColors.Blue600) } },
            colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = OmColors.Blue600, unfocusedBorderColor = OmColors.Sky300, focusedContainerColor = OmColors.SurfaceBright, unfocusedContainerColor = OmColors.SurfaceBright, errorContainerColor = OmColors.SurfaceBright),
        )
        Line(stringResource(R.string.uk_avail), qty(max, asset))
        FieldError(say(error))
    }
}

@Composable internal fun Line(label: String, value: String, strong: Boolean = false) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(label, style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary, modifier = Modifier.weight(1f))
        Text(ltr(value), style = if (strong) MaterialTheme.typography.titleMedium else MaterialTheme.typography.bodyMedium, color = OmColors.Ink, textAlign = TextAlign.End, fontWeight = FontWeight.SemiBold)
    }
}

@Composable internal fun ColumnScope.Balances(list: List<KeyBalance>) {
    if (list.isEmpty()) Text(stringResource(R.string.uk_empty), style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary)
    list.forEach { b -> Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        AssetLogo(b.asset, 34.dp); Box(Modifier.weight(1f)) { Text(b.asset, style = MaterialTheme.typography.titleSmall, color = OmColors.Ink) }
        Text(ltr(qty(b.amount, b.asset)), style = MaterialTheme.typography.titleMedium, color = OmColors.Ink)
    } }
}

@Composable internal fun History(ops: List<KeyOp>) {
    IosGroup { ops.take(12).forEachIndexed { i, o ->
        if (i > 0) Box(Modifier.fillMaxWidth().padding(start = 64.dp).background(OmColors.Edge).size(1.dp))
        Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Box(Modifier.size(36.dp).clip(CircleShape).background(OmColors.AccentSoft), contentAlignment = Alignment.Center) { OmIcon(when (o.op) { "LOAD" -> OmIcons.Deposit; "SPEND" -> OmIcons.Send; else -> OmIcons.Withdraw }, null, tint = OmColors.Blue600, size = 18.dp) }
            Column(Modifier.weight(1f)) {
                Text(stringResource(when (o.op) { "LOAD" -> R.string.uk_op_load; "SPEND" -> R.string.uk_op_spend; else -> R.string.uk_op_restore }), style = MaterialTheme.typography.titleSmall, color = OmColors.Ink)
                Text(dateTime(o.createdAt), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary)
            }
            Text(ltr(qty(o.amount, o.asset)), style = MaterialTheme.typography.titleSmall, color = OmColors.Ink)
        }
    } }
}

/* Android's own question « let this app use this stick », asked once per stick */
@Composable
internal fun AllowButton(d: Drive, storage: KeyStorage, onError: (String?) -> Unit) {
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        val uri = r.data?.data
        onError(when { r.resultCode != Activity.RESULT_OK || uri == null -> null; storage.accessGiven(d, uri) -> null; else -> "not_the_stick" })
    }
    OmPrimaryButton(stringResource(R.string.uk_allow), Side.testTag("uk_allow")) { val i = storage.accessIntent(d); if (i == null) onError("not_found") else runCatching { ask.launch(i) }.onFailure { onError("no_access") } }
}
