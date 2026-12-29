package com.omwallet.core.design

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.LayoutDirection
import androidx.core.view.WindowCompat

/* 16.0.0 — the HD films of the app (made for it: tools/key3d), with the veil that keeps the white words readable on every image of the film
   (measured on the films themselves: 5.2 : 1 at worst on the card, 14 : 1 under the words of a page). */
val Night = Color(0xFF030A1F)

/* a whole page: the silk moving behind, darker towards the bottom where the words are; the phone's own signs at the top turn white */
@Composable
fun FilmPage(modifier: Modifier = Modifier, content: @Composable BoxScope.() -> Unit) {
    WhiteSigns()
    Box(modifier.fillMaxSize().background(Night)) {
        LoopVideo(R.raw.silk, R.drawable.silk_poster, Modifier.matchParentSize())
        Spacer(Modifier.matchParentSize().drawBehind { drawRect(Brush.verticalGradient(0f to Night.copy(alpha = .30f), .30f to Night.copy(alpha = .06f), .58f to Night.copy(alpha = .72f), .72f to Night.copy(alpha = .95f), 1f to Night)) })
        content()
    }
}

/* a card: the ribbon moving behind, darker on the side where the words start */
@Composable
fun FilmCard(modifier: Modifier = Modifier, content: @Composable BoxScope.() -> Unit) {
    Box(modifier.clipToBounds().background(Night)) {
        LoopVideo(R.raw.card, R.drawable.card_poster, Modifier.matchParentSize())
        Spacer(Modifier.matchParentSize().drawBehind {
            val rtl = layoutDirection == LayoutDirection.Rtl
            drawRect(Brush.horizontalGradient(0f to Night.copy(alpha = .56f), .70f to Night.copy(alpha = .38f), 1f to Night.copy(alpha = .04f), startX = if (rtl) size.width else 0f, endX = if (rtl) 0f else size.width))
        })
        content()
    }
}

/* the clock and the battery in white while a dark page is shown, whatever the theme */
@Composable
fun WhiteSigns() {
    val view = LocalView.current; val dark = OmColors.IsDark
    DisposableEffect(view, dark) {
        val bars = view.context.activity()?.window?.let { WindowCompat.getInsetsController(it, view) }
        bars?.isAppearanceLightStatusBars = false; bars?.isAppearanceLightNavigationBars = false
        onDispose { bars?.isAppearanceLightStatusBars = !dark; bars?.isAppearanceLightNavigationBars = !dark }
    }
}
private fun Context.activity(): Activity? { var c: Context? = this; while (c is ContextWrapper) { if (c is Activity) return c; c = c.baseContext }; return null }
