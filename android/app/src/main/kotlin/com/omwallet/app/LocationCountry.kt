package com.omwallet.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.location.Geocoder
import android.location.Location
import android.location.LocationManager
import android.os.Build
import androidx.core.content.ContextCompat
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import java.util.Locale
import kotlin.coroutines.resume

/* Approximate location, asked only when the person taps « Use my location » at sign-up. It picks a country on THIS phone and goes nowhere else. */
object LocationCountry {
    fun granted(ctx: Context) = ContextCompat.checkSelfPermission(ctx, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED

    @SuppressLint("MissingPermission")
    suspend fun iso(ctx: Context): String? = withContext(Dispatchers.IO) {
        if (!granted(ctx)) return@withContext null
        val lm = ctx.getSystemService(LocationManager::class.java) ?: return@withContext null
        val loc = lastKnown(lm) ?: current(lm, ctx) ?: return@withContext null
        if (!Geocoder.isPresent()) return@withContext null
        @Suppress("DEPRECATION")
        runCatching { Geocoder(ctx, Locale.ENGLISH).getFromLocation(loc.latitude, loc.longitude, 1)?.firstOrNull()?.countryCode?.uppercase() }.getOrNull()
    }

    @SuppressLint("MissingPermission")
    private fun lastKnown(lm: LocationManager): Location? =
        runCatching { lm.getProviders(true).mapNotNull { lm.getLastKnownLocation(it) }.maxByOrNull { it.time } }.getOrNull()

    @SuppressLint("MissingPermission")
    private suspend fun current(lm: LocationManager, ctx: Context): Location? {
        if (Build.VERSION.SDK_INT < 30) return null
        val provider = runCatching { lm.getProviders(true).firstOrNull() }.getOrNull() ?: return null
        return withTimeoutOrNull(8_000) {
            suspendCancellableCoroutine { cont ->
                val cancel = android.os.CancellationSignal()
                cont.invokeOnCancellation { cancel.cancel() }
                runCatching { lm.getCurrentLocation(provider, cancel, ContextCompat.getMainExecutor(ctx)) { l -> if (cont.isActive) cont.resume(l) } }.onFailure { if (cont.isActive) cont.resume(null) }
            }
        }
    }
}
