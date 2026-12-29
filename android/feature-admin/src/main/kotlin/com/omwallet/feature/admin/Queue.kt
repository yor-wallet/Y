package com.omwallet.feature.admin

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.repeatOnLifecycle
import androidx.lifecycle.viewModelScope
import com.omwallet.core.data.Fmt
import com.omwallet.core.design.ChipTone
import com.omwallet.core.design.EmptyState
import com.omwallet.core.design.ErrorState
import com.omwallet.core.design.FieldError
import com.omwallet.core.design.GlassCard
import com.omwallet.core.design.GlassSquare
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmPrimaryButton
import com.omwallet.core.design.OmSecondaryButton
import com.omwallet.core.design.OmSheet
import com.omwallet.core.design.RefHeader
import com.omwallet.core.design.SkeletonRows
import com.omwallet.core.design.StatusChip
import com.omwallet.core.design.pressable
import com.omwallet.core.network.ApiException
import com.omwallet.core.ui.Fact
import com.omwallet.core.ui.Hair
import com.omwallet.core.ui.LocalNotices
import com.omwallet.core.ui.OmTextField
import com.omwallet.core.ui.PersonLine
import com.omwallet.core.ui.R
import com.omwallet.core.ui.copyText
import com.omwallet.core.ui.errorRes
import com.omwallet.core.ui.loadError
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.math.BigDecimal

/* 16.0.0 — the lists of the administration: things that wait for a decision, then those already decided. What was just decided stays in its place, marked, until the list is
   read again: the next touch can never land on another one. The server checks at each call who is asking. */
data class QueueState<T>(val filter: Int = 0, val loading: Boolean = true, val error: String? = null, val items: List<T> = emptyList(), val touched: Set<String> = emptySet(), val busy: String? = null, val failed: Pair<String, String>? = null, val fresh: Int = 0)

class QueueModel<T : Any>(private val id: (T) -> String, private val read: suspend (Int) -> List<T>) : ViewModel() {
    private val _s = MutableStateFlow(QueueState<T>())
    val state: StateFlow<QueueState<T>> = _s.asStateFlow()
    private var reading: Job? = null
    init { load() }

    fun pick(filter: Int) { if (filter != _s.value.filter) { _s.value = QueueState(filter); load() } }
    fun load() {
        reading?.cancel()
        reading = viewModelScope.launch {
            _s.update { it.copy(loading = true, error = null, failed = null) }
            try { val l = read(_s.value.filter); _s.update { it.copy(loading = false, items = l, touched = emptySet(), fresh = 0) } }
            catch (e: ApiException) { _s.update { it.copy(loading = false, error = e.code) } }
        }
    }
    /* one thing at a time; [work] answers with what the thing has become */
    fun act(x: T, then: () -> Unit = {}, work: suspend () -> T) {
        if (_s.value.busy != null) return
        val k = id(x); _s.update { it.copy(busy = k, failed = null) }
        viewModelScope.launch {
            try { val now = work(); _s.update { s -> s.copy(busy = null, items = s.items.map { if (id(it) == k) now else it }, touched = s.touched + k) }; then() }
            catch (e: ApiException) { _s.update { it.copy(busy = null, failed = k to e.code) } }
        }
    }
    /* what those already on screen have become, without moving any of them */
    suspend fun renew() { try { val l = read(-1); _s.update { s -> s.copy(items = s.items.map { old -> l.firstOrNull { id(it) == id(old) } ?: old }) } } catch (_: ApiException) {} }
    /* every twenty seconds while the list of what waits is looked at: what arrived is announced, never pushed under the finger */
    suspend fun watch() {
        while (true) {
            delay(20_000); val s = _s.value
            if (s.filter != 0 || s.loading || s.busy != null || s.error != null) continue
            try { val l = read(0); _s.update { now -> if (now.filter != 0 || now.loading) now else now.copy(fresh = l.count { x -> now.items.none { id(it) == id(x) } }) } } catch (_: ApiException) {}
        }
    }
}

internal fun deskError(code: String): Int = when (code) {
    "invalid_state", "not_found" -> R.string.ad_e_state
    "already_decided" -> R.string.ad_e_decided
    "invalid_tx_hash" -> R.string.ad_e_hash
    "tx_hash_already_used" -> R.string.ad_e_used
    "reason_required" -> R.string.ad_reason_e
    else -> errorRes(code).let { if (it == R.string.e_unknown) R.string.ad_e_generic else it }
}
internal fun rials(v: Double): String = Fmt.full(BigDecimal.valueOf(v), "OMR") + " OMR"
internal fun rials(v: BigDecimal): String = Fmt.full(v, "OMR") + " OMR"

/* the page of a list: its choices, then one card for each thing */
@Composable
internal fun <T : Any> QueuePage(title: String, vm: QueueModel<T>, choices: List<String>, id: (T) -> String, onBack: () -> Unit, empty: String = stringResource(R.string.ad_none), card: @Composable (T, QueueState<T>) -> Unit) {
    val s by vm.state.collectAsStateWithLifecycle()
    val owner = LocalLifecycleOwner.current
    LaunchedEffect(vm) { owner.lifecycle.repeatOnLifecycle(Lifecycle.State.STARTED) { vm.watch() } }
    LazyColumn(Modifier.fillMaxSize().imePadding().testTag("adm_list"), contentPadding = PaddingValues(bottom = 40.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item(key = "head") { RefHeader(title, onBack, stringResource(R.string.back), trailing = { GlassSquare(OmIcons.Refresh, stringResource(R.string.refresh), Modifier.testTag("adm_refresh")) { vm.load() } }) }
        item(key = "choices") { Choices(choices, s.filter) { vm.pick(it) } }
        if (s.fresh > 0) item(key = "fresh") {
            Text(stringResource(R.string.ad_new, s.fresh.toString()), Modifier.padding(horizontal = 16.dp).fillMaxWidth().clip(RoundedCornerShape(50)).background(OmColors.AccentSoft).testTag("adm_new").pressable(role = Role.Button) { vm.load() }.padding(horizontal = 16.dp, vertical = 14.dp),
                style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold), color = OmColors.Blue600, textAlign = TextAlign.Center)
        }
        val e = s.error
        when {
            e != null -> item(key = "error") { Box(Modifier.testTag("adm_error").padding(16.dp)) { ErrorState(loadError(e), stringResource(R.string.retry)) { vm.load() } } }
            s.loading && s.items.isEmpty() -> item(key = "wait") { SkeletonRows(4, Modifier.padding(horizontal = 20.dp)) }
            s.items.isEmpty() -> item(key = "empty") { EmptyState(empty, "", Modifier.padding(16.dp)) }
            else -> items(s.items, key = id) { card(it, s) }
        }
    }
}

/* the choices above a list, one line that slides sideways */
@Composable
internal fun Choices(labels: List<String>, selected: Int, onPick: (Int) -> Unit) = LazyRow(contentPadding = PaddingValues(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
    itemsIndexed(labels) { i, l ->
        val on = i == selected; val shape = RoundedCornerShape(50)
        Box(Modifier.heightIn(min = 42.dp).clip(shape).background(if (on) OmColors.Blue600 else OmColors.Card).border(1.dp, if (on) OmColors.Blue600 else OmColors.Edge, shape).testTag("f_$i").semantics { this.selected = on }.pressable(role = Role.Tab) { onPick(i) }.padding(horizontal = 18.dp), contentAlignment = Alignment.Center) {
            Text(l, style = MaterialTheme.typography.labelLarge, color = if (on) OmColors.OnAccent else OmColors.InkSecondary, maxLines = 1)
        }
    }
}

@Composable
internal fun CaseCard(id: String, over: Boolean, content: @Composable ColumnScope.() -> Unit) = GlassCard(Modifier.padding(horizontal = 16.dp).testTag("case_$id").alpha(if (over) .7f else 1f), padding = 16.dp, spacing = 10.dp, content = content)

/* who is asking: the whole name (it is compared with a document or an account) and their number in Amvora */
@Composable
internal fun Asker(name: String, id: String, status: String, tone: ChipTone) = PersonLine(name, id.ifEmpty { null }, end = { StatusChip(status, tone) })

/* a line of a card. [copy]: what is copied when it is touched */
@Composable
internal fun Detail(label: String, value: String, copy: String? = null, first: Boolean = false, tag: String? = null, left: Boolean = false, onClick: (() -> Unit)? = null, icon: Int? = null) {
    val ctx = LocalContext.current; val notices = LocalNotices.current; val said = stringResource(R.string.copied)
    if (!first) Hair()
    Fact(label, onClick ?: copy?.let { c -> { copyText(ctx, c); notices.say(said) } }, icon ?: if (copy != null) OmIcons.Copy else null, if (tag != null) Modifier.testTag(tag) else Modifier) {
        Text(value, style = MaterialTheme.typography.titleSmall.copy(textDirection = if (left) TextDirection.Ltr else TextDirection.Content), color = OmColors.Ink, textAlign = TextAlign.End)
    }
}
@Composable
internal fun Details(vararg lines: Triple<Int, String?, Boolean>) = Column(Modifier.fillMaxWidth()) {
    var first = true
    lines.forEach { (label, value, copy) -> if (!value.isNullOrBlank()) { Detail(stringResource(label), value, if (copy) value else null, first); first = false } }
}

/* the two answers. [yes] null: only the refusal is left; [more]: a third choice, beside the refusal */
@Composable
internal fun Answers(id: String, yes: String?, no: String?, busy: Boolean, free: Boolean, onYes: () -> Unit, more: (@Composable RowScope.() -> Unit)? = null, onNo: () -> Unit) = Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
    if (yes != null) OmPrimaryButton(yes, Modifier.fillMaxWidth().testTag("yes_$id"), enabled = free, loading = busy, onClick = onYes)
    if (no != null) Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) { OmSecondaryButton(no, Modifier.weight(1f).testTag("no_$id"), enabled = free, onClick = onNo); more?.invoke(this) }
}
@Composable
internal fun <T> Trouble(s: QueueState<T>, id: String) { s.failed?.takeIf { it.first == id }?.let { FieldError(stringResource(deskError(it.second))) } }

/* something to write before an answer. [check]: what is wrong with it, null when it can go */
class Asking(val title: Int, val label: Int, val note: Int? = null, val go: Int = R.string.confirm, val left: Boolean = false, val lines: Int = 1, val check: (String) -> Int? = { null }, val done: (String) -> Unit)
@Composable
internal fun AskSheet(a: Asking, onClose: () -> Unit, above: (@Composable () -> Unit)? = null) {
    var v by remember(a) { mutableStateOf("") }; var wrong by remember(a) { mutableStateOf<Int?>(null) }
    fun send() { wrong = a.check(v); if (wrong == null) { onClose(); a.done(v.trim()) } }
    OmSheet(stringResource(a.title), onClose, note = a.note?.let { stringResource(it) }) {
        above?.invoke()
        OmTextField(v, { v = it; wrong = null }, stringResource(a.label), "sheet_text", lines = a.lines, ltr = a.left, error = wrong?.let { stringResource(it) }, onDone = if (a.lines == 1) ({ send() }) else null)
        OmPrimaryButton(stringResource(a.go), Modifier.fillMaxWidth().testTag("sheet_ok")) { send() }
        OmSecondaryButton(stringResource(R.string.cancel), Modifier.fillMaxWidth(), onClick = onClose)
    }
}
/* a refusal always says why: at least three letters, as the server asks */
internal fun refusal(title: Int = R.string.adm_reject, done: (String) -> Unit) = Asking(title, R.string.adm_reject_reason, go = R.string.adm_reject, lines = 3, check = { if (it.trim().length < 3) R.string.ad_reason_e else null }, done = done)
