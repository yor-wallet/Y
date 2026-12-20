package com.omwallet.app

import android.content.Context
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.omwallet.core.design.BrandLockup
import com.omwallet.core.design.LocalOmMotion
import com.omwallet.core.design.OmBrush
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmPrimaryButton
import com.omwallet.core.design.pressable
import com.omwallet.core.ui.R
import kotlinx.coroutines.launch

/* Opening presentation, shown once before the first sign-in (15.5.0 — the site's look): the brand at the top, then for each page the dark hero card
   (the symbol, the coins on its ring, the lock badge), the message, one button and the page dots. Every word and button is real and translated.
   Depth: while the finger drags, the card moves at 35 % of the page speed and settles from a slight zoom; the text rises in.
   « Skip » on every page but the last. Nothing animates under « remove animations ». */
object OnboardingPrefs {
    private const val FILE = "om_onboarding"; private const val KEY = "seen"
    fun seen(c: Context) = c.getSharedPreferences(FILE, Context.MODE_PRIVATE).getBoolean(KEY, false)
    fun markSeen(c: Context) = c.getSharedPreferences(FILE, Context.MODE_PRIVATE).edit().putBoolean(KEY, true).apply()
}

private data class Page(val variant: Int, val title: Int, val text: Int, val cta: Int)

@Composable
fun OnboardingScreen(onDone: () -> Unit) {
    val pages = listOf(
        Page(0, R.string.onb_t1, R.string.onb_p1, R.string.onb_c1),
        Page(1, R.string.onb_t2, R.string.onb_p2, R.string.onb_c2),
        Page(2, R.string.onb_t3, R.string.onb_p3, R.string.onb_c3),
    )
    val pager = rememberPagerState { pages.size }
    val scope = rememberCoroutineScope()
    val reduced = LocalOmMotion.current.reduced
    Column(Modifier.fillMaxSize().testTag("onboarding").statusBarsPadding().navigationBarsPadding()) {
        Row(Modifier.fillMaxWidth().height(64.dp).padding(horizontal = 20.dp), verticalAlignment = Alignment.CenterVertically) {
            BrandLockup(Modifier.weight(1f), height = 30.dp)
            /* Skip (not on the last page): goes straight to sign-in */
            if (pager.currentPage < pages.lastIndex) Text(
                stringResource(R.string.onb_skip), style = MaterialTheme.typography.titleSmall, color = OmColors.Ink,
                modifier = Modifier.clip(RoundedCornerShape(50)).background(OmColors.Card).border(1.dp, OmColors.Edge, RoundedCornerShape(50))
                    .pressable(role = Role.Button) { onDone() }.padding(horizontal = 18.dp, vertical = 10.dp).testTag("onb_skip"),
            )
        }
        HorizontalPager(pager, Modifier.weight(1f).fillMaxWidth()) { k ->
            val p = pages[k]
            val offset = (pager.currentPage - k) + pager.currentPageOffsetFraction
            val on = pager.currentPage == k
            val zoom by animateFloatAsState(if (on || reduced) 1f else 1.06f, tween(1000), label = "zoom")
            val rise by animateDpAsState(if (on || reduced) 0.dp else 18.dp, tween(700), label = "rise")
            val fade by animateFloatAsState(if (on || reduced) 1f else 0f, tween(600), label = "fade")
            Column(Modifier.fillMaxSize().padding(horizontal = 20.dp)) {
                BrandHero(
                    Modifier.weight(1f).fillMaxWidth().graphicsLayer {
                        if (!reduced) translationX = offset * size.width * 0.35f
                        scaleX = zoom; scaleY = zoom
                    },
                    variant = p.variant,
                )
                Spacer(Modifier.height(24.dp))
                Text(stringResource(p.title), style = MaterialTheme.typography.headlineMedium, color = OmColors.Ink, modifier = Modifier.graphicsLayer { alpha = fade; translationY = rise.toPx() })
                Spacer(Modifier.height(8.dp))
                Text(stringResource(p.text), style = MaterialTheme.typography.bodyLarge, color = OmColors.InkSecondary, modifier = Modifier.graphicsLayer { alpha = fade; translationY = rise.toPx() * 1.4f })
                Spacer(Modifier.height(22.dp))
                OmPrimaryButton(stringResource(p.cta), Modifier.testTag("onb_cta_$k")) {
                    if (k < pages.lastIndex) scope.launch { if (reduced) pager.scrollToPage(k + 1) else pager.animateScrollToPage(k + 1) } else onDone()
                }
                Spacer(Modifier.height(16.dp))
                Row(Modifier.align(Alignment.CenterHorizontally), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    pages.indices.forEach { j ->
                        val w by animateDpAsState(if (j == pager.currentPage) 26.dp else 8.dp, tween(380), label = "dot")
                        Box(Modifier.height(8.dp).width(w).clip(RoundedCornerShape(4.dp))
                            .then(if (j == pager.currentPage) Modifier.background(OmBrush.Primary) else Modifier.background(OmColors.Edge2))
                            .semantics { contentDescription = "${j + 1} / ${pages.size}" })
                    }
                }
                Spacer(Modifier.height(20.dp))
            }
        }
    }
}
