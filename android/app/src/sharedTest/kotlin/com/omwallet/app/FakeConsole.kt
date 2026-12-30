package com.omwallet.app

import com.omwallet.core.network.OmJson
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import java.math.BigDecimal
import java.time.Instant
import java.time.temporal.ChronoUnit
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.CopyOnWriteArrayList

/* TEST FIXTURE ONLY: the administration, answering as the real functions do (their bodies read on the server on 29/12/2026: admin_*, owner_rules_*, the Edge function
   « bill-lookup », the contacts of user_items). It keeps what was decided: a page read again says what the server knows. */
class FakeConsole(private val purse: FakeVault) {
    /* one thing waiting for a decision: its state, and what was written with it */
    class Case(val id: String, @Volatile var status: String, val body: String) { @Volatile var note: String? = null; @Volatile var mark: String? = null; @Volatile var at: Instant? = null; @Volatile var paused = false }
    @Volatile var owner = false
    @Volatile var withdrawals = true
    @Volatile var held = false                                /* the decision of an identity waits for its hour */
    @Volatile var billsOff = false                            /* no operator connected to the server */
    @Volatile var dueSeconds = 300L                           /* how long the amount of a bill stays good */
    @Volatile var smsSteps = 2                                /* how many times the state of the messages is read before the network answers */
    @Volatile var smsRefused = false
    @Volatile var smsNone = false                             /* nothing was recorded for that payment */
    @Volatile var quoteGone = false                           /* the server no longer takes the amount it gave */
    @Volatile var creditNo: String? = null                    /* why the server refuses a credit */
    val lookups = CopyOnWriteArrayList<JsonObject>()
    @Volatile var recentStatus = "ACTIVE"
    @Volatile var recentConfirmed = false
    @Volatile var place: String? = """{"lat":23.588,"lng":58.3829,"accuracy":35.4,"updated_at":"2026-12-20T10:42:07+00:00"}"""
    val transactions = CopyOnWriteArrayList(listOf(
        Case("atx-1", "PENDING", """"reference":"OMW-24A1","kind":"CRYPTO_TRANSFER","asset":"USDT","network":"tron","amount":12.5,"note":"Loyer","swap":null,"sender":$AMINA,"receiver":${SARA.dropLast(1)},"has_email":true}"""),
        Case("atx-2", "PENDING", """"reference":"OMW-24A2","kind":"CRYPTO_SWAP","asset":"USDT","network":"tron","amount":50,"note":null,"swap":{"to_amount":0.00054803,"to_asset":"BTC","to_network":"bitcoin","price":0.0000109607},"sender":$AMINA,"receiver":${AMINA.dropLast(1)},"has_email":false}"""),
    ))
    val services = CopyOnWriteArrayList(listOf(
        Case("s-1", "PENDING", """"user_id":"u-9","yor_id":"YOR-ABC123","full_name":"Sara Khalfan","phone":"+96892907955","reference":"SVC-1","service":"OOREDOO","kind":"BILL","target":"96892907955","recipient":null,"country":null,"detail":null,"amount":12.500,"currency":"OMR""""),
        Case("s-2", "PENDING", """"user_id":"u-9","yor_id":"YOR-ABC124","full_name":"Awa Koné","phone":null,"reference":"SVC-2","service":"WAVE","kind":"MOBILE_MONEY","target":"2250707070707","recipient":"Moussa Koné","country":"CI","detail":null,"amount":5,"currency":"OMR""""),
        Case("s-3", "PENDING", """"user_id":"u-9","yor_id":"YOR-ABC123","full_name":"Sara Khalfan","phone":"+96892907955","reference":"SVC-3","service":"LIKECARD","kind":"GIFT_CARD","target":null,"recipient":null,"country":null,"detail":"iTunes 10 $","amount":4.100,"currency":"OMR""""),
    ))
    val identities = CopyOnWriteArrayList(listOf(
        Case("k-1", "PENDING", """"user_id":"u-9","yor_id":"YOR-ABC123","full_name":"Sara Khalfan","phone":"+96892907955","email":"sara@example.com","front_path":"u-9/front-1.jpg","back_path":"u-9/back-1.jpg","selfie_path":"u-9/selfie-1.mp4"""")))
    val bank = CopyOnWriteArrayList(listOf(
        Case("b-1", "PENDING", """"reference":"OMB-31A1","amount":120.5,"user_id":"u-9","yor_id":"YOR-ABC123","full_name":"Sara Khalfan","phone":"+96892907955","holder":"SARA KHALFAN","bank_name":"Bank Muscat","bank_code":"BMUS","account_number":"0315001234567","iban":"OM810270315001234567000""""),
        Case("b-2", "PAID", """"reference":"OMB-30F0","amount":40,"user_id":"u-9","yor_id":"YOR-ABC124","full_name":"Awa Koné","phone":null,"holder":"AWA KONE","bank_name":"Bank Dhofar","bank_code":"BDOF","account_number":"01040099887766","iban":null""").also { it.mark = "FT2636200011" },
    ))
    val crypto = CopyOnWriteArrayList(listOf(
        Case("cw-1", "PROCESSING", """"reference":"OMW-22C9","asset":"ETH","network":"ethereum","address":"0x52908400098527886E0F7030069857D2E4169EE7","memo":null,"amount":0.1,"fee":0.002,"user_id":"u-1","full_name":"Amina Al Balushi","yor_id":"YOR-ASFNLS","phone":"+96872639411""""),
        Case("cw-2", "PENDING", """"reference":"OMW-22D1","asset":"XRP","network":"xrp","address":"rEb8TK3gBgk5auZkwc6sHnwrGVJH8DuaLh","memo":"104587","amount":25,"fee":0.2,"user_id":"u-9","full_name":"Sara Khalfan","yor_id":"YOR-ABC123","phone":"+96892907955""""),
    ))
    /* the SMS of a payout: null, QUEUED, SENT, FAILED */
    val payouts = CopyOnWriteArrayList(listOf(
        Case("p-1", "PENDING", """"reference":"OMT2612290001","full_name":"Amina Al Balushi","phone":"+96872639411","amount":10,"dest_amount":15650,"dest_currency":"XOF","beneficiary_name":"Moussa Traoré","beneficiary_phone":"+22370123456""""),
        Case("p-2", "COMPLETED", """"reference":"OMT2612280007","full_name":"Amina Al Balushi","phone":"+96872639411","amount":4,"dest_amount":6260,"dest_currency":"XOF","beneficiary_name":"Fatou Diarra","beneficiary_phone":"+22376543210"""").also { it.mark = "PP261228.1540.A1"; it.note = "FAILED" },
    ))
    /* the contacts of the administrator, the only source of a name */
    val contacts = CopyOnWriteArrayList(listOf(contact("CT-1", "MOHAMED SAID", "92907955", "OM", 3), contact("CT-2", "AWA KONE", "2250707070707", "CI", 2), contact("CT-3", "SARA KHALFAN", "0315001234567", "OM", 1)))
    val transfers = CopyOnWriteArrayList<JsonObject>()
    val bills = CopyOnWriteArrayList<String>()
    val topups = CopyOnWriteArrayList<JsonObject>()
    val conversions = CopyOnWriteArrayList<JsonObject>()
    @Volatile var rials = BigDecimal("20.500")                /* what is free on the account in rials */
    @Volatile var usdtOn = listOf("tron")                     /* the networks where the administrator holds USDT */
    @Volatile var alwaysCode = false                          /* the server counts more than the application did, and asks for the code */
    val opened = CopyOnWriteArrayList<String>()               /* the private documents really read */
    val settings = CopyOnWriteArrayList<Pair<String, String>>()
    val quarantine = CopyOnWriteArrayList(listOf("203.0.113.7", "198.51.100.24"))
    private val seen = ConcurrentHashMap<String, String>()     /* idempotency key → the answer already given */
    private val smsReads = ConcurrentHashMap<String, Int>()
    @Volatile private var rules = """{"withdraw_enabled":true,"ext_wallet_required":true,"ext_wallet_wait_hours":24,"ext_max_open":3,"owner_free":true,"exits":[{"asset":"BTC","network":"bitcoin","fee":0.0002,"max":null},{"asset":"USDT","network":"tron","fee":1,"max":5000},{"asset":"USDT","network":"bsc","fee":0,"max":null}]}"""
    @Volatile var ruled = 0

    private fun ago(minutes: Long) = Instant.now().minus(minutes, ChronoUnit.MINUTES).toString()
    private fun q(s: String?) = s?.let { "\"$it\"" } ?: "null"
    private fun no(code: Int, why: String, state: String = "P0001") = code to """{"code":"$state","message":"$why"}"""
    private fun JsonObject.text(k: String): String? = (this[k] as? JsonPrimitive)?.contentOrNull
    /* p_status: null = all, as upper(p_status) does */
    private fun list(all: List<Case>, o: JsonObject, more: (Case) -> String) = 200 to all.filter { c -> o.text("p_status").let { it == null || it.uppercase() == c.status } }.joinToString(",", "[", "]") { """{"id":"${it.id}","status":"${it.status}",${it.body}${more(it)}}""" }
    private fun once(o: JsonObject, work: () -> String): Pair<Int, String> { val k = o.text("p_idempotency_key") ?: return no(400, "missing_key"); return 200 to seen.getOrPut(k, work) }

    fun answer(path: String, method: String?, fn: String, raw: String): Pair<Int, String>? {
        if (path.startsWith("/rest/v1/user_items")) return if (method == "POST") {
            val d = OmJson.parseToJsonElement(raw).jsonObject; contacts += d.text("item_id")!! to d["data"]!!.toString(); 201 to ""
        } else 200 to contacts.joinToString(",", "[", "]") { (id, d) -> """{"item_id":"$id","data":$d}""" }
        if (path.startsWith("/functions/v1/bill-lookup")) return bill(OmJson.parseToJsonElement(raw).jsonObject)
        if (!fn.startsWith("admin_") && !fn.startsWith("owner_rules")) return null
        val o = runCatching { OmJson.parseToJsonElement(raw).jsonObject }.getOrDefault(JsonObject(emptyMap()))
        fun case(all: List<Case>, key: String = "p_id") = all.firstOrNull { it.id == o.text(key) }
        fun reason(k: String) = (o.text(k)?.trim()?.length ?: 0) >= 3
        return when (fn) {
            "admin_console_stats" -> 200 to """{"users":128,"balance_omr":997612.4500,"transfers_total":451,"transactions_today":7}"""
            /* ---------- the transactions between members ---------- */
            "admin_tx_list" -> list(transactions, o) { ""","paused":${it.paused},"created_at":"${ago(12)}","confirmed_at":${q(it.at?.toString())},"email":${if (it.status == "CONFIRMED") """{"status":"SENT","sent_at":"${it.at}"}""" else "null"}""" }
            "admin_tx_pause" -> case(transactions, "p_tx")!!.let { it.paused = true; 200 to """{"ok":true,"status":"PENDING","paused":true}""" }
            "admin_tx_confirm" -> case(transactions, "p_tx")!!.let { val already = it.status == "CONFIRMED"; if (!already) { it.status = "CONFIRMED"; it.at = Instant.now() }; 200 to if (already) """{"ok":true,"already":true,"id":"${it.id}"}""" else """{"ok":true,"id":"${it.id}","status":"CONFIRMED","email":true}""" }
            "admin_tx_reject" -> case(transactions, "p_tx")!!.let { if (!reason("p_reason")) no(400, "reason_required", "22023") else { it.status = "REJECTED"; it.note = o.text("p_reason"); 200 to """{"ok":true}""" } }
            /* ---------- services ---------- */
            "admin_service_list" -> list(services, o) { ""","admin_note":${q(it.note)},"ext_ref":${q(it.mark)},"created_at":"${ago(30)}","decided_at":${q(it.at?.toString())}""" }
            "admin_service_decide" -> case(services).let { c -> when {
                c == null -> no(500, "not_found", "P0002"); c.status != "PENDING" -> no(400, "invalid_state", "22023"); o.text("p_confirm") != "true" && !reason("p_note") -> no(400, "reason_required", "22023")
                else -> { c.status = if (o.text("p_confirm") == "true") "CONFIRMED" else "REFUSED"; c.note = o.text("p_note"); c.mark = o.text("p_ext_ref"); c.at = Instant.now(); 200 to """{"ok":true}""" } } }
            /* ---------- identities ---------- */
            "admin_kyc_queue" -> list(identities, o) { ""","reason":${q(it.note)},"created_at":"${ago(300)}","decided_at":${q(it.at?.toString())},"decision":${q(it.mark)},"release_at":${if (it.mark != null) q(Instant.now().plus(20, ChronoUnit.HOURS).toString()) else "null"}""" }
            "admin_kyc_decide" -> case(identities).let { c -> when {
                c == null -> no(500, "not_found", "P0002"); c.status != "PENDING" || c.mark != null -> no(409, "already_decided", "23505"); o.text("p_approve") != "true" && !reason("p_reason") -> no(400, "reason_required", "22023")
                else -> { val yes = o.text("p_approve") == "true"; c.note = o.text("p_reason"); c.at = Instant.now(); if (held) c.mark = if (yes) "APPROVED" else "REJECTED" else c.status = if (yes) "APPROVED" else "REJECTED"
                    200 to if (held) """{"ok":true,"status":"PENDING","scheduled":true,"release_at":"${Instant.now().plus(20, ChronoUnit.HOURS)}"}""" else """{"ok":true,"status":"${if (yes) "VERIFIED" else "REJECTED"}","scheduled":false}""" } } }
            /* ---------- withdrawals ---------- */
            "admin_withdrawal_list" -> list(bank, o) { ""","admin_note":${q(it.note)},"paid_ref":${q(it.mark)},"created_at":"${ago(600)}","decided_at":null,"paid_at":${q(it.at?.toString())}""" }
            "admin_withdrawal_decide" -> case(bank)!!.let { if (it.status != "PENDING") no(400, "invalid_state") else { it.status = if (o.text("p_approve") == "true") "APPROVED" else "REJECTED"; it.note = o.text("p_note"); 200 to """{"ok":true,"status":"${it.status}"}""" } }
            "admin_withdrawal_mark_paid" -> case(bank)!!.let { if (it.status != "APPROVED") no(400, "invalid_state") else { it.status = "PAID"; it.mark = o.text("p_bank_ref"); it.at = Instant.now(); 200 to """{"ok":true,"status":"PAID"}""" } }
            "admin_crypto_withdrawal_list" -> list(crypto, o) { ""","tx_hash":${q(it.mark)},"admin_note":${q(it.note)},"created_at":"${ago(60 * 30)}","processing_at":null,"completed_at":${q(it.at?.toString())}""" }
            "admin_crypto_withdrawal_process" -> case(crypto)!!.let { it.status = "PROCESSING"; 200 to """{"ok":true,"status":"PROCESSING"}""" }
            "admin_crypto_withdrawal_complete" -> case(crypto)!!.let { c -> val h = o.text("p_tx_hash").orEmpty(); when {
                h == USED -> no(409, "tx_hash_already_used", "23505"); !Regex("^0x[0-9a-fA-F]{64}$").matches(h) -> no(400, "invalid_tx_hash", "22023")
                else -> { c.status = "COMPLETED"; c.mark = h; c.at = Instant.now(); 200 to """{"ok":true,"status":"COMPLETED"}""" } } }
            "admin_crypto_withdrawal_reject" -> case(crypto)!!.let { it.status = "REJECTED"; it.note = o.text("p_reason"); 200 to """{"ok":true,"status":"REJECTED"}""" }
            /* ---------- payouts made by hand ---------- */
            "admin_payout_list" -> { payouts.filter { it.note == "QUEUED" }.forEach { it.note = "SENT" }.let { list(payouts, o) { ""","paid_ref":${q(it.mark)},"notice_status":${q(it.note)},"notice_error":${if (it.note == "FAILED") q("no credit") else "null"},"created_at":"${ago(90)}"""" } } }
            "admin_payout_confirm" -> case(payouts, "p_tx")!!.let { if (it.status != "PENDING") no(400, "invalid_state") else { it.status = "COMPLETED"; it.mark = o.text("p_paid_ref"); it.note = "QUEUED"; 200 to """{"ok":true}""" } }
            "admin_payout_resend_notice" -> case(payouts, "p_tx")!!.let { it.note = "QUEUED"; 200 to """{"ok":true}""" }
            /* ---------- people ---------- */
            "admin_recent_users" -> 200 to "[${profile()}]"
            "admin_search_users" -> 200 to if ("mohamed".startsWith(o.text("p_query").orEmpty().lowercase())) """[{"yor_id":"YOR-V5XQAL","first_name":"Mohamed","last_name":"Said","email":"m@example.com","phone":null,"country":"OM","status":"ACTIVE","role":"admin","created_at":"2026-11-02T10:42:07+00:00"}]""" else "[]"
            "admin_user_activity" -> if (o.text("p_yor_id") == "YOR-V5XQAL") 200 to """{"profile":{"yor_id":"YOR-V5XQAL","first_name":"Mohamed","last_name":"Said","email":"m@example.com","phone":null,"country":"OM","status":"ACTIVE","role":"admin","created_at":"2026-11-02T10:42:07+00:00","kyc":"VERIFIED"},"auth":{"email_confirmed":true,"last_sign_in_at":"${ago(5)}"},"counts":{"tx":0,"services":0,"withdrawals":0,"devices":0},"accounts":[],"transactions":[],"log":[]}"""
                else 200 to """{"profile":${profile()},"auth":{"email_confirmed":$recentConfirmed,"last_sign_in_at":null},"counts":{"tx":2,"services":1,"withdrawals":3,"devices":1},"accounts":[{"currency":"OMR","balance":12.5,"available":10.5},{"currency":"USDT","balance":40,"available":40}],
                    "transactions":[{"id":"t-1","kind":"FIAT_EXTERNAL","flow":"ADMIN_BILL","amount":12.5,"asset":"OMR","status":"CONFIRMED","reference":"BMCT0021","created_at":"${ago(60)}","outgoing":true},{"id":"t-2","kind":"CRYPTO_TRANSFER","flow":null,"amount":0.00054803,"asset":"BTC","status":"CONFIRMED","reference":"OMW-23F0","created_at":"${ago(600)}","outgoing":false}],
                    "log":${if (recentStatus == "ACTIVE") "[]" else """[{"old_status":"ACTIVE","new_status":"$recentStatus","reason":"fraude signalée","created_at":"${ago(0)}"}]"""}}"""
            "admin_user_location" -> 200 to (place ?: "null")
            "admin_user_confirm" -> { recentConfirmed = true; 200 to """{"ok":true}""" }
            "admin_user_set_status" -> when { o.text("p_yor_id") == "YOR-V5XQAL" -> no(403, "cannot_change_admin", "42501"); o.text("p_status") != "ACTIVE" && !reason("p_reason") -> no(400, "reason_required", "22023"); else -> { recentStatus = o.text("p_status")!!; 200 to """{"ok":true,"status":"$recentStatus"}""" } }
            "admin_security_overview" -> 200 to """{"last24h":{"SIGNUP_DOMAIN":3,"SIGNUP_QUARANTINE":2,"IP_QUARANTINED":1},"total":{"SIGNUP_DOMAIN":30,"SIGNUP_QUARANTINE":12},"blockedAccounts":9,"lastSweep":"${ago(4)}",
                "quarantine":${quarantine.joinToString(",", "[", "]") { """{"ip":"$it","reason":"domain_attempts","until":"${Instant.now().plus(60, ChronoUnit.HOURS)}","hits":4}""" }},
                "events":[{"kind":"SIGNUP_DOMAIN","email":"faux@mailbox.example","ip":"203.0.113.7","at":"${ago(18)}"},{"kind":"SENTINEL_BLOCK","email":"sara@example.com","yorId":"YOR-ABC123","at":"${ago(80)}"}]}"""
            "admin_security_unblock_ip" -> 200 to quarantine.remove(o.text("p_ip")).toString()
            /* ---------- the rules of the owner ---------- */
            "owner_rules_get" -> if (!owner) no(403, "forbidden", "42501") else 200 to rules
            "owner_rules_set" -> when { !owner -> no(403, "forbidden", "42501"); o.text("p_pin_grant") == null -> no(403, "pin_required"); else -> { ruled++; merge(o["p_rules"]!!.jsonObject); 200 to rules } }
            "admin_set_setting" -> { settings += o.text("p_key")!! to o.text("p_value")!!; if (o.text("p_key") == "withdraw_enabled") withdrawals = o.text("p_value") == "true"; 200 to """{"withdraw_enabled":$withdrawals}""" }
            /* ---------- the money desk ---------- */
            "admin_transfer_send" -> if (o.text("p_amount")!!.toBigDecimal() > BigDecimal(3000)) no(400, "limit_per_transaction") else once(o) { transfers += o; """{"ok":true,"transaction_id":"tx-pay","reference":"OMT2612290042","status":"CONFIRMED","confirmed_at":"${Instant.now()}"}""" }
            "admin_topup_send" -> creditNo?.let { no(400, it, "22023") } ?: once(o) { topups += o; """{"ok":true,"transaction_id":"tx-top","reference":"OMT0001","tid":"${o.text("p_tid") ?: "TID778899"}"}""" }
            "admin_bill_list" -> 200 to bills.joinToString(",", "[", "]")
            "admin_bill_pay_quote" -> if (o.text("p_quote") == "q-old" || quoteGone) no(400, "quote_expired") else once(o) { val l = lookups.last(); paid("BMCT0031", l.text("operator")!!, l.text("target")!!, "14.350", l.text("kind") == "PHONE") }
            "admin_bill_create" -> once(o) { paid("BMCT0032", o.text("p_operator")!!, o.text("p_phone")!!, o.text("p_amount")!!) }
            "admin_sms_status" -> { val t = o.text("p_tx").orEmpty(); val n = smsReads.merge(t, 1, Int::plus)!!; val st = if (n < smsSteps) "requested" else if (smsRefused) "failed" else "delivered"; val done = if (st == "delivered") q("2026-12-28T10:42:14+00:00") else "null"
                200 to if (smsNone) "[]" else """[{"role":"admin","template":"TRANSFER_ADMIN","to":"+968****411","status":"$st","text":"تمت عملية تحويل مبلغ 14.350 ريال بنجاح إلى الرقم 96892907955.","at":"2026-12-28T10:42:07+00:00","done_at":$done},{"role":"line","template":"TRANSFER","to":"9689****955","status":"$st","text":null,"at":"2026-12-28T10:42:07+00:00","done_at":$done}]""" }
            /* as the function does (20261218): an answer already given is given again; each network rounded down to the baisa; the code above 500 dollars */
            "admin_crypto_to_omr" -> seen[o.text("p_idempotency_key")]?.let { 200 to it } ?: run {
                val lines = usdtOn.map { n -> Triple(n, BigDecimal(purse.left("USDT", n)).divide(PEG, 3, java.math.RoundingMode.DOWN), purse.left("USDT", n)) }.filter { it.second.signum() > 0 }
                val rial = lines.sumOf { it.second }; val usdt = lines.sumOf { it.second * PEG }
                when {
                    lines.isEmpty() -> no(400, "nothing_to_convert", "22023")
                    (alwaysCode || usdt > BigDecimal(500)) && o.text("p_pin_grant") == null -> no(403, "pin_required", "42501")
                    else -> once(o) { conversions += o; lines.forEach { purse.shift("USDT", it.first, -(it.second * PEG)) }; rials += rial; """{"ok":true,"status":"CONFIRMED","omr":$rial,"usdt":$usdt,"rate":2.6008,"lines":[],"confirmed_at":"${Instant.now()}"}""" }
                }
            }
            "admin_omr_to_usdt" -> seen[o.text("p_idempotency_key")]?.let { 200 to it } ?: if (rials.signum() <= 0) no(400, "invalid_amount", "22023") else once(o) {
                conversions += o; val all = rials; purse.shift("USDT", "tron", all * PEG); rials = BigDecimal.ZERO.setScale(3)
                """{"ok":true,"transaction_id":"tx-c2","reference":"OMX2612290004","status":"CONFIRMED","omr":$all,"usdt":${all * PEG},"rate":2.6008,"network":"tron","confirmed_at":"${Instant.now()}"}""" }
            else -> null
        }
    }
    private fun paid(ref: String, operator: String, target: String, amount: String, phone: Boolean = true) = """{"id":"bill-${bills.size + 1}","reference":"$ref","operator":"$operator","phone":${if (phone) q(target) else "null"},"account_ref":${if (phone) "null" else q(target)},"amount":$amount,"status":"PAID","transaction_id":"tx-bill-${bills.size + 1}","created_at":"${Instant.now()}"}""".also { bills.add(0, it) }
    private fun merge(changes: JsonObject) {
        val now = OmJson.parseToJsonElement(rules).jsonObject.toMutableMap()
        changes.forEach { (k, v) -> if (k != "exits") now[k] = v else now[k] = kotlinx.serialization.json.JsonArray(now["exits"]!!.jsonArray.map { old -> v.jsonArray.firstOrNull { it.jsonObject["asset"] == old.jsonObject["asset"] && it.jsonObject["network"] == old.jsonObject["network"] } ?: old }) }
        rules = JsonObject(now).toString()
    }
    private fun bill(o: JsonObject): Pair<Int, String> { val target = o.text("target").orEmpty(); lookups += o; return when {
        billsOff -> 503 to """{"ok":false,"error":"service_unavailable"}"""; target.endsWith("0000") -> 404 to """{"ok":false,"error":"account_not_found"}"""; target.endsWith("1111") -> 200 to """{"ok":true,"status":"NO_DUE"}"""
        target.endsWith("2222") -> 429 to """{"ok":false,"error":"too_many_lookups"}"""; target.endsWith("3333") -> 502 to """{"ok":false,"error":"bill_unavailable"}"""
        else -> 200 to """{"ok":true,"status":"FOUND","quote_id":"${if (dueSeconds <= 0) "q-old" else "q-1"}","operator":"${o.text("operator")}","target":"$target","target_kind":"${o.text("kind")}","amount":${BigDecimal("14.350")},"customer":"MOHAMED S.","due_date":"2027-01-05","expires_at":"${Instant.now().plusSeconds(dueSeconds)}"}""" } }
    private fun profile() = """{"yor_id":"YOR-ABC123","first_name":"Sara","last_name":"Khalfan","email":"sara@example.com","phone":"+96892907955","country":"OM","status":"$recentStatus","role":"user","email_confirmed":$recentConfirmed,"created_at":"2026-12-01T10:42:07+00:00","kyc":"UNVERIFIED"}"""

    /* the private photos and the film of an identity, as the storage gives them to the administrator's session */
    fun document(path: String): ByteArray? = documents[path]?.also { opened += path }
    val documents = ConcurrentHashMap<String, ByteArray>()

    companion object {
        private const val AMINA = """{"name":"Amina Al Balushi","yor_id":"YOR-ASFNLS","phone":"+96872639411"}"""
        private const val SARA = """{"name":"Sara Khalid","yor_id":"YOR-ABC123","phone":"+96892907955"}"""
        const val USED = "0xabababababababababababababababababababababababababababababababab"
        const val HASH = "0xcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcdcd"
        fun contact(id: String, name: String, digits: String, country: String, days: Long) = id to """{"id":"$id","name":"$name","fullName":"$name","digits":"$digits","number":"$digits","country":"$country","verified":true,"createdAt":${1_790_000_000_000 - days * 86_400_000}}"""
    }
}
private val PEG = BigDecimal("2.6008")
