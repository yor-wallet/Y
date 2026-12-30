package com.omwallet.app

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.ExifInterface
import android.net.Uri
import androidx.activity.result.ActivityResultRegistry
import androidx.activity.result.ActivityResultRegistryOwner
import androidx.activity.result.contract.ActivityResultContract
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.core.app.ActivityOptionsCompat
import androidx.test.core.app.ApplicationProvider
import com.omwallet.feature.member.CameraSession
import com.omwallet.feature.member.CameraSource
import com.omwallet.feature.member.Grey
import com.omwallet.feature.member.Photos
import com.omwallet.feature.member.Steady
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File
import java.time.Instant
import java.time.temporal.ChronoUnit

private val app get() = ApplicationProvider.getApplicationContext<Context>()
/* a photo as a phone makes it: large, lying on its side, with the place where it was taken written inside */
private fun phonePhoto(w: Int = 2400, h: Int = 1800, turned: Boolean = true): File {
    val f = File(app.cacheDir, "phone-${System.nanoTime()}.jpg"); val b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888); b.eraseColor(0xFF9DB4E8.toInt())
    val c = android.graphics.Canvas(b); val ink = android.graphics.Paint().apply { color = 0xFF1B2F7A.toInt() }
    c.drawCircle(w * .25f, h * .4f, h * .16f, ink); for (i in 0..5) c.drawRect(w * .5f, h * (.25f + .09f * i), w * (.86f - .05f * (i % 3)), h * (.29f + .09f * i), ink)
    f.outputStream().use { b.compress(Bitmap.CompressFormat.JPEG, 90, it) }
    ExifInterface(f.path).apply {
        if (turned) setAttribute(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_ROTATE_90.toString())
        setAttribute(ExifInterface.TAG_GPS_LATITUDE, "23/1,35/1,0/1"); setAttribute(ExifInterface.TAG_GPS_LATITUDE_REF, "N"); setAttribute(ExifInterface.TAG_GPS_LONGITUDE, "58/1,24/1,0/1"); setAttribute(ExifInterface.TAG_GPS_LONGITUDE_REF, "E"); saveAttributes()
    }
    return f
}

/* the camera of the phone, played: it shows what the test puts in front of it, and writes what a real one writes */
class FakeCamera : CameraSource {
    val opened = mutableListOf<String>(); var working = true; var filmed: Int = 0; var stopped = false
    private var see: ((Grey) -> Unit)? = null; private var shot = 0
    /* a page of text, sharp, held at [x]; [blur]: nothing readable on it */
    fun show(x: Int = 0, blur: Boolean = false) { val w = 160; val h = 120; see?.invoke(Grey(w, h, ByteArray(w * h) { i -> val c = i % w + x; val l = i / w; (if (blur) 128 else if (l % 8 < 3 && (c / 3 + l) % 5 < 3) 30 else 220).toByte() })) }
    @Composable override fun View(face: Boolean, modifier: Modifier, onFrame: (Grey) -> Unit, onOpen: (CameraSession?) -> Unit) {
        DisposableEffect(face) {
            opened += if (face) "face" else "document"; see = onFrame
            onOpen(if (!working) null else object : CameraSession {
                override suspend fun photo(to: File): Boolean { shot++; phonePhoto().copyTo(to, overwrite = true); return true }
                override suspend fun film(to: File, seconds: Int, left: (Int) -> Unit): Boolean = try { for (n in seconds downTo 1) { left(n); delay(1_000) }; filmed = seconds; to.writeBytes(ByteArray(4_096) { 7 }); true } catch (e: CancellationException) { stopped = true; throw e }
            })
            onDispose { see = null }
        }
        Box(modifier.background(Color(0xFF6C7A99)))
    }
}

/* a phone whose camera is played: a document held in front of it, a face filmed */
abstract class CameraTestBase : ScreenTestBase() {
    override val camera = FakeCamera()
    protected val asked = mutableListOf<String>(); protected var allow = true
    override val phone = object : ActivityResultRegistryOwner {
        override val activityResultRegistry = object : ActivityResultRegistry() {
            override fun <I, O> onLaunch(requestCode: Int, contract: ActivityResultContract<I, O>, input: I, options: ActivityOptionsCompat?) {
                asked += contract.javaClass.simpleName
                if (contract is ActivityResultContracts.RequestPermission) { if (allow) shadowOf(app as android.app.Application).grantPermissions(android.Manifest.permission.CAMERA); dispatchResult(requestCode, allow) }
            }
        }
    }
    protected fun opened(kind: String) { tapOn("identity", "photo_$kind"); waitTag("capture") }
    protected fun shoot(kind: String) { opened(kind); compose.onNodeWithTag("capture_go").performClick(); waitTag("photo_${kind}_ok") }
    protected fun film() { opened("selfie"); compose.onNodeWithTag("capture_go").performClick(); until { compose.mainClock.advanceTimeBy(500); there("photo_selfie_ok") } }
    protected fun left() = File(app.cacheDir, "identity").listFiles().orEmpty().toList()
}

/* 16.0.0 — identity, as on the site since 20.1.1.91: the document is scanned by the camera (taken by itself once it is sharp and still), the face is filmed, nothing comes from the gallery;
   the photos leave the phone lighter and stripped of everything else, then one request. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class IdentityTest : CameraTestBase() {
    private fun open() = openFromMenu("more_identity")

    @Test fun the_document_is_scanned_the_face_is_filmed_and_nothing_stays_on_the_phone() {
        open(); waitText("Scannez votre pièce et filmez votre visage"); shot("47_identity")
        tapOn("identity", "id_send"); waitText("Ajoutez les trois photos."); assertTrue(backend.kyc.photos.isEmpty())
        opened("front"); waitText("Placez toute la pièce dans le cadre", substring = true); shot("48_capture_document")
        repeat(4) { camera.show(x = it * 7) }; repeat(9) { camera.show(blur = true) }; idle(200); assertTrue("moving, or without anything readable: not taken", there("capture"))
        repeat(7) { camera.show() }; waitTag("photo_front_ok"); assertFalse("taken by itself", there("capture"))
        shoot("back"); opened("selfie"); waitText("Placez votre visage dans l’ovale", substring = true); assertEquals("nothing is filmed before the person starts", 0, camera.filmed)
        compose.mainClock.autoAdvance = false; compose.onNodeWithTag("capture_go").performClick(); compose.mainClock.advanceTimeBy(2_300); assertEquals("Enregistrement 4", read("capture_go_text")); shot("49_capture_face"); compose.mainClock.autoAdvance = true
        until { compose.mainClock.advanceTimeBy(500); there("photo_selfie_ok") }; assertEquals(6, camera.filmed); assertEquals(listOf("document", "document", "face"), camera.opened)
        assertTrue(!has("Ajoutez les trois photos.")); shot("50_identity_ready")
        tapOn("identity", "id_send"); waitText("Documents reçus"); shot("51_identity_sent")

        val p = backend.kyc.photos; assertEquals(3, p.size); assertEquals(listOf(p.map { it.path }), backend.kyc.sent)
        assertEquals(listOf("front", "back", "selfie"), p.map { it.path.removePrefix("u-1/").substringBefore('-') })
        p.take(2).forEach { x ->
            assertEquals("image/jpeg", x.type); assertTrue(x.path, x.path.endsWith(".jpg")); val b = BitmapFactory.decodeByteArray(x.bytes, 0, x.bytes.size)
            assertEquals("upright, at most 1600 px", 1200 to 1600, b.width to b.height)
            val e = ExifInterface(x.bytes.inputStream()); assertNull("the place never leaves the phone", e.getAttribute(ExifInterface.TAG_GPS_LATITUDE))
        }
        assertEquals("video/mp4", p[2].type); assertTrue(p[2].path, p[2].path.endsWith(".mp4")); assertEquals(4_096, p[2].bytes.size)
        assertEquals("the camera, once; never the gallery nor another application", listOf("RequestPermission"), asked)
        assertEquals("the photos are wiped from the phone", emptyList<File>(), left())
    }
    @Test fun what_already_arrived_is_not_sent_twice() {
        backend.kyc.lose = "back"
        open(); shoot("front"); shoot("back"); film()
        tapOn("identity", "id_send"); waitText("Une photo n’a pas pu être envoyée. Vérifiez votre connexion et réessayez."); assertTrue(backend.kyc.sent.isEmpty())
        tapOn("identity", "id_send"); waitText("Documents reçus"); assertEquals("each photo once", 3, backend.kyc.photos.size)
    }
    @Test fun without_the_camera_the_page_says_so_and_asks_again() {
        allow = false; open(); opened("front"); waitText("La caméra ne peut pas être utilisée", substring = true); assertTrue("no camera is opened without a yes", camera.opened.isEmpty()); assertFalse("nothing to press that would do nothing", there("capture_go")); shot("52_capture_refused")
        assertEquals("the button is on one line", 1, lines("capture_allow_text")); assertEquals(1, lines("capture_close_text")); assertTrue("the empty place says what is missing", there("capture_off"))
        allow = true; compose.onNodeWithTag("capture_allow").performClick(); waitTag("capture_go"); assertEquals(1, lines("capture_go_text")); assertFalse(there("capture_off")); assertEquals(listOf("document"), camera.opened)
    }
    @Test fun a_camera_that_does_not_open_is_said() { camera.working = false; open(); opened("back"); waitText("La caméra ne peut pas être utilisée", substring = true); compose.onNodeWithTag("capture_close").performClick(); pause(); assertFalse(there("capture")); assertFalse(there("photo_back_ok")) }
    @Test fun the_back_gesture_closes_the_camera_first_then_the_page() {
        open(); shoot("front"); assertEquals(1, left().size); opened("selfie"); compose.mainClock.autoAdvance = false; compose.onNodeWithTag("capture_go").performClick(); compose.mainClock.advanceTimeBy(1_500)
        fun back() = compose.activityRule.scenario.onActivity { it.onBackPressedDispatcher.onBackPressed() }
        back(); compose.mainClock.autoAdvance = true; until { !there("capture") }; assertTrue("the film is stopped", camera.stopped); assertTrue("still on the page, nothing filmed", there("photo_front_ok") && !there("photo_selfie_ok"))
        back(); until { left().isEmpty() }
    }
    @Test fun the_server_decides_what_the_page_says() {
        backend.kyc.last = "REJECTED"; backend.kyc.reason = "Photo floue"
        open(); waitText("Votre dernière vérification n’a pas été acceptée", substring = true); assertTrue(has("Photo floue", substring = true)); assertTrue("one can send new ones", there("photo_front"))
    }
    @Test fun a_verified_person_sees_it_and_nothing_to_send() { backend.kyc.status = "VERIFIED"; open(); waitText("Identité vérifiée"); assertTrue(!there("id_send")) }
    @Test fun during_the_wait_nothing_can_be_sent() {
        backend.kyc.opensAt = Instant.now().plus(30, ChronoUnit.HOURS)
        open(); waitText("La vérification s’ouvre bientôt"); assertTrue(!there("id_send"))
    }
    @Test fun a_withdrawal_that_needs_it_leads_there() {
        backend.kycRequired = true
        openFromMenu("more_withdraw"); click("Crypto"); waitText("Une vérification d’identité est nécessaire avant un retrait crypto."); tapOn("withdraw", "wd_identity"); waitText("Pièce d’identité — recto")
        /* verified meanwhile: the withdrawal page knows it on the way back */
        backend.kycRequired = false; compose.activityRule.scenario.onActivity { it.onBackPressedDispatcher.onBackPressed() }; waitText("Adresse de destination")
    }
}

/* when is a document ready to be taken: the site's own measure (live-capture.js), on a grey picture 160 points wide looked at four times a second */
class SteadyTest {
    private fun page(x: Int = 0, soft: Boolean = false, noise: Int = 0) = Grey(160, 120, ByteArray(160 * 120) { i -> val c = i % 160 + x; val l = i / 160; ((if (soft) 128 + (c % 20) else if (l % 8 < 3 && (c / 3 + l) % 5 < 3) 30 else 220) + (if (noise > 0) (i * 7919) % noise else 0)).toByte() })
    @Test fun sharp_and_still_six_times_in_a_row() { val s = Steady(); assertFalse("nothing to compare with yet", s.look(page())); repeat(5) { assertTrue(s.look(page())); assertFalse(s.held) }; assertTrue(s.look(page())); assertTrue(s.held) }
    @Test fun a_movement_starts_again() { val s = Steady(); repeat(6) { s.look(page()) }; assertFalse(s.look(page(x = 9))); assertFalse(s.held); repeat(5) { s.look(page(x = 9)) }; assertFalse(s.held); s.look(page(x = 9)); assertTrue(s.held) }
    @Test fun an_empty_table_is_not_a_document() { val s = Steady(); repeat(20) { assertFalse(s.look(page(soft = true))) }; assertFalse(s.held) }
    @Test fun the_grain_of_a_real_camera_is_not_a_movement() { val s = Steady(); repeat(7) { s.look(page(noise = if (it % 2 == 0) 4 else 5)) }; assertTrue(s.held) }
    /* the rows of a camera are longer than the picture; four points become one */
    @Test fun a_camera_picture_is_reduced_to_160_points() { val w = 640; val h = 480; val row = 704; val b = java.nio.ByteBuffer.allocateDirect(row * h); for (y in 0 until h) for (x in 0 until row) b.put(y * row + x, if (x >= w) 1 else if (x < w / 2) 10 else 210.toByte())
        val g = Grey.of(b, w, h, row, 1); assertEquals(160 to 120, g.w to g.h); assertEquals(10, g.px[0].toInt() and 255); assertEquals(210, g.px[159].toInt() and 255); assertEquals(210, g.px[160 * 119 + 100].toInt() and 255) }
}

/* the photo itself, on an older Android too (the system then does not turn it by itself) */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [26, 33], application = android.app.Application::class)
class PhotosTest {
    private fun size(f: File): Pair<Int, Int> { val b = Photos.lighter(app, Uri.fromFile(f))!!; return BitmapFactory.decodeByteArray(b, 0, b.size).let { it.width to it.height } }
    @Test fun a_large_photo_is_reduced_and_set_upright() = assertEquals(1200 to 1600, size(phonePhoto()))
    @Test fun a_small_photo_keeps_its_size() = assertEquals(640 to 480, size(phonePhoto(640, 480, turned = false)))
    @Test fun something_else_gives_nothing() = assertNull(Photos.lighter(app, Uri.fromFile(File(app.cacheDir, "x.txt").apply { writeText("hello") })))
}
