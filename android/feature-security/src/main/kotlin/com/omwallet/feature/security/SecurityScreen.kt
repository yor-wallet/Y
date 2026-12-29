package com.omwallet.feature.security

import android.app.admin.DevicePolicyManager
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.provider.Settings
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.omwallet.core.data.SecurityRepository
import com.omwallet.core.design.ChipTone
import com.omwallet.core.design.IosColors
import com.omwallet.core.design.IosGroup
import com.omwallet.core.design.IosRow
import com.omwallet.core.design.IosSectionHeader
import com.omwallet.core.design.LoopVideo
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmDialog
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmRadius
import com.omwallet.core.design.OmSheet
import com.omwallet.core.design.OmSprings
import com.omwallet.core.security.PhoneCheck
import com.omwallet.core.security.PhoneFacts
import com.omwallet.core.security.Point
import com.omwallet.core.security.PointState
import com.omwallet.core.ui.LocalNotices
import com.omwallet.core.ui.OmPage
import com.omwallet.core.ui.PinChangeSheet
import com.omwallet.core.ui.R
import com.omwallet.core.ui.errorText
import com.omwallet.core.ui.omGraph
import com.omwallet.core.ui.omViewModel
import com.omwallet.core.ui.openUrl
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle

/* the certificate of the published app (SHA-256): an app signed by someone else does not have it */
val AMVORA_SIGNATURES = setOf("3bf3976c7761b10763ee57a27ec4ae721a691fb3d668060c92d1d1b371d4fbe6")

/* what the phone says about itself; replaced in the tests */
val LocalPhoneFacts = staticCompositionLocalOf<(() -> PhoneFacts)?> { null }

/* the lock of the app, kept by the app itself (it draws it) */
class LockChoice(val on: () -> Boolean, val set: (Boolean) -> Unit, val possible: () -> Boolean, val after: () -> Long, val setAfter: (Long) -> Unit)
private val delays = listOf(0L to R.string.sec_now, 30_000L to R.string.sec_s30, 60_000L to R.string.sec_m1, 300_000L to R.string.sec_m5)

@Composable
fun SecurityScreen(lock: LockChoice, onBack: () -> Unit, onTwoSteps: () -> Unit, onPassword: () -> Unit) {
    val m = omViewModel("security") { SecurityModel(it) }
    val s by m.state.collectAsStateWithLifecycle()
    val ctx = LocalContext.current; val g = omGraph(); val given = LocalPhoneFacts.current; val notices = LocalNotices.current; val noLock = stringResource(R.string.lock_none)
    fun look() = PhoneCheck.points((given ?: { PhoneCheck.read(ctx, g.secrets.keyPlace) })(), LocalDate.now(), AMVORA_SIGNATURES)
    var points by remember { mutableStateOf(look()) }
    var lockOn by remember { mutableStateOf(lock.on()) }; var after by remember { mutableStateOf(lock.after()) }
    var sheet by remember { mutableStateOf<String?>(null) }
    LifecycleEventEffect(Lifecycle.Event.ON_RESUME) { points = look(); lockOn = lock.on(); m.refresh() }        /* back from the phone's settings: looked at again */

    OmPage(stringResource(R.string.sec_t), onBack, tag = "sec_page") {
        item(key = "hero") { Shield(points) }
        item(key = "open") {
            IosSectionHeader(stringResource(R.string.sec_open))
            IosGroup {
                IosRow(stringResource(R.string.lock_row), Modifier.testTag("sec_lock"), icon = OmIcons.Finger, checked = lockOn, onCheckedChange = { v ->
                    if (v && !lock.possible()) notices.say(noLock, bad = true) else { lock.set(v); lockOn = v }
                })
                if (lockOn) IosRow(stringResource(R.string.sec_after), Modifier.testTag("sec_after"), icon = OmIcons.Activity, divider = true, chevron = true,
                    value = stringResource(delays.firstOrNull { it.first == after }?.second ?: R.string.sec_s30)) { sheet = "after" }
            }
        }
        item(key = "account") {
            IosSectionHeader(stringResource(R.string.sec_account))
            IosGroup {
                IosRow(stringResource(R.string.sec_pin), Modifier.testTag("sec_pin"), icon = OmIcons.Lock, chevron = true,
                    value = s.pin?.let { stringResource(if (it) R.string.sec_change else R.string.sec_create) }) { sheet = "pin" }
                IosRow(stringResource(R.string.sec_two), Modifier.testTag("sec_two"), icon = OmIcons.Phone, divider = true, chevron = true,
                    value = s.two?.let { stringResource(if (it) R.string.sec_on else R.string.sec_off) }, onClick = onTwoSteps)
                IosRow(stringResource(R.string.sec_pw), Modifier.testTag("sec_password"), icon = OmIcons.Key, divider = true, chevron = true, onClick = onPassword)
                IosRow(stringResource(if (s.othersDone) R.string.sec_others_done else R.string.sec_others), Modifier.testTag("sec_others"), icon = OmIcons.Globe, divider = true,
                    subtitle = s.error?.let { errorText(it) }, trailing = { if (s.othersDone) State(true) }, onClick = if (s.othersDone || s.othersBusy) null else { { sheet = "others" } })
            }
        }
        item(key = "phone") {
            IosSectionHeader(stringResource(R.string.sec_phone))
            IosGroup { points.forEachIndexed { i, p -> PointRow(p, i > 0) { fix(ctx, p.point) } } }
        }
    }

    when (sheet) {
        "pin" -> PinChangeSheet(onDone = { sheet = null; m.refresh() }, onDismiss = { sheet = null; m.refresh() })
        "after" -> OmSheet(stringResource(R.string.sec_after), { sheet = null }) {
            Column(Modifier.clip(RoundedCornerShape(22.dp)).background(IosColors.Group)) {
                delays.forEachIndexed { i, (ms, name) ->
                    IosRow(stringResource(name), Modifier.testTag("sec_after_$ms"), divider = i > 0, trailing = { if (ms == after) OmIcon(OmIcons.Check, stringResource(R.string.acc_selected), tint = OmColors.Blue600, size = 20.dp) }) { lock.setAfter(ms); after = ms; sheet = null }
                }
            }
        }
        "others" -> OmDialog(stringResource(R.string.sec_others_q), "", stringResource(R.string.sec_others_yes), { sheet = null; m.signOutOthers() }, stringResource(R.string.cancel), { sheet = null }, ChipTone.Pending)
    }
}

/* the state of the phone at a glance: one arc per point really checked, green when it is good, orange when it is to look at */
@Composable
private fun Shield(points: List<PointState>) {
    val good = points.count { it.ok }; val todo = points.size - good
    val grown by animateFloatAsState(1f, OmSprings.fade(700), label = "ring")
    Box(Modifier.padding(horizontal = 16.dp).fillMaxWidth().height(204.dp).clip(RoundedCornerShape(OmRadius.L)).background(Color(0xFF030A1F))) {
        LoopVideo(com.omwallet.core.design.R.raw.silk, com.omwallet.core.design.R.drawable.silk_poster, Modifier.fillMaxSize())
        Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0x33030A1F), Color(0x99030A1F)))))
        Row(Modifier.fillMaxSize().padding(horizontal = 22.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(20.dp)) {
            Box(Modifier.size(116.dp), contentAlignment = Alignment.Center) {
                Canvas(Modifier.fillMaxSize()) {
                    val w = 7.dp.toPx(); val step = 360f / points.size; val gap = 13f
                    points.sortedByDescending { it.ok }.forEachIndexed { i, p ->
                        drawArc(if (p.ok) Color(0xFF4BE3A0) else Color(0xFFFFB648), -90f + i * step + gap / 2, (step - gap) * grown, false, Offset(w / 2, w / 2), Size(size.width - w, size.height - w), style = Stroke(w, cap = StrokeCap.Round))
                    }
                }
                OmIcon(OmIcons.Shield, null, tint = Color.White, size = 46.dp)
            }
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("$good / ${points.size}", style = MaterialTheme.typography.displaySmall, color = Color.White)
                Text(if (todo == 0) stringResource(R.string.sec_ok) else pluralStringResource(R.plurals.sec_todo, todo, todo), style = MaterialTheme.typography.titleMedium, color = Color(0xE6FFFFFF))
            }
        }
    }
}

@Composable
internal fun State(ok: Boolean) = OmIcon(if (ok) OmIcons.Check else OmIcons.Warn, stringResource(if (ok) R.string.sec_good else R.string.sec_fix), tint = if (ok) OmColors.Success else OmColors.Warning, size = 20.dp)

@Composable
private fun PointRow(p: PointState, divider: Boolean, onFix: () -> Unit) {
    val (icon, name) = when (p.point) {
        Point.ScreenLock -> OmIcons.Lock to R.string.sec_c_lock; Point.Key -> OmIcons.Chip to R.string.sec_c_key; Point.System -> OmIcons.Phone to R.string.sec_c_system
        Point.Updates -> OmIcons.Refresh to R.string.sec_c_updates; Point.UsbDebug -> OmIcons.Usb to R.string.sec_c_usb; Point.Signature -> OmIcons.Shield to R.string.sec_c_app; Point.Readers -> OmIcons.Eye to R.string.sec_c_readers
    }
    val detail = when (p.point) {
        Point.Updates -> p.detail?.let { d -> runCatching { LocalDate.parse(d).format(DateTimeFormatter.ofLocalizedDate(FormatStyle.LONG)) }.getOrNull() }
        Point.Readers -> p.detail
        else -> null
    }
    val can = !p.ok && p.point != Point.Key && p.point != Point.System
    IosRow(stringResource(name), Modifier.testTag("sec_p_${p.point.name}"), subtitle = detail, icon = icon, divider = divider, trailing = { State(p.ok) }, chevron = can, onClick = if (can) onFix else null)
}

/* the page of the phone's own settings where the point can be corrected */
private fun fix(ctx: Context, p: Point) {
    val tries = when (p) {
        Point.ScreenLock -> listOf(DevicePolicyManager.ACTION_SET_NEW_PASSWORD, Settings.ACTION_SECURITY_SETTINGS)
        Point.Updates -> listOf("android.settings.SYSTEM_UPDATE_SETTINGS", Settings.ACTION_DEVICE_INFO_SETTINGS)
        Point.UsbDebug -> listOf(Settings.ACTION_APPLICATION_DEVELOPMENT_SETTINGS)
        Point.Readers -> listOf(Settings.ACTION_ACCESSIBILITY_SETTINGS)
        Point.Signature -> { openUrl(ctx, SecurityRepository.SITE); return }
        Point.Key, Point.System -> return
    }
    for (a in tries + Settings.ACTION_SETTINGS) try { ctx.startActivity(Intent(a)); return } catch (_: ActivityNotFoundException) { } catch (_: SecurityException) { }
}
