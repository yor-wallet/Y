package com.omwallet.core.data

import com.omwallet.core.network.ApiException
import com.omwallet.core.network.Session
import com.omwallet.core.network.SupabaseApi
import com.omwallet.core.security.MemorySecretStore
import kotlinx.coroutines.test.runTest
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import okhttp3.mockwebserver.SocketPolicy
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Before
import org.junit.Test
import java.util.Base64

/* 16.0.0 — the 6-digit code, the two-step verification, the password and the other devices: what is really sent to the server and what is done with its answer. */
class SecurityContractTest {
    private lateinit var server: MockWebServer
    private lateinit var api: SupabaseApi
    private lateinit var auth: AuthRepository
    private val secrets = MemorySecretStore()

    @Before fun setUp() {
        server = MockWebServer(); server.start()
        api = SupabaseApi(server.url("/").toString().trimEnd('/'), "anon-test")
        api.session = Session(jwt("aal1"), "refresh-1", "user-1", "me@example.com", System.currentTimeMillis() / 1000 + 3600)
        auth = AuthRepository(api, SessionStore(secrets))
    }
    @After fun tearDown() { server.shutdown() }

    private fun jwt(aal: String) = listOf("""{"alg":"HS256"}""", """{"sub":"user-1","aal":"$aal"}""").joinToString(".") { Base64.getUrlEncoder().withoutPadding().encodeToString(it.toByteArray()) } + ".sig-$aal"
    private fun json(body: String, code: Int = 200) = MockResponse().setResponseCode(code).setHeader("Content-Type", "application/json").setBody(body)
    private fun token(aal: String, factors: String = "[]") = json("""{"access_token":"${jwt(aal)}","refresh_token":"r-$aal","expires_at":9999999999,"user":{"id":"user-1","email":"me@example.com","factors":$factors}}""")
    private val totpOn = """[{"id":"f-1","factor_type":"totp","status":"verified","friendly_name":"Amvora"}]"""
    private fun profile() { server.enqueue(json("""[{"id":"user-1","yor_id":"YOR-A","email":"me@example.com","role":"user","first_name":"Amina","last_name":"B","status":"ACTIVE"}]""")); server.enqueue(json("false")) }

    /* ---- the 6-digit code ---- */
    @Test fun the_same_simple_codes_as_the_server_are_refused_before_sending() {
        listOf("111111", "000000", "123456", "012345", "987654", "543210", "432109").forEach { assertEquals(it, PinRules.Weak, PinRules.check(it)) }
        listOf("12345", "", "12a456").forEach { assertEquals(it, PinRules.Format, PinRules.check(it)) }
        assertEquals(PinRules.Same, PinRules.check("482915", old = "482915")); assertNull(PinRules.check("482915", old = "111222")); assertNull(PinRules.check("482915"))
    }
    @Test fun a_code_is_created_once() = runTest {
        server.enqueue(json("""{"ok":true}""")); MoneyRepository(api).setPin("482915")
        val r = server.takeRequest(); assertEquals("/rest/v1/rpc/set_pin", r.path); assertEquals("""{"p_pin":"482915"}""", r.body.readUtf8())
        server.enqueue(json("""{"code":"42501","message":"pin_exists"}""", 400)); try { MoneyRepository(api).setPin("482915"); fail() } catch (e: ApiException) { assertEquals("pin_exists", e.code) }
    }
    @Test fun changing_the_code_needs_the_old_one_and_the_server_counts_the_mistakes() = runTest {
        val money = MoneyRepository(api)
        server.enqueue(json("""{"ok":true}""")); assertNull(money.changePin("482915", "739164"))
        val r = server.takeRequest(); assertEquals("/rest/v1/rpc/change_pin", r.path); assertEquals("""{"p_old":"482915","p_new":"739164"}""", r.body.readUtf8())
        server.enqueue(json("""{"ok":false,"error":"wrong_pin","remaining":3}""")); assertEquals(PinResult.Wrong(3), money.changePin("000001", "739164"))
        server.enqueue(json("""{"ok":false,"error":"pin_locked","locked_until":"2026-12-29T10:00:00Z"}""")); assertEquals(PinResult.Locked("2026-12-29T10:00:00Z"), money.changePin("000001", "739164"))
    }

    /* ---- two-step verification ---- */
    @Test fun a_password_alone_does_not_open_an_account_with_two_steps() = runTest {
        api.session = null
        server.enqueue(token("aal1", totpOn)); auth.signIn("me@example.com", "secret")
        assertEquals(AuthState.NeedsCode("me@example.com"), auth.state.value)
        assertEquals("nothing else is asked to the server before the code", 1, server.requestCount)
        server.takeRequest()
        server.enqueue(json("""{"id":"ch-1","type":"totp","expires_at":9999999999}""")); server.enqueue(token("aal2", totpOn)); profile()
        assertTrue(auth.confirmCode("123456"))
        assertEquals("/auth/v1/factors/f-1/challenge", server.takeRequest().path)
        val v = server.takeRequest(); assertEquals("/auth/v1/factors/f-1/verify", v.path); assertEquals("""{"challenge_id":"ch-1","code":"123456"}""", v.body.readUtf8())
        assertTrue(auth.state.value is AuthState.SignedIn); assertEquals("aal2", api.session?.aal); assertEquals("r-aal2", SessionStore(secrets).load()?.refreshToken)
    }
    @Test fun a_wrong_two_step_code_keeps_the_door_closed() = runTest {
        api.session = null
        server.enqueue(token("aal1", totpOn)); auth.signIn("me@example.com", "secret")
        server.enqueue(json("""{"id":"ch-1"}""")); server.enqueue(json("""{"code":422,"error_code":"mfa_verification_failed","msg":"Invalid TOTP code entered"}""", 422))
        assertFalse(auth.confirmCode("000000")); assertEquals(AuthState.NeedsCode("me@example.com"), auth.state.value); assertEquals("aal1", api.session?.aal)
    }
    @Test fun a_closed_app_that_never_gave_its_code_asks_it_again_even_offline() = runTest {
        SessionStore(secrets).save(Session(jwt("aal1"), "r", "user-1", "me@example.com", 9999999999, factor = "f-1"))
        server.enqueue(MockResponse().setSocketPolicy(SocketPolicy.DISCONNECT_AFTER_REQUEST)); auth.restore()
        assertEquals(AuthState.NeedsCode("me@example.com"), auth.state.value)
    }
    @Test fun a_session_that_gave_its_code_opens_without_asking_again() = runTest {
        SessionStore(secrets).save(Session(jwt("aal2"), "r", "user-1", "me@example.com", 9999999999, factor = "f-1"))
        server.enqueue(token("aal2", totpOn)); profile(); auth.restore(); assertTrue(auth.state.value is AuthState.SignedIn)
    }
    @Test fun an_ordinary_account_signs_in_as_before() = runTest {
        api.session = null; server.enqueue(token("aal1")); profile(); auth.signIn("me@example.com", "secret"); assertTrue(auth.state.value is AuthState.SignedIn)
    }

    @Test fun turning_two_steps_on_is_only_done_when_a_code_is_right() = runTest {
        val sec = SecurityRepository(api)
        server.enqueue(json("""{"id":"user-1","factors":[{"id":"old","factor_type":"totp","status":"unverified"}]}""")); server.enqueue(json("{}"))
        server.enqueue(json("""{"id":"f-2","type":"totp","totp":{"qr_code":"<svg/>","secret":"JBSWY3DPEHPK3PXP","uri":"otpauth://totp/Amvora:me@example.com?secret=JBSWY3DPEHPK3PXP&issuer=Amvora"}}"""))
        val s = sec.startTwoSteps()
        assertEquals(TwoSteps("f-2", "JBSWY3DPEHPK3PXP", "otpauth://totp/Amvora:me@example.com?secret=JBSWY3DPEHPK3PXP&issuer=Amvora"), s)
        assertEquals("/auth/v1/user", server.takeRequest().path)
        server.takeRequest().let { assertEquals("a set-up left unfinished is removed", "DELETE /auth/v1/factors/old", it.method + " " + it.path) }
        server.takeRequest().let { assertEquals("POST /auth/v1/factors", it.method + " " + it.path); assertTrue(it.body.readUtf8().contains(""""factor_type":"totp"""")) }
        server.enqueue(json("""{"id":"ch-1"}""")); server.enqueue(json("""{"error_code":"mfa_verification_failed","msg":"Invalid"}""", 422)); assertFalse(sec.finishTwoSteps(s, "000000"))
        server.enqueue(json("""{"id":"ch-2"}""")); server.enqueue(token("aal2", totpOn)); assertTrue(sec.finishTwoSteps(s, "123456")); assertEquals("aal2", api.session?.aal); assertTrue(api.session!!.mfa)
    }
    @Test fun turning_two_steps_off_removes_it_and_renews_the_session() = runTest {
        val sec = SecurityRepository(api)
        server.enqueue(json("""{"id":"user-1","factors":$totpOn}""")); assertTrue(sec.twoStepsOn())
        server.enqueue(json("""{"id":"user-1","factors":$totpOn}""")); server.enqueue(json("{}")); server.enqueue(token("aal1")); sec.stopTwoSteps()
        repeat(2) { server.takeRequest() }; server.takeRequest().let { assertEquals("DELETE /auth/v1/factors/f-1", it.method + " " + it.path) }
        assertFalse(api.session!!.mfa)
    }

    /* ---- password and other devices ---- */
    @Test fun the_password_is_changed_only_when_the_present_one_is_right() = runTest {
        val sec = SecurityRepository(api)
        server.enqueue(json("""{"error":"invalid_grant","error_description":"Invalid login credentials"}""", 400)); assertFalse(sec.changePassword("bad", "a new long one"))
        assertEquals("/auth/v1/token?grant_type=password", server.takeRequest().path); assertEquals("the open session is untouched", "refresh-1", api.session?.refreshToken)
        server.enqueue(token("aal1")); server.enqueue(json("{}")); server.enqueue(json("""{"id":"user-1"}""")); assertTrue(sec.changePassword("present", "a new long one"))
        server.takeRequest(); server.takeRequest().let { assertEquals("the session opened to check is closed", "/auth/v1/logout?scope=local", it.path); assertEquals("Bearer " + jwt("aal1"), it.getHeader("Authorization")) }
        server.takeRequest().let { assertEquals("PUT /auth/v1/user", it.method + " " + it.path); assertEquals("""{"password":"a new long one"}""", it.body.readUtf8()) }
    }
    @Test fun a_forgotten_password_sends_the_link_of_the_site() = runTest {
        server.enqueue(json("{}")); SecurityRepository(api).sendPasswordLink(" me@example.com ")
        server.takeRequest().let { assertTrue(it.path!!, it.path!!.startsWith("/auth/v1/recover?redirect_to=https%3A%2F%2F")); assertEquals("""{"email":"me@example.com"}""", it.body.readUtf8()) }
    }
    @Test fun the_other_devices_are_signed_out_and_this_one_stays() = runTest {
        server.enqueue(MockResponse().setResponseCode(204)); SecurityRepository(api).signOutOthers()
        assertEquals("/auth/v1/logout?scope=others", server.takeRequest().path); assertEquals("refresh-1", api.session?.refreshToken)
    }
}
