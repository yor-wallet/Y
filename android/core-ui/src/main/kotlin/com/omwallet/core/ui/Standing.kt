package com.omwallet.core.ui

import android.content.res.Configuration
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Stable
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.omwallet.core.data.IdentityState
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmPrimaryButton
import com.omwallet.core.design.OmSheet
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

/* 16.0.0 — how the account stands, on every page (the site's own words). */

/* the identity is still to be proved: what moves money is pale and a touch leads to the identity page (the server would refuse it anyway) */
@Stable
class MoneyGate(val shut: Boolean = false, private val verify: () -> Unit = {}) { fun pass(action: () -> Unit): () -> Unit = if (shut) verify else action }
val LocalMoneyGate = compositionLocalOf { MoneyGate() }
@Composable
fun Modifier.moneyButton(): Modifier { if (!LocalMoneyGate.current.shut) return this; val why = stringResource(R.string.id_first); return alpha(.45f).semantics { stateDescription = why } }

/* the reason, once, with the way out; when the documents are sent, only when the answer comes */
@Composable
fun IdentityBand(state: IdentityState, modifier: Modifier = Modifier, onOpen: () -> Unit) {
    val shape = RoundedCornerShape(24.dp); val sent = state as? IdentityState.InReview
    Row(modifier.fillMaxWidth().clip(shape).background((if (sent == null) OmColors.ChipWarn else OmColors.AccentSoft).compositeOver(OmColors.Card)).border(1.dp, OmColors.Edge, shape).testTag("id_band").padding(16.dp), horizontalArrangement = Arrangement.spacedBy(14.dp)) {
        Box(Modifier.size(42.dp).clip(CircleShape).background(OmColors.Card), contentAlignment = Alignment.Center) { OmIcon(if (sent == null) OmIcons.IdCard else OmIcons.Activity, null, tint = if (sent == null) OmColors.Warning else OmColors.Blue600, size = 22.dp) }
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(if (sent == null) 12.dp else 4.dp)) {
            if (sent == null) {
                Text(stringResource(R.string.id_band), style = MaterialTheme.typography.bodyMedium, color = OmColors.Ink)
                SoftAction(stringResource(R.string.id_now), Modifier.testTag("id_band_go"), fill = OmColors.Card, onClick = onOpen)
            } else {
                Text(stringResource(R.string.id_sent_t), style = MaterialTheme.typography.titleSmall, color = OmColors.Ink)
                sent.answerFrom?.let { Text(stringResource(R.string.id_sent_at, dateTime(it)), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary) }
            }
        }
    }
}

/* a restricted account: said at the top of every page, without covering anything */
@Composable
fun RestrictedBand(modifier: Modifier = Modifier) = Row(modifier.statusBarsPadding().padding(horizontal = 12.dp, vertical = 8.dp).fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Color(0xFF7A4B00)).testTag("acc_band").semantics { liveRegion = LiveRegionMode.Polite }.padding(horizontal = 14.dp, vertical = 10.dp),
    verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
    OmIcon(OmIcons.Lock, null, tint = Color.White, size = 18.dp)
    Text(stringResource(R.string.acc_restricted), Modifier.weight(1f), style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold), color = Color.White)
}

/* the transfers are in pause until the hour the server gives (Oman time); always in Arabic too, as on the site */
@Composable
fun PauseSheet(until: Long, onClose: () -> Unit) {
    val hour = remember(until) { DateTimeFormatter.ofPattern("HH:mm", Locale.US).withZone(ZoneId.of("Asia/Muscat")).format(Instant.ofEpochMilli(until)) }
    val ctx = LocalContext.current; val here = LocalConfiguration.current; val arabic = remember(here) { if (here.locales[0].language == "ar") null else ctx.createConfigurationContext(Configuration(here).apply { setLocale(Locale("ar")) }).resources }
    OmSheet(stringResource(R.string.pause_t), onClose, mark = { Box(Modifier.size(48.dp).clip(CircleShape).background(OmColors.AccentSoft), contentAlignment = Alignment.Center) { OmIcon(OmIcons.Activity, null, tint = OmColors.Blue600, size = 26.dp) } }) {
        Column(Modifier.fillMaxWidth().testTag("pause"), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Text(stringResource(R.string.pause_d, hour), style = MaterialTheme.typography.bodyLarge, color = OmColors.InkSecondary)
            if (arabic != null) CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(OmColors.AccentSoft).padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(arabic.getString(R.string.pause_t), style = MaterialTheme.typography.titleSmall, color = OmColors.Ink); Text(arabic.getString(R.string.pause_d, hour), style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary)
                }
            }
            OmPrimaryButton(stringResource(R.string.ok), Modifier.testTag("pause_ok"), onClick = onClose)
        }
    }
}
