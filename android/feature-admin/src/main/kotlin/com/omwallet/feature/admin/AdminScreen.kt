package com.omwallet.feature.admin

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.repeatOnLifecycle
import androidx.lifecycle.viewModelScope
import com.omwallet.core.data.ConsoleFigures
import com.omwallet.core.data.OmGraph
import com.omwallet.core.data.PayoutState
import com.omwallet.core.design.ChipTone
import com.omwallet.core.design.FitText
import com.omwallet.core.design.GlassCard
import com.omwallet.core.design.GlassSquare
import com.omwallet.core.design.IosGroup
import com.omwallet.core.design.IosRow
import com.omwallet.core.design.IosSectionHeader
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmDialog
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.RefHeader
import com.omwallet.core.network.ApiException
import com.omwallet.core.ui.LocalNotices
import com.omwallet.core.ui.R
import com.omwallet.core.ui.omViewModel
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/* 16.0.0 — ADMIN CONTROL, the console of the site in the application: the figures, what waits for a decision, the money desk, the people, the settings.
   The role comes from the server (is_admin()) and is checked there again at every call; « Mes règles » belongs to the owner alone. */
data class HubState(val figures: ConsoleFigures? = null, val waiting: Map<String, Int> = emptyMap(), val owner: Boolean = false, val open: Boolean? = null, val busy: Boolean = false, val failed: String? = null)

class HubModel(private val g: OmGraph) : ViewModel() {
    private val _s = MutableStateFlow(HubState()); val state = _s.asStateFlow()
    /* read all at once; one that does not answer leaves its place empty and the others appear */
    suspend fun read() = coroutineScope {
        part { val f = g.console.figures(); _s.update { it.copy(figures = f) } }
        part { val o = g.console.isOwner(); _s.update { it.copy(owner = o) } }
        part { val on = g.console.withdrawalsOpen(); _s.update { if (it.busy) it else it.copy(open = on) } }
        count("tx") { g.admin.transactions("PENDING").size }
        count("svc") { g.console.services("PENDING").size }
        count("kyc") { g.console.identities("PENDING").count { it.open } }
        count("bank") { g.admin.bankWithdrawals(null).count { it.status == "PENDING" || it.status == "APPROVED" } }
        count("crypto") { g.admin.cryptoWithdrawals(null).count { it.status == "PENDING" || it.status == "PROCESSING" } }
        count("payouts") { g.console.payouts().count { it.state == PayoutState.ToPay } }
    }
    private fun CoroutineScope.part(work: suspend () -> Unit) { launch { try { work() } catch (_: ApiException) {} } }
    private fun CoroutineScope.count(what: String, work: suspend () -> Int) = part { val n = work(); _s.update { it.copy(waiting = it.waiting + (what to n)) } }
    fun again() { viewModelScope.launch { read() } }
    fun open(on: Boolean) {
        if (_s.value.busy) return
        _s.update { it.copy(busy = true, failed = null) }
        viewModelScope.launch {
            try { g.console.setWithdrawals(on); _s.update { it.copy(busy = false, open = on) } } catch (e: ApiException) { _s.update { it.copy(busy = false, failed = e.code) } }
        }
    }
    fun said() = _s.update { it.copy(failed = null) }
}

@Composable
fun AdminScreen(onBack: () -> Unit, onOpen: (String) -> Unit) {
    val vm = omViewModel("adm-hub") { HubModel(it) }; val s by vm.state.collectAsStateWithLifecycle(); val owner = LocalLifecycleOwner.current; val notices = LocalNotices.current
    /* read when the page appears, when one comes back to it, then every twenty seconds while it is looked at */
    LaunchedEffect(vm) { owner.lifecycle.repeatOnLifecycle(Lifecycle.State.STARTED) { while (true) { vm.read(); delay(20_000) } } }
    var asked by remember { mutableStateOf<Boolean?>(null) }
    val why = s.failed?.let { stringResource(deskError(it)) }; LaunchedEffect(why) { if (why != null) { notices.say(why, true); vm.said() } }
    LazyColumn(Modifier.fillMaxSize().testTag("admin"), contentPadding = PaddingValues(bottom = 48.dp)) {
        item { RefHeader(stringResource(R.string.admin_title), onBack, stringResource(R.string.back), trailing = { GlassSquare(OmIcons.Refresh, stringResource(R.string.refresh), Modifier.testTag("admin_refresh")) { vm.again() } }) }
        item { Figures(s.figures) }
        item { IosSectionHeader(stringResource(R.string.adm_to_decide)) }
        item { IosGroup {
            @Composable fun wait(key: String, title: Int, icon: Int, divider: Boolean = true) = IosRow(stringResource(title), Modifier.testTag("go_$key"), icon = icon, chevron = true, divider = divider, trailing = s.waiting[key]?.takeIf { it > 0 }?.let { n -> { Waiting(n, "n_$key") } }, onClick = { onOpen(key) })
            wait("tx", R.string.ad_txs, OmIcons.Swap, false); wait("svc", R.string.ad_svc, OmIcons.Phone); wait("kyc", R.string.ad_kyc, OmIcons.IdCard)
            wait("bank", R.string.ad_bank, OmIcons.Withdraw); wait("crypto", R.string.ad_crypto, OmIcons.Coin); wait("payouts", R.string.ad_payouts, OmIcons.Send)
        } }
        item { IosSectionHeader(stringResource(R.string.ad_ops)) }
        item { IosGroup {
            IosRow(stringResource(R.string.mt_title), Modifier.testTag("go_transfer"), icon = OmIcons.Cash, chevron = true, onClick = { onOpen("transfer") })
            IosRow(stringResource(R.string.bl_title), Modifier.testTag("go_bills"), icon = OmIcons.Bill, chevron = true, divider = true, onClick = { onOpen("bills") })
            IosRow(stringResource(R.string.ad_credit), Modifier.testTag("go_credit"), icon = OmIcons.Phone, chevron = true, divider = true, onClick = { onOpen("credit") })
        } }
        item { IosSectionHeader(stringResource(R.string.ad_accounts)) }
        item { IosGroup {
            IosRow(stringResource(R.string.ad_people), Modifier.testTag("go_people"), icon = OmIcons.User, chevron = true, onClick = { onOpen("people") })
            IosRow(stringResource(R.string.ad_sec), Modifier.testTag("go_sentinel"), icon = OmIcons.Shield, chevron = true, divider = true, onClick = { onOpen("sentinel") })
        } }
        item { IosSectionHeader(stringResource(R.string.ad_settings)) }
        item { IosGroup {
            if (s.owner) IosRow(stringResource(R.string.ad_rules), Modifier.testTag("go_rules"), icon = OmIcons.Key, chevron = true, onClick = { onOpen("rules") })
            IosRow(stringResource(R.string.ad_wd_on), Modifier.testTag("wd_switch"), icon = OmIcons.Withdraw, divider = s.owner, checked = s.open == true, onCheckedChange = s.open?.let { on -> { _ -> if (!s.busy) asked = !on } })
        } }
    }
    asked?.let { on -> OmDialog(stringResource(R.string.ad_wd_on), stringResource(R.string.ad_wd_on_d), stringResource(R.string.confirm), { asked = null; vm.open(on) }, stringResource(R.string.cancel), { asked = null }, if (on) ChipTone.Success else ChipTone.Pending) }
}

/* four figures of the server; a place stays empty until its figure has come */
@Composable
private fun Figures(f: ConsoleFigures?) {
    fun whole(n: Int?) = n?.let { "%,d".format(java.util.Locale.US, it) }
    val line = OmColors.Hairline
    /* the two lines of the cross, from edge to edge */
    GlassCard(Modifier.padding(horizontal = 16.dp).padding(top = 8.dp), padding = 0.dp) {
        Column(Modifier.fillMaxWidth().drawBehind { val w = 1.dp.toPx(); drawLine(line, Offset(size.width / 2, 0f), Offset(size.width / 2, size.height), w); drawLine(line, Offset(0f, size.height / 2), Offset(size.width, size.height / 2), w) }) {
            Row(Modifier.fillMaxWidth()) { Figure(R.string.ad_people, whole(f?.people), "fig_people"); Figure(R.string.ad_today, whole(f?.today), "fig_today") }
            Row(Modifier.fillMaxWidth()) { Figure(R.string.ad_total, whole(f?.transfers), "fig_total"); Figure(R.string.ad_bal, f?.rials?.let { rials(it) }, "fig_bal") }
        }
    }
}
@Composable
private fun RowScope.Figure(label: Int, value: String?, tag: String) = Column(Modifier.weight(1f).padding(horizontal = 16.dp, vertical = 14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
    Text(stringResource(label), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis)
    FitText(value ?: "", Modifier.testTag(tag), MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold), OmColors.Ink, align = TextAlign.Start)
}

/* how many are waiting */
@Composable
private fun Waiting(n: Int, tag: String) = Box(Modifier.height(24.dp).defaultMinSize(minWidth = 24.dp).clip(CircleShape).background(OmColors.Blue600).padding(horizontal = 8.dp), contentAlignment = Alignment.Center) {
    Text(if (n > 99) "99+" else n.toString(), Modifier.testTag(tag), style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold), color = OmColors.OnAccent)
}

/* the page behind a row of the hub */
@Composable
fun AdminSection(section: String, onBack: () -> Unit, onReceipt: (String) -> Unit, onActivity: () -> Unit, onOpen: (String) -> Unit) = when (section) {
    "tx" -> TransactionsPage(onBack)
    "svc" -> ServicesPage(onBack)
    "kyc" -> IdentitiesPage(onBack)
    "bank" -> BankPage(onBack)
    "crypto" -> CryptoPage(onBack)
    "payouts" -> PayoutsPage(onBack)
    "people" -> PeoplePage(onBack, onOpen)
    "sentinel" -> SentinelPage(onBack, onOpen)
    "rules" -> RulesPage(onBack)
    "transfer" -> TransferPage(onBack, onReceipt, onActivity)
    "bills" -> BillsPage(onBack, onReceipt)
    else -> CreditPage(onBack, onReceipt)
}
