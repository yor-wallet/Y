package com.omwallet.feature.member

import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.background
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
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.LifecycleStartEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import com.omwallet.core.data.Catalog
import com.omwallet.core.data.Direction
import com.omwallet.core.data.Fmt
import com.omwallet.core.data.Names
import com.omwallet.core.data.NetProof
import com.omwallet.core.data.OmGraph
import com.omwallet.core.data.OpType
import com.omwallet.core.data.Receipt
import com.omwallet.core.data.ReceiptLine
import com.omwallet.core.data.ReceiptRow
import com.omwallet.core.data.Stage
import com.omwallet.core.data.Status
import com.omwallet.core.data.Tx
import com.omwallet.core.design.EmptyState
import com.omwallet.core.design.FitText
import com.omwallet.core.design.FromTo
import com.omwallet.core.design.GlassCard
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmPrimaryButton
import com.omwallet.core.design.SkeletonRows
import com.omwallet.core.design.StatusChip
import com.omwallet.core.design.StatusSteps
import com.omwallet.core.design.pressable
import com.omwallet.core.design.riseIn
import com.omwallet.core.network.ApiException
import com.omwallet.core.ui.AmvoraTag
import com.omwallet.core.ui.Fact
import com.omwallet.core.ui.Hair
import com.omwallet.core.ui.copyText
import com.omwallet.core.ui.shortHash
import com.omwallet.core.ui.LocalNotices
import com.omwallet.core.ui.OmPage
import com.omwallet.core.ui.R
import com.omwallet.core.ui.SoftAction
import com.omwallet.core.ui.dateTime
import com.omwallet.core.ui.errorText
import com.omwallet.core.ui.isInProgress
import com.omwallet.core.ui.omGraph
import com.omwallet.core.ui.omViewModel
import com.omwallet.core.ui.openUrl
import com.omwallet.core.ui.signedQty
import com.omwallet.core.ui.stageText
import com.omwallet.core.ui.stageTone
import com.omwallet.core.ui.txTitle
import com.omwallet.core.ui.typeTitle
import com.omwallet.core.ui.withdrawalSteps
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/** [missing]: the server knows no such operation for this person; [failed]: no answer yet, which is not the same thing; [prices]: those of the moment the page was opened, they do not move under one's eyes. */
data class OperationState(
    val tx: Tx? = null, val missing: Boolean = false, val failed: Boolean = false, val reason: String? = null, val proof: NetProof? = null, val hidden: Boolean = false, val prices: Map<String, Double> = emptyMap(),
)

/* 16.0.0 — one operation, for its page and for its receipt. What is already known is shown at once; while it is on its way it is read again every ten seconds, as long as the page is seen;
   once it is over, what only exists at the end is added: when, in which block (its page), why it was refused (its receipt). */
class OperationViewModel(private val g: OmGraph, private val id: String, private val receipt: Boolean) : ViewModel() {
    private val local = MutableStateFlow(OperationState())
    private var watching: Job? = null
    private fun known(): Tx? = g.wallet.state.value.let { w -> (w.transactions.asSequence() + w.archivedCfa.asSequence()).firstOrNull { it.id == id || it.reference == id } }
    val state: StateFlow<OperationState> = combine(g.wallet.state, g.prefs.prefs, local) { _, p, l -> l.copy(tx = l.tx ?: known(), hidden = p.hideBalance) }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), OperationState())

    init { if (receipt) viewModelScope.launch { val q = g.market.state.first { it.quotes.isNotEmpty() }.quotes; local.update { it.copy(prices = q.mapValues { e -> e.value.price }) } } }

    fun watch(on: Boolean) {
        watching?.cancel()
        watching = if (!on) null else viewModelScope.launch {
            while (true) {
                val t = try { g.wallet.detail(id).also { d -> local.update { it.copy(tx = d ?: it.tx, missing = d == null, failed = false) } } }
                    catch (_: ApiException) { local.update { it.copy(failed = true) }; null }
                if (t == null && known() == null) return@launch                              /* nothing to follow: the person asks again */
                if (t != null && Status.tx(t).over) { finish(t); return@launch }
                delay(EVERY)
            }
        }
    }
    fun retry() { local.update { it.copy(failed = false, missing = false) }; watch(true) }

    private suspend fun finish(t: Tx) {
        /* it ended while one was looking: the balances and the lists behind this page follow */
        if (known()?.let { !Status.tx(it).over } == true) g.auth.userId?.let { g.wallet.refresh(it) }
        if (receipt) { if (Status.tx(t) == Stage.Failed && local.value.reason == null) g.wallet.reason(id)?.let { r -> local.update { it.copy(reason = r) } }; return }
        if (Status.tx(t) != Stage.Done || local.value.proof != null) return
        /* a transfer that has just gone is sealed within the minute: a few more questions, never for an old one */
        var left = if (System.currentTimeMillis() - maxOf(t.confirmedAt, t.createdAt) < 5 * 60_000L) 6 else 0
        while (true) { val p = g.net.proof(id); if (p != null) { local.update { it.copy(proof = p) }; return }; if (left-- <= 0) return; delay(EVERY) }
    }
    private companion object { const val EVERY = 10_000L }
}

/* waiting, no answer, or an operation that is not this person's: said plainly, nothing invented in its place */
@Composable
internal fun NoOperation(s: OperationState, onRetry: () -> Unit) = when {
    s.missing -> EmptyState(stringResource(R.string.rc_gone), stringResource(R.string.rc_gone_b), Modifier.padding(horizontal = 24.dp, vertical = 24.dp), art = false)
    s.failed -> Column(Modifier.fillMaxWidth().padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text(errorText("network"), style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary, textAlign = TextAlign.Center)
        SoftAction(stringResource(R.string.retry), Modifier.testTag("op_retry"), onClick = onRetry)
    }
    else -> SkeletonRows(4, Modifier.padding(horizontal = 20.dp))
}

@Composable
fun OperationScreen(id: String, onBack: () -> Unit, onReceipt: (String) -> Unit) {
    val g = omGraph(); val vm = omViewModel { OperationViewModel(it, id, receipt = false) }
    val s by vm.state.collectAsStateWithLifecycle(); val net by g.net.state.collectAsStateWithLifecycle()
    LifecycleStartEffect(Unit) { vm.watch(true); onStopOrDispose { vm.watch(false) } }
    var block by remember { mutableStateOf<Long?>(null) }
    OmPage(stringResource(R.string.td_t), onBack, tag = "op") {
        val t = s.tx
        if (t == null) { item(key = "none") { NoOperation(s, vm::retry) }; return@OmPage }
        val stage = Status.tx(t); val bank = t.type == OpType.BankWithdrawal || t.type == OpType.CryptoToBank
        item(key = "top") { Top(t, stage, s.hidden) }
        if (bank || t.type == OpType.CryptoWithdrawal) item(key = "steps") { GlassCard(Modifier.padding(horizontal = 16.dp)) { StatusSteps(withdrawalSteps(stage, bank)) } }
        item(key = "facts") { GlassCard(Modifier.padding(horizontal = 16.dp), padding = 18.dp) { Facts(t, stage, s) { block = it } } }
        item(key = "go") {
            Column(Modifier.padding(horizontal = 16.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(4.dp)) {
                OmPrimaryButton(stringResource(R.string.td_rcpt), Modifier.testTag("op_receipt")) { onReceipt(t.id) }
                Report(Names.shownId(t.reference))
            }
        }
    }
    block?.let { BlockSheet(it, net.head?.height, { h -> block = h }) { block = null } }
}

@Composable
private fun Top(t: Tx, stage: Stage, hidden: Boolean) = Column(Modifier.fillMaxWidth().padding(start = 20.dp, end = 20.dp, top = 4.dp, bottom = 8.dp).riseIn(0), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) {
    val no = stage == Stage.Failed || stage == Stage.Cancelled; val swap = t.extra.swap
    val (tint, soft) = when { stage == Stage.Failed -> OmColors.Error to OmColors.ChipDown; no -> OmColors.InkSecondary to OmColors.Track; t.direction == Direction.IN && stage == Stage.Done -> OmColors.Success to OmColors.ChipUp; else -> OmColors.Blue600 to OmColors.AccentSoft }
    Box(Modifier.size(64.dp).clip(RoundedCornerShape(20.dp)).background(soft), contentAlignment = Alignment.Center) {
        OmIcon(when { no -> OmIcons.Close; swap != null -> OmIcons.Swap; t.direction == Direction.IN -> OmIcons.Deposit; else -> OmIcons.Withdraw }, null, tint = tint, size = 28.dp)
    }
    val words = MaterialTheme.typography.titleSmall
    if (swap != null) FromTo(swap.fromAsset, swap.toAsset, words, Modifier.testTag("op_party"), color = OmColors.InkSecondary)
    else Text(t.extra.usbLabel ?: t.counterpartyName ?: txTitle(t), Modifier.testTag("op_party"), style = words, color = OmColors.InkSecondary, textAlign = TextAlign.Center, maxLines = 2, overflow = TextOverflow.Ellipsis)
    FitText(Fmt.masked(signedQty(t), hidden), Modifier.fillMaxWidth().testTag("op_amount"), style = MaterialTheme.typography.displaySmall.copy(textDirection = TextDirection.Ltr))
    StatusChip(stageText(t), stageTone(stage), Modifier.testTag("op_state"), animated = isInProgress(stage))
}

/* one line per thing the server recorded; a line without data is not drawn */
@Composable
private fun Facts(t: Tx, stage: Stage, s: OperationState, onBlock: (Long) -> Unit) = Column {
    val ctx = LocalContext.current; val notices = LocalNotices.current
    val copied = stringResource(R.string.copied); val refCopied = stringResource(R.string.td_copied); val fpCopied = stringResource(R.string.an_copied)
    val value = MaterialTheme.typography.titleSmall; val mono = MaterialTheme.typography.labelMedium.copy(fontFamily = FontFamily.Monospace, textDirection = TextDirection.Ltr)
    fun copy(text: String, said: String) { copyText(ctx, text); notices.say(said) }
    var first = true
    @Composable fun line(tag: String, label: Int, onClick: (() -> Unit)? = null, icon: Int? = null, what: @Composable () -> Unit) { if (!first) Hair(); first = false; Fact(stringResource(label), onClick, icon, Modifier.testTag(tag)) { Box(Modifier.weight(1f, fill = false)) { what() } } }
    @Composable fun words(text: String, strong: Boolean = false) = Text(text, style = value, color = if (strong) OmColors.Blue600 else OmColors.Ink, textAlign = TextAlign.End, maxLines = 3, overflow = TextOverflow.Ellipsis)

    line("op_type", R.string.td_type) { words(typeTitle(t.type)) }
    line("op_date", R.string.detail_date) { words(dateTime(t.createdAt)) }
    if (stage == Stage.Done && t.confirmedAt > 0) line("op_conf", R.string.td_conf) { words(dateTime(t.confirmedAt)) }
    val member = Names.shownId(t.counterpartyId).takeIf { it.isNotEmpty() && t.counterpartyName != Names.HOUSE }
    if (member != null) line("op_member", R.string.f_wallet_id) { words(member) }
    val inside = t.type == OpType.CryptoTransfer || t.type == OpType.UsbLoad || t.type == OpType.UsbSpend || t.type == OpType.UsbRestore
    if (inside) line("op_net", R.string.detail_network) { AmvoraTag() } else t.network?.let { n -> line("op_net", R.string.detail_network) { words(Catalog.network(n)?.name ?: n) } }
    t.address?.let { a -> line("op_addr", R.string.detail_address, { copy(a, copied) }, OmIcons.Copy) { Text(shortHash(a), style = mono, color = OmColors.Ink) } }
    /* the same answer as the receipt: a fee, « free », or nothing where the server records none */
    val fee: ReceiptRow? = remember(t) { Receipt.of(t) { null }.rows.firstOrNull { it.line == ReceiptLine.Fee || it.line == ReceiptLine.NetFee } }
    if (fee != null) line("op_fee", R.string.detail_fee) { words(fee.value?.let { if (s.hidden) "••••" else it } ?: stringResource(R.string.rc_free)) }
    line("op_ref", R.string.detail_reference, { copy(Names.shownId(t.reference), refCopied) }, OmIcons.Copy) { words(Names.shownId(t.reference), strong = true) }
    t.note?.takeIf { it.isNotBlank() }?.let { n -> line("op_note", R.string.detail_note) { words(n) } }
    t.extra.hash?.let { h -> val url = Catalog.explorerUrl(t.network, h); line("op_hash", R.string.rc_hash, { if (url != null) openUrl(ctx, url) else copy(h, copied) }, if (url != null) OmIcons.Globe else OmIcons.Copy) { Text(shortHash(h), style = mono, color = OmColors.Ink) } }
    s.proof?.let { p ->
        line("op_block", R.string.an_bl, { onBlock(p.block) }, OmIcons.Chevron) { words(p.block.toString()) }
        line("op_print", R.string.an_fp, { copy(p.digest, fpCopied) }, OmIcons.Copy) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                if (!p.intact) OmIcon(OmIcons.Warn, stringResource(R.string.an_alt, Names.shownId(t.reference)), Modifier.testTag("op_changed"), tint = OmColors.Error, size = 16.dp)
                Text(shortHash(p.digest), style = mono, color = if (p.intact) OmColors.Ink else OmColors.Error)
            }
        }
    }
}

/* the mail application opens on a message that already carries the reference; without one, the address is copied */
@Composable
private fun Report(reference: String) {
    val ctx = LocalContext.current; val notices = LocalNotices.current; val copied = stringResource(R.string.copied)
    Box(Modifier.fillMaxWidth().heightIn(min = 48.dp).testTag("op_help").pressable {
        val i = Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:" + Names.CONTACT + "?subject=" + Uri.encode("Amvora $reference")))
        try { ctx.startActivity(i) } catch (_: ActivityNotFoundException) { copyText(ctx, Names.CONTACT); notices.say(copied) }
    }, contentAlignment = Alignment.Center) { Text(stringResource(R.string.td_help), style = MaterialTheme.typography.labelMedium, color = OmColors.InkSecondary) }
}
