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
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.core.app.ActivityOptionsCompat
import androidx.test.core.app.ApplicationProvider
import com.omwallet.feature.member.Photos
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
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

/* 16.0.0 — identity: three photos, made lighter and stripped of everything else before they leave the phone, then one request. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class IdentityTest : ScreenTestBase() {
    /* the system keeps the folder of the first test in memory */
    @org.junit.Before fun forgetFolders() { androidx.core.content.FileProvider::class.java.getDeclaredField("sCache").apply { isAccessible = true }.get(null).let { (it as MutableMap<*, *>).clear() } }
    private val asked = mutableListOf<String>()
    private var chosen: () -> Uri? = { Uri.fromFile(phonePhoto()) }
    override val phone = object : ActivityResultRegistryOwner {
        override val activityResultRegistry = object : ActivityResultRegistry() {
            override fun <I, O> onLaunch(requestCode: Int, contract: ActivityResultContract<I, O>, input: I, options: ActivityOptionsCompat?) {
                if (contract is ActivityResultContracts.TakePicture) {
                    asked += if (contract.createIntent(app, input as Uri).hasExtra("android.intent.extras.CAMERA_FACING")) "selfie" else "camera"
                    app.contentResolver.openOutputStream(input as Uri)!!.use { it.write(phonePhoto().readBytes()) }; dispatchResult(requestCode, true)
                } else { asked += "photos"; dispatchResult(requestCode, chosen()) }
            }
        }
    }
    private fun open() = openFromMenu("more_identity")
    private fun choose(kind: String, how: String = "id_choose") { tapOn("identity", "photo_$kind"); waitTag(how); compose.onNodeWithTag(how).performClick(); pause(); waitTag("photo_${kind}_ok") }
    private fun left() = File(app.cacheDir, "identity").listFiles().orEmpty().toList()

    @Test fun three_photos_then_one_request_and_nothing_stays_on_the_phone() {
        open(); waitText("Pièce d’identité — recto"); shot("47_identity")
        tapOn("identity", "id_send"); waitText("Ajoutez les trois photos."); assertTrue(backend.kyc.photos.isEmpty())
        choose("front"); choose("back", "id_take"); tapOn("identity", "photo_selfie"); waitTag("photo_selfie_ok")
        assertEquals("the selfie opens the front camera at once", listOf("photos", "camera", "selfie"), asked); assertTrue(!has("Ajoutez les trois photos.")); shot("48_identity_ready")
        tapOn("identity", "id_send"); waitText("Documents reçus"); shot("49_identity_sent")

        val p = backend.kyc.photos; assertEquals(3, p.size); assertEquals(listOf(p.map { it.path }), backend.kyc.sent)
        assertEquals(listOf("front", "back", "selfie"), p.map { it.path.removePrefix("u-1/").substringBefore('-') })
        p.forEach { x ->
            assertEquals("image/jpeg", x.type); val b = BitmapFactory.decodeByteArray(x.bytes, 0, x.bytes.size)
            assertEquals("upright, at most 1600 px", 1200 to 1600, b.width to b.height)
            val e = ExifInterface(x.bytes.inputStream()); assertNull("the place never leaves the phone", e.getAttribute(ExifInterface.TAG_GPS_LATITUDE))
        }
        assertEquals("the photos are wiped from the phone", emptyList<File>(), left())
    }
    @Test fun what_already_arrived_is_not_sent_twice() {
        backend.kyc.lose = "back"
        open(); choose("front"); choose("back"); tapOn("identity", "photo_selfie"); waitTag("photo_selfie_ok")
        tapOn("identity", "id_send"); waitText("Une photo n’a pas pu être envoyée. Vérifiez votre connexion et réessayez."); assertTrue(backend.kyc.sent.isEmpty())
        tapOn("identity", "id_send"); waitText("Documents reçus"); assertEquals("each photo once", 3, backend.kyc.photos.size)
    }
    @Test fun a_file_that_is_not_a_photo_is_said() {
        chosen = { Uri.fromFile(File(app.cacheDir, "note.txt").apply { writeText("hello") }) }
        open(); tapOn("identity", "photo_front"); waitTag("id_choose"); compose.onNodeWithTag("id_choose").performClick(); waitText("Les photos ne sont pas valides. Réessayez."); assertTrue(!there("photo_front_ok"))
    }
    @Test fun leaving_the_page_wipes_the_photos() {
        open(); choose("front"); assertEquals(1, left().size)
        compose.activityRule.scenario.onActivity { it.onBackPressedDispatcher.onBackPressed() }; until { left().isEmpty() }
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
