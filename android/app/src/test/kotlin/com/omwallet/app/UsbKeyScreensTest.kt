package com.omwallet.app

import android.content.Intent
import android.net.Uri
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTextInput
import com.omwallet.core.design.OmTheme
import com.omwallet.core.security.UsbKey
import com.omwallet.core.security.UsbKeyFile
import com.omwallet.feature.usbkey.Drive
import com.omwallet.feature.usbkey.DriveError
import com.omwallet.feature.usbkey.FoundKey
import com.omwallet.feature.usbkey.KeyStorage
import com.omwallet.feature.usbkey.LocalKeyStorage
import com.omwallet.feature.usbkey.Port
import com.omwallet.feature.usbkey.Written
import kotlinx.coroutines.flow.MutableStateFlow
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.math.BigDecimal

/* a USB stick in memory: plugged, pulled out, full or lying, as the test wants */
class FakeStick : KeyStorage {
    private val drive = Drive("77A8-1022", "Clé USB", writable = true, usb = true, tree = Uri.parse("content://stick/tree/77A8-1022%3A"))
    override val port = MutableStateFlow<Port>(Port.Empty)
    val files = linkedMapOf<String, String>()
    @Volatile var fail: String? = null
    fun plug(open: Boolean = true) { port.value = Port.Ready(if (open) drive else drive.copy(tree = null)) }
    fun pull() { port.value = Port.Empty }
    private fun uri(n: String) = Uri.parse("content://stick/$n")
    override fun accessIntent(d: Drive) = Intent("test.access")
    override fun accessGiven(d: Drive, uri: Uri) = true
    override suspend fun keysOn(d: Drive) = files.mapNotNull { (n, t) -> UsbKeyFile.read(t)?.let { FoundKey(uri(n), n, it) } }
    override suspend fun write(d: Drive, name: String, text: String, onProgress: (Float) -> Unit): Written { fail?.let { throw DriveError(it) }; files[name] = text; onProgress(1f); return Written(uri(name), name, 1_000_000) }
    override suspend fun writeTo(uri: Uri, text: String, onProgress: (Float) -> Unit): Written = error("not used")
    override suspend fun read(uri: Uri): UsbKeyFile? { if (port.value !is Port.Ready) throw DriveError("not_found"); return files[uri.lastPathSegment]?.let(UsbKeyFile::read) }
}

/* 16.0.0 — the USB key, from the plug to the money, on the real screens, with a server that checks the real signature. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
open class UsbKeyScreensTest : ScreenTestBase() {
    protected val stick = FakeStick()
    protected val words = ("abandon ".repeat(23) + "art").split(" ")
    protected val password = "clé-du-coffre"

    protected fun openApp() {
        compose.setContent { OmTheme(reducedMotion = true) { CompositionLocalProvider(LocalKeyStorage provides stick) { OmRoot() } } }
        waitTag("tab_account"); compose.onNodeWithTag("tab_account").performClick()
        compose.waitUntil(10_000) { compose.onAllNodes(hasTestTag("more_list")).fetchSemanticsNodes().isNotEmpty() }
        compose.onNodeWithTag("more_list").performScrollToNode(hasTestTag("more_usb")); compose.onNodeWithTag("more_usb").performClick()
    }
    protected fun waitTag(t: String) = compose.waitUntil(20_000) { compose.onAllNodes(hasTestTag(t), useUnmergedTree = true).fetchSemanticsNodes().isNotEmpty() }
    protected fun tap(tag: String) { waitTag(tag); runCatching { compose.onNodeWithTag("uk_page").performScrollToNode(hasTestTag(tag)) }; compose.onNodeWithTag(tag).performClick(); compose.waitForIdle() }
    protected fun put(tag: String, text: String) { waitTag(tag); runCatching { compose.onNodeWithTag("uk_page").performScrollToNode(hasTestTag(tag)) }; compose.onNode(hasTestTag(tag) and hasSetTextAction()).performTextInput(text); compose.waitForIdle() }
    protected fun slide() { waitTag("uk_slide"); compose.onNodeWithTag("uk_slide").performSemanticsAction(SemanticsActions.OnClick); compose.waitForIdle() }
    protected fun code() { waitText("Saisissez votre code"); "123456".forEach { click(it.toString()) } }
    /* a key already on the stick, known by the server, with money on it */
    protected fun readyKey(amount: String = "40") {
        val k = UsbKey.fromWords(words); val f = UsbKeyFile.seal(words, password, k.publicKey, "Coffre", iterations = 200_000)
        stick.files[f.fileName] = f.html(UsbKeyFile.Texts.EMPTY)
        backend.usb.keys += FakeUsb.K("k-1", "Coffre", k.publicKey).apply { proven = true; bal["USDT"] = BigDecimal(amount); bal["BTC"] = BigDecimal("0.0021") }
    }

    @Test fun the_owner_creates_a_key_writes_it_on_the_stick_and_it_is_read_back_before_it_can_hold_money() {
        openApp()
        waitText("Aucune clé pour le moment."); shot("50_usb_hub_empty")
        tap("uk_new")
        put("uk_f_label", "Coffre"); put("uk_f_pw", "court"); put("uk_f_pw2", "court"); tap("uk_make")
        waitText("Mot de passe trop court (8 caractères au moins).")
        put("uk_f_pw", "-et-plus-long"); put("uk_f_pw2", "-et-plus-lonG"); tap("uk_make"); waitText("Les deux mots de passe sont différents.")
        compose.onNode(hasTestTag("uk_f_pw2") and hasSetTextAction()).performSemanticsAction(SemanticsActions.SetText) { it(androidx.compose.ui.text.AnnotatedString("court-et-plus-long")) }
        tap("uk_make")
        waitText("Vos 24 mots"); shot("51_usb_words")
        val shown = (1..24).map { n -> compose.onNodeWithTag("uk_w_$n", useUnmergedTree = true).fetchSemanticsNode().config[androidx.compose.ui.semantics.SemanticsProperties.Text].joinToString("") { it.text } }
        assertTrue("24 valid words", UsbKey.validWords(shown))
        tap("uk_noted")
        val asked = (1..24).filter { compose.onAllNodes(hasTestTag("uk_c_$it")).fetchSemanticsNodes().isNotEmpty() }
        assertEquals(3, asked.size)
        asked.forEach { put("uk_c_$it", if (it == asked[1]) "zoo" else shown[it - 1]) }
        if (shown[asked[1] - 1] != "zoo") { tap("uk_check"); waitText("Ce n’est pas le bon mot.", substring = true); shot("52_usb_check") }
        compose.onNode(hasTestTag("uk_c_${asked[1]}") and hasSetTextAction()).performSemanticsAction(SemanticsActions.SetText) { it(androidx.compose.ui.text.AnnotatedString(shown[asked[1] - 1])) }
        tap("uk_check"); code()
        waitText("Branchez la clé USB"); assertEquals("only the public key left the phone", UsbKey.fromWords(shown).publicKey, backend.usb.keys.single().pub); shot("53_usb_plug")
        assertFalse(backend.calls.any { (_, b) -> shown.take(3).all { w -> b.contains("\"$w\"") } || b.contains("court-et-plus-long") })
        stick.plug(); waitText("Clé USB branchée"); shot("54_usb_plugged")
        stick.fail = "full"; tap("uk_write"); waitText("Plus de place sur la clé USB."); assertFalse(backend.usb.keys.single().proven)
        stick.fail = null; tap("uk_write")
        waitText("Clé prête"); waitText("Vous pouvez retirer la clé USB."); shot("55_usb_ready")
        assertTrue("read back from the stick and signed", backend.usb.keys.single().proven)
        val file = UsbKeyFile.read(stick.files.values.single())!!; assertEquals(shown, file.open("court-et-plus-long")!!.words)
        /* and straight on to the money */
        tap("uk_to_load"); waitText("Charger la clé"); put("uk_amount", "999999"); tap("uk_load_go"); waitText("Le montant dépasse ce qui est disponible.")
        tap("uk_max"); shot("56_usb_load"); tap("uk_load_go"); code()
        waitText("sont sur la clé", substring = true); shot("57_usb_loaded")
        assertEquals(1, backend.usb.keys.single().bal.size)
    }

    @Test fun a_key_on_the_stick_opens_with_its_password_and_gives_the_money_back() {
        readyKey(); stick.plug(); openApp()
        tap("uk_use"); waitText("Coffre"); tap("uk_file_0"); put("uk_pass", "mauvais-mot"); tap("uk_open"); waitText("Mot de passe incorrect ou fichier abîmé.")
        compose.onNode(hasTestTag("uk_pass") and hasSetTextAction()).performSemanticsAction(SemanticsActions.SetText) { it(androidx.compose.ui.text.AnnotatedString(password)) }
        shot("58_usb_open"); tap("uk_open")
        waitText("Sur la clé"); waitText("Restaurer sur mon compte"); shot("59_usb_home")
        tap("uk_restore"); waitText("Montant"); shot("60_usb_restore"); tap("uk_next"); waitTag("uk_slide"); shot("61_usb_confirm")
        slide(); waitText("Restauré sur votre compte"); shot("62_usb_restored")
        assertEquals(0, backend.usb.keys.single().bal.getValue("USDT").signum()); assertEquals(1, backend.usb.moves)
    }

    @Test fun a_lost_answer_never_moves_the_money_twice() {
        readyKey(); stick.plug(); openApp(); tap("uk_use"); tap("uk_file_0"); put("uk_pass", password); tap("uk_open"); waitText("Sur la clé")
        tap("uk_restore"); tap("uk_next"); backend.usb.loseAnswers = 1
        slide(); waitText("Pas de réponse du serveur", substring = true); assertEquals(1, backend.usb.moves)
        slide(); waitText("Restauré sur votre compte"); assertEquals("the server replayed its answer", 1, backend.usb.moves)
    }

    @Test fun money_goes_to_a_member_found_by_their_code_under_a_masked_name() {
        readyKey(); stick.plug(); openApp(); tap("uk_use"); tap("uk_file_0"); put("uk_pass", password); tap("uk_open")
        tap("uk_send"); put("uk_to", "FRD-ABC123"); idle(500); put("uk_amount", "12.5")
        waitText("Sar###lfan", substring = true); assertFalse(has("Khalfan", substring = true)); shot("63_usb_send")
        tap("uk_next"); waitText("FRD-ABC123", substring = true); slide(); waitText("Envoyé depuis la clé")
        assertEquals("27.5", backend.usb.keys.single().bal.getValue("USDT").toPlainString())
    }

    @Test fun pulling_the_stick_out_closes_the_key() {
        readyKey(); stick.plug(); openApp(); tap("uk_use"); tap("uk_file_0"); put("uk_pass", password); tap("uk_open"); waitText("Sur la clé")
        stick.pull()
        waitText("Clé USB retirée : elle a été refermée."); assertFalse(has("Restaurer sur mon compte"))
    }

    @Test fun the_24_words_open_the_key_without_any_stick() {
        readyKey(); openApp(); tap("uk_use"); click("24 mots"); put("uk_words", words.dropLast(1).joinToString(" ")); tap("uk_open"); waitText("Ces mots ne forment pas une clé valide", substring = true)
        compose.onNode(hasTestTag("uk_words") and hasSetTextAction()).performSemanticsAction(SemanticsActions.SetText) { it(androidx.compose.ui.text.AnnotatedString(words.joinToString(" "))) }
        tap("uk_open"); waitText("Sur la clé"); waitText("0.0021", substring = true)
    }

    @Test fun a_member_who_is_not_the_owner_can_use_a_key_but_not_create_one() {
        backend.usb.owner = false; openApp()
        waitTag("uk_use"); assertTrue(compose.onAllNodes(hasTestTag("uk_new")).fetchSemanticsNodes().isEmpty())
    }

    @Test fun a_stick_the_phone_has_not_allowed_yet_asks_for_it_first() {
        stick.plug(open = false); openApp(); tap("uk_use"); waitText("Autoriser la clé USB")
        assertNotNull(compose.onNodeWithTag("uk_allow").fetchSemanticsNode()); compose.onNodeWithTag("uk_open").assertIsNotEnabled()
    }
}

/* the same way in Arabic, right to left, in the dark */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "ar-rOM-ldrtl-w411dp-h891dp-night-xxhdpi", application = android.app.Application::class)
class UsbKeyScreensArTest : ScreenTestBase() {
    @Test fun the_hub_and_the_opening_in_arabic() {
        val stick = FakeStick(); val words = ("abandon ".repeat(23) + "art").split(" ")
        val k = UsbKey.fromWords(words); val f = UsbKeyFile.seal(words, "clé-du-coffre", k.publicKey, "الخزنة", iterations = 200_000); stick.files[f.fileName] = f.html(UsbKeyFile.Texts.EMPTY)
        backend.usb.keys += FakeUsb.K("k-1", "الخزنة", k.publicKey).apply { proven = true; bal["USDT"] = BigDecimal("40") }
        stick.plug()
        compose.setContent { OmTheme(reducedMotion = true) { CompositionLocalProvider(LocalKeyStorage provides stick) { OmRoot() } } }
        compose.waitUntil(20_000) { compose.onAllNodes(hasTestTag("tab_account")).fetchSemanticsNodes().isNotEmpty() }
        compose.onNodeWithTag("tab_account").performClick(); idle(500)
        compose.onNodeWithTag("more_list").performScrollToNode(hasTestTag("more_usb")); compose.onNodeWithTag("more_usb").performClick()
        waitText("مفاتيحي"); shot("50_usb_hub"); compose.onNodeWithTag("uk_use").performClick(); waitText("الخزنة"); shot("58_usb_open")
        compose.onNodeWithTag("uk_page").performScrollToNode(hasTestTag("uk_file_0")); compose.onNodeWithTag("uk_file_0").performClick()
        compose.onNodeWithTag("uk_page").performScrollToNode(hasTestTag("uk_pass")); compose.onNode(hasTestTag("uk_pass") and hasSetTextAction()).performTextInput("clé-du-coffre")
        compose.onNodeWithTag("uk_page").performScrollToNode(hasTestTag("uk_open")); compose.onNodeWithTag("uk_open").performClick()
        waitText("على المفتاح"); shot("59_usb_home")
    }
}
