package com.omwallet.core.ui

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import androidx.annotation.DrawableRes
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.omwallet.core.data.Validation
import com.omwallet.core.design.ChevronDown
import com.omwallet.core.design.FieldError
import com.omwallet.core.design.FromTo
import com.omwallet.core.design.GlassCard
import com.omwallet.core.design.LogoMark
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.pressable

/* 16.0.0 — the blocks every form of the app is made of, those of the site: a white card with its title, tiles to choose a crypto or a network, a large amount with its unit
   and « Max », the lines of a summary parted by hairlines. One drawing for deposit, withdrawal, send, swap, vault, external wallets… */

@Composable
fun FormCard(title: String? = null, modifier: Modifier = Modifier, rise: Int = 0, content: @Composable ColumnScope.() -> Unit) =
    GlassCard(modifier.padding(horizontal = 16.dp), padding = 16.dp, rise = rise, spacing = 12.dp) {
        if (title != null) Text(title, style = MaterialTheme.typography.titleLarge, color = OmColors.Ink)
        content()
    }

data class Tile(val id: String, val label: String, val sub: String? = null, val logo: @Composable () -> Unit)

/* the grid of choices: the chosen one has a blue edge and a tint, and is announced as selected; with [badge], a check in its corner too */
@Composable
fun Tiles(items: List<Tile>, selected: String?, columns: Int = 3, lines: Int = 1, badge: Boolean = false, onPick: (String) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        items.chunked(columns).forEach { row ->
            Row(Modifier.fillMaxWidth().height(IntrinsicSize.Min), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                row.forEach { t ->
                    val on = t.id == selected; val shape = RoundedCornerShape(20.dp)
                    Box(
                        Modifier.weight(1f).fillMaxHeight().clip(shape).background(OmColors.Track).background(if (on) OmColors.AccentSoft else Color.Transparent).border(if (on) 2.dp else 1.dp, if (on) OmColors.Blue600 else OmColors.Edge, shape)
                            .testTag("tile_" + t.id).semantics { this.selected = on }.pressable(role = Role.RadioButton) { onPick(t.id) }, contentAlignment = Alignment.Center,
                    ) {
                        Column(Modifier.fillMaxWidth().padding(horizontal = 4.dp, vertical = 12.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            t.logo()
                            Text(t.label, style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold), color = OmColors.Ink, maxLines = lines, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 6.dp))
                            if (t.sub != null) Text(t.sub, style = MaterialTheme.typography.labelSmall, color = OmColors.InkSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                        if (badge && on) Box(Modifier.align(Alignment.TopEnd).padding(6.dp).size(20.dp).clip(CircleShape).background(OmColors.Blue600), contentAlignment = Alignment.Center) { OmIcon(OmIcons.Check, null, tint = OmColors.OnAccent, size = 12.dp) }
                    }
                }
                repeat(columns - row.size) { Spacer(Modifier.weight(1f)) }
            }
        }
    }
}

/* the words above a field and the box it is written in */
@Composable
fun FieldLabel(text: String, modifier: Modifier = Modifier) = Text(text, modifier.padding(start = 2.dp, bottom = 7.dp), style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold), color = OmColors.Ink)

@Composable
fun Modifier.fieldBox(focused: Boolean, bad: Boolean = false): Modifier { val shape = RoundedCornerShape(18.dp); return clip(shape).background(OmColors.Track).border(if (focused || bad) 1.5.dp else 1.dp, if (bad) OmColors.Error else if (focused) OmColors.Blue600 else OmColors.Edge, shape) }

/* a word that acts, inside or beside a field, or under a line: « Max », « Paste », « Remove » (in red) */
@Composable
fun SoftAction(text: String, modifier: Modifier = Modifier, danger: Boolean = false, fill: Color = if (danger) OmColors.ChipDown else OmColors.AccentSoft, onClick: () -> Unit) = Box(
    modifier.heightIn(min = 40.dp).clip(RoundedCornerShape(14.dp)).background(fill).pressable(role = Role.Button, onClick = onClick).padding(horizontal = 14.dp), contentAlignment = Alignment.Center,
) { Text(text, style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold), color = if (danger) OmColors.Error else OmColors.Blue600, maxLines = 1) }

/* the lines of a card, a hairline between two of them (starting under the text when [inset] is the width of the logo) */
@Composable
fun <T> CardRows(items: List<T>, key: (T) -> Any, inset: Dp = 0.dp, row: @Composable (T) -> Unit) = Column(Modifier.fillMaxWidth()) {
    items.forEachIndexed { i, x -> androidx.compose.runtime.key(key(x)) {
        if (i > 0) Box(Modifier.fillMaxWidth().padding(start = inset).height(1.dp).background(OmColors.Hairline))
        row(x)
    } }
}

/* a choice already known, one touch away: a pill with its mark; the chosen one has a blue edge */
@Composable
fun Pick(text: String, modifier: Modifier = Modifier, on: Boolean = false, lead: @Composable () -> Unit, onClick: () -> Unit) { val shape = RoundedCornerShape(14.dp)
    Row(modifier.heightIn(min = 44.dp).clip(shape).background(if (on) OmColors.AccentSoft else OmColors.Card).border(if (on) 1.5.dp else 1.dp, if (on) OmColors.Blue600 else OmColors.Edge, shape).semantics { selected = on }.pressable(role = Role.RadioButton, onClick = onClick)
        .padding(horizontal = 12.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) { lead(); Text(text, style = MaterialTheme.typography.labelLarge, color = OmColors.Ink, maxLines = 1, overflow = TextOverflow.Ellipsis) }
}

/* the figures of an amount are always read from left to right, and sit on the side where the line begins */
@Composable
fun amountStyle(style: TextStyle, color: Color = OmColors.Ink) = style.copy(color = color, textDirection = TextDirection.Ltr, textAlign = if (LocalLayoutDirection.current == LayoutDirection.Rtl) TextAlign.Right else TextAlign.Left)

@Composable
fun AmountField(value: String, onValue: (String) -> Unit, label: String, unit: String, tag: String, modifier: Modifier = Modifier, error: String? = null, hint: String = "0", onMax: (() -> Unit)? = null) {
    var focused by remember { mutableStateOf(false) }
    val style = MaterialTheme.typography.headlineMedium
    Column(modifier) {
        BasicTextField(value, { onValue(Validation.typed(it)) }, Modifier.fillMaxWidth().testTag(tag).onFocusChanged { focused = it.isFocused }, singleLine = true, textStyle = amountStyle(style), cursorBrush = SolidColor(OmColors.Blue600),
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal), decorationBox = { field ->
                Column {
                    if (label.isNotEmpty()) FieldLabel(label)
                    Row(Modifier.fillMaxWidth().heightIn(min = 60.dp).fieldBox(focused, error != null).padding(start = 16.dp, end = 10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Box(Modifier.weight(1f), contentAlignment = Alignment.CenterStart) { if (value.isEmpty()) Text(hint, Modifier.fillMaxWidth(), style = amountStyle(if (hint == "0") style else MaterialTheme.typography.titleMedium, OmColors.InkTertiary), maxLines = 1); field() }
                        Text(unit, style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold), color = OmColors.InkSecondary)
                        if (onMax != null) SoftAction(stringResource(R.string.tr_max), Modifier.testTag(tag + "_max"), onClick = onMax)
                    }
                }
            })
        FieldError(error)
    }
}

/* a choice made in a sheet, drawn like the other fields */
@Composable
fun SelectField(label: String, value: String, chosen: Boolean, tag: String, modifier: Modifier = Modifier, error: String? = null, lead: (@Composable () -> Unit)? = null, onClick: () -> Unit) = Column(modifier) {
    if (label.isNotEmpty()) FieldLabel(label)
    Row(Modifier.fillMaxWidth().heightIn(min = 54.dp).fieldBox(false, error != null).testTag(tag).pressable(role = Role.DropdownList, onClick = onClick).padding(horizontal = 16.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        lead?.invoke()
        Text(value, Modifier.weight(1f), style = MaterialTheme.typography.bodyLarge, color = if (chosen) OmColors.Ink else OmColors.InkSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis)
        ChevronDown()
    }
    FieldError(error)
}

/* « label ……… value » lines, a hairline between two of them */
/* [to]: the value goes from one thing to another (« Tron, then BNB Chain »): the chevron between them follows the reading direction */
data class Line(val label: String, val value: String, val strong: Boolean = false, val color: Color = Color.Unspecified, val tag: String? = null, val to: String? = null)

@Composable
fun Lines(lines: List<Line>, modifier: Modifier = Modifier) = Column(modifier.fillMaxWidth()) {
    lines.forEachIndexed { i, l ->
        if (i > 0) Box(Modifier.fillMaxWidth().height(1.dp).background(OmColors.Hairline))
        val style = if (l.strong) MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold) else MaterialTheme.typography.bodyMedium
        Row(Modifier.fillMaxWidth().padding(vertical = 11.dp), horizontalArrangement = Arrangement.spacedBy(16.dp), verticalAlignment = Alignment.CenterVertically) {
            Text(l.label, style = style, color = if (l.strong) OmColors.Ink else OmColors.InkSecondary)
            if (l.to != null) Box(Modifier.weight(1f), contentAlignment = Alignment.CenterEnd) { FromTo(l.value, l.to, style, if (l.tag != null) Modifier.testTag(l.tag) else Modifier) }
            else Text(l.value, Modifier.weight(1f).then(if (l.tag != null) Modifier.testTag(l.tag) else Modifier), style = style.copy(textDirection = TextDirection.Content), color = if (l.color == Color.Unspecified) OmColors.Ink else l.color, textAlign = TextAlign.End)
        }
    }
}

/* the private network every transfer between members goes through */
@Composable
fun AmvoraTag(modifier: Modifier = Modifier) = Row(modifier, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
    LogoMark(size = 18.dp); Text(stringResource(R.string.f_net_amvora), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary, maxLines = 1)
}

/* one thing to know, in a soft band with its icon */
@Composable
fun SoftBand(@DrawableRes icon: Int, text: String, modifier: Modifier = Modifier, warn: Boolean = false) {
    val shape = RoundedCornerShape(20.dp)
    Row(modifier.fillMaxWidth().clip(shape).background((if (warn) OmColors.ChipWarn else OmColors.AccentSoft).compositeOver(OmColors.Card)).border(1.dp, OmColors.Edge, shape).padding(horizontal = 16.dp, vertical = 13.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        OmIcon(icon, null, tint = if (warn) OmColors.Warning else OmColors.Blue600, size = 20.dp)
        Text(text, style = MaterialTheme.typography.bodySmall, color = if (warn) OmColors.Ink else OmColors.InkSecondary, modifier = Modifier.weight(1f))
    }
}

/* a person: the first letter of the (hidden) name in a round mark, then the name */
@Composable
fun PersonLine(name: String, sub: String? = null, modifier: Modifier = Modifier, end: (@Composable () -> Unit)? = null) = Row(modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
    Box(Modifier.size(42.dp).clip(CircleShape).background(OmColors.AccentSoft2), contentAlignment = Alignment.Center) { Text(name.firstOrNull(Char::isLetterOrDigit)?.uppercase().orEmpty(), Modifier.testTag("person_mark"), style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold), color = OmColors.Blue600) }
    Column(Modifier.weight(1f)) {
        Text(name, style = MaterialTheme.typography.titleSmall.copy(textDirection = TextDirection.Content), color = OmColors.Ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
        if (sub != null) Text(sub, style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
    end?.invoke()
}

/* « Paste »: what was last copied on the phone */
@Composable
fun PasteAction(modifier: Modifier = Modifier, onText: (String) -> Unit) {
    val ctx = LocalContext.current
    SoftAction(stringResource(R.string.f_paste), modifier) { (ctx.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager)?.primaryClip?.takeIf { it.itemCount > 0 }?.getItemAt(0)?.coerceToText(ctx)?.toString()?.trim()?.takeIf { it.isNotEmpty() }?.let(onText) }
}

/* one line of a page of details: what it is, then its value; it can be touched (to copy it, to open what it speaks of) */
@Composable fun Hair() = Box(Modifier.fillMaxWidth().height(1.dp).background(OmColors.Hairline))
@Composable
fun Fact(label: String, onClick: (() -> Unit)?, icon: Int?, modifier: Modifier = Modifier, value: @Composable RowScope.() -> Unit) = Row(modifier.fillMaxWidth().then(if (onClick != null) Modifier.pressable(onClick = onClick) else Modifier).heightIn(min = 48.dp).padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp)) {
    Text(label, style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary)
    Row(Modifier.weight(1f), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.End)) { value(); if (icon != null) OmIcon(icon, null, tint = OmColors.InkSecondary, size = 16.dp) }
}

/* what is copied is only the value: neither the invisible marks that keep it left to right, nor the spaces that make a phone number easier to read */
fun copyText(ctx: Context, text: String) {
    val bare = text.filter { it != '\u2066' && it != '\u2069' }
    ctx.getSystemService(ClipboardManager::class.java)?.setPrimaryClip(ClipData.newPlainText("", if (Regex("^\\+[\\d ]+$").matches(bare)) bare.replace(" ", "") else bare))
}
fun shortHash(h: String) = if (h.length > 14) h.take(6) + "…" + h.takeLast(6) else h
