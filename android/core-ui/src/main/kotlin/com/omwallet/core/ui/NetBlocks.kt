package com.omwallet.core.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.imageResource
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.omwallet.core.data.NetState
import com.omwallet.core.design.GlassCard
import com.omwallet.core.design.LocalOmMotion
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.pressable
import com.omwallet.core.design.shimmer
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.math.roundToInt
import com.omwallet.core.design.R as D

/* 16.0.0 — the blocks of the Amvora network, the site's: cubes drawn once for all (the newest in gold), tied by a chain link that passes behind them. They move only when a block
   really arrives: the row steps by one cell and the new block lands. Never a block the server did not give. */
private val Settle = CubicBezierEasing(.22f, 1f, .36f, 1f)
private const val RATIO = 299f / 276f

/* « 7 min ago »: refreshed while it is on screen, with the server's clock */
@Composable
fun sealedAgo(net: NetState, at: Long): String {
    var now by remember { mutableLongStateOf(System.currentTimeMillis()) }
    LaunchedEffect(at) { while (true) { now = System.currentTimeMillis(); delay(if (net.age(at) < 60_000) 1_000 else 15_000) } }
    val s = net.age(at, maxOf(now, System.currentTimeMillis())) / 1000
    return stringResource(R.string.an_sealed, when {
        s < 5 -> stringResource(R.string.an_now)
        s < 60 -> stringResource(R.string.an_s, s.toString()); s < 3600 -> stringResource(R.string.an_m, (s / 60).toString())
        s < 86400 -> stringResource(R.string.an_h, (s / 3600).toString()); else -> stringResource(R.string.an_d, (s / 86400).toString())
    })
}

/* what moves in a row of blocks: [land] the arrival of the first one, [shift] the step of the row, in cells */
class NetMotion { internal val land = Animatable(1f); internal val shift = Animatable(0f)
    /* the newest block falls into place: a little too large, a little too low, then right */
    fun landing(m: Modifier) = m.graphicsLayer {
        val p = land.value; fun part(a: Float, b: Float, k: Float) = a + (b - a) * k
        if (p < .62f) { val k = p / .62f; alpha = k; translationY = part(-30f, 3f, k).dp.toPx(); part(.72f, 1.05f, k).let { scaleX = it; scaleY = it } }
        else { val k = (p - .62f) / .38f; translationY = part(3f, 0f, k).dp.toPx(); part(1.05f, 1f, k).let { scaleX = it; scaleY = it } }
    }
}
/* [step]: the row moves by itself (a fixed row); a row that scrolls makes its own step. [first]: it lands as soon as it is shown */
@Composable
fun rememberNetMotion(head: Long?, step: Boolean = true, first: Boolean = false): NetMotion {
    val m = remember { NetMotion() }; val still = LocalOmMotion.current.reduced; var seen by remember { mutableStateOf(if (first) -1L else null) }
    LaunchedEffect(head) {
        val was = seen; if (head != null) seen = head
        if (head == null || was == null || head <= was || still) return@LaunchedEffect
        if (step) launch { m.shift.snapTo(-1f); m.shift.animateTo(0f, tween(550, easing = Settle)) }
        m.land.snapTo(0f); m.land.animateTo(1f, tween(620, delayMillis = 120, easing = Settle))
    }
    return m
}

@Composable
fun NetCube(newest: Boolean, width: Dp, modifier: Modifier = Modifier) = Image(painterResource(if (newest) D.drawable.net_block_now else D.drawable.net_block), null, modifier.size(width, width * RATIO))

@Composable
fun rememberChainLink(): ImageBitmap = ImageBitmap.imageResource(D.drawable.net_link)

/* the link from a block to the one before it: from [inset] after the middle of this cell to [inset] before the middle of the next */
fun Modifier.chained(link: ImageBitmap, top: Dp, inset: Dp, height: Dp) = drawBehind {
    val w = size.width - 2 * inset.toPx(); val x = size.width / 2 + inset.toPx()
    drawImage(link, dstOffset = IntOffset((if (layoutDirection == LayoutDirection.Rtl) size.width - x - w else x).roundToInt(), top.toPx().roundToInt()), dstSize = IntSize(w.roundToInt(), height.toPx().roundToInt()), filterQuality = FilterQuality.Medium)
}

/* a short row of blocks, nothing to touch in it */
@Composable
fun NetRow(heights: List<Long>, newest: Long?, motion: NetMotion, modifier: Modifier = Modifier, cells: Int = heights.size) {
    val link = rememberChainLink(); val way = if (LocalLayoutDirection.current == LayoutDirection.Rtl) -1 else 1
    Row(modifier.fillMaxWidth().graphicsLayer { translationX = motion.shift.value * size.width / cells * way }) {
        heights.forEachIndexed { i, h ->
            Column((if (i < heights.lastIndex) Modifier.chained(link, 22.dp, 21.dp, 13.dp) else Modifier).weight(1f), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
                NetCube(h == newest, 58.dp, if (i == 0) motion.landing(Modifier) else Modifier)
                Text(h.toString(), style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold), color = OmColors.Ink, maxLines = 1)
            }
        }
        repeat(cells - heights.size) { Box(Modifier.weight(1f)) }
    }
}

/* nothing to show: still being read, or no answer */
@Composable
fun NetWaiting(failed: Boolean, onRetry: () -> Unit) {
    if (failed) Column(Modifier.fillMaxWidth().padding(vertical = 18.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text(stringResource(R.string.an_err), style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary, textAlign = TextAlign.Center)
        SoftAction(stringResource(R.string.retry), Modifier.testTag("net_retry"), onClick = onRetry)
    } else Box(Modifier.fillMaxWidth().heightIn(min = 150.dp).shimmer())
}

/* the network on the home page: the last five blocks; the whole card opens its page */
@Composable
fun NetCard(net: NetState, onRetry: () -> Unit, modifier: Modifier = Modifier, onOpen: () -> Unit) {
    val head = net.head; val motion = rememberNetMotion(head?.height)
    GlassCard(modifier.testTag("home_net").then(if (head != null) Modifier.pressable(onClick = onOpen) else Modifier), padding = 0.dp) {
        if (head == null) Box(Modifier.padding(16.dp)) { NetWaiting(net.failed, onRetry) }
        else {
            Row(Modifier.fillMaxWidth().padding(start = 16.dp, top = 16.dp, end = 16.dp, bottom = 14.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Column(Modifier.weight(1f)) {
                    Text(stringResource(R.string.an_t), style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold), color = OmColors.Ink, maxLines = 1)
                    Text(sealedAgo(net, head.at), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary, maxLines = 1)
                }
                Column(horizontalAlignment = Alignment.End) {
                    Text(stringResource(R.string.an_bl), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary)
                    Text(head.height.toString(), style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold), color = OmColors.Ink)
                }
            }
            NetRow(net.blocks.take(5).map { it.height }, head.height, motion, Modifier.padding(horizontal = 8.dp).padding(bottom = 14.dp), cells = 5)
        }
    }
}

/* after a transfer: the block that has just sealed it lands in front of the previous ones */
@Composable
fun SealCard(block: Long, modifier: Modifier = Modifier) = FormCard(modifier = modifier.testTag("sealed")) {
    NetRow((block downTo maxOf(0, block - 3)).toList(), block, rememberNetMotion(block, first = true), cells = 4)
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally)) {
        OmIcon(OmIcons.Check, null, tint = OmColors.Success, size = 18.dp)
        Text(stringResource(R.string.an_in, block.toString()), style = MaterialTheme.typography.titleSmall, color = OmColors.Ink)
    }
}
