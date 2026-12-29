package com.omwallet.core.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.dp
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmRadius
import com.omwallet.core.design.RefHeader
import com.omwallet.core.design.pressable

/* a page opened on top: the app's header, then its blocks; a new [step] always starts at its top */
@Composable
fun OmPage(title: String, onBack: () -> Unit, step: Any? = null, tag: String = "page", content: LazyListScope.() -> Unit) {
    val list = remember(step) { LazyListState() }
    LazyColumn(Modifier.fillMaxSize().imePadding().testTag(tag), state = list, contentPadding = PaddingValues(bottom = 40.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        item(key = "head") { RefHeader(title, onBack, stringResource(R.string.back)) }
        content()
    }
}

/* the text field of the app. Secrets: never saved, never learned by the keyboard (password type), written left to right. */
@Composable
fun OmTextField(
    value: String, onValue: (String) -> Unit, label: String, tag: String, modifier: Modifier = Modifier, secret: Boolean = false, words: Boolean = false, lines: Int = 1, bad: Boolean = false,
    keyboard: KeyboardType = KeyboardType.Text, code: Boolean = false, onDone: (() -> Unit)? = null,
) {
    var shown by remember { mutableStateOf(false) }
    val hide = secret && !shown
    OutlinedTextField(
        value, onValue, modifier.fillMaxWidth().testTag(tag), label = { Text(label) }, singleLine = lines == 1, minLines = lines, maxLines = maxOf(lines, 1), isError = bad, shape = RoundedCornerShape(OmRadius.S),
        visualTransformation = if (hide) PasswordVisualTransformation() else VisualTransformation.None,
        keyboardOptions = KeyboardOptions(keyboardType = if (secret || words) KeyboardType.Password else keyboard, autoCorrectEnabled = !(secret || words), imeAction = if (onDone != null) ImeAction.Done else ImeAction.Default),
        keyboardActions = KeyboardActions(onDone = { onDone?.invoke() }),
        textStyle = if (code) MaterialTheme.typography.headlineMedium.copy(textDirection = TextDirection.Ltr, textAlign = TextAlign.Center, letterSpacing = androidx.compose.ui.unit.TextUnit(8f, androidx.compose.ui.unit.TextUnitType.Sp))
            else MaterialTheme.typography.bodyLarge.copy(textDirection = if (secret || words) TextDirection.Ltr else TextDirection.Content),
        trailingIcon = if (secret) { { RevealEye(shown) { shown = !shown } } } else null,
        colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = OmColors.Blue600, unfocusedBorderColor = OmColors.Sky300, focusedContainerColor = OmColors.SurfaceBright, unfocusedContainerColor = OmColors.SurfaceBright, errorContainerColor = OmColors.SurfaceBright, focusedTextColor = OmColors.Ink, unfocusedTextColor = OmColors.Ink, cursorColor = OmColors.Blue600),
    )
}

/* the eye at the end of a password field */
@Composable
fun RevealEye(shown: Boolean, onToggle: () -> Unit) {
    val see = stringResource(if (shown) R.string.pw_hide else R.string.pw_show)
    Box(Modifier.size(44.dp).clip(CircleShape).pressable(role = Role.Button, onClick = onToggle).semantics { contentDescription = see }, contentAlignment = Alignment.Center) { OmIcon(if (shown) OmIcons.EyeOff else OmIcons.Eye, null, tint = OmColors.InkSecondary, size = 20.dp) }
}

/* the 6 digits of a code, whatever keyboard they come from (Arabic digits too) */
fun sixDigits(raw: String): String = raw.mapNotNull { c -> Character.digit(c, 10).takeIf { it >= 0 } }.joinToString("").take(6)
