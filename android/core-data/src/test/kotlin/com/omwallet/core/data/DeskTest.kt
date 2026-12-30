package com.omwallet.core.data

import com.omwallet.core.network.ApiException
import com.omwallet.core.network.Session
import com.omwallet.core.network.SupabaseApi
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonObject
import okhttp3.mockwebserver.Dispatcher
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import okhttp3.mockwebserver.RecordedRequest
import okhttp3.mockwebserver.SocketPolicy
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.util.Collections

/* 16.0.0 — the money desk of the administrator: beneficiaries, transfers, bills, conversions, the SMS that follow */
class DeskTest {
    private lateinit var server: MockWebServer
    private lateinit var desk: DeskRepository
    private lateinit var book: BeneficiariesRepository
    private val said = Collections.synchronizedMap(mutableMapOf<String, String>())
    private val refused = Collections.synchronizedMap(mutableMapOf<String, Pair<Int, String>>())
    private val asked = Collections.synchronizedList(mutableListOf<Triple<String, String, String>>())     /* what, body, « Prefer » */
    @Volatile private var cut = false
    @Volatile private var date: String? = null          /* the hour the server says it is */

    @Before fun setUp() {
        server = MockWebServer(); server.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest): MockResponse = answer(request).also { r -> date?.let { r.setHeader("Date", it) } }
            private fun answer(request: RecordedRequest): MockResponse {
                val path = request.path!!; val fn = path.substringAfter("/rpc/", path.substringAfter("/functions/v1/", path)); asked += Triple(request.method + " " + fn, request.body.readUtf8(), request.getHeader("Prefer").orEmpty())
                if (cut) return MockResponse().setSocketPolicy(SocketPolicy.DISCONNECT_AFTER_REQUEST)
                refused[fn]?.let { (code, body) -> return MockResponse().setResponseCode(code).setHeader("Content-Type", "application/json").setBody(if (body.startsWith("{")) body else """{"code":"P0001","message":"$body"}""") }
                if (path.startsWith("/rest/v1/user_items")) return if (request.method == "GET") MockResponse().setHeader("Content-Type", "application/json").setBody(said["user_items"] ?: "[]") else MockResponse().setResponseCode(201)
                return MockResponse().setHeader("Content-Type", "application/json").setBody(said[fn] ?: return MockResponse().setResponseCode(404).setBody("{}"))
            }
        }
        server.start()
        val api = SupabaseApi(server.url("/").toString().trimEnd('/'), "anon-test"); api.session = Session("t", "r", "user-1", "me@example.com", System.currentTimeMillis() / 1000 + 3600)
        desk = DeskRepository(api); book = BeneficiariesRepository(api)
    }
    @After fun tearDown() { server.shutdown() }

    private fun last(fn: String): JsonObject = Json.parseToJsonElement(asked.last { it.first == "POST $fn" }.second).jsonObject
    private fun JsonObject.text(k: String) = (this[k] as? JsonPrimitive)?.takeIf { it !is JsonNull }?.content
    private fun <T> run(block: suspend () -> T): T = runBlocking { block() }
    private fun refusal(block: suspend () -> Unit): ApiException? = try { run(block); null } catch (e: ApiException) { e }

    /* ---------- numbers and accounts, as the site reads them ---------- */
    @Test fun `a number is read whole, with the code of its country`() {
        listOf("9290 7955", "+968 9290 7955", "0096892907955", "96892907955").forEach { assertEquals(it, "96892907955", PayTo.phone("OM", "968", it)) }
        listOf("", "9290795", "82907955", "929079551").forEach { assertNull(it, PayTo.phone("OM", "968", it)) }
        assertEquals("971501234567", PayTo.phone("AE", "971", "050 123 4567")); assertEquals("971501234567", PayTo.phone("AE", "971", "00971501234567")); assertEquals("in Ivory Coast the zero belongs to the number", "2250707070707", PayTo.phone("CI", "225", "0707070707"))
        assertNull(PayTo.phone("AE", "971", "12")); assertNull(PayTo.phone("AE", "971", "123456789012345"))
        assertEquals("92907955", PayTo.local("OM", "968", "96892907955")); assertEquals("+968 9290 7955", PayTo.shown("OM", "96892907955")); assertEquals("+971501234567", PayTo.shown("AE", "971501234567"))
    }
    @Test fun `an account is an IBAN or a plain number`() {
        assertEquals("OM810180000001299123456", PayTo.account("om81 0180 0000 0129 9123 456")); assertEquals("123456", PayTo.account(" 123-456 ")); listOf("", "12345", "OM81", "12AB5678", "1".repeat(21)).forEach { assertNull(it, PayTo.account(it)) }
    }

    @Test fun `an amount goes down to the baisa`() {
        assertEquals("12.500", PayTo.amount(" 12,500 ")!!.toPlainString()); listOf("", "0", "0.000", "12.5005", "-3", "1e3", "abc").forEach { assertNull(it, PayTo.amount(it)) }
    }

    /* ---------- the beneficiaries: the only source of a name ---------- */
    private val saved = """[{"item_id":"CT-AAAAAAAA","data":{"id":"CT-AAAAAAAA","name":"SARA KHALFAN","fullName":"SARA KHALFAN","digits":"92907955","number":"92907955","country":"OM","verified":true,"createdAt":1767000000000}},
        {"item_id":"CT-BBBBBBBB","data":{"name":"MOHA#############EDRA","digits":"96898581978","number":"+968 9858 1978","country":"OM","createdAt":1767000005000}},
        {"item_id":"CT-CCCCCCCC","data":{"name":"","fullName":"Awa Koné","digits":"2250707070707","number":"2250707070707","country":"CI","createdAt":1766000000000}},
        {"item_id":"CT-DDDDDDDD","data":{"name":"ALI SAID","digits":"810180000001299123456","number":"OM810180000001299123456","country":"OM"}},
        {"item_id":"CT-EEEEEEEE","data":{"digits":"71111111","number":"71111111"}}]"""
    @Test fun `a saved beneficiary is found by the exact number, never by its last digits`() {
        said["user_items"] = saved; val l = run { book.list() }
        assertTrue(asked.last().first, asked.last().first.contains("collection=eq.contacts") && asked.last().first.contains("user_id=eq.user-1"))
        assertEquals("one without a name names nobody", 4, l.size)
        assertEquals("SARA KHALFAN", l.byNumber("OM", "96892907955")!!.name); assertEquals("SAR###LFAN", l.byNumber("OM", "96892907955")!!.shown); assertEquals("SK", l.byNumber("OM", "96892907955")!!.initials)
        assertEquals("MOHA#############EDRA", l.byNumber("OM", "96898581978")!!.shown); assertEquals("ME", l.byNumber("OM", "96898581978")!!.initials)
        assertEquals("Awa Koné", l.byNumber("CI", "2250707070707")!!.name); assertNull(l.byNumber("OM", "96872907955")); assertNull("not the number of another country", l.byNumber("CI", "22507070707"))
        assertEquals("ALI SAID", l.byAccount("OM810180000001299123456")!!.name); assertNull(l.byAccount("OM810180000001299123457")); assertNull("a short account could be a telephone number", l.byAccount("92907955"))
        assertEquals("the latest first", listOf("CT-BBBBBBBB", "CT-AAAAAAAA"), l.of("OM", "968").map { it.id }); assertEquals(listOf("CT-CCCCCCCC"), l.of("CI", "225").map { it.id })
    }
    @Test fun `a new beneficiary is written like the site writes it`() {
        val b = run { book.add("96892907955", "  sara   khalfan ", "OM") }
        assertTrue(b.id, Regex("^CT-[0-9A-Z]{8}$").matches(b.id)); assertEquals("SARA KHALFAN", b.name)
        val (what, body, prefer) = asked.last(); assertEquals("POST /rest/v1/user_items?on_conflict=user_id,collection,item_id", what); assertTrue(prefer, prefer.contains("resolution=merge-duplicates"))
        val o = Json.parseToJsonElement(body).jsonObject; assertEquals(listOf("user-1", "contacts", b.id), listOf(o.text("user_id"), o.text("collection"), o.text("item_id"))); val d = o["data"]!!.jsonObject
        assertEquals(listOf(b.id, "SARA KHALFAN", "SARA KHALFAN", "96892907955", "96892907955", "OM", "true"), listOf("id", "name", "fullName", "digits", "number", "country", "verified").map { d.text(it) }); assertTrue(d.text("createdAt")!!.toLong() > 1_700_000_000_000)
        assertNotEquals(b.id, run { book.add("OM810180000001299123456", "Ali Said", "OM") }.id); assertEquals("810180000001299123456", Json.parseToJsonElement(asked.last().second).jsonObject["data"]!!.jsonObject.text("digits"))
        refused["/rest/v1/user_items?on_conflict=user_id,collection,item_id"] = 403 to "forbidden"; assertEquals("forbidden", refusal { book.add("96892907955", "Sara", "OM") }?.code)
    }

    /* ---------- a transfer ---------- */
    private val toBank = PayOrder("OM", bank = true, service = "om-nbo", serviceName = "National Bank of Oman", to = "OM810180000001299123456", name = "ALI SAID", amount = "12.5".toBigDecimal())
    private val toPhone = PayOrder("OM", bank = false, service = null, serviceName = null, to = "96892907955", name = "SARA KHALFAN", amount = "5".toBigDecimal())
    @Test fun `a transfer to a bank, then to a number`() {
        said["admin_transfer_send"] = """{"ok":true,"transaction_id":"t-9","reference":"OMT77","status":"CONFIRMED","channel":"BANK","country":"OM","amount":12.5,"recipient":"ALI SAID","confirmed_at":"2026-12-28T10:42:07+00:00"}"""
        val s = run { desk.transfer(toBank, "key-12345678") }; assertEquals(listOf("t-9", "OMT77"), listOf(s.id, s.reference)); assertTrue(s.at > 0)
        last("admin_transfer_send").let { assertEquals(listOf("BANK", "National Bank of Oman", "OM810180000001299123456", null, "ALI SAID", "12.5", null, "key-12345678", "OM", "om-nbo"), listOf("p_channel", "p_bank", "p_account", "p_phone", "p_recipient", "p_amount", "p_tid", "p_idempotency_key", "p_country", "p_service").map { k -> it.text(k) }); assertEquals(10, it.size) }
        run { desk.transfer(toPhone, "key-12345679") }; last("admin_transfer_send").let { assertEquals(listOf("NUMBER", null, null, "96892907955", null), listOf("p_channel", "p_bank", "p_account", "p_phone", "p_service").map { k -> it.text(k) }) }
        refused["admin_transfer_send"] = 400 to "limit_per_transaction"; assertEquals("limit_per_transaction", refusal { desk.transfer(toPhone, "key-12345679") }?.code)
        cut = true; refusal { desk.transfer(toPhone, "key-12345679") }!!.let { assertTrue("nobody knows whether it left", it.uncertain) }
    }

    /* ---------- a bill ---------- */
    private val due = """{"ok":true,"status":"FOUND","quote_id":"q-1","operator":"OOREDOO","target":"96892907955","target_kind":"PHONE","amount":"12.500","currency":"OMR","customer":"SARA KHALFAN","due_date":"2027-01-05","expires_at":"2027-01-01T10:42:07+00:00"}"""
    @Test fun `the amount of a bill, read from the operator`() {
        said["bill-lookup"] = due; val d = run { desk.bill("OOREDOO", "96892907955", true) } as BillAnswer.Due
        assertEquals(listOf("q-1", "OOREDOO", "96892907955", "SARA KHALFAN", "2027-01-05"), listOf(d.quote, d.operator, d.target, d.customer, d.due)); assertEquals("12.500", d.amount.toPlainString()); assertTrue(d.phone); assertTrue(d.until > 0)
        last("bill-lookup").let { assertEquals(listOf("OOREDOO", "96892907955", "PHONE"), listOf("operator", "target", "kind").map { k -> it.text(k) }) }; run { desk.bill("AWASR", "400000030384", false) }; assertEquals("ACCOUNT", last("bill-lookup").text("kind"))
        said["bill-lookup"] = """{"ok":true,"status":"NO_DUE","amount":"0.000","currency":"OMR"}"""; assertEquals(BillAnswer.Nothing, run { desk.bill("OOREDOO", "96892907955", true) })
        said["bill-lookup"] = """{"ok":true,"status":"FOUND","quote_id":"q-1","amount":"0.000"}"""; assertEquals("a bill of nothing is not a bill", BillAnswer.Down, run { desk.bill("OOREDOO", "96892907955", true) })
    }
    @Test fun `the time left is the one of the server, whatever the hour of the phone`() {
        val at = java.time.Instant.parse("2031-05-01T10:00:00Z"); date = java.time.format.DateTimeFormatter.RFC_1123_DATE_TIME.format(at.atZone(java.time.ZoneOffset.UTC))
        said["bill-lookup"] = due.replace("2027-01-01T10:42:07+00:00", "2031-05-01T10:05:00+00:00"); val d = run { desk.bill("OOREDOO", "96892907955", true) } as BillAnswer.Due
        val left = d.until - System.currentTimeMillis(); assertTrue("five minutes, not years: $left", left in 290_000..301_500)
    }
    @Test fun `what the operator could not answer`() {
        fun on(code: Int, why: String): BillAnswer { refused["bill-lookup"] = code to """{"ok":false,"error":"$why"}"""; return run { desk.bill("OOREDOO", "96892907955", true) } }
        assertEquals("the amount is typed by hand", BillAnswer.ByHand, on(503, "service_unavailable")); assertEquals(BillAnswer.Unknown, on(404, "account_not_found")); assertEquals(BillAnswer.TooMany, on(429, "too_many_lookups"))
        assertEquals(BillAnswer.Wrong("invalid_phone"), on(400, "invalid_phone")); assertEquals(BillAnswer.Wrong("invalid_operator"), on(400, "invalid_operator")); assertEquals(BillAnswer.Down, on(502, "bill_unavailable")); assertEquals(BillAnswer.Down, on(500, "server_error"))
        refused["bill-lookup"] = 404 to """{"code":"NOT_FOUND"}"""; assertEquals("no such function on the server", BillAnswer.ByHand, run { desk.bill("OOREDOO", "96892907955", true) })
        refused.clear(); cut = true; assertEquals(BillAnswer.Down, run { desk.bill("OOREDOO", "96892907955", true) })
    }
    private val row = """{"id":"b-1","reference":"BL-9","operator":"OOREDOO","phone":"96892907955","account_ref":null,"amount":12.500,"status":"PAID","transaction_id":"t-3","created_at":"2026-12-28T10:42:07+00:00"}"""
    @Test fun `a bill is paid with its quote, or with the amount typed`() {
        said["admin_bill_pay_quote"] = row; val p = run { desk.payBill("q-1", "key-1") }; assertEquals(listOf("BL-9", "OOREDOO", "96892907955", "PAID", "t-3"), listOf(p.reference, p.operator, p.target, p.status, p.transaction)); last("admin_bill_pay_quote").let { assertEquals("q-1" to "key-1", it.text("p_quote") to it.text("p_idempotency_key")) }
        said["admin_bill_create"] = row; run { desk.payBillByHand("OOREDOO", "96892907955", "12.5".toBigDecimal(), "key-2") }; last("admin_bill_create").let { assertEquals(listOf("OOREDOO", "96892907955", "12.5", "key-2"), listOf("p_operator", "p_phone", "p_amount", "p_idempotency_key").map { k -> it.text(k) }) }
        said["admin_bill_list"] = "[$row,${row.replace("\"96892907955\"", "null").replace("\"account_ref\":null", "\"account_ref\":\"400000030384\"").replace("PAID", "CANCELLED")}]"
        assertEquals(listOf("96892907955" to "PAID", "400000030384" to "CANCELLED"), run { desk.bills() }.map { it.target to it.status })
        refused["admin_bill_pay_quote"] = 400 to "quote_expired"; assertEquals("quote_expired", refusal { desk.payBill("q-1", "key-1") }?.code)
    }

    /* ---------- credit on a mobile number ---------- */
    @Test fun `a credit leaves with the number of the operator, or gets one`() {
        said["admin_topup_send"] = """{"ok":true,"transaction_id":"tx-9","reference":"OMT0001","tid":"872607981207311333"}"""
        assertEquals(CreditSent("tx-9", "OMT0001", "872607981207311333"), run { desk.credit("OOREDOO", "96892907955", java.math.BigDecimal("5"), null, "key-1") })
        val b = last("admin_topup_send"); assertEquals(listOf("OOREDOO", "96892907955", "5", null, "key-1"), listOf("p_operator", "p_phone", "p_amount", "p_tid", "p_idempotency_key").map { b.text(it) }); assertTrue("said, not left out", b["p_tid"] is JsonNull)
        run { desk.credit("OMANTEL", "96892907955", java.math.BigDecimal("0.100"), "OM-22.7", "key-2") }; assertEquals("OM-22.7", last("admin_topup_send").text("p_tid"))
        refused["admin_topup_send"] = 400 to "tid_in_use"; assertEquals("tid_in_use", refusal { desk.credit("OMANTEL", "96892907955", java.math.BigDecimal.ONE, "OM-22.7", "key-3") }?.code)
        /* the key was taken and its answer is not there yet: nobody knows, so nobody says « sent » */
        refused.clear(); said["admin_topup_send"] = "null"; assertTrue(refusal { desk.credit("OMANTEL", "96892907955", java.math.BigDecimal.ONE, null, "key-3") }!!.uncertain)
    }
    @Test fun `the number of the operator is 4 to 32 plain characters, or nothing`() {
        assertEquals("AB12.cd_3-4", PayTo.tid(" AB12.cd_3-4 ")); listOf("abc", "with space", "x".repeat(33), "é1234").forEach { assertNull(it, PayTo.tid(it)) }
    }
    @Test fun `the recent numbers are the ones really credited, once each, the latest first`() {
        fun op(id: String, phone: String?, operator: String?, kind: String = "CREDIT_TOPUP") = Tx(id, null, kind, Direction.SELF, "OMR", null, 1.0, 0.0, 1.0, "CONFIRMED", null, null, null, 0L, false, null, null, TxExtra(phone = phone, operator = operator))
        val all = listOf(op("1", "96892907955", "Omantel"), op("2", "96891234567", "Ooredoo"), op("3", "+968 9290 7955", "Vodafone"), op("4", null, "Ooredoo"), op("5", "96899999999", "Ooredoo", "FIAT_EXTERNAL"), op("6", "2250707070707", "Orange"), op("7", "79123456", null))
        assertEquals(listOf(Credited("96892907955", "OMANTEL"), Credited("96891234567", "OOREDOO"), Credited("96879123456", null)), Credited.recent(all))
        assertEquals("eight at most", 8, Credited.recent((10..30).map { op("$it", "968912345$it", "Ooredoo") }).size)
    }

    /* ---------- the SMS of an operation ---------- */
    @Test fun `the messages that follow, as the operator reports them`() {
        said["admin_sms_status"] = """[{"role":"admin","template":"TOPUP","to":"+968••••6044","status":"delivered","text":"تم","at":"2026-12-28T10:42:07+00:00","done_at":null},{"role":"line","template":"TOPUP_TO","to":"+968••••7955","status":"processing","text":null}]"""
        val l = run { desk.sms("t-3") }; assertEquals("t-3", last("admin_sms_status").text("p_tx")); assertEquals(listOf(true, false), l.map { it.mine }); assertEquals(listOf(true, false), l.map { it.over }); assertEquals("تم", l[0].text)
        assertEquals("when it was sent, as long as the network does not say when it arrived", java.time.Instant.parse("2026-12-28T10:42:07Z").toEpochMilli(), l[0].at); assertEquals(0, l[1].at)
        said["admin_sms_status"] = """[{"role":"admin","to":"+968••••6044","status":"delivered","text":null,"at":"2026-12-28T10:42:07+00:00","done_at":"2026-12-28T10:42:14+00:00"}]"""
        assertEquals(java.time.Instant.parse("2026-12-28T10:42:14Z").toEpochMilli(), run { desk.sms("t-3") }.single().at)
        listOf("failed", "cancelled").forEach { assertTrue(it, SmsLine(true, "", it, null).over) }; listOf("requested", "accepted").forEach { assertFalse(it, SmsLine(true, "", it, null).over) }
    }

    /* ---------- crypto and rials ---------- */
    @Test fun `what becomes rials - USDT only, network by network, rounded down`() {
        fun h(a: String, n: String, v: Double) = Holding(a, n, v, v, 0.0)
        val all = listOf(h("USDT", "tron", 10.0), h("USDT", "bsc", 100.0), h("USDT", "polygon", 0.001), h("BTC", "bitcoin", 0.5), h("ETH", "ethereum", 0.0), h("BTC", "bsc", 1.0))
        val l = Conversion.lines(all); assertEquals(listOf("bsc", "tron"), l.map { it.network }); assertEquals(listOf("38.449", "3.844"), l.map { it.omr.toPlainString() }); assertEquals(listOf("99.9981592", "9.9974752"), l.map { it.usdt.stripTrailingZeros().toPlainString() })
        assertEquals(listOf("BTC"), Conversion.others(all)); assertTrue(Conversion.lines(emptyList()).isEmpty())
        assertEquals("every free rial, down to the baisa", listOf("20.500", "1284.567", null, null), listOf(20.5, 1284.5678, 0.0004, 0.0).map { Conversion.rials(it)?.toPlainString() }); assertEquals("53.31640000", Conversion.usdt(java.math.BigDecimal("20.500")).toPlainString())
    }
    @Test fun `crypto becomes rials, rials become USDT`() {
        said["admin_crypto_to_omr"] = """{"ok":true,"status":"CONFIRMED","omr":42.293,"usdt":109.9956344,"rate":2.6008,"lines":[],"confirmed_at":"2026-12-28T10:42:07+00:00"}"""
        val c = run { desk.toRials("key-1", null) }; assertEquals("42.293" to "109.9956344", c.omr.toPlainString() to c.usdt.toPlainString()); last("admin_crypto_to_omr").let { assertEquals("key-1" to null, it.text("p_idempotency_key") to it.text("p_pin_grant")); assertTrue(it.containsKey("p_pin_grant")) }
        run { desk.toRials("key-1", "g-1") }; assertEquals("g-1", last("admin_crypto_to_omr").text("p_pin_grant"))
        said["admin_omr_to_usdt"] = """{"ok":true,"transaction_id":"t-4","reference":"OMW-1","omr":10,"usdt":26.008,"rate":2.6008,"network":"tron","confirmed_at":"2026-12-28T10:42:07+00:00"}"""
        assertEquals("26.008", run { desk.toCrypto("key-2") }.usdt.toPlainString()); last("admin_omr_to_usdt").let { assertTrue("everything available", it.containsKey("p_amount") && it.text("p_amount") == null) }
        refused["admin_crypto_to_omr"] = 400 to "nothing_to_convert"; assertEquals("nothing_to_convert", refusal { desk.toRials("key-3", null) }?.code)
    }
}
