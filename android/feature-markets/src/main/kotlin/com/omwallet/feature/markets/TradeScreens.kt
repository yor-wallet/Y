package com.omwallet.feature.markets

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.requiredSize
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex
import com.omwallet.core.design.ChevronDown
import com.omwallet.core.ui.FormCard
import com.omwallet.core.ui.Line
import com.omwallet.core.ui.Lines
import com.omwallet.core.ui.SoftBand
import com.omwallet.core.ui.amountStyle
import com.omwallet.core.ui.ltr
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import com.omwallet.core.data.FeedMode
import com.omwallet.core.data.Fmt
import com.omwallet.core.data.MoneyRepository
import com.omwallet.core.data.OmGraph
import com.omwallet.core.design.AssetLogo
import com.omwallet.core.design.ChipTone
import com.omwallet.core.design.GlassCard
import com.omwallet.core.design.LocalOmMotion
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmPrimaryButton
import com.omwallet.core.design.OmSecondaryButton
import com.omwallet.core.design.OmSheet
import com.omwallet.core.design.OmSprings
import com.omwallet.core.design.RefHeader
import com.omwallet.core.design.StatusChip
import com.omwallet.core.design.StatusSteps
import com.omwallet.core.design.cascade
import com.omwallet.core.design.StepState
import com.omwallet.core.design.pressable
import com.omwallet.core.network.ApiException
import com.omwallet.core.network.Book
import com.omwallet.core.network.MarketTrade
import com.omwallet.core.network.Ohlc
import com.omwallet.core.network.PairEvent
import com.omwallet.core.ui.FeedBadge
import com.omwallet.core.ui.LocalMoneyGate
import com.omwallet.core.ui.moneyButton
import com.omwallet.core.ui.PinSheet
import com.omwallet.core.design.FitText
import androidx.compose.foundation.shape.CircleShape
import com.omwallet.core.data.Catalog
import com.omwallet.core.ui.R
import com.omwallet.core.ui.errorText
import com.omwallet.core.ui.omGraph
import com.omwallet.core.ui.omViewModel
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.flow.first
import com.omwallet.core.data.Candles
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.math.BigDecimal
import java.math.RoundingMode
import java.util.Locale

/* ============================================================
   OM Wallet 14.5 — SPOT · SWAP (Android)
   Live market: Binance public stream for the selected pair (order book, market trades, current candle) with its state always shown.
   REAL execution, same rules as every money movement: the server fixes the price (crypto-swap, 30 s), swap_execute (PIN) holds the amount
   paid and records the operation IN PROGRESS; only the administrator's confirmation credits the crypto bought. Spot = market order
   against USDT; limit orders are not offered (no button that would not really execute).
   ============================================================ */
object Trade {
    val SUP = listOf("BTC", "ETH", "USDT", "USDC", "BNB", "SOL", "XRP", "LTC")
    val PAIRS = listOf("BTC", "ETH", "BNB", "SOL", "XRP", "LTC", "USDC")
    val SRV_NETS = mapOf("BTC" to listOf("bitcoin"), "ETH" to listOf("ethereum"), "USDT" to listOf("tron", "ethereum", "bsc", "polygon"),
        "USDC" to listOf("ethereum", "bsc", "polygon", "solana"), "BNB" to listOf("bsc"), "SOL" to listOf("solana"), "XRP" to listOf("xrp"), "LTC" to listOf("litecoin"))
    val DEF_NET = mapOf("BTC" to "bitcoin", "ETH" to "ethereum", "USDT" to "tron", "USDC" to "ethereum", "BNB" to "bsc", "SOL" to "solana", "XRP" to "xrp", "LTC" to "litecoin")
    val TFS = linkedMapOf("1m" to "1m", "15m" to "15m", "1H" to "1h", "4H" to "4h", "1D" to "1d", "1W" to "1w")
    val BAR = mapOf("1m" to 60_000L, "15m" to 900_000L, "1H" to 3_600_000L, "4H" to 14_400_000L, "1D" to 86_400_000L, "1W" to 604_800_000L)
    const val BARS = 300
    /** how long the server keeps a price */
    const val QUOTE_MS = 30_000L
    /* the live market reaches the screen at most every FEED_MS (same rhythm as the web app) */
    const val FEED_MS = 200L
    fun price(v: Double?): String = if (v == null || v <= 0) "—" else {
        val dp = when { v >= 1000 -> 2; v >= 10 -> 3; v >= 1 -> 4; v >= 0.01 -> 5; else -> 8 }
        String.format(Locale.US, "%,.${dp}f", v)
    }
    fun qty(v: Double): String = String.format(Locale.US, if (v >= 1000) "%,.2f" else if (v >= 1) "%.4f" else "%.6f", v).trimEnd('0').trimEnd('.')
    fun cut8(v: Double): BigDecimal = BigDecimal.valueOf(v).setScale(8, RoundingMode.DOWN).stripTrailingZeros()
    /* « 1 BTC = 96,972 USDT » rather than « 1 USDT = 0.00001 BTC » */
    fun rate(fa: String, ta: String, p: Double, approx: Boolean): String = if (p <= 0) "—" else if (p >= 1) "1 $fa ${if (approx) "≈" else "="} ${price(p)} $ta" else "1 $ta ${if (approx) "≈" else "="} ${price(1 / p)} $fa"
}

/* ---------- shared state: balances, quote, result ---------- */
data class Leg(val asset: String, val network: String, val available: Double)
sealed interface TradeStep {
    data object Form : TradeStep
    data class Review(val q: MoneyRepository.SwapQuote) : TradeStep
    data object Submitting : TradeStep
    data class Done(val id: String?, val reference: String?, val q: MoneyRepository.SwapQuote) : TradeStep
    data class Failed(val code: String, val uncertain: Boolean) : TradeStep
}

class TradeViewModel(private val g: OmGraph) : ViewModel() {
    val step = MutableStateFlow<TradeStep>(TradeStep.Form)
    val busy = MutableStateFlow(false)
    val error = MutableStateFlow<String?>(null)
    private var key: String? = null

    private fun wallets(): List<com.omwallet.core.data.Holding> = g.wallet.state.value.positions.flatMap { it.networks }
        .filter { h -> h.network != null && Trade.SRV_NETS[h.asset.uppercase()]?.contains(h.network) == true }
    fun from(sym: String): Leg { val l = wallets().filter { it.asset.equals(sym, true) }.maxByOrNull { it.available }; return Leg(sym, l?.network ?: Trade.DEF_NET[sym]!!, l?.available ?: 0.0) }
    fun to(sym: String): Leg { val l = wallets().filter { it.asset.equals(sym, true) }.maxByOrNull { it.balance }; return Leg(sym, l?.network ?: Trade.DEF_NET[sym]!!, l?.available ?: 0.0) }
    fun px(sym: String): Double? = if (sym == "USDT") 1.0 else g.market.state.value.quotes[sym]?.price

    fun quote(f: Leg, t: Leg, amount: Double, side: String?) {
        if (busy.value) return
        if (!(amount > 0)) { error.value = "invalid_amount"; return }
        if (amount > f.available + 1e-12) { error.value = "insufficient_balance"; return }
        busy.value = true; error.value = null
        viewModelScope.launch {
            try { val q = g.money.swapQuote(f.asset, f.network, t.asset, t.network, Trade.cut8(amount), side); key = g.money.newIdempotencyKey(); step.value = TradeStep.Review(q) }
            catch (e: ApiException) { error.value = if (e.code == "network") "price_unavailable" else e.code }
            finally { busy.value = false }
        }
    }
    fun execute(q: MoneyRepository.SwapQuote, grant: String?) {
        if (System.currentTimeMillis() >= q.expiresAt) { error.value = "quote_expired"; return }
        step.value = TradeStep.Submitting
        viewModelScope.launch {
            try {
                val r = g.money.swapExecute(q.id, key ?: g.money.newIdempotencyKey(), grant)
                step.value = TradeStep.Done(r.id, r.reference, q)
                g.auth.state.value.let { s -> if (s is com.omwallet.core.data.AuthState.SignedIn) runCatching { g.wallet.refresh(s.profile.uid) } }
            } catch (e: ApiException) { step.value = TradeStep.Failed(if (e.uncertain) "network" else e.code, e.uncertain) }
        }
    }
    fun reset() { step.value = TradeStep.Form; error.value = null; key = null }
    /* the real status of the recorded operation (refreshed from the server); a normal user sees « En cours » until it is decided */
    fun status(id: String?): String = g.wallet.state.value.transactions.firstOrNull { it.id == id }?.status ?: "PENDING"
    fun refresh() = viewModelScope.launch { g.auth.state.value.let { s -> if (s is com.omwallet.core.data.AuthState.SignedIn) runCatching { g.wallet.refresh(s.profile.uid) } } }
}

/* ---------- Spot live market ---------- */
data class SpotState(val base: String = "BTC", val tf: String = "1H", val candles: List<Ohlc> = emptyList(), val book: Book = Book(emptyList(), emptyList()),
                     val trades: List<MarketTrade> = emptyList(), val last: Double? = null, val dir: Int = 0, val mode: FeedMode = FeedMode.Idle, val at: Long = 0,
                     /** what [candles] are the candles of; while another duration is being asked they stay on screen, dimmed */
                     val of: String = "", val noChart: Boolean = false) { val key: String get() = "$base|$tf" }

class SpotViewModel(private val g: OmGraph) : ViewModel() {
    private val _s = MutableStateFlow(SpotState())
    val state: StateFlow<SpotState> = _s.asStateFlow()
    val prefs = MutableStateFlow(com.omwallet.core.data.ChartPrefs())
    private var job: Job? = null; private var past: Job? = null; private var spent = false; private var healed = 0L
    /* what the person chose last time (duration, line, averages) is read before the market is asked anything */
    private val ready = viewModelScope.launch { val c = g.prefs.prefs.first().chart; prefs.value = c; if (c.tf in Trade.TFS) _s.update { it.copy(tf = c.tf) } }
    fun chart(c: com.omwallet.core.data.ChartPrefs) { prefs.value = c; viewModelScope.launch { g.prefs.setChart(c) } }

    /* 14.5.1 — the feed runs only while the Spot screen is on screen (lifecycle STARTED): nothing is downloaded and no battery is
       spent in the background or on another tab. Paused, the figures stay, shown as « updated at … ». */
    private var active = false
    fun active(on: Boolean) {
        if (on == active) return
        active = on
        if (on) open() else {
            job?.cancel(); job = null
            _s.update { if (it.mode == FeedMode.Live) it.copy(mode = if (it.at > 0) FeedMode.Polling else FeedMode.Offline) else it }
        }
    }
    fun pair(base: String) { if (base != _s.value.base) { _s.value = SpotState(base = base, tf = _s.value.tf); if (active) open() } }
    fun tf(tf: String) { if (tf != _s.value.tf) { _s.update { it.copy(tf = tf, noChart = false) }; chart(prefs.value.copy(tf = tf)); if (active) open() } }
    fun retry() { _s.update { it.copy(noChart = false) }; open() }
    private fun withLast(s: SpotState, p: Double) = s.copy(last = p, dir = s.last?.let { l -> if (p > l) 1 else if (p < l) -1 else s.dir } ?: 0)
    private fun applyEvent(s: SpotState, ev: PairEvent): SpotState = when (ev) {
        is PairEvent.BookEv -> s.copy(book = ev.book)
        is PairEvent.TradeEv -> withLast(s.copy(trades = (listOf(ev.trade) + s.trades).take(16)), ev.trade.price)
        is PairEvent.CandleEv -> { val k = Candles.sane(ev.candle); withLast(if (s.of == s.key && !Candles.hole(s.candles, k, bar(s))) s.copy(candles = Candles.live(s.candles, k)) else s, k.close) }
    }
    private fun bar(s: SpotState) = Trade.BAR[s.tf] ?: 3_600_000L
    private suspend fun series(s: SpotState, before: Long? = null) = g.marketApi.ohlc(s.base + "USDT", Trade.TFS[s.tf] ?: "1h", Trade.BARS, before).map(Candles::sane)
    private fun SpotState.reread(fresh: List<Ohlc>) = copy(candles = if (of == key) Candles.reread(candles, fresh, bar(this)) else fresh, of = key, last = fresh.lastOrNull()?.close ?: last, noChart = false)

    /** the chart is close to its first candle: the ones before are asked, once, and again only after a failure */
    fun older() {
        val s = _s.value; val first = s.candles.firstOrNull()?.time ?: return
        if (past?.isActive == true || spent || s.of != s.key) return
        past = viewModelScope.launch {
            while (true) {
                val more = try { series(s, first) } catch (e: CancellationException) { throw e } catch (e: Exception) { delay(4_000); continue }
                if (more.none { it.time < first }) spent = true else _s.update { if (it.of == s.key) it.copy(candles = Candles.past(it.candles, more)) else it }
                break
            }
        }
    }
    /* the candles, the book and the trades are asked together; each is shown as soon as it is there, and one that fails does not hide the others */
    private suspend fun snapshot(st: SpotState): Boolean = coroutineScope {
        val pair = st.base + "USDT"
        suspend fun <T> ask(get: suspend () -> T, put: SpotState.(T) -> SpotState): Boolean = try {
            val r = get(); _s.update { if (it.key == st.key) it.put(r).copy(mode = if (it.mode == FeedMode.Live) FeedMode.Live else FeedMode.Polling, at = System.currentTimeMillis()) else it }; true
        } catch (e: CancellationException) { throw e } catch (e: Exception) { false }
        val c = async { ask({ series(st) }) { reread(it) } }; val b = async { ask({ g.marketApi.depth(pair, 10) }) { copy(book = it) } }; val t = async { ask({ g.marketApi.trades(pair, 16) }) { copy(trades = it) } }
        if (!c.await()) _s.update { if (it.key == st.key && it.candles.isEmpty()) it.copy(noChart = true) else it }
        listOf(c, b, t).awaitAll().any { it }
    }
    private fun open() {
        job?.cancel(); past?.cancel(); spent = false
        job = viewModelScope.launch {
            ready.join(); var retry = 0
            while (true) {
                val st = _s.value
                if (!snapshot(st)) _s.update { it.copy(mode = FeedMode.Offline) }
                try {
                    /* every message is applied at once to a working copy; the screen receives it at most every FEED_MS
                       (a busy market sends dozens of messages a second: one recomposition per message is wasted work) */
                    coroutineScope {
                        val news = ArrayDeque<PairEvent>()
                        fun flush() { if (news.isEmpty()) return; val batch = news.toList(); news.clear(); _s.update { now -> if (now.key != st.key) now else batch.fold(now, ::applyEvent).copy(mode = FeedMode.Live, at = System.currentTimeMillis()) } }
                        val tick = launch { while (true) { delay(Trade.FEED_MS); flush() } }
                        try {
                            g.marketApi.pairStream(st.base + "USDT", Trade.TFS[st.tf] ?: "1h").collect { ev ->
                                news += ev; if (_s.value.mode != FeedMode.Live) flush(); retry = 0          /* « Live » is shown at once */
                                val now = System.currentTimeMillis()
                                if (ev is PairEvent.CandleEv && now - healed > 8_000 && _s.value.let { it.of != it.key || Candles.hole(it.candles, ev.candle, bar(it)) }) {   /* candles are missing: the series is read again */
                                    healed = now; launch { try { val r = series(st); _s.update { if (it.key == st.key) it.reread(r) else it } } catch (e: CancellationException) { throw e } catch (e: Exception) { } }
                                }
                            }
                        } finally { tick.cancel(); flush() }
                    }
                } catch (e: CancellationException) { throw e } catch (e: Exception) { /* stream ended: fall back to snapshots, then reconnect */ }
                if (_s.value.mode == FeedMode.Live) _s.update { it.copy(mode = if (it.at > 0) FeedMode.Polling else FeedMode.Offline) }
                delay(minOf(30_000L, 2_000L shl minOf(retry++, 4)))
            }
        }
    }
    override fun onCleared() { job?.cancel() }
}

@Composable
private fun pctColor(v: Double?) = if (v == null) OmColors.InkSecondary else if (v >= 0) OmColors.Success else OmColors.Error

@Composable
fun SpotScreen(contentPadding: PaddingValues) {
    val g = omGraph(); val gate = LocalMoneyGate.current
    val vm = omViewModel { SpotViewModel(it) }
    val tvm = omViewModel(key = "spot-trade") { TradeViewModel(it) }
    val s by vm.state.collectAsStateWithLifecycle(); val chartPrefs by vm.prefs.collectAsStateWithLifecycle()
    /* live feed only while this screen is visible: started on ON_START, stopped on ON_STOP and when the screen is left */
    val owner = LocalLifecycleOwner.current
    DisposableEffect(owner, vm) {
        val obs = LifecycleEventObserver { _, e -> if (e == Lifecycle.Event.ON_START) vm.active(true) else if (e == Lifecycle.Event.ON_STOP) vm.active(false) }
        owner.lifecycle.addObserver(obs)
        onDispose { owner.lifecycle.removeObserver(obs); vm.active(false) }
    }
    val market by g.market.state.collectAsStateWithLifecycle()
    val wallet by g.wallet.state.collectAsStateWithLifecycle()
    val step by tvm.step.collectAsStateWithLifecycle()
    val busy by tvm.busy.collectAsStateWithLifecycle()
    val err by tvm.error.collectAsStateWithLifecycle()
    var side by remember { mutableStateOf("BUY") }
    var amount by remember { mutableStateOf("") }
    var pickPair by remember { mutableStateOf(false) }
    val q = market.quotes[s.base]
    val buy = side == "BUY"
    val legFrom = remember(side, s.base, wallet) { if (buy) tvm.from("USDT") else tvm.from(s.base) }
    val legTo = remember(side, s.base, wallet) { if (buy) tvm.to(s.base) else tvm.to("USDT") }

    if (step !is TradeStep.Form) { TradeFlow(tvm, step, contentPadding, onDone = { tvm.reset(); amount = "" }); return }

    LazyColumn(Modifier.fillMaxSize().testTag("spot"), contentPadding = contentPadding, verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            RefHeader(stringResource(R.string.tr_spot), below = {
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                    Row(Modifier.clip(RoundedCornerShape(18.dp)).background(androidx.compose.ui.graphics.SolidColor(OmColors.Card)).border(1.dp, OmColors.Edge, RoundedCornerShape(18.dp))
                        .pressable(role = Role.Button) { pickPair = true }.padding(horizontal = 12.dp, vertical = 8.dp).testTag("spot_pair"),
                        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        AssetLogo(s.base, 28.dp); Text(s.base + "/USDT", style = MaterialTheme.typography.titleLarge, color = OmColors.Ink); ChevronDown()
                    }
                    LiveBadge(s.mode, s.at)
                }
            })
        }
        item {
            Row(Modifier.fillMaxWidth().padding(horizontal = 20.dp), verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.SpaceBetween) {
                FlashPrice(s.last ?: q?.price, s.dir)
                Text(Fmt.pct(q?.changePct), style = MaterialTheme.typography.titleMedium, color = pctColor(q?.changePct),
                    modifier = Modifier.clip(RoundedCornerShape(12.dp)).background(if (q?.changePct == null) OmColors.Track else if (q.changePct!! >= 0) OmColors.ChipUp else OmColors.ChipDown).padding(horizontal = 10.dp, vertical = 5.dp))
            }
        }
        item {
            GlassCard(Modifier.padding(horizontal = 16.dp), padding = 12.dp) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Stat(stringResource(R.string.tr_h24), Trade.price(q?.high)); Stat(stringResource(R.string.tr_l24), Trade.price(q?.low))
                    Stat(stringResource(R.string.tr_v24), q?.quoteVolume?.let { if (it >= 1e9) String.format(Locale.US, "%.2fB", it / 1e9) else String.format(Locale.US, "%.2fM", it / 1e6) } ?: "—")
                }
            }
        }
        item(key = "chart") { ChartCard(s, chartPrefs, vm, Modifier.padding(horizontal = 16.dp)) }
        item {
            Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                GlassCard(Modifier.weight(1.08f), padding = 12.dp) {
                    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(OmColors.Track).padding(4.dp)) {
                        SideSeg(stringResource(R.string.tr_buy), buy, true, Modifier.weight(1f).testTag("side_buy")) { side = "BUY"; amount = "" }
                        SideSeg(stringResource(R.string.tr_sell), !buy, false, Modifier.weight(1f).testTag("side_sell")) { side = "SELL"; amount = "" }
                    }
                    Spacer(Modifier.height(8.dp))
                    Text(stringResource(R.string.tr_market), style = MaterialTheme.typography.labelMedium, color = OmColors.InkSecondary)
                    AmountField(amount, legFrom.asset, Modifier.testTag("spot_amount")) { amount = it }
                    Row(Modifier.fillMaxWidth().padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        listOf(25, 50, 75, 100).forEach { p ->
                            Text("$p%", style = MaterialTheme.typography.labelSmall, color = OmColors.Ink, textAlign = TextAlign.Center,
                                modifier = Modifier.weight(1f).clip(RoundedCornerShape(8.dp)).background(OmColors.Track).pressable { amount = Trade.cut8(legFrom.available * p / 100).toPlainString() }.padding(vertical = 6.dp).testTag("pct_$p"))
                        }
                    }
                    Text(stringResource(R.string.tr_avail, Trade.qty(legFrom.available) + " " + legFrom.asset), style = MaterialTheme.typography.labelSmall, color = OmColors.InkSecondary, modifier = Modifier.padding(top = 6.dp))
                    val a = amount.replace(',', '.').toDoubleOrNull(); val p = s.last ?: q?.price
                    if (a != null && a > 0 && p != null) Text("≈ " + Trade.qty(if (buy) a / p else a * p) + " " + (if (buy) s.base else "USDT"), style = MaterialTheme.typography.labelMedium, color = OmColors.Ink)
                    Spacer(Modifier.height(8.dp))
                    TradeButton(if (buy) stringResource(R.string.tr_buy_x, s.base) else stringResource(R.string.tr_sell_x, s.base), buy, busy, Modifier.testTag("spot_go").moneyButton(), gate.pass {
                        tvm.quote(legFrom, legTo, amount.replace(',', '.').toDoubleOrNull() ?: 0.0, side)
                    })
                    err?.let { Text(errorTextTr(it), style = MaterialTheme.typography.bodySmall, color = OmColors.Error, modifier = Modifier.padding(top = 6.dp)) }
                }
                GlassCard(Modifier.weight(1f), padding = 10.dp) { OrderBook(s.book, s.last, s.dir) }
            }
        }
        item { GlassCard(Modifier.padding(horizontal = 16.dp), padding = 12.dp) { Trades(s.trades) } }
        item { Text(stringResource(R.string.tr_risk), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary, modifier = Modifier.padding(horizontal = 20.dp)) }
    }
    if (pickPair) OmSheet(stringResource(R.string.tr_pick), onDismiss = { pickPair = false }) {
        Trade.PAIRS.forEach { b ->
            val qq = market.quotes[b]
            Row(Modifier.fillMaxWidth().pressable { vm.pair(b); pickPair = false }.padding(vertical = 10.dp).testTag("pair_$b"), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                AssetLogo(b, 34.dp); Text("$b/USDT", style = MaterialTheme.typography.titleMedium, color = OmColors.Ink, modifier = Modifier.weight(1f))
                Column(horizontalAlignment = Alignment.End) { Text(Trade.price(qq?.price), color = OmColors.Ink); Text(Fmt.pct(qq?.changePct), color = pctColor(qq?.changePct), style = MaterialTheme.typography.labelSmall) }
            }
        }
    }
}

/* ---------- Swap ---------- */
@Composable
fun SwapScreen(contentPadding: PaddingValues, desk: @Composable () -> Unit = {}) {
    val g = omGraph(); val gate = LocalMoneyGate.current
    val tvm = omViewModel(key = "swap-trade") { TradeViewModel(it) }
    val market by g.market.state.collectAsStateWithLifecycle()
    val wallet by g.wallet.state.collectAsStateWithLifecycle()
    val step by tvm.step.collectAsStateWithLifecycle()
    val busy by tvm.busy.collectAsStateWithLifecycle()
    val err by tvm.error.collectAsStateWithLifecycle()
    var fromSym by remember { mutableStateOf("USDT") }
    var toSym by remember { mutableStateOf("BTC") }
    var amount by remember { mutableStateOf("") }
    var pick by remember { mutableStateOf<String?>(null) }
    var spin by remember { mutableStateOf(false) }
    val reduced = LocalOmMotion.current.reduced
    val turn by animateFloatAsState(if (spin && !reduced) 180f else 0f, OmSprings.spatial(), label = "flip")
    val focus = androidx.compose.ui.platform.LocalFocusManager.current
    val f = remember(fromSym, wallet) { tvm.from(fromSym) }
    val t = remember(toSym, wallet) { tvm.to(toSym) }
    val pf = if (fromSym == "USDT") 1.0 else market.quotes[fromSym]?.price
    val pt = if (toSym == "USDT") 1.0 else market.quotes[toSym]?.price
    val rate = if (pf != null && pt != null) pf / pt else null

    if (step !is TradeStep.Form) { TradeFlow(tvm, step, contentPadding, onDone = { tvm.reset(); amount = "" }); return }

    /* 16.0.0 — the site's exchange: two cards, the round-cornered button that turns them over, what the price is made of, one button. The flow behind it is unchanged:
       the server fixes the price (30 s), then the review and « In progress » until it is confirmed. */
    val typed = com.omwallet.core.data.Validation.parseAmount(amount, 8)?.toDouble()
    LazyColumn(Modifier.fillMaxSize().testTag("swap"), contentPadding = contentPadding, verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item { RefHeader(stringResource(R.string.sw_t)) }
        item {
            Column(Modifier.padding(horizontal = 16.dp)) {
                GlassCard(padding = 16.dp) {
                    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        Text(stringResource(R.string.convert_pay), style = MaterialTheme.typography.titleSmall, color = OmColors.Ink)
                        Text(stringResource(R.string.tr_avail, ltr(Trade.qty(f.available) + " " + f.asset)), Modifier.weight(1f), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary, textAlign = TextAlign.End, maxLines = 1)
                    }
                    Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        BigAmount(amount, Modifier.weight(1f)) { amount = it }
                        CoinPill(fromSym, Modifier.testTag("swap_from")) { pick = "from" }
                    }
                    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(ltr("≈ " + (pf?.let { Fmt.money((typed ?: 0.0) * it) } ?: "—")), style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary)
                        Text(stringResource(R.string.tr_max), style = MaterialTheme.typography.labelLarge, color = OmColors.Blue600,
                            modifier = Modifier.clip(RoundedCornerShape(50)).pressable(role = Role.Button) { amount = Fmt.whole(f.available, 8) }.padding(horizontal = 12.dp, vertical = 8.dp).testTag("swap_max"))
                    }
                }
                Box(Modifier.fillMaxWidth().height(10.dp).zIndex(1f), contentAlignment = Alignment.Center) {
                    val flip = stringResource(R.string.sw_flip)
                    Box(Modifier.requiredSize(46.dp).clip(RoundedCornerShape(16.dp)).background(com.omwallet.core.design.OmBrush.Primary).border(3.dp, OmColors.Card, RoundedCornerShape(16.dp))
                        .pressable(role = Role.Button) { val x = fromSym; fromSym = toSym; toSym = x; amount = ""; spin = !spin }.semantics { contentDescription = flip }.testTag("swap_flip"), contentAlignment = Alignment.Center) {
                        OmIcon(OmIcons.Swap, null, Modifier.graphicsLayer { rotationZ = turn }, tint = OmColors.OnAccent, size = 22.dp)
                    }
                }
                GlassCard(padding = 16.dp) {
                    Text(stringResource(R.string.convert_get), style = MaterialTheme.typography.titleSmall, color = OmColors.Ink)
                    Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        val out = if (typed != null && rate != null) Trade.qty(Trade.cut8(typed * rate).toDouble()) else "0"
                        Text(out, Modifier.weight(1f).testTag("swap_out"), style = amountStyle(bigFigure(out), if (typed == null) OmColors.InkTertiary else OmColors.Blue600), maxLines = 1)
                        CoinPill(toSym, Modifier.testTag("swap_to")) { pick = "to" }
                    }
                }
            }
        }
        item { SoftBand(OmIcons.Activity, stringResource(R.string.sw_fixed), Modifier.padding(horizontal = 16.dp)) }
        item {
            FormCard {
                Lines(listOf(Line(stringResource(R.string.sw_rate), ltr(rate?.let { Trade.rate(fromSym, toSym, it, true) } ?: "—")), Line(stringResource(R.string.sw_fees), ltr("0 $fromSym"), color = OmColors.Success), Line(stringResource(R.string.sw_min), ltr("1 USD"))))
            }
        }
        item {
            Column(Modifier.padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                err?.let { Text(errorTextTr(it), Modifier.testTag("swap_error"), style = MaterialTheme.typography.bodyMedium, color = OmColors.Error) }
                OmPrimaryButton(stringResource(R.string.sw_review), Modifier.testTag("swap_go").moneyButton(), enabled = !busy, onClick = gate.pass { focus.clearFocus(); tvm.quote(f, t, typed ?: 0.0, null) })
                desk()
            }
        }
    }
    pick?.let { which ->
        OmSheet(stringResource(R.string.tr_pick_a), onDismiss = { pick = null }) {
            Trade.SUP.filter { it != (if (which == "from") toSym else fromSym) }.forEach { sym ->
                val leg = if (which == "from") tvm.from(sym) else tvm.to(sym)
                Row(Modifier.fillMaxWidth().pressable { if (which == "from") fromSym = sym else toSym = sym; amount = if (which == "from") "" else amount; pick = null }.padding(vertical = 10.dp).testTag("asset_$sym"),
                    verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    AssetLogo(sym, 34.dp); Text(sym, style = MaterialTheme.typography.titleMedium, color = OmColors.Ink, modifier = Modifier.weight(1f))
                    if (which == "from") Text(Trade.qty(leg.available), style = MaterialTheme.typography.labelMedium, color = OmColors.InkSecondary)
                }
            }
        }
    }
}

/* the amount of the exchange: large figures typed with the phone's own keyboard, smaller when there are many of them */
@Composable private fun bigFigure(text: String) = MaterialTheme.typography.displaySmall.copy(fontSize = when { text.length <= 9 -> 34.sp; text.length <= 13 -> 27.sp; else -> 20.sp }, fontWeight = FontWeight.Bold)
@Composable
private fun BigAmount(value: String, modifier: Modifier, onValue: (String) -> Unit) {
    val label = stringResource(R.string.f_amount); val style = bigFigure(value)
    BasicTextField(value, { onValue(com.omwallet.core.data.Validation.typed(it)) }, modifier.testTag("swap_amount").semantics { contentDescription = label }, singleLine = true, textStyle = amountStyle(style), cursorBrush = androidx.compose.ui.graphics.SolidColor(OmColors.Blue600),
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal), decorationBox = { field -> Box(contentAlignment = Alignment.CenterStart) { if (value.isEmpty()) Text("0", Modifier.fillMaxWidth(), style = amountStyle(style, OmColors.InkTertiary)); field() } })
}
/* the crypto of one side: its logo, its symbol, and the small arrow that says it can be changed */
@Composable
private fun CoinPill(sym: String, modifier: Modifier, onClick: () -> Unit) = Row(
    modifier.heightIn(min = 46.dp).clip(RoundedCornerShape(50)).background(OmColors.Track).border(1.dp, OmColors.Edge, RoundedCornerShape(50)).pressable(role = Role.Button, onClick = onClick).padding(start = 8.dp, end = 12.dp),
    verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
    AssetLogo(sym, 30.dp); Text(sym, style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold), color = OmColors.Ink, maxLines = 1); ChevronDown()
}

/* ---------- review → PIN → « En cours » ---------- */
/* one side of the exchange: what it is, its coin and its amount */
@Composable
private fun ReviewLeg(label: String, asset: String, amount: Double) = Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
    Text(label, style = MaterialTheme.typography.labelMedium, color = OmColors.InkSecondary)
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) { AssetLogo(asset, 32.dp); FitText(com.omwallet.core.ui.ltr(Trade.qty(amount) + " " + asset), Modifier.weight(1f), MaterialTheme.typography.headlineSmall, OmColors.Ink, align = TextAlign.Start) }
}

/* what is left of the time the price is kept for */
@Composable
private fun TimeRing(part: Float) {
    val back = OmColors.Track; val ink = if (part > 0f) OmColors.Blue600 else OmColors.Warning
    androidx.compose.foundation.Canvas(Modifier.size(30.dp)) {
        val w = 3.dp.toPx(); val o = androidx.compose.ui.geometry.Offset(w, w); val z = androidx.compose.ui.geometry.Size(size.width - 2 * w, size.height - 2 * w)
        drawArc(back, 0f, 360f, false, o, z, style = androidx.compose.ui.graphics.drawscope.Stroke(w)); drawArc(ink, -90f, 360f * part.coerceIn(0f, 1f), false, o, z, style = androidx.compose.ui.graphics.drawscope.Stroke(w, cap = androidx.compose.ui.graphics.StrokeCap.Round))
    }
}

@Composable
private fun TradeFlow(tvm: TradeViewModel, step: TradeStep, contentPadding: PaddingValues, onDone: () -> Unit) {
    var pin by remember { mutableStateOf(false) }
    val err by tvm.error.collectAsStateWithLifecycle()
    LazyColumn(Modifier.fillMaxSize().testTag("trade_flow"), contentPadding = contentPadding, verticalArrangement = Arrangement.spacedBy(12.dp)) {
        when (step) {
            is TradeStep.Review -> {
                item { RefHeader(stringResource(R.string.tr_review), onBack = onDone, backDescription = stringResource(R.string.back)) }
                item {
                    var now by remember { mutableLongStateOf(System.currentTimeMillis()) }
                    LaunchedEffect(step.q.id) { while (now < step.q.expiresAt) { delay(500); now = System.currentTimeMillis() } }
                    val left = ((step.q.expiresAt - now) / 1000).coerceAtLeast(0)
                    val net = { id: String -> Catalog.network(id)?.name ?: id }
                    Column(Modifier.padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        GlassCard(padding = 18.dp) {
                            ReviewLeg(stringResource(R.string.tr_pay), step.q.fromAsset, step.q.fromAmount)
                            Box(Modifier.padding(vertical = 8.dp).size(38.dp).clip(CircleShape).background(OmColors.AccentSoft).border(1.dp, OmColors.Edge, CircleShape), contentAlignment = Alignment.Center) { OmIcon(OmIcons.Deposit, null, tint = OmColors.Blue600, size = 18.dp) }
                            ReviewLeg(stringResource(R.string.tr_get), step.q.toAsset, step.q.toAmount)
                            Spacer(Modifier.height(8.dp))
                            Lines(listOf(
                                Line(stringResource(R.string.tr_price_l), com.omwallet.core.ui.ltr(Trade.rate(step.q.fromAsset, step.q.toAsset, step.q.price, false))),
                                Line(stringResource(R.string.tr_fee), com.omwallet.core.ui.ltr("0 " + step.q.fromAsset)),
                                Line(stringResource(R.string.detail_network), net(step.q.fromNetwork), to = net(step.q.toNetwork).takeIf { step.q.toNetwork != step.q.fromNetwork }),
                            ))
                            Row(Modifier.fillMaxWidth().padding(top = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                TimeRing((step.q.expiresAt - now) / Trade.QUOTE_MS.toFloat())
                                Text(if (left > 0) stringResource(R.string.tr_valid, left.toInt()) else stringResource(R.string.tr_expired), style = MaterialTheme.typography.labelLarge,
                                    color = if (left > 0) OmColors.InkSecondary else OmColors.Warning, modifier = Modifier.testTag("review_ttl"))
                            }
                        }
                        SoftBand(OmIcons.Shield, stringResource(R.string.tr_rule))
                        err?.let { Text(errorTextTr(it), color = OmColors.Error, style = MaterialTheme.typography.bodySmall) }
                        if (left > 0) OmPrimaryButton(stringResource(R.string.tr_confirm), Modifier.testTag("review_confirm"), icon = OmIcons.Lock) { if (com.omwallet.core.data.CodeRule.asked(step.q.usd)) pin = true else tvm.execute(step.q, null) }
                        else OmSecondaryButton(stringResource(R.string.tr_refresh), Modifier.testTag("review_refresh"), icon = OmIcons.Refresh) { tvm.reset() }
                    }
                }
            }
            TradeStep.Submitting -> item { RefHeader(stringResource(R.string.tr_swap)); StatusSteps(listOf(stringResource(R.string.tr_st_rec) to StepState.Current, stringResource(R.string.tr_st_wait) to StepState.Todo, stringResource(R.string.tr_st_done) to StepState.Todo), Modifier.padding(20.dp)) }
            is TradeStep.Done -> {
                item { RefHeader(stringResource(R.string.tr_swap)) }
                item {
                    LaunchedEffect(step.id) { while (true) { delay(5000); tvm.refresh() } }
                    val st = tvm.status(step.id)
                    val confirmed = st == "CONFIRMED" || st == "SUCCESS"; val refused = st == "REJECTED" || st == "REFUNDED"
                    GlassCard(Modifier.padding(horizontal = 16.dp), padding = 18.dp) {
                        /* 15.6.0 — the large mark tells the truth: an orbit while it is in progress, the check ONLY when the administrator really confirmed, a cross if refused;
                           the lines of the result come out one after the other */
                        Box(Modifier.fillMaxWidth().padding(vertical = 4.dp), contentAlignment = Alignment.Center) {
                            com.omwallet.core.design.OutcomeMark(if (confirmed) com.omwallet.core.design.Outcome.Done else if (refused) com.omwallet.core.design.Outcome.Failed else com.omwallet.core.design.Outcome.Pending, size = 84.dp)
                        }
                        Box(Modifier.fillMaxWidth().cascade(0), contentAlignment = Alignment.Center) {
                            com.omwallet.core.design.FromTo(Trade.qty(step.q.fromAmount) + " " + step.q.fromAsset, Trade.qty(step.q.toAmount) + " " + step.q.toAsset, MaterialTheme.typography.titleLarge)
                        }
                        Spacer(Modifier.height(10.dp))
                        Box(Modifier.fillMaxWidth().cascade(1), contentAlignment = Alignment.Center) {
                            StatusChip(stringResource(if (confirmed) R.string.tr_s_confirmed else if (refused) R.string.tr_s_rejected else R.string.tr_s_pending),
                                if (confirmed) ChipTone.Success else if (refused) ChipTone.Failed else ChipTone.Pending, Modifier.testTag("trade_status"), animated = !confirmed && !refused)
                        }
                        step.reference?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary, textAlign = androidx.compose.ui.text.style.TextAlign.Center, modifier = Modifier.fillMaxWidth().padding(top = 8.dp).cascade(2)) }
                    }
                    StatusSteps(listOf(stringResource(R.string.tr_st_rec) to StepState.Done, stringResource(R.string.tr_st_wait) to (if (confirmed || refused) StepState.Done else StepState.Current),
                        stringResource(R.string.tr_st_done) to (if (confirmed) StepState.Done else if (refused) StepState.Failed else StepState.Todo)), Modifier.padding(20.dp).cascade(3))
                    Box(Modifier.padding(horizontal = 16.dp).cascade(4)) { OmPrimaryButton(stringResource(R.string.tr_home), Modifier.testTag("trade_done")) { onDone() } }
                }
            }
            is TradeStep.Failed -> item {
                RefHeader(stringResource(R.string.tr_swap))
                GlassCard(Modifier.padding(16.dp), padding = 18.dp) {
                    /* a refused swap shows the cross; when the connection was lost the outcome is UNKNOWN, so no mark claims either way */
                    if (!step.uncertain) Box(Modifier.fillMaxWidth().padding(vertical = 4.dp), contentAlignment = Alignment.Center) { com.omwallet.core.design.OutcomeMark(com.omwallet.core.design.Outcome.Failed, size = 76.dp) }
                    Text(stringResource(R.string.tr_s_failed), style = MaterialTheme.typography.titleLarge, color = OmColors.Ink)
                    Text(errorTextTr(step.code), style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary, modifier = Modifier.padding(top = 8.dp))
                    Spacer(Modifier.height(12.dp)); OmPrimaryButton(stringResource(R.string.tr_again)) { onDone() }
                }
            }
            TradeStep.Form -> Unit
        }
    }
    val r = step as? TradeStep.Review
    if (pin && r != null) PinSheet(onGranted = { grant -> pin = false; tvm.execute(r.q, grant) }, onDismiss = { pin = false })
}

/* ---------- pieces ---------- */
@Composable
fun errorTextTr(code: String): String = when (code) {
    "quote_expired" -> stringResource(R.string.tr_e_quote_expired)
    "quote_used" -> stringResource(R.string.tr_e_quote_used)
    "min_amount" -> stringResource(R.string.tr_e_min_amount)
    "price_unavailable" -> stringResource(R.string.tr_e_price_unavailable)
    "too_many_requests" -> stringResource(R.string.tr_e_too_many)
    "server_off" -> stringResource(R.string.tr_e_server_off)
    "unsupported_pair" -> stringResource(R.string.tr_e_unsupported_pair)
    "amount_too_small" -> stringResource(R.string.tr_e_amount_too_small)
    "sender_wallet_missing" -> stringResource(R.string.tr_e_no_wallet)
    else -> errorText(code)
}

@Composable private fun Stat(a: String, b: String) = Column { Text(a, style = MaterialTheme.typography.labelSmall, color = OmColors.InkSecondary); Text(b, style = MaterialTheme.typography.titleSmall, color = OmColors.Ink) }
/* Spot buy / sell fills: flat diagonal fills in the site's gain and loss hues, both ≥ 4.5 : 1 under white text. */
private val BuyFill get() = Brush.linearGradient(listOf(Color(0xFF12A878), Color(0xFF04785A)))
private val SellFill get() = Brush.linearGradient(listOf(Color(0xFFEF5D70), Color(0xFFC7243B)))
@Composable private fun SideSeg(text: String, on: Boolean, buy: Boolean, modifier: Modifier, onClick: () -> Unit) = Box(
    modifier.clip(RoundedCornerShape(11.dp)).background(if (!on) androidx.compose.ui.graphics.SolidColor(Color.Transparent) else if (buy) BuyFill else SellFill)
        .pressable(role = Role.Tab, onClick = onClick).padding(vertical = 8.dp), contentAlignment = Alignment.Center) { Text(text, style = MaterialTheme.typography.labelLarge, color = if (on) OmColors.OnAccent else OmColors.InkSecondary) }
@Composable private fun TradeButton(text: String, buy: Boolean, busy: Boolean, modifier: Modifier, onClick: () -> Unit) = Box(
    modifier.fillMaxWidth().heightIn(min = 50.dp).clip(RoundedCornerShape(16.dp))
        .background(if (buy) BuyFill else SellFill)
        .border(1.dp, Color.Transparent, RoundedCornerShape(16.dp)).pressable(enabled = !busy, role = Role.Button, onClick = onClick), contentAlignment = Alignment.Center) {
    if (busy) com.omwallet.core.design.LoadingDots(Color.White) else Text(text, style = MaterialTheme.typography.labelLarge, color = Color.White)
}
@Composable private fun AmountField(v: String, unit: String?, modifier: Modifier, onChange: (String) -> Unit) = OutlinedTextField(
    v, { x -> onChange(x.filter { it.isDigit() || it == '.' || it == ',' }.take(20)) }, modifier.fillMaxWidth().padding(top = 4.dp), singleLine = true,
    placeholder = { Text("0", color = OmColors.InkSecondary) }, suffix = unit?.let { u -> { Text(u, color = OmColors.InkSecondary) } },
    textStyle = MaterialTheme.typography.titleLarge.copy(color = OmColors.Ink, textAlign = if (unit == null) TextAlign.End else TextAlign.Start),
    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal), shape = RoundedCornerShape(14.dp),
    colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = OmColors.Blue600, unfocusedBorderColor = OmColors.Edge, focusedContainerColor = OmColors.Track, unfocusedContainerColor = OmColors.Track, cursorColor = OmColors.Blue600),
)
@Composable
private fun LiveBadge(mode: FeedMode, at: Long) = FeedBadge(mode, at)

/* the last price flashes green / red for the direction of the change (colour only, nothing jumps); never under « remove animations » */
@Composable
private fun FlashPrice(p: Double?, dir: Int) {
    val reduced = LocalOmMotion.current.reduced
    var flash by remember { mutableStateOf(0) }
    LaunchedEffect(p) { if (!reduced && dir != 0) { flash = dir; delay(650); flash = 0 } }
    val bg by animateColorAsState(when (flash) { 1 -> Color(0x5234D9A0); -1 -> Color(0x52FF6B86); else -> Color.Transparent }, OmSprings.fade(260), label = "pxbg")
    Text(Trade.price(p), style = MaterialTheme.typography.displaySmall, color = when (dir) { 1 -> OmColors.Success; -1 -> OmColors.Error; else -> OmColors.Ink },
        modifier = Modifier.clip(RoundedCornerShape(10.dp)).background(bg).padding(horizontal = 4.dp).testTag("spot_price"))
}

@Composable
private fun OrderBook(b: Book, last: Double?, dir: Int) = Column(Modifier.testTag("spot_book")) {
    Text(stringResource(R.string.tr_book), style = MaterialTheme.typography.labelLarge, color = OmColors.InkSecondary)
    val asks = b.asks.take(7).reversed(); val bids = b.bids.take(7)
    val mx = (asks + bids).maxOfOrNull { it.second }?.takeIf { it > 0 } ?: 1.0
    @Composable fun row(r: Pair<Double, Double>, ask: Boolean) {
        Box(Modifier.fillMaxWidth().height(19.dp)) {
            val frac by animateFloatAsState((r.second / mx).toFloat().coerceIn(0f, 1f), OmSprings.standard(), label = "depth")
            Box(Modifier.align(Alignment.CenterEnd).fillMaxHeight().fillMaxWidth(frac).background(if (ask) Color(0x29FF6B86) else Color(0x2934D9A0)))
            Row(Modifier.fillMaxSize().padding(horizontal = 2.dp), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text(Trade.price(r.first), style = MaterialTheme.typography.labelSmall, color = if (ask) OmColors.Error else OmColors.Success)
                Text(Trade.qty(r.second), style = MaterialTheme.typography.labelSmall, color = OmColors.Ink)
            }
        }
    }
    if (asks.isEmpty() && bids.isEmpty()) Text("—", color = OmColors.InkSecondary)
    asks.forEach { row(it, true) }
    Text(Trade.price(last), style = MaterialTheme.typography.titleMedium, color = when (dir) { 1 -> OmColors.Success; -1 -> OmColors.Error; else -> OmColors.Ink }, modifier = Modifier.padding(vertical = 4.dp))
    bids.forEach { row(it, false) }
}

@Composable
private fun Trades(list: List<MarketTrade>) = Column(Modifier.testTag("spot_trades")) {
    Text(stringResource(R.string.tr_trades), style = MaterialTheme.typography.labelLarge, color = OmColors.InkSecondary)
    if (list.isEmpty()) Text("—", color = OmColors.InkSecondary)
    val fmt = remember { java.text.SimpleDateFormat("HH:mm:ss", Locale.US) }
    list.take(12).forEach { x ->
        Row(Modifier.fillMaxWidth().padding(vertical = 3.dp)) {
            Text(Trade.price(x.price), style = MaterialTheme.typography.labelMedium, color = if (x.sell) OmColors.Error else OmColors.Success, modifier = Modifier.weight(1.2f))
            Text(Trade.qty(x.qty), style = MaterialTheme.typography.labelMedium, color = OmColors.Ink, textAlign = TextAlign.Center, modifier = Modifier.weight(1f))
            Text(fmt.format(java.util.Date(x.time)), style = MaterialTheme.typography.labelMedium, color = OmColors.InkSecondary, textAlign = TextAlign.End, modifier = Modifier.weight(0.9f))
        }
    }
}
