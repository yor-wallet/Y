package com.omwallet.feature.admin

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import com.omwallet.core.data.Catalog
import com.omwallet.core.data.CodeRule
import com.omwallet.core.data.Conversion
import com.omwallet.core.data.Converted
import com.omwallet.core.data.Fmt
import com.omwallet.core.data.OmGraph
import com.omwallet.core.data.RialLine
import com.omwallet.core.data.UserPrefs
import com.omwallet.core.design.FieldError
import com.omwallet.core.design.FitText
import com.omwallet.core.design.OmBrush
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmPrimaryButton
import com.omwallet.core.design.OmSecondaryButton
import com.omwallet.core.design.OmSheet
import com.omwallet.core.design.SuccessMark
import com.omwallet.core.design.pressable
import com.omwallet.core.network.ApiException
import com.omwallet.core.ui.Hair
import com.omwallet.core.ui.PinSheet
import com.omwallet.core.ui.R
import com.omwallet.core.ui.SoftBand
import com.omwallet.core.ui.errorRes
import com.omwallet.core.ui.ltr
import com.omwallet.core.ui.omGraph
import com.omwallet.core.ui.omViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.math.BigDecimal

/* 16.0.0 — the administrator's crypto becomes rials and his rials become USDT, as on the site (crypto home and exchange). A touch only shows what will happen; « Convert » asks the server once, and the server alone
   decides the figures. The code comes above 500 dollars, or when the server asks for it. Nothing to convert: no button. */
data class Conversions(val toRials: Boolean, val rials: BigDecimal, val usdt: BigDecimal, val lines: List<RialLine> = emptyList(), val others: List<String> = emptyList())
data class Converting(val order: Conversions? = null, val busy: Boolean = false, val code: Boolean = false, val error: Int? = null, val done: Converted? = null)

class ConvertModel(private val g: OmGraph) : ViewModel() {
    private val _s = MutableStateFlow(Converting()); val state = _s.asStateFlow()
    fun open(o: Conversions) { if (!_s.value.busy) _s.value = Converting(o) }
    fun close() { if (!_s.value.busy) _s.value = Converting() }
    fun codeClosed() = _s.update { it.copy(code = false) }

    fun go(grant: String? = null) {
        val s = _s.value; val o = s.order ?: return; if (s.busy || s.done != null) return
        if (o.toRials && grant == null && CodeRule.asked(o.usdt.toDouble())) { _s.update { it.copy(code = true, error = null) }; return }
        _s.update { it.copy(busy = true, code = false, error = null) }
        viewModelScope.launch {
            try {
                val r = g.once.run(if (o.toRials) "to-rials" else "to-usdt", o.rials) { key -> if (o.toRials) g.desk.toRials(key, grant) else g.desk.toCrypto(key) }
                _s.update { it.copy(busy = false, done = r) }
            } catch (e: ApiException) {
                _s.update { if (e.code == "pin_required" && grant == null) it.copy(busy = false, code = true) else it.copy(busy = false, error = reason(o, e)) }
            }
            g.auth.userId?.let { g.wallet.refresh(it) }                            /* done, refused or lost: the balances say what is true */
        }
    }
    private fun reason(o: Conversions, e: ApiException): Int {
        val no = if (o.toRials) R.string.co_ko else R.string.co_back_ko
        return when { e.uncertain -> R.string.co_net; e.code == "nothing_to_convert" -> R.string.co_none; e.code == "invalid_amount" -> no; else -> errorRes(e.code).let { if (it == R.string.e_unknown) no else it } }
    }
}
private fun dollars(v: BigDecimal) = Fmt.rate(v.toDouble(), "USDT") + " USDT"

/* [back]: the other way too (the exchange page) */
@Composable
fun ConvertDesk(back: Boolean, modifier: Modifier = Modifier) {
    val g = omGraph(); val vm = omViewModel("adm-convert") { ConvertModel(it) }; val s by vm.state.collectAsStateWithLifecycle()
    val wallet by g.wallet.state.collectAsStateWithLifecycle(); val prefs by g.prefs.prefs.collectAsStateWithLifecycle(UserPrefs())
    val all = remember(wallet.positions) { wallet.positions.flatMap { it.networks } }; val lines = remember(all) { Conversion.lines(all) }
    val rials = remember(wallet.accounts, back) { if (back) Conversion.rials(wallet.accounts.firstOrNull { it.currency == "OMR" }?.available ?: 0.0) else null }
    if (lines.isNotEmpty() || rials != null) Column(modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        if (rials != null) OmSecondaryButton(stringResource(R.string.co_back, if (prefs.hideBalance) HIDDEN else Fmt.full(rials, "OMR")), Modifier.testTag("to_crypto")) { vm.open(Conversions(false, rials, Conversion.usdt(rials))) }
        if (lines.isNotEmpty()) { val o = Conversions(true, lines.sumOf { it.omr }, lines.sumOf { it.usdt }, lines, Conversion.others(all)); ToRials(if (prefs.hideBalance) HIDDEN else ltr(rials(o.rials)) + " · " + ltr(dollars(o.usdt))) { vm.open(o) } }
    }
    s.order?.let { Summary(vm, s, it) }
}
private const val HIDDEN = "••••••"

@Composable
private fun ToRials(figures: String, onClick: () -> Unit) {
    val shape = RoundedCornerShape(26.dp)
    Row(Modifier.fillMaxWidth().heightIn(min = 68.dp).testTag("to_rials").clip(shape).background(OmColors.Card).border(1.dp, OmColors.Edge, shape).pressable(role = Role.Button, onClick = onClick).padding(horizontal = 14.dp, vertical = 11.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(13.dp)) {
        Box(Modifier.size(42.dp).clip(RoundedCornerShape(14.dp)).background(OmBrush.Primary), contentAlignment = Alignment.Center) { OmIcon(OmIcons.Swap, null, Modifier.rotate(90f), tint = OmColors.OnAccent, size = 21.dp) }
        Column(Modifier.weight(1f)) {
            Text(stringResource(R.string.co_title), style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold), color = OmColors.Ink)
            Text(figures, style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary)
        }
        OmIcon(OmIcons.Chevron, null, tint = OmColors.InkTertiary, size = 18.dp)
    }
}

/* what will happen, then what happened */
@Composable
private fun Summary(vm: ConvertModel, s: Converting, o: Conversions) {
    val done = s.done; val gives = if (o.toRials) rials(o.rials) else dollars(o.usdt)
    OmSheet(if (o.toRials) stringResource(R.string.co_title) else stringResource(R.string.co_back, Fmt.full(o.rials, "OMR")), vm::close, dismissible = !s.busy) {
        if (done != null) {
            Column(Modifier.fillMaxWidth().padding(vertical = 10.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
                SuccessMark()
                Text(if (o.toRials) stringResource(R.string.co_ok, Fmt.full(done.omr, "OMR")) else stringResource(R.string.co_back_ok, Fmt.rate(done.usdt.toDouble(), "USDT")), style = MaterialTheme.typography.titleMedium, color = OmColors.Ink, textAlign = TextAlign.Center)
            }
            OmPrimaryButton(stringResource(R.string.mt_done), Modifier.testTag("cv_done"), onClick = vm::close)
            return@OmSheet
        }
        val shape = RoundedCornerShape(20.dp)
        Column(Modifier.fillMaxWidth().clip(shape).background(OmColors.Card).border(1.dp, OmColors.Edge, shape)) {
            if (o.toRials) o.lines.forEachIndexed { i, l -> if (i > 0) Hair(); Leg(Catalog.network(l.network)?.name ?: l.network.uppercase(), dollars(l.usdt), rials(l.omr)) }
            else Leg(stringResource(R.string.convert_pay), null, rials(o.rials))
        }
        Row(Modifier.fillMaxWidth().clip(shape).background(OmColors.AccentSoft).heightIn(min = 58.dp).semantics(mergeDescendants = true) {}.padding(horizontal = 16.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Text(stringResource(R.string.convert_get), style = MaterialTheme.typography.titleSmall, color = OmColors.Ink)
            FitText(ltr(gives), Modifier.weight(1f), MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.ExtraBold), OmColors.Blue600, 13f, TextAlign.End)
        }
        Text(stringResource(R.string.co_rate), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary)
        if (o.others.isNotEmpty()) SoftBand(OmIcons.Warn, stringResource(R.string.co_others, o.others.joinToString(", ")), warn = true)
        s.error?.let { FieldError(stringResource(it)) }
        Row(Modifier.fillMaxWidth().padding(top = 2.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            OmSecondaryButton(stringResource(R.string.cancel), Modifier.weight(1f).testTag("cv_no"), enabled = !s.busy, onClick = vm::close)
            OmPrimaryButton(stringResource(R.string.co_go), Modifier.weight(1.45f).testTag("cv_go"), loading = s.busy) { vm.go() }
        }
    }
    if (s.code) PinSheet(onGranted = vm::go, onDismiss = vm::codeClosed)
}
/* one network: what leaves it, what comes of it */
@Composable
private fun Leg(name: String, from: String?, to: String) = Row(Modifier.fillMaxWidth().heightIn(min = 54.dp).semantics(mergeDescendants = true) {}.padding(horizontal = 16.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
    Text(name, Modifier.weight(1f), style = MaterialTheme.typography.titleSmall, color = OmColors.Ink)
    if (from != null) { Text(ltr(from), style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary, maxLines = 1); OmIcon(OmIcons.Next, null, tint = OmColors.Blue600, size = 15.dp) }
    Text(ltr(to), style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold), color = OmColors.Ink, maxLines = 1)
}
