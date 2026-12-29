package com.omwallet.core.data

import com.omwallet.core.network.Session
import com.omwallet.core.network.SupabaseApi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.runBlocking
import okhttp3.mockwebserver.Dispatcher
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import okhttp3.mockwebserver.RecordedRequest
import okhttp3.mockwebserver.SocketPolicy
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.time.Instant
import java.util.Collections
import java.util.concurrent.CountDownLatch

/* 16.0.0 — how the account stands: how often the server is asked, what is kept of its answers, and for whom. */
class StandingTest {
    private lateinit var server: MockWebServer
    private lateinit var standing: StandingRepository
    private var clock = 1_800_000_000_000L
    private val said = Collections.synchronizedMap(mutableMapOf("my_account_status" to "\"ACTIVE\"", "kyc_status" to identity(false), "transfers_paused_until" to "null"))
    private val calls = Collections.synchronizedList(mutableListOf<String>())
    @Volatile private var hold: CountDownLatch? = null; private val arrived = CountDownLatch(1)

    private fun identity(required: Boolean, status: String = "UNVERIFIED") = """{"status":"$status","required":$required,"last":null}"""
    private fun asked(fn: String) = calls.count { it == fn }
    private fun look(force: Boolean = false) = runBlocking { standing.look(force) }
    private fun pause(force: Boolean = false) = runBlocking { standing.pause(force) }

    @Before fun setUp() {
        server = MockWebServer(); server.dispatcher = object : Dispatcher() {
            override fun dispatch(request: RecordedRequest): MockResponse {
                val fn = request.path!!.substringAfterLast('/'); calls += fn; hold?.let { arrived.countDown(); it.await() }
                val a = said[fn] ?: return MockResponse().setSocketPolicy(SocketPolicy.DISCONNECT_AFTER_REQUEST)
                return MockResponse().setResponseCode(if (a.contains("error_code")) 400 else 200).setHeader("Content-Type", "application/json").setBody(a)
            }
        }
        server.start()
        val api = SupabaseApi(server.url("/").toString().trimEnd('/'), "anon-test"); api.session = Session("t", "r", "user-1", "me@example.com", System.currentTimeMillis() / 1000 + 3600)
        standing = StandingRepository(api, KycRepository(api)) { clock }
    }
    @After fun tearDown() { server.shutdown() }

    @Test fun `read every thirty seconds at most, and at once when the application comes back`() {
        look(); look(); clock += 29_999; look(); assertEquals(1, asked("my_account_status")); clock += 1; look(); assertEquals(2, asked("my_account_status")); look(force = true); assertEquals(3, asked("my_account_status"))
    }
    @Test fun `a lost answer is asked again at the next page`() { said.remove("my_account_status"); look(); said["my_account_status"] = "\"RESTRICTED\""; look(); assertTrue(standing.state.value.restricted) }
    @Test fun `restricted, then no more`() { said["my_account_status"] = "\"RESTRICTED\""; assertFalse(look()); assertTrue(standing.state.value.restricted); said["my_account_status"] = "\"ACTIVE\""; look(force = true); assertFalse(standing.state.value.restricted) }
    @Test fun `closed when the server says so, or when it does not renew the session any more`() {
        said["my_account_status"] = "\"SUSPENDED\""; assertTrue(look()); assertEquals("nothing else is asked for a closed account", 0, asked("kyc_status"))
        said["my_account_status"] = """{"error_code":"user_banned","msg":"User is banned"}"""; assertTrue(look(force = true)); said["my_account_status"] = """{"error_code":"over_request_rate_limit","msg":"slow down"}"""; assertFalse(look(force = true))
    }
    @Test fun `nothing to prove - the identity is asked once`() { repeat(3) { look(force = true) }; assertEquals(1, asked("kyc_status")); assertEquals(null, standing.state.value.identity) }
    @Test fun `something to prove - followed until it is done`() {
        said["kyc_status"] = identity(true); repeat(2) { look(force = true) }; assertEquals(2, asked("kyc_status")); assertEquals(IdentityState.Open(false, null), standing.state.value.identity)
        said["kyc_status"] = identity(false, "VERIFIED"); look(force = true); assertEquals(null, standing.state.value.identity); look(force = true); assertEquals("not asked any more", 3, asked("kyc_status"))
    }
    @Test fun `the pause is asked every twenty seconds at most, and each time something is about to leave`() {
        val end = clock + 60_000; said["transfers_paused_until"] = "\"${Instant.ofEpochMilli(end)}\""
        assertEquals(end, pause()); clock += 19_999; assertEquals(end, pause()); assertEquals(1, asked("transfers_paused_until")); pause(force = true); assertEquals(2, asked("transfers_paused_until"))
        /* it ends at its hour, even when the server cannot be reached any more */
        said.remove("transfers_paused_until"); clock = end - 1; assertEquals(end, pause()); clock = end; assertEquals(0L, pause())
    }
    @Test fun `no pause`() = assertEquals(0L, pause())
    @Test fun `an answer that comes after the person left is not kept`() = runBlocking {
        said["my_account_status"] = "\"SUSPENDED\""; val gate = CountDownLatch(1); hold = gate
        val late = async(Dispatchers.IO) { standing.look() }; arrived.await(); standing.clear(); hold = null; gate.countDown()
        assertFalse("the next person is not signed out for the one before", late.await()); assertEquals(Standing(), standing.state.value)
    }
    @Test fun `the next person is asked for again`() { said["my_account_status"] = "\"RESTRICTED\""; said["kyc_status"] = identity(true); look(); standing.clear(); assertEquals(Standing(), standing.state.value); look(); assertEquals(2, asked("my_account_status")); assertEquals(2, asked("kyc_status")) }
}
