package com.omwallet.app

import android.content.Context
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.test.core.app.ApplicationProvider
import org.junit.After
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
import org.robolectric.shadows.ShadowBuild

/* 16.0.0 — the owner's rule of 30 December 2026: an Amvora account opens on a smartphone and on no other machine. Here, what the application says of the machine it runs on… */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [33], qualifiers = "w411dp-h891dp-420dpi", application = android.app.Application::class)
class MachineTest {
    private val ctx get() = ApplicationProvider.getApplicationContext<Context>()
    private fun has(vararg names: String) = names.forEach { shadowOf(ctx.packageManager).setSystemFeature(it, true) }
    @After fun forget() = ShadowBuild.reset()

    @Test fun a_phone_whichever_way_it_is_held() { assertTrue(Machine.read(ctx, 420).phone); org.robolectric.RuntimeEnvironment.setQualifiers("w891dp-h411dp-land-420dpi"); Machine.read(ctx, 420).let { assertTrue(it.phone); assertTrue("${it.side}", it.side in 410..411) } }
    @Test @Config(qualifiers = "w384dp-h832dp-600dpi") fun a_large_phone() = assertTrue(Machine.read(ctx, 600).phone)
    @Test @Config(qualifiers = "w600dp-h1024dp-mdpi") fun the_smallest_tablet() = assertFalse(Machine.read(ctx, 160).phone)
    @Test @Config(qualifiers = "w800dp-h1280dp-xhdpi") fun a_tablet() = assertFalse(Machine.read(ctx, 320).phone)
    /* the zoom chosen in the settings changes what the pages are told, not the machine */
    @Test @Config(qualifiers = "w533dp-h853dp-xxhdpi") fun a_tablet_whose_pages_are_magnified() { assertEquals(533, ctx.resources.configuration.smallestScreenWidthDp); assertFalse(Machine.read(ctx, 320).phone) }
    @Test @Config(qualifiers = "w720dp-h880dp-420dpi") fun a_phone_that_unfolds_stays_a_phone() {
        assertFalse("the same screen on a tablet", Machine.read(ctx, 420).phone)
        has("android.hardware.sensor.hinge_angle", "android.hardware.telephony"); assertTrue(Machine.read(ctx, 420).phone) }
    @Test @Config(qualifiers = "w720dp-h1100dp-xhdpi") fun a_computer_that_folds_is_not_one() { has("android.hardware.sensor.hinge_angle"); assertFalse(Machine.read(ctx, 320).phone) }
    @Test fun a_laptop_that_runs_the_application_in_a_small_window() { has("org.chromium.arc"); assertFalse(Machine.read(ctx, 420).phone) }
    @Test fun a_television() { has("android.software.leanback"); assertFalse(Machine.read(ctx, 420).phone) }
    @Test fun a_car() { has("android.hardware.type.automotive"); assertFalse(Machine.read(ctx, 420).phone) }
    @Test fun a_watch() { has("android.hardware.type.watch"); assertFalse(Machine.read(ctx, 420).phone) }
    /* « players » that show a phone on a computer: the processor of a computer, or the machine Android itself imitates */
    @Test fun a_phone_imitated_on_a_computer() {
        ShadowBuild.setSupportedAbis(arrayOf("x86_64", "arm64-v8a")); assertFalse(Machine.read(ctx, 420).phone); assertTrue("the trials of the builder", Machine.read(ctx, 420, virtual = true).phone)
        ShadowBuild.setSupportedAbis(arrayOf("arm64-v8a")); assertTrue(Machine.read(ctx, 420).phone); ShadowBuild.setHardware("ranchu"); assertFalse(Machine.read(ctx, 420).phone) }
}

/* …and what the other machines show: the code that opens Amvora on the phone, nothing else */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-w800dp-h1280dp-xhdpi", application = android.app.Application::class)
class OtherMachineTest : ScreenTestBase() {
    override val machine = Machine(800)

    @Test fun only_the_code_to_scan_with_the_phone() {
        startApp(); waitTag("phone_only"); assertEquals("https://y.amvora.workers.dev/#/login", readQr("phone_code"))
        listOf("Connectez-vous depuis votre téléphone", "Scannez ce code avec l’appareil photo de votre téléphone.", "Les comptes Amvora s’ouvrent uniquement sur smartphone.").forEach { assertTrue(it, has(it)) }
        assertTrue("nothing to fill in", compose.onAllNodes(hasSetTextAction()).fetchSemanticsNodes().isEmpty()); assertFalse(there("tab_home"))
        shot("94_phone_only")
    }
    /* an account left open here by an older version: this machine gives it back, the person's phone stays signed in */
    @Test fun an_account_open_here_is_closed_here_only() {
        assertEquals("u-1", g.auth.userId); startApp(); until { g.auth.userId == null }
        assertEquals(listOf("/auth/v1/logout?scope=local"), backend.snapshot().map { it.first }.filter { "logout" in it })
        assertNull(g.auth.userId); assertTrue(there("phone_only"))
    }
}
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "ar-w1280dp-h800dp-land-xhdpi", application = android.app.Application::class)
class OtherMachineArabicTest : ScreenTestBase() {
    override val signedIn = false
    override val machine = Machine(800)
    @Test fun the_same_lying_down_in_arabic_without_asking_anything() {
        startApp(); waitTag("phone_only"); assertTrue(has("سجّل الدخول من هاتفك")); assertEquals("https://y.amvora.workers.dev/#/login", readQr("phone_code")); shot("94_phone_only_wide")
        assertTrue("nothing is asked: ${backend.snapshot().map { it.first }}", backend.snapshot().none { it.first.startsWith("/rest/") || it.first.startsWith("/auth/") })
    }
}
