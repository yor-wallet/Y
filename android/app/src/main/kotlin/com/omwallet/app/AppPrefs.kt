package com.omwallet.app

import android.content.Context

/* Small per-device choices (not financial data): whether the notification prompt was shown, whether the fingerprint / face lock is on. */
object AppPrefs {
    private fun sp(c: Context) = c.getSharedPreferences("om_app", Context.MODE_PRIVATE)
    fun notifyAsked(c: Context) = sp(c).getBoolean("notify_asked", false)
    fun markNotifyAsked(c: Context) = sp(c).edit().putBoolean("notify_asked", true).apply()
    fun lockOn(c: Context) = sp(c).getBoolean("lock", false)
    fun setLock(c: Context, v: Boolean) = sp(c).edit().putBoolean("lock", v).apply()
    fun lockAfter(c: Context) = sp(c).getLong("lock_after", AppLock.GRACE_MS)
    fun setLockAfter(c: Context, ms: Long) = sp(c).edit().putLong("lock_after", ms).apply()

    /* 15.7.0 — appearance: "auto" (the phone's setting), "light" or "dark". A snapshot state, so the whole app is redrawn at once. */
    private val themeState = androidx.compose.runtime.mutableStateOf<String?>(null)
    fun theme(c: Context): String = themeState.value ?: (sp(c).getString("theme", "auto") ?: "auto")
    fun setTheme(c: Context, v: String) { sp(c).edit().putString("theme", v).apply(); themeState.value = v }
    fun forcedDark(c: Context): Boolean? = when (theme(c)) { "dark" -> true; "light" -> false; else -> null }
}
