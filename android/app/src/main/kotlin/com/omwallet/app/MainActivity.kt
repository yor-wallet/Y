package com.omwallet.app

import android.os.Bundle
import android.util.Log
import android.view.WindowManager
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import androidx.metrics.performance.JankStats
import com.omwallet.core.data.AuthState
import com.omwallet.core.data.OmGraph
import com.omwallet.core.design.OmTheme
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

class MainActivity : AppCompatActivity() {
    private var jank: JankStats? = null
    private var frames = 0L
    private var janky = 0L

    override fun onCreate(savedInstanceState: Bundle?) {
        val splash = installSplashScreen()
        super.onCreate(savedInstanceState)
        /* 15.5.0: the pages draw under transparent system bars; the icon colour follows the app theme (set below, so a change of the phone's theme applies without restarting) */
        enableEdgeToEdge(
            statusBarStyle = androidx.activity.SystemBarStyle.auto(android.graphics.Color.TRANSPARENT, android.graphics.Color.TRANSPARENT),
            navigationBarStyle = androidx.activity.SystemBarStyle.auto(android.graphics.Color.TRANSPARENT, android.graphics.Color.TRANSPARENT),
        )
        /* balances and addresses are not captured in screenshots / the recent-apps preview */
        if (!BuildConfig.DEBUG) window.setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE)
        val g = OmGraph.get(this)
        splash.setKeepOnScreenCondition { g.auth.state.value is AuthState.Loading }
        /* 15.6.0 — the start screen hands over to the app instead of cutting: the mark swells a little and dissolves while the screen fades behind it
           (ViewPropertyAnimator follows the system « animator duration scale », so under « remove animations » it ends at once). */
        splash.setOnExitAnimationListener { p ->
            try {
                p.iconView.animate().scaleX(1.16f).scaleY(1.16f).alpha(0f).setDuration(320L)
                    .setInterpolator(android.view.animation.PathInterpolator(0.2f, 0f, 0f, 1f)).start()
                p.view.animate().alpha(0f).setStartDelay(70L).setDuration(300L)
                    .setInterpolator(android.view.animation.PathInterpolator(0.4f, 0f, 1f, 1f)).withEndAction { p.remove() }.start()
            } catch (_: Throwable) { p.remove() }
        }
        lifecycleScope.launch { g.auth.restore() }

        /* Live data only while the app is visible: market stream + a 20 s refresh of balances and activity. */
        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.STARTED) {
                g.market.start(this)
                try {
                    while (true) {
                        if (g.auth.state.value is AuthState.SignedIn) g.auth.userId?.let { g.wallet.refresh(it) }
                        if (g.auth.state.value is AuthState.SignedIn && !g.wallet.state.value.offline) g.prefs.setSeenTx(com.omwallet.core.data.TxChanges.snapshot(g.wallet.state.value.transactions))
                        /* near real time: every 5 s while a sending or withdrawal is in progress, every 20 s otherwise */
                        val busy = g.wallet.state.value.transactions.any { com.omwallet.core.data.Status.tx(it).let { s -> s == com.omwallet.core.data.Stage.Pending || s == com.omwallet.core.data.Stage.Approved } }
                        delay(if (busy) 5_000 else 20_000)
                    }
                } finally { g.market.stop() }
            }
        }
        setContent {
            OmTheme(darkTheme = AppPrefs.forcedDark(this)) {
                val dark = com.omwallet.core.design.OmColors.IsDark
                androidx.compose.runtime.SideEffect {
                    val bars = androidx.core.view.WindowInsetsControllerCompat(window, window.decorView)
                    bars.isAppearanceLightStatusBars = !dark
                    bars.isAppearanceLightNavigationBars = !dark
                }
                OmRoot()
            }
        }

        /* JankStats: counts frames over budget on the real device refresh rate (debug log only). */
        jank = JankStats.createAndTrack(window) { f -> frames++; if (f.isJank) janky++ }
    }

    override fun onResume() { super.onResume(); jank?.isTrackingEnabled = true }
    override fun onPause() {
        super.onPause(); jank?.isTrackingEnabled = false
        if (BuildConfig.DEBUG && frames > 0) Log.d("OMJank", "frames=$frames janky=$janky (${"%.2f".format(100.0 * janky / frames)} %)")
    }
}
