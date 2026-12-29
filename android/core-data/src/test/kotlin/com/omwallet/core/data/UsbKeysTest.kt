package com.omwallet.core.data

import com.omwallet.core.network.Session
import com.omwallet.core.network.SupabaseApi
import com.omwallet.core.security.UsbKey
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import okhttp3.mockwebserver.SocketPolicy
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

/* The money rule of the USB key: an answer that never came back is not a refusal. The app never signs a second movement blindly. */
class UsbKeysTest {
    private lateinit var server: MockWebServer
    private lateinit var repo: UsbKeysRepository
    private val words = ("abandon ".repeat(23) + "art").split(" ")
    private var clock = 1_798_000_000_000L

    @Before fun setUp() {
        server = MockWebServer(); server.start()
        val api = SupabaseApi(server.url("/").toString().trimEnd('/'), "anon-test")
        api.session = Session("access-1", "refresh-1", "user-1", "me@example.com", System.currentTimeMillis() / 1000 + 3600)
        repo = UsbKeysRepository(api)
    }
    @After fun tearDown() { server.shutdown() }
    private fun ok(body: String, code: Int = 200) { server.enqueue(MockResponse().setResponseCode(code).setHeader("Content-Type", "application/json").setBody(body)) }
    private fun cut() { server.enqueue(MockResponse().setSocketPolicy(SocketPolicy.DISCONNECT_AFTER_REQUEST)) }
    private fun sent(): JsonObject = Json.parseToJsonElement(server.takeRequest().body.readUtf8()) as JsonObject
    private fun JsonObject.s(k: String) = (this[k] as? JsonPrimitive)?.content
    private fun info(nonce: Long, balance: String = "40") = ok("""{"ok":true,"id":"k-1","label":"Coffre","created_at":"2026-12-28T10:00:00+00:00","last_nonce":$nonce,"balances":[{"asset":"USDT","amount":$balance}],"ops":[{"op":"LOAD","asset":"USDT","amount":40,"reference":"YOR-1","created_at":"2026-12-28T10:00:00+00:00"}]}""")
    private fun done(amount: String = "5", left: String = "35") = ok("""{"ok":true,"transaction_id":"t-1","reference":"YOR-9","op":"RESTORE","asset":"USDT","amount":$amount,"to":null,"balances":[{"asset":"USDT","amount":$left}],"confirmed_at":"2026-12-29T10:00:00+00:00"}""")
    private suspend fun open(): UsbKeySession { info(7); return repo.open(UsbKey.fromWords(words), now = { clock }).also { server.takeRequest() } }

    @Test fun the_list_says_who_may_create_keys() = runTest {
        ok("""{"enabled":true,"owner":true,"keys":[{"id":"k-1","label":"Coffre","public_key":"ab","status":"ACTIVE","proven":true,"created_at":"2026-12-28T10:00:00+00:00","last_used_at":null,"balances":[{"asset":"BTC","amount":0.12345678}],"ops":[]}]}""")
        val l = repo.list()
        assertTrue(l.owner && l.enabled); assertEquals("0.12345678", l.keys[0].balances[0].amount.toPlainString()); assertTrue(l.keys[0].proven && l.keys[0].active)
    }
    @Test fun opening_a_key_signs_an_info_request_and_never_sends_the_signed_text() = runTest {
        info(7)
        val s = repo.open(UsbKey.fromWords(words), now = { clock })
        val b = sent()
        assertEquals("info", b.s("op")); assertEquals("0", b.s("nonce")); assertEquals((clock / 1000 + 300).toString(), b.s("exp"))
        assertFalse(b.containsKey("message")); assertEquals(setOf("public_key", "op", "asset", "amount", "to", "nonce", "exp", "signature"), b.keys)
        assertEquals("Coffre", s.info.label); assertEquals("40", s.info.balances[0].amount.toPlainString()); assertEquals("LOAD", s.info.ops[0].op)
    }
    @Test fun an_unknown_key_is_refused_with_its_reason() = runTest {
        ok("""{"ok":false,"error":"key_unknown"}""")
        val e = runCatching { repo.open(UsbKey.fromWords(words)) }.exceptionOrNull() as KeyRefused
        assertEquals("key_unknown", e.code); assertTrue(e.sure)
    }
    @Test fun a_movement_uses_a_number_above_the_last_one_and_updates_the_balances() = runTest {
        val s = open(); done()
        val r = s.move("restore", "USDT", "5") as KeyMove.Done
        assertEquals("YOR-9", r.moved.reference); assertEquals("35", s.info.balances[0].amount.toPlainString())
        val b = sent(); assertEquals(clock.toString(), b.s("nonce")); assertEquals("restore", b.s("op")); assertEquals("5", b.s("amount")); assertEquals("-", b.s("to"))
        assertEquals(clock, s.info.lastNonce)
        done("1", "34"); s.move("restore", "USDT", "1")
        assertEquals("even in the same millisecond", (clock + 1).toString(), sent().s("nonce"))
    }
    @Test fun after_a_cut_the_same_signed_request_is_sent_again() = runTest {
        val s = open(); cut()
        assertEquals("network", (s.move("restore", "USDT", "5") as KeyMove.Failed).code)
        val first = sent(); done()
        assertTrue(s.move("restore", "USDT", "5") is KeyMove.Done)
        assertEquals("same signature: the server replays its answer", first, sent())
    }
    @Test fun after_a_cut_a_different_request_first_reads_the_key_again() = runTest {
        val s = open(); cut(); s.move("restore", "USDT", "5"); val first = sent()
        info(clock, "35")                                    /* the lost request had gone through */
        val r = s.move("restore", "USDT", "7")
        assertTrue("nothing new is signed", r is KeyMove.Changed); assertEquals("info", sent().s("op")); assertEquals("35", s.info.balances[0].amount.toPlainString())
        assertEquals(clock.toString(), first.s("nonce"))
    }
    @Test fun after_a_cut_that_moved_nothing_the_new_request_takes_the_same_number() = runTest {
        val s = open(); cut(); s.move("restore", "USDT", "5"); val first = sent()
        info(7); done("7", "33"); clock += 1000
        assertTrue(s.move("restore", "USDT", "7") is KeyMove.Done)
        assertEquals("info", sent().s("op")); val second = sent()
        assertEquals("only one of the two can ever run", first.s("nonce"), second.s("nonce")); assertNotEquals(first.s("signature"), second.s("signature"))
    }
    @Test fun an_expired_unanswered_request_is_signed_again_only_after_reading_the_key() = runTest {
        val s = open(); cut(); s.move("restore", "USDT", "5"); val first = sent()
        clock += 400_000; info(7); done()
        assertTrue(s.move("restore", "USDT", "5") is KeyMove.Done)
        assertEquals("info", sent().s("op")); assertEquals(first.s("nonce"), sent().s("nonce"))
    }
    @Test fun a_clear_refusal_frees_the_number() = runTest {
        val s = open(); ok("""{"ok":false,"error":"insufficient_balance"}""")
        assertEquals("insufficient_balance", (s.move("restore", "USDT", "50") as KeyMove.Failed).code); val a = sent()
        clock += 1000; done(); s.move("restore", "USDT", "5")
        val b = sent(); assertEquals("no extra reading after a clear refusal", "restore", b.s("op")); assertNotEquals(a.s("nonce"), b.s("nonce"))
    }
    @Test fun a_server_error_is_not_a_refusal() = runTest {
        val s = open(); ok("""{"error":"unavailable"}""", 500)
        assertTrue(s.move("spend", "USDT", "5", "YOR-ABC123") is KeyMove.Failed); sent()
        info(clock, "35"); clock += 1
        assertTrue(s.move("spend", "USDT", "6", "YOR-ABC123") is KeyMove.Changed)
    }
    @Test fun a_used_number_means_look_at_the_history() = runTest {
        val s = open(); ok("""{"ok":false,"error":"nonce_used"}"""); s.move("restore", "USDT", "5"); sent()
        info(clock, "35")
        assertTrue(s.move("restore", "USDT", "5") is KeyMove.Changed)
    }
    @Test fun closing_forgets_the_private_key() = runTest {
        val s = open(); s.close(); assertTrue(s.closed); assertEquals("closed", (s.move("restore", "USDT", "5") as KeyMove.Failed).code)
    }
    @Test fun a_member_is_found_by_their_code_only_and_the_name_is_masked() = runTest {
        ok("""[{"yor_id":"YOR-ABC123","display_name":"Sara Khalfan"}]""")
        val r = repo.recipient(" frd-abc123 ")!!
        assertTrue(server.takeRequest().body.readUtf8().contains("\"p_yor_id\":\"YOR-ABC123\"")); assertEquals("YOR-ABC123", r.yorId); assertFalse(r.displayName.contains("Khalfan"))
        ok("[]"); assertNull(repo.recipient("ZZZZ99"))
        assertEquals("YOR-ABC123", UsbKeysRepository.memberId("abc123")); assertEquals("", UsbKeysRepository.memberId("  "))
    }
    @Test fun creating_and_loading_need_the_code_grant() = runTest {
        ok("""{"ok":true,"id":"k-9","label":"Coffre"}"""); assertEquals("k-9", repo.create("ab".repeat(32), "Coffre", "g-1"))
        val c = sent(); assertEquals("g-1", c.s("p_pin_grant")); assertEquals("Coffre", c.s("p_label"))
        ok("""{"ok":true,"reference":"YOR-2","asset":"USDT","amount":10,"balances":[{"asset":"USDT","amount":50}]}""")
        val l = repo.load("k-9", "USDT", "10", "and-idem-1", "g-2"); assertEquals("YOR-2", l.reference); assertEquals("50", l.balances[0].amount.toPlainString())
        val b = sent(); assertEquals("and-idem-1", b.s("p_idempotency_key")); assertEquals("10", b.s("p_amount"))
    }
}
