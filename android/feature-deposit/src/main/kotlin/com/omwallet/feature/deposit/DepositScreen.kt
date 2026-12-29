package com.omwallet.feature.deposit

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import androidx.compose.animation.Crossfade
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import com.omwallet.core.data.Catalog
import com.omwallet.core.data.MoneyRepository
import com.omwallet.core.data.OmGraph
import com.omwallet.core.design.AssetLogo
import com.omwallet.core.design.EmptyState
import com.omwallet.core.design.ErrorState
import com.omwallet.core.design.NetworkLogo
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmPrimaryButton
import com.omwallet.core.design.OmSecondaryButton
import com.omwallet.core.design.SkeletonRows
import com.omwallet.core.design.rememberOmHaptics
import com.omwallet.core.network.ApiException
import com.omwallet.core.ui.FormCard
import com.omwallet.core.ui.OmPage
import com.omwallet.core.ui.R
import com.omwallet.core.ui.SoftBand
import com.omwallet.core.ui.Tile
import com.omwallet.core.ui.Tiles
import com.omwallet.core.ui.errorText
import com.omwallet.core.ui.omViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

/* Deposit: asset → network → the address the SERVER gives for this account (created by the server on the first request).
   No address is ever generated on the device; if the server has none the screen says exactly that. */
sealed interface AddressState {
    data object Idle : AddressState
    data object Loading : AddressState
    data class Ready(val address: String) : AddressState
    data object Unavailable : AddressState
    data class Failed(val code: String) : AddressState
}
data class DepositUiState(val asset: String? = null, val network: String? = null, val address: AddressState = AddressState.Idle)

class DepositViewModel(private val g: OmGraph, initialAsset: String?) : ViewModel() {
    private val _s = MutableStateFlow(DepositUiState(asset = initialAsset?.takeIf { Catalog.asset(it)?.nets?.isNotEmpty() == true }))
    val state: StateFlow<DepositUiState> = _s.asStateFlow()
    init { _s.value.asset?.let { a -> Catalog.asset(a)?.nets?.singleOrNull()?.let { pickNetwork(it) } } }
    fun pickAsset(a: String?) { _s.value = DepositUiState(asset = a); Catalog.asset(a)?.nets?.singleOrNull()?.let { pickNetwork(it) } }
    fun pickNetwork(n: String?) {
        val a = _s.value.asset ?: return
        _s.value = _s.value.copy(network = n, address = if (n == null) AddressState.Idle else AddressState.Loading)
        if (n == null) return
        viewModelScope.launch {
            val r = try {
                when (val d = g.money.depositAddress(a, n)) { is MoneyRepository.DepositAddress.Ready -> AddressState.Ready(d.address); MoneyRepository.DepositAddress.Invalid -> AddressState.Failed("invalid_address"); else -> AddressState.Unavailable }
            } catch (e: ApiException) { AddressState.Failed(e.code) }
            if (_s.value.network == n) _s.value = _s.value.copy(address = r)
        }
    }
}

/* 16.0.0 — the site's page: the crypto, then the network, then the address, one under the other. What was chosen stays visible and can be changed at any moment. */
@Composable
fun DepositScreen(initialAsset: String?, onBack: () -> Unit) {
    val vm = omViewModel(key = "deposit-$initialAsset") { DepositViewModel(it, initialAsset) }
    val s by vm.state.collectAsStateWithLifecycle()
    val asset = Catalog.asset(s.asset)
    /* the page goes by itself to what the choice has just opened: the networks, then the address */
    val list = androidx.compose.foundation.lazy.rememberLazyListState(); val still = com.omwallet.core.design.LocalOmMotion.current.reduced; val top = with(androidx.compose.ui.platform.LocalDensity.current) { androidx.compose.foundation.layout.WindowInsets.statusBars.getTop(this) + 12.dp.roundToPx() }; val many = (asset?.nets?.size ?: 0) > 1
    androidx.compose.runtime.LaunchedEffect(s.asset, s.network, s.address is AddressState.Ready) {
        val at = if (asset == null || (s.network == null && !many)) return@LaunchedEffect else if (s.network == null || !many) 2 else 3
        if (still) list.scrollToItem(at, -top) else list.animateScrollToItem(at, -top)
    }
    OmPage(stringResource(R.string.deposit_title), onBack, tag = "deposit", state = list) {
        item {
            FormCard(stringResource(R.string.f_choose_crypto)) {
                Tiles(Catalog.assets.filter { it.nets.isNotEmpty() }.map { Tile(it.sym, it.sym, it.name) { AssetLogo(it.sym, 38.dp) } }, s.asset) { vm.pickAsset(it) }
            }
        }
        if (asset != null && asset.nets.size > 1) item(key = "nets") {
            FormCard(stringResource(R.string.deposit_choose_network), Modifier.animateItem()) {
                Tiles(asset.nets.mapNotNull { id -> Catalog.network(id)?.let { n -> Tile(id, n.std, n.name) { NetworkLogo(id, 34.dp) } } }, s.network) { vm.pickNetwork(it) }
            }
        }
        if (asset != null && s.network != null) item(key = "address") { AddressCard(asset.sym, s.network!!, s.address, Modifier.animateItem(), retry = { vm.pickNetwork(s.network) }) }
    }
}

@Composable
private fun AddressCard(sym: String, network: String, st: AddressState, modifier: Modifier, retry: () -> Unit) {
    val n = Catalog.network(network)!!
    val ctx = LocalContext.current
    val haptics = rememberOmHaptics()
    /* the card takes its whole height at once, so that the page can go to it */
    Crossfade(st, modifier, com.omwallet.core.design.OmSprings.fade(220), label = "addr") { state ->
        when (state) {
            AddressState.Idle, AddressState.Loading -> FormCard { SkeletonRows(3) }
            AddressState.Unavailable -> FormCard { EmptyState(stringResource(R.string.deposit_unavailable_t), stringResource(R.string.deposit_unavailable_b, sym, n.name), Modifier.fillMaxWidth()) }
            is AddressState.Failed -> ErrorState(errorText(state.code), stringResource(R.string.retry), Modifier.padding(16.dp), retry)
            is AddressState.Ready -> FormCard {
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    AssetLogo(sym, 34.dp)
                    Text(stringResource(R.string.deposit_address, sym, n.name), style = MaterialTheme.typography.titleMedium, color = OmColors.Ink, modifier = Modifier.weight(1f))
                }
                val matrix = remember(state.address) { com.omwallet.core.ui.qrMatrix(state.address) }
                val qrLabel = stringResource(R.string.deposit_qr_desc, sym, n.name)
                Box(Modifier.fillMaxWidth().padding(vertical = 4.dp), contentAlignment = Alignment.Center) {
                    Box(Modifier.clip(RoundedCornerShape(24.dp)).background(Color.White).border(1.dp, OmColors.Edge, RoundedCornerShape(24.dp)).padding(10.dp)) {
                        com.omwallet.core.ui.QrCode(matrix, Modifier.size(212.dp).testTag("deposit_qr").semantics { contentDescription = qrLabel })
                    }
                }
                /* two even lines rather than a long one and three letters */
                val half = (state.address.length + 1) / 2
                Text(if (state.address.length > 30) state.address.take(half) + "\n" + state.address.drop(half) else state.address, Modifier.fillMaxWidth().testTag("deposit_address"),
                    style = MaterialTheme.typography.titleSmall.copy(textDirection = androidx.compose.ui.text.style.TextDirection.Ltr, lineHeight = androidx.compose.ui.unit.TextUnit(23f, androidx.compose.ui.unit.TextUnitType.Sp)), color = OmColors.Ink, textAlign = TextAlign.Center)
                SoftBand(OmIcons.Warn, stringResource(R.string.deposit_warning, sym, n.name), warn = true)
                /* 15.1.0 — the button itself answers: it turns green and a check is written before « Copied », then it goes back (no toast) */
                val copied = stringResource(R.string.copied)
                var done by remember(state.address) { mutableStateOf(false) }
                androidx.compose.runtime.LaunchedEffect(done) { if (done) { kotlinx.coroutines.delay(1800); done = false } }
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    OmPrimaryButton(stringResource(R.string.copy), Modifier.weight(1f), successText = if (done) copied else null) { copy(ctx, state.address); haptics.confirm(); done = true }
                    OmSecondaryButton(stringResource(R.string.share), Modifier.weight(1f)) {
                        ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, state.address), null).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                    }
                }
            }
        }
    }
}

private fun copy(ctx: Context, text: String) {
    (ctx.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager).setPrimaryClip(ClipData.newPlainText("address", text))
}
