package com.omwallet.app

import android.content.ClipboardManager
import android.content.ContentProvider
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.database.Cursor
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.ParcelFileDescriptor
import android.provider.MediaStore
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToNode
import androidx.test.core.app.ApplicationProvider
import com.google.zxing.BinaryBitmap
import com.google.zxing.RGBLuminanceSource
import com.google.zxing.common.HybridBinarizer
import com.google.zxing.qrcode.QRCodeReader
import com.omwallet.core.ui.LocalNotices
import com.omwallet.core.ui.NoticeHost
import com.omwallet.core.ui.Notices
import com.omwallet.core.ui.dateTime
import com.omwallet.feature.assets.AssetDetailScreen
import com.omwallet.feature.dashboard.HomeActions
import com.omwallet.feature.dashboard.HomeScreen
import com.omwallet.feature.member.OperationScreen
import com.omwallet.feature.member.ReceiptScreen
import com.omwallet.feature.member.rising
import com.omwallet.feature.send.SendScreen
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File
import java.time.OffsetDateTime

/* what both the page of an operation and its receipt are tried with */
abstract class OperationTestBase : ScreenTestBase() {
    protected val app: Context get() = ApplicationProvider.getApplicationContext()
    protected val confirmed = dateTime(OffsetDateTime.parse(CONFIRMED_AT).toInstant().toEpochMilli())
    /* FileProvider keeps the folders of the first test for the whole run */
    @Before fun forgetFolders() { androidx.core.content.FileProvider::class.java.getDeclaredField("sCache").apply { isAccessible = true }.get(null).let { (it as MutableMap<*, *>).clear() } }

    protected fun operation(id: String, onReceipt: (String) -> Unit = {}) = inApp { OperationScreen(id, {}, onReceipt) }
    protected fun receipt(id: String) {
        val notices = Notices(); inApp { CompositionLocalProvider(LocalNotices provides notices) { Box(Modifier.fillMaxSize()) { ReceiptScreen(id) {}; NoticeHost() } } }; waitTag("rc_amount")
    }
    protected fun copied() = app.getSystemService(ClipboardManager::class.java).primaryClip?.getItemAt(0)?.text?.toString()
    protected fun decode(b: Bitmap): String { val px = IntArray(b.width * b.height); b.getPixels(px, 0, b.width, 0, 0, b.width, b.height); return QRCodeReader().decode(BinaryBitmap(HybridBinarizer(RGBLuminanceSource(b.width, b.height, px)))).text }
    /* the value of a line: the last words of its row */
    protected fun said(tag: String): String { val all = mutableListOf<String>(); fun walk(n: SemanticsNode) { if (SemanticsProperties.Text in n.config) all += n.config[SemanticsProperties.Text].map { it.text }; n.children.forEach(::walk) }; walk(compose.onNodeWithTag(tag, useUnmergedTree = true).fetchSemanticsNode()); return all.last() }
    /* a line drawn across the whole figure: one row of dark pixels from one end to the other */
    protected fun struck(tag: String): Boolean {
        val b = bitmap(); val r = compose.onNodeWithTag(tag, useUnmergedTree = true).fetchSemanticsNode().boundsInWindow; fun ink(x: Int, y: Int) = android.graphics.Color.luminance(b.getPixel(x, y)) < .45f
        return (r.top.toInt() until r.bottom.toInt()).any { y -> (r.left.toInt() until r.right.toInt()).count { ink(it, y) } > r.width * .8f }
    }
    /* an operation the list no longer carries, exactly as the server writes it */
    protected fun older(id: String, kind: String, meta: String, dir: String = "OUT", asset: String = "USDT", amount: String = "10", fee: String = "0", total: String = amount, status: String = "CONFIRMED", net: String = "tron", who: String? = null) {
        backend.more += """{"id":"$id","reference":"YOR-TX$id","kind":"$kind","direction":"$dir","asset":"$asset","network":"$net","amount":"$amount","fee":"$fee","total":"$total","status":"$status","note":null,"meta":$meta,"counterparty_yor_id":null,"counterparty_name":${who?.let { "\"$it\"" }},"created_at":"2026-11-02T08:15:00+00:00"}"""
    }
}

/* 16.0.0 — one operation, its own page and its receipt: what the server recorded, copied, scanned, shared, kept as an image. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class OperationTest : OperationTestBase() {
    @Test fun an_operation_opens_from_the_activity_with_all_that_is_known_of_it() {
        openFromMenu("more_activity"); waitText("Sa###K.", substring = true); compose.onAllNodes(hasText("Sa###K.", substring = true)).onLast().performClick(); waitTag("op_amount")
        assertEquals("−12.5 USDT", read("op_amount")); assertEquals("Sa###K.", read("op_party")); assertEquals("En cours", read("op_state"))
        assertEquals("Transfert crypto", said("op_type")); assertEquals("OM2210", said("op_member")); assertTrue("the private network, by its name", has("Réseau Amvora"))
        assertFalse("not confirmed: no time, no block", there("op_conf") || there("op_block") || there("op_print")); assertFalse("nobody else is named", has("Sara", substring = true) || has("administrateur", substring = true)); shot("60_operation")
        tapOn("op", "op_ref"); assertEquals("OMW-24A1", copied()); waitText("Référence copiée")
        compose.onNodeWithContentDescription("Retour").performClick(); until { !there("op_amount") }; assertTrue("back where one was", has("Historique CFA (archivé)"))
    }

    @Test fun it_opens_from_the_home_page_the_network_and_the_page_of_a_crypto() {
        val opened = mutableListOf<String>()
        inApp { HomeScreen(HomeActions({}, {}, {}, {}, {}, {}, {}, operation = { opened += it }), PaddingValues()) }
        waitTag("home_page"); compose.onNodeWithTag("home_page").performScrollToNode(hasText("Yus###f R.", substring = true)); compose.onAllNodes(hasText("Yus###f R.", substring = true)).onLast().performClick(); until { opened == listOf("tx-in") }
    }

    @Test fun from_the_network_the_page_opens_over_it() {
        openFromMenu("more_network"); waitTag("network"); tapOn("network", "net_op_tx-in"); waitTag("op_amount"); assertEquals("+0.002 BTC", read("op_amount"))
        tapOn("op", "op_receipt"); waitTag("rc_amount"); compose.onNodeWithContentDescription("Retour").performClick(); until { !there("rc_amount") }; waitTag("op_amount")
    }

    @Test fun from_the_page_of_a_crypto() {
        val opened = mutableListOf<String>(); inApp { AssetDetailScreen("BTC", {}, {}, {}, {}, { opened += it }) }
        waitText("Historique"); click("Historique"); waitText("Yus###f R.", substring = true); click("Yus###f R.", substring = true); until { opened == listOf("tx-in") }
    }

    @Test fun once_confirmed_it_shows_when_in_which_block_and_its_proof() {
        operation("tx-in"); waitTag("op_conf"); assertEquals(confirmed, said("op_conf")); assertEquals("Transfert confirmé", read("op_state"))
        show("op", "op_print"); assertEquals("37", said("op_block")); val digest = backend.net.blocks[37].ops.first { it.id == "tx-in" }.digest
        assertEquals(digest.take(6) + "…" + digest.takeLast(6), said("op_print")); shot("61_operation_confirmed"); assertFalse(there("op_changed"))
        tapOn("op", "op_print"); assertEquals("the whole of it", digest, copied()); tapOn("op", "op_block"); waitTag("block_hash"); assertEquals(backend.net.blocks[37].hash, read("block_hash"))
        assertEquals("one question is enough", 1, backend.called("my_transaction_detail"))
    }

    @Test fun an_operation_changed_after_the_fact_is_said_so() { backend.net.altered = "OMW-23F0"; operation("tx-in"); show("op", "op_changed") }

    @Test fun hidden_amounts_stay_hidden_here_too() {
        runBlocking { g.prefs.setHidden(true) }; operation("tx-wd"); waitTag("op_amount"); until { read("op_amount") == "••••••" }; show("op", "op_fee"); assertEquals("••••", said("op_fee")); assertFalse(has("0.1", substring = true) || has("0.002", substring = true))
        assertEquals("a withdrawal says where it stands", listOf(true, true, true), listOf("Soumis", "En cours", "Terminé").map { has(it) })
        tapOn("op", "op_addr"); assertEquals("0x52908400098527886E0F7030069857D2E4169EE7", copied())
    }

    @Test fun an_operation_older_than_the_list_is_asked_by_itself() {
        older("a1", "CRYPTO_SEND", """{"flow":"CRYPTO_WITHDRAWAL","address":"TKpaFAEHfUHxSuU3o6zVBaJzWnsEgLxVnb","networkFee":1,"tx_hash":"9f2c4a7e1b3d5f60718293a4b5c6d7e8f9012a3b4c5d6e7f8091a2b3c4d5e6f7"}""", amount = "20", fee = "1", total = "21", status = "COMPLETED")
        operation("a1"); waitTag("op_amount"); assertEquals("−20 USDT", read("op_amount")); show("op", "op_hash"); compose.onNodeWithTag("op_hash").performClick(); pause()
        assertEquals("https://tronscan.org/#/transaction/9f2c4a7e1b3d5f60718293a4b5c6d7e8f9012a3b4c5d6e7f8091a2b3c4d5e6f7", shadowOf(compose.activity).nextStartedActivity?.dataString)
    }

    @Test fun the_operation_of_somebody_else_does_not_exist_here() { operation("not-mine"); waitText("Reçu introuvable"); assertFalse(there("op_amount") || there("op_receipt")) }

    @Test fun without_an_answer_it_says_so_and_asks_again() {
        backend.detailOff = true; older("a2", "SIGNUP_BONUS", "{}", dir = "IN", asset = "OMR", amount = "1", who = "Live X Digitale"); operation("a2"); waitTag("op_retry"); assertFalse("an unknown answer is not « it does not exist »", has("Reçu introuvable"))
        backend.detailOff = false; compose.onNodeWithTag("op_retry").performClick(); waitTag("op_amount"); assertEquals("+1.000 OMR", read("op_amount")); assertEquals("the house, not a person", "Amvora", read("op_party"))
    }

    @Test fun a_problem_is_reported_with_its_reference() {
        operation("tx-send"); tapOn("op", "op_help"); val i = shadowOf(compose.activity).nextStartedActivity; assertNotNull(i); assertEquals(Intent.ACTION_SENDTO, i.action); assertEquals("mailto", i.data!!.scheme)
        assertTrue(Uri.decode(i.dataString), Uri.decode(i.dataString).contains("OMW-24A1"))
    }
}

/* 16.0.0 — its receipt: read, scanned, shared, kept as a picture, and final before one's eyes. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class ReceiptPageTest : OperationTestBase() {
    @Test fun the_receipt_of_what_was_received_and_its_code() {
        receipt("tx-in"); assertEquals("Fonds reçus", read("rc_title")); assertFalse(struck("rc_amount")); assertEquals("+0.00200", read("rc_amount")); assertEquals("BTC", read("rc_asset")); assertEquals("Transfert crypto", read("rc_Type"))
        assertEquals(listOf("rc_Type", "rc_Date", "rc_Source"), listOf("rc_Type", "rc_Date", "rc_Source", "rc_Fee", "rc_Recipient", "rc_Reason").filter { there(it) }); assertEquals("Yus###f R.", read("rc_Source"))
        assertEquals("https://y.amvora.workers.dev/#/receipt/OMW-23F0", readQr("rc_qr")); shot("62_receipt")
        assertFalse("a receipt carries no balance", has("0.0123", substring = true) || has("Disponible", substring = true)); assertFalse("no reference line, no steps, no state chip", has("Référence") || has("Soumis") || has("En cours"))
    }

    @Test fun the_receipt_of_an_exchange_shows_both_sides() {
        older("b1", "CRYPTO_SWAP", """{"confirm":"AUTO","swap":{"from_asset":"USDT","from_amount":2384.1,"to_asset":"BTC","to_amount":0.02512,"price":0.00001053648756,"usd_value":2384.1}}""", amount = "2384.1")
        receipt("b1"); assertEquals("Échange confirmé", read("rc_title")); assertEquals("+0.02512", read("rc_amount")); assertEquals("2,384.10 USDT", read("rc_pay")); assertEquals("0.02512 BTC", read("rc_get")); assertTrue(has("$2,384.10", substring = true))
        show("receipt", "rc_Fee"); assertEquals("Gratuit · 0 %", read("rc_Fee")); assertTrue(read("rc_Price"), read("rc_Price").contains("1 BTC = 94,908.29 USDT")); shot("63_receipt_swap")
    }

    @Test fun a_refusal_is_struck_through_and_says_why() {
        backend.sendStatus = "REJECTED"; backend.refusal = "Compte du destinataire bloqué"
        receipt("tx-send"); waitText("Envoi échoué"); assertTrue("it did not leave", struck("rc_amount")); show("receipt", "rc_Reason"); assertEquals("Compte du destinataire bloqué", read("rc_Reason")); shot("64_receipt_refused")
    }

    @Test fun a_receipt_still_on_its_way_becomes_final_before_ones_eyes() {
        receipt("tx-send"); assertEquals("Envoi en cours", read("rc_title")); shot("65_receipt_wait"); val asked = backend.called("my_transactions")
        backend.sendStatus = "CONFIRMED"; until(20_000) { idle(4_000); read("rc_title") == "Envoi confirmé" }; until { backend.called("my_transactions") > asked }; val then = backend.called("my_transactions")
        idle(60_000); assertEquals("once final, nothing is asked any more", then, backend.called("my_transactions"))
    }

    @Test fun it_is_shared_as_an_image_and_a_text() {
        receipt("tx-in"); tapOn("receipt", "rc_share"); until { shadowOf(compose.activity).peekNextStartedActivity() != null }; val chooser = shadowOf(compose.activity).nextStartedActivity; assertEquals(Intent.ACTION_CHOOSER, chooser.action)
        @Suppress("DEPRECATION") val i = chooser.getParcelableExtra<Intent>(Intent.EXTRA_INTENT)!!; assertEquals("image/png", i.type); assertTrue(i.flags and Intent.FLAG_GRANT_READ_URI_PERMISSION != 0)
        val text = i.getStringExtra(Intent.EXTRA_TEXT)!!; listOf("Fonds reçus", "+0.00200 BTC", "OMW-23F0").forEach { assertTrue(text, text.contains(it)) }; assertFalse(text, text.contains("Yusuf"))
        @Suppress("DEPRECATION") val uri = i.getParcelableExtra<Uri>(Intent.EXTRA_STREAM)!!; assertEquals("content", uri.scheme); val image = app.contentResolver.openInputStream(uri)!!.use { BitmapFactory.decodeStream(it) }
        assertEquals(1080, image.width); assertTrue(image.height > 1000); assertEquals("the image proves itself too", "https://y.amvora.workers.dev/#/receipt/OMW-23F0", decode(image))
        File("build/screenshots/api33-fr").mkdirs(); File("build/screenshots/api33-fr/66_receipt_image.png").outputStream().use { image.compress(Bitmap.CompressFormat.PNG, 100, it) }
        /* one image at a time stays on the phone, and none after signing out */
        val folder = File(app.cacheDir, "receipts"); assertEquals(1, folder.list()!!.size); tapOn("receipt", "rc_share"); until { shadowOf(compose.activity).peekNextStartedActivity() != null }; assertEquals(1, folder.list()!!.size)
        runBlocking { g.auth.signOut() }; assertTrue(folder.list().isNullOrEmpty())
    }

    /* the photos of the phone, as Android keeps them */
    class Photos : ContentProvider() {
        val rows = linkedMapOf<Uri, ContentValues>(); val files = mutableMapOf<Uri, File>(); var full = false; var refuse = false
        override fun onCreate() = true
        override fun insert(uri: Uri, values: ContentValues?): Uri? { if (refuse) return null; val u = Uri.parse("content://media/external/images/media/${rows.size + 1}"); rows[u] = ContentValues(values); files[u] = File.createTempFile("photo", ".png"); return u }
        override fun update(uri: Uri, values: ContentValues?, selection: String?, args: Array<out String>?): Int { rows[uri]!!.putAll(values); return 1 }
        override fun delete(uri: Uri, selection: String?, args: Array<out String>?): Int { files.remove(uri); return if (rows.remove(uri) != null) 1 else 0 }
        override fun openFile(uri: Uri, mode: String): ParcelFileDescriptor { if (full) return ParcelFileDescriptor.open(File("/dev/full"), ParcelFileDescriptor.MODE_WRITE_ONLY); return ParcelFileDescriptor.open(files[uri], ParcelFileDescriptor.MODE_READ_WRITE or ParcelFileDescriptor.MODE_TRUNCATE) }
        override fun query(uri: Uri, p: Array<out String>?, s: String?, a: Array<out String>?, o: String?): Cursor? = null
        override fun getType(uri: Uri) = "image/png"
    }

    @Test fun it_is_kept_among_the_photos() {
        val photos = Robolectric.buildContentProvider(Photos::class.java).create("media").get()
        receipt("tx-in"); tapOn("receipt", "rc_download"); waitText("Image du reçu téléchargée"); val (uri, v) = photos.rows.entries.single()
        assertEquals("recu-OMW-23F0.png", v.getAsString(MediaStore.Images.Media.DISPLAY_NAME)); assertEquals("image/png", v.getAsString(MediaStore.Images.Media.MIME_TYPE)); assertEquals("finished: visible to the other apps", 0, v.getAsInteger(MediaStore.Images.Media.IS_PENDING))
        assertEquals("https://y.amvora.workers.dev/#/receipt/OMW-23F0", decode(BitmapFactory.decodeFile(photos.files[uri]!!.path)))
    }

    @Test fun a_phone_without_room_says_so_and_keeps_no_empty_photo() {
        val photos = Robolectric.buildContentProvider(Photos::class.java).create("media").get(); photos.full = true
        receipt("tx-in"); tapOn("receipt", "rc_download"); waitText("L’image n’a pas pu être enregistrée."); assertFalse(has("Image du reçu téléchargée")); assertTrue(photos.rows.isEmpty())
        photos.refuse = true; tapOn("receipt", "rc_download"); waitText("L’image n’a pas pu être enregistrée.")
    }

    @Test fun the_end_of_a_send_leads_to_its_receipt() {
        val asked = mutableListOf<String>(); inApp { SendScreen("USDT", {}, {}, { asked += it }) }; writeIn("send", "send_to", "sara@example.com"); idle(600); waitText("Sa###K.", substring = true)
        writeIn("send", "send_amount", "5"); tapOn("send", "send_go"); waitText("Vérifiez votre envoi"); compose.onNodeWithTag("send_confirm").performClick(); code(); waitCall("transfer_crypto"); waitText("Transfert confirmé")
        tapOn("send", "send_receipt"); assertEquals(listOf("tx-new"), asked)
    }

    @Test fun a_withdrawal_carries_its_whole_address_to_copy() {
        receipt("tx-wd"); assertEquals("Retrait en vérification", read("rc_title")); show("receipt", "rc_To"); assertEquals("0x5290…9EE7", read("rc_To")); tapOn("receipt", "rc_copy_To"); assertEquals("0x52908400098527886E0F7030069857D2E4169EE7", copied())
        assertEquals("0.0020 ETH", read("rc_NetFee")); assertEquals("0.1020 ETH", read("rc_Total")); assertFalse("no proof before the end", there("rc_Hash")); shot("67_receipt_withdrawal")
    }

    @Test fun the_figures_count_up_to_exactly_the_final_one() {
        assertEquals("2,384.10", rising("2,384.10", 1f)); assertEquals("0.00", rising("2,384.10", 0f)); assertEquals("1,192.05", rising("2,384.10", .5f)); assertEquals("0", rising("250", 0f)); assertEquals("not a figure: left as it is", "abc", rising("abc", .4f))
        for (i in 0..100) { val v = rising("0.02512", i / 100f); assertEquals(v, 7, v.length); assertTrue(v, v.toBigDecimal() <= "0.02512".toBigDecimal()) }
    }
}
