package com.omwallet.app

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.omwallet.core.design.AssetLogo
import com.omwallet.core.design.LocalOmMotion
import com.omwallet.core.design.LogoMark
import com.omwallet.core.design.OmBrush
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import kotlin.math.cos
import kotlin.math.sin

/* The opening art (15.5.0) — the site's hero card: a dark rounded square with a violet light behind the gradient symbol and two thin rings around it.
   It is dark in the light theme too (as on the site). variant 0 = the symbol alone, 1 = three coins resting on the outer ring (the markets),
   2 = a lock badge on the ring (the protection page). Alive but cheap: the rings breathe (3 %, 5 s) and the symbol floats (4 dp, 3.4 s), both moved in the
   draw / layer phase only — nothing recomposes per frame. Under « remove animations » it is a still picture. */
@Composable
fun BrandHero(modifier: Modifier = Modifier, variant: Int = 0) {
    val desc = stringResource(com.omwallet.core.ui.R.string.app_name)
    if (LocalOmMotion.current.reduced) { HeroArt(modifier, variant, { 0f }, { 0f }, desc); return }
    val t = rememberInfiniteTransition(label = "hero")
    val float by t.animateFloat(-1f, 1f, infiniteRepeatable(tween(3400, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "symbol")
    val breathe by t.animateFloat(0f, 1f, infiniteRepeatable(tween(5000, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "rings")
    HeroArt(modifier, variant, { float }, { breathe }, desc)
}

private val HeroBase = Color(0xFF080720)
private val HeroChip = Color(0xFF0D0C2E)

@Composable
private fun HeroArt(modifier: Modifier, variant: Int, float: () -> Float, breathe: () -> Float, desc: String) {
    val shape = RoundedCornerShape(28.dp)
    BoxWithConstraints(
        modifier.clip(shape).background(HeroBase).border(1.dp, Color(0x24FFFFFF), shape)
            .drawBehind {
                val c = Offset(size.width / 2f, size.height / 2f)
                val m = minOf(size.width, size.height)
                drawCircle(Brush.radialGradient(listOf(Color(0x8C5B49F0), Color(0x2E3F34D8), Color.Transparent), center = c, radius = m * 0.68f), radius = m * 0.68f, center = c)
                val s = 1f + 0.03f * breathe()
                drawCircle(Color(0x1AFFFFFF), radius = m * 0.30f * s, center = c, style = Stroke(1.dp.toPx()))
                drawCircle(Color(0x12FFFFFF), radius = m * 0.46f * s, center = c, style = Stroke(1.dp.toPx()))
            }
            .semantics { contentDescription = desc },
        contentAlignment = Alignment.Center,
    ) {
        val m = minOf(maxWidth, maxHeight)
        LogoMark(Modifier.graphicsLayer { translationY = float() * 4.dp.toPx() }, size = m * 0.30f)
        val ring = m * 0.46f
        val chip = (m * 0.13f).coerceIn(28.dp, 40.dp)
        when (variant) {
            1 -> {
                OnRing(ring, 215.0) { Coin("BTC", chip) }
                OnRing(ring, 325.0) { Coin("ETH", chip) }
                OnRing(ring, 90.0) { Coin("USDT", chip) }
            }
            2 -> OnRing(ring, 40.0) {
                Box(Modifier.size(chip + 8.dp).clip(CircleShape).background(OmBrush.Primary).border(2.dp, HeroChip, CircleShape), contentAlignment = Alignment.Center) {
                    OmIcon(OmIcons.Lock, null, tint = OmColors.OnAccent, size = chip * 0.5f)
                }
            }
        }
    }
}

/** Puts [content] on the ring of radius [r] at [deg] degrees (screen angles: 0 = right, 90 = down), centred on the card. */
@Composable
private fun OnRing(r: Dp, deg: Double, content: @Composable () -> Unit) {
    val a = Math.toRadians(deg)
    Box(Modifier.offset(x = r * cos(a).toFloat(), y = r * sin(a).toFloat())) { content() }
}

@Composable
private fun Coin(symbol: String, size: Dp) {
    Box(Modifier.size(size + 8.dp).clip(CircleShape).background(HeroChip).border(1.dp, Color(0x2EFFFFFF), CircleShape), contentAlignment = Alignment.Center) {
        AssetLogo(symbol, size)
    }
}
