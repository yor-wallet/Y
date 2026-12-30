package com.omwallet.feature.admin

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import com.omwallet.core.data.Beneficiary
import com.omwallet.core.data.CreditSent
import com.omwallet.core.data.Credited
import com.omwallet.core.data.OmGraph
import com.omwallet.core.data.PayTo
import com.omwallet.core.data.byNumber
import com.omwallet.core.design.ChipTone
import com.omwallet.core.design.FieldError
import com.omwallet.core.design.FitText
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmPrimaryButton
import com.omwallet.core.design.OmSecondaryButton
import com.omwallet.core.design.OperatorLogo
import com.omwallet.core.design.SlideToConfirm
import com.omwallet.core.design.StatusChip
import com.omwallet.core.design.pressable
import com.omwallet.core.network.ApiException
import com.omwallet.core.ui.FieldLabel
import com.omwallet.core.ui.FormCard
import com.omwallet.core.ui.OmPage
import com.omwallet.core.ui.OmTextField
import com.omwallet.core.ui.R
import com.omwallet.core.ui.Tile
import com.omwallet.core.ui.Tiles
import com.omwallet.core.ui.errorRes
import com.omwallet.core.ui.ltr
import com.omwallet.core.ui.omGraph
import com.omwallet.core.ui.omViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.math.BigDecimal

/* 16.0.0 — CREDIT on a mobile number of Oman, sent by the administrator, all on one page as on the site: the operator, a number whose holder is saved, how much. It is recorded at once and the messages leave with it;
   the application itself loads nothing at the operator. */
private val OPERATORS = listOf("OOREDOO", "OMANTEL", "VODAFONE")
data class CreditOrder(val operator: String, val phone: String, val name: String, val amount: BigDecimal)
data class Credit(
    val operator: String = OPERATORS.first(), val number: String = "", val amount: String = "", val tid: String = "",
    val noNumber: Boolean = false, val noName: Boolean = false, val noAmount: Boolean = false, val noTid: Boolean = false,
    val busy: Boolean = false, val lost: Boolean = false, val tries: Int = 0, val order: CreditOrder? = null, val sent: CreditSent? = null, val refused: String? = null,
) { val phone: String? get() = PayTo.phone("OM", "968", number) }

class CreditModel(private val g: OmGraph) : ViewModel() {
    private val _s = MutableStateFlow(Credit()); val state = _s.asStateFlow()
    private fun edit(change: (Credit) -> Credit) = _s.update { if (it.busy) it else change(it).copy(lost = false) }
    fun operator(id: String) = edit { it.copy(operator = id) }
    fun number(v: String) = edit { it.copy(number = v, noNumber = false, noName = false) }
    fun amount(v: String) = edit { it.copy(amount = v, noAmount = false) }
    fun tid(v: String) = edit { it.copy(tid = v.take(32), noTid = false) }
    fun recent(c: Credited) = edit { it.copy(number = PayTo.local("OM", "968", c.phone), operator = c.operator?.takeIf { o -> o in OPERATORS } ?: it.operator, noNumber = false, noName = false) }
    /* after a success only the operator stays; after a refusal, everything */
    fun again() = _s.update { if (it.sent != null) Credit(operator = it.operator) else it.copy(refused = null) }

    fun send(to: Beneficiary?) {
        val f = _s.value; val phone = f.phone; val amount = PayTo.amount(f.amount); val tid = PayTo.tid(f.tid); val badTid = tid == null && f.tid.isNotBlank()
        if (f.busy) return
        if (phone == null || to == null || amount == null || badTid) { _s.update { it.copy(noNumber = phone == null, noName = phone != null && to == null, noAmount = amount == null, noTid = badTid, lost = false, tries = it.tries + 1) }; return }
        _s.update { it.copy(busy = true, lost = false, order = CreditOrder(f.operator, phone, to.shown, amount)) }
        viewModelScope.launch {
            try {
                val r = g.once.run("credit", f.operator, phone, amount.stripTrailingZeros(), tid) { key -> g.desk.credit(f.operator, phone, amount, tid, key) }
                _s.update { it.copy(busy = false, sent = r) }; g.auth.userId?.let { g.wallet.refresh(it) }
            } catch (e: ApiException) { _s.update { it.copy(busy = false, tries = it.tries + 1, lost = e.uncertain, refused = e.code.takeIf { _ -> !e.uncertain }) } }
        }
    }
}
private fun creditError(code: String): Int = when (code) {
    "invalid_phone" -> R.string.cr_e_phone; "invalid_amount" -> R.string.cr_e_amount; "invalid_operator" -> R.string.cr_e_operator; "invalid_tid" -> R.string.cr_e_tid; "tid_in_use" -> R.string.cr_e_used
    "limit_per_transaction" -> R.string.cr_e_limit; "forbidden" -> R.string.cr_e_forbidden
    else -> errorRes(code).let { if (it == R.string.e_unknown) R.string.cr_e_unknown else it }
}

@Composable
fun CreditPage(onBack: () -> Unit, onReceipt: (String) -> Unit) {
    val vm = omViewModel("adm-credit") { CreditModel(it) }; val s by vm.state.collectAsStateWithLifecycle()
    val book = omViewModel("adm-book") { BookModel(it) }; val b by book.state.collectAsStateWithLifecycle()
    val wallet by omGraph().wallet.state.collectAsStateWithLifecycle(); val recent = remember(wallet.transactions) { Credited.recent(wallet.transactions) }
    val phone = s.phone; val found = phone?.let { b.people?.byNumber("OM", it) }; val order = s.order; val over = order != null && (s.sent != null || s.refused != null)
    BackHandler(s.busy) {}
    OmPage(if (over) "" else stringResource(R.string.cr_title), { if (!s.busy) onBack() }, step = over, tag = "credit") {
        if (over && order != null) {
            val sent = s.sent
            item(key = "end") { if (sent != null) Sent(order, sent) else Refused(stringResource(R.string.cr_ko), stringResource(creditError(s.refused.orEmpty()))) }
            sent?.id?.let { tx -> item(key = "sms") { SmsSent(tx, stringResource(R.string.cr_line)) } }
            item(key = "out") { Column(Modifier.padding(horizontal = 16.dp).padding(top = 6.dp), verticalArrangement = Arrangement.spacedBy(if (sent != null) 6.dp else 10.dp)) {
                if (sent != null) {
                    OmPrimaryButton(stringResource(R.string.mt_done), Modifier.testTag("cr_done"), onClick = onBack)
                    Links(*listOfNotNull(sent.id?.let { tx -> Triple(R.string.td_rcpt, "cr_receipt") { onReceipt(tx) } }, Triple(R.string.mt_again, "cr_again") { vm.again() }).toTypedArray())
                } else {
                    OmPrimaryButton(stringResource(R.string.mt_again), Modifier.testTag("cr_again")) { vm.again() }
                    OmSecondaryButton(stringResource(R.string.mt_done), Modifier.fillMaxWidth().testTag("cr_done"), onClick = onBack)
                }
            } }
            return@OmPage
        }
        if (recent.isNotEmpty()) item(key = "recent") { FormCard { FieldLabel(stringResource(R.string.cr_recent)); Recents(recent, b.people, phone) { vm.recent(it) } } }
        item(key = "who") { FormCard {
            Column { FieldLabel(stringResource(R.string.rc_operator)); Tiles(OPERATORS.map { id -> Tile(id, serviceName(id)) { OperatorLogo(id, serviceName(id), square = 46.dp) } }, s.operator, columns = 3, badge = true) { vm.operator(it) } }
            PhoneField(s.number, { vm.number(it) }, "OM", "968", stringResource(R.string.cr_number), "cr_number", "9XXX XXXX", error = if (s.noNumber) stringResource(R.string.cr_e_phone) else null)
            Recipient(book, b, phone, phone?.let { PayTo.shown("OM", it) }.orEmpty(), "OM", false, found)
            if (s.noName && b.people != null && found == null) FieldError(stringResource(R.string.be_need))
        } }
        item(key = "amount") { FormCard {
            Row(verticalAlignment = Alignment.CenterVertically) { FieldLabel(stringResource(R.string.cr_amount), Modifier.weight(1f)); FieldLabel("OMR") }
            BigAmount(s.amount, { vm.amount(it) }, "cr_amount", stringResource(R.string.cr_amount), "0", symbol = false)
            AmountPills(listOf(1, 2, 5, 10, 20), s.amount) { vm.amount(it) }
            if (s.noAmount) FieldError(stringResource(R.string.cr_e_amount))
        } }
        item(key = "tid") { FormCard {
            OmTextField(s.tid, { vm.tid(it) }, stringResource(R.string.cr_tid), "cr_tid", words = true, error = if (s.noTid) stringResource(R.string.cr_e_tid) else null)
            if (!s.noTid) Text(stringResource(R.string.cr_tid_h), Modifier.padding(start = 2.dp), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary)
        } }
        item(key = "go") { Column(Modifier.padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            if (s.lost) FieldError(stringResource(R.string.cr_e_uncertain))
            SlideToConfirm(stringResource(R.string.sl_send), stringResource(R.string.sl_run), s.busy, Modifier.testTag("cr_go"), failed = s.tries) { vm.send(found) }
        } }
    }
}

/* the numbers really credited before, the latest first: one touch writes the number and its operator */
private val TINTS = listOf(0xFFFF7A59 to 0xFFFF4D7D, 0xFF2BC49A to 0xFF149A8F, 0xFF4F8BFF to 0xFF2D4FE8, 0xFF9B6BFF to 0xFF6B3FE0, 0xFFFFB03A to 0xFFF07A1D)
@Composable
private fun Recents(all: List<Credited>, people: List<Beneficiary>?, chosen: String?, onPick: (Credited) -> Unit) = LazyRow(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
    itemsIndexed(all, key = { _, c -> c.phone }) { i, c ->
        val who = people?.byNumber("OM", c.phone); val on = c.phone == chosen; val square = RoundedCornerShape(16.dp); val (from, to) = TINTS[i % TINTS.size]
        Column(Modifier.width(78.dp).clip(RoundedCornerShape(18.dp)).testTag("rc_" + c.phone).semantics { selected = on }.pressable(role = Role.RadioButton) { onPick(c) }.padding(horizontal = 3.dp, vertical = 5.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Box(Modifier.size(52.dp)) {
                Box(Modifier.size(52.dp).clip(square).background(Brush.linearGradient(listOf(Color(from), Color(to)))).then(if (on) Modifier.border(2.dp, OmColors.Blue600, square) else Modifier), contentAlignment = Alignment.Center) {
                    if (who != null) Text(who.initials, style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold), color = Color.White, maxLines = 1) else OmIcon(OmIcons.User, null, tint = Color.White, size = 22.dp)
                }
                c.operator?.let { OperatorLogo(it, serviceName(it), square = 22.dp, modifier = Modifier.align(Alignment.BottomEnd).offset(x = 5.dp, y = 5.dp)) }
            }
            FitText(who?.shown ?: c.phone.takeLast(4), Modifier.fillMaxWidth(), MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold, textDirection = TextDirection.Content), if (on) OmColors.Blue600 else OmColors.Ink, 9f)
        }
    }
}

@Composable
private fun Sent(o: CreditOrder, r: CreditSent) = Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
    Ended(stringResource(R.string.cr_sent), o.amount)
    Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(2.dp)) {
        Text(serviceName(o.operator) + " · " + ltr(PayTo.shown("OM", o.phone)), style = MaterialTheme.typography.titleMedium, color = OmColors.InkSecondary, textAlign = TextAlign.Center)
        Text(ltr(o.name), style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold), color = OmColors.Ink, textAlign = TextAlign.Center)
    }
    StatusChip(stringResource(R.string.bl_auto), ChipTone.Success)
    r.tid?.let { Text(stringResource(R.string.rc_tid) + " " + ltr(it), style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold), color = OmColors.InkSecondary) }
}
