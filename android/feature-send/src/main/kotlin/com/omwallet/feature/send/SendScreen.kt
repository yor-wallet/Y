package com.omwallet.feature.send

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import com.omwallet.core.data.AssetPosition
import com.omwallet.core.data.Catalog
import com.omwallet.core.data.Fmt
import com.omwallet.core.data.Names
import com.omwallet.core.data.OmGraph
import com.omwallet.core.data.Recipient
import com.omwallet.core.data.Stage
import com.omwallet.core.data.Status
import com.omwallet.core.data.UsbKeysRepository
import com.omwallet.core.data.Validation
import com.omwallet.core.design.AssetLogo
import com.omwallet.core.design.ChipTone
import com.omwallet.core.design.EmptyState
import com.omwallet.core.design.FieldError
import com.omwallet.core.design.FromTo
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmPrimaryButton
import com.omwallet.core.design.OmSecondaryButton
import com.omwallet.core.design.OmSheet
import com.omwallet.core.design.OutcomeMark
import com.omwallet.core.design.StatusChip
import com.omwallet.core.design.StatusSteps
import com.omwallet.core.design.cascade
import com.omwallet.core.design.riseIn
import com.omwallet.core.network.ApiException
import com.omwallet.core.ui.AmountField
import com.omwallet.core.ui.AmvoraTag
import com.omwallet.core.ui.FormCard
import com.omwallet.core.ui.Line
import com.omwallet.core.ui.Lines
import com.omwallet.core.ui.OmPage
import com.omwallet.core.ui.OmTextField
import com.omwallet.core.ui.PauseSheet
import com.omwallet.core.ui.PersonLine
import com.omwallet.core.ui.PinSheet
import com.omwallet.core.ui.R
import com.omwallet.core.ui.SealCard
import com.omwallet.core.ui.Tile
import com.omwallet.core.ui.Tiles
import com.omwallet.core.ui.errorText
import com.omwallet.core.ui.internalSteps
import com.omwallet.core.ui.isInProgress
import com.omwallet.core.ui.ltr
import com.omwallet.core.ui.omGraph
import com.omwallet.core.ui.omViewModel
import com.omwallet.core.ui.stageOutcome
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.launch
import java.math.BigDecimal

/* A transfer between members (16.0.0, as on the site): it goes over the Amvora network, one line per crypto — the server takes the amount from all the wallets of that crypto
   and settles it in the same operation. The screen only ever says what the server answered. */
sealed interface Lookup {
    data object Idle : Lookup
    data object Searching : Lookup
    data class Found(val r: Recipient) : Lookup
    data object NotFound : Lookup
    data class Failed(val code: String) : Lookup
}
data class Sent(val txId: String?, val reference: String?, val amount: String, val to: String, val status: String)
data class SendForm(val to: String = "", val lookup: Lookup = Lookup.Idle, val submitting: Boolean = false, val error: String? = null, val uncertain: Boolean = false,
                    val key: String? = null, val sent: Sent? = null)
data class SendUiState(val form: SendForm = SendForm(), val sources: List<AssetPosition> = emptyList(), val sentStage: Stage? = null)

class SendViewModel(private val g: OmGraph) : ViewModel() {
    private val form = MutableStateFlow(SendForm())
    val state: StateFlow<SendUiState> = combine(form, g.wallet.state) { f, w ->
        val from = w.positions.filter { it.available > 0 && Catalog.asset(it.asset) != null }
        /* the line in the history when it is there, else the status the server answered with (confirmed at once since 20.1.1.68) */
        val stage = f.sent?.let { sent -> w.transactions.firstOrNull { it.id == sent.txId }?.let(Status::tx) ?: Status.internal(sent.status) }
        SendUiState(f, from, stage)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), SendUiState())
    private var lookupJob: Job? = null
    private var pollJob: Job? = null

    private fun complete(v: String) = if (v.contains('@')) Validation.emailOk(v) else UsbKeysRepository.memberId(v).length >= 8
    fun to(v: String) {
        form.update { it.copy(to = v, lookup = Lookup.Idle, error = null) }
        lookupJob?.cancel()
        if (!complete(v)) return
        lookupJob = viewModelScope.launch {
            delay(450)                                                  /* debounce while typing */
            form.update { it.copy(lookup = Lookup.Searching) }
            val r = try { g.money.findMember(v)?.let { Lookup.Found(it) } ?: Lookup.NotFound } catch (e: ApiException) { Lookup.Failed(e.code) }
            if (form.value.to == v) form.update { it.copy(lookup = r) }
        }
    }

    fun prepare() { if (form.value.key == null) form.update { it.copy(key = g.money.newIdempotencyKey()) } }
    fun forgetKey() { form.update { it.copy(key = null, error = null, uncertain = false) } }

    fun submit(to: Recipient, asset: String, amount: BigDecimal, note: String, grant: String) {
        if (form.value.submitting) return
        /* after a refusal the next try is a new send; after a lost answer it is still the same one (its key was kept) */
        val key = form.value.key ?: g.money.newIdempotencyKey()
        form.update { it.copy(submitting = true, error = null, key = key) }
        viewModelScope.launch {
            try {
                val r = g.money.sendInternal(to.yorId, asset, Catalog.AMVORA, amount, note, key, grant)
                form.update { it.copy(submitting = false, sent = Sent(r.id, r.reference, Fmt.qty(amount.toDouble(), asset), to.displayName, r.status)) }
                g.auth.userId?.let { g.wallet.refresh(it) }
                pollJob?.cancel()
                pollJob = viewModelScope.launch { while (true) { delay(15_000); g.auth.userId?.let { g.wallet.refresh(it) } } }   /* the status follows the server */
            } catch (e: ApiException) {
                /* uncertain: keep the SAME key, a retry can never create a second send */
                form.update { it.copy(submitting = false, error = e.code, uncertain = e.uncertain, key = if (e.uncertain) key else null) }
            }
        }
    }
    fun reset() { pollJob?.cancel(); form.value = SendForm() }
}

@Composable
fun SendScreen(initialAsset: String?, onBack: () -> Unit, onActivity: () -> Unit, onReceipt: (String) -> Unit = {}, initialTo: String? = null) {
    val vm = omViewModel { SendViewModel(it) }
    val s by vm.state.collectAsStateWithLifecycle()
    val f = s.form
    var pick by rememberSaveable { mutableStateOf<String?>(null) }
    var amount by rememberSaveable { mutableStateOf("") }
    var note by rememberSaveable { mutableStateOf("") }
    var tried by rememberSaveable { mutableStateOf(false) }
    var review by remember { mutableStateOf(false) }
    var pin by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { if (initialTo != null && f.to.isEmpty()) vm.to(Names.shownId(initialTo)) }
    LaunchedEffect(s.sources) { if (s.sources.none { it.asset == pick }) pick = (s.sources.firstOrNull { it.asset == initialAsset } ?: s.sources.firstOrNull())?.asset }
    val from = s.sources.firstOrNull { it.asset == pick }
    val sym = from?.asset ?: ""
    val dp = Catalog.asset(sym)?.dp ?: 6
    val aErr = Validation.checkAmount(amount, dp, from?.available ?: 0.0)
    val found = (f.lookup as? Lookup.Found)?.r?.takeIf { !it.self }
    val sent = f.sent
    val g = omGraph(); var sealed by remember(sent?.txId) { mutableStateOf<Long?>(null) }
    /* the transfers are in pause: said as soon as the recipient is there, and nothing leaves */
    val scope = rememberCoroutineScope(); var paused by remember { mutableLongStateOf(0L) }; var asking by remember { mutableStateOf(false) }
    LaunchedEffect(found?.yorId) { if (found != null) paused = g.standing.pause() }
    /* something changed while the server was being asked: what was on its way is dropped, no review opens by itself */
    var going by remember { mutableStateOf<Job?>(null) }
    LaunchedEffect(f.to, pick, amount, note) { going?.cancel(); going = null; asking = false }
    LaunchedEffect(sent?.txId, s.sentStage) { if (s.sentStage == Stage.Done) sent?.txId?.let { id -> sealed = g.net.proof(id)?.block } }

    OmPage(stringResource(R.string.si_title), onBack, tag = "send") {
        if (sent != null) {
            item { SentCard(sent, s.sentStage ?: Stage.Pending, onActivity, onReceipt) { vm.reset(); amount = ""; note = ""; tried = false } }
            /* confirmed: the block of the private network that has just sealed it */
            sealed?.let { item(key = "sealed") { SealCard(it, Modifier.riseIn(1)) } }
            return@OmPage
        }
        if (s.sources.isEmpty()) { item { FormCard { EmptyState(stringResource(R.string.send_no_funds_t), stringResource(R.string.send_no_funds_b), Modifier.fillMaxWidth()) } }; return@OmPage }
        item {
            FormCard {
                val wrong = when (val l = f.lookup) {
                    is Lookup.Found -> if (l.r.self) stringResource(R.string.si_self) else null
                    Lookup.NotFound -> stringResource(R.string.si_nf)
                    is Lookup.Failed -> errorText(l.code)
                    else -> if (tried && f.lookup == Lookup.Idle) stringResource(R.string.si_nf) else null
                }
                OmTextField(f.to, vm::to, stringResource(R.string.si_to), "send_to", hint = "FRD-A1B2C3", ltr = true, keyboard = androidx.compose.ui.text.input.KeyboardType.Email, error = wrong)
                AnimatedVisibility(f.lookup == Lookup.Searching) { Text(stringResource(R.string.send_searching), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary) }
                AnimatedVisibility(found != null) { found?.let { PersonLine(ltr(it.displayName), ltr(Names.shownId(it.yorId))) } }
            }
        }
        item {
            FormCard(stringResource(R.string.si_asset)) {
                Tiles(s.sources.map { x -> Tile(x.asset, x.asset, ltr(Fmt.num(x.available, x.asset))) { AssetLogo(x.asset, 38.dp) } }, pick) { if (it != pick) { pick = it; amount = ""; vm.forgetKey() } }
            }
        }
        item {
            FormCard {
                val bad = if (tried || amount.isNotEmpty()) when (aErr) {
                    null -> null
                    Validation.AmountError.TooManyDecimals -> stringResource(R.string.e_decimals, dp)
                    Validation.AmountError.Insufficient -> stringResource(R.string.e_insufficient_balance)
                    else -> stringResource(R.string.e_amount)
                } else null
                AmountField(amount, { amount = it; vm.forgetKey() }, stringResource(R.string.f_amount), sym, "send_amount", error = bad, onMax = { amount = Fmt.whole(from?.available ?: 0.0, dp); vm.forgetKey() })
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Text(stringResource(R.string.wd_available, ltr(Fmt.qty(from?.available ?: 0.0, sym))), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary)
                    AmvoraTag()
                }
                OmTextField(note, { if (it.length <= 140) note = it }, stringResource(R.string.si_note), "send_note")
            }
        }
        item {
            OmPrimaryButton(stringResource(R.string.f_continue), Modifier.padding(horizontal = 16.dp).testTag("send_go"), loading = asking) {
                tried = true
                if (!asking && found != null && from != null && aErr == null && Validation.parseAmount(amount, dp) != null) going = scope.launch {
                    asking = true; val until = g.standing.pause(force = true); ensureActive()
                    asking = false; paused = until; if (until == 0L) { vm.prepare(); review = true }
                }
            }
        }
    }

    if (paused > 0) PauseSheet(paused) { paused = 0 }
    if (review && found != null && from != null) {
        val v = Validation.parseAmount(amount, dp)
        if (!pin && v != null) OmSheet(stringResource(R.string.si_review), { if (!f.submitting) review = false }, dismissible = !f.submitting) { Review(sym, v.toDouble(), found, note, f, onSend = { pin = true }) { review = false } }
        if (pin && v != null) PinSheet(onGranted = { grant -> pin = false; vm.submit(found, sym, v, note, grant) }, onDismiss = { pin = false })
        if (f.sent != null) review = false
    }
}

@Composable
private fun Review(sym: String, amount: Double, to: Recipient, note: String, f: SendForm, onSend: () -> Unit, onCancel: () -> Unit) {
    val g = omGraph()
    val market by g.market.state.collectAsStateWithLifecycle()
    Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        AssetLogo(sym, 48.dp)
        Text(ltr(Fmt.qty(amount, sym)), style = MaterialTheme.typography.displaySmall, color = OmColors.Ink, textAlign = TextAlign.Center)
        market.quotes[sym]?.price?.let { Text(ltr("≈ " + Fmt.money(amount * it)), style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary) }
    }
    Lines(listOfNotNull(
        Line(stringResource(R.string.si_found), to.displayName), Line(stringResource(R.string.f_wallet_id), ltr(Names.shownId(to.yorId))),
        Line(stringResource(R.string.wd_network), stringResource(R.string.f_net_amvora)), Line(stringResource(R.string.detail_fee), ltr("0 $sym")),
        note.trim().ifEmpty { null }?.let { Line(stringResource(R.string.detail_note), it) }, Line(stringResource(R.string.f_debited), ltr(Fmt.qty(amount, sym)), strong = true),
    ))
    f.error?.let { FieldError(errorText(if (f.uncertain) "network" else it)) }
    OmPrimaryButton(stringResource(R.string.send_submit), Modifier.testTag("send_confirm"), loading = f.submitting, onClick = onSend)
    OmSecondaryButton(stringResource(R.string.cancel), enabled = !f.submitting, onClick = onCancel)
}

/* 15.6.0 — a large mark that tells the truth: an orbit while the transfer is on its way, the check ONLY when the server says it is done, a cross if it was refused;
   then the lines of the result come out one after the other */
@Composable
private fun SentCard(sent: Sent, stage: Stage, onActivity: () -> Unit, onReceipt: (String) -> Unit, onAgain: () -> Unit) = FormCard {
    Box(Modifier.fillMaxWidth().padding(bottom = 4.dp), contentAlignment = Alignment.Center) { OutcomeMark(stageOutcome(stage), size = 84.dp) }
    Text(stringResource(if (stage == Stage.Done) R.string.st_transfer_confirmed else R.string.send_done_t), style = MaterialTheme.typography.titleLarge, color = OmColors.Ink, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth().cascade(0))
    Box(Modifier.fillMaxWidth().cascade(1), contentAlignment = Alignment.Center) { FromTo(sent.amount, sent.to, MaterialTheme.typography.headlineSmall) }
    sent.reference?.let { Text(stringResource(R.string.detail_reference) + " " + ltr(it), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth().cascade(2)) }
    StatusSteps(internalSteps(stage), Modifier.fillMaxWidth().cascade(3))
    if (isInProgress(stage)) Box(Modifier.fillMaxWidth().cascade(4), contentAlignment = Alignment.Center) { StatusChip(stringResource(R.string.st_internal_pending), ChipTone.Pending, animated = true) }
    val id = sent.txId.takeIf { stage == Stage.Done }
    if (id != null) OmPrimaryButton(stringResource(R.string.td_rcpt), Modifier.cascade(5).testTag("send_receipt")) { onReceipt(id) } else OmPrimaryButton(stringResource(R.string.nav_activity), Modifier.cascade(5), onClick = onActivity)
    OmSecondaryButton(stringResource(R.string.send_another), Modifier.cascade(6), onClick = onAgain)
}
