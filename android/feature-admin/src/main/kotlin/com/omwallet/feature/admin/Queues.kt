package com.omwallet.feature.admin

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.omwallet.core.data.AdminTx
import com.omwallet.core.data.BankAdminItem
import com.omwallet.core.data.Catalog
import com.omwallet.core.data.CryptoWithdrawal
import com.omwallet.core.data.Fmt
import com.omwallet.core.data.IdentityCase
import com.omwallet.core.data.Names
import com.omwallet.core.data.PayCatalog
import com.omwallet.core.data.Payout
import com.omwallet.core.data.PayoutState
import com.omwallet.core.data.ServiceAsk
import com.omwallet.core.design.AssetLogo
import com.omwallet.core.design.BankLogo
import com.omwallet.core.design.ChipTone
import com.omwallet.core.design.FromTo
import com.omwallet.core.design.IconLabel
import com.omwallet.core.design.NetworkLogo
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmDialog
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmSecondaryButton
import com.omwallet.core.design.OperatorLogo
import com.omwallet.core.design.StatusChip
import com.omwallet.core.ui.LocalNotices
import com.omwallet.core.ui.R
import com.omwallet.core.ui.dateTime
import com.omwallet.core.ui.ltr
import com.omwallet.core.ui.omViewModel
import com.omwallet.core.ui.openUrl
import com.omwallet.core.ui.shortHash
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.math.BigDecimal

private fun quantity(v: Double, sym: String?) = if (Catalog.asset(sym) != null) Fmt.qty(v, sym!!) else Fmt.full(BigDecimal.valueOf(v), sym ?: "OMR") + " " + (sym ?: "OMR")

/* ---------- the transactions between members: one button credits, once ---------- */
@Composable
fun TransactionsPage(onBack: () -> Unit) {
    val vm = omViewModel("adm-tx") { g -> QueueModel<AdminTx>({ it.id }) { f -> g.admin.transactions(listOf("PENDING", "CONFIRMED", "REJECTED").getOrNull(f)) } }
    val g = com.omwallet.core.ui.omGraph(); val notices = LocalNotices.current
    val ok = stringResource(R.string.adm_confirmed_toast); val again = stringResource(R.string.adm_already); val held = stringResource(R.string.adm_pause_toast)
    var sure by remember { mutableStateOf<AdminTx?>(null) }; var ask by remember { mutableStateOf<Asking?>(null) }
    QueuePage(stringResource(R.string.ad_txs), vm, listOf(stringResource(R.string.adm_to_decide), stringResource(R.string.ad_f_ok), stringResource(R.string.ad_f_no)), { it.id }, onBack) { t, s ->
        val open = t.status == "PENDING"
        CaseCard(t.id, t.id in s.touched && !open) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                AssetLogo(t.asset ?: "", 38.dp)
                Text(quantity(t.amount, t.asset), Modifier.weight(1f), style = MaterialTheme.typography.titleLarge.copy(textDirection = TextDirection.Ltr), color = OmColors.Ink)
                StatusChip(stringResource(if (t.status == "CONFIRMED") R.string.st_confirmed else if (t.status == "REJECTED") R.string.st_failed else if (t.paused) R.string.adm_paused else R.string.adm_to_decide), if (t.status == "CONFIRMED") ChipTone.Success else if (t.status == "REJECTED") ChipTone.Failed else ChipTone.Pending)
            }
            fun who(name: String?, id: String?) = name?.let(Names::party) ?: Names.shownId(id).ifEmpty { "—" }
            val swap = t.swap
            if (swap == null) FromTo(who(t.senderName, t.senderId), who(t.receiverName, t.receiverId), MaterialTheme.typography.titleSmall)
            else {
                Text(who(t.senderName, t.senderId), style = MaterialTheme.typography.titleSmall, color = OmColors.Ink)
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) { AssetLogo(swap.asset, 22.dp); FromTo(ltr(quantity(t.amount, t.asset)), ltr(quantity(swap.amount, swap.asset)), MaterialTheme.typography.titleSmall) }
            }
            Details(
                Triple(R.string.detail_reference, Names.shownId(t.reference), true), Triple(R.string.detail_network, Catalog.network(t.network)?.name ?: t.network, false),
                Triple(R.string.ad_price, swap?.let { ltr("1 ${t.asset} = ${Fmt.exact(it.price)} ${it.asset}") }, false), Triple(R.string.detail_date, dateTime(t.createdAt), false),
                Triple(R.string.ad_conf_at, t.confirmedAt.takeIf { it > 0 && !open }?.let(::dateTime), false), Triple(R.string.detail_note, t.note, false),
            )
            Mail(t)
            Trouble(s, t.id)
            if (open) Answers(t.id, stringResource(R.string.adm_confirm), stringResource(R.string.adm_reject), s.busy == t.id, s.busy == null, { sure = t }, more = if (t.paused) null else ({
                OmSecondaryButton(stringResource(R.string.adm_pause), Modifier.weight(1f).testTag("pause_${t.id}"), enabled = s.busy == null) { vm.act(t, { notices.say(held) }) { g.admin.pause(t.id); t.copy(paused = true) } }
            })) { ask = refusal(R.string.adm_reject) { why -> vm.act(t) { g.admin.reject(t.id, why); t.copy(status = "REJECTED") } } }
        }
    }
    sure?.let { t ->
        OmDialog(stringResource(R.string.adm_confirm_q, ltr(quantity(t.amount, t.asset))), stringResource(R.string.adm_confirm_qb), stringResource(R.string.adm_confirm), {
            sure = null; var already = false
            vm.act(t, { notices.say(if (already) again else ok) }) { already = g.admin.confirm(t.id).already; t.copy(status = "CONFIRMED", confirmedAt = System.currentTimeMillis()) }
        }, stringResource(R.string.cancel), { sure = null }, ChipTone.Success)
    }
    ask?.let { AskSheet(it, { ask = null }) }
}
/* what became of the e-mail of a confirmed transaction, as the server has it */
@Composable
private fun Mail(t: AdminTx) {
    val style = MaterialTheme.typography.bodySmall
    if (!t.receiverHasEmail) { IconLabel(OmIcons.Mail, stringResource(R.string.ad_mail_none), style, OmColors.InkSecondary, iconTint = OmColors.Warning); return }
    if (t.status != "CONFIRMED") return
    when (t.emailStatus) {
        "SENT" -> IconLabel(OmIcons.Mail, stringResource(R.string.ad_mail_sent, dateTime(t.emailAt)), style, OmColors.InkSecondary, iconTint = OmColors.Success)
        "SKIPPED" -> IconLabel(OmIcons.Mail, stringResource(R.string.ad_mail_no), style, OmColors.InkSecondary, iconTint = OmColors.Warning)
        else -> IconLabel(OmIcons.Mail, stringResource(R.string.ad_mail_wait), style, OmColors.InkSecondary)
    }
}

/* ---------- services: paid by hand at the provider, then confirmed here ---------- */
private val SERVICES = mapOf("OOREDOO" to "Ooredoo", "OMANTEL" to "Omantel", "AWASR" to "Awasr", "VODAFONE" to "Vodafone", "ORANGE_MONEY" to "Orange Money", "WAVE" to "Wave", "LIKECARD" to "Likecard", "OPAY" to "OPay", "PALMPAY" to "PalmPay", "PAGA" to "Paga",
    "MONIEPOINT" to "Moniepoint", "KUDA" to "Kuda", "MTN_MOMO" to "MTN MoMo", "AIRTEL_MONEY" to "Airtel Money", "ZELLE" to "Zelle", "MONEYGRAM" to "MoneyGram")
internal fun serviceName(id: String) = SERVICES[id] ?: id

@Composable
fun ServicesPage(onBack: () -> Unit) {
    val vm = omViewModel("adm-svc") { g -> QueueModel<ServiceAsk>({ it.id }) { f -> g.console.services(listOf("PENDING", "CONFIRMED", "REFUSED", "CANCELLED").getOrNull(f)) } }
    val g = com.omwallet.core.ui.omGraph(); var ask by remember { mutableStateOf<Asking?>(null) }
    val lang = LocalConfiguration.current.locales[0].language
    QueuePage(stringResource(R.string.ad_svc), vm, listOf(stringResource(R.string.ad_f_wait), stringResource(R.string.ad_f_ok), stringResource(R.string.ad_f_no), stringResource(R.string.ad_f_off)), { it.id }, onBack) { x, s ->
        CaseCard(x.id, x.id in s.touched && !x.open) {
            Asker(x.name, Names.shownId(x.yorId), stringResource(when (x.status) { "CONFIRMED" -> R.string.as_on; "REFUSED" -> R.string.as_refused; "CANCELLED" -> R.string.as_off; else -> R.string.as_wait }), when (x.status) { "CONFIRMED" -> ChipTone.Success; "PENDING" -> ChipTone.Pending; else -> ChipTone.Failed })
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                OperatorLogo(x.service, serviceName(x.service)); Text(serviceName(x.service), Modifier.weight(1f), style = MaterialTheme.typography.titleSmall, color = OmColors.Ink)
                Text(rials(x.amount), style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold, textDirection = TextDirection.Ltr), color = OmColors.Ink)
            }
            Details(Triple(R.string.au_phone, x.phone?.let(::ltr), true), Triple(R.string.as_number, x.number.ifEmpty { null }?.let(::ltr), true), Triple(R.string.as_country, x.country?.let { PayCatalog.country(it)?.name(lang) ?: it }, false), Triple(R.string.as_to, x.recipient, true), Triple(R.string.as_card, x.detail, false), Triple(R.string.detail_reference, x.reference, true),
                Triple(R.string.ad_sent_at, dateTime(x.sentAt), false), Triple(R.string.as_ext, x.extRef, true), Triple(R.string.detail_note, x.note, false))
            Trouble(s, x.id)
            if (x.open) Answers(x.id, stringResource(R.string.as_yes), stringResource(R.string.as_no), s.busy == x.id, s.busy == null, {
                ask = Asking(R.string.as_yes, R.string.as_ext_in, left = true) { ref -> vm.act(x) { g.console.decideService(x.id, true, extRef = ref); x.copy(status = "CONFIRMED", extRef = ref.ifEmpty { null }) } }
            }) { ask = refusal(R.string.as_no) { why -> vm.act(x) { g.console.decideService(x.id, false, note = why); x.copy(status = "REFUSED", note = why) } } }
        }
    }
    ask?.let { AskSheet(it, { ask = null }) }
}

/* ---------- identities: the documents are read when they are asked for, looked at, and forgotten with the page ---------- */
@Composable
fun IdentitiesPage(onBack: () -> Unit) {
    val vm = omViewModel("adm-kyc") { g -> QueueModel<IdentityCase>({ it.id }) { f -> g.console.identities(listOf("PENDING", "APPROVED", "REJECTED").getOrNull(f)) } }
    val g = com.omwallet.core.ui.omGraph(); val scope = rememberCoroutineScope(); val papers = remember { mutableStateMapOf<String, Papers>() }
    var sure by remember { mutableStateOf<IdentityCase?>(null) }; var ask by remember { mutableStateOf<Asking?>(null) }; var whole by remember { mutableStateOf<Paper?>(null) }
    fun decide(x: IdentityCase, yes: Boolean, why: String?) = vm.act(x) {
        val at = g.console.decideIdentity(x.id, yes, why); papers.remove(x.id)
        if (at > 0) x.copy(approved = yes, releaseAt = at, reason = why) else x.copy(status = if (yes) "APPROVED" else "REJECTED", reason = why)
    }
    QueuePage(stringResource(R.string.ad_kyc), vm, listOf(stringResource(R.string.ad_f_wait), stringResource(R.string.ad_f_yes), stringResource(R.string.ad_f_no)), { it.id }, onBack) { x, s ->
        CaseCard(x.id, x.id in s.touched && !x.open) {
            Asker(x.name, Names.shownId(x.yorId), stringResource(when (x.status) { "APPROVED" -> R.string.id_verified; "REJECTED" -> R.string.st_failed; else -> R.string.ad_f_wait }), when (x.status) { "APPROVED" -> ChipTone.Success; "REJECTED" -> ChipTone.Failed; else -> ChipTone.Pending })
            Details(Triple(R.string.au_phone, x.phone?.let(::ltr), true), Triple(R.string.au_email, x.email, true), Triple(R.string.ad_sent_at, dateTime(x.sentAt), false), Triple(R.string.rc_reason, x.reason, false))
            x.approved?.takeIf { x.status == "PENDING" }?.let { yes -> IconLabel(OmIcons.Activity, stringResource(if (yes) R.string.ad_sched_yes else R.string.ad_sched_no) + " · " + stringResource(R.string.ad_sched, dateTime(x.releaseAt)), MaterialTheme.typography.bodyMedium, OmColors.InkSecondary, iconTint = OmColors.Blue600) }
            val p = papers[x.id]
            if (p is Papers.Read) PapersView(p.all) { whole = it }
            if (p == Papers.Lost) com.omwallet.core.design.FieldError(stringResource(R.string.ad_doc_err))
            OmSecondaryButton(stringResource(if (p is Papers.Read) R.string.ad_docs_hide else R.string.ad_docs), Modifier.fillMaxWidth().testTag("docs_${x.id}"), enabled = p != Papers.Coming, icon = OmIcons.IdCard) {
                if (p is Papers.Read) papers.remove(x.id) else { papers[x.id] = Papers.Coming; scope.launch { papers[x.id] = readPapers(x) { g.console.document(it) } } }
            }
            Trouble(s, x.id)
            if (x.open) Answers(x.id, stringResource(R.string.ad_yes), stringResource(R.string.ad_no), s.busy == x.id, s.busy == null, { sure = x }) { ask = refusal(R.string.ad_no) { why -> decide(x, false, why) } }
        }
    }
    sure?.let { x -> OmDialog(stringResource(R.string.ad_yes), x.name, stringResource(R.string.ad_yes), { sure = null; decide(x, true, null) }, stringResource(R.string.cancel), { sure = null }, ChipTone.Success) }
    ask?.let { AskSheet(it, { ask = null }) }
    whole?.let { WholePaper(it) { whole = null } }
}

/* ---------- withdrawals to a bank account ---------- */
@Composable
fun BankPage(onBack: () -> Unit) {
    val vm = omViewModel("adm-bank") { g -> QueueModel<BankAdminItem>({ it.id }) { f -> g.admin.bankWithdrawals(null).filter { b -> when (f) { 0 -> b.status == "PENDING" || b.status == "APPROVED"; 1 -> b.status == "PAID"; 2 -> b.status == "REJECTED"; 3 -> b.status == "CANCELLED"; else -> true } } } }
    val g = com.omwallet.core.ui.omGraph(); var ask by remember { mutableStateOf<Asking?>(null) }
    QueuePage(stringResource(R.string.ad_bank), vm, listOf(stringResource(R.string.adm_to_decide), stringResource(R.string.ad_f_paid), stringResource(R.string.ad_f_no_m), stringResource(R.string.ad_f_off_m), stringResource(R.string.ad_all)), { it.id }, onBack) { b, s ->
        val open = b.status == "PENDING" || b.status == "APPROVED"
        CaseCard(b.id, b.id in s.touched && !open) {
            Asker(b.name ?: Names.shownId(b.yorId), Names.shownId(b.yorId), stringResource(when (b.status) { "PENDING" -> R.string.st_wd_request; "APPROVED" -> R.string.st_wd_approved; "PAID" -> R.string.st_bank_paid; "CANCELLED" -> R.string.st_cancelled; else -> R.string.st_failed }), when (b.status) { "PAID" -> ChipTone.Success; "PENDING", "APPROVED" -> ChipTone.Pending; "CANCELLED" -> ChipTone.Neutral; else -> ChipTone.Failed })
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                BankLogo(b.bankCode, b.bankName); Text(b.bankName.orEmpty(), Modifier.weight(1f), style = MaterialTheme.typography.titleSmall, color = OmColors.Ink)
                Text(rials(b.amount), style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold, textDirection = TextDirection.Ltr), color = OmColors.Ink)
            }
            Details(Triple(R.string.au_phone, b.phone?.let(::ltr), true), Triple(R.string.ad_holder, b.holder, true), Triple(R.string.ad_account, b.account, true), Triple(R.string.ad_iban, b.iban, true), Triple(R.string.detail_reference, b.reference, true), Triple(R.string.detail_date, dateTime(b.createdAt), false),
                Triple(R.string.ad_bank_ref, b.paidRef, true), Triple(R.string.detail_note, b.note, false))
            Trouble(s, b.id)
            if (open) Answers(b.id, stringResource(if (b.status == "PENDING") R.string.adm_approve else R.string.adm_mark_paid), stringResource(R.string.adm_reject), s.busy == b.id, s.busy == null, {
                if (b.status == "PENDING") vm.act(b) { g.admin.bankDecide(b.id, true, null); b.copy(status = "APPROVED") }
                else ask = Asking(R.string.adm_mark_paid, R.string.ad_bank_ref, left = true, check = { if (it.trim().length < 3) R.string.e_required else null }) { ref -> vm.act(b) { g.admin.bankMarkPaid(b.id, ref); b.copy(status = "PAID", paidRef = ref) } }
            }) { ask = refusal { why -> vm.act(b) { g.admin.bankDecide(b.id, false, why); b.copy(status = "REJECTED", note = why) } } }
        }
    }
    ask?.let { AskSheet(it, { ask = null }) }
}

/* ---------- withdrawals to an address: closed only by the real hash of the payment ---------- */
@Composable
fun CryptoPage(onBack: () -> Unit) {
    val vm = omViewModel("adm-crypto") { g -> QueueModel<CryptoWithdrawal>({ it.id }) { f -> g.admin.cryptoWithdrawals(null).filter { w -> when (f) { 0 -> w.status == "PENDING" || w.status == "PROCESSING"; 1 -> w.status == "COMPLETED"; 2 -> w.status == "REJECTED"; 3 -> w.status == "CANCELLED"; else -> true } } } }
    val g = com.omwallet.core.ui.omGraph(); val ctx = LocalContext.current; var ask by remember { mutableStateOf<Asking?>(null) }
    QueuePage(stringResource(R.string.ad_crypto), vm, listOf(stringResource(R.string.adm_to_decide), stringResource(R.string.ad_f_sent), stringResource(R.string.ad_f_no_m), stringResource(R.string.ad_f_off_m), stringResource(R.string.ad_all)), { it.id }, onBack) { w, s ->
        val open = w.status == "PENDING" || w.status == "PROCESSING"
        CaseCard(w.id, w.id in s.touched && !open) {
            Asker(w.userName ?: Names.shownId(w.userYorId), Names.shownId(w.userYorId), stringResource(when (w.status) { "PENDING" -> R.string.st_wd_request; "PROCESSING" -> R.string.st_wd_approved; "COMPLETED" -> R.string.st_wd_sent; "CANCELLED" -> R.string.st_cancelled; else -> R.string.st_failed }), when (w.status) { "COMPLETED" -> ChipTone.Success; "PENDING", "PROCESSING" -> ChipTone.Pending; "CANCELLED" -> ChipTone.Neutral; else -> ChipTone.Failed })
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                AssetLogo(w.asset, 38.dp)
                Column(Modifier.weight(1f)) {
                    Text(Fmt.qty(w.amount, w.asset), style = MaterialTheme.typography.titleLarge.copy(textDirection = TextDirection.Ltr), color = OmColors.Ink)
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) { NetworkLogo(w.network, 18.dp); Text(Catalog.network(w.network)?.name ?: w.network, style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary) }
                }
            }
            /* the whole address, never cut: it is what the money is sent to */
            Column(Modifier.fillMaxWidth()) {
                Detail(stringResource(R.string.detail_address), w.address, w.address, first = true, left = true, tag = "addr_${w.id}")
                w.memo?.let { Detail(stringResource(R.string.ad_memo), it, it, left = true) }
                Detail(stringResource(R.string.detail_fee), Fmt.qty(w.fee, w.asset), left = true); w.reference?.let { Detail(stringResource(R.string.detail_reference), it, it) }; Detail(stringResource(R.string.detail_date), dateTime(w.createdAt)); w.userPhone?.let { Detail(stringResource(R.string.au_phone), ltr(it), it) }
                w.txHash?.let { h -> val url = Catalog.explorerUrl(w.network, h); Detail(stringResource(R.string.rc_hash), shortHash(h), h.takeIf { url == null }, left = true, onClick = url?.let { { openUrl(ctx, it) } }, icon = if (url != null) OmIcons.Globe else null) }
                w.adminNote?.takeIf { it.isNotBlank() }?.let { Detail(stringResource(R.string.detail_note), it) }
            }
            Trouble(s, w.id)
            if (open) Answers(w.id, stringResource(if (w.status == "PENDING") R.string.adm_take else R.string.adm_complete), stringResource(R.string.adm_reject), s.busy == w.id, s.busy == null, {
                if (w.status == "PENDING") vm.act(w) { g.admin.cryptoProcess(w.id); w.copy(status = "PROCESSING") }
                else ask = Asking(R.string.adm_complete, R.string.adm_hash, note = R.string.adm_hash_note, left = true, check = { if (it.trim().length < 32) R.string.ad_e_hash else null }) { h -> vm.act(w) { g.admin.cryptoComplete(w.id, h); w.copy(status = "COMPLETED", txHash = h) } }
            }) { ask = refusal { why -> vm.act(w) { g.admin.cryptoReject(w.id, why); w.copy(status = "REJECTED", adminNote = why) } } }
        }
    }
    ask?.let { AskSheet(it, { ask = null }) }
}

/* ---------- payouts made by hand at the operator, and the SMS each sends ---------- */
@Composable
fun PayoutsPage(onBack: () -> Unit) {
    val vm = omViewModel("adm-po") { g -> QueueModel<Payout>({ it.id }) { f -> g.console.payouts().filter { p -> when (f) { 0 -> p.state == PayoutState.ToPay; 1 -> p.state == PayoutState.Paid; else -> true } } } }
    val g = com.omwallet.core.ui.omGraph(); val notices = LocalNotices.current; val s by vm.state.collectAsStateWithLifecycle()
    val paid = stringResource(R.string.po_ok_pay); val asked = stringResource(R.string.po_ok_sms)
    var pay by remember { mutableStateOf<Payout?>(null) }; var again by remember { mutableStateOf<Payout?>(null) }
    /* while a message is leaving, its state is read again: every three seconds, eight times at most */
    val leaving = s.items.any { it.smsLeaving }
    LaunchedEffect(leaving) { if (leaving) repeat(8) { delay(3_000); vm.renew() } }
    QueuePage(stringResource(R.string.ad_payouts), vm, listOf(stringResource(R.string.po_open), stringResource(R.string.po_done), stringResource(R.string.ad_all)), { it.id }, onBack, stringResource(R.string.po_empty)) { p, _ ->
        CaseCard(p.id, false) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                OperatorLogo("ORANGE_MONEY", "Orange Money")
                Column(Modifier.weight(1f)) {
                    Text(rials(p.amount), style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold, textDirection = TextDirection.Ltr), color = OmColors.Ink)
                    p.received()?.let { Text(it, style = MaterialTheme.typography.bodySmall.copy(textDirection = TextDirection.Ltr), color = OmColors.InkSecondary) }
                }
                StatusChip(stringResource(when (p.state) { PayoutState.ToPay -> R.string.po_st_open; PayoutState.Paid -> R.string.po_st_done; PayoutState.Refunded -> R.string.po_st_back; else -> R.string.po_st_other }), when (p.state) { PayoutState.ToPay -> ChipTone.Pending; PayoutState.Paid -> ChipTone.Success; else -> ChipTone.Neutral })
            }
            Details(Triple(R.string.po_to, p.toName, true), Triple(R.string.as_number, p.toPhone?.let(::ltr), true), Triple(R.string.po_from, listOfNotNull(p.fromName, p.fromPhone?.let(::ltr)).joinToString(" · "), false), Triple(R.string.detail_reference, p.reference, true),
                Triple(R.string.detail_date, dateTime(p.at), false), Triple(R.string.po_ref_paid, p.paidRef, true))
            IconLabel(OmIcons.Phone, when {
                p.state == PayoutState.ToPay -> stringResource(R.string.po_sms_none); p.sms == "SENT" -> stringResource(R.string.po_sms_sent); p.smsLeaving -> stringResource(R.string.po_sms_going)
                p.sms == "FAILED" -> stringResource(R.string.po_sms_failed) + (p.smsError?.let { " · " + it.take(120) } ?: ""); else -> stringResource(R.string.po_sms_not)
            }, MaterialTheme.typography.bodySmall, OmColors.InkSecondary, iconTint = if (p.sms == "FAILED") OmColors.Error else if (p.sms == "SENT") OmColors.Success else OmColors.InkSecondary)
            s.failed?.takeIf { it.first == p.id }?.let { com.omwallet.core.design.FieldError(stringResource(if (it.second in setOf("invalid_state", "not_manual_payout", "not_found")) R.string.po_e_state else if (it.second == "payout_reference_required") R.string.po_ref_e else deskError(it.second).let { r -> if (r == R.string.ad_e_generic) R.string.po_e_generic else r })) }
            if (p.state == PayoutState.ToPay) Answers(p.id, stringResource(R.string.adm_mark_paid), null, s.busy == p.id, s.busy == null, { pay = p }) {}
            else if (p.state == PayoutState.Paid && !p.smsLeaving) OmSecondaryButton(stringResource(R.string.po_resend), Modifier.fillMaxWidth().testTag("yes_${p.id}"), enabled = s.busy == null) { again = p }
        }
    }
    pay?.let { p ->
        AskSheet(remember(p.id) { Asking(R.string.po_pay_t, R.string.po_ref, R.string.po_pay_d, R.string.po_go, left = true, check = { when (Payout.reference(it)) { "length" -> R.string.po_ref_e; "own" -> R.string.po_ref_own; else -> null } }) { ref ->
            vm.act(p, { notices.say(paid) }) { g.console.payoutPaid(p.id, ref); p.copy(state = PayoutState.Paid, paidRef = ref, sms = "QUEUED", smsError = null) }
        } }, { pay = null }) { Column { Figures(p); Text(listOfNotNull(p.toName, p.toPhone?.let(::ltr)).joinToString(" · "), style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary) } }
    }
    again?.let { p -> OmDialog(stringResource(R.string.po_resend_t), stringResource(R.string.po_resend_d), stringResource(R.string.po_resend_yes), { again = null; vm.act(p, { notices.say(asked) }) { g.console.payoutSms(p.id); p.copy(sms = "QUEUED", smsError = null) } }, stringResource(R.string.cancel), { again = null }) }
}
private fun Payout.received() = destAmount?.let { Fmt.full(BigDecimal.valueOf(it), destCurrency) + " " + destCurrency }
@Composable
private fun Figures(p: Payout) { val style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold); val to = p.received(); if (to != null) FromTo(ltr(rials(p.amount)), ltr(to), style) else Text(rials(p.amount), style = style, color = OmColors.Ink) }
