package com.omwallet.feature.history

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import com.omwallet.core.data.OmGraph
import com.omwallet.core.data.Tx
import com.omwallet.core.data.WalletState
import com.omwallet.core.design.EmptyState
import com.omwallet.core.design.GlassCard
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.SkeletonRows
import com.omwallet.core.design.pressable
import com.omwallet.core.ui.R
import com.omwallet.core.ui.TxDetailSheet
import com.omwallet.core.ui.TxItem
import com.omwallet.core.ui.errorText
import com.omwallet.core.ui.omViewModel
import com.omwallet.core.ui.relative
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle

/* Group key per calendar day in the device's time zone (today / yesterday / date). */
fun dayKey(ms: Long, zone: ZoneId = ZoneId.systemDefault()): LocalDate = Instant.ofEpochMilli(ms).atZone(zone).toLocalDate()
fun groupByDay(list: List<Tx>, zone: ZoneId = ZoneId.systemDefault()): List<Pair<LocalDate, List<Tx>>> =
    list.sortedByDescending { it.createdAt }.groupBy { dayKey(it.createdAt, zone) }.toList()

data class ActivityUiState(val wallet: WalletState = WalletState(), val hidden: Boolean = false)

class ActivityViewModel(private val g: OmGraph) : ViewModel() {
    val state: StateFlow<ActivityUiState> = combine(g.wallet.state, g.prefs.prefs) { w, p -> ActivityUiState(w, p.hideBalance) }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), ActivityUiState())
    fun refresh() = viewModelScope.launch { g.auth.userId?.let { g.wallet.refresh(it) } }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ActivityScreen(contentPadding: PaddingValues) {
    val vm = omViewModel { ActivityViewModel(it) }
    val s by vm.state.collectAsStateWithLifecycle()
    var detail by remember { mutableStateOf<Tx?>(null) }
    var showArchive by rememberSaveable { mutableStateOf(false) }
    LaunchedEffect(Unit) { vm.refresh() }
    val w = s.wallet
    val today = LocalDate.now()
    /* 15.7.0 — speed: sorted and grouped once per change of the list (it was redone at every redraw), and each operation is its own lazy item, so only
       the rows on screen are built (a day with a hundred operations used to be built whole) */
    val days = remember(w.transactions) { groupByDay(w.transactions) }
    val fmt = remember { DateTimeFormatter.ofLocalizedDate(FormatStyle.FULL) }

    /* 14.5.3: the spinner answers a pull only. The automatic refresh on opening (and every 20 s) is silent: the « updated … »
       line says it; before, the spinner sat over the first operation each time the screen opened. */
    var pulled by remember { mutableStateOf(false) }
    LaunchedEffect(w.loading) { if (!w.loading) pulled = false }
    val refreshing = pulled && w.loading
    val pull = androidx.compose.material3.pulltorefresh.rememberPullToRefreshState()
    /* the refresh indicator appears under the large title, never over it */
    PullToRefreshBox(isRefreshing = refreshing, onRefresh = { pulled = true; vm.refresh() }, modifier = Modifier.fillMaxSize(), state = pull,
        indicator = { androidx.compose.material3.pulltorefresh.PullToRefreshDefaults.Indicator(state = pull, isRefreshing = refreshing, modifier = Modifier.align(androidx.compose.ui.Alignment.TopCenter).padding(top = 150.dp)) }) {
        LazyColumn(Modifier.fillMaxSize(), contentPadding = contentPadding) {
            item {
                com.omwallet.core.design.RefHeader(stringResource(R.string.activity_title)) 
                Column(Modifier.padding(horizontal = 20.dp)) {
                    if (w.syncedAt > 0) Text(stringResource(if (w.offline) R.string.offline_since else R.string.updated_at, relative(w.syncedAt)), style = MaterialTheme.typography.bodySmall,
                        color = if (w.offline) OmColors.Warning else OmColors.InkSecondary)
                    if (w.error != null && !w.offline) Text(errorText(w.error), style = MaterialTheme.typography.bodySmall, color = OmColors.Error)
                }
            }
            if (w.loading && w.syncedAt == 0L) item { SkeletonRows(6, Modifier.padding(horizontal = 20.dp)) }
            else if (w.transactions.isEmpty()) item { EmptyState(stringResource(R.string.home_no_activity_t), stringResource(R.string.home_no_activity_b), Modifier.padding(16.dp)) }
            days.forEach { (day, txs) ->
                item(key = "d-$day") {
                    Text(
                        when (day) { today -> stringResource(R.string.today); today.minusDays(1) -> stringResource(R.string.yesterday); else -> day.format(fmt) },
                        style = MaterialTheme.typography.labelLarge, color = OmColors.InkSecondary, modifier = Modifier.padding(start = 20.dp, end = 20.dp, top = 16.dp, bottom = 4.dp),
                    )
                }
                /* the operations of a day sit in one glass card (home / history references) */
                itemsIndexed(txs, key = { _, t -> "t-" + t.id }, contentType = { _, _ -> "tx" }) { i, t ->
                    TxItem(t, s.hidden, { detail = t }, Modifier.padding(horizontal = 16.dp).cardSlice(first = i == 0, last = i == txs.lastIndex).padding(horizontal = 12.dp))
                }
            }
            /* CFA history: kept unchanged on the server, shown read-only — never converted, never counted in a crypto balance */
            if (w.archivedCfa.isNotEmpty()) item {
                GlassCard(Modifier.padding(16.dp)) {
                    Text(stringResource(R.string.archive_cfa_t), style = MaterialTheme.typography.titleSmall, color = OmColors.Ink)
                    Text(stringResource(R.string.archive_cfa_b, w.archivedCfa.size), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary)
                    Text(stringResource(if (showArchive) R.string.hide_archive else R.string.show_archive), style = MaterialTheme.typography.labelLarge, color = OmColors.Blue600,
                        modifier = Modifier.padding(top = 6.dp).pressable { showArchive = !showArchive })
                }
            }
            if (showArchive) items(w.archivedCfa, key = { "cfa-" + it.id }) { t -> TxItem(t, s.hidden, { detail = t }, Modifier.padding(horizontal = 20.dp)) }
        }
    }
    detail?.let { TxDetailSheet(it, s.hidden) { detail = null } }
}

/** One row of a card whose rows are separate lazy items: the first row carries the top corners, the last the bottom ones; the 1 dp edge runs round the whole card. */
internal fun Modifier.cardSlice(first: Boolean, last: Boolean): Modifier = this.then(Modifier.drawBehind {
    val r = com.omwallet.core.design.OmRadius.M.toPx(); val w = 1.dp.toPx()
    /* the shape is drawn taller than the row on the sides where the card goes on, and cut to the row */
    val top = if (first) 0f else -2 * r; val bottom = size.height + if (last) 0f else 2 * r
    clipRect {
        drawRoundRect(OmColors.Card, Offset(0f, top), Size(size.width, bottom - top), CornerRadius(r))
        drawRoundRect(OmColors.Edge, Offset(w / 2, top + w / 2), Size(size.width - w, bottom - top - w), CornerRadius(r - w / 2), style = Stroke(w))
        if (!first) drawLine(OmColors.Edge, Offset(64.dp.toPx(), 0f), Offset(size.width, 0f), w)
    }
})
