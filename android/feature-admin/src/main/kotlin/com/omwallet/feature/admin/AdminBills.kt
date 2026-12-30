package com.omwallet.feature.admin

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.PathOperation
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import com.omwallet.core.data.BillAnswer
import com.omwallet.core.data.Fmt
import com.omwallet.core.data.Names
import com.omwallet.core.data.OmGraph
import com.omwallet.core.data.PaidBill
import com.omwallet.core.data.PayTo
import com.omwallet.core.design.ChipTone
import com.omwallet.core.design.FieldError
import com.omwallet.core.design.GlassCard
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmPrimaryButton
import com.omwallet.core.design.OperatorLogo
import com.omwallet.core.design.SkeletonRows
import com.omwallet.core.design.SlideToConfirm
import com.omwallet.core.design.StatusChip
import com.omwallet.core.design.pressable
import com.omwallet.core.network.ApiException
import com.omwallet.core.ui.CardRows
import com.omwallet.core.ui.FieldLabel
import com.omwallet.core.ui.FormCard
import com.omwallet.core.ui.OmPage
import com.omwallet.core.ui.OmTextField
import com.omwallet.core.ui.R
import com.omwallet.core.ui.SoftBand
import com.omwallet.core.ui.Tile
import com.omwallet.core.ui.Tiles
import com.omwallet.core.ui.errorRes
import com.omwallet.core.ui.ltr
import com.omwallet.core.ui.omViewModel
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.math.BigDecimal
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.time.format.DecimalStyle
import java.time.format.FormatStyle
import java.util.Locale

/* 16.0.0 — BILLS paid by the administrator, as on the site: an operator, a number, the amount that operator gives (good for five minutes), then one slides to pay. It is typed only when nobody could be asked.
   The server takes it from the rials and records it as paid; the application itself pays nothing at the operator. */
private val OPERATORS = listOf("OMANTEL", "OOREDOO", "VODAFONE", "AWASR")
private const val BY_ACCOUNT = "AWASR"          /* knows its customers by an account number */
private const val LOST = "uncertain"
private val GONE = setOf("quote_expired", "quote_not_ready", "quote_not_found")

enum class BillStep { Form, Looking, Found, Expired, Nothing, Unknown, TooMany, Down }
/* [hand]: the amount is typed; [off]: there is no operator to ask, so there is no other way */
data class Bills(
    val operator: String? = null, val number: String = "", val amount: String = "", val hand: Boolean = false, val off: Boolean = false, val step: BillStep = BillStep.Form, val due: BillAnswer.Due? = null,
    val noOperator: Boolean = false, val noNumber: Boolean = false, val noAmount: Boolean = false, val busy: Boolean = false, val why: String? = null, val tries: Int = 0, val paid: PaidBill? = null, val list: List<PaidBill> = emptyList(),
) {
    /* a reference may have letters: no country code in front of it, no telephone keyboard */
    val words get() = operator == BY_ACCOUNT && !hand
    val phone: String? get() = PayTo.phone("OM", "968", number)
    val target: String? get() = phone ?: if (hand) null else number.filterNot { it.isWhitespace() }.uppercase().takeIf { Regex("^[0-9A-Z-]{4,40}$").matches(it) }
    val sum: BigDecimal? get() = PayTo.amount(amount)
    /* the number, for a field that takes only a mobile number: an account is not one */
    fun mobile(): String = phone?.let { PayTo.local("OM", "968", it) } ?: if (words || number.length > 8) "" else number
}

class BillsModel(private val g: OmGraph) : ViewModel() {
    private val _s = MutableStateFlow(Bills()); val state = _s.asStateFlow(); private var asking: Job? = null
    init { list() }
    private fun list() { viewModelScope.launch { try { val l = g.desk.bills(); _s.update { it.copy(list = l) } } catch (_: ApiException) {} } }

    /* an amount belongs to one number at one operator: with another one it is forgotten, and so is the answer still on its way */
    private fun about(change: (Bills) -> Bills) { if (_s.value.busy) return; asking?.cancel(); _s.update { change(it).copy(step = BillStep.Form, due = null, why = null) } }
    fun operator(id: String) { if (id != _s.value.operator) about { f -> val n = f.copy(operator = id); n.copy(number = if (n.words == f.words) f.number else f.mobile(), noOperator = false, noNumber = false) } }
    fun number(v: String) = about { it.copy(number = v.take(40), noNumber = false) }
    fun byHand(on: Boolean) = about { it.copy(hand = on, number = it.mobile(), amount = "", noNumber = false, noAmount = false) }
    fun change() = about { it }
    fun amount(v: String) = _s.update { if (it.busy) it else it.copy(amount = v, noAmount = false, why = null) }

    fun look() {
        val f = _s.value; val op = f.operator; val to = f.target
        if (f.busy || f.step == BillStep.Looking) return
        if (op == null || to == null) { _s.update { it.copy(noOperator = op == null, noNumber = to == null) }; return }
        asking?.cancel(); _s.update { it.copy(step = BillStep.Looking, due = null, why = null, noOperator = false, noNumber = false) }
        asking = viewModelScope.launch {
            val r = g.desk.bill(op, to, f.phone != null)
            _s.update { when (r) {
                is BillAnswer.Due -> it.copy(step = BillStep.Found, due = r)
                BillAnswer.Nothing -> it.copy(step = BillStep.Nothing); BillAnswer.Unknown -> it.copy(step = BillStep.Unknown); BillAnswer.TooMany -> it.copy(step = BillStep.TooMany); BillAnswer.Down -> it.copy(step = BillStep.Down)
                BillAnswer.ByHand -> it.copy(step = BillStep.Form, hand = true, off = true, number = it.mobile())
                is BillAnswer.Wrong -> it.copy(step = BillStep.Form, noOperator = r.what == "invalid_operator", noNumber = r.what != "invalid_operator")
            } }
        }
    }
    /* an amount out of date is no longer offered. Not while a payment is being answered, nor when its answer was lost: the same request, asked again, says what became of it */
    fun late(quote: String) = _s.update { if (it.step == BillStep.Found && it.due?.quote == quote && !it.busy && it.why != LOST) it.copy(step = BillStep.Expired) else it }

    fun pay() {
        val f = _s.value; val d = f.due ?: return
        if (f.busy || f.step != BillStep.Found) return
        if (f.why != LOST && System.currentTimeMillis() >= d.until) { late(d.quote); return }
        send { g.once.run("bill", d.quote) { key -> g.desk.payBill(d.quote, key) } }
    }
    fun payByHand() {
        val f = _s.value; val op = f.operator; val phone = f.phone; val sum = f.sum
        if (f.busy) return
        if (op == null || phone == null || sum == null) { _s.update { it.copy(noOperator = op == null, noNumber = phone == null, noAmount = sum == null, tries = it.tries + 1) }; return }
        send { g.once.run("bill", op, phone, sum.stripTrailingZeros()) { key -> g.desk.payBillByHand(op, phone, sum, key) } }
    }
    private fun send(work: suspend () -> PaidBill) {
        _s.update { it.copy(busy = true, why = null) }
        viewModelScope.launch {
            try {
                val r = work(); _s.update { Bills(operator = it.operator, hand = it.off, off = it.off, list = it.list, paid = r) }; list(); g.auth.userId?.let { g.wallet.refresh(it) }
            } catch (e: ApiException) { _s.update { val f = it.copy(busy = false, tries = it.tries + 1); if (e.uncertain) f.copy(why = LOST) else if (e.code in GONE) f.copy(step = BillStep.Expired) else f.copy(why = e.code) } }
        }
    }
    fun again() = _s.update { it.copy(paid = null) }
}

private fun billError(code: String): Int = when (code) {
    LOST -> R.string.bl_e_uncertain; "insufficient_balance" -> R.string.bl_e_balance; "invalid_state" -> R.string.bl_e_state; "quote_used" -> R.string.bl_e_used; "invalid_amount" -> R.string.bl_e_amount
    else -> errorRes(code).let { if (it == R.string.e_unknown) R.string.bl_e_unknown else it }
}

@Composable
fun BillsPage(onBack: () -> Unit, onReceipt: (String) -> Unit) {
    val vm = omViewModel("adm-bills") { BillsModel(it) }; val s by vm.state.collectAsStateWithLifecycle(); val paid = s.paid
    val field = remember { FocusRequester() }; val keyboard = LocalFocusManager.current; val look = { keyboard.clearFocus(); vm.look() }
    BackHandler(s.busy) {}
    OmPage(if (paid == null) stringResource(R.string.bl_title) else "", { if (!s.busy) onBack() }, step = paid != null, tag = "bills") {
        if (paid != null) { item(key = "paid") { Paid(paid) }
            paid.transaction?.let { tx -> item(key = "sms") { SmsSent(tx, stringResource(R.string.bl_line)) } }
            item(key = "out") { Column(Modifier.padding(horizontal = 16.dp).padding(top = 6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                OmPrimaryButton(stringResource(R.string.mt_done), Modifier.testTag("bl_done"), onClick = onBack)
                Links(*listOfNotNull(paid.transaction?.let { tx -> Triple(R.string.td_rcpt, "bl_receipt") { onReceipt(tx) } }, Triple(R.string.bl_title, "bl_again") { vm.again() }).toTypedArray())
            } }
            return@OmPage
        }
        item(key = "operator") { FormCard {
            FieldLabel(stringResource(R.string.rc_operator))
            Tiles(OPERATORS.map { id -> Tile(id, serviceName(id)) { OperatorLogo(id, serviceName(id), square = 46.dp) } }, s.operator, columns = 4, badge = true) { vm.operator(it) }
            if (s.noOperator) FieldError(stringResource(R.string.bl_e_operator))
        } }
        item(key = "number") { FormCard {
            val bad = if (!s.noNumber) null else stringResource(if (s.hand) R.string.bl_e_phone else R.string.bl_e_target)
            Box(Modifier.focusRequester(field)) {
                if (s.words) OmTextField(s.number, { vm.number(it) }, stringResource(R.string.bl_target), "bl_number", hint = "400000000000", words = true, error = bad)
                else PhoneField(s.number, { vm.number(it) }, "OM", "968", stringResource(R.string.mt_number), "bl_number", "9XXX XXXX", error = bad)
            }
            if (bad == null) Text(stringResource(if (s.words) R.string.bl_ref else R.string.bl_hint), Modifier.padding(start = 2.dp), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary)
        } }
        if (s.hand) byHand(s, vm) else lookedUp(s, vm, look) { vm.change(); field.requestFocus() }
        item(key = "delay") { SoftBand(OmIcons.Clock, stringResource(R.string.bl_delay), Modifier.padding(horizontal = 16.dp)) }
        if (s.list.isNotEmpty()) item(key = "list") { Column(Modifier.padding(horizontal = 16.dp).padding(top = 8.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text(stringResource(R.string.bl_list), Modifier.padding(start = 4.dp), style = MaterialTheme.typography.titleLarge, color = OmColors.Ink)
            GlassCard(padding = 0.dp) { CardRows(s.list, { it.id }, inset = 70.dp) { BillRow(it) } }
        } }
    }
}

/* ---------- the amount comes from the operator ---------- */
private fun LazyListScope.lookedUp(s: Bills, vm: BillsModel, look: () -> Unit, onChange: () -> Unit) {
    val d = s.due; val asked = s.step == BillStep.Form || s.step == BillStep.Looking
    if (asked) item(key = "look") { OmPrimaryButton(stringResource(if (s.step == BillStep.Looking) R.string.bl_looking else R.string.bl_look), Modifier.padding(horizontal = 16.dp).testTag("bl_look"), loading = s.step == BillStep.Looking, icon = OmIcons.Search, onClick = look) }
    when (s.step) {
        BillStep.Form -> item(key = "hand") { PenLink(stringResource(R.string.bl_hand), "bl_hand") { vm.byHand(true) } }
        BillStep.Looking -> item(key = "wait") { FormCard { SkeletonRows(2) } }
        BillStep.Found, BillStep.Expired -> if (d != null) { val over = s.step == BillStep.Expired
            item(key = "ticket") { Ticket(d, over) { vm.late(d.quote) } }
            item(key = "pay") { Column(Modifier.padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                if (over) { FieldError(stringResource(R.string.bl_expired)); OmPrimaryButton(stringResource(R.string.bl_again), Modifier.testTag("bl_renew"), icon = OmIcons.Refresh, onClick = look) }
                else { s.why?.let { FieldError(stringResource(billError(it))) }; SlideToConfirm(stringResource(R.string.bl_slide, ltr(rials(d.amount))), stringResource(R.string.bl_run), s.busy, Modifier.testTag("bl_pay"), failed = s.tries) { vm.pay() } }
            } }
            if (!s.busy) item(key = "change") { PenLink(stringResource(R.string.bl_change), "bl_change", onClick = onChange) }
        }
        BillStep.Nothing -> item(key = "said") { Said(OmIcons.Check, R.string.bl_no_due, R.string.bl_no_due_d) }
        BillStep.Unknown -> item(key = "said") { Said(OmIcons.Warn, R.string.bl_nf, R.string.bl_nf_d) }
        BillStep.TooMany -> item(key = "said") { Said(OmIcons.Warn, R.string.bl_many, R.string.bl_many_d) }
        BillStep.Down -> item(key = "said") { Said(OmIcons.Warn, R.string.bl_down, R.string.bl_down_d) {
            OmPrimaryButton(stringResource(R.string.retry), Modifier.testTag("bl_retry"), icon = OmIcons.Refresh, onClick = look); PenLink(stringResource(R.string.bl_hand), "bl_hand", edge = false) { vm.byHand(true) }
        } }
    }
}
/* what the operator answered when there is no amount to pay */
@Composable
private fun Said(icon: Int, title: Int, text: Int, more: @Composable () -> Unit = {}) = FormCard {
    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        RowTile(icon)
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) { Text(stringResource(title), style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold), color = OmColors.Ink); Text(stringResource(text), style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary) }
    }
    more()
}
@Composable
private fun PenLink(text: String, tag: String, edge: Boolean = true, onClick: () -> Unit) = Row(Modifier.padding(horizontal = if (edge) 12.dp else 0.dp).heightIn(min = 46.dp).clip(RoundedCornerShape(14.dp)).testTag(tag).pressable(role = Role.Button, onClick = onClick).padding(horizontal = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
    OmIcon(OmIcons.Pen, null, tint = OmColors.Blue600, size = 20.dp); Text(text, style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold), color = OmColors.Blue600)
}

/* the bill as a ticket: who, how long the amount is good for, how much, and what the operator says of it under the perforation */
@Composable
private fun Ticket(d: BillAnswer.Due, over: Boolean, onLate: () -> Unit) {
    var seam by remember { mutableFloatStateOf(0f) }; val fill = OmColors.Card; val edge = OmColors.Edge; val dash = OmColors.Edge2; val lang = LocalConfiguration.current.locales[0]
    Column(Modifier.padding(horizontal = 16.dp).fillMaxWidth().testTag("bl_ticket").drawBehind {
        val w = 1.dp.toPx(); val n = 11.dp.toPx(); val r = 22.dp.toPx()
        val card = Path().apply { addRoundRect(RoundRect(Rect(Offset(w / 2, w / 2), Size(size.width - w, size.height - w)), CornerRadius(r))) }
        val holes = Path().apply { addOval(Rect(Offset(0f, seam), n)); addOval(Rect(Offset(size.width, seam), n)) }
        val ticket = Path.combine(PathOperation.Difference, card, holes)
        drawPath(ticket, fill); drawPath(ticket, edge, style = Stroke(w))
        drawLine(dash, Offset(n * 1.7f, seam), Offset(size.width - n * 1.7f, seam), w * 1.4f, pathEffect = PathEffect.dashPathEffect(floatArrayOf(5.dp.toPx(), 4.dp.toPx())))
    }) {
        Column(Modifier.fillMaxWidth().onSizeChanged { seam = it.height.toFloat() }.padding(start = 17.dp, end = 17.dp, top = 17.dp, bottom = 16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                OperatorLogo(d.operator, serviceName(d.operator), square = 42.dp)
                Column(Modifier.weight(1f)) { Text(serviceName(d.operator), style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold), color = OmColors.Ink, maxLines = 1); Text(ltr(numberShown(d.target, d.phone)), style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis) }
                if (over) StatusChip(stringResource(R.string.bl_out), ChipTone.Failed) else Left(d.until, onLate)
            }
            Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                Text(stringResource(R.string.bl_amount), style = MaterialTheme.typography.labelLarge, color = OmColors.InkSecondary)
                Text(buildAnnotatedString { append(Fmt.full(d.amount, "OMR")); withStyle(SpanStyle(fontSize = MaterialTheme.typography.titleMedium.fontSize, color = OmColors.InkSecondary)) { append(" OMR") } },
                    style = MaterialTheme.typography.displaySmall.copy(fontSize = 42.dp.words(), lineHeight = 50.dp.words(), fontWeight = FontWeight.ExtraBold, textDirection = TextDirection.Ltr), color = if (over) OmColors.InkTertiary else OmColors.Ink, maxLines = 1, softWrap = false)
            }
        }
        Column(Modifier.fillMaxWidth().padding(horizontal = 17.dp, vertical = 13.dp)) {
            d.customer?.let { Known(R.string.bl_customer, it) }
            d.due?.let { day(it, lang) }?.let { Known(R.string.bl_due, it) }
            Known(R.string.bl_fee, stringResource(R.string.bl_free), good = true)
        }
    }
}
@Composable
private fun Known(label: Int, value: String, good: Boolean = false) = Row(Modifier.fillMaxWidth().padding(vertical = 6.dp).semantics(mergeDescendants = true) {}, horizontalArrangement = Arrangement.spacedBy(16.dp)) {
    Text(stringResource(label), style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary)
    Text(value, Modifier.weight(1f), style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold), color = if (good) OmColors.Success else OmColors.Ink, textAlign = TextAlign.End)
}
/* « 5 janvier 2027 », in the language of the page, with the figures used everywhere in the application */
private fun day(iso: String, lang: Locale): String? = runCatching { LocalDate.parse(iso.take(10)).format(DateTimeFormatter.ofLocalizedDate(FormatStyle.LONG).withLocale(lang).withDecimalStyle(DecimalStyle.STANDARD)) }.getOrNull()
private fun numberShown(target: String, phone: Boolean = Regex("^968[79]\\d{7}$").matches(target)) = if (phone) Names.phone("+$target") else target

/* the ring empties in five minutes; it moves with each second, no more */
@Composable
private fun Left(until: Long, onLate: () -> Unit) {
    fun seconds() = ((until - System.currentTimeMillis()).coerceAtLeast(0) / 1000).toInt()
    var left by remember(until) { mutableIntStateOf(seconds()) }; val late by rememberUpdatedState(onLate); val why = stringResource(R.string.bl_left)
    LaunchedEffect(until) { while (System.currentTimeMillis() < until) { left = seconds(); delay(250) }; left = 0; late() }
    val tone = if (left <= 60) OmColors.Warning else OmColors.Blue600; val back = OmColors.AccentSoft2
    Box(Modifier.size(48.dp).semantics(mergeDescendants = true) { contentDescription = why }, contentAlignment = Alignment.Center) {
        Canvas(Modifier.size(48.dp)) { val w = 4.5.dp.toPx(); val o = Offset(w / 2, w / 2); val z = Size(size.width - w, size.height - w)
            drawArc(back, 0f, 360f, false, o, z, style = Stroke(w)); drawArc(tone, -90f, 360f * (left / 300f).coerceAtMost(1f), false, o, z, style = Stroke(w, cap = StrokeCap.Round)) }
        Text("%d:%02d".format(Locale.US, left / 60, left % 60), Modifier.testTag("bl_left"), style = MaterialTheme.typography.labelMedium.copy(fontSize = 13.dp.words(), fontWeight = FontWeight.Bold, textDirection = TextDirection.Ltr), color = OmColors.Ink, maxLines = 1, softWrap = false)
    }
}

/* ---------- the amount is typed ---------- */
private fun LazyListScope.byHand(s: Bills, vm: BillsModel) {
    item(key = "amount") { FormCard {
        FieldLabel(stringResource(R.string.bl_amount)); BigAmount(s.amount, { vm.amount(it) }, "bl_amount", stringResource(R.string.bl_amount), "0.000", symbol = true)
        if (s.noAmount) FieldError(stringResource(R.string.bl_e_amount))
    } }
    item(key = "pay") { Column(Modifier.padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        s.why?.let { FieldError(stringResource(billError(it))) }
        SlideToConfirm(s.sum?.let { stringResource(R.string.bl_slide, ltr(rials(it))) } ?: stringResource(R.string.bl_title), stringResource(R.string.bl_run), s.busy, Modifier.testTag("bl_add"), failed = s.tries) { vm.payByHand() }
    } }
    if (s.off) item(key = "off") { SoftBand(OmIcons.Warn, stringResource(R.string.bl_by_hand), Modifier.padding(horizontal = 16.dp)) }
    else if (!s.busy) item(key = "auto") { PenLink(stringResource(R.string.bl_look), "bl_auto") { vm.byHand(false) } }
}

/* ---------- paid ---------- */
@Composable
private fun Paid(b: PaidBill) = Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
    Ended(stringResource(R.string.bl_done), b.amount)
    Text(serviceName(b.operator) + " · " + ltr(numberShown(b.target)), style = MaterialTheme.typography.titleMedium, color = OmColors.InkSecondary, textAlign = TextAlign.Center)
    StatusChip(stringResource(R.string.bl_auto), ChipTone.Success)
    b.reference?.let { Text(stringResource(R.string.detail_reference) + " " + ltr(it), style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold), color = OmColors.InkSecondary) }
}
@Composable
private fun BillRow(b: PaidBill) = Row(Modifier.fillMaxWidth().heightIn(min = 68.dp).testTag("bill_" + b.id).semantics(mergeDescendants = true) {}.padding(horizontal = 16.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
    OperatorLogo(b.operator, serviceName(b.operator), square = 42.dp)
    Column(Modifier.weight(1f)) { Text(serviceName(b.operator), style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold), color = OmColors.Ink, maxLines = 1); Text(ltr(numberShown(b.target)), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis) }
    Column(horizontalAlignment = Alignment.End) {
        Text(ltr(rials(b.amount)), style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold), color = OmColors.Ink, maxLines = 1)
        val (word, tone) = when (b.status) { "PAID" -> R.string.bl_paid to OmColors.Success; "CANCELLED" -> R.string.bl_cancelled to OmColors.Error; else -> R.string.bl_pending to OmColors.Warning }
        Text(stringResource(word), style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold), color = tone, maxLines = 1)
    }
}
