package com.omwallet.app

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.omwallet.core.data.Stage
import com.omwallet.core.data.Status
import com.omwallet.core.data.Tx
import com.omwallet.core.ui.R as UiR
import java.math.BigDecimal

/* Native notifications of a transaction result (« confirmed » / « refused »). The amount is hidden on the lock screen (public version = a neutral line). */
object Notifier {
    private const val CHANNEL = "tx"

    fun canPost(ctx: Context): Boolean =
        Build.VERSION.SDK_INT < 33 || ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED

    fun ensureChannel(ctx: Context) {
        if (Build.VERSION.SDK_INT < 26) return
        val ch = NotificationChannel(CHANNEL, ctx.getString(UiR.string.notif_channel), NotificationManager.IMPORTANCE_DEFAULT).apply { lockscreenVisibility = Notification.VISIBILITY_PRIVATE }
        ctx.getSystemService(NotificationManager::class.java).createNotificationChannel(ch)
    }

    /* the text of the notification — pure, so it can be checked in a test */
    fun title(ctx: Context, t: Tx): String = ctx.getString(if (Status.tx(t) == Stage.Done) UiR.string.notif_ok_title else UiR.string.notif_ko_title)
    fun amountLine(t: Tx): String = BigDecimal.valueOf(t.amount).stripTrailingZeros().toPlainString() + (t.asset?.let { " $it" } ?: "")

    fun txDone(ctx: Context, t: Tx) {
        if (!canPost(ctx)) return
        ensureChannel(ctx)
        val open = PendingIntent.getActivity(
            ctx, 0, Intent(ctx, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        val title = title(ctx, t)
        val public = NotificationCompat.Builder(ctx, CHANNEL).setSmallIcon(R.drawable.ic_stat_om).setContentTitle(title).setContentText(ctx.getString(UiR.string.notif_private)).build()
        val n = NotificationCompat.Builder(ctx, CHANNEL).setSmallIcon(R.drawable.ic_stat_om).setContentTitle(title).setContentText(amountLine(t))
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE).setPublicVersion(public).setContentIntent(open).setAutoCancel(true).build()
        runCatching { NotificationManagerCompat.from(ctx).notify(t.id.hashCode(), n) }
    }
}
