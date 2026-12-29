package com.omwallet.app

import androidx.compose.foundation.Image
import androidx.compose.ui.graphics.Brush
import com.omwallet.core.design.riseIn
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmPrimaryButton
import com.omwallet.core.design.OmRadius
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.GlassCard
import com.omwallet.core.design.LogoMark
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.draw.clip
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.dp
import com.omwallet.core.data.Validation
import com.omwallet.core.design.FieldError
import com.omwallet.core.design.pressable
import com.omwallet.core.design.rememberOmHaptics
import com.omwallet.core.network.ApiException
import com.omwallet.core.ui.R
import com.omwallet.core.ui.errorText
import com.omwallet.core.ui.omGraph
import com.omwallet.core.ui.openUrl
import kotlinx.coroutines.launch

@Composable
fun LoginScreen(onSignUp: () -> Unit = {}) {
    val g = omGraph()
    val scope = rememberCoroutineScope()
    val ctx = LocalContext.current
    val haptics = rememberOmHaptics()
    var email by rememberSaveable { mutableStateOf("") }
    var password by rememberSaveable { mutableStateOf("") }; var reveal by androidx.compose.runtime.remember { mutableStateOf(false) }
    var tried by rememberSaveable { mutableStateOf(false) }
    var busy by rememberSaveable { mutableStateOf(false) }
    var error by rememberSaveable { mutableStateOf(g.auth.closedFor) }
    val emailErr = if (tried && !Validation.emailOk(email)) stringResource(R.string.login_e_email) else null
    val passErr = if (tried && password.isEmpty()) stringResource(R.string.login_e_password) else null
    val colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = OmColors.Blue600, unfocusedBorderColor = OmColors.Edge, focusedContainerColor = OmColors.Track, unfocusedContainerColor = OmColors.Card, cursorColor = OmColors.Blue600, focusedLeadingIconColor = OmColors.Blue600)

    var forgot by rememberSaveable { mutableStateOf(false) }
    if (forgot) ForgotSheet(email) { forgot = false }

    fun submit() {
        tried = true; error = null
        if (!Validation.emailOk(email) || password.isEmpty() || busy) return
        busy = true
        scope.launch {
            try { g.auth.signIn(email, password); haptics.confirm() }
            catch (e: ApiException) { error = e.code; haptics.warn() }
            finally { busy = false }
        }
    }

    /* 15.5.0 — the site's sign-in: the gradient symbol, the title and its line, the two fields on the page itself (no card), the link to the right,
       the gradient button, « or » and Google, then the sign-up link. */
    Column(
        Modifier.fillMaxSize().statusBarsPadding().imePadding().verticalScroll(rememberScrollState()).padding(horizontal = 22.dp, vertical = 20.dp),
    ) {
        LogoMark(Modifier.align(Alignment.CenterHorizontally).riseIn(0), size = 84.dp)
        com.omwallet.core.design.BrandName(Modifier.align(Alignment.CenterHorizontally).padding(top = 12.dp).riseIn(0))
        Spacer(Modifier.height(26.dp))
        Text(stringResource(R.string.login_title), style = MaterialTheme.typography.displaySmall, color = OmColors.Ink, modifier = Modifier.riseIn(1))
        Spacer(Modifier.height(6.dp))
        Text(stringResource(R.string.login_sub), style = MaterialTheme.typography.bodyLarge, color = OmColors.InkSecondary, modifier = Modifier.riseIn(1))
        Spacer(Modifier.height(26.dp))
        Column(Modifier.fillMaxWidth().riseIn(2)) {
            OutlinedTextField(
                email, { email = it.trim(); error = null }, placeholder = { Text(stringResource(R.string.email)) }, singleLine = true, isError = emailErr != null, modifier = Modifier.fillMaxWidth(),
                leadingIcon = { OmIcon(com.omwallet.core.design.OmIcons.Mail, null, tint = OmColors.InkSecondary) },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email, imeAction = ImeAction.Next), shape = RoundedCornerShape(OmRadius.S), colors = colors,
                textStyle = MaterialTheme.typography.bodyLarge.copy(textDirection = TextDirection.Ltr),
            )
            FieldError(emailErr)
            Spacer(Modifier.height(12.dp))
            OutlinedTextField(
                password, { password = it; error = null }, placeholder = { Text(stringResource(R.string.password)) }, singleLine = true, isError = passErr != null, modifier = Modifier.fillMaxWidth(),
                leadingIcon = { OmIcon(com.omwallet.core.design.OmIcons.Lock, null, tint = OmColors.InkSecondary) },
                visualTransformation = if (reveal) androidx.compose.ui.text.input.VisualTransformation.None else PasswordVisualTransformation(), trailingIcon = { com.omwallet.core.ui.RevealEye(reveal) { reveal = !reveal } },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Done),
                keyboardActions = androidx.compose.foundation.text.KeyboardActions(onDone = { submit() }), shape = RoundedCornerShape(OmRadius.S), colors = colors,
            )
            FieldError(passErr ?: error?.let { errorText(it) })
            Text(
                stringResource(R.string.login_forgot), style = MaterialTheme.typography.titleSmall, color = OmColors.Blue600,
                modifier = Modifier.align(Alignment.End).padding(top = 6.dp).pressable { forgot = true }.padding(vertical = 8.dp),
            )
            Spacer(Modifier.height(10.dp))
            OmPrimaryButton(stringResource(R.string.login_btn), loading = busy) { submit() }
            if (GoogleSignIn.available) {
                Row(Modifier.fillMaxWidth().padding(vertical = 16.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Box(Modifier.weight(1f).height(1.dp).background(OmColors.Edge))
                    Text(stringResource(R.string.or_sep), style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary)
                    Box(Modifier.weight(1f).height(1.dp).background(OmColors.Edge))
                }
                com.omwallet.core.design.OmSecondaryButton(stringResource(R.string.google_btn), enabled = !busy) {
                    error = null; busy = true
                    scope.launch {
                        try {
                            val t = GoogleSignIn.token(ctx)
                            if (t != null) { g.auth.signInWithGoogle(t.idToken, t.rawNonce); haptics.confirm() }
                        }
                        catch (e: ApiException) { error = e.code; haptics.warn() }
                        catch (e: kotlinx.coroutines.CancellationException) { throw e }
                        catch (e: Exception) { error = "google"; haptics.warn() }          /* closed sheet, no Google account, no network */
                        finally { busy = false }
                    }
                }
            }
        }
        Spacer(Modifier.height(20.dp))
        Text(
            stringResource(R.string.login_signup), style = MaterialTheme.typography.titleSmall, color = OmColors.Blue600, textAlign = TextAlign.Center,
            modifier = Modifier.fillMaxWidth().pressable { onSignUp() }.padding(vertical = 12.dp),     /* 14.5.2: in the app itself */
        )
    }
}

/* « Forgot password »: the e-mail link opens the page where the new password is chosen. The answer is the same whether the address has an account or not. */
@Composable
private fun ForgotSheet(first: String, onClose: () -> Unit) {
    val g = omGraph(); val scope = rememberCoroutineScope(); val haptics = rememberOmHaptics()
    var email by rememberSaveable { mutableStateOf(first) }; var busy by rememberSaveable { mutableStateOf(false) }; var sent by rememberSaveable { mutableStateOf(false) }; var error by rememberSaveable { mutableStateOf<String?>(null) }
    fun send() {
        if (busy) return
        if (!Validation.emailOk(email)) { error = "email"; return }
        busy = true; error = null
        scope.launch { try { g.security.sendPasswordLink(email); haptics.confirm(); sent = true } catch (e: ApiException) { haptics.warn(); error = e.code } finally { busy = false } }
    }
    com.omwallet.core.design.OmSheet(stringResource(R.string.login_forgot), onClose) {
        if (sent) {
            Box(Modifier.fillMaxWidth().padding(vertical = 10.dp), contentAlignment = Alignment.Center) { com.omwallet.core.design.SuccessMark(size = 72.dp) }
            Text(stringResource(R.string.forgot_done), style = MaterialTheme.typography.titleMedium, color = OmColors.Ink, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
            OmPrimaryButton(stringResource(R.string.close), onClick = onClose)
        } else {
            com.omwallet.core.ui.OmTextField(email, { email = it.trim(); error = null }, stringResource(R.string.email), "forgot_email", bad = error != null, keyboard = KeyboardType.Email, onDone = { send() })
            FieldError(when (error) { null -> null; "email" -> stringResource(R.string.login_e_email); else -> errorText(error) })
            OmPrimaryButton(stringResource(R.string.forgot_send), loading = busy) { send() }
        }
    }
}
