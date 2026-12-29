package com.omwallet.core.ui

import android.app.Activity
import android.content.ClipData
import android.content.ClipDescription
import android.content.ClipboardManager
import android.content.Context
import android.content.ContextWrapper
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PersistableBundle
import android.view.MotionEvent
import android.view.Window
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.window.DialogWindowProvider

/* ============================================================
   16.0.0 — PROTECTIONS OF WHAT IS TYPED
   · a touch that goes through a window drawn by another app over this one is refused (Android 12 and later: such windows are hidden by the system, see MainActivity);
   · what is copied and secret is marked « sensitive » (never previewed, never kept by the keyboard) and leaves the clipboard after a minute.
   ============================================================ */
internal class GuardedWindow(private val real: Window.Callback, private val onCovered: () -> Unit) : Window.Callback by real {
    override fun dispatchTouchEvent(event: MotionEvent): Boolean {
        if (event.flags and MotionEvent.FLAG_WINDOW_IS_OBSCURED != 0) { onCovered(); return true }
        return real.dispatchTouchEvent(event)
    }
    /* a default method of the interface: not forwarded by « by » */
    override fun onProvideKeyboardShortcuts(data: MutableList<android.view.KeyboardShortcutGroup>?, menu: android.view.Menu?, deviceId: Int) = real.onProvideKeyboardShortcuts(data, menu, deviceId)
    override fun onPointerCaptureChanged(hasCapture: Boolean) = real.onPointerCaptureChanged(hasCapture)
}

/* true once a touch was refused because another app covers this window */
@Composable
fun GuardTouches(): Boolean {
    var covered by remember { mutableStateOf(false) }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) return false
    val view = LocalView.current
    DisposableEffect(view) {
        val w = generateSequence(view.parent) { it.parent }.filterIsInstance<DialogWindowProvider>().firstOrNull()?.window ?: (view as? DialogWindowProvider)?.window ?: view.context.activity()?.window
        val real = w?.callback
        val mine = real?.let { GuardedWindow(it) { covered = true } }
        if (mine != null) w.callback = mine
        onDispose { if (mine != null && w.callback === mine) w.callback = real }
    }
    return covered
}
private fun Context.activity(): Activity? { var c: Context? = this; while (c is ContextWrapper) { if (c is Activity) return c; c = c.baseContext }; return null }

private const val CLEAR_MS = 60_000L
fun copySecret(ctx: Context, text: String) {
    val cm = ctx.applicationContext.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
    val clip = ClipData.newPlainText("Amvora", text)
    clip.description.extras = PersistableBundle().apply { putBoolean(if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) ClipDescription.EXTRA_IS_SENSITIVE else "android.content.extra.IS_SENSITIVE", true) }
    cm.setPrimaryClip(clip)
    val at = System.currentTimeMillis().also { lastCopy = it }
    Handler(Looper.getMainLooper()).postDelayed({
        if (lastCopy == at) runCatching { if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) cm.clearPrimaryClip() else cm.setPrimaryClip(ClipData.newPlainText("", "")) }        /* only what was copied here, and only the last one */
    }, CLEAR_MS)
}
@Volatile private var lastCopy = 0L
