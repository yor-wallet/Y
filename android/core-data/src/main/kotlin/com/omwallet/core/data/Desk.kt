package com.omwallet.core.data

import com.omwallet.core.network.ApiException
import com.omwallet.core.network.SupabaseApi
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import java.math.BigDecimal
import java.math.RoundingMode
import java.security.SecureRandom

/* 16.0.0 — THE MONEY DESK OF THE ADMINISTRATOR, same rules as the site: a transfer goes to a saved beneficiary only, the amount of a bill comes from its operator, a request whose answer
   was lost keeps its key (the server never counts it twice). These functions write a confirmed operation; the money itself is moved by hand at the bank or the operator. */

/* ---------- numbers and accounts ---------- */
object PayTo {
    fun phone(iso: String, dial: String, raw: String): String? {
        var d = raw.filter { it.isDigit() }
        if (iso == "OM") { if (Regex("^00968[79]\\d{7}$").matches(d)) d = d.drop(2); if (Regex("^[79]\\d{7}$").matches(d)) d = "968$d"; return d.takeIf { Regex("^968[79]\\d{7}$").matches(it) } }
        if (d.startsWith("00")) d = d.drop(2)
        if (!(d.startsWith(dial) && d.length >= dial.length + 6)) d = dial + if (iso == "CI") d else d.trimStart('0')          /* in Ivory Coast the zero belongs to the number */
        return d.takeIf { it.length in 8..14 }
    }
    fun local(iso: String, dial: String, full: String): String = if (iso == "OM") full.drop(3) else full.removePrefix(dial)
    fun shown(iso: String, full: String): String = Names.phone("+$full")
    /* an IBAN, or an account number of 6 to 20 digits */
    fun account(raw: String): String? = raw.replace(Regex("[\\s+-]"), "").uppercase().takeIf { Regex("^[A-Z]{2}[0-9A-Z]{13,32}$").matches(it) || Regex("^\\d{6,20}$").matches(it) }
    /* the number an operator gave to an operation */
    fun tid(raw: String): String? = raw.trim().takeIf { Regex("^[0-9A-Za-z._-]{4,32}$").matches(it) }
    fun amount(raw: String): BigDecimal? = raw.trim().replace(',', '.').takeIf { Regex("^\\d+(\\.\\d{0,3})?$").matches(it) }?.toBigDecimalOrNull()?.takeIf { it.signum() > 0 }
}

/* ---------- the beneficiaries of the administrator: the only source of a name ---------- */
data class Beneficiary(val id: String, val name: String, val number: String, val digits: String, val country: String, val at: Long) {
    val shown: String get() = Names.mask(name)
    val initials: String get() {
        val w = name.replace(Regex("#+"), " ").replace(Regex("[^\\p{L}\\p{N} ]"), " ").split(' ').filter { it.isNotEmpty() }
        return ((w.firstOrNull()?.take(1) ?: "") + if (w.size > 1) w.last().take(1) else w.firstOrNull()?.drop(1)?.take(1).orEmpty()).uppercase()
    }
}
private fun omani(d: String) = if (d.length >= 11 && d.startsWith("968")) d.drop(3) else d
/* the whole number, never its last digits: another person's name must not show just before money leaves */
fun List<Beneficiary>.byNumber(iso: String, full: String): Beneficiary? = if (iso == "OM") omani(full).takeIf { it.length == 8 }?.let { n -> firstOrNull { omani(it.digits) == n } } else firstOrNull { it.digits == full }
fun List<Beneficiary>.byAccount(account: String): Beneficiary? = if (account.none { it.isLetter() } && account.length < 9) null else firstOrNull { PayTo.account(it.number) == account }
/* those of a country, the latest first */
fun List<Beneficiary>.of(iso: String, dial: String): List<Beneficiary> =
    filter { if (iso == "OM") Regex("^(968)?[79]\\d{7}$").matches(it.digits) else it.digits.startsWith(dial) && it.digits.length > dial.length + 5 }.sortedByDescending { it.at }.take(12)

class BeneficiariesRepository(private val api: SupabaseApi) {
    private fun me() = api.session?.userId ?: throw ApiException("unauthenticated", "no session", 401)
    suspend fun list(): List<Beneficiary> = api.select("user_items", "select=item_id,data&user_id=eq.${me()}&collection=eq.contacts&limit=500").mapNotNull { r ->
        val o = r.obj() ?: return@mapNotNull null; val d = o["data"].obj() ?: return@mapNotNull null; val number = d.str("number") ?: d.str("digits") ?: ""
        val name = (d.str("name")?.trim()?.ifEmpty { null } ?: d.str("fullName")?.trim()?.ifEmpty { null }) ?: return@mapNotNull null
        Beneficiary(o.str("item_id") ?: "", name, number, (d.str("digits") ?: number).filter { it.isDigit() }, d.str("country") ?: "OM", d.num("createdAt").toLong())
    }
    suspend fun add(number: String, name: String, country: String): Beneficiary {
        val r = SecureRandom(); val id = "CT-" + (1..8).map { "0123456789ABCDEFGHJKMNPQRSTVWXYZ"[r.nextInt(32)] }.joinToString(""); val clean = name.trim().replace(Regex("\\s+"), " ").uppercase()
        val b = Beneficiary(id, clean, number, number.filter { it.isDigit() }, country, System.currentTimeMillis())
        api.upsert("user_items", "user_id,collection,item_id", buildJsonObject {
            put("user_id", me()); put("collection", "contacts"); put("item_id", id)
            put("data", buildJsonObject { put("id", id); put("name", clean); put("fullName", clean); put("digits", b.digits); put("number", number); put("country", country); put("verified", true); put("createdAt", b.at) })
        })
        return b
    }
}

/* ---------- transfers ---------- */
data class PayOrder(val country: String, val bank: Boolean, val service: String?, val serviceName: String?, val to: String, val name: String, val amount: BigDecimal)
data class PaySent(val id: String?, val reference: String?, val at: Long)

/* ---------- credit on a mobile number of Oman ---------- */
data class CreditSent(val id: String?, val reference: String?, val tid: String?)
/* a number that really received credit, and at which operator the last time (its code: « OOREDOO ») */
data class Credited(val phone: String, val operator: String?) {
    companion object {
        fun recent(all: List<Tx>): List<Credited> = all.filter { it.kind == "CREDIT_TOPUP" }.mapNotNull { t -> t.extra.phone?.let { PayTo.phone("OM", "968", it) }?.let { Credited(it, t.extra.operator?.uppercase()) } }.distinctBy { it.phone }.take(8)
    }
}

/* ---------- bills ---------- */
sealed interface BillAnswer {
    /* the amount given by the operator, good until [until] on the phone's own clock */
    data class Due(val quote: String, val operator: String, val target: String, val phone: Boolean, val amount: BigDecimal, val customer: String?, val due: String?, val until: Long) : BillAnswer
    data object Nothing : BillAnswer
    data object Unknown : BillAnswer
    data object TooMany : BillAnswer
    data object Down : BillAnswer
    /* no operator is connected to the server: the amount is typed */
    data object ByHand : BillAnswer
    data class Wrong(val what: String) : BillAnswer
}
data class PaidBill(val id: String, val reference: String?, val operator: String, val target: String, val amount: BigDecimal, val status: String, val transaction: String?, val at: Long)

/* [mine]: the copy of the administrator; otherwise the holder of the line */
data class SmsLine(val mine: Boolean, val to: String, val status: String, val text: String?, val at: Long = 0) { val over get() = status == "delivered" || status == "failed" || status == "cancelled" }

/* ---------- crypto and rials ---------- */
data class RialLine(val network: String, val omr: BigDecimal, val usdt: BigDecimal)
data class Converted(val omr: BigDecimal, val usdt: BigDecimal, val reference: String?, val at: Long)
object Conversion {
    /* the official fixed rate of the Central Bank of Oman, the one of the server */
    val RATE = BigDecimal("2.6008")
    /* what the server will take: on each network, the rials rounded down to the baisa, then their exact cost in USDT */
    fun lines(all: List<Holding>): List<RialLine> = all.filter { it.asset.equals("USDT", true) }.sortedByDescending { it.available }.mapNotNull { h ->
        val omr = BigDecimal.valueOf(h.available).divide(RATE, 3, RoundingMode.DOWN); if (omr.signum() <= 0) null else RialLine(h.network.orEmpty(), omr, omr.multiply(RATE).setScale(8, RoundingMode.HALF_UP))
    }
    /* the other way: every free rial, down to the baisa, and exactly what it buys */
    fun rials(free: Double): BigDecimal? = BigDecimal.valueOf(free).setScale(3, RoundingMode.DOWN).takeIf { it.signum() > 0 }
    fun usdt(rials: BigDecimal): BigDecimal = rials.multiply(RATE).setScale(8, RoundingMode.HALF_UP)
    fun others(all: List<Holding>): List<String> = all.filter { !it.asset.equals("USDT", true) && it.available > 0 }.map { it.asset.uppercase() }.distinct()
}

class DeskRepository(private val api: SupabaseApi) {
    suspend fun transfer(o: PayOrder, key: String): PaySent = api.rpc("admin_transfer_send", buildJsonObject {
        put("p_channel", if (o.bank) "BANK" else "NUMBER"); put("p_bank", o.serviceName); put("p_account", o.to.takeIf { o.bank }); put("p_phone", o.to.takeIf { !o.bank })
        put("p_recipient", o.name); put("p_amount", o.amount.figure()); put("p_tid", JsonNull); put("p_idempotency_key", key); put("p_country", o.country); put("p_service", o.service)
    }).obj().accepted().let { PaySent(it.str("transaction_id"), it.str("reference"), it.time("confirmed_at")) }

    suspend fun credit(operator: String, phone: String, amount: BigDecimal, tid: String?, key: String): CreditSent = api.rpc("admin_topup_send", buildJsonObject {
        put("p_operator", operator); put("p_phone", phone); put("p_amount", amount.figure()); put("p_tid", tid); put("p_idempotency_key", key)
    }).obj().accepted().let { CreditSent(it.str("transaction_id"), it.str("reference"), it.str("tid")) }

    suspend fun bill(operator: String, target: String, phone: Boolean): BillAnswer = try {
        val o = api.function("bill-lookup", buildJsonObject { put("operator", operator); put("target", target); put("kind", if (phone) "PHONE" else "ACCOUNT") }).obj() ?: JsonObject(emptyMap())
        when {
            o.str("status") == "NO_DUE" -> BillAnswer.Nothing
            o.str("status") == "FOUND" && o.str("quote_id") != null && o.dec("amount").signum() > 0 ->
                BillAnswer.Due(o.str("quote_id")!!, o.str("operator") ?: operator, o.str("target") ?: target, o.str("target_kind") == "PHONE", o.dec("amount"), o.str("customer"), o.str("due_date"), o.time("expires_at") - api.ahead)
            else -> BillAnswer.Down
        }
    } catch (e: ApiException) {
        when (e.code) {
            "service_unavailable", "server_off" -> BillAnswer.ByHand; "account_not_found" -> BillAnswer.Unknown; "too_many_lookups" -> BillAnswer.TooMany
            "invalid_phone", "invalid_account", "invalid_operator" -> BillAnswer.Wrong(e.code); else -> BillAnswer.Down
        }
    }
    private fun paid(o: JsonObject) = PaidBill(o.str("id") ?: "", o.str("reference"), o.str("operator") ?: "", o.str("phone") ?: o.str("account_ref") ?: "", o.dec("amount"), o.str("status") ?: "", o.str("transaction_id"), o.time("created_at"))
    suspend fun payBill(quote: String, key: String): PaidBill = paid(api.rpc("admin_bill_pay_quote", buildJsonObject { put("p_quote", quote); put("p_idempotency_key", key) }).obj() ?: throw ApiException("unknown", "no answer", uncertain = true))
    suspend fun payBillByHand(operator: String, phone: String, amount: BigDecimal, key: String): PaidBill =
        paid(api.rpc("admin_bill_create", buildJsonObject { put("p_operator", operator); put("p_phone", phone); put("p_amount", amount.figure()); put("p_idempotency_key", key) }).obj() ?: throw ApiException("unknown", "no answer", uncertain = true))
    suspend fun bills(): List<PaidBill> = api.rpc("admin_bill_list", buildJsonObject { put("p_status", JsonNull); put("p_limit", 100) }).arr().mapNotNull { it.obj() }.map(::paid)

    /* the state each operator gave to the messages of an operation */
    suspend fun sms(transaction: String): List<SmsLine> = api.rpc("admin_sms_status", buildJsonObject { put("p_tx", transaction) }).arr().mapNotNull { it.obj() }.map { SmsLine(it.str("role") == "admin", it.str("to") ?: "", it.str("status") ?: "", it.str("text"), (if (it.str("status") == "delivered") it.time("done_at") else 0L).takeIf { t -> t > 0 } ?: it.time("at")) }

    private fun converted(o: JsonObject) = Converted(o.dec("omr"), o.dec("usdt"), o.str("reference"), o.time("confirmed_at"))
    suspend fun toRials(key: String, grant: String?): Converted = converted(api.rpc("admin_crypto_to_omr", buildJsonObject { put("p_idempotency_key", key); put("p_pin_grant", grant) }).obj().accepted())
    suspend fun toCrypto(key: String): Converted = converted(api.rpc("admin_omr_to_usdt", buildJsonObject { put("p_amount", JsonNull); put("p_idempotency_key", key) }).obj().accepted())
}
