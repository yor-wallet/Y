package com.omwallet.app

import android.content.Context

/* Small per-device choices (not financial data): whether the notification prompt was shown, whether the fingerprint / face lock is on. */
object AppPrefs {
    private fun sp(c: Context) = c.getSharedPreferences("om_app", Context.MODE_PRIVATE)
    fun notifyAsked(c: Context) = sp(c).getBoolean("notify_asked", false)
    fun markNotifyAsked(c: Context) = sp(c).edit().putBoolean("notify_asked", true).apply()
    fun lockOn(c: Context) = sp(c).getBoolean("lock", false)
    fun setLock(c: Context, v: Boolean) = sp(c).edit().putBoolean("lock", v).apply()
}
