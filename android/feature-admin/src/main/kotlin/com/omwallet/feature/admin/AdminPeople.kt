package com.omwallet.feature.admin

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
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
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import com.omwallet.core.data.Fmt
import com.omwallet.core.data.Names
import com.omwallet.core.data.OmGraph
import com.omwallet.core.data.PayCatalog
import com.omwallet.core.data.Person
import com.omwallet.core.data.PersonOp
import com.omwallet.core.data.PersonPage
import com.omwallet.core.data.Place
import com.omwallet.core.data.Sentinel
import com.omwallet.core.design.ChipTone
import com.omwallet.core.design.EmptyState
import com.omwallet.core.design.ErrorState
import com.omwallet.core.design.FieldError
import com.omwallet.core.design.FitText
import com.omwallet.core.design.IconLabel
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmPrimaryButton
import com.omwallet.core.design.OmSecondaryButton
import com.omwallet.core.design.OmSpinner
import com.omwallet.core.design.SkeletonRows
import com.omwallet.core.design.StatusChip
import com.omwallet.core.design.pressable
import com.omwallet.core.network.ApiException
import com.omwallet.core.ui.CardRows
import com.omwallet.core.ui.FormCard
import com.omwallet.core.ui.LocalNotices
import com.omwallet.core.ui.OmPage
import com.omwallet.core.ui.OmTextField
import com.omwallet.core.ui.PersonLine
import com.omwallet.core.ui.R
import com.omwallet.core.ui.SoftAction
import com.omwallet.core.ui.dateTime
import com.omwallet.core.ui.errorRes
import com.omwallet.core.ui.loadError
import com.omwallet.core.ui.ltr
import com.omwallet.core.ui.omViewModel
import com.omwallet.core.ui.openUrl
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.math.BigDecimal

@Composable
private fun AccessChip(status: String) = StatusChip(stringResource(when (status) { "RESTRICTED" -> R.string.au_restricted; "SUSPENDED" -> R.string.au_blocked; else -> R.string.au_active }), when (status) { "RESTRICTED" -> ChipTone.Pending; "SUSPENDED" -> ChipTone.Failed; else -> ChipTone.Success })

/* ---------- the people: the last who joined, or those found by a name, a phone, an e-mail or a number ---------- */
data class PeopleState(val typed: String = "", val list: List<Person>? = null, val looking: Boolean = true, val error: String? = null)
class PeopleModel(private val g: OmGraph) : ViewModel() {
    private val _s = MutableStateFlow(PeopleState()); val state = _s.asStateFlow(); private var job: Job? = null
    init { look(0) }
    /* the question leaves when the writing has paused */
    fun type(v: String) { _s.update { it.copy(typed = v) }; look(300) }
    fun look(after: Long) {
        job?.cancel()
        job = viewModelScope.launch {
            if (after > 0) delay(after)
            _s.update { it.copy(looking = true, error = null) }
            try { val l = g.console.people(_s.value.typed); _s.update { it.copy(list = l, looking = false) } } catch (e: ApiException) { _s.update { it.copy(looking = false, error = e.code, list = null) } }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun PeoplePage(onBack: () -> Unit, onOpen: (String) -> Unit) {
    val vm = omViewModel("adm-people") { PeopleModel(it) }; val s by vm.state.collectAsStateWithLifecycle()
    OmPage(stringResource(R.string.ad_people), onBack, tag = "people") {
        item(key = "q") { OmTextField(s.typed, vm::type, stringResource(R.string.ad_find), "people_q", Modifier.padding(horizontal = 16.dp), trailing = { Box(Modifier.size(40.dp), contentAlignment = Alignment.Center) { if (s.looking && s.list != null) OmSpinner(20.dp) else OmIcon(OmIcons.Search, null, tint = OmColors.InkSecondary, size = 20.dp) } }) }
        val l = s.list
        when {
            s.error != null -> item { ErrorState(loadError(s.error), stringResource(R.string.retry), Modifier.padding(16.dp)) { vm.look(0) } }
            l == null -> item { SkeletonRows(6, Modifier.padding(horizontal = 20.dp)) }
            l.isEmpty() -> item { EmptyState(stringResource(R.string.ad_nobody), "", Modifier.padding(16.dp)) }
            else -> item(key = "list") { FormCard { CardRows(l, { it.yorId }, 54.dp) { p ->
                Column(Modifier.fillMaxWidth().testTag("who_${p.yorId}").pressable(role = Role.Button) { onOpen("user/${p.yorId}") }.padding(vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    PersonLine(p.name, Names.shownId(p.yorId), end = { AccessChip(p.status) })
                    Column(Modifier.padding(start = 54.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOfNotNull(p.phone?.let(::ltr), p.email).takeIf { it.isNotEmpty() }?.let { Text(it.joinToString(" · "), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary, maxLines = 2, overflow = TextOverflow.Ellipsis) }
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text(stringResource(R.string.au_joined) + " " + dateTime(p.joined), Modifier.align(Alignment.CenterVertically), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary)
                            if (p.admin) StatusChip("Admin", ChipTone.Success)
                            if (p.confirmed == false) StatusChip(stringResource(R.string.au_pending), ChipTone.Pending)
                        }
                    }
                }
            } } }
        }
    }
}

/* ---------- one person ---------- */
data class PersonState(val page: PersonPage? = null, val place: Place? = null, val error: String? = null, val pick: String = "", val reason: String = "", val busy: String? = null, val wrong: String? = null, val said: Int? = null)
class PersonModel(private val g: OmGraph, private val id: String) : ViewModel() {
    private val _s = MutableStateFlow(PersonState()); val state = _s.asStateFlow()
    init { load() }
    fun load() = viewModelScope.launch { _s.update { it.copy(error = null) }; read() }
    private suspend fun read() = try {
        coroutineScope {
            val where = async { try { g.console.place(id) } catch (_: ApiException) { null } }; val p = g.console.person(id)
            _s.update { it.copy(page = p, place = where.await(), pick = p.who.status, reason = "") }
        }
    } catch (e: ApiException) { _s.update { if (it.page == null) it.copy(error = e.code) else it } }
    fun pick(status: String) = _s.update { it.copy(pick = status, wrong = null) }
    fun why(v: String) = _s.update { it.copy(reason = v.take(300), wrong = null) }
    fun said() = _s.update { it.copy(said = null) }
    private fun act(what: String, done: Int, work: suspend () -> Unit) {
        if (_s.value.busy != null) return
        _s.update { it.copy(busy = what, wrong = null) }
        viewModelScope.launch {
            try { work(); read(); _s.update { it.copy(busy = null, said = done) } } catch (e: ApiException) { _s.update { it.copy(busy = null, wrong = e.code) } }
        }
    }
    fun confirm() = act("confirm", R.string.au_confirm_ok) { g.console.confirmPerson(id) }
    fun apply() {
        val s = _s.value
        if (s.pick != "ACTIVE" && s.reason.trim().length < 3) { _s.update { it.copy(wrong = "reason_required") }; return }
        act("access", R.string.au_done) { g.console.setAccess(id, s.pick, s.reason) }
    }
}
private fun personError(code: String): Int = when (code) { "reason_required" -> R.string.ad_reason_e; "cannot_change_admin" -> R.string.au_e_admin; else -> errorRes(code).let { if (it == R.string.e_unknown || it == R.string.e_uncertain) R.string.au_e_save else it } }
/* what an operation was, in the words of the site */
@Composable
private fun opName(k: String): String = when (k) {
    "FIAT_EXTERNAL", "ADMIN_DIRECT" -> stringResource(R.string.au_k_transfer); "ADMIN_BILL" -> stringResource(R.string.au_k_bill); "SERVICE" -> stringResource(R.string.au_k_service); "CRYPTO_TRANSFER" -> stringResource(R.string.au_k_send)
    "CRYPTO_SWAP" -> stringResource(R.string.au_k_swap); "CREDIT_TOPUP" -> stringResource(R.string.au_k_topup); "DEPOSIT" -> stringResource(R.string.au_k_deposit); "CRYPTO_DEPOSIT" -> stringResource(R.string.au_k_cdeposit)
    "CRYPTO_WITHDRAWAL" -> stringResource(R.string.au_k_cwd); "FIAT_INTERNAL" -> stringResource(R.string.au_k_internal); "REWARD" -> stringResource(R.string.au_k_reward)
    "USB_KEY" -> stringResource(R.string.uk_t); else -> k.replace('_', ' ').lowercase()
}

@Composable
fun PersonScreen(id: String, onBack: () -> Unit) {
    val vm = omViewModel("adm-person-$id") { PersonModel(it, id) }; val s by vm.state.collectAsStateWithLifecycle(); val ctx = LocalContext.current; val notices = LocalNotices.current; val lang = LocalConfiguration.current.locales[0].language
    val said = s.said?.let { stringResource(it) }; androidx.compose.runtime.LaunchedEffect(said) { if (said != null) { notices.say(said); vm.said() } }
    OmPage(stringResource(R.string.au_title), onBack, tag = "person") {
        val p = s.page
        if (p == null) { item { if (s.error != null) ErrorState(if (s.error == "user_not_found") stringResource(R.string.ad_nobody) else loadError(s.error), stringResource(R.string.retry), Modifier.padding(16.dp)) { vm.load() } else SkeletonRows(6, Modifier.padding(horizontal = 20.dp)) }; return@OmPage }
        val w = p.who
        item(key = "who") { FormCard {
            PersonLine(w.name, null, Modifier.testTag("person_id"), end = { AccessChip(w.status) })
            Details(Triple(R.string.acc_id, Names.shownId(w.yorId), true), Triple(R.string.au_email, w.email, true), Triple(R.string.au_phone, w.phone?.let(::ltr), true), Triple(R.string.au_country, w.country?.let { PayCatalog.country(it)?.name(lang) ?: java.util.Locale("", it).getDisplayCountry(java.util.Locale(lang)) }, false),
                Triple(R.string.au_joined, dateTime(w.joined), false), Triple(R.string.au_last, if (p.lastSignIn > 0) dateTime(p.lastSignIn) else stringResource(R.string.au_never), false), Triple(R.string.au_confirmed, stringResource(if (w.confirmed == true) R.string.au_yes else R.string.au_no), false),
                Triple(R.string.au_kyc, stringResource(when (p.identity) { "VERIFIED" -> R.string.id_verified; "PENDING" -> R.string.ad_f_wait; else -> R.string.id_not_verified }), false), Triple(R.string.au_devices, p.phones.toString(), false))
            if (w.confirmed == false) {
                if (s.busy == null) s.wrong?.takeIf { s.pick == w.status }?.let { FieldError(stringResource(personError(it))) }
                OmPrimaryButton(stringResource(R.string.au_confirm), Modifier.fillMaxWidth().testTag("person_confirm"), enabled = s.busy == null, loading = s.busy == "confirm") { vm.confirm() }
            }
        } }
        item(key = "place") { FormCard(stringResource(R.string.au_loc)) {
            val at = s.place
            if (at == null) Quiet(stringResource(R.string.au_noloc)) else {
                Text(ltr(at.text), style = MaterialTheme.typography.titleSmall, color = OmColors.Ink); Quiet(dateTime(at.at))
                OmSecondaryButton(stringResource(R.string.au_map), Modifier.fillMaxWidth().testTag("person_map"), icon = OmIcons.Globe) { openUrl(ctx, at.map) }
            }
        } }
        item(key = "access") { FormCard(stringResource(R.string.au_access)) {
            if (w.admin) Quiet(stringResource(R.string.au_lock)) else {
                Access("ACTIVE", R.string.au_active, R.string.au_d_active, s.pick, vm::pick); Access("RESTRICTED", R.string.au_restricted, R.string.au_d_restricted, s.pick, vm::pick); Access("SUSPENDED", R.string.au_blocked, R.string.au_d_blocked, s.pick, vm::pick)
                if (s.pick != w.status) {
                    if (s.pick != "ACTIVE") OmTextField(s.reason, vm::why, stringResource(R.string.au_reason), "access_reason", lines = 2)
                    s.wrong?.let { FieldError(stringResource(personError(it))) }
                }
                OmPrimaryButton(stringResource(R.string.au_apply), Modifier.fillMaxWidth().testTag("access_apply"), enabled = s.busy == null && s.pick != w.status, loading = s.busy == "access") { vm.apply() }
            }
        } }
        item(key = "money") { FormCard(stringResource(R.string.au_balances)) {
            if (p.balances.isEmpty()) Quiet(stringResource(R.string.au_nobal)) else Column { p.balances.forEachIndexed { i, a -> Detail(a.currency, Fmt.full(BigDecimal.valueOf(a.balance), a.currency) + " " + a.currency, first = i == 0, left = true, tag = "balance_${a.currency}") } }
        } }
        item(key = "ops") { FormCard(stringResource(R.string.nav_activity)) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) { Count(p.operations, R.string.ad_ops); Count(p.services, R.string.au_c_svc); Count(p.withdrawals, R.string.au_c_wd) }
            if (p.last.isEmpty()) Quiet(stringResource(R.string.au_notx), Modifier.testTag("no_op")) else CardRows(p.last, { it.id }, 54.dp) { OpRow(it) }
        } }
        if (p.log.isNotEmpty()) item(key = "log") { FormCard(stringResource(R.string.au_log)) { Column(verticalArrangement = Arrangement.spacedBy(12.dp)) { p.log.forEachIndexed { i, l ->
            Row(Modifier.fillMaxWidth().testTag("log_$i"), horizontalArrangement = Arrangement.spacedBy(12.dp)) { AccessChip(l.status); Column(Modifier.weight(1f)) { Quiet(dateTime(l.at)); l.reason?.let { Text(it, style = MaterialTheme.typography.bodyMedium, color = OmColors.Ink) } } }
        } } } }
    }
}
@Composable internal fun Quiet(text: String, modifier: Modifier = Modifier) = Text(text, modifier, style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary)

/* one of the three accesses: its name, what it means for the person */
@Composable
private fun Access(id: String, name: Int, means: Int, pick: String, onPick: (String) -> Unit) { val on = id == pick; val shape = RoundedCornerShape(18.dp)
    Row(Modifier.fillMaxWidth().clip(shape).background(if (on) OmColors.AccentSoft else OmColors.Track).border(if (on) 1.5.dp else 1.dp, if (on) OmColors.Blue600 else OmColors.Edge, shape).testTag("access_$id").semantics { selected = on }.pressable(role = Role.RadioButton) { onPick(id) }.padding(horizontal = 14.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Box(Modifier.size(22.dp).clip(CircleShape).border(if (on) 7.dp else 1.5.dp, if (on) OmColors.Blue600 else OmColors.InkTertiary, CircleShape))
        Column(Modifier.weight(1f)) { Text(stringResource(name), style = MaterialTheme.typography.titleSmall, color = OmColors.Ink); Text(stringResource(means), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary) }
    }
}
@Composable
private fun RowScope.Count(n: Int, label: Int) = Column(Modifier.weight(1f).heightIn(min = 72.dp).clip(RoundedCornerShape(16.dp)).background(OmColors.Track).padding(10.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
    Text(n.toString(), style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold), color = OmColors.Ink); Text(stringResource(label), style = MaterialTheme.typography.labelSmall, color = OmColors.InkSecondary, maxLines = 2, overflow = TextOverflow.Ellipsis)
}
@Composable
private fun OpRow(o: PersonOp) = Row(Modifier.fillMaxWidth().testTag("op_${o.id}").padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
    Box(Modifier.size(42.dp).clip(CircleShape).background(OmColors.AccentSoft2), contentAlignment = Alignment.Center) { OmIcon(if (o.out) OmIcons.Withdraw else OmIcons.Deposit, null, tint = OmColors.Blue600, size = 20.dp) }
    Column(Modifier.weight(1f)) {
        Text(opName(o.what), style = MaterialTheme.typography.titleSmall, color = OmColors.Ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
        Text(listOfNotNull(o.reference?.let { ltr(Names.shownId(it)) }, dateTime(o.at)).joinToString("\n"), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary, maxLines = 2, overflow = TextOverflow.Ellipsis)
    }
    Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text((if (o.out) "−" else "+") + (if (o.asset in setOf("OMR", "AED", "XOF", "USD")) Fmt.full(BigDecimal.valueOf(o.amount), o.asset) + " " + o.asset else Fmt.qty(o.amount, o.asset)), style = MaterialTheme.typography.titleSmall.copy(textDirection = TextDirection.Ltr), color = if (o.out) OmColors.Ink else OmColors.Success)
        StatusChip(stringResource(when (o.status) { "CONFIRMED", "COMPLETED", "PAID" -> R.string.st_confirmed; "REJECTED", "FAILED", "REFUSED" -> R.string.st_failed; "CANCELLED" -> R.string.st_cancelled; else -> R.string.ad_f_wait }), when (o.status) { "CONFIRMED", "COMPLETED", "PAID" -> ChipTone.Success; "REJECTED", "FAILED", "REFUSED" -> ChipTone.Failed; "CANCELLED" -> ChipTone.Neutral; else -> ChipTone.Pending })
    }
}

/* ---------- the sentinel: what the server refused by itself, and the addresses it holds ---------- */
data class SentinelState(val all: Sentinel? = null, val error: String? = null, val busy: String? = null, val wrong: String? = null)
class SentinelModel(private val g: OmGraph) : ViewModel() {
    private val _s = MutableStateFlow(SentinelState()); val state = _s.asStateFlow()
    init { load() }
    fun load() = viewModelScope.launch { _s.update { it.copy(error = null) }; try { val a = g.console.sentinel(); _s.update { it.copy(all = a) } } catch (e: ApiException) { _s.update { it.copy(error = e.code, all = null) } } }
    fun free(ip: String) {
        if (_s.value.busy != null) return
        _s.update { it.copy(busy = ip, wrong = null) }
        viewModelScope.launch { try { g.console.release(ip); val a = g.console.sentinel(); _s.update { it.copy(busy = null, all = a) } } catch (e: ApiException) { _s.update { it.copy(busy = null, wrong = e.code) } } }
    }
}
@Composable
fun SentinelPage(onBack: () -> Unit, onOpen: (String) -> Unit) {
    val vm = omViewModel("adm-sentinel") { SentinelModel(it) }; val s by vm.state.collectAsStateWithLifecycle()
    OmPage(stringResource(R.string.ad_sec), onBack, tag = "sentinel") {
        val a = s.all
        if (a == null) { item { if (s.error != null) ErrorState(loadError(s.error), stringResource(R.string.retry), Modifier.padding(16.dp)) { vm.load() } else SkeletonRows(6, Modifier.padding(horizontal = 20.dp)) }; return@OmPage }
        item(key = "state") { FormCard(stringResource(R.string.sn_state)) {
            IconLabel(OmIcons.Shield, stringResource(R.string.sn_on), MaterialTheme.typography.bodyMedium, OmColors.InkSecondary, iconTint = OmColors.Success)
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) { Number(a.refused24, R.string.sn_refused, "sn_refused"); Number(a.blocked, R.string.sn_blocked, "sn_blocked") }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) { Number(a.quarantine.size, R.string.sn_quar, "sn_quar"); Number(a.refused, R.string.sn_total, "sn_total") }
            Detail(stringResource(R.string.sn_sweep), if (a.lastSweep > 0) dateTime(a.lastSweep) else stringResource(R.string.sn_every), first = true)
        } }
        item(key = "held") { FormCard(stringResource(R.string.sn_quar_t)) {
            s.wrong?.let { FieldError(stringResource(deskError(it))) }
            if (a.quarantine.isEmpty()) Quiet(stringResource(R.string.sn_noquar)) else CardRows(a.quarantine, { it.ip }) { q ->
                Row(Modifier.fillMaxWidth().padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Column(Modifier.weight(1f)) {
                        Text(ltr(q.ip), style = MaterialTheme.typography.titleSmall, color = OmColors.Ink)
                        Text((when (q.why) { "domain_attempts" -> stringResource(R.string.sn_why_mail); "signup_burst" -> stringResource(R.string.sn_why_burst); else -> q.why }) + "\n" + stringResource(R.string.sn_until, dateTime(q.until)), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary)
                    }
                    if (s.busy == q.ip) OmSpinner(22.dp) else SoftAction(stringResource(R.string.sn_free), Modifier.testTag("free_${q.ip}"), onClick = { vm.free(q.ip) })
                }
            }
        } }
        item(key = "events") { FormCard(stringResource(R.string.sn_events)) {
            if (a.events.isEmpty()) Quiet(stringResource(R.string.sn_noevents)) else CardRows(a.events.withIndex().toList(), { it.index }) { (i, e) ->
                Row(Modifier.fillMaxWidth().testTag("event_$i").then(if (e.yorId != null) Modifier.pressable(role = Role.Button) { onOpen("user/${e.yorId}") } else Modifier).padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Column(Modifier.weight(1f)) {
                        Text(when (e.kind) { "SIGNUP_DOMAIN" -> stringResource(R.string.sn_k_mail); "SIGNUP_QUARANTINE" -> stringResource(R.string.sn_k_quar); "IP_QUARANTINED" -> stringResource(R.string.sn_k_ip); "SENTINEL_BLOCK" -> stringResource(R.string.sn_k_block); "IP_RELEASED" -> stringResource(R.string.sn_k_released); else -> e.kind }, style = MaterialTheme.typography.titleSmall, color = OmColors.Ink)
                        Text(listOfNotNull(listOfNotNull(e.email?.let(::ltr), e.ip?.let(::ltr)).joinToString(" · ").ifEmpty { null }, dateTime(e.at)).joinToString("\n"), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary)
                    }
                    if (e.yorId != null) OmIcon(OmIcons.Chevron, null, tint = OmColors.InkTertiary, size = 16.dp)
                }
            }
        } }
    }
}
@Composable
private fun RowScope.Number(n: Int, label: Int, tag: String) = Column(Modifier.weight(1f).heightIn(min = 76.dp).clip(RoundedCornerShape(16.dp)).background(OmColors.Track).padding(12.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
    FitText(n.toString(), Modifier.testTag(tag), MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold), OmColors.Ink, align = androidx.compose.ui.text.style.TextAlign.Start); Text(stringResource(label), style = MaterialTheme.typography.labelSmall, color = OmColors.InkSecondary, maxLines = 2, overflow = TextOverflow.Ellipsis)
}
