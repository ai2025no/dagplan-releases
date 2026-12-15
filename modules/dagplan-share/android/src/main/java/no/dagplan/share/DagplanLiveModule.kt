package no.dagplan.share

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Fokus på låseskjermen: et varsel med en klokke som teller ned av seg selv (også når appen er lukket),
 * fremdriftslinje og knapper. På Android 16+ ber det om å bli «Live-varsel» (Now Bar på Samsung).
 */
class DagplanLiveModule : Module() {
  private val channel = "dagplan-live"
  private val id = 4711

  private fun ctx(): Context? = appContext.reactContext?.applicationContext

  private fun link(c: Context, path: String, req: Int): PendingIntent {
    val i = Intent(Intent.ACTION_VIEW, Uri.parse("dagplan://$path")).apply {
      setPackage(c.packageName)
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    }
    return PendingIntent.getActivity(c, req, i, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }

  private fun ensureChannel(nm: NotificationManager) {
    if (Build.VERSION.SDK_INT < 26 || nm.getNotificationChannel(channel) != null) return
    val ch = NotificationChannel(channel, "Fokus på låseskjermen", NotificationManager.IMPORTANCE_DEFAULT).apply {
      description = "Viser nedtellingen mens fokus går"
      setSound(null, null)
      enableVibration(false)
      setShowBadge(false)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    nm.createNotificationChannel(ch)
  }

  private fun call(b: Notification.Builder, name: String, type: Class<*>, value: Any) {
    try { b.javaClass.getMethod(name, type).invoke(b, value) } catch (e: Throwable) { /* finnes ikke på denne Android-versjonen */ }
  }

  override fun definition() = ModuleDefinition {
    Name("DagplanLive")

    Function("show") { o: Map<String, Any?> ->
      val c = ctx() ?: return@Function false
      val nm = c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      ensureChannel(nm)
      val title = (o["title"] as? String) ?: "Fokus"
      val body = (o["body"] as? String) ?: ""
      val running = (o["running"] as? Boolean) ?: false
      val endAt = (o["endAt"] as? Number)?.toLong() ?: 0L
      val total = (o["total"] as? Number)?.toInt() ?: 0
      val done = (o["done"] as? Number)?.toInt() ?: 0
      val short = (o["short"] as? String) ?: ""
      val color = (o["color"] as? String) ?: "#5E69EC"

      val b = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(c, channel) else Notification.Builder(c)
      var icon = c.resources.getIdentifier("notification_icon", "drawable", c.packageName)
      if (icon == 0) icon = c.applicationInfo.icon
      b.setSmallIcon(icon)
        .setContentTitle(title)
        .setContentText(body)
        .setOngoing(true)
        .setOnlyAlertOnce(true)
        .setVisibility(Notification.VISIBILITY_PUBLIC)
        .setCategory(Notification.CATEGORY_STOPWATCH)
        .setContentIntent(link(c, "focus", 31))
        .setShowWhen(true)
      try { b.setColor(Color.parseColor(color)) } catch (e: Throwable) {}
      if (running && endAt > 0) {
        b.setWhen(endAt)
        b.setUsesChronometer(true)
        if (Build.VERSION.SDK_INT >= 24) b.setChronometerCountDown(true)
      } else {
        b.setUsesChronometer(false)
        b.setShowWhen(false)
      }
      if (total > 0) b.setProgress(total, done.coerceIn(0, total), false)
      b.addAction(Notification.Action.Builder(null as android.graphics.drawable.Icon?, if (running) "Pause" else "Fortsett", link(c, "focus/toggle", 32)).build())
      b.addAction(Notification.Action.Builder(null as android.graphics.drawable.Icon?, "Ferdig", link(c, "focus/done", 33)).build())
      // Android 16: be om Live-varsel (Now Bar / statuslinje-brikke) med kort tekst, f.eks. «52 min»
      if (Build.VERSION.SDK_INT >= 36) {
        call(b, "setRequestPromotedOngoing", Boolean::class.javaPrimitiveType!!, true)
        if (short.isNotEmpty()) call(b, "setShortCriticalText", String::class.java, short)
      }
      nm.notify(id, b.build())
      true
    }

    Function("hide") {
      val c = ctx() ?: return@Function false
      (c.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).cancel(id)
      true
    }
  }
}
