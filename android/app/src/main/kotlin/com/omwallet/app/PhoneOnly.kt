package com.omwallet.app

import android.content.Context
import android.content.pm.PackageManager
import android.hardware.display.DisplayManager
import android.os.Build
import android.util.DisplayMetrics
import android.view.Display
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.omwallet.core.data.AuthState
import com.omwallet.core.data.OmGraph
import com.omwallet.core.data.SecurityRepository
import com.omwallet.core.design.BrandName
import com.omwallet.core.design.LogoMark
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.SkyBackground
import com.omwallet.core.ui.FormCard
import com.omwallet.core.ui.QrCode
import com.omwallet.core.ui.R
import com.omwallet.core.ui.qrMatrix

/* 16.0.0 — an Amvora account opens on a smartphone and on no other machine (the owner's rule of 30 December 2026; on the site: js/core/phone.js). Android also runs on tablets, laptops, televisions, cars, and inside
   « players » that show a phone on a computer. The machine is what counts, never the size of the window nor the zoom chosen in the settings: [side] is the smaller side of its own screen, 600 is Android's limit between a phone
   and a tablet. A phone that unfolds stays a phone. */
data class Machine(val side: Int, val folds: Boolean = false, val other: Boolean = false, val imitated: Boolean = false) {
    val phone: Boolean get() = !other && !imitated && (side < 600 || folds)
    companion object {
        private val OTHERS = listOf("org.chromium.arc", PackageManager.FEATURE_LEANBACK, PackageManager.FEATURE_AUTOMOTIVE, PackageManager.FEATURE_WATCH)
        private val IMITATIONS = setOf("goldfish", "ranchu", "vbox86", "cutf_cvm")
        /* [dpi]: the density the screen left the factory with. [virtual]: the trials of the builder, on an imitated phone */
        fun read(ctx: Context, dpi: Int = DisplayMetrics.DENSITY_DEVICE_STABLE, virtual: Boolean = false): Machine {
            val pm = ctx.packageManager; val screen = ctx.getSystemService(DisplayManager::class.java).getDisplay(Display.DEFAULT_DISPLAY)?.mode
            return Machine(
                side = if (screen == null) ctx.resources.configuration.smallestScreenWidthDp else minOf(screen.physicalWidth, screen.physicalHeight) * 160 / dpi,
                folds = pm.hasSystemFeature("android.hardware.sensor.hinge_angle") && pm.hasSystemFeature(PackageManager.FEATURE_TELEPHONY),
                other = OTHERS.any(pm::hasSystemFeature),
                imitated = !virtual && (Build.HARDWARE in IMITATIONS || Build.SUPPORTED_ABIS.firstOrNull().orEmpty().startsWith("x86")),
            )
        }
        @Volatile internal var known: Machine? = null                          /* read once: a machine does not change while the application runs */
        fun here(ctx: Context): Machine = known ?: read(ctx, virtual = BuildConfig.VIRTUAL).also { known = it }
    }
}

/* the other machines: the code that opens Amvora on the phone, nothing else. An account left open here is given back to the server; the person's phone stays signed in */
@Composable
internal fun OtherMachine(g: OmGraph, auth: AuthState) = SkyBackground(Modifier.fillMaxSize()) {
    val ctx = LocalContext.current
    LaunchedEffect(auth) { if (auth is AuthState.SignedIn || auth is AuthState.NeedsCode) { TxWatchWorker.cancel(ctx); g.auth.signOut(here = true) } }
    Column(Modifier.fillMaxSize().testTag("phone_only").safeDrawingPadding().verticalScroll(rememberScrollState()).padding(24.dp), Arrangement.spacedBy(12.dp, Alignment.CenterVertically), Alignment.CenterHorizontally) {
        LogoMark(size = 76.dp); BrandName(Modifier.padding(bottom = 14.dp))
        FormCard(modifier = Modifier.widthIn(max = 430.dp)) {
            val scan = stringResource(R.string.ph_scan)
            Text(stringResource(R.string.ph_title), Modifier.fillMaxWidth(), style = MaterialTheme.typography.headlineSmall, color = OmColors.Ink, textAlign = TextAlign.Center)
            Box(Modifier.align(Alignment.CenterHorizontally).clip(RoundedCornerShape(20.dp)).background(Color.White).padding(8.dp)) {
                QrCode(remember { qrMatrix(SecurityRepository.SITE + "#/login") }, Modifier.size(224.dp).testTag("phone_code").semantics { contentDescription = scan })
            }
            Text(scan, Modifier.fillMaxWidth(), style = MaterialTheme.typography.titleMedium, color = OmColors.Ink, textAlign = TextAlign.Center)
            Text(stringResource(R.string.ph_only), Modifier.fillMaxWidth(), style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary, textAlign = TextAlign.Center)
        }
    }
}
