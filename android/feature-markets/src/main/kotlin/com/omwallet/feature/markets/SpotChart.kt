package com.omwallet.feature.markets

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.toggleableState
import androidx.compose.ui.state.ToggleableState
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.omwallet.core.data.ChartPrefs
import com.omwallet.core.data.Fmt
import com.omwallet.core.design.AssetLogo
import com.omwallet.core.design.FitText
import com.omwallet.core.design.GlassCard
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmSecondaryButton
import com.omwallet.core.design.SlidingSegments
import com.omwallet.core.design.pressable
import com.omwallet.core.network.Ohlc
import com.omwallet.core.ui.R
import com.omwallet.core.ui.chart.ChartAverage
import com.omwallet.core.ui.chart.ChartState
import com.omwallet.core.ui.chart.MarketChart
import com.omwallet.core.ui.chart.averageColor
import com.omwallet.core.ui.chart.chartTime
import com.omwallet.core.ui.chart.rememberChartState
import java.util.Locale

private val AVERAGES = listOf(7, 25, 99)

/** The chart of the Spot page: duration, the candle being read, the chart, its averages and its tools. The same card fills the screen when asked. */
@Composable
internal fun ChartCard(s: SpotState, prefs: ChartPrefs, vm: SpotViewModel, modifier: Modifier = Modifier) {
    val chart = rememberChartState(); var big by rememberSaveable { mutableStateOf(false) }
    SideEffect { chart.line = prefs.line }
    LaunchedEffect(s.candles, s.of) { chart.show(s.of, s.candles) }
    if (big) Dialog(onDismissRequest = { big = false }, DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false)) {
        Column(Modifier.fillMaxSize().background(OmColors.Card).safeDrawingPadding().padding(14.dp).testTag("chart_full")) {
            Row(Modifier.fillMaxWidth().padding(bottom = 12.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                AssetLogo(s.base, 28.dp); Text(s.base + "/USDT", style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold), color = OmColors.Ink)
                Text(Trade.price(s.last), style = MaterialTheme.typography.titleMedium, color = if (s.dir > 0) OmColors.Success else if (s.dir < 0) OmColors.Error else OmColors.Ink); Spacer(Modifier.weight(1f))
                Tool(OmIcons.Close, stringResource(R.string.ch_small)) { big = false }
            }
            ChartBody(s, prefs, vm, chart, Modifier.weight(1f), null)
        }
    }
    GlassCard(modifier, padding = 12.dp) { if (!big) ChartBody(s, prefs, vm, chart, Modifier.height(300.dp)) { big = true } else Spacer(Modifier.height(300.dp)) }
}

@Composable
private fun ChartBody(s: SpotState, prefs: ChartPrefs, vm: SpotViewModel, chart: ChartState, size: Modifier, onBig: (() -> Unit)?) {
    val keys = remember { Trade.TFS.keys.toList() }; val bar = Trade.BAR[s.tf] ?: 3_600_000L
    SlidingSegments(stringResource(R.string.ch_tfs).split(','), keys.indexOf(s.tf), { vm.tf(keys[it]) }, Modifier.fillMaxWidth().border(1.dp, OmColors.Edge, RoundedCornerShape(50)), track = OmColors.Track, spread = true, hPad = 0.dp, vPad = 11.dp, tag = { "tf_" + keys[it] })
    val i = chart.aimed ?: s.candles.lastIndex; val k = if (chart.aimed != null) chart.data.getOrNull(i) else s.candles.lastOrNull(); val read = Reading.of(k, bar, LocalConfiguration.current.locales[0])
    val names = listOf(R.string.ch_o, R.string.ch_h, R.string.ch_l, R.string.ch_c).map { stringResource(it) }; val values = listOf(k?.open, k?.high, k?.low, k?.close).map { Trade.price(it) }
    Row(Modifier.fillMaxWidth().padding(start = 2.dp, end = 2.dp, top = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(read.time, style = small(FontWeight.SemiBold), color = OmColors.InkSecondary, maxLines = 1, modifier = Modifier.testTag("ohlc_t"))
        Text(Fmt.pct(read.change), style = small(FontWeight.SemiBold), color = if (read.change == null) OmColors.InkSecondary else if (read.change >= 0) OmColors.Success else OmColors.Error, maxLines = 1)
        Spacer(Modifier.weight(1f)); Text(stringResource(R.string.ch_v), style = small(), color = OmColors.InkTertiary); Text(compact(k?.volume), style = small(FontWeight.SemiBold), color = OmColors.InkSecondary)
    }
    Row(Modifier.fillMaxWidth().padding(start = 2.dp, end = 2.dp, top = 8.dp), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
        names.forEachIndexed { n, t -> Column(Modifier.weight(1f)) {
            Text(t, style = small().copy(fontSize = 11.sp, lineHeight = 14.sp), color = OmColors.InkTertiary, maxLines = 1)
            FitText(values[n], Modifier.testTag("ohlc_" + "ohlc"[n]), small(FontWeight.SemiBold).copy(fontSize = 13.sp, lineHeight = 18.sp), OmColors.Ink, min = 9f, align = TextAlign.Start)
        } }
    }
    val waiting = s.candles.isNotEmpty() && s.of != s.key; val alpha by animateFloatAsState(if (waiting) .35f else 1f, label = "wait")
    Box(size.fillMaxWidth().padding(top = 6.dp, bottom = 10.dp), contentAlignment = Alignment.Center) {
        MarketChart(chart, bar, { v, d -> if (d < 0) Trade.price(v) else String.format(Locale.US, "%,.${d}f", v) }, s.base + "/USDT", Modifier.fillMaxSize().graphicsLayer { this.alpha = alpha }.testTag("spot_chart"),
            prefs.averages.sorted().map { ChartAverage(it, averageColor(it)) }, reading = read.time + " · " + names.zip(values).joinToString(" · ") { (a, b) -> "$a $b" }, onOlder = vm::older)
        CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
            AnimatedVisibility(chart.away, Modifier.align(Alignment.BottomEnd).padding(end = 68.dp, bottom = 32.dp), enter = fadeIn() + scaleIn(initialScale = .7f), exit = fadeOut() + scaleOut(targetScale = .7f)) {
                val label = stringResource(R.string.ch_now)
                Box(Modifier.size(40.dp).clip(CircleShape).background(OmColors.FillLo).pressable(role = Role.Button) { chart.toEnd() }.semantics { contentDescription = label }.testTag("chart_now"), contentAlignment = Alignment.Center) { OmIcon(OmIcons.Latest, null, tint = Color.White, size = 20.dp) }
            }
        }
        if (s.candles.isEmpty()) {
            if (s.noChart) Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text(stringResource(R.string.ch_none), style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary); OmSecondaryButton(stringResource(R.string.retry)) { vm.retry() }
            } else CircularProgressIndicator(Modifier.size(26.dp), color = OmColors.Blue600, strokeWidth = 2.5.dp, trackColor = OmColors.Edge2)
        }
    }
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        AVERAGES.forEach { n ->
            val on = n in prefs.averages; val shape = RoundedCornerShape(12.dp); val label = stringResource(R.string.ch_ma, n) + " · " + stringResource(R.string.ch_ma_l, n)
            val v = if (on) (if (chart.aimed != null) chart.average(i, n) else s.candles.takeIf { it.size >= n }?.takeLast(n)?.sumOf { it.close }?.div(n)) else null
            Column(Modifier.weight(1f).clip(shape).background(if (on) OmColors.Track else Color.Transparent).border(1.dp, OmColors.Edge, shape).pressable(role = Role.Checkbox) { vm.chart(prefs.copy(averages = if (on) prefs.averages - n else prefs.averages + n)) }
                .semantics(mergeDescendants = true) { contentDescription = label; toggleableState = if (on) ToggleableState.On else ToggleableState.Off }.padding(horizontal = 9.dp, vertical = 6.dp).testTag("ma_$n")) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Box(Modifier.size(12.dp, 3.dp).clip(RoundedCornerShape(2.dp)).background(if (on) averageColor(n) else OmColors.Edge2)); Text(stringResource(R.string.ch_ma, n), style = small(FontWeight.SemiBold).copy(fontSize = 11.sp, lineHeight = 14.sp), color = OmColors.InkTertiary, maxLines = 1)
                }
                FitText(if (v == null) "—" else Trade.price(v), style = small(FontWeight.SemiBold), color = if (on) OmColors.Ink else OmColors.InkTertiary, min = 9f, align = TextAlign.Start)
            }
        }
    }
    Row(Modifier.fillMaxWidth().padding(top = 10.dp).testTag("chart_tools"), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        Row(Modifier.clip(RoundedCornerShape(14.dp)).background(OmColors.Track).border(1.dp, OmColors.Edge, RoundedCornerShape(14.dp)).padding(3.dp), horizontalArrangement = Arrangement.spacedBy(2.dp)) {
            Kind(OmIcons.Candles, stringResource(R.string.ch_candles), !prefs.line) { vm.chart(prefs.copy(line = false)) }; Kind(OmIcons.Curve, stringResource(R.string.ch_line), prefs.line) { vm.chart(prefs.copy(line = true)) }
        }
        Spacer(Modifier.weight(1f))
        Tool(OmIcons.Minus, stringResource(R.string.ch_zout)) { chart.zoom(1 / 1.35f) }; Tool(OmIcons.Plus, stringResource(R.string.ch_zin)) { chart.zoom(1.35f) }
        if (onBig != null) Tool(OmIcons.Expand, stringResource(R.string.ch_big), onBig)
    }
}

@Composable private fun small(w: FontWeight = FontWeight.Medium): TextStyle = MaterialTheme.typography.labelMedium.copy(fontSize = 12.sp, lineHeight = 16.sp, fontWeight = w)

@Composable private fun Tool(icon: Int, label: String, onClick: () -> Unit) {
    val shape = RoundedCornerShape(14.dp)
    Box(Modifier.size(44.dp).clip(shape).background(OmColors.Card).border(1.dp, OmColors.Edge, shape).pressable(role = Role.Button) { onClick() }.semantics { contentDescription = label }, contentAlignment = Alignment.Center) { OmIcon(icon, null, size = 20.dp) }
}
@Composable private fun Kind(icon: Int, label: String, on: Boolean, onClick: () -> Unit) =
    Box(Modifier.width(44.dp).height(38.dp).clip(RoundedCornerShape(11.dp)).background(if (on) OmColors.High else Color.Transparent).pressable(role = Role.RadioButton) { onClick() }.semantics { contentDescription = label; selected = on }, contentAlignment = Alignment.Center) {
        OmIcon(icon, null, tint = if (on) OmColors.Blue600 else OmColors.InkTertiary, size = 19.dp)
    }

private fun compact(v: Double?): String = when { v == null -> "—"; v >= 1e9 -> String.format(Locale.US, "%.2f B", v / 1e9); v >= 1e6 -> String.format(Locale.US, "%.2f M", v / 1e6); v >= 1e3 -> String.format(Locale.US, "%.2f K", v / 1e3); else -> String.format(Locale.US, "%.2f", v) }

private class Reading(val time: String, val change: Double?) {
    companion object {
        fun of(k: Ohlc?, bar: Long, locale: Locale): Reading = if (k == null) Reading("—", null) else
            Reading(chartTime(k.time, bar, locale), if (k.open > 0) (k.close / k.open - 1) * 100 else null)
    }
}
