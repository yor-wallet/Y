package com.omwallet.core.ui

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.LayoutDirection
import com.omwallet.core.data.PinResult
import com.omwallet.core.data.PinRules
import com.omwallet.core.design.OmSheet
import com.omwallet.core.design.OmSprings
import com.omwallet.core.design.PinPad
import com.omwallet.core.design.rememberOmHaptics
import com.omwallet.core.network.ApiException
import kotlinx.coroutines.launch

/* The code is verified by the SERVER (verify_pin): on success it returns a one-time grant bound to this account,
   which the money operation consumes. Wrong attempts are counted and locked server-side.
   16.0.0: an account without a code creates it right here (chosen, typed again), then the operation goes on. */
@Composable
fun PinSheet(onGranted: (String) -> Unit, onDismiss: () -> Unit) = PinFlow(false, onGranted, onDismiss)

/* « Sécurité »: creates the code, or changes it (the present code first). The server decides, keeps only the hash of the code, and counts the mistakes. */
@Composable
fun PinChangeSheet(onDone: () -> Unit, onDismiss: () -> Unit) = PinFlow(true, { onDone() }, onDismiss)

private enum class PinStep { Ask, New, Again }

@Composable
private fun PinFlow(change: Boolean, onDone: (String) -> Unit, onDismiss: () -> Unit) {
    val g = omGraph()
    val scope = rememberCoroutineScope()
    val haptics = rememberOmHaptics()
    val res = LocalContext.current.resources                 /* « n attempts left » agrees with the number (plurals: one / few / many… per language) */
    var step by remember { mutableStateOf(PinStep.Ask) }
    var busy by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    var old by remember { mutableStateOf<String?>(null) }
    var first by remember { mutableStateOf("") }
    LaunchedEffect(Unit) { if (runCatching { g.money.hasPin() }.getOrNull() == false && step == PinStep.Ask) step = PinStep.New }
    fun refused(r: PinResult?): String? = when (r) {
        is PinResult.Wrong -> r.remaining?.let { res.getQuantityString(R.plurals.pin_wrong, it, it) } ?: res.getString(R.string.pin_wrong_plain)
        is PinResult.Locked -> res.getString(R.string.pin_locked)
        PinResult.NoPin -> { step = PinStep.New; null }
        else -> res.getString(R.string.e_uncertain)
    }
    fun rule(code: String?): String = res.getString(when (code) { PinRules.Weak -> R.string.pin_e_weak; PinRules.Same -> R.string.pin_e_same; "pin_exists" -> R.string.pin_e_exists; else -> R.string.e_uncertain })
    fun typed(pin: String) {
        error = null
        when (step) {
            PinStep.Ask -> { busy = true; scope.launch {
                val r = try { g.money.verifyPin(pin) } catch (e: ApiException) { null }
                busy = false
                if (r is PinResult.Granted) { haptics.confirm(); if (change) { old = pin; step = PinStep.New } else onDone(r.grant) } else error = refused(r)
            } }
            PinStep.New -> when (val e = PinRules.check(pin, old)) { null -> { first = pin; step = PinStep.Again }; else -> error = rule(e) }
            PinStep.Again -> if (pin != first) error = res.getString(R.string.pin_e_diff) else { busy = true; scope.launch {
                try {
                    val was = old
                    val no = if (was == null) { g.money.setPin(pin); null } else g.money.changePin(was, pin)
                    val r = if (no == null && !change) g.money.verifyPin(pin) else null
                    busy = false
                    when {
                        no != null -> { error = refused(no) }
                        change -> { haptics.confirm(); onDone("") }
                        r is PinResult.Granted -> { haptics.confirm(); onDone(r.grant) }
                        else -> { step = PinStep.Ask; error = refused(r) }
                    }
                } catch (e: ApiException) { busy = false; error = rule(e.code); if (e.code == PinRules.Weak || e.code == PinRules.Same) step = PinStep.New else if (e.code == "pin_exists") step = PinStep.Ask }
            } }
        }
    }
    val rtl = LocalLayoutDirection.current == LayoutDirection.Rtl
    OmSheet(title = stringResource(when (step) { PinStep.New -> R.string.pin_new; PinStep.Again -> R.string.pin_again; else -> if (change) R.string.pin_old else R.string.pin_title }), onDismiss = { if (!busy) onDismiss() }, dismissible = !busy) {
        val covered = GuardTouches()
        AnimatedContent(step, transitionSpec = {
            val d = if ((targetState.ordinal > initialState.ordinal) != rtl) 1 else -1
            (slideInHorizontally(OmSprings.spatial()) { it / 3 * d } + fadeIn(OmSprings.fade(200))) togetherWith (slideOutHorizontally(OmSprings.spatial()) { -it / 3 * d } + fadeOut(OmSprings.fade(120)))
        }, label = "pin") { s ->
            PinPad(
                title = "", subtitle = if (s == PinStep.Ask && !change) stringResource(R.string.pin_sub) else "",
                error = if (covered) stringResource(R.string.pin_covered) else if (s == step) error else null, busy = busy || s != step,
                cancelLabel = stringResource(R.string.cancel), deleteLabel = stringResource(R.string.keypad_delete), onCancel = onDismiss, onComplete = ::typed,
            )
        }
    }
}
