package com.omwallet.feature.member

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import com.omwallet.core.data.Catalog
import com.omwallet.core.data.ExtWallet
import com.omwallet.core.data.OmGraph
import com.omwallet.core.data.Validation
import com.omwallet.core.data.VaultRules
import com.omwallet.core.design.COLD_WALLETS
import com.omwallet.core.design.ErrorState
import com.omwallet.core.design.FieldError
import com.omwallet.core.design.IconLabel
import com.omwallet.core.design.NetworkLogo
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmPrimaryButton
import com.omwallet.core.design.OmSecondaryButton
import com.omwallet.core.design.OmSheet
import com.omwallet.core.design.SkeletonRows
import com.omwallet.core.design.rememberOmHaptics
import com.omwallet.core.network.ApiException
import com.omwallet.core.ui.CardRows
import com.omwallet.core.ui.moneyButton
import com.omwallet.core.ui.FieldLabel
import com.omwallet.core.ui.FormCard
import com.omwallet.core.ui.LocalNotices
import com.omwallet.core.ui.OmPage
import com.omwallet.core.ui.OmTextField
import com.omwallet.core.ui.PasteAction
import com.omwallet.core.ui.Pick
import com.omwallet.core.ui.PinSheet
import com.omwallet.core.ui.R
import com.omwallet.core.ui.SoftAction
import com.omwallet.core.ui.Tile
import com.omwallet.core.ui.Tiles
import com.omwallet.core.ui.dateTime
import com.omwallet.core.ui.errorText
import com.omwallet.core.ui.loadError
import com.omwallet.core.ui.ltr
import com.omwallet.core.ui.omViewModel
import com.omwallet.core.ui.openUrl
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

private val Side = Modifier.padding(horizontal = 16.dp)

/* ============================== the list ============================== */
data class WalletsUiState(val list: List<ExtWallet>? = null, val rules: VaultRules? = null, val failed: String? = null, val busy: Boolean = false, val problem: String? = null, val removed: Boolean = false, val send: Pair<String, ExtWallet>? = null, val empty: Boolean = false)

class WalletsViewModel(private val g: OmGraph) : ViewModel() {
    private val _s = MutableStateFlow(WalletsUiState())
    val state: StateFlow<WalletsUiState> = _s.asStateFlow()
    fun load() = viewModelScope.launch {
        launch { runCatching { g.extWallets.rules() }.getOrNull()?.let { r -> _s.update { it.copy(rules = r) } } }
        read()
    }
    private suspend fun read() { try { val l = g.extWallets.list(); _s.update { it.copy(list = l, failed = null) } } catch (e: ApiException) { _s.update { it.copy(failed = e.code) } } }
    fun remove(w: ExtWallet) {
        if (_s.value.busy) return; _s.update { it.copy(busy = true, problem = null) }
        viewModelScope.launch {
            try { g.extWallets.remove(w.id); read(); _s.update { it.copy(busy = false, removed = true) } }
            catch (e: ApiException) { _s.update { it.copy(busy = false, problem = e.code) } }
        }
    }
    /* to that wallet: the first crypto held that travels on its network */
    fun send(w: ExtWallet) = viewModelScope.launch {
        try {
            val o = g.money.cryptoOverview(); val a = o.networks.firstOrNull { it.network == w.network && (o.balances[it.asset] ?: 0.0) > 0 && Catalog.asset(it.asset) != null }?.asset
            _s.update { if (a == null) it.copy(empty = true) else it.copy(send = a to w) }
        } catch (e: ApiException) { _s.update { it.copy(failed = e.code) } }
    }
    fun seen() { _s.update { it.copy(removed = false, problem = null, send = null, empty = false) } }
}

/* 16.0.0 — « External wallets », the site's page. */
@Composable
fun WalletsScreen(onBack: () -> Unit, onAdd: () -> Unit, onProve: (String) -> Unit, onSend: (asset: String, to: ExtWallet) -> Unit) {
    val vm = omViewModel { WalletsViewModel(it) }
    val s by vm.state.collectAsStateWithLifecycle()
    LifecycleResumeEffect(Unit) { vm.load(); onPauseOrDispose { } }
    var ask by remember { mutableStateOf<ExtWallet?>(null) }
    val notices = LocalNotices.current; val removed = stringResource(R.string.xw_removed)
    val nothing = stringResource(R.string.wd_no_crypto)
    LaunchedEffect(s.removed) { if (s.removed) { ask = null; notices.say(removed); vm.seen() } }
    LaunchedEffect(s.send, s.empty) { s.send?.let { (a, w) -> vm.seen(); onSend(a, w) }; if (s.empty) { notices.say(nothing, bad = true); vm.seen() } }

    OmPage(stringResource(R.string.xw_t), onBack, tag = "wallets") {
        item(key = "mine") {
            FormCard(stringResource(R.string.xw_mine)) {
                val l = s.list
                when {
                    l == null && s.failed != null -> ErrorState(loadError(s.failed), stringResource(R.string.retry)) { vm.load() }
                    l == null -> SkeletonRows(2)
                    l.isEmpty() -> Column(Modifier.fillMaxWidth().padding(vertical = 14.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Mark(OmIcons.Wallet, 56); Text(stringResource(R.string.xw_none), style = MaterialTheme.typography.titleSmall, color = OmColors.Ink)
                    }
                    else -> CardRows(l, { it.id }) { w -> WalletRow(w, { vm.send(w) }, onProve) { ask = w } }
                }
            }
        }
        item(key = "add") { OmPrimaryButton(stringResource(R.string.xw_add), Side.testTag("wallet_add"), icon = OmIcons.Plus, onClick = onAdd) }
        s.rules?.let { r -> item(key = "rules") { RulesCard(r) } }
    }
    ask?.let { w ->
        OmSheet(stringResource(R.string.xw_rm_q, w.label), { if (!s.busy) { ask = null; vm.seen() } }, dismissible = !s.busy) {
            Text(ltr(w.short), style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary)
            FieldError(s.problem?.let { errorText(it) })
            OmPrimaryButton(stringResource(R.string.xw_rm), Modifier.testTag("remove_yes"), loading = s.busy) { vm.remove(w) }
            OmSecondaryButton(stringResource(R.string.cancel), enabled = !s.busy) { ask = null; vm.seen() }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun WalletRow(w: ExtWallet, onSend: () -> Unit, onProve: (String) -> Unit, onRemove: () -> Unit) = Column(Modifier.fillMaxWidth().testTag("wallet_" + w.id).padding(vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
    val ctx = LocalContext.current; val ready = w.ready()
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        NetworkLogo(w.network, 42.dp)
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(w.label, style = MaterialTheme.typography.titleSmall, color = OmColors.Ink, maxLines = 1)
            Text(ltr(w.short), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary, maxLines = 1)
            Text(if (ready) stringResource(R.string.xw_ready) + " · " + (Catalog.network(w.network)?.name ?: w.network) else stringResource(R.string.xw_wait, dateTime(w.opensAt)),
                style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold), color = if (ready) OmColors.Success else OmColors.Warning)
            if (w.provenAt != null) IconLabel(OmIcons.Shield, stringResource(R.string.xw_proven), MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold), OmColors.Blue600)
        }
    }
    FlowRow(Modifier.padding(start = 54.dp), horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        if (ready) SoftAction(stringResource(R.string.action_send), Modifier.testTag("send_" + w.id).moneyButton(), onClick = onSend)
        if (w.provable) SoftAction(stringResource(R.string.xw_prove), Modifier.testTag("prove_" + w.id)) { onProve(w.id) }
        Catalog.addressUrl(w.network, w.address)?.let { u -> SoftAction(stringResource(R.string.xw_check), Modifier.testTag("see_" + w.id)) { openUrl(ctx, u) } }
        SoftAction(stringResource(R.string.xw_rm), Modifier.testTag("remove_" + w.id), danger = true, onClick = onRemove)
    }
}

/* the rules in force, as the server gives them for this person */
@Composable
private fun RulesCard(r: VaultRules) = FormCard(stringResource(R.string.xw_rules), Modifier.testTag("wallet_rules")) {
    val l = buildList {
        if (!r.free && r.memberOnly) add(OmIcons.User to stringResource(R.string.xw_r1))
        if (!r.free && r.waitHours > 0) add(OmIcons.Activity to stringResource(R.string.xw_r2, r.waitHours.toString()))
        add(OmIcons.Lock to stringResource(R.string.xw_r3)); add(OmIcons.Shield to stringResource(R.string.xw_r4))
    }
    Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
        l.forEach { (icon, text) -> Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) { OmIcon(icon, null, tint = OmColors.InkSecondary, size = 22.dp); Text(text, style = MaterialTheme.typography.bodyMedium, color = OmColors.Ink) } }
    }
}

/* ============================== a new one ============================== */
data class WalletNewUiState(val busy: Boolean = false, val problem: String? = null, val saved: Boolean = false)

class WalletNewViewModel(private val g: OmGraph) : ViewModel() {
    private val _s = MutableStateFlow(WalletNewUiState())
    val state: StateFlow<WalletNewUiState> = _s.asStateFlow()
    fun save(network: String, address: String, label: String, memo: String?, grant: String) {
        if (_s.value.busy) return; _s.update { it.copy(busy = true, problem = null) }
        viewModelScope.launch {
            try { g.extWallets.add(network, address, label, memo, grant); _s.update { it.copy(busy = false, saved = true) } }
            catch (e: ApiException) { _s.update { it.copy(busy = false, problem = e.code) } }
        }
    }
    fun clear() { _s.update { it.copy(problem = null) } }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun WalletNewScreen(startNetwork: String?, startAddress: String?, onBack: () -> Unit) {
    val vm = omViewModel { WalletNewViewModel(it) }
    val s by vm.state.collectAsStateWithLifecycle()
    var network by rememberSaveable { mutableStateOf(startNetwork) }
    var address by rememberSaveable { mutableStateOf(startAddress.orEmpty()) }
    var memo by rememberSaveable { mutableStateOf("") }
    var name by rememberSaveable { mutableStateOf("") }
    var tried by rememberSaveable { mutableStateOf(false) }
    var pin by remember { mutableStateOf(false) }
    val notices = LocalNotices.current; val haptics = rememberOmHaptics(); val added = stringResource(R.string.xw_added)
    LaunchedEffect(s.saved) { if (s.saved) { haptics.confirm(); notices.say(added); onBack() } }
    val n = Catalog.network(network); val addressOk = network?.let { Validation.addressOk(it, address) } == true; val nameOk = name.trim().length >= 2

    OmPage(stringResource(R.string.xw_add), onBack, tag = "wallet_new") {
        item(key = "net") {
            FormCard(stringResource(R.string.detail_network)) {
                Tiles(Catalog.outNetworks.map { x -> Tile(x.id, x.std) { NetworkLogo(x.id, 34.dp) } }, network, columns = 4) { network = it; vm.clear() }
                if (tried && network == null) FieldError(stringResource(R.string.xw_e_net))
            }
        }
        item(key = "form") {
            FormCard {
                OmTextField(address, { address = it.trim(); vm.clear() }, stringResource(R.string.wd_address), "wallet_address", hint = stringResource(R.string.f_paste_addr), ltr = true,
                    error = if ((tried || address.length > 6) && !addressOk && n != null) stringResource(R.string.e_address, n.name) else null, trailing = { PasteAction { address = it.trim(); vm.clear() } })
                if (n?.memo == true) OmTextField(memo, { memo = it.filter(Char::isDigit).take(10) }, stringResource(R.string.wd_memo), "wallet_memo", keyboard = KeyboardType.Number, ltr = true)
                Column {
                    FieldLabel(stringResource(R.string.xw_name))
                    FlowRow(Modifier.padding(bottom = 10.dp), horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        COLD_WALLETS.forEach { (label, logo) -> Pick(label, Modifier.testTag("cold_$label"), on = name == label, lead = { Image(painterResource(logo), null, Modifier.size(22.dp).clip(RoundedCornerShape(6.dp))) }) { name = label; vm.clear() } }
                    }
                    OmTextField(name, { name = it.take(40); vm.clear() }, "", "wallet_name", hint = stringResource(R.string.xw_name_ph), error = if (tried && !nameOk) stringResource(R.string.xw_e_name) else null)
                }
                FieldError(s.problem?.let { errorText(it) })
            }
        }
        item(key = "go") {
            OmPrimaryButton(stringResource(R.string.xw_save), Side.testTag("wallet_save"), loading = s.busy, icon = OmIcons.Lock) { tried = true; if (network != null && addressOk && nameOk) pin = true }
        }
    }
    if (pin) PinSheet(onGranted = { grant -> pin = false; network?.let { vm.save(it, address, name, memo.takeIf { n?.memo == true }, grant) } }, onDismiss = { pin = false })
}

/* ============================== the proof ============================== */
data class ProofUiState(val wallet: ExtWallet? = null, val text: String? = null, val failed: String? = null, val busy: Boolean = false, val problem: String? = null, val proved: Boolean = false)

class ProofViewModel(private val g: OmGraph, private val id: String) : ViewModel() {
    private val _s = MutableStateFlow(ProofUiState())
    val state: StateFlow<ProofUiState> = _s.asStateFlow()
    init { load() }
    fun load() = viewModelScope.launch {
        _s.update { it.copy(failed = null) }
        try { val w = _s.value.wallet ?: g.extWallets.list().firstOrNull { it.id == id }; val t = g.extWallets.challenge(id); _s.update { it.copy(wallet = w, text = t) } } catch (e: ApiException) { _s.update { it.copy(failed = e.code) } }
    }
    fun clear() { _s.update { it.copy(problem = null) } }
    fun prove(signature: String) {
        val s = _s.value; if (s.busy || s.text == null) return
        if (signature.isBlank()) { _s.update { it.copy(problem = "sig") }; return }
        _s.update { it.copy(busy = true, problem = null) }
        viewModelScope.launch {
            val no = try { g.extWallets.prove(id, signature) } catch (e: ApiException) { e.code }
            _s.update { it.copy(busy = false, proved = no == null, problem = no, text = if (no == "proof_expired") null else it.text) }
            if (no == "proof_expired") load()                        /* the hour is over: a new text to sign */
        }
    }
}

@Composable
fun WalletProofScreen(id: String, onBack: () -> Unit) {
    val vm = omViewModel { ProofViewModel(it, id) }
    val s by vm.state.collectAsStateWithLifecycle()
    var signature by rememberSaveable { mutableStateOf("") }
    val notices = LocalNotices.current; val haptics = rememberOmHaptics(); val proven = stringResource(R.string.xw_proven); val clipboard = LocalClipboardManager.current
    LaunchedEffect(s.proved) { if (s.proved) { haptics.confirm(); notices.say(proven); onBack() } }
    OmPage(stringResource(R.string.xw_p_t), onBack, tag = "wallet_proof") {
        item(key = "text") {
            FormCard {
                s.wallet?.let { w ->
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        NetworkLogo(w.network, 42.dp)
                        Column { Text(w.label, style = MaterialTheme.typography.titleSmall, color = OmColors.Ink, maxLines = 1); Text(ltr(w.short), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary) }
                    }
                }
                val t = s.text
                if (t != null) {
                    FieldLabel(stringResource(R.string.xw_p_msg))
                    SelectionContainer { Text(ltr(t), Modifier.fillMaxWidth().testTag("proof_text"), style = MaterialTheme.typography.bodyMedium, color = OmColors.Ink) }
                    SoftAction(stringResource(R.string.xw_copy), Modifier.testTag("proof_copy")) { clipboard.setText(AnnotatedString(t)); haptics.tap() }
                } else if (s.failed != null) ErrorState(loadError(s.failed), stringResource(R.string.retry)) { vm.load() } else SkeletonRows(1)
            }
        }
        item(key = "sig") {
            FormCard {
                OmTextField(signature, { signature = it.take(400); vm.clear() }, stringResource(R.string.xw_p_sig), "proof_sig", lines = 3, ltr = true, hint = stringResource(R.string.xw_p_ph),
                    error = s.problem?.let { if (it == "sig") stringResource(R.string.xw_e_sig) else errorText(it) }, trailing = { PasteAction { signature = it.trim(); vm.clear() } })
            }
        }
        item(key = "go") { OmPrimaryButton(stringResource(R.string.xw_p_go), Side.testTag("proof_go"), loading = s.busy, icon = OmIcons.Shield) { vm.prove(signature) } }
    }
}
