package com.omwallet.core.design

import android.provider.Settings
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.Brush
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/* ============================================================
   AMVORA — design tokens. 15.5.0: the website's own palette (css/amvora-26.css), dark and light, followed from the phone's setting.
   Material 3 surfaces as the technical base. The token NAMES are those of the earlier themes, so every screen follows without being rewritten:
   Blue600 is the accent used for TEXT, icons and outlines (the site's --n-ink); fills use OmBrush.Primary (violet to blue, 135°) with OnAccent (white).
   ============================================================ */
@Immutable
class OmPalette(
    val dark: Boolean,
    val surface: Color, val surfaceLow: Color, val card: Color, val track: Color, val high: Color, val off: Color,
    val accent: Color, val accentPressed: Color, val accentLight: Color, val fillHi: Color, val fillLo: Color,
    val ink: Color, val inkSecondary: Color, val inkTertiary: Color,
    val success: Color, val warning: Color, val error: Color,
    val edge: Color, val edge2: Color, val accentSoft: Color, val accentSoft2: Color,
    val nav: Color, val chipUp: Color, val chipDown: Color, val chipWarn: Color,
    val glow: Color, val glowB: Color, val scrim: Color,
)

object OmPalettes {
    /* 16.0.0 — the site's palette of today (css/amvora-26.css, blocks @D and @L): night-blue pages and cards, blue accent. LookTest compares every line with the style sheet. */
    val Dark = OmPalette(
        dark = true,
        surface = Color(0xFF030A1F), surfaceLow = Color(0xFF06133A), card = Color(0xFF0C1B45), track = Color(0xFF142757), high = Color(0xFF1C3269), off = Color(0xFF243A70),
        accent = Color(0xFF93BEFF), accentPressed = Color(0xFFBAD6FF), accentLight = Color(0xFFBAD6FF), fillHi = Color(0xFF2F6CF6), fillLo = Color(0xFF1243D6),
        ink = Color(0xFFF5F8FF), inkSecondary = Color(0xFFBAC8E8), inkTertiary = Color(0xFF98A9D0),
        success = Color(0xFF4AD9A6), warning = Color(0xFFFFC772), error = Color(0xFFFF909E),
        edge = Color(0x2BA3C0FF), edge2 = Color(0x42A3C0FF), accentSoft = Color(0x382F6CF6), accentSoft2 = Color(0x522F6CF6),
        nav = Color(0xE006133A), chipUp = Color(0x264AD9A6), chipDown = Color(0x26FF909E), chipWarn = Color(0x29FFC772),
        glow = Color(0x5C2F6CF6), glowB = Color(0x382F6CF6), scrim = Color(0xA8010512),
    )
    val Light = OmPalette(
        dark = false,
        surface = Color(0xFFE6EEFC), surfaceLow = Color(0xFFD8E4FA), card = Color(0xFFFFFFFF), track = Color(0xFFEEF3FD), high = Color(0xFFE0E9FA), off = Color(0xFFDADAE2),
        accent = Color(0xFF1148D8), accentPressed = Color(0xFF0A36A8), accentLight = Color(0xFF0A36A8), fillHi = Color(0xFF2F6CF6), fillLo = Color(0xFF1243D6),
        ink = Color(0xFF07143A), inkSecondary = Color(0xFF3B4B76), inkTertiary = Color(0xFF52628C),
        success = Color(0xFF056347), warning = Color(0xFF815000), error = Color(0xFFB91C38),
        edge = Color(0x21143482), edge2 = Color(0x33143482), accentSoft = Color(0x1A1148D8), accentSoft2 = Color(0x2B1148D8),
        nav = Color(0xEBFFFFFF), chipUp = Color(0x1C056347), chipDown = Color(0x1AB91C38), chipWarn = Color(0x29E0A014),
        glow = Color(0x292F6CF6), glowB = Color(0x1A2F6CF6), scrim = Color(0x6B07143A),
    )
}

object OmColors {
    /* the palette in force: a snapshot state, so every composable that reads a colour is redrawn when the phone switches between dark and light.
       OmTheme sets it before anything is drawn. */
    private var palette by mutableStateOf(OmPalettes.Dark)
    fun apply(dark: Boolean) { val p = if (dark) OmPalettes.Dark else OmPalettes.Light; if (palette !== p) palette = p }
    val IsDark: Boolean get() = palette.dark

    val Surface: Color get() = palette.surface                // page
    val SurfaceBright: Color get() = palette.card             // card fill
    val GlassWhite: Color get() = palette.card                // soft card
    val GlassStrong: Color get() = palette.track              // stronger card
    val Sky100: Color get() = palette.track                   // chips, tracks, placeholders
    val Sky300: Color get() = palette.off                     // outlines, disabled fill
    val Sky500: Color get() = palette.accentLight             // light accent
    val Blue600: Color get() = palette.accent                 // THE accent for text, icons, outlines and selected states (the site's --n-ink)
    val Blue700: Color get() = palette.accentPressed          // pressed accent
    val SkyGlow: Color get() = palette.accentLight
    val Ink: Color get() = palette.ink                        // text
    val InkSecondary: Color get() = palette.inkSecondary      // secondary text
    val InkTertiary: Color get() = palette.inkTertiary        // placeholders, chevrons
    val Success: Color get() = palette.success
    val Warning: Color get() = palette.warning
    val Error: Color get() = palette.error                    // loss / error
    val Hairline: Color get() = palette.edge
    val Sheet: Color get() = palette.card
    val PageMid: Color get() = palette.surface
    val PageBottom: Color get() = palette.surface
    val FillHi: Color get() = palette.fillHi                  // start of the primary gradient (#2F6CF6)
    val FillLo: Color get() = palette.fillLo                  // end of the primary gradient (#1243D6)
    val Fill: Color get() = palette.fillHi                    // a solid fill where a gradient is too much (dots, small marks)
    val GradTop: Color get() = palette.fillHi
    val GradMid: Color get() = lerp(palette.fillHi, palette.fillLo, 0.5f)
    val GradBottom: Color get() = palette.fillLo
    val Edge: Color get() = palette.edge                      // 1 dp edge of cards (the site's --n-line)
    val Edge2: Color get() = palette.edge2                    // stronger edge (--n-line2)
    val Card: Color get() = palette.card
    val Track: Color get() = palette.track                    // field / segmented track / round buttons
    val High: Color get() = palette.high
    val AccentSoft: Color get() = palette.accentSoft          // blue-tinted fill (secondary buttons, selected chips, icon tiles)
    val AccentSoft2: Color get() = palette.accentSoft2        // stronger tint (the dock's active pill)
    val Header: Color get() = palette.surface
    val OnHeader: Color get() = palette.ink
    val OnAccent: Color get() = Color.White                   // text and icons ON the blue gradient (≥ 4.5:1 on both ends)
    val Nav: Color get() = palette.nav                        // the floating dock
    val ChipUp: Color get() = palette.chipUp                  // gain chip fill
    val ChipDown: Color get() = palette.chipDown              // loss chip fill
    val ChipWarn: Color get() = palette.chipWarn              // pending chip fill
    val Glow: Color get() = palette.glow                      // the soft blue light behind the page top
    val GlowB: Color get() = palette.glowB
    val Scrim: Color get() = palette.scrim
}

/** The site's primary fill: blue (#2F6CF6) to blue (#1243D6) at 135° — buttons, the balance card, the active segment. Read at draw time, so it follows dark / light. */
object OmBrush {
    val Primary: Brush get() = Brush.linearGradient(listOf(OmColors.FillHi, OmColors.FillLo))
    /* the balance card of the site (same in dark and light): deep blue at the top left, brighter blue at the bottom right; white text on it */
    val Hero: Brush get() = Brush.linearGradient(listOf(Color(0xFF0A3DBE), Color(0xFF0B49D6)))
}

object OmRadius { val S = 18.dp; val M = 24.dp; val L = 28.dp; val XL = 34.dp; val Sheet = 40.dp }
object OmSpace { val Base = 4.dp; val S = 8.dp; val M = 12.dp; val L = 16.dp; val XL = 24.dp; val XXL = 32.dp }

/* 15.3.0 — the iPhone's type (owner: « surtout les polices »). Inter for Latin text and figures, IBM Plex Sans Arabic for Arabic — both OFL,
   bundled (offline), subset to the scripts the app uses (core-design/FONT-LICENSE-*). The theme picks the family from the app language, so an
   Arabic screen never falls back to a system font. (Sora and Tajawal, used until 15.2, are gone.) */
val OmLatinFont = FontFamily(
    Font(R.font.inter_regular, FontWeight.Normal), Font(R.font.inter_medium, FontWeight.Medium),
    Font(R.font.inter_semibold, FontWeight.SemiBold), Font(R.font.inter_bold, FontWeight.Bold), Font(R.font.inter_bold, FontWeight.ExtraBold),
)
val OmArabicFont = FontFamily(
    Font(R.font.plex_arabic_regular, FontWeight.Normal), Font(R.font.plex_arabic_medium, FontWeight.Medium),
    Font(R.font.plex_arabic_semibold, FontWeight.SemiBold), Font(R.font.plex_arabic_bold, FontWeight.Bold), Font(R.font.plex_arabic_bold, FontWeight.ExtraBold),
)
val OmFont = OmLatinFont

private fun schemeOf(p: OmPalette): ColorScheme = if (p.dark) darkColorScheme(
    primary = p.fillHi, onPrimary = Color.White, primaryContainer = p.accentSoft2, onPrimaryContainer = p.accent,
    secondary = p.accentLight, onSecondary = p.surface, background = p.surface, onBackground = p.ink, surface = p.surface, onSurface = p.ink,
    surfaceVariant = p.card, onSurfaceVariant = p.inkSecondary, surfaceContainerLowest = p.surface, surfaceContainerLow = p.surfaceLow,
    surfaceContainer = p.card, surfaceContainerHigh = p.track, surfaceContainerHighest = p.high, outline = p.edge2, outlineVariant = p.edge,
    error = p.error, onError = Color.White,
) else lightColorScheme(
    primary = p.fillHi, onPrimary = Color.White, primaryContainer = p.accentSoft2, onPrimaryContainer = p.accent,
    secondary = p.accentLight, onSecondary = Color.White, background = p.surface, onBackground = p.ink, surface = p.surface, onSurface = p.ink,
    surfaceVariant = p.card, onSurfaceVariant = p.inkSecondary, surfaceContainerLowest = p.surface, surfaceContainerLow = p.surfaceLow,
    surfaceContainer = p.card, surfaceContainerHigh = p.track, surfaceContainerHighest = p.high, outline = p.edge2, outlineVariant = p.edge,
    error = p.error, onError = Color.White,
)

/** Inter's own tracking for a size in sp — its "dynamic metrics" (rsms.me/inter/dynmetrics): em = −0.0223 + 0.185·e^(−0.1745·size).
 *  Tighter as the type grows, a hair looser below 12 sp: the precise spacing the font was drawn for. */
internal fun interTracking(size: Float): Float = (-0.0223f + 0.185f * kotlin.math.exp(-0.1745f * size)) * size

/* textDirection ContentOrLtr: Arabic sentences run right-to-left, while amounts, prices and signs ("+1.37%", "0.5 BTC") stay left-to-right
   even inside the Arabic layout — the sign is never moved to the wrong end of a number.
   Figures are tabular ("tnum"): every digit has the same width, so a rolling or live amount never jumps sideways.
   Arabic: no tracking (a joined script) and a line 4 sp taller (its marks above and below the letters are never clipped). */
private fun style(size: Int, line: Int, weight: FontWeight, family: FontFamily = OmFont): TextStyle {
    val arabic = family === OmArabicFont
    return TextStyle(fontFamily = family, fontSize = size.sp, lineHeight = (if (arabic) line + 4 else line).sp, fontWeight = weight,
        letterSpacing = if (arabic) 0.sp else interTracking(size.toFloat()).sp, fontFeatureSettings = "tnum",
        textDirection = androidx.compose.ui.text.style.TextDirection.ContentOrLtr)
}

/* The iOS text styles mapped onto Material's slots (size / line, sp): display 40/46 (the balance) · 32/38 · Title 1 28/34 · Title 2 22/28 ·
   Title 3 20/25 · Headline 17/22 semibold · Subheadline 15/20 · Body 17/22 · Callout-ish 15/20 · Footnote 13/18 · button 17/22 semibold ·
   13/18 medium · Caption 2 11/13. Weights are iOS's: bold for titles, semibold for headings and buttons, regular for text (no 800 any more). */
fun omTypography(f: FontFamily) = Typography(
    displayLarge = style(40, 46, FontWeight.Bold, f),
    displaySmall = style(32, 38, FontWeight.Bold, f),
    headlineMedium = style(28, 34, FontWeight.Bold, f),
    headlineSmall = style(22, 28, FontWeight.Bold, f),
    titleLarge = style(20, 25, FontWeight.SemiBold, f),
    titleMedium = style(17, 22, FontWeight.SemiBold, f),
    titleSmall = style(15, 20, FontWeight.SemiBold, f),
    bodyLarge = style(17, 22, FontWeight.Normal, f),
    bodyMedium = style(15, 20, FontWeight.Normal, f),
    bodySmall = style(13, 18, FontWeight.Normal, f),
    labelLarge = style(17, 22, FontWeight.SemiBold, f),
    labelMedium = style(13, 18, FontWeight.Medium, f),
    labelSmall = style(11, 13, FontWeight.SemiBold, f),
)
val OmTypography = omTypography(OmLatinFont)

val OmShapes = Shapes(
    small = RoundedCornerShape(OmRadius.S), medium = RoundedCornerShape(OmRadius.M),
    large = RoundedCornerShape(OmRadius.L), extraLarge = RoundedCornerShape(OmRadius.XL),
)

/* "Remove animations" (Settings › Accessibility): decorative motion is dropped, state changes stay visible. */
@Immutable data class OmMotion(val reduced: Boolean)
val LocalOmMotion = staticCompositionLocalOf { OmMotion(reduced = false) }

@Composable
fun OmTheme(reducedMotion: Boolean? = null, darkTheme: Boolean? = null, content: @Composable () -> Unit) {
    val context = LocalContext.current
    val reduced = reducedMotion ?: remember {
        runCatching { Settings.Global.getFloat(context.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f }.getOrDefault(false)
    }
    /* dark or light: the phone's setting unless a screen forces one (tests, previews). The palette is set BEFORE any child reads a colour. */
    val dark = darkTheme ?: isSystemInDarkTheme()
    remember(dark) { OmColors.apply(dark); dark }
    val scheme = remember(dark) { schemeOf(if (dark) OmPalettes.Dark else OmPalettes.Light) }
    val ambient = remember { Ambient() }
    CompositionLocalProvider(LocalOmMotion provides OmMotion(reduced), LocalAmbient provides ambient) {
        AmbientClock(ambient)
        val arabic = androidx.compose.ui.platform.LocalConfiguration.current.locales[0].language == "ar"
        MaterialTheme(colorScheme = scheme, typography = if (arabic) omTypography(OmArabicFont) else OmTypography, shapes = OmShapes, content = content)
    }
}
