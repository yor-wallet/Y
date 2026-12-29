package com.omwallet.core.design

import androidx.annotation.DrawableRes
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/* Building blocks taken from the owner's reference screens (home, settings, « my assets »). Appearance only: every block calls the
   action it is given; nothing here knows what an action does. Ambient motion (the floating emblem) never runs under « remove animations ». */

/* The Amvora symbol heading a page: the site's own artwork, with its violet-to-blue gradient already in the picture (res/drawable-nodpi/amvora_symbol.webp),
   so nothing is composited at run time. A free-standing glyph: no tile, no clipping. The rounded tile stays reserved for the launcher icon. */
@Composable
fun LogoMark(modifier: Modifier = Modifier, size: Dp = 34.dp, white: Boolean = false) {
    Image(painterResource(R.drawable.amvora_symbol), "Amvora", modifier.size(size), contentScale = androidx.compose.ui.layout.ContentScale.Fit,
        colorFilter = if (white) androidx.compose.ui.graphics.ColorFilter.tint(Color.White) else null)
}
/* the name under the symbol, wide apart, in the site's gradient (violet, blue, turquoise) */
@Composable
fun BrandName(modifier: Modifier = Modifier) {
    val dark = OmColors.IsDark
    val colors = if (dark) listOf(Color(0xFFA99CFF), Color(0xFF7AAEFF), Color(0xFF2BE0C6)) else listOf(Color(0xFF5B45D6), Color(0xFF3D6FE0), Color(0xFF1EC6AE))
    Text("AMVORA", modifier, style = MaterialTheme.typography.titleMedium.copy(letterSpacing = 5.sp, fontWeight = androidx.compose.ui.text.font.FontWeight.Bold, brush = Brush.horizontalGradient(0f to colors[0], .55f to colors[1], 1f to colors[2])))
}

/* The symbol and the name AMVORA side by side. */
@Composable
fun BrandLockup(modifier: Modifier = Modifier, height: Dp = 40.dp, white: Boolean = false) {
    Row(modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        LogoMark(size = height, white = white)
        Text("AMVORA", style = MaterialTheme.typography.titleLarge.copy(letterSpacing = 3.sp, fontWeight = androidx.compose.ui.text.font.FontWeight.Bold), color = if (white) Color.White else OmColors.Ink)
    }
}

/* Round header control (back, menu, bell): a card-coloured circle with a 1 px edge and a line icon, as on the site. */
@Composable
fun GlassSquare(@DrawableRes icon: Int, description: String, modifier: Modifier = Modifier, round: Boolean = false, onClick: () -> Unit) {
    val shape = CircleShape
    Box(
        modifier.size(46.dp).clip(shape).background(OmColors.Card).border(1.dp, OmColors.Edge, shape)
            .pressable(onClick = onClick).semantics { contentDescription = description },
        contentAlignment = Alignment.Center,
    ) { OmIcon(icon, null, tint = OmColors.Ink, size = 22.dp) }
}

/* A line that keeps its words whole: the size goes down by half points until they fit the free width; below [min] it folds onto a second line instead. */
@Composable
fun FitText(text: String, modifier: Modifier = Modifier, style: androidx.compose.ui.text.TextStyle = MaterialTheme.typography.headlineSmall, color: Color = OmColors.Ink, min: Float = 15f, align: TextAlign = TextAlign.Center) {
    val measure = androidx.compose.ui.text.rememberTextMeasurer()
    androidx.compose.foundation.layout.BoxWithConstraints(modifier, contentAlignment = Alignment.Center) {
        val room = constraints.maxWidth
        val fit = remember(text, style, room) {
            var size = style.fontSize.value
            fun wide(v: Float) = measure.measure(text, style.copy(fontSize = v.sp, lineHeight = (v * 1.27f).sp), softWrap = false, maxLines = 1).size.width
            while (size > min && wide(size) > room) size -= .5f
            size to (wide(size) <= room)
        }
        Text(text, Modifier.fillMaxWidth(), style = style.copy(fontSize = fit.first.sp, lineHeight = (fit.first * 1.27f).sp), color = color, textAlign = align, maxLines = if (fit.second) 1 else 2, overflow = TextOverflow.Ellipsis)
    }
}

/* Large centred page title between two equal sides (settings / assets references). A long title gets smaller, it never touches the button or the logo. */
@Composable
fun ReferenceTitle(title: String, modifier: Modifier = Modifier, start: (@Composable () -> Unit)? = null, end: (@Composable () -> Unit)? = null) {
    Row(modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.width(46.dp)) { start?.invoke() }
        FitText(title, Modifier.weight(1f).padding(horizontal = 10.dp))
        Box(Modifier.width(46.dp), contentAlignment = Alignment.CenterEnd) { end?.invoke() }
    }
}

/* Action tile (16.0.0, the site's crypto home): a card with rounded corners, a round soft-blue icon and the bold label under it.
   15.6.0 — the icon answers the press in the direction of its own action (a spring with a little overshoot, back to rest on release):
   Deposit drops in, Withdraw lifts out, Send flies off to the corner, Swap turns half a circle. Nothing moves under « remove animations ». */
enum class TileMotion { None, Down, Up, Fly, Spin }

@Composable
fun ActionTile(@DrawableRes icon: Int, label: String, modifier: Modifier = Modifier, primary: Boolean = false, motion: TileMotion = TileMotion.None, onClick: () -> Unit) {
    val source = remember { MutableInteractionSource() }
    val pressed by source.collectIsPressedAsState()
    val reduced = LocalOmMotion.current.reduced
    val lean by animateFloatAsState(if (pressed && !reduced && motion != TileMotion.None) 1f else 0f, spring(dampingRatio = 0.42f, stiffness = 360f), label = "tile")
    val rtl = androidx.compose.ui.platform.LocalLayoutDirection.current == androidx.compose.ui.unit.LayoutDirection.Rtl
    val card = RoundedCornerShape(24.dp)
    Column(modifier.clip(card).background(OmColors.Card).border(1.dp, OmColors.Edge, card).pressable(interactionSource = source, onClick = onClick).padding(top = 14.dp, bottom = 12.dp, start = 4.dp, end = 4.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Box(
            Modifier.size(50.dp).clip(CircleShape).background(OmColors.AccentSoft).border(1.dp, OmColors.Edge, CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            OmIcon(
                icon, null, tint = OmColors.Blue600, size = 24.dp,
                modifier = Modifier.graphicsLayer {
                    val k = lean
                    when (motion) {
                        TileMotion.Down -> translationY = 6.dp.toPx() * k
                        TileMotion.Up -> translationY = -6.dp.toPx() * k
                        TileMotion.Fly -> { translationX = 7.dp.toPx() * k * (if (rtl) -1f else 1f); translationY = -7.dp.toPx() * k }
                        TileMotion.Spin -> rotationZ = 180f * k
                        TileMotion.None -> Unit
                    }
                },
            )
        }
        Spacer(Modifier.height(8.dp))
        Text(label, style = MaterialTheme.typography.labelMedium.copy(fontWeight = androidx.compose.ui.text.font.FontWeight.SemiBold), color = OmColors.Ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

/* Settings-style row: glass tile, bold label, optional value, chevron (settings reference). */
@Composable
fun ReferenceRow(@DrawableRes icon: Int, label: String, modifier: Modifier = Modifier, value: String? = null, role: Role = Role.Button, onClick: () -> Unit) {
    Row(modifier.fillMaxWidth().heightIn(min = 72.dp).pressable(role = role, onClick = onClick).padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
        GlassTile(icon)
        Column(Modifier.weight(1f)) {
            Text(label, style = MaterialTheme.typography.bodyLarge, color = OmColors.Ink)
            if (value != null) Text(value, style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary)
        }
        OmIcon(OmIcons.Chevron, null, tint = OmColors.InkSecondary, size = 18.dp)
    }
}

/* Page header used by every inner screen — 14.7.0 (owner's reference image): back control, centred bold title, trailing control.
   The app logo stays on every screen (owner's rule): small, on the trailing side when the page has no control of its own. */
@Composable
fun RefHeader(title: String, onBack: (() -> Unit)? = null, backDescription: String = "", trailing: (@Composable () -> Unit)? = null, below: (@Composable () -> Unit)? = null) {
    Column(Modifier.androidx_statusBars().padding(horizontal = 16.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(12.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        ReferenceTitle(title, start = onBack?.let { { GlassSquare(OmIcons.Back, backDescription, onClick = it) } }, end = trailing ?: { LogoMark() })
        below?.invoke()
    }
}
private fun Modifier.androidx_statusBars() = this.statusBarsPadding()
