package com.omwallet.feature.assets

import androidx.compose.foundation.lazy.LazyRow
import com.omwallet.core.design.IosGroup
import com.omwallet.core.design.IosRow
import com.omwallet.core.ui.MiniSpark
import com.omwallet.core.design.LogoMark

import com.omwallet.core.design.ReferenceTitle

import com.omwallet.core.design.BrandLockup

import androidx.compose.ui.graphics.Color

import androidx.compose.ui.graphics.Brush

import androidx.compose.foundation.lazy.itemsIndexed

import androidx.compose.foundation.border

import androidx.compose.animation.Crossfade
import com.omwallet.core.network.Candle
import androidx.compose.ui.platform.testTag
import androidx.compose.animation.core.updateTransition
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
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
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import com.omwallet.core.data.AssetPosition
import com.omwallet.core.data.Catalog
import com.omwallet.core.data.DisplayCurrency
import com.omwallet.core.data.Fmt
import com.omwallet.core.data.OmGraph
import com.omwallet.core.data.Period
import com.omwallet.core.data.Quote
import com.omwallet.core.data.Tx
import com.omwallet.core.design.AreaChart
import com.omwallet.core.design.AssetLogo
import com.omwallet.core.design.EmptyState
import com.omwallet.core.design.GlassCard
import com.omwallet.core.design.NetworkLogo
import com.omwallet.core.design.OmPullRefresh
import com.omwallet.core.design.holdRefresh
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmPrimaryButton
import com.omwallet.core.design.OmSecondaryButton
import com.omwallet.core.design.OmSprings
import com.omwallet.core.design.LiveText
import com.omwallet.core.design.SkeletonRows
import com.omwallet.core.design.SlidingSegments
import com.omwallet.core.design.rememberCountedValue
import com.omwallet.core.design.rememberLiveTick
import com.omwallet.core.design.pressable
import com.omwallet.core.ui.FeedBadge
import com.omwallet.core.ui.R
import com.omwallet.core.ui.TxDetailSheet
import com.omwallet.core.ui.TxItem
import com.omwallet.core.ui.Tabs
import com.omwallet.core.ui.money
import com.omwallet.core.ui.omViewModel
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

/* ======================= ASSETS LIST ======================= */
data class AssetLine(val position: AssetPosition, val quote: Quote?) { val usd get() = quote?.price?.let { it * position.balance } }
data class AssetsUiState(val lines: List<AssetLine> = emptyList(), val loading: Boolean = true, val hidden: Boolean = false, val currency: DisplayCurrency = DisplayCurrency.USD)

class AssetsViewModel(g: OmGraph) : ViewModel() {
    val state: StateFlow<AssetsUiState> = combine(g.wallet.state, g.market.state, g.prefs.prefs) { w, m, p ->
        AssetsUiState(w.positions.map { AssetLine(it, m.quotes[it.asset]) }.sortedByDescending { it.usd ?: -1.0 }, w.loading && w.syncedAt == 0L, p.hideBalance, p.currency)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), AssetsUiState())
}

@Composable
fun AssetsScreen(onAsset: (String) -> Unit, onDeposit: () -> Unit, onSend: () -> Unit, onVault: () -> Unit, onWallets: () -> Unit, contentPadding: PaddingValues) {
    val vm = omViewModel { AssetsViewModel(it) }
    val s by vm.state.collectAsStateWithLifecycle()
    /* 14.7.0 — « Your wallet » and « My Assets » of the owner's reference image, with the real content: the balance of the crypto held at
       live prices, its 24 h change (from each asset's own 24 h change), the share of each asset, Send / Receive, then one row per asset
       with its real 24 h curve. Receive = the person's own deposit addresses (server). Nothing is invented: unpriced assets are not counted. */
    val priced = s.lines.filter { it.position.balance > 0 && it.usd != null }
    val total = priced.sumOf { it.usd!! }
    val withChange = priced.filter { it.quote?.changePct != null }
    val before = withChange.sumOf { it.usd!! / (1 + it.quote!!.changePct!! / 100) }
    val now = withChange.sumOf { it.usd!! }
    val pct = if (before > 0) (now - before) / before * 100 else null
    LazyColumn(Modifier.fillMaxSize(), contentPadding = contentPadding, verticalArrangement = Arrangement.spacedBy(14.dp)) {
        item {
            Column(Modifier.statusBarsPadding().padding(horizontal = 16.dp, vertical = 8.dp)) {
                ReferenceTitle(stringResource(R.string.wallet_title), end = { LogoMark() })
            }
        }
        item {
            com.omwallet.core.design.FilmCard(Modifier.padding(horizontal = 16.dp).fillMaxWidth().clip(RoundedCornerShape(28.dp))) {
                Column(Modifier.fillMaxWidth().heightIn(min = 172.dp).padding(horizontal = 20.dp, vertical = 20.dp), verticalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterVertically)) {
                    /* the crypto held only (the OMR account is on the home total): labelled as such, never « total balance » */
                    Text(stringResource(R.string.home_holdings), style = MaterialTheme.typography.titleSmall, color = Color(0xE6FFFFFF))
                    Text(if (s.loading) "…" else money(if (priced.isEmpty()) null else total, s.currency, s.hidden), style = MaterialTheme.typography.displaySmall, color = Color.White, maxLines = 1)
                    if (pct != null) {
                        val diff = now - before; val tone = if (diff >= 0) Color(0xFF8DF5CF) else Color(0xFFFFB3C2)
                        Text(Fmt.pct(pct), style = MaterialTheme.typography.labelMedium, color = tone,
                            modifier = Modifier.clip(RoundedCornerShape(50)).background(Color(0x29FFFFFF)).padding(horizontal = 10.dp, vertical = 3.dp))
                        com.omwallet.core.design.IconLabel(if (diff >= 0) OmIcons.Withdraw else OmIcons.Deposit,
                            stringResource(R.string.wallet_change_24h, com.omwallet.core.ui.ltr(money(kotlin.math.abs(diff), s.currency, s.hidden).let { if (diff >= 0) "+$it" else "−$it" })),
                            MaterialTheme.typography.bodyMedium, tone)
                    }
                }
            }
        }
        /* share of each asset in the crypto balance (live prices) */
        if (priced.isNotEmpty() && total > 0) item {
            val share = stringResource(R.string.wallet_alloc)
            LazyRow(contentPadding = PaddingValues(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                items(priced, key = { it.position.asset }) { l ->
                    val v = String.format(java.util.Locale.US, "%.1f%%", l.usd!! / total * 100)
                    Row(
                        Modifier.clip(RoundedCornerShape(50)).border(1.dp, OmColors.Edge, RoundedCornerShape(50)).padding(start = 4.dp, end = 12.dp, top = 4.dp, bottom = 4.dp)
                            .semantics { contentDescription = l.position.asset + " " + v + " " + share },
                        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        AssetLogo(l.position.asset, size = 22.dp)
                        Text(l.position.asset + ": " + v, style = MaterialTheme.typography.labelMedium, color = OmColors.Ink)
                    }
                }
            }
        }
        item {
            Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                OmPrimaryButton(stringResource(R.string.action_send), Modifier.weight(1f), onClick = onSend)
                OmPrimaryButton(stringResource(R.string.action_receive), Modifier.weight(1f), onClick = onDeposit)
            }
        }
        item {
            Row(Modifier.fillMaxWidth().padding(start = 16.dp, end = 16.dp, top = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(stringResource(R.string.wallet_my_assets), style = MaterialTheme.typography.titleLarge, color = OmColors.Ink, modifier = Modifier.weight(1f))
                val add = stringResource(R.string.action_deposit)
                Box(
                    Modifier.size(32.dp).clip(RoundedCornerShape(50)).border(1.5.dp, OmColors.Blue600, RoundedCornerShape(50)).pressable(onClick = onDeposit)
                        .semantics { contentDescription = add },
                    contentAlignment = Alignment.Center,
                ) { OmIcon(OmIcons.Plus, null, tint = OmColors.Blue600, size = 18.dp) }
            }
        }
        if (s.loading) item { SkeletonRows(4, Modifier.padding(horizontal = 20.dp)) }
        else if (s.lines.isEmpty()) item { EmptyState(stringResource(R.string.home_no_holdings_t), stringResource(R.string.home_no_holdings_b), Modifier.padding(16.dp), stringResource(R.string.action_deposit), onDeposit) }
        if (s.lines.isNotEmpty()) item(key = "rows") { GlassCard(Modifier.padding(horizontal = 16.dp), padding = 0.dp) { s.lines.forEachIndexed { i, l -> androidx.compose.runtime.key(l.position.asset) {
            if (i > 0) Box(Modifier.fillMaxWidth().padding(start = 72.dp).height(1.dp).background(OmColors.Hairline))
            val up = (l.quote?.changePct ?: 0.0) >= 0
            Row(
                Modifier.fillMaxWidth().pressable { onAsset(l.position.asset) }.padding(horizontal = 16.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                AssetLogo(l.position.asset, size = 44.dp)
                Column(Modifier.weight(1f)) {
                    Text(Catalog.asset(l.position.asset)?.name ?: l.position.asset, style = MaterialTheme.typography.titleSmall, color = OmColors.Ink, maxLines = 1)
                    Text(Fmt.pct(l.quote?.changePct) + " (24 h)", style = MaterialTheme.typography.bodySmall, color = if (up) OmColors.Success else OmColors.Error)
                    if (l.position.locked > 0) Text(stringResource(R.string.assets_locked) + " " + Fmt.masked(Fmt.num(l.position.locked, l.position.asset), s.hidden), style = MaterialTheme.typography.labelSmall, color = OmColors.Warning, maxLines = 1, overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis)
                }
                MiniSpark(l.position.asset, up)
                Column(horizontalAlignment = Alignment.End, modifier = Modifier.width(104.dp)) {
                    Text(money(l.usd, s.currency, s.hidden), style = MaterialTheme.typography.titleSmall, color = OmColors.Ink, maxLines = 1)
                    Text(Fmt.masked(Fmt.qty(l.position.balance, l.position.asset), s.hidden), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary, maxLines = 1)
                }
            }
        } } } }
        item(key = "doors") { IosGroup {
            IosRow(stringResource(R.string.vault_t), Modifier.testTag("assets_vault"), subtitle = stringResource(R.string.vault_d), icon = OmIcons.Lock, chevron = true, onClick = onVault)
            IosRow(stringResource(R.string.xw_t), Modifier.testTag("assets_wallets"), subtitle = stringResource(R.string.xw_d), icon = OmIcons.Wallet, chevron = true, divider = true, onClick = onWallets)
        } }
    }
}

/** the curve of a period: real candles; [id] changes with each new series, so that only a new series crossfades (not every live price) */
data class Curve(val period: Period = Period.D1, val points: List<Candle> = emptyList(), val id: Int = 0, val loading: Boolean = true, val failed: Boolean = false) {
    /** the live price ends the curve, as long as its last candle is the one being made */
    fun live(price: Double?, now: Long): List<Double> { val v = points.map { it.close }; val last = points.lastOrNull() ?: return v; return if (price != null && price > 0 && now - last.time < period.step * 3 / 2) v.dropLast(1) + price else v }
}

data class DetailUiState(
    val sym: String, val quote: Quote? = null, val position: AssetPosition? = null, val curve: Curve = Curve(), val history: List<Tx> = emptyList(), val hidden: Boolean = false,
    val currency: DisplayCurrency = DisplayCurrency.USD, val mode: com.omwallet.core.data.FeedMode = com.omwallet.core.data.FeedMode.Idle, val lastSync: Long = 0,
    val fees: Map<String, Double> = emptyMap(),
)

class AssetDetailViewModel(private val g: OmGraph, private val sym: String) : ViewModel() {
    private val chart = MutableStateFlow(Curve())
    private val fees = MutableStateFlow<Map<String, Double>>(emptyMap())
    val state: StateFlow<DetailUiState> = combine(g.wallet.state, g.market.state, g.prefs.prefs, chart, fees) { w, m, p, c, f ->
        DetailUiState(sym, m.quotes[sym], w.positions.firstOrNull { it.asset == sym }, c,
            w.transactions.filter { it.asset.equals(sym, true) }, p.hideBalance, p.currency, m.mode, m.lastSync, f)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), DetailUiState(sym))
    private var job: Job? = null

    init {
        load(Period.D1)
        viewModelScope.launch { runCatching { g.money.cryptoOverview() }.onSuccess { o -> fees.value = o.networks.filter { it.asset == sym }.associate { it.network to it.fee } } }
    }
    /** pull to refresh: the price AND the curve of the chosen period are really read again */
    suspend fun reload() {
        g.market.refreshNow()
        val p = chart.value.period
        runCatching { g.market.history(sym, p) }.onSuccess { if (it.size > 1 && chart.value.period == p) chart.value = chart.value.copy(points = it, loading = false, failed = false) }
    }
    fun load(p: Period) {
        job?.cancel()
        chart.value = chart.value.copy(period = p, loading = true)                  /* the previous curve stays until the new one is there */
        job = viewModelScope.launch {
            val r = runCatching { g.market.history(sym, p) }.getOrDefault(emptyList())
            chart.value = Curve(p, if (r.size > 1) r else emptyList(), chart.value.id + 1, loading = false, failed = r.size < 2)
        }
    }
}

@OptIn(androidx.compose.animation.ExperimentalAnimationApi::class)
@Composable
fun AssetDetailScreen(sym: String, onBack: () -> Unit, onDeposit: (String) -> Unit, onWithdraw: (String) -> Unit, onSend: (String) -> Unit) {
    val vm = omViewModel(key = "asset-$sym") { AssetDetailViewModel(it, sym) }
    val s by vm.state.collectAsStateWithLifecycle()
    var tab by rememberSaveable { mutableStateOf(0) }
    var detail by remember { mutableStateOf<Tx?>(null) }
    val asset = Catalog.asset(sym)
    /* 15.1.0 — a finger on the curve shows that point's price in the header (and its change since the start of the period); a live price rolls to its
       new value and flashes green / red for the direction of the move */
    var scrub by remember { mutableStateOf<Int?>(null) }
    LaunchedEffect(s.curve.id) { scrub = null }
    val scope = androidx.compose.runtime.rememberCoroutineScope()
    var refreshing by remember { mutableStateOf(false) }
    val live = s.quote?.price
    val rolled = rememberCountedValue(live, resetKey = s.currency, ms = 450)
    val curve = remember(s.curve, live) { s.curve.live(live, System.currentTimeMillis()) }
    val scrubbed = scrub?.let(curve::getOrNull)
    val priceTick = rememberLiveTick(live, Fmt.money(live, s.currency))
    OmPullRefresh(refreshing, { scope.launch { refreshing = true; try { holdRefresh { vm.reload() } } finally { refreshing = false } } }) {
    LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 32.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        item {
            com.omwallet.core.design.RefHeader(asset?.name ?: sym, onBack, stringResource(R.string.back), trailing = { AssetLogo(sym, 46.dp) }, below = { FeedBadge(s.mode, s.lastSync) })
        }
        item {
            Column(Modifier.padding(horizontal = 20.dp)) {
                LiveText(Fmt.money(scrubbed ?: rolled, s.currency), priceTick, style = MaterialTheme.typography.displaySmall)
                val ch = if (scrubbed != null && curve.first() > 0) (scrubbed / curve.first() - 1) * 100 else s.quote?.changePct
                val said = scrub?.let(s.curve.points::getOrNull)?.time?.let { com.omwallet.core.ui.chart.chartTime(it, s.curve.period.step, androidx.compose.ui.platform.LocalConfiguration.current.locales[0]) } ?: "24 h"
                Text(Fmt.pct(ch) + " · " + said, Modifier.testTag("asset_change"), style = MaterialTheme.typography.labelLarge, color = if (ch == null) OmColors.InkSecondary else if (ch >= 0) OmColors.Success else OmColors.Error)
                if (s.quote?.derived == true) Text(stringResource(R.string.usdt_derived), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary)
            }
        }
        item { Tabs(listOf(stringResource(R.string.tab_overview), stringResource(R.string.tab_history), stringResource(R.string.tab_networks)), tab) { tab = it } }
        when (tab) {
            0 -> {
                item {
                    GlassCard(Modifier.padding(horizontal = 16.dp)) {
                        /* periods switch with a crossfade; the previous curve stays until the new one is ready (no blank frame); a live price only moves its end */
                        updateTransition(s.curve to curve, label = "chart").Crossfade(animationSpec = OmSprings.fade(220), contentKey = { (c, v) -> Triple(c.id, v.isEmpty(), c.failed) }) { (c, values) ->
                            Box(Modifier.fillMaxWidth().height(196.dp), contentAlignment = Alignment.Center) {
                                when {
                                    values.size > 1 -> AreaChart(values, Modifier.fillMaxSize().testTag("asset_chart"), if (values.last() >= values.first()) OmColors.Success else OmColors.Error, dot = true, onScrub = { scrub = it })
                                    c.loading -> SkeletonRows(2)
                                    else -> Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) { Text(stringResource(R.string.ch_none), style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary); OmSecondaryButton(stringResource(R.string.retry)) { vm.load(c.period) } }
                                }
                            }
                        }
                        val periods = listOf(Period.D1 to R.string.period_d1, Period.W1 to R.string.period_w1, Period.M1 to R.string.period_m1, Period.Y1 to R.string.period_y1)
                        SlidingSegments(periods.map { stringResource(it.second) }, periods.indexOfFirst { it.first == s.curve.period }.coerceAtLeast(0), { vm.load(periods[it].first) }, Modifier.fillMaxWidth().padding(top = 8.dp), spread = true)
                    }
                }
                item {
                    GlassCard(Modifier.padding(horizontal = 16.dp)) {
                        Stat(stringResource(R.string.stat_high), Fmt.money(s.quote?.high?.takeIf { it > 0 }, s.currency))
                        Stat(stringResource(R.string.stat_low), Fmt.money(s.quote?.low?.takeIf { it > 0 }, s.currency))
                        Stat(stringResource(R.string.stat_volume), Fmt.money(s.quote?.quoteVolume?.takeIf { it > 0 }, s.currency))
                    }
                }
                item {
                    GlassCard(Modifier.padding(horizontal = 16.dp)) {
                        Text(stringResource(R.string.your_position), style = MaterialTheme.typography.titleSmall, color = OmColors.Ink)
                        val bal = s.position?.balance ?: 0.0
                        Text(Fmt.masked(Fmt.qty(bal, sym), s.hidden), style = MaterialTheme.typography.headlineSmall, color = OmColors.Ink)
                        Text(money(s.quote?.price?.let { it * bal }, s.currency, s.hidden), style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary)
                        if ((s.position?.locked ?: 0.0) > 0) Text(stringResource(R.string.assets_locked) + " " + Fmt.masked(Fmt.qty(s.position!!.locked, sym), s.hidden), style = MaterialTheme.typography.bodySmall, color = OmColors.Warning)
                    }
                }
                if (asset != null && asset.nets.isNotEmpty()) item {
                    Row(Modifier.padding(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        OmPrimaryButton(stringResource(R.string.action_deposit), Modifier.weight(1f)) { onDeposit(sym) }
                        OmSecondaryButton(stringResource(R.string.action_withdraw), Modifier.weight(1f)) { onWithdraw(sym) }
                        OmSecondaryButton(stringResource(R.string.action_send), Modifier.weight(1f)) { onSend(sym) }
                    }
                }
            }
            1 -> {
                if (s.history.isEmpty()) item { EmptyState(stringResource(R.string.home_no_activity_t), stringResource(R.string.home_no_activity_b), Modifier.padding(16.dp)) }
                if (s.history.isNotEmpty()) item(key = "history") { GlassCard(Modifier.padding(horizontal = 16.dp), padding = 0.dp) { s.history.forEachIndexed { i, t -> androidx.compose.runtime.key(t.id) {
                    if (i > 0) Box(Modifier.fillMaxWidth().padding(start = 68.dp).height(1.dp).background(OmColors.Hairline))
                    TxItem(t, s.hidden, { detail = t }, inset = 16.dp)
                } } } }
            }
            else -> {
                if (asset == null || asset.nets.isEmpty()) item { EmptyState(stringResource(R.string.net_none_t), stringResource(R.string.net_none_b), Modifier.padding(16.dp)) }
                if (!asset?.nets.isNullOrEmpty()) item(key = "networks") { GlassCard(Modifier.padding(horizontal = 16.dp), padding = 0.dp) { asset!!.nets.mapNotNull(Catalog::network).forEachIndexed { i, n ->
                    val id = n.id; if (i > 0) Box(Modifier.fillMaxWidth().padding(start = 64.dp).height(1.dp).background(OmColors.Hairline))
                    Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        NetworkLogo(id, 36.dp)
                        Column(Modifier.weight(1f)) {
                            Text(n.name, style = MaterialTheme.typography.titleSmall, color = OmColors.Ink)
                            Text(stringResource(R.string.net_standard, n.std), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary)
                        }
                        s.fees[id]?.let { Text(stringResource(R.string.net_withdraw_fee, com.omwallet.core.ui.ltr(Fmt.qty(it, sym))), style = MaterialTheme.typography.labelMedium, color = OmColors.InkSecondary) }
                    }
                } } }
            }
        }
    }
    }
    detail?.let { TxDetailSheet(it, s.hidden) { detail = null } }
}

@Composable
private fun Stat(label: String, value: String) {
    Row(Modifier.fillMaxWidth().padding(vertical = 2.dp), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary)
        Text(value, style = MaterialTheme.typography.bodyMedium, color = OmColors.Ink)
    }
}

