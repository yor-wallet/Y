package com.omwallet.core.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalAccessibilityManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.omwallet.core.design.OmBrush
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmSprings
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import java.util.concurrent.atomic.AtomicLong

/* 16.0.0 — the short message that follows an action, the site's: it comes down from the top, stays a moment and leaves by itself, whatever the page. Said aloud by a screen reader. */
data class Notice(val text: String, val bad: Boolean, val id: Long)
class Notices {
    private val ids = AtomicLong()
    val now = MutableStateFlow<Notice?>(null)
    fun say(text: String, bad: Boolean = false) { now.value = Notice(text, bad, ids.incrementAndGet()) }
    fun over(n: Notice) { now.compareAndSet(n, null) }
}
val LocalNotices = staticCompositionLocalOf { Notices() }

@Composable
fun BoxScope.NoticeHost() {
    val notices = LocalNotices.current; val now by notices.now.collectAsStateWithLifecycle(); var shown by remember { mutableStateOf(now) }
    val access = LocalAccessibilityManager.current
    LaunchedEffect(now) { now?.let { n -> shown = n; delay(access?.calculateRecommendedTimeoutMillis(2_600, containsIcons = false, containsText = true) ?: 2_600); notices.over(n) } }
    AnimatedVisibility(now != null, Modifier.align(Alignment.TopCenter), enter = slideInVertically(OmSprings.spatial()) { -it } + fadeIn(OmSprings.fade(160)), exit = slideOutVertically(OmSprings.spatial()) { -it } + fadeOut(OmSprings.fade(200))) {
        shown?.let { n ->
            val shape = RoundedCornerShape(24.dp)
            Row(
                Modifier.statusBarsPadding().padding(horizontal = 16.dp, vertical = 10.dp).widthIn(max = 460.dp).shadow(18.dp, shape, ambientColor = Color(0x33101C44), spotColor = Color(0x55101C44)).clip(shape)
                    .then(if (n.bad) Modifier.background(OmColors.Card).border(1.5.dp, OmColors.Error, shape) else Modifier.background(OmBrush.Primary))
                    .testTag("notice").semantics(mergeDescendants = true) { liveRegion = LiveRegionMode.Polite }.padding(start = 10.dp, end = 18.dp, top = 10.dp, bottom = 10.dp),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Box(Modifier.size(34.dp).clip(CircleShape).background(if (n.bad) OmColors.ChipDown else Color(0x33FFFFFF)), contentAlignment = Alignment.Center) { OmIcon(if (n.bad) OmIcons.Warn else OmIcons.Check, null, tint = if (n.bad) OmColors.Error else OmColors.OnAccent, size = 20.dp) }
                Text(n.text, style = MaterialTheme.typography.titleSmall, color = if (n.bad) OmColors.Ink else OmColors.OnAccent)
            }
        }
    }
}
