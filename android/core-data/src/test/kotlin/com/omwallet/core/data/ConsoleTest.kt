package com.omwallet.core.data

import com.omwallet.core.network.ApiException
import com.omwallet.core.network.Session
import com.omwallet.core.network.SupabaseApi
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import okhttp3.mockwebserver.Dispatcher
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import okhttp3.mockwebserver.RecordedRequest
import okio.Buffer
import org.junit.After
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.util.Collections

/* 16.0.0 — the administrator's tools: what is asked of the server, and what is understood of its answers (the shapes are those of the real functions, read on 29/12/2026). */
class ConsoleTest {
    private lateinit var server: MockWebServer
    private lateinit var desk: ConsoleRepository
    private val said = Collections.synchronizedMap(mutableMapOf<String, String>())
    private val refused = Collections.synchronizedMap(mutableMapOf<String, Pair<Int, String>>())
    private val asked = Collections.synchronizedList(mutableListOf<Pair<String, String>>())
    private val file = ByteArray(4000) { (it % 251).toByte() }

    @Before fun setUp() {
        server = MockWebServer(); server.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest): MockResponse {
                val path = request.path!!; val fn = path.substringAfter("/rpc/", path); asked += fn to request.body.readUtf8()
                if (path.startsWith("/storage/")) return if (path.contains("lost")) MockResponse().setResponseCode(400).setBody("""{"statusCode":"404","error":"not_found","message":"Object not found"}""") else MockResponse().setBody(Buffer().write(file))
                refused[fn]?.let { (code, why) -> return MockResponse().setResponseCode(code).setHeader("Content-Type", "application/json").setBody("""{"code":"P0001","message":"$why"}""") }
                return MockResponse().setHeader("Content-Type", "application/json").setBody(said[fn] ?: return MockResponse().setResponseCode(404).setBody("{}"))
            }
        }
        server.start()
        val api = SupabaseApi(server.url("/").toString().trimEnd('/'), "anon-test"); api.session = Session("t", "r", "user-1", "me@example.com", System.currentTimeMillis() / 1000 + 3600)
        desk = ConsoleRepository(api)
    }
    @After fun tearDown() { server.shutdown() }

    private fun last(fn: String): JsonObject = Json.parseToJsonElement(asked.last { it.first == fn }.second).jsonObject
    private fun JsonObject.text(k: String) = (this[k] as? JsonPrimitive)?.takeIf { it !is JsonNull }?.content
    private fun <T> run(block: suspend () -> T): T = runBlocking { block() }
    private fun refusal(block: suspend () -> Unit): String = try { run(block); "accepted" } catch (e: ApiException) { e.code }

    @Test fun `the figures of the house`() {
        said["admin_console_stats"] = """{"users": 128, "balance_omr": 997612.4500, "transfers_total": 451, "transactions_today": 7}"""
        assertEquals(ConsoleFigures(people = 128, transfers = 451, today = 7, rials = 997612.45), run { desk.figures() })
    }

    /* ---------- services ---------- */
    @Test fun `a service request, with everything needed to pay it`() {
        said["admin_service_list"] = """[{"id":"s-1","user_id":"u-9","yor_id":"YOR-ABC123","full_name":"Sara Khalfan","phone":"+96892907955","reference":"SVC-1","service":"OOREDOO","kind":"BILL","target":"96892907955","recipient":null,"country":null,
            "detail":null,"amount":12.500,"currency":"OMR","status":"PENDING","admin_note":null,"ext_ref":null,"created_at":"2026-12-28T10:42:07.123456+00:00","decided_at":null},
            {"id":"s-2","yor_id":"YOR-ABC124","full_name":null,"phone":null,"reference":"SVC-2","service":"WAVE","kind":"MOBILE_MONEY","target":"2250707070707","recipient":"Awa Koné","country":"CI","amount":5,"status":"CONFIRMED","admin_note":"ok","ext_ref":"W-77","created_at":"2026-12-28T10:42:07+00:00"},
            {"id":"s-3","yor_id":"YOR-ABC125","full_name":"Ali","reference":"SVC-3","service":"LIKECARD","kind":"GIFT_CARD","target":"x","detail":"PlayStation 10 USD","amount":4,"status":"REFUSED","created_at":"2026-12-28T10:42:07+00:00"},
            {"id":"s-4","yor_id":"YOR-ABC126","full_name":"Ali","reference":"SVC-4","service":"AWASR","kind":"BILL","target":"400000030384","amount":4,"status":"CANCELLED","created_at":"2026-12-28T10:42:07+00:00"}]"""
        val l = run { desk.services("PENDING") }
        assertEquals("PENDING", last("admin_service_list").text("p_status"))
        val a = l[0]; assertEquals(listOf("s-1", "Sara Khalfan", "YOR-ABC123", "SVC-1", "OOREDOO", "PENDING"), listOf(a.id, a.name, a.yorId, a.reference, a.service, a.status)); assertEquals(12.5, a.amount, 0.0); assertTrue(a.open); assertTrue(a.sentAt > 0)
        assertEquals("+968 9290 7955", a.number); assertEquals("+2250707070707", l[1].number.replace(" ", "")); assertNull("a gift card has no number", l[2].number.ifEmpty { null }); assertEquals("400000030384", l[3].number)
        assertEquals("the person is named by their code when no name is known", "FRD-ABC124", l[1].name); assertEquals(listOf("W-77", "ok", "Awa Koné", "CI"), listOf(l[1].extRef, l[1].note, l[1].recipient, l[1].country)); assertEquals("PlayStation 10 USD", l[2].detail); assertFalse(l[1].open)
    }
    @Test fun `a service is confirmed with the provider's reference, or refused with a reason`() {
        said["admin_service_decide"] = """{"ok":true,"reference":"SVC-1"}"""
        run { desk.decideService("s-1", true, extRef = " W-9 ") }; last("admin_service_decide").let { assertEquals(listOf("s-1", "true", null, "W-9"), listOf(it.text("p_id"), it.text("p_confirm"), it.text("p_note"), it.text("p_ext_ref"))) }
        run { desk.decideService("s-1", true) }; assertNull(last("admin_service_decide").text("p_ext_ref"))
        run { desk.decideService("s-1", false, note = " trop tard ") }; last("admin_service_decide").let { assertEquals(listOf("false", "trop tard", null), listOf(it.text("p_confirm"), it.text("p_note"), it.text("p_ext_ref"))) }
        refused["admin_service_decide"] = 400 to "invalid_state"; assertEquals("invalid_state", refusal { desk.decideService("s-1", true) })
    }

    /* ---------- identities ---------- */
    @Test fun `an identity to check, its files read one by one and never through a public address`() {
        said["admin_kyc_queue"] = """[{"id":"k-1","user_id":"u-9","yor_id":"YOR-ABC123","full_name":"Sara Khalfan","phone":"+96892907955","email":"sara@example.com","status":"PENDING","reason":null,"front_path":"u-9/front-1.jpg","back_path":"u-9/back-1.jpg",
            "selfie_path":"u-9/selfie-1.mp4","created_at":"2026-12-28T10:42:07+00:00","decided_at":null,"decision":null,"release_at":null},
            {"id":"k-2","yor_id":"YOR-ABC124","full_name":"Ali","status":"PENDING","front_path":"a","back_path":"","selfie_path":null,"created_at":"2026-12-28T10:42:07+00:00","decision":"APPROVED","release_at":"2026-12-29T10:42:07+00:00"},
            {"id":"k-3","yor_id":"YOR-ABC125","full_name":"Omar","status":"REJECTED","reason":"photo floue","created_at":"2026-12-28T10:42:07+00:00","decided_at":"2026-12-28T12:42:07+00:00","decision":"REJECTED"}]"""
        val l = run { desk.identities("PENDING") }; assertEquals("PENDING", last("admin_kyc_queue").text("p_status"))
        assertEquals(listOf("u-9/front-1.jpg", "u-9/back-1.jpg", "u-9/selfie-1.mp4"), l[0].files); assertTrue(l[0].open); assertNull(l[0].approved)
        assertEquals("a file that was never sent is not asked for", listOf("a"), l[1].files); assertEquals(true, l[1].approved); assertTrue(l[1].releaseAt > l[1].sentAt); assertFalse("already decided, waiting for its hour", l[1].open)
        assertEquals("photo floue", l[2].reason); assertFalse(l[2].open)
        assertArrayEquals(file, run { desk.document("u-9/front-1.jpg") }); assertEquals("/storage/v1/object/authenticated/kyc-docs/u-9/front-1.jpg", asked.last().first); assertEquals("not_found", refusal { desk.document("lost") })
        assertTrue(l[0].isFilm(2)); assertFalse(l[0].isFilm(0))
    }
    @Test fun `an identity is accepted, or refused with a reason - the answer may wait for its hour`() {
        said["admin_kyc_decide"] = """{"ok":true,"status":"VERIFIED","scheduled":false}"""; assertEquals(0L, run { desk.decideIdentity("k-1", true) })
        last("admin_kyc_decide").let { assertEquals(listOf("k-1", "true", null), listOf(it.text("p_id"), it.text("p_approve"), it.text("p_reason"))) }
        said["admin_kyc_decide"] = """{"ok":true,"status":"PENDING","scheduled":true,"release_at":"2026-12-29T10:42:07+00:00"}"""; assertTrue(run { desk.decideIdentity("k-1", false, " photo floue ") } > 0); assertEquals("photo floue", last("admin_kyc_decide").text("p_reason"))
        refused["admin_kyc_decide"] = 409 to "already_decided"; assertEquals("already_decided", refusal { desk.decideIdentity("k-1", true) })
    }

    /* ---------- people ---------- */
    private val sara = """{"yor_id":"YOR-ABC123","first_name":"Sara","last_name":"Khalfan","email":"sara@example.com","phone":"+96892907955","country":"OM","status":"ACTIVE","role":"user","created_at":"2026-12-01T10:42:07+00:00","email_confirmed":false}"""
    @Test fun `the last people who joined, then a search from two letters on`() {
        said["admin_recent_users"] = "[$sara]"; said["admin_search_users"] = """[{"yor_id":"YOR-V5XQAL","first_name":"","last_name":null,"email":"m@example.com","phone":null,"status":"SUSPENDED","role":"admin","created_at":"2026-12-01T10:42:07+00:00"}]"""
        val a = run { desk.people(" s ") }.single(); assertEquals("a name is always hidden in a list", "Sar###lfan", a.name); assertEquals(false, a.confirmed); assertEquals("+968 9290 7955", a.phone); assertFalse(a.admin); assertEquals("SK", a.initials); assertEquals("50", last("admin_recent_users").text("p_limit"))
        val b = run { desk.people(" mo ") }.single(); assertEquals("mo", last("admin_search_users").text("p_query")); assertEquals("FRD-V5XQAL", b.name); assertTrue(b.admin); assertEquals("SUSPENDED", b.status); assertNull("the search does not say it", b.confirmed)
    }
    @Test fun `the page of a person`() {
        said["admin_user_activity"] = """{"profile":{"yor_id":"YOR-ABC123","first_name":"Sara","last_name":"Khalfan","email":"sara@example.com","phone":"+96892907955","country":"OM","status":"RESTRICTED","role":"user","created_at":"2026-12-01T10:42:07+00:00","kyc":"VERIFIED"},
            "auth":{"last_sign_in_at":"2026-12-20T10:42:07+00:00","email_confirmed":true,"banned_until":null},"accounts":[{"currency":"OMR","balance":20.5,"available":15.5},{"currency":"USDT","balance":7.25,"available":7.25}],
            "counts":{"tx":12,"services":3,"withdrawals":1,"devices":2},
            "transactions":[{"id":"t-1","kind":"FIAT_EXTERNAL","status":"CONFIRMED","amount":5,"asset":"OMR","reference":"OMT1","created_at":"2026-12-20T10:42:07+00:00","flow":"SERVICE","outgoing":true},{"id":"t-2","kind":"CRYPTO_TRANSFER","status":"PENDING","amount":0.002,"asset":"BTC","reference":null,"created_at":"2026-12-20T10:42:07+00:00","flow":null,"outgoing":false}],
            "log":[{"old_status":"ACTIVE","new_status":"RESTRICTED","reason":"contrôle","created_at":"2026-12-21T10:42:07+00:00"}]}"""
        val p = run { desk.person("YOR-ABC123") }; assertEquals("YOR-ABC123", last("admin_user_activity").text("p_yor_id"))
        assertEquals("Sar###lfan", p.who.name); assertEquals("RESTRICTED", p.who.status); assertEquals(true, p.who.confirmed); assertEquals("VERIFIED", p.identity); assertTrue(p.lastSignIn > 0)
        assertEquals(listOf(12, 3, 1, 2), listOf(p.operations, p.services, p.withdrawals, p.phones)); assertEquals(listOf("OMR" to 20.5, "USDT" to 7.25), p.balances.map { it.currency to it.balance })
        assertEquals(listOf("SERVICE", "CRYPTO_TRANSFER"), p.last.map { it.what }); assertEquals(listOf(true, false), p.last.map { it.out }); assertEquals("contrôle", p.log.single().reason); assertEquals("RESTRICTED", p.log.single().status)
        refused["admin_user_activity"] = 500 to "user_not_found"; assertEquals("user_not_found", refusal { desk.person("YOR-ZZZZZZ") })
    }
    @Test fun `where a person is - only when they shared it`() {
        said["admin_user_location"] = "null"; assertNull(run { desk.place("YOR-ABC123") })
        said["admin_user_location"] = """{"lat":null,"lng":null,"updated_at":null}"""; assertNull(run { desk.place("YOR-ABC123") })
        said["admin_user_location"] = """{"lat":23.588,"lng":58.3829,"accuracy":35.4,"updated_at":"2026-12-20T10:42:07+00:00"}"""; val p = run { desk.place("YOR-ABC123") }!!
        assertEquals("23.588, 58.3829 · ± 35 m", p.text); assertEquals("https://www.google.com/maps?q=23.588,58.3829", p.map); assertTrue(p.at > 0)
    }
    @Test fun `an account is confirmed, restricted, closed, opened again`() {
        said["admin_user_confirm"] = """{"ok":true}"""; run { desk.confirmPerson("YOR-ABC123") }; assertEquals("YOR-ABC123", last("admin_user_confirm").text("p_yor_id"))
        said["admin_user_set_status"] = """{"ok":true,"status":"SUSPENDED"}"""; run { desk.setAccess("YOR-ABC123", "SUSPENDED", " fraude ") }
        last("admin_user_set_status").let { assertEquals(listOf("YOR-ABC123", "SUSPENDED", "fraude"), listOf(it.text("p_yor_id"), it.text("p_status"), it.text("p_reason"))) }
        run { desk.setAccess("YOR-ABC123", "ACTIVE", " ") }; assertNull(last("admin_user_set_status").text("p_reason"))
        refused["admin_user_set_status"] = 403 to "cannot_change_admin"; assertEquals("cannot_change_admin", refusal { desk.setAccess("YOR-V5XQAL", "SUSPENDED", "abc") })
        said["admin_user_confirm"] = """{"ok":false}"""; assertEquals("an answer that does not say yes is not a yes", "unknown", refusal { desk.confirmPerson("YOR-ABC123") })
    }

    /* ---------- the sentinel ---------- */
    @Test fun `the sentinel - what was refused, who waits, what happened`() {
        said["admin_security_overview"] = """{"last24h":{"SIGNUP_DOMAIN":3,"SIGNUP_QUARANTINE":2,"IP_QUARANTINED":1,"SENTINEL_BLOCK":4},"total":{"SIGNUP_DOMAIN":30,"SIGNUP_QUARANTINE":12,"IP_QUARANTINED":5},"blockedAccounts":9,
            "quarantine":[{"ip":"203.0.113.7","reason":"signup_burst","until":"2026-12-31T10:42:07+00:00","hits":4}],"events":[{"kind":"SENTINEL_BLOCK","email":"x@evil.test","ip":null,"yorId":"YOR-ABC999","at":"2026-12-28T10:42:07+00:00"}],"lastSweep":"2026-12-29T10:40:00+00:00"}"""
        val s = run { desk.sentinel() }; assertEquals(listOf(6, 9, 42), listOf(s.refused24, s.blocked, s.refused)); assertEquals("203.0.113.7", s.quarantine.single().ip); assertEquals("signup_burst", s.quarantine.single().why); assertEquals("YOR-ABC999", s.events.single().yorId); assertTrue(s.lastSweep > 0)
        said["admin_security_unblock_ip"] = "true"; run { desk.release("203.0.113.7") }; assertEquals("203.0.113.7", last("admin_security_unblock_ip").text("p_ip"))
        said["admin_security_overview"] = "{}"; assertEquals(0, run { desk.sentinel() }.refused24)
    }

    /* ---------- the owner's rules ---------- */
    private val rules = """{"withdraw_enabled":true,"ext_wallet_required":true,"ext_wallet_wait_hours":24,"ext_max_open":3,"owner_free":true,"exits":[{"asset":"USDT","network":"tron","fee":1,"max":null},{"asset":"BTC","network":"bitcoin","fee":0.00020000,"max":0.5}]}"""
    @Test fun `the rules - only what changed is sent, with the code of that one time`() {
        said["owner_rules_get"] = rules; said["vault_rules"] = """{"enabled":true,"member_only":true,"wait_hours":24,"max_open":3,"owner":true,"free":true}"""
        assertTrue(run { desk.isOwner() }); val r = run { desk.rules() }; assertEquals(listOf(true, true, true), listOf(r.open, r.membersOnly, r.free)); assertEquals(24 to 3, r.waitHours to r.maxOpen); assertEquals(null, r.exits[0].max); assertEquals("0.0002", r.exits[1].fee.toPlainString())
        assertTrue("nothing changed", r.changesSince(r).isEmpty())
        val after = r.copy(open = false, maxOpen = 2, exits = listOf(r.exits[0], r.exits[1].copy(fee = "0.0003".toBigDecimal(), max = null)))
        said["owner_rules_set"] = rules; run { desk.setRules(after.changesSince(r), "grant-1") }
        val sent = last("owner_rules_set"); assertEquals("grant-1", sent.text("p_pin_grant")); val p = sent["p_rules"]!!.jsonObject; assertEquals(setOf("withdraw_enabled", "ext_max_open", "exits"), p.keys); assertEquals("false", p.text("withdraw_enabled")); assertEquals("2", p.text("ext_max_open"))
        p["exits"]!!.jsonArray.single().jsonObject.let { assertEquals(listOf("BTC", "bitcoin", "0.0003", null), listOf(it.text("asset"), it.text("network"), it.text("fee"), it.text("max"))); assertTrue(it.containsKey("max")); assertFalse("the server refuses a figure written as a text", (it["fee"] as JsonPrimitive).isString) }
        refused["owner_rules_get"] = 403 to "forbidden"; assertEquals("forbidden", refusal { desk.rules() })
        said["vault_rules"] = """{"enabled":true,"owner":false}"""; assertFalse("an administrator who is not the owner", run { desk.isOwner() })
    }
    @Test fun `a fee and a maximum are written like on the site`() {
        assertEquals("0", ExitRule.fee("")!!.toPlainString()); assertEquals("1.5", ExitRule.fee(" 1,5 ")!!.toPlainString()); listOf("abc", "1000000", "-1", "1.123456789").forEach { assertNull(it, ExitRule.fee(it)) }
        assertEquals("250", ExitRule.max("250")!!.toPlainString()); listOf("0", "x", "0.0").forEach { assertNull(it, ExitRule.max(it)) }
    }
    @Test fun `the withdrawals are opened or closed for everybody`() {
        said["admin_set_setting"] = """{"withdraw_enabled":false}"""; run { desk.setWithdrawals(false) }; last("admin_set_setting").let { assertEquals("withdraw_enabled", it.text("p_key")); assertEquals("false", it.text("p_value")) }
        said["crypto_withdraw_overview"] = """{"enabled":false,"networks":[],"items":[]}"""; assertFalse(run { desk.withdrawalsOpen() })
    }

    /* ---------- payouts made by hand ---------- */
    @Test fun `a payout - to pay, paid, its SMS`() {
        said["admin_payout_list"] = """[{"id":"p-1","reference":"OMT1","status":"PENDING","created_at":"2026-12-28T10:42:07+00:00","yor_id":"YOR-ABC123","full_name":"Sara Khalfan","phone":"96892907955","amount":10,"dest_amount":14500,"dest_currency":"XOF","rate":1450,
            "beneficiary_name":"Moussa Traoré","beneficiary_phone":"22370707070","provider":"ORANGE_MONEY","paid_ref":null,"notice_status":null,"notice_error":null},
            {"id":"p-2","reference":"OMT2","status":"COMPLETED","created_at":"2026-12-28T10:42:07+00:00","amount":10,"dest_amount":null,"beneficiary_phone":"22370707070","paid_ref":"MP1","notice_status":"SENDING"},{"id":"p-3","status":"REFUNDED","amount":1,"created_at":"2026-12-28T10:42:07+00:00"},{"id":"p-4","status":"FAILED","amount":1,"created_at":"2026-12-28T10:42:07+00:00"}]"""
        val l = run { desk.payouts() }; assertEquals(listOf(PayoutState.ToPay, PayoutState.Paid, PayoutState.Refunded, PayoutState.Other), l.map { it.state }); assertEquals(14500.0, l[0].destAmount!!, 0.0); assertEquals("+223 70 70 70 70", l[0].toPhone); assertFalse(l[0].smsLeaving); assertTrue(l[1].smsLeaving)
        said["admin_payout_confirm"] = """{"ok":true,"reference":"OMT1"}"""; run { desk.payoutPaid("p-1", " MP22 ") }; last("admin_payout_confirm").let { assertEquals("p-1" to "MP22", it.text("p_tx") to it.text("p_paid_ref")) }
        said["admin_payout_resend_notice"] = """{"ok":true}"""; run { desk.payoutSms("p-2") }; assertEquals("p-2", last("admin_payout_resend_notice").text("p_tx"))
    }
    @Test fun `the reference of the provider is never one of ours`() {
        listOf("OMT123", "bmct9", "OMW-24A1".replace("-", "1"), "FRD-ABC123", "yor-abc123").forEach { assertEquals(it, "own", Payout.reference(it)) }; listOf("", "abc", "x".repeat(61)).forEach { assertEquals(it, "length", Payout.reference(it)) }; listOf("MP22", "OMTX", " 1234 ").forEach { assertNull(it, Payout.reference(it)) }
    }
}
