package com.omwallet.feature.usbkey

import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.Crossfade
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.omwallet.core.data.Names
import com.omwallet.core.data.UsbKeyItem
import com.omwallet.core.design.AssetLogo
import com.omwallet.core.design.ChipTone
import com.omwallet.core.design.FieldError
import com.omwallet.core.design.GlassCard
import com.omwallet.core.design.IosFooter
import com.omwallet.core.design.IosGroup
import com.omwallet.core.design.IosRow
import com.omwallet.core.design.IosSectionHeader
import com.omwallet.core.design.LoopVideo
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmPrimaryButton
import com.omwallet.core.design.OmSecondaryButton
import com.omwallet.core.design.SkeletonRows
import com.omwallet.core.design.SlideToConfirm
import com.omwallet.core.design.SlidingSegments
import com.omwallet.core.design.StatusChip
import com.omwallet.core.design.SuccessMark
import com.omwallet.core.design.cascade
import com.omwallet.core.design.pressable
import com.omwallet.core.design.rememberOmHaptics
import com.omwallet.core.security.UsbKey
import com.omwallet.core.security.UsbKeyFile
import com.omwallet.core.ui.PinSheet
import com.omwallet.core.ui.R
import com.omwallet.core.ui.ltr
import com.omwallet.core.ui.omViewModel
import java.math.BigDecimal

/* ============================================================
   16.0.0 — USB KEY, the screens: my keys · create · load · use (restore, send, withdraw elsewhere).
   Same rules as the website: balances and rights are the server's, creating and loading are the owner's, anyone holding a key can use it.
   ============================================================ */

/* ---------- my keys ---------- */
@Composable
fun UsbKeysScreen(onBack: () -> Unit, onNew: () -> Unit, onLoad: (String) -> Unit, onUse: () -> Unit) {
    val vm = omViewModel { HubViewModel(it) }; val s by vm.state.collectAsStateWithLifecycle()
    val storage = rememberKeyStorage(); val port by storage.port.collectAsStateWithLifecycle(Port.Empty)
    LifecycleResumeEffect(Unit) { vm.load(); onPauseOrDispose { } }
    val l = s.list
    Page(stringResource(R.string.uk_t), onBack) {
        /* the film of the key; the live port takes its place as soon as something is plugged in */
        item { Crossfade(port is Port.Empty, Side, label = "hero") { alone ->
            if (alone) Box(Modifier.fillMaxWidth().aspectRatio(1.32f).clip(RoundedCornerShape(32.dp)).background(Color(0xFF030A1F))) { LoopVideo(com.omwallet.feature.usbkey.R.raw.key_loop, com.omwallet.feature.usbkey.R.drawable.key_loop_poster, Modifier.fillMaxSize()) }
            else KeyStage(port)
        } }
        if (l != null && !l.enabled) { item { GlassCard(Side) { Text(stringResource(R.string.uk_e_usb_disabled), style = MaterialTheme.typography.bodyLarge, color = OmColors.Ink) } }; return@Page }
        item { Column(Side, verticalArrangement = Arrangement.spacedBy(10.dp)) {
            OmPrimaryButton(stringResource(R.string.uk_use), Modifier.testTag("uk_use"), onClick = onUse)
            if (l?.owner == true) OmSecondaryButton(stringResource(R.string.uk_new), Modifier.testTag("uk_new"), onClick = onNew)
        } }
        when {
            l == null && s.error != null -> item { Box(Side) { FieldError(say(s.error)) } }
            l == null -> item { SkeletonRows(2, Side) }
            l.owner -> {
                item { IosSectionHeader(stringResource(R.string.uk_mine)) }
                if (l.keys.isEmpty()) item { Text(stringResource(R.string.uk_none), style = MaterialTheme.typography.bodyLarge, color = OmColors.InkSecondary, modifier = Modifier.padding(horizontal = 32.dp)) }
                l.keys.forEachIndexed { i, k -> item(key = k.id) { KeyCard(k, Modifier.cascade(i), onLoad = { onLoad(k.id) }, onOpen = onUse) } }
            }
        }
        item { IosFooter(stringResource(R.string.uk_server)) }
    }
}

@Composable
private fun KeyCard(k: UsbKeyItem, modifier: Modifier, onLoad: () -> Unit, onOpen: () -> Unit) {
    GlassCard(Side.then(modifier), spacing = 12.dp) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Box(Modifier.size(46.dp).clip(RoundedCornerShape(16.dp)).background(OmColors.AccentSoft), contentAlignment = Alignment.Center) { OmIcon(OmIcons.Usb, null, tint = OmColors.Blue600, size = 24.dp) }
            Box(Modifier.weight(1f)) { Text(k.label, style = MaterialTheme.typography.titleMedium, color = OmColors.Ink, maxLines = 1) }
            StatusChip(stringResource(if (!k.active) R.string.uk_st_off else if (k.proven) R.string.uk_st_ok else R.string.uk_st_wait), if (!k.active) ChipTone.Neutral else if (k.proven) ChipTone.Success else ChipTone.Pending)
        }
        Balances(k.balances)
        if (k.active) Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            if (k.proven) OmPrimaryButton(stringResource(R.string.uk_load), Modifier.weight(1f).testTag("uk_load_${k.id}"), onClick = onLoad)
            OmSecondaryButton(stringResource(if (k.proven) R.string.uk_open_it else R.string.uk_reread), Modifier.weight(1f), onClick = onOpen)
        }
    }
}

/* ---------- create ---------- */
@Composable
fun UsbNewScreen(onBack: () -> Unit, onLoad: (String) -> Unit) {
    val storage = rememberKeyStorage(); val vm = omViewModel { CreateViewModel(it, storage) }
    val s by vm.state.collectAsStateWithLifecycle(); val port by storage.port.collectAsStateWithLifecycle(Port.Empty)
    val texts = UsbKeyFile.Texts(java.util.Locale.getDefault().language.takeIf { it in setOf("fr", "ar") } ?: "en", if (LocalLayoutDirection.current == LayoutDirection.Rtl) "rtl" else "ltr",
        stringResource(R.string.uk_f_title), stringResource(R.string.uk_f_intro), stringResource(R.string.uk_f_offline), stringResource(R.string.uk_pass), stringResource(R.string.uk_f_show), stringResource(R.string.uk_f_bad))
    LaunchedEffect(texts.lang) { vm.texts(texts) }
    val back = { if (!s.busy && !vm.back()) onBack() }
    BackHandler(enabled = s.busy || s.step == CreateStep.Words || s.step == CreateStep.Check) { back() }
    KeepAwake(s.step == CreateStep.Words || s.busy)

    val title = stringResource(when (s.step) { CreateStep.Form -> R.string.uk_new; CreateStep.Words -> R.string.uk_words_t; CreateStep.Check -> R.string.uk_check_t; CreateStep.Write -> R.string.uk_file_t; CreateStep.Done -> R.string.uk_done_t })
    var label by remember { mutableStateOf("") }; var pw by remember { mutableStateOf("") }; var pw2 by remember { mutableStateOf("") }
    val answers = remember { mutableStateMapOf<Int, String>() }
    var away by remember { mutableStateOf<String?>(null) }
    val elsewhere = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("text/html")) { it?.let(vm::writeTo) }
    Page(title, back, s.step) {
        when (s.step) {
            CreateStep.Form -> {
                item { GlassCard(Side, strong = true, spacing = 10.dp) {
                    KeyField(label, { label = it.take(40) }, stringResource(R.string.uk_label), "uk_f_label", bad = s.error == "label_required")
                    KeyField(pw, { pw = it }, stringResource(R.string.uk_pw), "uk_f_pw", secret = true, bad = s.error == "pw_short")
                    KeyField(pw2, { pw2 = it }, stringResource(R.string.uk_pw2), "uk_f_pw2", secret = true, bad = s.error == "pw_diff")
                    FieldError(say(s.error))
                } }
                item { OmPrimaryButton(stringResource(R.string.uk_make), Side.testTag("uk_make"), loading = s.busy) { vm.make(label, pw, pw2) } }
            }
            CreateStep.Words -> {
                item { Text(stringResource(R.string.uk_words_w), style = MaterialTheme.typography.bodyMedium, color = OmColors.Ink, modifier = Modifier.padding(horizontal = 20.dp)) }
                item { WordSheet(s.words) }
                item { OmPrimaryButton(stringResource(R.string.uk_noted), Side.testTag("uk_noted")) { pw = ""; pw2 = ""; answers.clear(); vm.noted() } }
            }
            CreateStep.Check -> {
                item { GlassCard(Side, strong = true, spacing = 10.dp) {
                    s.ask.forEach { i -> KeyField(answers[i].orEmpty(), { answers[i] = it.trim().lowercase() }, stringResource(R.string.uk_word_n, i + 1), "uk_c_${i + 1}", words = true, bad = s.wrongWord == i + 1) }
                    FieldError(s.error?.let { e -> say(e) + (s.wrongWord?.let { " (" + stringResource(R.string.uk_word_n, it) + ")" } ?: "") })
                } }
                item { OmPrimaryButton(stringResource(R.string.uk_check_go), Side.testTag("uk_check"), loading = s.busy) { vm.check(answers) } }
            }
            CreateStep.Write -> {
                item { KeyStage(port, Side, if (s.busy) StageMode.Writing else StageMode.Port, s.progress) }
                item { Box(Side) { FieldError(say(s.error ?: away)) } }
                val d = (port as? Port.Ready)?.drive
                if (d != null && d.open) item { OmPrimaryButton(stringResource(R.string.uk_write), Side.testTag("uk_write"), loading = s.busy) { away = null; vm.write(d) } }
                else if (d != null) item { AllowButton(d, storage) { away = it } }
                item { OmSecondaryButton(stringResource(R.string.uk_elsewhere), Side.testTag("uk_elsewhere"), enabled = !s.busy) { runCatching { elsewhere.launch(vm.fileName) } } }
            }
            CreateStep.Done -> {
                item { KeyStage(port, Side, if (port is Port.Ready) StageMode.Done else StageMode.Port, 1f) }
                item { GlassCard(Side, spacing = 12.dp) {
                    Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) { SuccessMark(size = 72.dp) }
                    Text(s.label, style = MaterialTheme.typography.titleLarge, color = OmColors.Ink, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
                } }
                item { Column(Side, verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OmPrimaryButton(stringResource(R.string.uk_load_t), Modifier.testTag("uk_to_load")) { s.keyId?.let(onLoad) }
                    OmSecondaryButton(stringResource(R.string.uk_ok), Modifier.testTag("uk_finish"), onClick = onBack)
                } }
            }
        }
    }
    if (s.askCode) PinSheet(onGranted = vm::register, onDismiss = vm::codeCancelled)
}

/* the 24 words, numbered; always left to right, like the words themselves */
@Composable
private fun WordSheet(words: List<String>) {
    androidx.compose.runtime.CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
        GlassCard(Side, strong = true, spacing = 8.dp) {
            words.chunked(2).forEachIndexed { r, pair -> Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                pair.forEachIndexed { c, w -> val n = r * 2 + c + 1
                    Row(Modifier.weight(1f).clip(RoundedCornerShape(14.dp)).background(OmColors.Track).border(1.dp, OmColors.Edge, RoundedCornerShape(14.dp)).padding(horizontal = 12.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(n.toString(), style = MaterialTheme.typography.labelMedium, color = OmColors.InkSecondary, modifier = Modifier.widthIn(min = 18.dp))
                        Text(w, style = MaterialTheme.typography.titleMedium, color = OmColors.Ink, maxLines = 1, modifier = Modifier.testTag("uk_w_$n"))
                    } }
            } }
        }
    }
}

@Composable private fun KeepAwake(on: Boolean) { val v = LocalView.current; DisposableEffect(on) { v.keepScreenOn = on; onDispose { v.keepScreenOn = false } } }

/* ---------- load ---------- */
@Composable
fun UsbLoadScreen(keyId: String, onBack: () -> Unit) {
    val vm = omViewModel(key = "load-$keyId") { LoadViewModel(it, keyId) }; val s by vm.state.collectAsStateWithLifecycle()
    val done = s.done; val coins = s.coins
    Page(stringResource(R.string.uk_load_t), onBack, done != null) {
        if (done != null) {
            item { Result(stringResource(R.string.uk_loaded, qty(done.amount, done.asset), s.item?.label.orEmpty()), null, null, done.reference) }
            item { OmPrimaryButton(stringResource(R.string.uk_ok), Side.testTag("uk_finish"), onClick = onBack) }
            return@Page
        }
        s.item?.let { k -> item { GlassCard(Side, spacing = 12.dp) { Text(k.label, style = MaterialTheme.typography.titleMedium, color = OmColors.Ink); Balances(k.balances) } } }
        if (s.item == null && s.error != null) { item { Box(Side) { FieldError(say(s.error)) } }; return@Page }
        if (coins == null || s.item == null) { item { SkeletonRows(3, Side) }; return@Page }
        if (coins.isEmpty()) { item { Text(stringResource(R.string.uk_no_bal), style = MaterialTheme.typography.bodyLarge, color = OmColors.InkSecondary, modifier = Modifier.padding(horizontal = 20.dp)) }; return@Page }
        item { CoinPicker(coins, s.asset, vm::asset) }
        coins.firstOrNull { it.asset == s.asset }?.let { c -> item { AmountCard(c.asset, s.amount, c.max, s.error, vm::amount) } }
        item { OmPrimaryButton(stringResource(R.string.uk_load_t), Side.testTag("uk_load_go"), loading = s.busy) { vm.check() } }
    }
    if (s.askCode) PinSheet(onGranted = vm::load, onDismiss = vm::codeCancelled)
}

/* ---------- use ---------- */
@Composable
fun UsbUseScreen(onBack: () -> Unit, onWithdraw: (String) -> Unit) {
    val storage = rememberKeyStorage(); val vm = omViewModel { UseViewModel(it, storage) }
    val s by vm.state.collectAsStateWithLifecycle(); val port by storage.port.collectAsStateWithLifecycle(Port.Empty)
    LaunchedEffect(port) { vm.portChanged(port) }
    val haptics = rememberOmHaptics(); LaunchedEffect(s.notice) { if (s.notice != null) haptics.warn() }
    val back = { if (!vm.back()) { vm.lock(); onBack() } }
    BackHandler(enabled = s.step != UseStep.Open) { if (s.step == UseStep.Home) vm.lock() else vm.back() }
    KeepAwake(s.busy)
    val title = when (s.step) { UseStep.Open -> stringResource(R.string.uk_open_t); UseStep.Home -> s.info?.label.orEmpty(); UseStep.Done -> stringResource(if (s.op == UseOp.Send) R.string.uk_sent else R.string.uk_restored)
        else -> stringResource(when (s.op) { UseOp.Restore -> R.string.uk_restore; UseOp.Send -> R.string.uk_send; UseOp.Out -> R.string.uk_out }) }
    /* any touch keeps the key open; three minutes without one close it */
    Box(Modifier.fillMaxSize().pointerInput(Unit) { awaitPointerEventScope { while (true) { awaitPointerEvent(androidx.compose.ui.input.pointer.PointerEventPass.Initial); vm.touch() } } }) {
        Page(title, back, s.step) {
            s.notice?.let { n -> item(key = "notice") { Row(Side.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(OmColors.ChipWarn).padding(14.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) { OmIcon(OmIcons.Shield, null, tint = OmColors.Warning, size = 20.dp); Text(say(n).orEmpty(), style = MaterialTheme.typography.bodyMedium, color = OmColors.Ink) } } }
            when (s.step) {
                UseStep.Open -> open(s, port, storage, vm)
                UseStep.Home -> home(s, vm)
                UseStep.Form -> form(s, vm)
                UseStep.Confirm -> {
                    item { GlassCard(Side, strong = true, spacing = 14.dp) {
                        Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) { AssetLogo(s.asset, 56.dp) }
                        Text(ltr(qty(BigDecimal(s.amount), s.asset)), style = MaterialTheme.typography.displaySmall, color = OmColors.Ink, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
                        Line(stringResource(R.string.uk_from), s.info?.label.orEmpty())
                        if (s.op == UseOp.Send) s.who.found?.let { Line(stringResource(R.string.uk_who), it.displayName, strong = true); Line(stringResource(R.string.acc_id), Names.shownId(it.yorId)) }
                        FieldError(say(s.error))
                    } }
                    item { SlideToConfirm(stringResource(if (s.op == UseOp.Send) R.string.uk_slide_send else R.string.uk_slide_rest), stringResource(R.string.uk_signing), s.busy, Side.testTag("uk_slide"), failed = s.error, onConfirm = vm::submit) }
                }
                UseStep.Done -> {
                    s.moved?.let { m -> item { Result(null, m.asset, qty(m.amount, m.asset), m.reference, if (s.op == UseOp.Send) s.who.found?.displayName else null) } }
                    if (s.op == UseOp.Out) item { OmPrimaryButton(stringResource(R.string.uk_out), Side.testTag("uk_out_go")) { val a = s.moved?.asset ?: s.asset; vm.lock(); onWithdraw(a) } }
                    item { if (s.op == UseOp.Out) OmSecondaryButton(stringResource(R.string.uk_ok), Side.testTag("uk_done")) { vm.home() } else OmPrimaryButton(stringResource(R.string.uk_ok), Side.testTag("uk_done")) { vm.home() } }
                }
            }
        }
    }
}

private fun androidx.compose.foundation.lazy.LazyListScope.open(s: UseState, port: Port, storage: KeyStorage, vm: UseViewModel) {
    item { SlidingSegments(listOf(stringResource(R.string.uk_seg_usb), stringResource(R.string.uk_seg_words)), if (s.byWords) 1 else 0, { vm.byWords(it == 1) }, Side.fillMaxWidth(), spread = true) }
    if (s.byWords) item { ByWords(s, vm) } else item { ByStick(s, port, storage, vm) }
}

@Composable
private fun ByStick(s: UseState, port: Port, storage: KeyStorage, vm: UseViewModel) {
    val d = (port as? Port.Ready)?.drive; var pw by remember { mutableStateOf("") }; var away by remember { mutableStateOf<String?>(null) }
    var found by remember { mutableStateOf<List<FoundKey>?>(null) }
    LaunchedEffect(d) {
        found = null
        if (d != null && d.open) try { val l = storage.keysOn(d); found = l; if (l.size == 1 && s.pickedFile == null) vm.pick(l[0], d) } catch (e: DriveError) { away = e.code }
    }
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { it?.let(vm::pickUri) }
    Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
        KeyStage(port, Side)
        if (d != null && !d.open) AllowButton(d, storage) { away = it }
        if (d != null && d.open) {
            val l = found
            if (l != null && l.isEmpty()) Text(stringResource(R.string.uk_no_file), style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary, modifier = Modifier.padding(horizontal = 20.dp))
            if (!l.isNullOrEmpty()) IosGroup { l.forEachIndexed { i, k ->
                val on = s.picked == k.name
                Row(Modifier.fillMaxWidth().pressable(role = Role.RadioButton) { vm.pick(k, d) }.testTag("uk_file_$i").semantics { selected = on }.heightIn(min = 64.dp).padding(horizontal = 16.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Box(Modifier.size(40.dp).clip(RoundedCornerShape(14.dp)).background(OmColors.AccentSoft), contentAlignment = Alignment.Center) { OmIcon(OmIcons.Key, null, tint = OmColors.Blue600, size = 21.dp) }
                    Column(Modifier.weight(1f)) { Text(k.file.label, style = MaterialTheme.typography.titleMedium, color = OmColors.Ink, maxLines = 1); Text(ltr(k.file.created), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary) }
                    Box(Modifier.size(24.dp).clip(CircleShape).background(if (on) OmColors.Blue600 else OmColors.Track).border(1.dp, if (on) OmColors.Blue600 else OmColors.Edge, CircleShape), contentAlignment = Alignment.Center) { if (on) OmIcon(OmIcons.Check, null, tint = OmColors.OnAccent, size = 14.dp) }
                }
            } }
        }
        if (s.pickedFile != null && (d == null || found?.none { it.name == s.picked } == true)) IosGroup { IosRow(s.pickedFile.label, icon = OmIcons.Key, value = ltr(s.pickedFile.created)) }
        if (s.pickedFile != null) Box(Side) { KeyField(pw, { pw = it }, stringResource(R.string.uk_pass), "uk_pass", secret = true, bad = s.error == "pass") }
        Box(Side) { FieldError(say(s.error ?: away)) }
        OmPrimaryButton(stringResource(R.string.uk_open), Side.testTag("uk_open"), enabled = s.pickedFile != null && pw.isNotEmpty(), loading = s.busy) { vm.openFile(pw) }
        OmSecondaryButton(stringResource(R.string.uk_pick), Side.testTag("uk_pick"), enabled = !s.busy) { away = null; runCatching { pick.launch(arrayOf("text/html", "application/xhtml+xml", "application/octet-stream")) } }
    }
}

@Composable
private fun ByWords(s: UseState, vm: UseViewModel) {
    var text by remember { mutableStateOf("") }
    val typed = text.substringAfterLast(' ').lowercase(); val next = remember(typed) { if (typed.length < 2) emptyList() else UsbKey.suggest(typed) }
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        GlassCard(Side, strong = true, spacing = 10.dp) {
            KeyField(text, { text = it }, stringResource(R.string.uk_words), "uk_words", words = true, lines = 5, bad = s.error == "words")
            /* the four words of the list that start like this: a tap finishes the word */
            if (next.isNotEmpty() && next != listOf(typed)) Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) { next.forEach { w -> Box(Modifier.weight(1f, fill = false).clip(RoundedCornerShape(50)).background(OmColors.AccentSoft).pressable(role = Role.Button) { text = text.dropLast(typed.length) + w + " " }.heightIn(min = 40.dp).padding(horizontal = 12.dp), contentAlignment = Alignment.Center) { Text(w, style = MaterialTheme.typography.labelLarge, color = OmColors.Blue600, maxLines = 1) } } }
            Text(UsbKey.split(text).size.toString() + " / 24", style = MaterialTheme.typography.labelMedium, color = OmColors.InkSecondary)
            FieldError(say(s.error))
        }
        OmPrimaryButton(stringResource(R.string.uk_open), Side.testTag("uk_open"), enabled = text.isNotBlank(), loading = s.busy) { vm.openWords(text) }
    }
}

private fun androidx.compose.foundation.lazy.LazyListScope.home(s: UseState, vm: UseViewModel) {
    val i = s.info ?: return
    item { GlassCard(Side, strong = true, spacing = 14.dp) { Text(stringResource(R.string.uk_bal), style = MaterialTheme.typography.titleSmall, color = OmColors.InkSecondary, fontWeight = FontWeight.Bold); Balances(i.balances) } }
    if (i.balances.isNotEmpty()) item { IosGroup {
        IosRow(stringResource(R.string.uk_restore), Modifier.testTag("uk_restore"), icon = OmIcons.Deposit, chevron = true) { vm.start(UseOp.Restore) }
        IosRow(stringResource(R.string.uk_send), Modifier.testTag("uk_send"), icon = OmIcons.Send, chevron = true, divider = true) { vm.start(UseOp.Send) }
        if (i.balances.any { it.asset in OUT_COINS }) IosRow(stringResource(R.string.uk_out), Modifier.testTag("uk_out"), icon = OmIcons.Withdraw, chevron = true, divider = true) { vm.start(UseOp.Out) }
    } }
    if (i.ops.isNotEmpty()) { item { IosSectionHeader(stringResource(R.string.uk_hist)) }; item { History(i.ops) } }
    item { OmSecondaryButton(stringResource(R.string.uk_close), Side.testTag("uk_close")) { vm.lock() } }
}

private fun androidx.compose.foundation.lazy.LazyListScope.form(s: UseState, vm: UseViewModel) {
    val coins = vm.choices(); val c = coins.firstOrNull { it.asset == s.asset }
    item { CoinPicker(coins, s.asset, vm::asset) }
    if (s.op == UseOp.Send) item { GlassCard(Side, strong = true, spacing = 8.dp) {
        KeyField(s.who.typed, vm::to, stringResource(R.string.uk_to), "uk_to", words = true, bad = s.who.error != null)
        s.who.found?.let { Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) { OmIcon(OmIcons.Check, null, tint = OmColors.Success, size = 18.dp); Text(it.displayName, style = MaterialTheme.typography.titleSmall, color = OmColors.Success) } }
        FieldError(say(s.who.error))
    } }
    if (c != null) item { AmountCard(c.asset, s.amount, c.max, s.error?.takeIf { it != "recipient_not_found" && it != "self_transfer" }, vm::amount) }
    if (s.error == "recipient_not_found" && s.who.error == null) item { Box(Side) { FieldError(say(s.error)) } }
    item { OmPrimaryButton(stringResource(R.string.uk_next), Side.testTag("uk_next"), onClick = vm::next) }
}

/* the end of a movement confirmed by the server */
@Composable
private fun Result(text: String?, asset: String?, amount: String?, reference: String?, to: String? = null) {
    GlassCard(Side, strong = true, spacing = 12.dp) {
        Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) { SuccessMark(size = 84.dp) }
        if (amount != null) Row(Modifier.fillMaxWidth().cascade(0), horizontalArrangement = Arrangement.spacedBy(10.dp, Alignment.CenterHorizontally), verticalAlignment = Alignment.CenterVertically) { asset?.let { AssetLogo(it, 32.dp) }; Text(ltr(amount), style = MaterialTheme.typography.headlineMedium, color = OmColors.Ink) }
        text?.let { Text(it, style = MaterialTheme.typography.titleMedium, color = OmColors.Ink, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth().cascade(0)) }
        to?.let { Line(stringResource(R.string.uk_who), it, strong = true) }
        reference?.let { Line(stringResource(R.string.uk_ref), Names.shownId(it)) }
    }
}
