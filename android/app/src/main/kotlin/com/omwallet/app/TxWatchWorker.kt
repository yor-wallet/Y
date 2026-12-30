package com.omwallet.app

import android.content.Context
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.omwallet.core.data.AuthState
import com.omwallet.core.data.OmGraph
import com.omwallet.core.data.TxChanges
import java.util.concurrent.TimeUnit

/* Looks at the person's own transactions about every 15 minutes (the system's minimum) while the phone is online and tells the result of any that just finished.
   This is a periodic check, not a push message (a push needs a Firebase project): a result can reach the phone up to ~15 minutes after it happens, and sooner when the app is open. */
class TxWatchWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result {
        if (!Machine.here(applicationContext).phone) { cancel(applicationContext); return Result.success() }        /* an older version left this running on a tablet */
        val g = OmGraph.get(applicationContext)
        if (g.auth.state.value is AuthState.Loading) g.auth.restore()
        val uid = g.auth.userId ?: return Result.success()
        g.wallet.refresh(uid)
        val s = g.wallet.state.value
        if (s.offline || s.error != null) return Result.success()         /* nothing reliable to compare with: try again next time */
        val changed = TxChanges.finished(g.prefs.seenTx(), s.transactions)
        g.prefs.setSeenTx(TxChanges.snapshot(s.transactions))
        changed.take(5).forEach { Notifier.txDone(applicationContext, it) }
        return Result.success()
    }

    companion object {
        private const val NAME = "om-tx-watch"
        fun schedule(ctx: Context) {
            val req = PeriodicWorkRequestBuilder<TxWatchWorker>(15, TimeUnit.MINUTES)
                .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build()
            runCatching { WorkManager.getInstance(ctx).enqueueUniquePeriodicWork(NAME, ExistingPeriodicWorkPolicy.KEEP, req) }        /* a missing scheduler must never break the screen */
        }
        fun cancel(ctx: Context) { runCatching { WorkManager.getInstance(ctx).cancelUniqueWork(NAME) } }
    }
}
