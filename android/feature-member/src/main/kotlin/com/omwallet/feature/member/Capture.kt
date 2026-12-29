package com.omwallet.feature.member

import android.Manifest
import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.Settings
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathFillType
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat
import com.omwallet.core.design.OmBrush
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.pressable
import com.omwallet.core.design.rememberOmHaptics
import com.omwallet.core.ui.R
import kotlinx.coroutines.launch
import java.io.File
import java.nio.ByteBuffer
import kotlin.math.abs

/* ---------- the camera, as the page needs it (the tests put their own in its place) ---------- */
interface CameraSession {
    suspend fun photo(to: File): Boolean
    /* [left] is told each second that remains; leaving the page stops the film */
    suspend fun film(to: File, seconds: Int, left: (Int) -> Unit): Boolean
}
interface CameraSource {
    /* what the camera sees. [face]: the one on the side of the screen, that films; otherwise the one on the back, that takes photos and gives a small grey picture four times a second.
       [onOpen]: the camera is ready, or null: it cannot be used */
    @Composable fun View(face: Boolean, modifier: Modifier, onFrame: (Grey) -> Unit, onOpen: (CameraSession?) -> Unit)
}
val LocalCamera = staticCompositionLocalOf<CameraSource> { PhoneCamera }

/* a small grey picture, 160 points wide */
class Grey(val w: Int, val h: Int, val px: ByteArray) {
    companion object {
        /* from the luminance of a camera picture: each point is the mean of the square it stands for */
        fun of(y: ByteBuffer, w: Int, h: Int, row: Int, step: Int): Grey {
            val k = (w / 160).coerceAtLeast(1); val gw = w / k; val gh = h / k; val out = ByteArray(gw * gh)
            for (j in 0 until gh) for (i in 0 until gw) { var s = 0; for (b in 0 until k) for (a in 0 until k) s += y.get((j * k + b) * row + (i * k + a) * step).toInt() and 255; out[j * gw + i] = (s / (k * k)).toByte() }
            return Grey(gw, gh, out)
        }
    }
}

/* Is a document there, sharp and held still? The site's own measure (live-capture.js): the mean change since the picture before, and the sharpness of the strokes; six good ones in a row. */
class Steady(private val need: Int = 6) {
    private var before: ByteArray? = null; private var good = 0
    val held: Boolean get() = good >= need
    fun look(p: Grey): Boolean {
        val b = before; before = p.px; val ok = b != null && b.size == p.px.size && moved(b, p.px) < 5.0 && sharp(p) > 120.0
        good = if (ok) good + 1 else 0; return ok
    }
    private fun moved(a: ByteArray, b: ByteArray): Double { var s = 0L; for (i in a.indices) s += abs((a[i].toInt() and 255) - (b[i].toInt() and 255)); return s.toDouble() / a.size }
    private fun sharp(p: Grey): Double {
        var s = 0.0; var s2 = 0.0; var n = 0; fun at(i: Int) = p.px[i].toInt() and 255
        for (y in 1 until p.h - 1 step 2) for (x in 1 until p.w - 1 step 2) { val i = y * p.w + x; val v = (4 * at(i) - at(i - 1) - at(i + 1) - at(i - p.w) - at(i + p.w)).toDouble(); s += v; s2 += v * v; n++ }
        return if (n == 0) 0.0 else s2 / n - (s / n) * (s / n)
    }
}

/* ---------- the page of the camera: dark, over everything, one frame and two buttons ---------- */
private const val FILM_SECONDS = 6
private val NIGHT = Color(0xFF05070F); private val QUIET = Color(0xFFB8C1DD); private val READY = Color(0xFF35E0C2)
private tailrec fun Context.activity(): Activity? = when (this) { is Activity -> this; is ContextWrapper -> baseContext.activity(); else -> null }

@Composable
internal fun Capture(title: String, face: Boolean, to: File, onDone: () -> Unit, onClose: () -> Unit) {
    val ctx = LocalContext.current; val scope = rememberCoroutineScope(); val haptics = rememberOmHaptics(); val source = LocalCamera.current
    var allowed by remember { mutableStateOf(ContextCompat.checkSelfPermission(ctx, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) }
    var refused by remember { mutableStateOf(false) }; var session by remember { mutableStateOf<CameraSession?>(null) }; var broken by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }; var good by remember { mutableStateOf(false) }; var left by remember { mutableIntStateOf(0) }; val turn = remember { Animatable(0f) }
    val steady = remember { Steady() }; val done by rememberUpdatedState(onDone)
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { ok -> allowed = ok; refused = !ok }
    LaunchedEffect(Unit) { if (!allowed) ask.launch(Manifest.permission.CAMERA) }
    BackHandler { onClose() }
    LightBars()

    fun act() {
        val s = session ?: return; if (busy) return; busy = true
        scope.launch {
            if (face) { launch { turn.animateTo(1f, tween(FILM_SECONDS * 1_000, easing = LinearEasing)) }; haptics.tap() }
            val ok = if (face) s.film(to, FILM_SECONDS) { left = it } else s.photo(to)
            busy = false; left = 0; turn.snapTo(0f)
            if (ok) { haptics.confirm(); done() } else { haptics.warn(); broken = true }
        }
    }
    Column(Modifier.fillMaxSize().background(NIGHT).testTag("capture").pointerInput(Unit) { awaitPointerEventScope { while (true) awaitPointerEvent() } }.statusBarsPadding().navigationBarsPadding().padding(horizontal = 16.dp, vertical = 18.dp),
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(14.dp)) {
        val no = refused || broken
        Text(title, style = MaterialTheme.typography.titleLarge, color = Color.White, textAlign = TextAlign.Center)
        Text(stringResource(if (no) R.string.id_camera_no else if (face) R.string.id_hint_face else R.string.id_hint_doc), Modifier.widthIn(max = 520.dp).semantics { liveRegion = LiveRegionMode.Polite }, style = MaterialTheme.typography.bodyMedium, color = if (no) Color.White else QUIET, textAlign = TextAlign.Center)
        Box(Modifier.weight(1f).widthIn(max = 520.dp).fillMaxWidth().clip(RoundedCornerShape(26.dp)).background(Color.Black)) {
            if (allowed && !broken) source.View(face, Modifier.fillMaxSize(), { p -> if (!busy && session != null) { good = steady.look(p); if (steady.held) act() } }) { s -> session = s; broken = s == null }
            if (!no) Frame(face, good, { turn.value }, Modifier.fillMaxSize()) else OmIcon(OmIcons.Camera, null, Modifier.align(Alignment.Center).testTag("capture_off"), tint = QUIET, size = 60.dp)
        }
        Row(Modifier.widthIn(max = 520.dp).fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Door(stringResource(R.string.cancel), "capture_close", Modifier.weight(.75f), onClick = onClose)
            when {
                refused -> Door(stringResource(R.string.id_camera_ok), "capture_allow", Modifier.weight(1.25f), main = true) {
                    /* Android asks twice at most; after that only the settings of the phone can say yes */
                    if (ctx.activity()?.shouldShowRequestPermissionRationale(Manifest.permission.CAMERA) != false || !asked(ctx)) { mark(ctx); refused = false; ask.launch(Manifest.permission.CAMERA) }
                    else runCatching { ctx.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", ctx.packageName, null)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
                }
                broken -> Unit
                else -> Door(if (left > 0) stringResource(R.string.id_filming, left.toString()) else stringResource(if (face) R.string.id_film_go else R.string.id_shoot), "capture_go", Modifier.weight(1.25f), main = true, enabled = session != null && !busy) { act() }
            }
        }
    }
    /* back from the settings of the phone: the answer may have changed */
    androidx.lifecycle.compose.LifecycleResumeEffect(Unit) { if (refused && ContextCompat.checkSelfPermission(ctx, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) { allowed = true; refused = false }; onPauseOrDispose { } }
}
private fun prefs(ctx: Context) = ctx.getSharedPreferences("capture", Context.MODE_PRIVATE)
private fun asked(ctx: Context) = prefs(ctx).getBoolean("again", false)
private fun mark(ctx: Context) = prefs(ctx).edit().putBoolean("again", true).apply()

/* white signs in the bars of the phone while the dark page is open, then as they were */
@Composable
private fun LightBars() {
    val view = LocalView.current
    DisposableEffect(view) {
        val w = view.context.activity()?.window; val c = w?.let { WindowCompat.getInsetsController(it, view) }; val top = c?.isAppearanceLightStatusBars; val low = c?.isAppearanceLightNavigationBars
        c?.isAppearanceLightStatusBars = false; c?.isAppearanceLightNavigationBars = false
        onDispose { if (top != null) c.isAppearanceLightStatusBars = top; if (low != null) c.isAppearanceLightNavigationBars = low }
    }
}

/* the shape to fill: a card for the document, an oval for the face; dark all around. It turns green when the document is sharp and still; around the face, the time of the film goes by. */
@Composable
private fun Frame(face: Boolean, good: Boolean, turn: () -> Float, modifier: Modifier) {
    val line by animateColorAsState(if (good) READY else Color.White, label = "frame")
    Canvas(modifier) {
        val w = size.width; val h = size.height; val fw = minOf(w * (if (face) .68f else .88f), h * .86f * (if (face) .76f else 1.586f)); val fh = fw / (if (face) .76f else 1.586f)
        val box = Rect(Offset((w - fw) / 2f, (h - fh) / 2f), Size(fw, fh)); val r = CornerRadius(18.dp.toPx())
        val hole = Path().apply { if (face) addOval(box) else addRoundRect(RoundRect(box, r)) }
        drawPath(Path().apply { fillType = PathFillType.EvenOdd; addRect(Rect(Offset.Zero, size)); addPath(hole) }, NIGHT.copy(alpha = .55f))
        val pen = 3.dp.toPx(); val t = turn()
        if (!face) drawRoundRect(line, box.topLeft, box.size, r, style = Stroke(pen))
        else { drawOval(if (t > 0f) Color.White.copy(alpha = .35f) else line, box.topLeft, box.size, style = Stroke(pen)); if (t > 0f) drawArc(READY, -90f, 360f * t, false, box.topLeft, box.size, style = Stroke(pen * 1.8f, cap = StrokeCap.Round)) }
    }
}

@Composable
private fun Door(text: String, tag: String, modifier: Modifier, main: Boolean = false, enabled: Boolean = true, onClick: () -> Unit) =
    Box(modifier.heightIn(min = 54.dp).clip(CircleShape).then(if (main) Modifier.background(OmBrush.Primary) else Modifier.background(Color(0xFF1B2340))).testTag(tag).pressable(enabled = enabled, role = Role.Button, onClick = onClick).padding(horizontal = 14.dp, vertical = 10.dp), contentAlignment = Alignment.Center) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            if (main) OmIcon(OmIcons.Camera, null, tint = Color.White, size = 20.dp)
            Text(text, Modifier.testTag(tag + "_text"), style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold), color = Color.White, textAlign = TextAlign.Center)
        }
    }
