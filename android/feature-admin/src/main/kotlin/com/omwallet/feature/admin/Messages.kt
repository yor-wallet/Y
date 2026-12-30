package com.omwallet.feature.admin

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import com.omwallet.core.data.OmGraph
import com.omwallet.core.data.SmsLine
import com.omwallet.core.design.GlassCard
import com.omwallet.core.design.OmBrush
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.network.ApiException
import com.omwallet.core.ui.R
import com.omwallet.core.ui.ltr
import com.omwallet.core.ui.omViewModel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/* 16.0.0 — the messages that left with a payment (a bill, a credit): to whom, their exact text when the server kept it, and what the telephone network answered for each. Never « delivered » before the network says so. */
data class Sms(val lines: List<SmsLine> = emptyList(), val over: Boolean = false)
class SmsModel(private val g: OmGraph) : ViewModel() {
    private val _s = MutableStateFlow(Sms()); val state = _s.asStateFlow(); private var about: String? = null
    /* read every three seconds for a minute, no longer than there is something to learn */
    fun follow(transaction: String) {
        if (about == transaction) return
        about = transaction; _s.value = Sms()
        viewModelScope.launch {
            repeat(READS) { n ->
                if (n > 0) delay(3_000)
                if (about != transaction) return@launch
                try { val l = g.desk.sms(transaction); _s.update { it.copy(lines = l) } } catch (_: ApiException) {}
                if (_s.value.lines.let { l -> l.isNotEmpty() && l.all { it.over } }) return@launch
            }
            _s.update { it.copy(over = true) }
        }
    }
    private companion object { const val READS = 20 }
}

/* [other]: who the second message is for (the holder of the line, the number that was credited) */
@Composable
internal fun SmsSent(transaction: String, other: String) {
    val vm = omViewModel("adm-sms") { SmsModel(it) }; val s by vm.state.collectAsStateWithLifecycle(); LaunchedEffect(transaction) { vm.follow(transaction) }
    Column(Modifier.padding(horizontal = 16.dp).padding(top = 10.dp).fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(Modifier.padding(start = 4.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            OmIcon(OmIcons.Message, null, tint = OmColors.InkSecondary, size = 20.dp); Text(stringResource(R.string.bl_sms), style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold), color = OmColors.Ink)
        }
        if (s.lines.isEmpty()) Text(stringResource(if (s.over) R.string.bl_no_sms else R.string.bl_wait), Modifier.padding(start = 4.dp).testTag("sms_none"), style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary)
        s.lines.forEachIndexed { i, l -> Message(l, if (l.mine) stringResource(R.string.bl_you) else other, Modifier.testTag("sms_$i")) }
    }
}
@Composable
private fun Message(l: SmsLine, who: String, modifier: Modifier) = GlassCard(modifier.semantics(mergeDescendants = true) {}, padding = 15.dp, spacing = 9.dp) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(9.dp)) {
        Box(Modifier.clip(RoundedCornerShape(8.dp)).background(OmBrush.Primary).padding(horizontal = 8.dp, vertical = 3.dp)) { Text("AMVORA", style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.ExtraBold), color = OmColors.OnAccent, maxLines = 1) }
        Text(who, Modifier.weight(1f), style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold), color = OmColors.Ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
        Text(ltr(l.to), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary, maxLines = 1)
    }
    l.text?.let { Text(it, Modifier.fillMaxWidth(), style = MaterialTheme.typography.bodyLarge.copy(textDirection = TextDirection.Content), color = OmColors.Ink) }
    val at = if (l.at > 0) " · " + ltr(SimpleDateFormat("HH:mm", Locale.US).format(Date(l.at))) else ""
    Text(stringResource(state(l.status)) + at, Modifier.fillMaxWidth(), style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold), color = when (l.status) { "delivered" -> OmColors.Success; "failed", "cancelled" -> OmColors.Error; else -> OmColors.InkSecondary }, textAlign = TextAlign.End)
}
private fun state(status: String): Int = when (status) { "delivered" -> R.string.bl_s_delivered; "failed" -> R.string.bl_s_failed; "cancelled" -> R.string.bl_s_cancelled; "accepted" -> R.string.bl_s_accepted; else -> R.string.bl_s_sending }
