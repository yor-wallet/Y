package com.omwallet.app

import android.content.Context
import android.util.Log
import androidx.activity.ComponentActivity
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTextInput
import androidx.datastore.preferences.core.PreferenceDataStoreFactory
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.Until
import com.omwallet.core.data.OmDatabase
import com.omwallet.core.data.OmGraph
import com.omwallet.core.data.PrefsStore
import com.omwallet.core.design.OmTheme
import com.omwallet.core.network.MarketApi
import com.omwallet.core.network.OmJson
import com.omwallet.core.network.Session
import com.omwallet.core.network.SupabaseApi
import com.omwallet.core.security.MemorySecretStore
import com.omwallet.core.ui.R
import kotlinx.coroutines.runBlocking
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import java.util.UUID

/* ============================================================
   16.0.0 — THE USB KEY ON A REAL ANDROID, WITH A REAL USB STICK.
   Android recognises the stick, asks the person for the permission in its own window, the app writes the key file on it, reads it back, opens it,
   moves the money, and closes everything when the stick is pulled out. The stick is plugged and pulled by the computer: tools/android-stick.sh follows
   the « STICK » lines of the log. The server is the local test server (real signatures, no real account, no real money).
   ============================================================ */
@RunWith(AndroidJUnit4::class)
class RealStickTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()
    private val phone = UiDevice.getInstance(InstrumentationRegistry.getInstrumentation())
    private val backend = FakeBackend()
    private lateinit var server: MockWebServer
    private val ctx: Context get() = InstrumentationRegistry.getInstrumentation().targetContext
    private val password = "coffre-de-test-2026"

    @Before fun setUp() {
        server = MockWebServer().apply { dispatcher = backend; start() }
        val base = server.url("/").toString().trimEnd('/'); val api = SupabaseApi(base, "anon-test")
        val secrets = MemorySecretStore().apply { put("session", OmJson.encodeToString(Session.serializer(), Session("t-access", "t-refresh", "u-1", "amina@example.com", System.currentTimeMillis() / 1000 + 36_000))) }
        val prefs = PrefsStore(PreferenceDataStoreFactory.create { File(ctx.filesDir, "prefs-${UUID.randomUUID()}.preferences_pb") })
        val g = OmGraph(ctx.applicationContext, api, MarketApi(api.http, "$base/api/v3", "ws://127.0.0.1:9/none?streams="), secrets, OmDatabase.inMemory(ctx), prefs)
        OmGraph.install(g); AppPrefs.markNotifyAsked(ctx)
        runBlocking { g.auth.restore(); g.wallet.refresh("u-1") }
        ctx.contentResolver.persistedUriPermissions.forEach { runCatching { ctx.contentResolver.releasePersistableUriPermission(it.uri, 3) } }        /* as on a phone that has never seen this stick */
    }
    @After fun tearDown() { stick("unplug"); server.shutdown() }

    private fun stick(what: String) { Log.i("STICK", what) }
    private fun s(id: Int) = compose.activity.getString(id)
    private fun texts() = compose.onAllNodes(androidx.compose.ui.test.SemanticsMatcher("any") { true }, useUnmergedTree = true).fetchSemanticsNodes().flatMap { n -> if (SemanticsProperties.Text in n.config) n.config[SemanticsProperties.Text].map { it.text } else emptyList() }.joinToString(" | ")
    private fun waitFor(what: String, m: androidx.compose.ui.test.SemanticsMatcher, ms: Long = 180_000) =
        try { compose.waitUntil(ms) { runCatching { compose.onAllNodes(m, useUnmergedTree = true).fetchSemanticsNodes().isNotEmpty() }.getOrDefault(false) } }
        catch (e: Throwable) { shot("fail"); throw AssertionError("« $what » never came. On screen: " + runCatching { texts() }.getOrDefault("?"), e) }
    private fun waitTag(t: String) = waitFor(t, hasTestTag(t))
    private fun waitText(t: String) { waitFor(t, hasText(t, substring = true)); Log.i("STEP", t) }
    private fun reach(t: String) { waitTag(t); runCatching { compose.onNodeWithTag("uk_page").performScrollToNode(hasTestTag(t)) } }
    private fun tap(t: String) { reach(t); compose.onNodeWithTag(t).performClick(); compose.waitForIdle() }
    private fun put(t: String, v: String) { reach(t); compose.onNode(hasTestTag(t) and hasSetTextAction()).performTextInput(v); compose.waitForIdle() }
    private fun code() { waitText(s(R.string.pin_title)); "123456".forEach { compose.onAllNodesWithText(it.toString()).onLast().performClick() } }
    private fun shot(n: String) { runCatching { phone.takeScreenshot(File(ctx.getExternalFilesDir(null), "$n.png")) } }
    /* Android's own windows: « Use this folder », then « Allow » */
    private fun allow() {
        repeat(2) { i ->
            val b = phone.wait(Until.findObject(By.res("android", "button1").enabled(true)), 120_000) ?: throw AssertionError("Android's window $i did not open")
            shot("sys-$i"); Log.i("STEP", "Android: ${b.text}"); b.click(); phone.waitForIdle(3_000); Thread.sleep(1_500)
        }
    }

    @Test fun a_key_really_goes_on_the_stick_comes_back_and_moves_the_money() {
        stick("unplug")
        compose.setContent { OmTheme(reducedMotion = true) { OmRoot() } }
        waitTag("tab_account"); compose.onNodeWithTag("tab_account").performClick(); waitTag("more_list")
        compose.onNodeWithTag("more_list").performScrollToNode(hasTestTag("more_usb")); compose.onNodeWithTag("more_usb").performClick()
        waitTag("uk_new"); shot("1-hub"); tap("uk_new")
        put("uk_f_label", "Coffre"); put("uk_f_pw", password); put("uk_f_pw2", password); tap("uk_make")
        waitTag("uk_w_1"); shot("2-words")
        val words = (1..24).map { n -> compose.onNodeWithTag("uk_w_$n", useUnmergedTree = true).fetchSemanticsNode().config[SemanticsProperties.Text].joinToString("") { it.text } }
        tap("uk_noted"); waitTag("uk_check")
        (1..24).filter { compose.onAllNodes(hasTestTag("uk_c_$it")).fetchSemanticsNodes().isNotEmpty() }.forEach { put("uk_c_$it", words[it - 1]) }
        tap("uk_check"); code()
        waitText(s(R.string.uk_port_empty)); shot("3-empty-port")

        stick("plug"); waitTag("uk_allow"); shot("4-plugged")
        assertTrue("the memory card of the phone is not taken for the stick", compose.onAllNodes(androidx.compose.ui.test.hasText("SD card", substring = true), useUnmergedTree = true).fetchSemanticsNodes().isEmpty())
        tap("uk_allow"); allow()
        waitTag("uk_write"); shot("5-allowed"); tap("uk_write")
        waitTag("uk_to_load"); waitText(s(R.string.uk_unplug)); shot("6-written")
        assertTrue("the server saw a real signature made with what was read back from the stick", backend.usb.keys.single().proven)

        tap("uk_to_load"); waitTag("uk_coin_USDT"); compose.onNodeWithTag("uk_coin_USDT").performClick(); put("uk_amount", "40"); tap("uk_load_go"); code()
        waitTag("uk_finish"); shot("7-loaded"); assertEquals("40", backend.usb.keys.single().bal.getValue("USDT").toPlainString())
        tap("uk_finish")

        /* pulled out, plugged again: the phone remembers the permission, the key is there, and it opens with its password */
        waitTag("uk_use"); tap("uk_use"); stick("unplug"); waitText(s(R.string.uk_port_empty)); stick("plug")
        waitTag("uk_pass"); put("uk_pass", password); tap("uk_open"); waitTag("uk_restore"); shot("8-open")
        tap("uk_restore"); waitTag("uk_amount"); tap("uk_next"); waitTag("uk_slide"); shot("9-confirm")
        compose.onNodeWithTag("uk_slide").performSemanticsAction(SemanticsActions.OnClick); waitText(s(R.string.uk_restored)); shot("10-restored")
        assertEquals(0, backend.usb.keys.single().bal.getValue("USDT").signum()); assertEquals(1, backend.usb.moves)

        /* the stick is pulled out while the key is open: closed at once */
        tap("uk_done"); waitTag("uk_close"); stick("unplug"); waitText(s(R.string.uk_pulled)); shot("11-pulled")
        Log.i("STEP", "all done")
    }
}
