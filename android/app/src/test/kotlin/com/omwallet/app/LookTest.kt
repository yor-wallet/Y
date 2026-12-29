package com.omwallet.app

import android.graphics.BitmapFactory
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import com.omwallet.core.design.OmPalette
import com.omwallet.core.design.OmPalettes
import com.omwallet.core.design.OmTheme
import com.omwallet.core.design.RibbonTone
import com.omwallet.core.design.Ribbons
import com.omwallet.core.design.ribbonAt
import com.omwallet.core.design.ribbonVeil
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File
import kotlin.math.abs

/* 16.0.0 — « l'application doit avoir la même apparence que le site »: the colours are compared with the site's own style sheet, the moving background with what must stay readable on it. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class LookTest {
    @get:Rule val compose = createAndroidComposeRule<androidx.activity.ComponentActivity>()

    /* the first « @D{…} » / « @L{…} » of css/amvora-26.css: the tokens of the whole site */
    private fun site(block: String): Map<String, Color> {
        val css = File("../../css/amvora-26.css").readText(); val from = css.indexOf("\n@$block{"); assertTrue("block @$block of the site", from >= 0)
        val body = css.substring(from, css.indexOf("\n}", from))
        val hex = Regex("--n-([a-z0-9-]+):#([0-9A-Fa-f]{6})\\b").findAll(body).associate { it.groupValues[1] to Color(0xFF000000 or it.groupValues[2].toLong(16)) }
        val rgba = Regex("--n-([a-z0-9-]+):rgba\\((\\d+),(\\d+),(\\d+),([0-9.]+)\\)").findAll(body).associate { m -> m.groupValues.let { it[1] to Color(it[2].toInt(), it[3].toInt(), it[4].toInt(), Math.round(it[5].toFloat() * 255)) } }
        return hex + rgba
    }
    private fun same(p: OmPalette, block: String) {
        val s = site(block)
        listOf("bg" to p.surface, "bg2" to p.surfaceLow, "s1" to p.card, "s2" to p.track, "s3" to p.high, "off" to p.off, "ink" to p.accent, "ink2" to p.accentPressed, "fill-hi" to p.fillHi, "fill-lo" to p.fillLo,
            "t1" to p.ink, "t2" to p.inkSecondary, "t3" to p.inkTertiary, "up" to p.success, "gold" to p.warning, "down" to p.error, "line" to p.edge, "line2" to p.edge2, "soft" to p.accentSoft, "soft2" to p.accentSoft2,
            "dock" to p.nav, "up-soft" to p.chipUp, "down-soft" to p.chipDown, "gold-soft" to p.chipWarn, "glow-a" to p.glow, "glow-b" to p.glowB, "scrim" to p.scrim).forEach { (k, c) ->
            val w = s[k] ?: throw AssertionError("--n-$k is no longer in the site's block @$block")
            listOf(24, 16, 8, 0).forEach { sh -> assertTrue("--n-$k @$block: site ${Integer.toHexString(w.toArgb())}, app ${Integer.toHexString(c.toArgb())}", abs((w.toArgb() ushr sh and 255) - (c.toArgb() ushr sh and 255)) <= 1) }
        }
    }
    @Test fun the_dark_colours_are_those_of_the_site() = same(OmPalettes.Dark, "D")
    @Test fun the_light_colours_are_those_of_the_site() = same(OmPalettes.Light, "L")

    private fun contrast(a: Color, b: Color): Float { val (x, y) = listOf(a.luminance(), b.luminance()).sortedDescending(); return (x + 0.05f) / (y + 0.05f) }
    private fun art(id: Int) = BitmapFactory.decodeResource(compose.activity.resources, id)

    /* the drawing slides from bottom to top without end: every one of its lines passes under every word. White words sit in the first 70 % of the width. */
    @Test fun white_words_stay_readable_on_the_ribbons_at_every_moment() {
        for (tone in listOf(RibbonTone.Blue, RibbonTone.Black)) for (id in tone.art(dark = true)) {
            val b = art(id); var worst = 99f
            for (y in 0 until b.height step 9) for (x in 0 until (b.width * 0.7f).toInt() step 9) worst = minOf(worst, contrast(Color.White, ribbonVeil(tone, true, x / b.width.toFloat()).compositeOver(Color(b.getPixel(x, y)))))
            assertTrue("$tone: ${worst} : 1", worst >= 4.5f)
        }
    }
    @Test fun the_words_of_a_page_stay_readable_on_its_background_day_and_night() {
        for (dark in listOf(false, true)) { val p = if (dark) OmPalettes.Dark else OmPalettes.Light
            for (id in RibbonTone.Sky.art(dark)) { val b = art(id); var ink = 99f; var second = 99f; var accent = 99f
                for (y in 0 until b.height step 9) for (x in 0 until b.width step 9) { val under = ribbonVeil(RibbonTone.Sky, dark, x / b.width.toFloat()).compositeOver(Color(b.getPixel(x, y)))
                    ink = minOf(ink, contrast(p.ink, under)); second = minOf(second, contrast(p.inkSecondary, under)); accent = minOf(accent, contrast(p.accent, under)) }
                assertTrue("dark=$dark: title $ink, second line $second, links $accent", ink >= 7f && second >= 4.5f && accent >= 4.5f) } }
    }

    @Test fun the_drift_has_no_seam_and_the_light_comes_and_goes() {
        assertEquals(0f to 0f, ribbonAt(0)); assertEquals(0.5f, ribbonAt(36_000).first, 1e-4f); assertEquals(1f, ribbonAt(9_000).second, 1e-4f)
        assertEquals("one turn later, exactly the same image", ribbonAt(5_000), ribbonAt(77_000))
        for (ms in 0L..72_000L step 33) { val (a, la) = ribbonAt(ms); val (b, lb) = ribbonAt(ms + 33); val d = (b - a + 1f) % 1f; assertTrue("no jump at $ms", d < 0.001f && abs(lb - la) < 0.02f) }
    }
    private fun picture(): IntArray { compose.waitForIdle(); val v = compose.activity.window.decorView; val b = android.graphics.Bitmap.createBitmap(v.width, v.height, android.graphics.Bitmap.Config.ARGB_8888); v.draw(android.graphics.Canvas(b)); return IntArray(v.width * v.height).also { b.getPixels(it, 0, v.width, 0, 0, v.width, v.height) } }
    private fun later() { repeat(60) { org.robolectric.shadows.ShadowSystemClock.advanceBy(java.time.Duration.ofMillis(100)); compose.mainClock.advanceTimeBy(100) } }
    private fun moved(reduced: Boolean): Int {
        compose.setContent { OmTheme(reducedMotion = reduced) { Box(Modifier.fillMaxSize()) { Ribbons(RibbonTone.Blue, Modifier.fillMaxSize()) } } }
        compose.waitUntil(15_000) { picture().toSet().size > 500 }
        val a = picture(); later(); val b = picture(); return a.indices.count { a[it] != b[it] }
    }
    @Test fun the_background_moves_all_the_time() { val n = moved(false); assertTrue("$n pixels changed in 6 seconds", n > 300_000) }
    @Test fun under_remove_animations_the_background_holds_still() { assertEquals(0, moved(true)) }
}
