package com.omwallet.core.security

import android.accessibilityservice.AccessibilityServiceInfo
import android.app.KeyguardManager
import android.content.Context
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.os.Build
import android.os.Debug
import android.provider.Settings
import android.view.accessibility.AccessibilityManager
import java.io.File
import java.security.MessageDigest
import java.time.LocalDate
import java.time.temporal.ChronoUnit

/* ============================================================
   16.0.0 — THE PHONE, AS IT IS. What Android itself says about this phone, read on the phone and never sent anywhere.
   It warns, it does not block: the account is protected by the server in every case.
   ============================================================ */
data class PhoneFacts(
    val screenLock: Boolean, val key: KeyPlace, val modified: Boolean, val patch: LocalDate?, val usbDebug: Boolean, val debugger: Boolean,
    val signature: String?, val readers: List<String>,
)
enum class Point { ScreenLock, Key, System, Updates, UsbDebug, Signature, Readers }
/* [detail]: a fact to show as it is (a date, the name of an app); null when the state says it all */
data class PointState(val point: Point, val ok: Boolean, val detail: String? = null)

object PhoneCheck {
    /* an Android without a security update for more than a year */
    const val OLD_DAYS = 365L

    fun points(f: PhoneFacts, today: LocalDate, ours: Set<String>): List<PointState> = listOf(
        PointState(Point.ScreenLock, f.screenLock),
        PointState(Point.Key, f.key != KeyPlace.Software, f.key.name),
        PointState(Point.System, !f.modified),
        PointState(Point.Updates, f.patch != null && ChronoUnit.DAYS.between(f.patch, today) <= OLD_DAYS, f.patch?.toString()),
        PointState(Point.UsbDebug, !f.usbDebug && !f.debugger),
        PointState(Point.Signature, f.signature != null && f.signature in ours),
        PointState(Point.Readers, f.readers.isEmpty(), f.readers.joinToString(", ").ifEmpty { null }),
    )

    fun read(ctx: Context, key: KeyPlace): PhoneFacts = PhoneFacts(
        screenLock = (ctx.getSystemService(Context.KEYGUARD_SERVICE) as? KeyguardManager)?.isDeviceSecure == true,
        key = key, modified = modified(), patch = runCatching { LocalDate.parse(Build.VERSION.SECURITY_PATCH) }.getOrNull(),
        usbDebug = runCatching { Settings.Global.getInt(ctx.contentResolver, Settings.Global.ADB_ENABLED, 0) == 1 }.getOrDefault(false),
        debugger = Debug.isDebuggerConnected(), signature = signature(ctx), readers = readers(ctx),
    )

    /* a system rebuilt or opened by someone (« root »): its test signature, or the program that gives all the rights */
    private val su = listOf("/system/bin/su", "/system/xbin/su", "/sbin/su", "/vendor/bin/su", "/system/sd/xbin/su", "/data/local/bin/su", "/data/local/xbin/su", "/system/app/Superuser.apk", "/data/adb/magisk")
    private fun modified() = Build.TAGS.orEmpty().contains("test-keys") || su.any { runCatching { File(it).exists() }.getOrDefault(false) }

    /* SHA-256 of the certificate this app was signed with: the published app has always the same one */
    fun signature(ctx: Context): String? = runCatching {
        val pm = ctx.packageManager
        @Suppress("DEPRECATION") val sig = if (Build.VERSION.SDK_INT >= 28) pm.getPackageInfo(ctx.packageName, PackageManager.GET_SIGNING_CERTIFICATES).signingInfo!!.let { if (it.hasMultipleSigners()) it.apkContentsSigners else it.signingCertificateHistory }.last()
            else pm.getPackageInfo(ctx.packageName, PackageManager.GET_SIGNATURES).signatures!!.first()
        MessageDigest.getInstance("SHA-256").digest(sig.toByteArray()).joinToString("") { "%02x".format(it) }
    }.getOrNull()

    /* apps installed by the person that can read the screen and act in their place (accessibility); real accessibility tools and the phone's own are not counted */
    private fun readers(ctx: Context): List<String> = runCatching {
        val am = ctx.getSystemService(Context.ACCESSIBILITY_SERVICE) as AccessibilityManager
        am.getEnabledAccessibilityServiceList(AccessibilityServiceInfo.FEEDBACK_ALL_MASK).filter { s ->
            val app = s.resolveInfo?.serviceInfo?.applicationInfo ?: return@filter false
            val system = app.flags and (ApplicationInfo.FLAG_SYSTEM or ApplicationInfo.FLAG_UPDATED_SYSTEM_APP) != 0
            !system && !(Build.VERSION.SDK_INT >= 31 && s.isAccessibilityTool)
        }.map { it.resolveInfo.serviceInfo.applicationInfo.loadLabel(ctx.packageManager).toString() }.distinct()
    }.getOrDefault(emptyList())
}
