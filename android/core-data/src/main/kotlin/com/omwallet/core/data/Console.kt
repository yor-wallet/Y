package com.omwallet.core.data

import com.omwallet.core.network.SupabaseApi
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import java.math.BigDecimal
import java.math.RoundingMode

/* 16.0.0 — THE ADMINISTRATOR'S TOOLS, the same functions of the server as the console of the site. The server checks who is asking at each call; nothing is decided here.
   A name is hidden like everywhere, except where it has to be compared with a document or an account: identities, services and withdrawals to decide. */
data class ConsoleFigures(val people: Int, val transfers: Int, val today: Int, val rials: Double)

/* a bill, a mobile money payment or a gift card asked by a member: paid by hand, then confirmed here */
data class ServiceAsk(val id: String, val name: String, val yorId: String, val phone: String?, val reference: String, val service: String, val kind: String, val number: String, val recipient: String?, val country: String?,
                      val detail: String?, val amount: Double, val status: String, val note: String?, val extRef: String?, val sentAt: Long, val decidedAt: Long) {
    val open get() = status == "PENDING"
}

/* [approved]: what was decided (null: nothing yet); a decision can wait for its hour ([releaseAt]) before the person is told */
data class IdentityCase(val id: String, val name: String, val yorId: String, val phone: String?, val email: String?, val status: String, val reason: String?, val files: List<String>, val sentAt: Long, val decidedAt: Long,
                        val approved: Boolean?, val releaseAt: Long) {
    val open get() = status == "PENDING" && approved == null
    fun isFilm(i: Int) = files[i].substringAfterLast('.').lowercase().let { it == "mp4" || it == "webm" }
}

/* [confirmed]: the e-mail address (null: the server did not say) */
data class Person(val yorId: String, val name: String, val initials: String, val email: String?, val phone: String?, val country: String?, val status: String, val admin: Boolean, val joined: Long, val confirmed: Boolean?)
data class PersonOp(val id: String, val what: String, val amount: Double, val asset: String, val status: String, val reference: String?, val at: Long, val out: Boolean)
data class AccessChange(val status: String, val reason: String?, val at: Long)
data class PersonPage(val who: Person, val identity: String?, val lastSignIn: Long, val operations: Int, val services: Int, val withdrawals: Int, val phones: Int, val balances: List<FiatAccount>, val last: List<PersonOp>, val log: List<AccessChange>)
/* shared by the person from their own phone, never read otherwise */
data class Place(val text: String, val map: String, val at: Long)

data class Quarantine(val ip: String, val why: String, val until: Long, val hits: Int)
data class SentinelEvent(val kind: String, val email: String?, val ip: String?, val yorId: String?, val at: Long)
data class Sentinel(val refused24: Int, val blocked: Int, val refused: Int, val quarantine: List<Quarantine>, val events: List<SentinelEvent>, val lastSweep: Long)

/* the fee and the most that can leave at once, for one cryptocurrency on one network; no [max]: no limit */
data class ExitRule(val asset: String, val network: String, val fee: BigDecimal, val max: BigDecimal?) {
    companion object {
        private fun typed(raw: String): BigDecimal? = raw.trim().replace(',', '.').takeIf { Regex("^\\d+(\\.\\d{0,8})?$").matches(it) }?.toBigDecimalOrNull()?.stripTrailingZeros()?.takeIf { it < BigDecimal(1_000_000) }
        fun fee(raw: String): BigDecimal? = if (raw.isBlank()) BigDecimal.ZERO else typed(raw)
        fun max(raw: String): BigDecimal? = typed(raw)?.takeIf { it.signum() > 0 }
    }
}
data class OwnerRules(val open: Boolean, val membersOnly: Boolean, val waitHours: Int, val maxOpen: Int, val free: Boolean, val exits: List<ExitRule>) {
    /* only what the owner changed leaves the phone */
    fun changesSince(before: OwnerRules): JsonObject = buildJsonObject {
        if (open != before.open) put("withdraw_enabled", open)
        if (membersOnly != before.membersOnly) put("ext_wallet_required", membersOnly)
        if (waitHours != before.waitHours) put("ext_wallet_wait_hours", waitHours)
        if (maxOpen != before.maxOpen) put("ext_max_open", maxOpen)
        if (free != before.free) put("owner_free", free)
        val moved = exits.filter { it !in before.exits }
        if (moved.isNotEmpty()) put("exits", buildJsonArray { moved.forEach { x -> add(buildJsonObject { put("asset", x.asset); put("network", x.network); put("fee", x.fee.figure()); put("max", x.max?.figure() ?: JsonNull) }) } })
    }
}

enum class PayoutState { ToPay, Paid, Refunded, Other }
/* Orange Money Mali, paid by hand from the administrator's own phone: marked as paid here, which sends the SMS */
data class Payout(val id: String, val reference: String, val state: PayoutState, val at: Long, val fromName: String?, val fromPhone: String?, val amount: Double, val destAmount: Double?, val destCurrency: String,
                  val toName: String?, val toPhone: String?, val paidRef: String?, val sms: String?, val smsError: String?) {
    val smsLeaving get() = sms == "QUEUED" || sms == "SENDING"
    companion object {
        /* « length »: not 4 to 60 characters; « own »: one of our own references, never the provider's; null: it can be sent */
        fun reference(raw: String): String? = raw.trim().let { if (it.length !in 4..60) "length" else if (Regex("^(OMT\\d|BMCT\\d|OMW\\d|FRD-|YOR-)", RegexOption.IGNORE_CASE).containsMatchIn(it)) "own" else null }
    }
}

class ConsoleRepository(private val api: SupabaseApi) {
    private suspend fun rows(fn: String, status: String?, limit: Int = 200) = api.rpc(fn, buildJsonObject { put("p_status", status); put("p_limit", limit) }).arr().mapNotNull { it.obj() }
    private fun full(o: JsonObject) = o.str("full_name")?.trim()?.ifEmpty { null } ?: Names.shownId(o.str("yor_id"))

    suspend fun figures(): ConsoleFigures = (api.rpc("admin_console_stats").obj() ?: JsonObject(emptyMap())).let { ConsoleFigures(it.num("users").toInt(), it.num("transfers_total").toInt(), it.num("transactions_today").toInt(), it.num("balance_omr")) }

    /* ---------- services ---------- */
    suspend fun services(status: String?): List<ServiceAsk> = rows("admin_service_list", status).map {
        val kind = it.str("kind") ?: ""; val to = it.str("target") ?: ""
        val number = when { kind == "GIFT_CARD" -> ""; kind == "MOBILE_MONEY" -> Names.phone("+" + to.removePrefix("+")); Regex("^968[79]\\d{7}$").matches(to) -> Names.phone(to); else -> to }
        ServiceAsk(it.str("id") ?: "", full(it), it.str("yor_id") ?: "", it.str("phone")?.let(Names::phone), it.str("reference") ?: "", it.str("service") ?: "", kind, number, it.str("recipient"), it.str("country"), it.str("detail"),
            it.num("amount"), it.str("status") ?: "PENDING", it.str("admin_note"), it.str("ext_ref"), it.time("created_at"), it.time("decided_at"))
    }
    suspend fun decideService(id: String, yes: Boolean, note: String? = null, extRef: String? = null) {
        api.rpc("admin_service_decide", buildJsonObject { put("p_id", id); put("p_confirm", yes); put("p_note", note.clean()); put("p_ext_ref", extRef.clean()) }).obj().accepted()
    }

    /* ---------- identities ---------- */
    suspend fun identities(status: String?): List<IdentityCase> = rows("admin_kyc_queue", status).map {
        IdentityCase(it.str("id") ?: "", full(it), it.str("yor_id") ?: "", it.str("phone")?.let(Names::phone), it.str("email"), it.str("status") ?: "PENDING", it.str("reason"), listOfNotNull(it.str("front_path"), it.str("back_path"), it.str("selfie_path")),
            it.time("created_at"), it.time("decided_at"), when (it.str("decision")) { "APPROVED" -> true; "REJECTED" -> false; else -> null }, it.time("release_at"))
    }
    /* read when it is looked at, kept in memory only */
    suspend fun document(path: String): ByteArray = api.download("kyc-docs", path)
    /* the hour the person will be told, 0 when they already are */
    suspend fun decideIdentity(id: String, yes: Boolean, reason: String? = null): Long =
        api.rpc("admin_kyc_decide", buildJsonObject { put("p_id", id); put("p_approve", yes); put("p_reason", reason.clean()) }).obj().accepted().time("release_at")

    /* ---------- people ---------- */
    private fun person(o: JsonObject, confirmed: Boolean?): Person {
        val first = o.str("first_name")?.trim().orEmpty(); val last = o.str("last_name")?.trim().orEmpty(); val id = o.str("yor_id") ?: ""; val name = "$first $last".trim()
        val letters = (listOf(first, last).filter { it.isNotEmpty() }.ifEmpty { listOf(o.str("email").orEmpty()) }).joinToString("") { it.take(1) }.uppercase()
        return Person(id, if (name.isEmpty()) Names.shownId(id) else Names.mask(name), letters, o.str("email"), o.str("phone")?.let(Names::phone), o.str("country"), o.str("status")?.uppercase() ?: "ACTIVE", o.str("role").equals("admin", true), o.time("created_at"), confirmed)
    }
    /* the last who joined, or those the server finds from two characters on */
    suspend fun people(typed: String): List<Person> {
        val q = typed.trim()
        val l = if (q.length < 2) api.rpc("admin_recent_users", buildJsonObject { put("p_limit", 50) }) else api.rpc("admin_search_users", buildJsonObject { put("p_query", q) })
        return l.arr().mapNotNull { it.obj() }.map { person(it, if (it.str("email_confirmed") == null) null else it.bool("email_confirmed")) }
    }
    suspend fun person(yorId: String): PersonPage {
        val o = api.rpc("admin_user_activity", buildJsonObject { put("p_yor_id", yorId) }).obj() ?: throw com.omwallet.core.network.ApiException("user_not_found", "no answer")
        val p = o["profile"].obj() ?: JsonObject(emptyMap()); val auth = o["auth"].obj(); val n = o["counts"].obj() ?: JsonObject(emptyMap())
        return PersonPage(person(p, auth?.bool("email_confirmed")), p.str("kyc"), auth?.time("last_sign_in_at") ?: 0, n.num("tx").toInt(), n.num("services").toInt(), n.num("withdrawals").toInt(), n.num("devices").toInt(),
            o["accounts"].arr().mapNotNull { it.obj() }.map { FiatAccount(it.str("currency") ?: "", it.num("balance"), it.num("available"), it.num("balance") - it.num("available")) },
            o["transactions"].arr().mapNotNull { it.obj() }.map { PersonOp(it.str("id") ?: "", it.str("flow") ?: it.str("kind") ?: "", it.num("amount"), it.str("asset") ?: "", it.str("status") ?: "", it.str("reference"), it.time("created_at"), it.bool("outgoing")) },
            o["log"].arr().mapNotNull { it.obj() }.map { AccessChange(it.str("new_status") ?: "", it.str("reason"), it.time("created_at")) })
    }
    suspend fun place(yorId: String): Place? {
        val o = api.rpc("admin_user_location", buildJsonObject { put("p_yor_id", yorId) }).obj() ?: return null
        fun at(k: String) = o.dec(k).setScale(5, RoundingMode.HALF_UP).stripTrailingZeros().toPlainString()
        val near = o.num("accuracy").takeIf { it > 0 }?.let { " · ± ${Math.round(it)} m" }.orEmpty()
        return if (o.str("lat") == null || o.str("lng") == null) null else Place("${at("lat")}, ${at("lng")}$near", "https://www.google.com/maps?q=${at("lat")},${at("lng")}", o.time("updated_at"))
    }
    suspend fun confirmPerson(yorId: String) { api.rpc("admin_user_confirm", buildJsonObject { put("p_yor_id", yorId) }).obj().accepted() }
    suspend fun setAccess(yorId: String, status: String, reason: String? = null) { api.rpc("admin_user_set_status", buildJsonObject { put("p_yor_id", yorId); put("p_status", status); put("p_reason", reason.clean()) }).obj().accepted() }

    /* ---------- the sentinel ---------- */
    suspend fun sentinel(): Sentinel {
        val o = api.rpc("admin_security_overview").obj() ?: JsonObject(emptyMap())
        fun count(block: String, vararg kinds: String) = o[block].obj()?.let { b -> kinds.sumOf { b.num(it).toInt() } } ?: 0
        return Sentinel(count("last24h", "SIGNUP_DOMAIN", "SIGNUP_QUARANTINE", "IP_QUARANTINED"), o.num("blockedAccounts").toInt(), count("total", "SIGNUP_DOMAIN", "SIGNUP_QUARANTINE"),
            o["quarantine"].arr().mapNotNull { it.obj() }.map { Quarantine(it.str("ip") ?: "", it.str("reason") ?: "", it.time("until"), it.num("hits").toInt()) },
            o["events"].arr().mapNotNull { it.obj() }.map { SentinelEvent(it.str("kind") ?: "", it.str("email"), it.str("ip"), it.str("yorId"), it.time("at")) }, o.time("lastSweep"))
    }
    suspend fun release(ip: String) { api.rpc("admin_security_unblock_ip", buildJsonObject { put("p_ip", ip) }) }

    /* ---------- the owner's rules ---------- */
    suspend fun isOwner(): Boolean = api.rpc("vault_rules").obj()?.bool("owner") == true
    suspend fun rules(): OwnerRules = ruled(api.rpc("owner_rules_get").obj())
    /* what the server answers are the rules in force from now on */
    suspend fun setRules(changes: JsonObject, grant: String): OwnerRules = ruled(api.rpc("owner_rules_set", buildJsonObject { put("p_rules", changes); put("p_pin_grant", grant) }).obj())
    private fun ruled(o: JsonObject?): OwnerRules {
        if (o == null) throw com.omwallet.core.network.ApiException("unknown", "no rules")
        return OwnerRules(o.bool("withdraw_enabled"), o.bool("ext_wallet_required"), o.num("ext_wallet_wait_hours").toInt(), o.num("ext_max_open").toInt(), o.bool("owner_free"),
            o["exits"].arr().mapNotNull { it.obj() }.map { ExitRule(it.str("asset") ?: "", it.str("network") ?: "", it.dec("fee").stripTrailingZeros(), it.str("max")?.toBigDecimalOrNull()?.stripTrailingZeros()) })
    }
    suspend fun withdrawalsOpen(): Boolean = api.rpc("crypto_withdraw_overview").obj()?.bool("enabled") == true
    suspend fun setWithdrawals(on: Boolean) { api.rpc("admin_set_setting", buildJsonObject { put("p_key", "withdraw_enabled"); put("p_value", on) }) }

    /* ---------- payouts made by hand ---------- */
    suspend fun payouts(): List<Payout> = rows("admin_payout_list", null).map {
        val state = when (it.str("status")) { "PENDING", "PROCESSING" -> PayoutState.ToPay; "COMPLETED" -> PayoutState.Paid; "REFUNDED" -> PayoutState.Refunded; else -> PayoutState.Other }
        Payout(it.str("id") ?: "", it.str("reference") ?: "", state, it.time("created_at"), it.str("full_name"), it.str("phone")?.let(Names::phone), it.num("amount"), it.str("dest_amount")?.toDoubleOrNull(), it.str("dest_currency") ?: "XOF",
            it.str("beneficiary_name"), it.str("beneficiary_phone")?.let(Names::phone), it.str("paid_ref"), it.str("notice_status")?.uppercase(), it.str("notice_error"))
    }
    suspend fun payoutPaid(id: String, reference: String) { api.rpc("admin_payout_confirm", buildJsonObject { put("p_tx", id); put("p_paid_ref", reference.trim()) }).obj().accepted() }
    suspend fun payoutSms(id: String) { api.rpc("admin_payout_resend_notice", buildJsonObject { put("p_tx", id) }).obj().accepted() }
}

private fun String?.clean(): String? = this?.trim()?.ifEmpty { null }
