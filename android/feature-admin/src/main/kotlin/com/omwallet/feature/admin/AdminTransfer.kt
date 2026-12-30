package com.omwallet.feature.admin

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import com.omwallet.core.data.Beneficiary
import com.omwallet.core.data.Fmt
import com.omwallet.core.data.OmGraph
import com.omwallet.core.data.PayCatalog
import com.omwallet.core.data.PayOrder
import com.omwallet.core.data.PaySent
import com.omwallet.core.data.PayService
import com.omwallet.core.data.PayTo
import com.omwallet.core.data.byAccount
import com.omwallet.core.data.byNumber
import com.omwallet.core.design.FailedMark
import com.omwallet.core.design.FieldError
import com.omwallet.core.design.FitText
import com.omwallet.core.design.Flag
import com.omwallet.core.design.GlassCard
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmPrimaryButton
import com.omwallet.core.design.OmSecondaryButton
import com.omwallet.core.design.PayLogo
import com.omwallet.core.design.SlideToConfirm
import com.omwallet.core.design.SuccessMark
import com.omwallet.core.design.hasPayLogo
import com.omwallet.core.design.pressable
import com.omwallet.core.network.ApiException
import com.omwallet.core.ui.FormCard
import com.omwallet.core.ui.Hair
import com.omwallet.core.ui.OmPage
import com.omwallet.core.ui.OmTextField
import com.omwallet.core.ui.Pick
import com.omwallet.core.ui.R
import com.omwallet.core.ui.Tile
import com.omwallet.core.ui.Tiles
import com.omwallet.core.ui.dateTime
import com.omwallet.core.ui.errorRes
import com.omwallet.core.ui.ltr
import com.omwallet.core.ui.omGraph
import com.omwallet.core.ui.omViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.math.BigDecimal

/* 16.0.0 — MONEY TRANSFER by the administrator, page by page as on the site: who (a saved beneficiary, found by the whole number or account), how much, then what the server answered.
   The transfer is recorded as done; the application itself moves no money at the bank or the operator. */
internal const val ANY_NUMBER = "om-number"          /* Oman: any mobile number, no service named */
enum class TransferStep { Number, Pick, Amount, Done }
data class Transfer(
    val step: TransferStep = TransferStep.Number, val country: String = "OM", val service: String = ANY_NUMBER, val phone: String = "", val account: String = "", val amount: String = "",
    val busy: Boolean = false, val why: String? = null, val tries: Int = 0, val order: PayOrder? = null, val sent: PaySent? = null,
) {
    val place get() = PayCatalog.country(country)
    val pay: PayService? get() = PayCatalog.of(country).firstOrNull { it.id == service }
    val bank get() = pay?.bank == true
    /* the whole number or account, null while it is being written */
    val target: String? get() = if (bank) PayTo.account(account) else PayTo.phone(country, place.dial, phone)
    val shown: String get() = target?.let { if (bank) it else PayTo.shown(country, it) }.orEmpty()
    fun who(people: List<Beneficiary>?): Beneficiary? = target?.let { if (bank) people?.byAccount(it) else people?.byNumber(country, it) }
}

class TransferModel(private val g: OmGraph) : ViewModel() {
    private val _s = MutableStateFlow(Transfer()); val state = _s.asStateFlow()
    fun phone(v: String) = _s.update { it.copy(phone = v) }
    fun account(v: String) = _s.update { it.copy(account = v.take(40)) }
    fun amount(v: String) = _s.update { if (it.busy) it else it.copy(amount = v, why = null) }
    fun country(iso: String) = _s.update { if (it.country == iso) it else it.copy(country = iso, service = offered(iso).first(), phone = "", account = "") }
    fun service(id: String) = _s.update { it.copy(service = id, account = if (it.service == id) it.account else "", step = TransferStep.Number) }
    fun go(to: TransferStep) = _s.update { it.copy(step = to, why = null) }
    /* after a success only the country and the service stay; after a refusal, everything */
    fun again() = _s.update { if (it.sent != null) Transfer(country = it.country, service = it.service) else it.copy(step = TransferStep.Number, why = null) }
    /* the name is always the saved one. [bank]: the name of the service in the language of the page */
    fun send(name: String, bank: String?) {
        val f = _s.value; val to = f.target; val amount = PayTo.amount(f.amount)
        if (f.busy || to == null) return
        if (amount == null) { _s.update { it.copy(why = "invalid_amount", tries = it.tries + 1) }; return }
        val o = PayOrder(f.country, f.bank, f.pay?.id, bank, to, name, amount)
        _s.update { it.copy(busy = true, why = null, order = o) }
        viewModelScope.launch {
            try {
                val r = g.once.run("transfer", o.country, o.service, to, name, amount.stripTrailingZeros()) { key -> g.desk.transfer(o, key) }
                _s.update { it.copy(busy = false, sent = r, step = TransferStep.Done) }; g.auth.userId?.let { g.wallet.refresh(it) }
            } catch (e: ApiException) { _s.update { if (e.uncertain) it.copy(busy = false, why = "uncertain", tries = it.tries + 1) else it.copy(busy = false, why = e.code, step = TransferStep.Done) } }
        }
    }
}
/* what a country offers: any number in Oman, then its services with an official logo (mobile wallets, then banks) */
internal fun offered(iso: String): List<String> = (if (iso == "OM") listOf(ANY_NUMBER) else emptyList()) + PayCatalog.of(iso).map { it.id }.filter(::hasPayLogo)

private fun transferError(code: String): Int = when (code) {
    "invalid_account" -> R.string.mt_e_account; "invalid_phone" -> R.string.mt_e_phone; "invalid_amount" -> R.string.mt_e_amount; "limit_per_transaction" -> R.string.mt_e_limit; "uncertain" -> R.string.mt_e_uncertain
    else -> errorRes(code).let { if (it == R.string.e_unknown) R.string.mt_e_unknown else it }
}

@Composable
fun TransferPage(onBack: () -> Unit, onReceipt: (String) -> Unit, onActivity: () -> Unit) {
    val g = omGraph(); val vm = omViewModel("adm-transfer") { TransferModel(it) }; val book = omViewModel("adm-book") { BookModel(it) }
    val f by vm.state.collectAsStateWithLifecycle(); val b by book.state.collectAsStateWithLifecycle(); val w by g.wallet.state.collectAsStateWithLifecycle()
    val lang = LocalConfiguration.current.locales[0].language; val who = f.who(b.people)
    val back: () -> Unit = { when { f.busy -> {}; f.step == TransferStep.Pick || f.step == TransferStep.Amount -> vm.go(TransferStep.Number); else -> onBack() } }
    BackHandler(f.busy || f.step == TransferStep.Pick || f.step == TransferStep.Amount) { back() }
    /* the beneficiary went away meanwhile (another account, another number): nothing can be sent without one */
    LaunchedEffect(f.step, who) { if (f.step == TransferStep.Amount && who == null && b.people != null) vm.go(TransferStep.Number) }
    OmPage(if (f.step == TransferStep.Pick) stringResource(R.string.mt_pick) else if (f.step == TransferStep.Number) stringResource(R.string.mt_title) else "", back, step = f.step, tag = if (f.step == TransferStep.Pick) "transfer_pick" else "transfer") {
        when (f.step) {
            TransferStep.Pick -> {
                item(key = "countries") { Countries(f.country, lang) { vm.country(it) } }
                item(key = "services") { FormCard(stringResource(R.string.mt_service)) {
                    val any = stringResource(R.string.mt_number)
                    Tiles(offered(f.country).map { id -> val name = PayCatalog.of(f.country).firstOrNull { it.id == id }?.name(lang) ?: any; Tile(id, name) { ServicePlate(id, name, 1.35f) } }, f.service, lines = 2) { vm.service(it) }
                } }
            }
            TransferStep.Number -> {
                item(key = "bar") { ServiceBar(f, lang) { vm.go(TransferStep.Pick) } }
                item(key = "field") { FormCard {
                    if (f.bank) OmTextField(f.account, { vm.account(it) }, stringResource(R.string.mt_account), "mt_account", ltr = true, words = true)
                    else PhoneField(f.phone, { vm.phone(it) }, f.country, f.place.dial, stringResource(R.string.mt_number), "mt_number", stringResource(R.string.mt_hint), beside = true)
                    Recipient(book, b, f.target, f.shown, f.country, f.bank, who)
                } }
                item(key = "next") { OmPrimaryButton(stringResource(R.string.mt_next), Modifier.padding(horizontal = 16.dp).testTag("mt_next"), enabled = who != null, after = OmIcons.Next) { vm.go(TransferStep.Amount) } }
                if (!f.bank) item(key = "people") { People(b.people.orEmpty(), f.country, f.place.dial, who?.id) { _, local -> vm.phone(local) } }
                item(key = "view") { OmSecondaryButton(stringResource(R.string.mt_view), Modifier.padding(horizontal = 16.dp).fillMaxWidth().testTag("mt_view"), onClick = onActivity) }
            }
            TransferStep.Amount -> if (who != null) {
                item(key = "to") { Towards(f, who, lang) { vm.go(TransferStep.Number) } }
                item(key = "amount") { Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp).padding(top = 34.dp, bottom = 26.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(18.dp)) {
                    BigAmount(f.amount, { vm.amount(it) }, "mt_amount", stringResource(R.string.mt_amount), "0.000", symbol = true)
                    w.accounts.firstOrNull { it.currency == "OMR" }?.let { Free(Fmt.full(BigDecimal.valueOf(it.available), "OMR")) }
                    AmountPills(listOf(5, 10, 20, 50, 100), f.amount) { vm.amount(it) }
                } }
                item(key = "go") { Column(Modifier.padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    f.why?.let { FieldError(stringResource(transferError(it))) }
                    SlideToConfirm(stringResource(R.string.sl_transfer), stringResource(R.string.sl_run), f.busy, Modifier.testTag("mt_go"), failed = f.tries) { vm.send(who.name, f.pay?.name(lang)) }
                } }
            }
            TransferStep.Done -> { val o = f.order; val sent = f.sent
                if (o != null && sent != null) {
                    item(key = "done") { Ended(stringResource(R.string.mt_ok), o.amount) }
                    item(key = "who") { Column(Modifier.padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text(stringResource(R.string.mt_sent_to), Modifier.padding(start = 4.dp), style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold), color = OmColors.Ink)
                        GlassCard(padding = 16.dp, spacing = 12.dp) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                                Initials((who?.initials ?: o.name.take(1)), 52.dp, square = true)
                                Column(Modifier.weight(1f)) {
                                    FitText(ltr(f.shown), style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold), align = TextAlign.Start)
                                    Text(com.omwallet.core.data.Names.mask(o.name), style = MaterialTheme.typography.bodyMedium.copy(textDirection = TextDirection.Content), color = OmColors.InkSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                }
                            }
                            Hair()
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) { OmIcon(OmIcons.Check, null, tint = OmColors.Blue600, size = 18.dp); Text(stringResource(R.string.mt_saved), style = MaterialTheme.typography.labelLarge, color = OmColors.Blue600) }
                        }
                    } }
                    item(key = "lines") { GlassCard(Modifier.padding(horizontal = 16.dp), padding = 0.dp) { ResultLines(listOfNotNull(
                        ResultLine(OmIcons.Cash, R.string.mt_amount_sent, ltr(rials(o.amount))), ResultLine(OmIcons.Pin, R.string.signup_country, f.place.name(lang)),
                        o.serviceName?.let { ResultLine(OmIcons.Wallet, R.string.mt_service, it) }, sent.reference?.let { ResultLine(OmIcons.Hash, R.string.detail_reference, ltr(it)) },
                        sent.at.takeIf { it > 0 }?.let { ResultLine(OmIcons.Calendar, R.string.mt_when, dateTime(it)) })) } }
                    item(key = "out") { Column(Modifier.padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        OmPrimaryButton(stringResource(R.string.mt_done), Modifier.testTag("mt_done"), onClick = onBack)
                        Links(*listOfNotNull(sent.id?.let { id -> Triple(R.string.td_rcpt, "mt_receipt") { onReceipt(id) } }, Triple(R.string.mt_again, "mt_again") { vm.again() }, Triple(R.string.mt_view, "mt_view", onActivity)).toTypedArray())
                    } }
                } else {
                    item(key = "refused") { Refused(stringResource(R.string.mt_ko), stringResource(transferError(f.why ?: "unknown"))) }
                    item(key = "out") { Column(Modifier.padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        OmPrimaryButton(stringResource(R.string.mt_again), Modifier.testTag("mt_again")) { vm.again() }
                        OmSecondaryButton(stringResource(R.string.mt_done), Modifier.fillMaxWidth().testTag("mt_done"), onClick = onBack)
                    } }
                }
            }
        }
    }
}

/* the official logo of a service; any mobile number: a phone */
@Composable
internal fun ServicePlate(id: String, name: String, scale: Float = 1f) {
    if (id != ANY_NUMBER) PayLogo(id, name, scale) else Box(Modifier.size(58.dp * scale, 38.dp * scale).clip(RoundedCornerShape(11.dp * scale)).background(OmColors.InkSecondary), contentAlignment = Alignment.Center) { OmIcon(OmIcons.Phone, null, tint = OmColors.Card, size = 20.dp) }
}
@Composable
private fun Place(f: Transfer, lang: String) = Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(7.dp)) { Flag(f.country, 14.dp); Text(f.place.name(lang), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis) }

/* the service and the country, and the way to change them */
@Composable
private fun ServiceBar(f: Transfer, lang: String, onChange: () -> Unit) { val any = stringResource(R.string.mt_number); val shape = RoundedCornerShape(28.dp)
    Row(Modifier.padding(horizontal = 16.dp).fillMaxWidth().clip(shape).background(OmColors.Card).border(1.dp, OmColors.Edge, shape).testTag("mt_service").pressable(role = Role.Button, onClick = onChange).padding(horizontal = 14.dp, vertical = 12.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        ServicePlate(f.service, f.pay?.name(lang) ?: any)
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) { Text(f.pay?.name(lang) ?: any, style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold), color = OmColors.Ink, maxLines = 1, overflow = TextOverflow.Ellipsis); Place(f, lang) }
        Text(stringResource(R.string.mt_change), style = MaterialTheme.typography.labelLarge, color = OmColors.Blue600, maxLines = 1); OmIcon(OmIcons.Chevron, null, tint = OmColors.Blue600, size = 16.dp)
    }
}
@Composable
private fun Countries(chosen: String, lang: String, onPick: (String) -> Unit) { val all = PayCatalog.countries; val at = all.indexOfFirst { it.iso == chosen }.coerceAtLeast(0); val row = rememberLazyListState((at - 1).coerceAtLeast(0))
    LaunchedEffect(at) { row.animateScrollToItem((at - 1).coerceAtLeast(0)) }
    GlassCard(Modifier.padding(horizontal = 16.dp), padding = 0.dp) {
        Text(stringResource(R.string.signup_country), Modifier.padding(start = 16.dp, top = 16.dp, end = 16.dp), style = MaterialTheme.typography.titleLarge, color = OmColors.Ink)
        LazyRow(Modifier.fillMaxWidth().padding(vertical = 14.dp).testTag("countries"), row, contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            itemsIndexed(all, key = { _, c -> c.iso }) { _, c -> Pick(c.name(lang), Modifier.testTag("country_" + c.iso), c.iso == chosen, { Flag(c.iso, 18.dp) }) { onPick(c.iso) } }
        }
    }
}

/* who will receive it, above the amount; the pencil goes back to the number */
@Composable
private fun Towards(f: Transfer, who: Beneficiary, lang: String, onEdit: () -> Unit) { val any = stringResource(R.string.mt_number); val edit = stringResource(R.string.mt_edit)
    val first = if (f.bank) who.initials else PayTo.local(f.country, f.place.dial, f.target.orEmpty()).take(2)
    GlassCard(Modifier.padding(horizontal = 16.dp), padding = 16.dp, spacing = 12.dp) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
            Initials(first, 56.dp, square = true)
            Column(Modifier.weight(1f)) { Text(stringResource(R.string.mt_to), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary); FitText(ltr(f.shown), Modifier.fillMaxWidth(), MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold), align = TextAlign.Start) }
            Box(Modifier.size(48.dp).clip(CircleShape).testTag("mt_edit").pressable(role = Role.Button, onClick = onEdit).semantics { contentDescription = edit }, contentAlignment = Alignment.Center) { RowTile(OmIcons.Pen) }
        }
        Hair()
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) { RowTile(OmIcons.User); Text(who.shown, Modifier.weight(1f), style = MaterialTheme.typography.titleSmall.copy(textDirection = TextDirection.Content), color = OmColors.Ink, maxLines = 1, overflow = TextOverflow.Ellipsis) }
        Hair()
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            if (f.pay == null) RowTile(OmIcons.Phone) else ServicePlate(f.service, f.pay?.name(lang).orEmpty(), .9f)
            Text(f.pay?.name(lang) ?: any, Modifier.weight(1f), style = MaterialTheme.typography.titleSmall, color = OmColors.Ink, maxLines = 1, overflow = TextOverflow.Ellipsis); Place(f, lang)
        }
    }
}
/* what is really free in rials */
@Composable
private fun Free(amount: String) { val shape = RoundedCornerShape(50)
    Row(Modifier.heightIn(min = 44.dp).clip(shape).background(OmColors.Card).border(1.dp, OmColors.Edge, shape).padding(horizontal = 18.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        OmIcon(OmIcons.Wallet, null, tint = OmColors.Blue600, size = 18.dp); Text(stringResource(R.string.mt_wallet), style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary, maxLines = 1)
        Text(amount, Modifier.testTag("mt_balance"), style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold), color = OmColors.Ink, maxLines = 1); OmIcon(OmIcons.Rial, "OMR", tint = OmColors.Ink, size = 18.dp)
    }
}

/* the end of a page that sent something */
@Composable
internal fun Ended(title: String, amount: BigDecimal) = Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) {
    SuccessMark(); Text(title, style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold), color = OmColors.Ink, textAlign = TextAlign.Center)
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) { Text(Fmt.full(amount, "OMR"), style = MaterialTheme.typography.displaySmall.copy(fontWeight = FontWeight.Bold), color = OmColors.Ink, maxLines = 1); OmIcon(OmIcons.Rial, "OMR", tint = OmColors.Blue600, size = 36.dp) }
}
@Composable
internal fun Refused(title: String, why: String) = Column(Modifier.fillMaxWidth().padding(horizontal = 24.dp, vertical = 24.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
    FailedMark(); Text(title, style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold), color = OmColors.Ink, textAlign = TextAlign.Center); Text(why, style = MaterialTheme.typography.bodyLarge, color = OmColors.InkSecondary, textAlign = TextAlign.Center)
}
