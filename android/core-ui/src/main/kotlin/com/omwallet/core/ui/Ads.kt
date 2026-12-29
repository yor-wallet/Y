package com.omwallet.core.ui

import android.content.Context
import androidx.annotation.DrawableRes
import androidx.annotation.StringRes
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.EnterTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.PointerEventType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.omwallet.core.data.Catalog
import com.omwallet.core.data.DisplayCurrency
import com.omwallet.core.data.Fmt
import com.omwallet.core.data.Quote
import com.omwallet.core.design.AssetLogo
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.RibbonTone
import com.omwallet.core.design.Ribbons
import com.omwallet.core.design.isStill
import com.omwallet.core.design.pressable
import com.omwallet.core.design.rememberAmbient
import com.omwallet.core.design.rememberTouches
import kotlinx.coroutines.delay
import kotlin.math.PI
import kotlin.math.cos

/* 16.0.0 — ANNOUNCEMENTS: the site's own banner (js/ui/ads.js, css/amvora-ads.css). Each one opens a function that exists; no gain promised, no invented figure, no false hurry;
   the price shown is the real one. It turns by itself every 5.2 s, waits 8 s after any touch of the page, and stays where the person put it. The cross hides it for a day. */
class Ad(
    val id: String, val tone: RibbonTone, @StringRes val title: Int, @StringRes val text: Int, @StringRes val cta: Int,
    val logos: List<String> = emptyList(), @DrawableRes val picture: Int? = null, val said: String? = null, val count: Int? = null, val open: () -> Unit,
)

/* the announcements of the home page, in the site's order; Bitcoin only when its real price is known, the USB key only for the person who can create one */
fun homeAds(btc: Quote?, cur: DisplayCurrency, swap: () -> Unit, live: () -> Unit, send: () -> Unit, receive: () -> Unit, usb: (() -> Unit)?): List<Ad> = listOfNotNull(
    usb?.let { Ad("usb", RibbonTone.Blue, R.string.ad_usb, R.string.ad_usb_d, R.string.ad_open, picture = R.drawable.ad_key, open = it) },
    Ad("swap", if (usb == null) RibbonTone.Blue else RibbonTone.Black, R.string.ad_swap, R.string.ad_swap_d, R.string.ad_swap_c, listOf("BTC", "USDT", "ETH"), count = Catalog.assets.size, open = swap),
    btc?.takeIf { it.price > 0 }?.let { q -> Ad("live", if (usb == null) RibbonTone.Black else RibbonTone.Blue, R.string.ad_live, R.string.ad_live, R.string.ad_live_c, listOf("BTC"), said = Fmt.money(q.price, cur) + (q.changePct?.let { "  " + Fmt.pct(it) } ?: ""), open = live) },
    Ad("send", RibbonTone.Blue, R.string.ad_send, R.string.ad_send_d, R.string.ad_send_c, listOf("USDT", "BTC"), open = send),
    Ad("recv", RibbonTone.Black, R.string.ad_recv, R.string.ad_recv_d, R.string.ad_recv_c, listOf("USDT", "SOL", "TRX"), open = receive),
)
/* the announcements of the markets page */
fun marketAds(spot: () -> Unit, receive: () -> Unit, swap: () -> Unit): List<Ad> = listOf(
    Ad("spot", RibbonTone.Black, R.string.ad_spot, R.string.ad_spot_d, R.string.ad_open, listOf("ETH", "BTC"), open = spot),
    Ad("recv", RibbonTone.Blue, R.string.ad_recv, R.string.ad_recv_d, R.string.ad_recv_c, listOf("USDT", "SOL", "TRX"), open = receive),
    Ad("swap", RibbonTone.Black, R.string.ad_swap, R.string.ad_swap_d, R.string.ad_swap_c, listOf("BTC", "USDT", "ETH"), count = Catalog.assets.size, open = swap),
)

private object AdsShut {
    private const val DAY = 86_400_000L
    private fun file(c: Context) = c.getSharedPreferences("om_ads", Context.MODE_PRIVATE)
    fun shut(c: Context, place: String, now: Long) = now - file(c).getLong(place, 0L) in 0 until DAY
    fun shutNow(c: Context, place: String, now: Long) = file(c).edit().putLong(place, now).apply()
}

private val Deep = Color(0xFF030A1F)
private val CtaInk = Color(0xFF1148D8)

@Composable
fun AdBanner(place: String, ads: List<Ad>, modifier: Modifier = Modifier, now: () -> Long = System::currentTimeMillis) {
    val ctx = LocalContext.current
    var shut by remember(place) { mutableStateOf(AdsShut.shut(ctx, place, now())) }
    AnimatedVisibility(!shut && ads.isNotEmpty(), modifier, enter = EnterTransition.None, exit = shrinkVertically(tween(320)) + fadeOut(tween(180))) {
        val pager = rememberPagerState { ads.size }; val n = ads.size
        val touches = rememberTouches(); val first = remember { touches.intValue }; val still = isStill()
        var own by rememberSaveable { mutableStateOf(false) }                                     /* turned by hand: it no longer turns by itself */
        LaunchedEffect(touches.intValue, own, still, n) {
            if (own || still || n < 2) return@LaunchedEffect
            delay(if (touches.intValue == first) 5_200 else 8_000)
            while (true) { pager.animateScrollToPage((pager.currentPage + 1) % n, animationSpec = tween(560, easing = androidx.compose.animation.core.CubicBezierEasing(.32f, .72f, 0f, 1f))); delay(5_200) }
        }
        val region = stringResource(R.string.ad_region); var tall by remember { mutableIntStateOf(0) }
        Box(Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).semantics { contentDescription = region }) {
            HorizontalPager(pager, Modifier.testTag("ads").pointerInput(Unit) { awaitPointerEventScope { while (true) if (awaitPointerEvent(PointerEventPass.Initial).type == PointerEventType.Press) own = true } }, beyondViewportPageCount = n) { k ->
                AdPage(ads[k], pager.currentPage == k || pager.targetPage == k || pager.isScrollInProgress, Modifier.heightIn(min = maxOf(128.dp, with(LocalDensity.current) { tall.toDp() })).onSizeChanged { if (it.height > tall) tall = it.height })
            }
            if (n > 1) Text(
                "${pager.currentPage + 1}/$n", style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold), color = Color.White,
                modifier = Modifier.align(Alignment.BottomEnd).padding(end = 10.dp, bottom = 9.dp).clip(RoundedCornerShape(10.dp)).background(Deep.copy(alpha = .55f)).padding(horizontal = 8.dp, vertical = 3.dp).testTag("ad_count"),
            )
            val close = stringResource(R.string.ad_close)
            Box(Modifier.align(Alignment.TopEnd).size(44.dp).pressable { AdsShut.shutNow(ctx, place, now()); shut = true }.semantics { contentDescription = close }, contentAlignment = Alignment.Center) {
                Box(Modifier.size(24.dp).clip(CircleShape).background(Deep.copy(alpha = .45f)), contentAlignment = Alignment.Center) { OmIcon(OmIcons.Close, null, tint = Color.White, size = 14.dp) }
            }
        }
    }
}

@Composable
private fun AdPage(ad: Ad, near: Boolean, modifier: Modifier) {
    val t = MaterialTheme.typography
    Box(modifier.fillMaxWidth().background(if (ad.tone == RibbonTone.Blue) Color(0xFF0A3DBE) else Deep).pressable(onClick = ad.open).testTag("ad_" + ad.id), contentAlignment = Alignment.CenterStart) {
        if (near) Ribbons(ad.tone, Modifier.matchParentSize())
        Row(Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 16.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(5.dp)) {
                Text(stringResource(ad.title), style = t.titleLarge.copy(fontSize = 18.sp, lineHeight = (t.titleLarge.lineHeight.value - 3).sp, fontWeight = FontWeight.Bold), color = Color.White, maxLines = 2, overflow = TextOverflow.Ellipsis)
                Text(ad.said ?: ad.count?.let { stringResource(ad.text, it) } ?: stringResource(ad.text), style = t.bodySmall.copy(fontWeight = FontWeight.Medium), color = Color(0xE6FFFFFF), maxLines = 2, overflow = TextOverflow.Ellipsis)
                Box(Modifier.padding(top = 7.dp).heightIn(min = 30.dp).clip(RoundedCornerShape(50)).background(Color.White).padding(horizontal = 14.dp), contentAlignment = Alignment.Center) {
                    Text(stringResource(ad.cta), style = t.labelMedium.copy(fontWeight = FontWeight.SemiBold), color = CtaInk, maxLines = 1)
                }
            }
            AdArt(ad, near)
        }
    }
}

/* the real logos, large in front, smaller behind, floating by a few points one after the other */
@Composable
private fun AdArt(ad: Ad, near: Boolean) {
    val clock = rememberAmbient(near)
    fun Modifier.floats(late: Int) = graphicsLayer { val x = (clock.longValue + late) % 5_200 / 5_200f; translationY = -5.dp.toPx() * (1f - cos(2 * PI.toFloat() * x)) / 2f }
    Box(Modifier.padding(end = 24.dp).size(108.dp, 92.dp)) {
        @Composable fun coin(sym: String, size: Dp, x: Dp, y: Dp, turn: Float, late: Int) =
            AssetLogo(sym, size, Modifier.offset(x, y).floats(late).graphicsLayer { rotationZ = turn }.border(2.dp, Color(0x4DFFFFFF), CircleShape))
        when {
            ad.picture != null -> Image(painterResource(ad.picture), null, Modifier.matchParentSize().floats(0).graphicsLayer { scaleX = 1.16f; scaleY = 1.16f }, contentScale = ContentScale.Fit)
            ad.logos.size == 1 -> coin(ad.logos[0], 74.dp, 20.dp, 9.dp, 0f, 0)
            else -> {
                ad.logos.getOrNull(1)?.let { coin(it, 40.dp, 68.dp, 0.dp, 10f, 1_100) }
                ad.logos.getOrNull(2)?.let { coin(it, 34.dp, 0.dp, 56.dp, -10f, 2_000) }
                coin(ad.logos[0], 60.dp, 26.dp, 20.dp, 0f, 0)
            }
        }
    }
}
