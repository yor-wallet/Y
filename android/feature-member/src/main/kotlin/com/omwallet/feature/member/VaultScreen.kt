package com.omwallet.feature.member

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.background
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import com.omwallet.core.data.Catalog
import com.omwallet.core.data.Fmt
import com.omwallet.core.data.OmGraph
import com.omwallet.core.data.Validation
import com.omwallet.core.data.VaultContent
import com.omwallet.core.design.AssetLogo
import com.omwallet.core.design.ErrorState
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmPrimaryButton
import com.omwallet.core.design.SkeletonRows
import com.omwallet.core.design.rememberOmHaptics
import com.omwallet.core.network.ApiException
import com.omwallet.core.ui.AmountField
import com.omwallet.core.ui.CardRows
import com.omwallet.core.ui.FormCard
import com.omwallet.core.ui.LocalNotices
import com.omwallet.core.ui.OmPage
import com.omwallet.core.ui.R
import com.omwallet.core.ui.SoftAction
import com.omwallet.core.ui.SoftBand
import com.omwallet.core.ui.Tabs
import com.omwallet.core.ui.Tile
import com.omwallet.core.ui.Tiles
import com.omwallet.core.ui.dateTime
import com.omwallet.core.ui.loadError
import com.omwallet.core.ui.ltr
import com.omwallet.core.ui.omViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.math.BigDecimal
import java.math.RoundingMode

/* one crypto on one network, and all that can be moved of it */
data class VaultOption(val asset: String, val network: String, val max: BigDecimal) { val id get() = "$asset|$network" }
data class VaultDone(val into: Boolean, val amount: BigDecimal, val asset: String)
data class VaultUiState(
    val vault: VaultContent? = null, val failed: String? = null, val free: List<VaultOption> = emptyList(), val into: Boolean = true, val pick: String? = null, val amount: String = "",
    val problem: String? = null, val busy: Boolean = false, val hidden: Boolean = false, val done: VaultDone? = null,
) {
    val options: List<VaultOption> get() = if (into) free else vault?.items.orEmpty().map { VaultOption(it.asset, it.network, it.amount) }
    val current: VaultOption? get() = options.firstOrNull { it.id == pick } ?: options.firstOrNull()
}

class VaultViewModel(private val g: OmGraph) : ViewModel() {
    private val _s = MutableStateFlow(VaultUiState())
    val state: StateFlow<VaultUiState> = _s.asStateFlow()
    /* the operation being written: the same key as long as nothing changes, so a request sent again after a cut is counted once */
    private var key: String? = null

    init {
        /* eight decimals, as the server keeps them */
        viewModelScope.launch { g.wallet.state.collect { w -> _s.update { it.copy(free = w.positions.flatMap { p -> p.networks }.filter { h -> h.available > 0 && h.network != null }
            .map { h -> VaultOption(h.asset, h.network!!, BigDecimal.valueOf(h.available).setScale(8, RoundingMode.DOWN).stripTrailingZeros()) }.filter { o -> o.max.signum() > 0 }) } } }
        viewModelScope.launch { g.prefs.prefs.collect { p -> _s.update { it.copy(hidden = p.hideBalance) } } }
        load()
    }
    fun load() = viewModelScope.launch { read() }
    private suspend fun read() {
        _s.update { it.copy(failed = null) }
        try { val v = g.vault.list(); _s.update { it.copy(vault = v) } } catch (e: ApiException) { _s.update { it.copy(failed = e.code) } }
    }
    private fun edit(change: (VaultUiState) -> VaultUiState) { key = null; _s.update { change(it).copy(problem = null) } }
    fun direction(into: Boolean) = edit { it.copy(into = into, pick = null, amount = "") }
    fun pick(id: String) = edit { it.copy(pick = id, amount = "") }
    fun take(id: String) = edit { it.copy(into = false, pick = id, amount = "") }
    fun type(v: String) = edit { it.copy(amount = v) }
    fun max() = edit { it.copy(amount = it.current?.max?.toPlainString().orEmpty()) }
    fun seen() { _s.update { it.copy(done = null) } }

    fun go() {
        val s = _s.value; val o = s.current ?: return; if (s.busy) return
        val a = Validation.parseAmount(s.amount, 8)
        if (a == null) { _s.update { it.copy(problem = "invalid_amount") }; return }
        if (a > o.max) { _s.update { it.copy(problem = if (s.into) "insufficient_balance" else "insufficient_vault") }; return }
        val k = key ?: g.money.newIdempotencyKey().also { key = it }
        _s.update { it.copy(busy = true, problem = null) }
        viewModelScope.launch {
            try {
                g.vault.move(o.asset, o.network, a, s.into, k); key = null
                _s.update { it.copy(busy = false, amount = "", done = VaultDone(s.into, a, o.asset)) }
                read(); g.auth.userId?.let { g.wallet.refresh(it) }
            } catch (e: ApiException) {
                val unsure = e.uncertain || e.http >= 500; if (!unsure) key = null
                _s.update { it.copy(busy = false, problem = if (unsure) "uncertain" else e.code) }
            }
        }
    }
}

@Composable
private fun problemText(code: String?): String? = when (code) {
    null, "uncertain" -> null
    "invalid_amount" -> stringResource(R.string.e_vault_amount); "insufficient_balance" -> stringResource(R.string.e_vault_balance); "insufficient_vault" -> stringResource(R.string.e_vault_held)
    "vault_disabled" -> stringResource(R.string.e_vault_off); "wallet_missing" -> stringResource(R.string.e_vault_wallet); else -> stringResource(R.string.e_vault_unknown)
}

/* 16.0.0 — « Crypto vault », the site's page: put a part of a balance aside, take it back, see what is there and the last moves. */
@Composable
fun VaultScreen(onBack: () -> Unit) {
    val vm = omViewModel { VaultViewModel(it) }
    val s by vm.state.collectAsStateWithLifecycle()
    val notices = LocalNotices.current; val haptics = rememberOmHaptics()
    val said = s.done?.let { stringResource(if (it.into) R.string.vault_done_in else R.string.vault_done_out, Fmt.exact(it.amount), it.asset) }
    LaunchedEffect(s.done) { if (said != null) { haptics.confirm(); notices.say(said); vm.seen() } }
    fun qty(v: BigDecimal, asset: String) = if (s.hidden) "••••" else ltr(Fmt.exact(v, asset))
    fun net(id: String) = Catalog.network(id)?.name ?: id
    val v = s.vault

    OmPage(stringResource(R.string.vault_t), onBack, tag = "vault") {
        when {
            v == null && s.failed != null -> item { ErrorState(loadError(s.failed), stringResource(R.string.retry), Modifier.padding(16.dp)) { vm.load() } }
            v == null -> item { FormCard { SkeletonRows(4) } }
            else -> {
                if (!v.enabled) item(key = "off") { SoftBand(OmIcons.Lock, stringResource(R.string.e_vault_off), Modifier.padding(horizontal = 16.dp), warn = true) }
                else item(key = "form") {
                    FormCard {
                        Tabs(listOf(stringResource(R.string.vault_in), stringResource(R.string.vault_out)), if (s.into) 0 else 1, inset = 0.dp) { vm.direction(it == 0) }
                        val o = s.current
                        if (o == null) Text(stringResource(if (s.into) R.string.vault_no_avail else R.string.vault_no_vault), Modifier.fillMaxWidth().padding(vertical = 18.dp), style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary, textAlign = TextAlign.Center)
                        else {
                            Tiles(s.options.map { x -> Tile(x.id, x.asset, net(x.network)) { AssetLogo(x.asset, 38.dp) } }, o.id) { if (it != o.id) vm.pick(it) }
                            AmountField(s.amount, vm::type, stringResource(R.string.f_amount), o.asset, "vault_amount", error = problemText(s.problem), onMax = vm::max)
                            Text(stringResource(if (s.into) R.string.wd_available else R.string.vault_held, qty(o.max, o.asset)), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary)
                            if (s.problem == "uncertain") SoftBand(OmIcons.Warn, stringResource(R.string.e_vault_uncertain), warn = true)
                            OmPrimaryButton(stringResource(if (s.into) R.string.vault_go_in else R.string.vault_go_out), Modifier.testTag("vault_go"), loading = s.busy, icon = OmIcons.Lock) { vm.go() }
                        }
                    }
                }
                item(key = "mine") {
                    FormCard(stringResource(R.string.vault_mine)) {
                        if (v.items.isEmpty()) Column(Modifier.fillMaxWidth().padding(vertical = 12.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) {
                            Mark(OmIcons.Lock, 56); Text(stringResource(R.string.vault_empty), style = MaterialTheme.typography.titleSmall, color = OmColors.Ink)
                        } else CardRows(v.items, { it.asset + "|" + it.network }, inset = 52.dp) { x ->
                            Row(Modifier.fillMaxWidth().testTag("held_${x.asset}|${x.network}").padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                                AssetLogo(x.asset, 40.dp)
                                Column(Modifier.weight(1f)) {
                                    Text(qty(x.amount, x.asset), style = MaterialTheme.typography.titleSmall, color = OmColors.Ink, maxLines = 1)
                                    Text(net(x.network), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary, maxLines = 1)
                                }
                                if (v.enabled) SoftAction(stringResource(R.string.vault_out), Modifier.testTag("take_${x.asset}|${x.network}")) { vm.take(x.asset + "|" + x.network) }
                            }
                        }
                    }
                }
                item(key = "log") {
                    FormCard(stringResource(R.string.vault_log)) {
                        if (v.log.isEmpty()) Text(stringResource(R.string.vault_log_empty), style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary)
                        else CardRows(v.log, { it.reference ?: it.createdAt }, inset = 52.dp) { m ->
                            Row(Modifier.fillMaxWidth().padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                                Mark(if (m.into) OmIcons.Lock else OmIcons.Deposit, 40)
                                Column(Modifier.weight(1f)) {
                                    Text(stringResource(if (m.into) R.string.vault_in_s else R.string.vault_out), style = MaterialTheme.typography.titleSmall, color = OmColors.Ink, maxLines = 1)
                                    Text(dateTime(m.createdAt), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary, maxLines = 1)
                                }
                                Text(if (s.hidden) "••••" else ltr((if (m.into) "−" else "+") + Fmt.exact(m.amount, m.asset)), style = MaterialTheme.typography.titleSmall, color = if (m.into) OmColors.Ink else OmColors.Success, maxLines = 1)
                            }
                        }
                    }
                }
            }
        }
    }
}

/* a line icon in its soft plate: round for an operation, a rounded square for a place to go to */
@Composable
internal fun Mark(icon: Int, size: Int, tint: androidx.compose.ui.graphics.Color = OmColors.Blue600, square: Boolean = false) =
    Box(Modifier.size(size.dp).clip(if (square) androidx.compose.foundation.shape.RoundedCornerShape(14.dp) else CircleShape).background(OmColors.AccentSoft), contentAlignment = Alignment.Center) { OmIcon(icon, null, tint = tint, size = (size * .46f).dp) }
