package com.omwallet.feature.withdraw

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.items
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
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.omwallet.core.data.AddressVerdict
import com.omwallet.core.data.BankOverview
import com.omwallet.core.data.Catalog
import com.omwallet.core.data.CryptoOverview
import com.omwallet.core.data.Fmt
import com.omwallet.core.data.Stage
import com.omwallet.core.data.Status
import com.omwallet.core.data.Validation
import com.omwallet.core.design.AssetLogo
import com.omwallet.core.design.BankLogo
import com.omwallet.core.design.EmptyState
import com.omwallet.core.design.ErrorState
import com.omwallet.core.design.FieldError
import com.omwallet.core.design.IconLabel
import com.omwallet.core.design.NetworkLogo
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmPrimaryButton
import com.omwallet.core.design.OmSecondaryButton
import com.omwallet.core.design.OmSheet
import com.omwallet.core.design.Outcome as Mark
import com.omwallet.core.design.OutcomeMark
import com.omwallet.core.design.SkeletonRows
import com.omwallet.core.design.StatusChip
import com.omwallet.core.design.StatusSteps
import com.omwallet.core.design.pressable
import com.omwallet.core.ui.AmountField
import com.omwallet.core.ui.FormCard
import com.omwallet.core.ui.Line
import com.omwallet.core.ui.Lines
import com.omwallet.core.ui.OmPage
import com.omwallet.core.ui.OmTextField
import com.omwallet.core.ui.ScanAction
import com.omwallet.core.ui.PasteAction
import com.omwallet.core.ui.Pick
import com.omwallet.core.ui.PinSheet
import com.omwallet.core.ui.R
import com.omwallet.core.ui.SelectField
import com.omwallet.core.ui.SoftAction
import com.omwallet.core.ui.SoftBand
import com.omwallet.core.ui.Tabs
import com.omwallet.core.ui.Tile
import com.omwallet.core.ui.Tiles
import com.omwallet.core.ui.dateTime
import com.omwallet.core.ui.errorText
import com.omwallet.core.ui.loadError
import com.omwallet.core.ui.isInProgress
import com.omwallet.core.ui.ltr
import com.omwallet.core.ui.omViewModel
import com.omwallet.core.ui.openUrl
import com.omwallet.core.ui.stageTone
import com.omwallet.core.ui.withdrawalSteps
import java.util.Locale

/* Withdrawals (16.0.0, the site's page): to a bank account in rials, or a crypto to an address outside Amvora. One card per question, the total before the button,
   the person's requests with their real state underneath. */
@Composable
fun WithdrawScreen(initialAsset: String?, to: Destination? = null, onRegister: (network: String, address: String) -> Unit = { _, _ -> }, onIdentity: () -> Unit = {}, onBack: () -> Unit) {
    val vm = omViewModel { WithdrawViewModel(it) }
    val s by vm.state.collectAsStateWithLifecycle()
    var tab by rememberSaveable { mutableStateOf(if (initialAsset != null) 1 else 0) }
    var pin by remember { mutableStateOf(false) }
    var away by rememberSaveable { mutableStateOf(false) }
    LifecycleResumeEffect(Unit) { if (away) { away = false; vm.back() }; onPauseOrDispose { away = true } }

    OmPage(stringResource(R.string.withdraw_title), onBack, tag = "withdraw") {
        item { Tabs(listOf(stringResource(R.string.wd_tab_bank), stringResource(R.string.wd_tab_crypto)), tab) { tab = it } }
        s.outcome?.let { o -> item(key = "outcome") { OutcomeCard(o, o.bank && vm.normalPerson, vm::dismissOutcome) } }
        when {
            s.loading -> item { FormCard { SkeletonRows(4) } }
            s.loadError != null && s.bank == null -> item { ErrorState(loadError(s.loadError), stringResource(R.string.retry), Modifier.padding(16.dp)) { vm.load() } }
            tab == 0 -> s.bank?.let { b ->
                item(key = "bank") { BankForm(b, vm) }
                item(key = "mine") { Mine(b.items.isEmpty()) }
                items(b.items, key = { "b-" + it.id }) { w ->
                    val st = Status.bankWithdrawal(w.status)
                    Request({ BankLogo(b.banks.firstOrNull { it.en == w.bankName || it.fr == w.bankName || it.ar == w.bankName }?.code, w.bankName) }, omr(w.amount), st, listOfNotNull(w.reference?.let(::ltr), w.bankName, dateTime(w.createdAt)), null, bank = true, w.adminNote) {
                        if (w.status == "PENDING") OmSecondaryButton(stringResource(R.string.wd_cancel), enabled = s.busyId == null) { vm.cancel(w.id, bank = true) }
                    }
                }
            }
            else -> s.crypto?.let { c ->
                item(key = "crypto") { CryptoForm(c, s, initialAsset, to, vm, onRegister, onIdentity) }
                item(key = "mine") { Mine(c.items.isEmpty()) }
                items(c.items, key = { "c-" + it.id }) { w ->
                    val st = Status.cryptoWithdrawal(w.status); val ctx = LocalContext.current; val url = Catalog.explorerUrl(w.network, w.txHash)
                    Request({ AssetLogo(w.asset, 42.dp) }, Fmt.qty(w.amount, w.asset), st, listOfNotNull(w.reference?.let(::ltr), Catalog.network(w.network)?.name, dateTime(w.createdAt)), w.address, bank = false, w.adminNote) {
                        if (url != null) OmSecondaryButton(stringResource(R.string.open_explorer)) { openUrl(ctx, url) }
                        if (w.status == "PENDING") OmSecondaryButton(stringResource(R.string.wd_cancel), enabled = s.busyId == null) { vm.cancel(w.id, bank = false) }
                    }
                }
            }
        }
    }

    s.review?.let { r ->
        if (!pin) OmSheet(title = stringResource(R.string.wd_check_t), onDismiss = { if (!s.submitting) vm.closeReview() }, dismissible = !s.submitting) {
            Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
                if (r.bank) BankLogo(r.bankArgs[1], null, 1.3f) else AssetLogo(r.asset, 48.dp)
                Text(ltr(r.title), style = MaterialTheme.typography.displaySmall, color = OmColors.Ink, textAlign = TextAlign.Center)
            }
            Lines(r.lines.mapIndexed { i, (label, v) -> Line(stringResource(label), if (label == R.string.wd_holder || label == R.string.wd_bank) v else ltr(v), strong = label == R.string.f_debited && i == r.lines.lastIndex) })
            Text(stringResource(if (r.bank) R.string.wd_delay else R.string.wd_crypto_notice).takeIf { !r.bank || vm.normalPerson } ?: "", style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary)
            s.outcome?.takeIf { !it.ok }?.let { FieldError(errorText(it.error)) }
            OmPrimaryButton(stringResource(R.string.wd_submit), Modifier.testTag("wd_confirm"), loading = s.submitting) { if (r.asksCode) pin = true else vm.submit(null) }
            OmSecondaryButton(stringResource(R.string.cancel), enabled = !s.submitting) { vm.closeReview() }
        }
        if (pin) PinSheet(onGranted = { grant -> pin = false; vm.submit(grant) }, onDismiss = { pin = false })
    }
}

private fun omr(v: Double) = String.format(Locale.US, "%,.3f OMR", v)

/* the request is recorded, not yet paid: the orbit turns, never a check */
@Composable
private fun OutcomeCard(o: Outcome, delay: Boolean, onClose: () -> Unit) = FormCard {
    if (o.ok) {
        Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) { OutcomeMark(Mark.Pending, size = 72.dp) }
        Text(stringResource(R.string.wd_sent_t), Modifier.fillMaxWidth(), style = MaterialTheme.typography.titleLarge, color = OmColors.Ink, textAlign = TextAlign.Center)
        Text(stringResource(R.string.wd_sent_b, ltr(o.reference ?: "—")), Modifier.fillMaxWidth(), style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary, textAlign = TextAlign.Center)
        if (delay) Text(stringResource(R.string.wd_delay), Modifier.fillMaxWidth(), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary, textAlign = TextAlign.Center)
    } else Text(errorText(if (o.uncertain) "network" else o.error), style = MaterialTheme.typography.bodyMedium, color = OmColors.Error)
    OmSecondaryButton(stringResource(R.string.close), onClick = onClose)
}

@Composable
private fun amountError(e: Validation.AmountError?, dp: Int): String? = when (e) {
    null -> null
    Validation.AmountError.Invalid -> stringResource(R.string.e_amount)
    Validation.AmountError.TooManyDecimals -> stringResource(R.string.e_decimals, dp)
    Validation.AmountError.BelowMinimum -> stringResource(R.string.e_min)
    Validation.AmountError.Insufficient -> stringResource(R.string.e_insufficient_balance)
}

/* ---------------- to a bank (OMR) ---------------- */
@Composable
private fun BankForm(b: BankOverview, vm: WithdrawViewModel) {
    if (!b.enabled) { SoftBand(OmIcons.Warn, stringResource(R.string.wd_disabled), Modifier.padding(horizontal = 16.dp), warn = true); return }
    var amount by rememberSaveable { mutableStateOf("") }
    var holder by rememberSaveable { mutableStateOf("") }
    var bank by rememberSaveable { mutableStateOf<String?>(null) }
    var account by rememberSaveable { mutableStateOf("") }
    var iban by rememberSaveable { mutableStateOf("") }
    var tried by rememberSaveable { mutableStateOf(false) }
    var picking by remember { mutableStateOf(false) }
    val lang = LocalConfiguration.current.locales[0].language
    fun name(x: com.omwallet.core.data.Bank) = when (lang) { "ar" -> x.ar; "fr" -> x.fr; else -> x.en }
    val bankName = b.banks.firstOrNull { it.code == bank }?.let(::name)
    val aErr = Validation.checkAmount(amount, 3, b.available, minimum = b.min)
    val req = stringResource(R.string.e_required)
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        FormCard {
            AmountField(amount, { amount = it }, stringResource(R.string.f_amount), "OMR", "wd_amount", error = if (tried || amount.isNotEmpty()) amountError(aErr, 3) else null, onMax = { amount = Fmt.whole(b.available, 3) })
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(stringResource(R.string.wd_available, ltr(omr(b.available))), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary)
                Text(stringResource(R.string.sw_min) + " " + ltr(omr(b.min)), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary)
            }
        }
        FormCard {
            OmTextField(holder, { holder = it }, stringResource(R.string.wd_holder), "wd_holder", error = if (tried && holder.isBlank()) req else null)
            SelectField(stringResource(R.string.wd_bank), bankName ?: stringResource(R.string.wd_bank_pick), bankName != null, "wd_bank", error = if (tried && bank == null) req else null, lead = bank?.let { code -> { BankLogo(code, bankName) } }) { picking = true }
            OmTextField(account, { account = it.filter { c -> c.isLetterOrDigit() } }, stringResource(R.string.wd_account), "wd_account", keyboard = KeyboardType.Number, ltr = true, error = if (tried && account.length < 4) req else null)
            OmTextField(iban, { iban = it.uppercase().filter { c -> c.isLetterOrDigit() } }, stringResource(R.string.wd_iban), "wd_iban", ltr = true)
        }
        if (vm.normalPerson) SoftBand(OmIcons.Activity, stringResource(R.string.wd_delay), Modifier.padding(horizontal = 16.dp))
        OmPrimaryButton(stringResource(R.string.f_continue), Modifier.padding(horizontal = 16.dp).testTag("wd_next")) {
            tried = true
            val v = Validation.parseAmount(amount, 3); val code = bank
            if (aErr == null && v != null && holder.isNotBlank() && code != null && account.length >= 4)
                vm.review(Review(true, vm.newKey(), v, omr(v.toDouble()), listOf(R.string.wd_holder to holder.trim(), R.string.wd_bank to (bankName ?: ""), R.string.wd_account to account) +
                    (if (iban.isNotBlank()) listOf(R.string.wd_iban to iban) else emptyList()) + (R.string.f_debited to omr(v.toDouble())), listOf(holder.trim(), code, account, iban)))
        }
    }
    if (picking) OmSheet(stringResource(R.string.wd_bank_pick), { picking = false }) {
        Column { b.banks.forEach { bk ->
            Row(Modifier.fillMaxWidth().heightIn(min = 56.dp).pressable { bank = bk.code; picking = false }, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                BankLogo(bk.code, name(bk)); Text(name(bk), style = MaterialTheme.typography.bodyLarge, color = OmColors.Ink)
            }
        } }
    }
}

/* ---------------- crypto to an address outside Amvora ---------------- */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun CryptoForm(c: CryptoOverview, s: WithdrawUiState, initialAsset: String?, to: Destination?, vm: WithdrawViewModel, onRegister: (String, String) -> Unit, onIdentity: () -> Unit) {
    if (!c.enabled || c.kycRequired) {
        SoftBand(OmIcons.Warn, stringResource(if (!c.enabled) R.string.wd_disabled else R.string.wd_kyc), Modifier.padding(horizontal = 16.dp), warn = true)
        if (c.enabled) OmPrimaryButton(stringResource(R.string.id_open), Modifier.padding(horizontal = 16.dp).testTag("wd_identity"), icon = OmIcons.IdCard, onClick = onIdentity)
        return
    }
    val assets = remember(c) { c.networks.map { it.asset }.distinct().filter { Catalog.asset(it) != null }.sortedByDescending { (c.balances[it] ?: 0.0) > 0 } }
    if (assets.isEmpty()) { FormCard { EmptyState(stringResource(R.string.wd_none_t), stringResource(R.string.wd_none_b), Modifier.fillMaxWidth()) }; return }
    var asset by rememberSaveable { mutableStateOf(initialAsset?.takeIf { it in assets } ?: assets.first()) }
    val nets = c.networks.filter { it.asset == asset }
    var network by rememberSaveable(asset) { mutableStateOf(nets.singleOrNull()?.network ?: to?.network?.takeIf { t -> nets.any { it.network == t } }) }
    var address by rememberSaveable { mutableStateOf(to?.address.orEmpty()) }
    var memo by rememberSaveable { mutableStateOf(to?.memo.orEmpty()) }
    var amount by rememberSaveable { mutableStateOf("") }
    var tried by rememberSaveable { mutableStateOf(false) }
    var toBinance by rememberSaveable { mutableStateOf(false) }
    val dp = Catalog.asset(asset)?.dp ?: 6
    val fee = nets.firstOrNull { it.network == network }?.fee ?: 0.0
    val avail = c.balances[asset] ?: 0.0
    val aErr = Validation.checkAmount(amount, dp, avail, fee)
    val n = Catalog.network(network)
    val addrOk = network?.let { Validation.addressOk(it, address) } == true
    LaunchedEffect(asset, network, address, memo, amount, toBinance) { vm.edited() }
    LaunchedEffect(network, address) { vm.look(network, address) }
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        FormCard(stringResource(R.string.f_choose_crypto)) { Tiles(assets.map { x -> Tile(x, x, ltr(Fmt.num(c.balances[x] ?: 0.0, x))) { AssetLogo(x, 38.dp) } }, asset) { if (it != asset) { asset = it; amount = "" } } }
        if (nets.size > 1) FormCard(stringResource(R.string.f_choose_net)) {
            Tiles(nets.map { w -> Tile(w.network, Catalog.network(w.network)?.std ?: w.network, Catalog.network(w.network)?.name) { NetworkLogo(w.network, 34.dp) } }, network) { network = it }
            if (tried && network == null) FieldError(stringResource(R.string.e_required))
        }
        FormCard {
            Tabs(listOf(stringResource(R.string.wd_dest_ext), stringResource(R.string.wd_dest_bn)), if (toBinance) 1 else 0, inset = 0.dp) { toBinance = it == 1 }
            OmTextField(address, { address = it.trim() }, stringResource(R.string.wd_address), "wd_address", hint = stringResource(R.string.f_paste_addr), ltr = true,
                error = if ((tried || address.length > 6) && !addrOk && network != null) stringResource(R.string.e_address, n?.name ?: "") else null, trailing = { Row { ScanAction { address = it }; PasteAction { address = it } } })
            val saved = s.wallets.filter { it.network == network && it.ready() }
            if (saved.isNotEmpty()) FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                saved.forEach { w -> Pick(w.label, Modifier.testTag("pick_" + w.id), on = w.address == address, lead = { OmIcon(OmIcons.Wallet, null, tint = OmColors.Blue600, size = 18.dp) }) { address = w.address; memo = w.memo.orEmpty() } }
            }
            if (addrOk) s.who?.takeIf { it.network == network && it.address == address }?.let { w -> Whose(w.verdict) { onRegister(w.network, w.address) } }
            if (n?.memo == true) OmTextField(memo, { memo = it.filter(Char::isDigit).take(10) }, stringResource(R.string.wd_memo), "wd_memo", keyboard = KeyboardType.Number, ltr = true)
        }
        FormCard {
            AmountField(amount, { amount = it }, stringResource(R.string.f_amount), asset, "wd_amount", error = if (tried || amount.isNotEmpty()) amountError(aErr, dp) else null, onMax = { amount = Fmt.whole(avail - fee, dp) })
            Text(stringResource(R.string.wd_available, ltr(Fmt.qty(avail, asset))), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary)
            if (network != null) { val v = Validation.parseAmount(amount, dp)?.toDouble() ?: 0.0
                Lines(listOf(Line(stringResource(R.string.f_net_fee), ltr(Fmt.qty(fee, asset))), Line(stringResource(R.string.f_received), ltr(Fmt.qty(v, asset))), Line(stringResource(R.string.f_debited), ltr(Fmt.qty(if (v > 0) v + fee else 0.0, asset)), strong = true))) }
        }
        OmPrimaryButton(stringResource(R.string.f_continue), Modifier.padding(horizontal = 16.dp).testTag("wd_next"), loading = s.checking) {
            tried = true
            val v = Validation.parseAmount(amount, dp); val net = network
            if (net != null && addrOk && aErr == null && v != null)
                vm.reviewCrypto(Review(false, vm.newKey(), v, Fmt.qty(v.toDouble(), asset), listOf(R.string.wd_network to (n?.name ?: net), R.string.wd_address to address) + (if (toBinance) listOf(R.string.wd_dest to "Binance") else emptyList()) +
                    (if (memo.isNotBlank()) listOf(R.string.wd_memo to memo) else emptyList()) + listOf(R.string.wd_fee to Fmt.qty(fee, asset), R.string.f_debited to Fmt.qty(v.toDouble() + fee, asset)), asset = asset, network = net, address = address, memo = memo.ifBlank { null }))
        }
    }
}

/* whose wallet the address is, as the server says it; nothing when no rule applies */
@Composable
private fun Whose(v: AddressVerdict, onRegister: () -> Unit) { val style = MaterialTheme.typography.bodyMedium
    if (v.open) return
    when (v.status) {
        "READY" -> IconLabel(OmIcons.Check, stringResource(if (v.mine) R.string.xw_ok_mine else R.string.xw_ok_member), style, OmColors.Success)
        "WAITING" -> IconLabel(OmIcons.Activity, stringResource(R.string.xw_waiting, dateTime(v.opensAt)), style, OmColors.Warning)
        "UNKNOWN" -> { IconLabel(OmIcons.Warn, stringResource(R.string.xw_unk), style, OmColors.Error); SoftAction(stringResource(R.string.xw_reg), Modifier.testTag("wd_register"), onClick = onRegister) }
    }
}

/* ---------------- the requests ---------------- */
@Composable
private fun Mine(empty: Boolean) = Column(Modifier.padding(horizontal = 20.dp, vertical = 4.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
    Text(stringResource(R.string.wd_requests), style = MaterialTheme.typography.titleLarge, color = OmColors.Ink)
    if (empty) Text(stringResource(R.string.wd_none), style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary)
}

@Composable
private fun Request(logo: @Composable () -> Unit, amount: String, st: Stage, about: List<String>, address: String?, bank: Boolean, note: String?, actions: @Composable () -> Unit) = FormCard {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        logo()
        Text(ltr(amount), Modifier.weight(1f), style = MaterialTheme.typography.titleLarge, color = OmColors.Ink, maxLines = 1)
        StatusChip(stringResource(when (st) { Stage.Pending, Stage.Approved -> R.string.st_internal_pending; Stage.Done -> if (bank) R.string.st_bank_paid else R.string.st_done_generic; Stage.Failed -> R.string.st_failed; Stage.Cancelled -> R.string.st_cancelled }), stageTone(st), animated = isInProgress(st))
    }
    Text(about.joinToString(" · "), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary)
    if (address != null) Text(ltr(address), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary)
    StatusSteps(withdrawalSteps(st, bank = bank), animate = false)
    if (note != null) Text(note, style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary)
    actions()
}
