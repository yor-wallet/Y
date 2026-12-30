package com.omwallet.feature.admin

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.OffsetMapping
import androidx.compose.ui.text.input.TransformedText
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.omwallet.core.data.Beneficiary
import com.omwallet.core.data.OmGraph
import com.omwallet.core.data.PayTo
import com.omwallet.core.data.Validation
import com.omwallet.core.data.of
import com.omwallet.core.design.ErrorState
import com.omwallet.core.design.FieldError
import com.omwallet.core.design.FitText
import com.omwallet.core.design.OmBrush
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmPrimaryButton
import com.omwallet.core.design.SkeletonRows
import com.omwallet.core.design.pressable
import com.omwallet.core.network.ApiException
import com.omwallet.core.ui.FieldLabel
import com.omwallet.core.ui.FormCard
import com.omwallet.core.ui.Hair
import com.omwallet.core.ui.OmTextField
import com.omwallet.core.ui.R
import com.omwallet.core.ui.errorRes
import com.omwallet.core.ui.fieldBox
import com.omwallet.core.ui.loadError
import com.omwallet.core.ui.ltr
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.math.BigDecimal

/* 16.0.0 — what the pages of the money desk share, drawn as on the site: the number and its country code, the beneficiary it belongs to, the big amount, the lines of a result. */

/* ---------- the beneficiaries: the only source of a name ---------- */
data class Book(val people: List<Beneficiary>? = null, val error: String? = null, val saving: Boolean = false, val refused: String? = null)
class BookModel(private val g: OmGraph) : ViewModel() {
    private val _s = MutableStateFlow(Book()); val state = _s.asStateFlow()
    init { load() }
    fun load() {
        _s.update { it.copy(error = null) }
        viewModelScope.launch { try { val l = g.beneficiaries.list(); _s.update { it.copy(people = l) } } catch (e: ApiException) { _s.update { it.copy(error = e.code) } } }
    }
    fun add(number: String, name: String, country: String, done: () -> Unit) {
        if (_s.value.saving) return
        _s.update { it.copy(saving = true, refused = null) }
        viewModelScope.launch {
            try { val b = g.beneficiaries.add(number, name, country); _s.update { it.copy(saving = false, people = it.people.orEmpty() + b) }; done() } catch (e: ApiException) { _s.update { it.copy(saving = false, refused = e.code) } }
        }
    }
}

/* ---------- a number ---------- */
/* what is typed or pasted: figures only; a number pasted with its country code loses it */
internal fun localPhone(iso: String, dial: String, raw: String): String {
    val d = raw.mapNotNull { c -> Character.digit(c, 10).takeIf { it >= 0 } }.joinToString("")
    val whole = raw.trim().startsWith("+") || d.startsWith("00") || (iso == "OM" && d.length > 8)
    return (if (whole) PayTo.phone(iso, dial, d)?.let { PayTo.local(iso, dial, it) } else null) ?: d.take(15)
}
/* « 9290 7955 »: the space is only drawn */
private object FourFour : VisualTransformation {
    override fun filter(text: AnnotatedString): TransformedText = if (text.length <= 4) TransformedText(text, OffsetMapping.Identity) else TransformedText(AnnotatedString(text.text.take(4) + " " + text.text.drop(4)), object : OffsetMapping {
        override fun originalToTransformed(offset: Int) = if (offset <= 4) offset else offset + 1
        override fun transformedToOriginal(offset: Int) = if (offset <= 4) offset else offset - 1
    })
}
/* read from left to right in every language. [beside]: the country code in its own box, in front of the field */
@Composable
internal fun PhoneField(value: String, onValue: (String) -> Unit, iso: String, dial: String, label: String, tag: String, hint: String, beside: Boolean = false, error: String? = null) {
    var focused by remember { mutableStateOf(false) }
    val base = if (beside) MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Medium) else MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.SemiBold)
    val style = base.copy(color = OmColors.Ink, textDirection = TextDirection.Ltr, textAlign = TextAlign.Left); val erase = stringResource(R.string.keypad_delete)
    Column(Modifier.fillMaxWidth()) {
        FieldLabel(label)
        CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                if (beside) Box(Modifier.heightIn(min = 48.dp).clip(RoundedCornerShape(16.dp)).background(OmColors.Track).padding(horizontal = 12.dp), contentAlignment = Alignment.Center) { Text("+$dial", style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold), color = OmColors.Ink) }
                BasicTextField(value, { onValue(localPhone(iso, dial, it)) }, Modifier.weight(1f).testTag(tag).onFocusChanged { focused = it.isFocused }.semantics { contentDescription = label }, singleLine = true, textStyle = style, cursorBrush = SolidColor(OmColors.Blue600),
                    visualTransformation = if (iso == "OM") FourFour else VisualTransformation.None, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone), decorationBox = { field ->
                        Row(Modifier.fillMaxWidth().heightIn(min = 58.dp).fieldBox(focused, error != null).padding(start = 16.dp, end = 7.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            if (!beside) Text("+$dial", style = MaterialTheme.typography.titleMedium, color = OmColors.InkSecondary)
                            Box(Modifier.weight(1f), contentAlignment = Alignment.CenterStart) { if (value.isEmpty()) Text(hint, style = base.copy(textDirection = TextDirection.Content), color = OmColors.InkSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis); field() }
                            if (value.isNotEmpty()) Box(Modifier.size(44.dp).clip(CircleShape).pressable(role = Role.Button) { onValue("") }.semantics { contentDescription = erase }, contentAlignment = Alignment.Center) {
                                Box(Modifier.size(32.dp).clip(CircleShape).background(OmColors.AccentSoft2), contentAlignment = Alignment.Center) { OmIcon(OmIcons.Close, null, tint = OmColors.Ink, size = 14.dp) }
                            }
                        }
                    })
            }
        }
        if (error != null) FieldError(error)
    }
}

/* ---------- who it belongs to ---------- */
@Composable
internal fun Initials(text: String, size: Dp = 44.dp, square: Boolean = false, soft: Boolean = false) = Box(
    Modifier.size(size).clip(if (square) RoundedCornerShape(size * .3f) else CircleShape).then(if (soft) Modifier.background(OmColors.AccentSoft2).border(1.dp, OmColors.Edge, CircleShape) else Modifier.background(OmBrush.Primary)), contentAlignment = Alignment.Center,
) { Text(text, style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold), color = if (soft) OmColors.Blue600 else OmColors.OnAccent, maxLines = 1) }

/* [number]: the whole number or account, null while it is being written. A number is said unknown only when the list was read, and once the writing has stopped. */
@Composable
internal fun Recipient(vm: BookModel, s: Book, number: String?, shown: String, country: String, account: Boolean, found: Beneficiary?) {
    if (number == null) return
    val why = s.error
    if (s.people == null) { if (why != null) Box(Modifier.testTag("be_retry")) { ErrorState(loadError(why), stringResource(R.string.retry)) { vm.load() } } else SkeletonRows(1); return }
    if (found != null) { Known(found, shown); return }
    var calm by remember(number) { mutableStateOf(false) }; LaunchedEffect(number) { delay(500); calm = true }
    if (calm) Unknown(vm, s, number, shown, country, account)
}
@Composable
private fun Known(b: Beneficiary, shown: String) {
    val shape = RoundedCornerShape(20.dp); val lang = LocalConfiguration.current.locales[0]
    Row(Modifier.fillMaxWidth().clip(shape).background(OmColors.AccentSoft).border(1.dp, OmColors.Success.copy(alpha = .5f), shape).testTag("be_found").semantics(mergeDescendants = true) {}.padding(14.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Initials(b.initials)
        Column(Modifier.weight(1f)) {
            Text(stringResource(R.string.rc_ben).uppercase(lang), style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold), color = OmColors.InkSecondary, maxLines = 1)
            Text(b.shown, style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold, textDirection = TextDirection.Content), color = OmColors.Ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(ltr(shown), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        Box(Modifier.size(30.dp).clip(CircleShape).background(OmColors.ChipUp), contentAlignment = Alignment.Center) { OmIcon(OmIcons.Check, null, tint = OmColors.Success, size = 16.dp) }
    }
}
@Composable
private fun Unknown(vm: BookModel, s: Book, number: String, shown: String, country: String, account: Boolean) {
    val shape = RoundedCornerShape(20.dp)
    var adding by remember(number) { mutableStateOf(false) }; var name by remember(number) { mutableStateOf("") }; var short by remember(number) { mutableStateOf(false) }
    Row(Modifier.fillMaxWidth().clip(shape).background(OmColors.ChipDown).border(1.dp, OmColors.Error.copy(alpha = .45f), shape).testTag("be_unknown").semantics(mergeDescendants = true) {}.padding(14.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Box(Modifier.size(42.dp).border(1.5.dp, OmColors.Error, CircleShape), contentAlignment = Alignment.Center) { OmIcon(OmIcons.Warn, null, tint = OmColors.Error, size = 20.dp) }
        Column(Modifier.weight(1f)) {
            Text(stringResource(R.string.be_nf), style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold), color = OmColors.Error)
            Text(ltr(shown), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(stringResource(if (account) R.string.be_nf_a else R.string.be_nf_d), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary)
        }
    }
    if (!adding) Row(Modifier.heightIn(min = 44.dp).clip(RoundedCornerShape(50)).background(OmColors.AccentSoft).border(1.dp, OmColors.Edge, RoundedCornerShape(50)).testTag("be_add").pressable(role = Role.Button) { adding = true }.padding(horizontal = 18.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        OmIcon(OmIcons.Plus, null, tint = OmColors.Blue600, size = 16.dp); Text(stringResource(R.string.be_add), style = MaterialTheme.typography.labelLarge, color = OmColors.Blue600)
    } else {
        OmTextField(name, { name = it.take(80); short = false }, stringResource(R.string.be_name), "be_name", error = if (short) stringResource(R.string.be_short) else s.refused?.let { stringResource(errorRes(it)) })
        OmPrimaryButton(stringResource(R.string.be_save), Modifier.testTag("be_save"), loading = s.saving) { if (name.trim().length < 2) short = true else vm.add(number, name, country) {} }
    }
}

/* the latest of the country, three on a line */
@Composable
internal fun People(all: List<Beneficiary>, iso: String, dial: String, chosen: String?, onPick: (Beneficiary, String) -> Unit) {
    val list = remember(all, iso) { all.of(iso, dial).mapNotNull { b -> PayTo.phone(iso, dial, b.digits)?.let { b to it } } }
    if (list.isNotEmpty()) FormCard(stringResource(R.string.mt_people) + " · " + list.size) {
        Column(verticalArrangement = Arrangement.spacedBy(16.dp)) { list.chunked(3).forEach { line ->
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                line.forEach { (b, full) ->
                    val on = b.id == chosen
                    Column(Modifier.weight(1f).clip(RoundedCornerShape(18.dp)).testTag("ben_" + b.id).semantics { selected = on }.pressable(role = Role.RadioButton) { onPick(b, PayTo.local(iso, dial, full)) }.padding(vertical = 4.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                        Initials(b.initials, 56.dp, soft = !on)
                        Text(b.shown, Modifier.padding(top = 6.dp), style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold, textDirection = TextDirection.Content), color = if (on) OmColors.Blue600 else OmColors.Ink, textAlign = TextAlign.Center, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        FitText(ltr(PayTo.shown(iso, full)), Modifier.fillMaxWidth(), MaterialTheme.typography.bodySmall, OmColors.InkSecondary, 8f)
                    }
                }
                repeat(3 - line.size) { Spacer(Modifier.weight(1f)) }
            }
        } }
    }
}

/* ---------- how much ---------- */
@Composable internal fun Dp.words() = with(LocalDensity.current) { toSp() }          /* a figure this big does not need the text size of the phone on top of it */
/* rials go down to the baisa: a fourth decimal is not written */
internal fun rialsTyped(old: String, raw: String): String = Validation.typed(raw).let { if (Regex("^\\d{0,7}(\\.\\d{0,3})?$").matches(it)) it else old }
@Composable
internal fun BigAmount(value: String, onValue: (String) -> Unit, tag: String, label: String, hint: String, symbol: Boolean) {
    val focus = remember { FocusRequester() }; val n = value.ifEmpty { hint }.length
    val style = MaterialTheme.typography.displaySmall.copy(fontSize = (if (n <= 5) 60.dp else if (n <= 7) 50.dp else if (n <= 9) 42.dp else 34.dp).words(), lineHeight = 68.dp.words(), fontWeight = FontWeight.Bold, color = OmColors.Ink, textDirection = TextDirection.Ltr)          /* never centred here: in a field of one line that pushes the figures out of sight; the row centres them */
    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
        Row(Modifier.fillMaxWidth().clickable(remember { MutableInteractionSource() }, null) { focus.requestFocus() }, verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp, Alignment.CenterHorizontally)) {
            if (symbol) OmIcon(OmIcons.Rial, "OMR", tint = OmColors.Blue600, size = 42.dp)
            BasicTextField(value, { onValue(rialsTyped(value, it)) }, Modifier.width(IntrinsicSize.Min).widthIn(min = 44.dp).focusRequester(focus).testTag(tag).semantics { contentDescription = label }, singleLine = true, textStyle = style, cursorBrush = SolidColor(OmColors.Blue600),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal), decorationBox = { field -> Box(contentAlignment = Alignment.CenterStart) { if (value.isEmpty()) Text(hint, style = style, color = OmColors.InkTertiary, maxLines = 1, softWrap = false); field() } })
        }
    }
}
@Composable
internal fun AmountPills(values: List<Int>, value: String, onPick: (String) -> Unit) = Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
    val now = value.toBigDecimalOrNull(); val shape = RoundedCornerShape(50)
    values.forEach { n ->
        val on = now?.compareTo(BigDecimal(n)) == 0
        Box(Modifier.weight(1f).heightIn(min = 48.dp).clip(shape).then(if (on) Modifier.background(OmBrush.Primary) else Modifier.background(OmColors.Track)).border(1.dp, OmColors.Edge, shape).testTag("chip_$n").semantics { selected = on }.pressable(role = Role.RadioButton) { onPick(n.toString()) }, contentAlignment = Alignment.Center) {
            Text(n.toString(), style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold), color = if (on) OmColors.OnAccent else OmColors.Ink)
        }
    }
}

/* ---------- how it ended ---------- */
@Composable
internal fun RowTile(icon: Int) = Box(Modifier.size(38.dp).clip(RoundedCornerShape(12.dp)).background(OmColors.AccentSoft), contentAlignment = Alignment.Center) { OmIcon(icon, null, tint = OmColors.Blue600, size = 20.dp) }
class ResultLine(val icon: Int, val label: Int, val value: String)
@Composable
internal fun ResultLines(lines: List<ResultLine>) = Column(Modifier.fillMaxWidth()) {
    lines.forEachIndexed { i, l ->
        if (i > 0) Hair()
        Row(Modifier.fillMaxWidth().heightIn(min = 58.dp).semantics(mergeDescendants = true) {}.padding(horizontal = 16.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            RowTile(l.icon); Text(stringResource(l.label), style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary)
            Text(l.value, Modifier.weight(1f), style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold), color = OmColors.Ink, textAlign = TextAlign.End)
        }
    }
}
/* the ways out of a result, as many on a line as there is room for */
@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun Links(vararg links: Triple<Int, String, () -> Unit>) = FlowRow(Modifier.fillMaxWidth().padding(horizontal = 8.dp), horizontalArrangement = Arrangement.SpaceEvenly) {
    links.forEach { (label, tag, go) -> Box(Modifier.heightIn(min = 46.dp).clip(RoundedCornerShape(14.dp)).testTag(tag).pressable(role = Role.Button, onClick = go).padding(horizontal = 8.dp), contentAlignment = Alignment.Center) { Text(stringResource(label), style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold), color = OmColors.Blue600, maxLines = 1) } }
}
