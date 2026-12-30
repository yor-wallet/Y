package com.omwallet.core.design

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/* 16.0.0 — the official logos of the banks, the services and the operators, each on the colour it was drawn for (PayLogos.kt, taken from the site by tools/android-pay-logos.mjs).
   One that publishes no logo keeps a plate with its name: never an invented logo. */
@Composable
private fun Plate(res: Int?, color: Color, name: String, scale: Float, side: Dp, edge: Dp, modifier: Modifier, square: Dp? = null) {
    val shape = RoundedCornerShape(if (square != null) square * .3f else 11.dp * scale)
    Box(modifier.size(width = square ?: (58.dp * scale), height = square ?: (38.dp * scale)).clip(shape).background(if (res == null) OmColors.AccentSoft2 else color).border(1.dp, OmColors.Edge, shape), contentAlignment = Alignment.Center) {
        if (res != null) Image(painterResource(res), null, Modifier.fillMaxSize().padding(horizontal = side * scale, vertical = edge * scale), contentScale = ContentScale.Fit)
        else Text(name, Modifier.padding(horizontal = 4.dp), style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold), color = OmColors.Blue600, maxLines = 1, softWrap = false, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.Center)
    }
}

/* a bank or a wallet of the transfers (« om-bank-muscat », « ci-wave ») */
@Composable
fun PayLogo(id: String, name: String, scale: Float = 1f, modifier: Modifier = Modifier) {
    val m = PAY_MARKS[id]; val white = m?.plate == 0xFFFFFFFF
    Plate(m?.res, Color(m?.plate ?: 0xFFFFFFFF), name, scale, if (white) 5.dp else 0.dp, if (white) 4.dp else 0.dp, modifier)
}
fun hasPayLogo(id: String) = id in PAY_MARKS

/* an operator or a service of the site's « Services » (« OOREDOO », « WAVE »); [square]: as on its bills, a square of that side */
@Composable
fun OperatorLogo(id: String, name: String, scale: Float = 1f, modifier: Modifier = Modifier, square: Dp? = null) {
    val m = OPERATOR_MARKS[id]
    Plate(m?.res, Color(m?.plate ?: 0xFFFFFFFF), name, scale, if (m == null || m.full) 0.dp else if (m.wide) 6.dp else 9.dp, if (m == null || m.full) 0.dp else 5.dp, modifier, square)
}

/* the flag of a country (drawn, never an emoji) */
@Composable
fun Flag(iso: String, height: Dp = 20.dp, modifier: Modifier = Modifier) {
    val res = FLAGS[iso] ?: return
    Image(painterResource(res), null, modifier.height(height), contentScale = ContentScale.Fit)
}
