package com.omwallet.feature.admin

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import com.omwallet.core.data.Catalog
import com.omwallet.core.data.ExitRule
import com.omwallet.core.data.Fmt
import com.omwallet.core.data.OmGraph
import com.omwallet.core.data.OwnerRules
import com.omwallet.core.design.AssetLogo
import com.omwallet.core.design.ErrorState
import com.omwallet.core.design.FitText
import com.omwallet.core.design.IosGroup
import com.omwallet.core.design.IosRow
import com.omwallet.core.design.NetworkLogo
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmPrimaryButton
import com.omwallet.core.design.OmSecondaryButton
import com.omwallet.core.design.OmSheet
import com.omwallet.core.design.SkeletonRows
import com.omwallet.core.design.pressable
import com.omwallet.core.network.ApiException
import com.omwallet.core.ui.AmountField
import com.omwallet.core.ui.CardRows
import com.omwallet.core.ui.FormCard
import com.omwallet.core.ui.LocalNotices
import com.omwallet.core.ui.OmPage
import com.omwallet.core.ui.PinSheet
import com.omwallet.core.ui.R
import com.omwallet.core.ui.loadError
import com.omwallet.core.ui.omViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/* 16.0.0 — « Mes règles »: what the owner decides for everybody. Nothing is applied before the code; one code for each saving; only what changed leaves the phone, and what the server
   answers becomes the rules shown here. */
data class RulesState(val inForce: OwnerRules? = null, val mine: OwnerRules? = null, val error: String? = null, val busy: Boolean = false, val said: Int? = null, val bad: Boolean = false, val gone: Boolean = false) { val changed get() = mine != null && mine != inForce }
class RulesModel(private val g: OmGraph) : ViewModel() {
    private val _s = MutableStateFlow(RulesState()); val state = _s.asStateFlow()
    init { load() }
    fun load() = viewModelScope.launch { _s.update { it.copy(error = null) }; try { val r = g.console.rules(); _s.update { it.copy(inForce = r, mine = r) } } catch (e: ApiException) { _s.update { it.copy(error = e.code) } } }
    fun change(how: (OwnerRules) -> OwnerRules) = _s.update { s -> if (s.busy) s else s.copy(mine = s.mine?.let(how)) }
    fun save(grant: String) {
        val s = _s.value; val mine = s.mine ?: return; val before = s.inForce ?: return
        if (s.busy) return
        _s.update { it.copy(busy = true) }
        viewModelScope.launch {
            try { val r = g.console.setRules(mine.changesSince(before), grant); _s.update { it.copy(busy = false, inForce = r, mine = r, said = R.string.or_saved, bad = false) } }
            catch (e: ApiException) { _s.update { it.copy(busy = false, said = if (e.code == "forbidden") R.string.or_e_gone else R.string.or_e_save, bad = true, gone = e.code == "forbidden") } }
        }
    }
    fun said() = _s.update { it.copy(said = null) }
}

@Composable
fun RulesPage(onBack: () -> Unit) {
    val vm = omViewModel("adm-rules") { RulesModel(it) }; val s by vm.state.collectAsStateWithLifecycle(); val notices = LocalNotices.current; var code by remember { mutableStateOf(false) }; var exit by remember { mutableStateOf<ExitRule?>(null) }
    val said = s.said?.let { stringResource(it) }; LaunchedEffect(said) { if (said != null) { notices.say(said, s.bad); val gone = s.gone; vm.said(); if (gone) onBack() } }
    Box(Modifier.fillMaxSize()) {
        OmPage(stringResource(R.string.ad_rules), onBack, tag = "rules") {
            val r = s.mine
            if (r == null) { item { if (s.error != null) ErrorState(if (s.error == "network") loadError(s.error) else stringResource(if (s.error == "forbidden") R.string.or_e_gone else R.string.or_e_load), stringResource(R.string.retry), Modifier.padding(16.dp)) { vm.load() } else SkeletonRows(6, Modifier.padding(horizontal = 20.dp)) }; return@OmPage }
            item(key = "out") { IosGroup {
                IosRow(stringResource(R.string.or_open), Modifier.testTag("rule_open"), icon = OmIcons.Withdraw, checked = r.open, onCheckedChange = { on -> vm.change { it.copy(open = on) } })
                IosRow(stringResource(R.string.or_member), Modifier.testTag("rule_member"), icon = OmIcons.User, divider = true, checked = r.membersOnly, onCheckedChange = { on -> vm.change { it.copy(membersOnly = on) } })
                IosRow(stringResource(R.string.or_free), Modifier.testTag("rule_free"), icon = OmIcons.Shield, divider = true, checked = r.free, onCheckedChange = { on -> vm.change { it.copy(free = on) } })
            } }
            item(key = "wait") { FormCard {
                Several(stringResource(R.string.or_wait), (listOf(0, 12, 24, 48, 72) + s.inForce!!.waitHours).distinct().sorted(), r.waitHours, "wait", { if (it == 0) stringResource(R.string.or_none) else stringResource(R.string.or_h, it.toString()) }) { n -> vm.change { it.copy(waitHours = n) } }
                Several(stringResource(R.string.or_max), listOf(1, 2, 3), r.maxOpen, "max", { it.toString() }) { n -> vm.change { it.copy(maxOpen = n) } }
            } }
            item(key = "exits") { FormCard(stringResource(R.string.or_fees)) { CardRows(r.exits, { it.asset + it.network }, 56.dp) { x ->
                Row(Modifier.fillMaxWidth().testTag("exit_${x.asset}_${x.network}").pressable(role = Role.Button) { exit = x }.padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Pair(x, 38.dp)
                    Column(Modifier.weight(1f)) { Text(x.asset, style = MaterialTheme.typography.titleSmall, color = OmColors.Ink); Text(Catalog.network(x.network)?.name ?: x.network, style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary) }
                    Column(horizontalAlignment = Alignment.End) {
                        Text(if (x.fee.signum() > 0) Fmt.exact(x.fee, x.asset) else stringResource(R.string.or_free0), style = MaterialTheme.typography.titleSmall.copy(textDirection = TextDirection.Ltr), color = OmColors.Ink)
                        Text(x.max?.let { stringResource(R.string.or_upto, com.omwallet.core.ui.ltr(Fmt.exact(it, x.asset))) } ?: stringResource(R.string.or_nolim), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary)
                    }
                    OmIcon(OmIcons.Chevron, null, tint = OmColors.InkTertiary, size = 16.dp)
                }
            } } }
            item(key = "room") { Box(Modifier.heightIn(min = 72.dp)) }
        }
        /* the button comes when there is something to save */
        AnimatedVisibility(s.changed, Modifier.align(Alignment.BottomCenter), enter = slideInVertically { it } + fadeIn(), exit = slideOutVertically { it } + fadeOut()) {
            OmPrimaryButton(stringResource(R.string.or_save), Modifier.navigationBarsPadding().padding(16.dp).fillMaxWidth().testTag("rules_save"), enabled = !s.busy, loading = s.busy, icon = OmIcons.Lock) { code = true }
        }
    }
    if (code) PinSheet(onGranted = { code = false; vm.save(it) }, onDismiss = { code = false })
    exit?.let { x -> ExitSheet(x, { exit = null }) { now -> exit = null; vm.change { r -> r.copy(exits = r.exits.map { if (it.asset == now.asset && it.network == now.network) now else it }) } } }
}

/* one choice among a few figures */
@Composable
private fun Several(title: String, all: List<Int>, chosen: Int, tag: String, name: @Composable (Int) -> String, onPick: (Int) -> Unit) = Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
    Text(title, style = MaterialTheme.typography.titleSmall, color = OmColors.Ink)
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) { all.forEach { n -> val on = n == chosen; val shape = RoundedCornerShape(14.dp)
        Box(Modifier.weight(if (n == 0) 1.5f else 1f).heightIn(min = 46.dp).clip(shape).background(if (on) OmColors.Blue600 else OmColors.Track).border(1.dp, if (on) OmColors.Blue600 else OmColors.Edge, shape).testTag("${tag}_$n").semantics { selected = on }.pressable(role = Role.RadioButton) { onPick(n) }.padding(horizontal = 4.dp), contentAlignment = Alignment.Center) {
            FitText(name(n), style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold), color = if (on) OmColors.OnAccent else OmColors.Ink, min = 10f)
        } } }
}

/* a cryptocurrency on one network: its logo, the network's small one in the corner */
@Composable
private fun Pair(x: ExitRule, size: Dp) = Box(Modifier.size(size + 6.dp)) {
    AssetLogo(x.asset, size)
    Box(Modifier.align(Alignment.BottomEnd).clip(CircleShape).background(OmColors.Card).padding(1.5.dp)) { NetworkLogo(x.network, 17.dp) }
}

@Composable
private fun ExitSheet(x: ExitRule, onClose: () -> Unit, onDone: (ExitRule) -> Unit) {
    var fee by remember { mutableStateOf(if (x.fee.signum() == 0) "" else x.fee.toPlainString()) }; var max by remember { mutableStateOf(x.max?.toPlainString().orEmpty()) }; var badFee by remember { mutableStateOf(false) }; var badMax by remember { mutableStateOf(false) }
    OmSheet(x.asset, onClose, note = Catalog.network(x.network)?.name ?: x.network, mark = { Pair(x, 46.dp) }) {
        AmountField(fee, { fee = it; badFee = false }, stringResource(R.string.or_fee), x.asset, "exit_fee", error = if (badFee) stringResource(R.string.or_e_fee) else null)
        AmountField(max, { max = it; badMax = false }, stringResource(R.string.or_lim), x.asset, "exit_max", error = if (badMax) stringResource(R.string.or_e_max) else null, hint = stringResource(R.string.or_nolim))
        OmPrimaryButton(stringResource(R.string.or_ok), Modifier.fillMaxWidth().testTag("exit_ok")) {
            val f = ExitRule.fee(fee); val m = if (max.isBlank()) null else ExitRule.max(max); badFee = f == null; badMax = max.isNotBlank() && m == null
            if (!badFee && !badMax) onDone(x.copy(fee = f!!, max = m))
        }
        OmSecondaryButton(stringResource(R.string.cancel), Modifier.fillMaxWidth(), onClick = onClose)
    }
}
