package com.omwallet.core.data

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import java.time.OffsetDateTime
import java.math.BigDecimal

/* ---------- small JSON helpers (the server answers with jsonb / PostgREST rows) ---------- */
internal fun JsonElement?.obj(): JsonObject? = this as? JsonObject
internal fun JsonElement?.arr(): List<JsonElement> = (this as? JsonArray)?.toList() ?: emptyList()
internal fun JsonObject.str(k: String): String? = (this[k] as? JsonPrimitive)?.takeIf { it !is JsonNull }?.content?.takeIf { it.isNotEmpty() }
internal fun JsonObject.num(k: String): Double = str(k)?.toDoubleOrNull() ?: 0.0
internal fun JsonObject.dec(k: String): java.math.BigDecimal = str(k)?.toBigDecimalOrNull() ?: java.math.BigDecimal.ZERO
internal fun JsonObject.bool(k: String): Boolean = (this[k] as? JsonPrimitive)?.booleanOrNull ?: false
/* a moment as the database writes it, in milliseconds; 0 when it is not one */
internal fun moment(it: String): Long = runCatching { OffsetDateTime.parse(it.replace(" ", "T").let { s -> if (Regex("[+-]\\d\\d$").containsMatchIn(s)) "$s:00" else s }).toInstant().toEpochMilli() }.getOrNull() ?: 0L
internal fun JsonObject.time(k: String): Long = str(k)?.let(::moment) ?: 0L

/* a figure sent as a figure, all its digits written */
@OptIn(kotlinx.serialization.ExperimentalSerializationApi::class)
internal fun java.math.BigDecimal.figure(): JsonPrimitive = kotlinx.serialization.json.JsonUnquotedLiteral(toPlainString())
/* an answer that does not say « ok » is not a yes */
/* « ok », or why not. No answer at all is not a refusal: the order may have gone through. */
internal fun JsonObject?.accepted(): JsonObject { if (this?.bool("ok") != true) throw com.omwallet.core.network.ApiException(this?.str("error") ?: "unknown", "refused", uncertain = this == null); return this }

/* ---------- domain ---------- */
data class Profile(val uid: String, val yorId: String?, val email: String?, val role: String?, val firstName: String, val lastName: String, val status: String?, val verified: Boolean = false) {
    val displayName get() = listOf(firstName, lastName).filter { it.isNotBlank() }.joinToString(" ").ifBlank { email ?: "Amvora" }
}

data class FiatAccount(val currency: String, val balance: Double, val available: Double, val reserved: Double)

data class Holding(val asset: String, val network: String?, val balance: Double, val available: Double, val locked: Double)

/* Totals per asset across networks (what the user owns; network detail stays available). */
data class AssetPosition(val asset: String, val balance: Double, val available: Double, val locked: Double, val networks: List<Holding>)

enum class Direction { IN, OUT, SELF }

data class Tx(
    val id: String, val reference: String?, val kind: String, val direction: Direction, val asset: String?, val network: String?,
    val amount: Double, val fee: Double, val total: Double, val status: String, val note: String?,
    val counterpartyName: String?, val counterpartyId: String?, val createdAt: Long,
    val adminConfirm: Boolean, val flow: String?, val address: String?, val extra: TxExtra = TxExtra(), val confirmedAt: Long = 0L,
) {
    val type get() = OpType.of(kind, direction, flow, extra.serviceKind, extra.billReference)
    /* CFA (XOF) history stays on the server and in the archive view: it is never converted, never shown as a crypto balance. */
    val isLegacyCfa get() = asset.equals("XOF", true)
}

/* 16.0.0 — what the server wrote about an operation beyond its figures, read for its page and its receipt */
data class TxExtra(val serviceKind: String? = null, val serviceName: String? = null, val billReference: String? = null, val operator: String? = null, val phone: String? = null, val account: String? = null,
                   val person: String? = null, val bank: String? = null, val detail: String? = null, val tid: String? = null, val usbLabel: String? = null, val swap: TxSwap? = null,
                   val hash: String? = null, val feeAsset: String? = null)
/* price = what one unit given brings (received / given); usd = its value in dollars, as the server wrote it (0 = not written) */
data class TxSwap(val fromAsset: String, val fromAmount: Double, val toAsset: String, val toAmount: Double, val price: Double, val usd: Double = 0.0)

/* what an operation is: the site's names (opLabel) */
enum class OpType {
    CryptoTransfer, CryptoSend, CryptoWithdrawal, BankWithdrawal, Deposit, Buy, Sell, Swap, CryptoToBank, Bonus, Bill, MobileMoney, GiftCard, Topup, WalletTransfer, MoneyTransfer, UsbLoad, UsbRestore, UsbSpend, Other;
    companion object {
        fun of(kind: String, direction: Direction?, flow: String?, serviceKind: String?, billReference: String?): OpType = when {
            flow == "USB_KEY" && kind == "VAULT_IN" -> UsbLoad
            flow == "USB_KEY" && kind == "VAULT_OUT" -> UsbRestore
            flow == "USB_KEY" && direction == Direction.OUT -> UsbSpend
            flow == "CRYPTO_WITHDRAWAL" -> CryptoWithdrawal
            flow == "SERVICE" && serviceKind != null -> when (serviceKind) { "MOBILE_MONEY" -> MobileMoney; "GIFT_CARD" -> GiftCard; else -> Bill }
            flow == "ADMIN_BILL" || billReference != null -> Bill
            else -> when (kind) {
                "CRYPTO_TRANSFER" -> CryptoTransfer; "CRYPTO_SEND" -> CryptoSend; "BANK_WITHDRAWAL" -> BankWithdrawal; "ADMIN_DEPOSIT", "ADMIN_DEPOSIT_CRYPTO", "CRYPTO_DEPOSIT", "DEPOSIT" -> Deposit
                "CRYPTO_BUY" -> Buy; "CRYPTO_SELL" -> Sell; "CRYPTO_SWAP" -> Swap; "CRYPTO_TO_BANK" -> CryptoToBank; "SIGNUP_BONUS" -> Bonus; "CREDIT_TOPUP" -> Topup; "FIAT_TRANSFER" -> WalletTransfer; "FIAT_EXTERNAL" -> MoneyTransfer
                else -> Other
            }
        }
    }
}

data class Recipient(val yorId: String, val displayName: String, val self: Boolean)

data class BankWithdrawal(val id: String, val reference: String?, val amount: Double, val holder: String?, val bankName: String?, val account: String?, val status: String,
                          val adminNote: String?, val paidRef: String?, val createdAt: Long, val decidedAt: Long, val paidAt: Long)
data class Bank(val code: String, val en: String, val fr: String, val ar: String)
data class BankOverview(val enabled: Boolean, val min: Double, val available: Double, val reserved: Double, val banks: List<Bank>, val items: List<BankWithdrawal>)

data class WithdrawNetwork(val asset: String, val network: String, val fee: Double)
data class CryptoWithdrawal(val id: String, val reference: String?, val asset: String, val network: String, val address: String, val memo: String?, val amount: Double, val fee: Double,
                            val status: String, val txHash: String?, val adminNote: String?, val createdAt: Long, val processingAt: Long, val completedAt: Long,
                            val userName: String? = null, val userYorId: String? = null, val userPhone: String? = null)
data class CryptoOverview(val enabled: Boolean, val kycRequired: Boolean, val networks: List<WithdrawNetwork>, val balances: Map<String, Double>, val items: List<CryptoWithdrawal>)

/* an exchange asked by a person: what they receive, at the price the server fixed */
data class AdminSwap(val amount: Double, val asset: String, val network: String?, val price: BigDecimal)
data class AdminTx(val id: String, val reference: String?, val kind: String, val asset: String?, val network: String?, val amount: Double, val status: String,
                   val createdAt: Long, val confirmedAt: Long, val note: String?, val senderName: String?, val senderId: String?,
                   val receiverName: String?, val receiverId: String?, val receiverHasEmail: Boolean, val emailStatus: String?, val paused: Boolean = false,
                   val swap: AdminSwap? = null, val emailAt: Long = 0)

/* ---------- parsing ---------- */
object Parse {
    fun profile(o: JsonObject) = Profile(o.str("id") ?: "", o.str("yor_id"), o.str("email"), o.str("role"), o.str("first_name") ?: "", o.str("last_name") ?: "", o.str("status"), o.str("kyc").equals("VERIFIED", true))
    fun account(o: JsonObject) = FiatAccount(o.str("currency") ?: "", o.num("balance"), o.num("available_balance"), o.num("reserved_balance"))
    fun holding(o: JsonObject) = Holding(o.str("asset") ?: "", o.str("network"), o.num("balance"), o.num("available_balance"), o.num("locked_balance"))
    fun tx(o: JsonObject): Tx {
        val meta = o["meta"].obj()
        return Tx(
            id = o.str("id") ?: "", reference = o.str("reference"), kind = o.str("kind") ?: "", asset = o.str("asset"), network = o.str("network"),
            direction = when (o.str("direction")?.uppercase()) { "IN" -> Direction.IN; "SELF" -> Direction.SELF; else -> Direction.OUT },
            amount = o.num("amount"), fee = o.num("fee"), total = o.num("total"), status = o.str("status")?.uppercase() ?: "PENDING", note = o.str("note"),
            counterpartyName = o.str("counterparty_name")?.let(Names::party), counterpartyId = o.str("counterparty_yor_id"), createdAt = o.time("created_at"), confirmedAt = o.time("confirmed_at"),
            /* confirmed by Amvora: by the administrator (ADMIN), or at once by the server for an internal crypto send (AUTO, 20.1.1.68) */
            adminConfirm = meta?.str("confirm") == "ADMIN" || (meta?.str("confirm") == "AUTO" && o.str("kind") == "CRYPTO_TRANSFER"),
            flow = meta?.str("flow"), address = meta?.str("address"), extra = meta?.let { extra(it, o) } ?: TxExtra(),
        )
    }
    private fun extra(m: JsonObject, o: JsonObject): TxExtra {
        val top = m["topup"].obj(); val to = m["beneficiary"].obj(); val flow = m.str("flow"); val bill = m.str("billReference") != null || flow == "ADMIN_BILL"
        return TxExtra(m.str("serviceKind"), m.str("serviceName") ?: m.str("provider"), m.str("billReference"), top?.str("operatorName") ?: m.str("operator"), top?.str("phone") ?: m.str("phone") ?: to?.str("phone"),
            m.str("accountRef") ?: m.str("accountMask") ?: m.str("account") ?: to?.str("account"), (m.str("recipientName") ?: to?.str("name"))?.let { if (bill) it else Names.mask(it) }, m.str("bankName"), m.str("detail"),
            top?.str("tid") ?: m.str("tid"), m.str("usbLabel"), swap(m, o), m.str("tx_hash"), m.str("feeCurrency"))
    }
    /* what was given and received. The first exchanges, purchases and sales kept their figures without a « swap » block. */
    private fun swap(m: JsonObject, o: JsonObject): TxSwap? {
        val kind = o.str("kind"); val sw = m["swap"].obj(); val asset = o.str("asset").orEmpty().uppercase(); val amount = o.num("amount"); val rate = m.num("rate"); val fiat = m.str("fiatCurrency")?.uppercase()
        return when {
            sw?.str("to_asset") != null -> TxSwap((sw.str("from_asset") ?: asset).uppercase(), sw.num("from_amount").takeIf { it > 0 } ?: amount, sw.str("to_asset")!!.uppercase(), sw.num("to_amount"), sw.num("price"), sw.num("usd_value"))
            kind == "CRYPTO_SWAP" && m.str("from") != null && m.str("to") != null && m.num("toAmount") > 0 -> TxSwap(m.str("from")!!.uppercase(), amount, m.str("to")!!.uppercase(), m.num("toAmount"), 0.0)
            kind == "CRYPTO_SWAP" && m.str("toAsset") != null && m.num("destinationAmount") > 0 -> TxSwap(asset, amount, m.str("toAsset")!!.uppercase(), m.num("destinationAmount"), rate)
            kind == "CRYPTO_BUY" && fiat != null && m.num("fiatAmount") > 0 -> TxSwap(fiat, m.num("fiatAmount"), asset, amount, if (rate > 0) 1 / rate else 0.0)
            kind == "CRYPTO_SELL" && fiat != null && m.num("fiatReceived") > 0 -> TxSwap(asset, amount, fiat, m.num("fiatReceived"), rate)
            else -> null
        }
    }
    fun bankOverview(o: JsonObject) = BankOverview(
        enabled = o.bool("enabled"), min = o.num("min"), available = o.num("available"), reserved = o.num("reserved"),
        banks = o["banks"].arr().mapNotNull { it.obj() }.map { Bank(it.str("code") ?: "", it.str("en") ?: "", it.str("fr") ?: it.str("en") ?: "", it.str("ar") ?: it.str("en") ?: "") },
        items = o["items"].arr().mapNotNull { it.obj() }.map {
            BankWithdrawal(it.str("id") ?: "", it.str("reference"), it.num("amount"), it.str("holder"), it.str("bank_name"), it.str("account_number"), it.str("status") ?: "PENDING",
                it.str("admin_note"), it.str("paid_ref"), it.time("created_at"), it.time("decided_at"), it.time("paid_at"))
        },
    )
    fun cryptoWithdrawal(o: JsonObject) = CryptoWithdrawal(
        o.str("id") ?: "", o.str("reference"), o.str("asset") ?: "", o.str("network") ?: "", o.str("address") ?: "", o.str("memo"), o.num("amount"), o.num("fee"),
        o.str("status") ?: "PENDING", o.str("tx_hash"), o.str("admin_note"), o.time("created_at"), o.time("processing_at"), o.time("completed_at"),
        o.str("full_name"), o.str("yor_id"), o.str("phone")?.let(Names::phone),
    )
    fun cryptoOverview(o: JsonObject) = CryptoOverview(
        enabled = o.bool("enabled"), kycRequired = o.bool("kyc_required"),
        networks = o["networks"].arr().mapNotNull { it.obj() }.map { WithdrawNetwork(it.str("asset") ?: "", it.str("network") ?: "", it.num("fee")) },
        balances = o["balances"].obj()?.mapValues { (_, v) -> (v as? JsonPrimitive)?.content?.toDoubleOrNull() ?: 0.0 } ?: emptyMap(),
        items = o["items"].arr().mapNotNull { it.obj() }.map(::cryptoWithdrawal),
    )
    fun adminTx(o: JsonObject): AdminTx {
        val s = o["sender"].obj(); val r = o["receiver"].obj(); val e = o["email"].obj()
        val swap = o["swap"].obj()?.let { w -> w.str("to_asset")?.let { AdminSwap(w.num("to_amount"), it, w.str("to_network"), w.dec("price")) } }
        return AdminTx(o.str("id") ?: "", o.str("reference"), o.str("kind") ?: "", o.str("asset"), o.str("network"), o.num("amount"), o.str("status") ?: "PENDING",
            o.time("created_at"), o.time("confirmed_at"), o.str("note"), s?.str("name"), s?.str("yor_id"), r?.str("name"), r?.str("yor_id"), r?.bool("has_email") ?: false, e?.str("status"), o.bool("paused"), swap, e?.time("sent_at") ?: 0)
    }
}
