package app.masari.lock

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneId

/** Rappels natifs (fonctionnent application fermée) : adhan, rappels de Masari, rapport du soir, mise à jour à minuit. */
object Alarms {
    const val CH_SALAT = "masari_salat"; const val CH_REM = "masari_remind"
    private const val CH_WAKE = "masari_wake"
    const val WAKE_ID = 310
    private fun p(c: Context) = c.getSharedPreferences("masari", Context.MODE_PRIVATE)

    fun channels(c: Context) {
        if (Build.VERSION.SDK_INT < 26) return
        val nm = c.getSystemService(NotificationManager::class.java)
        val s = NotificationChannel(CH_SALAT, "الأذان", NotificationManager.IMPORTANCE_HIGH)
        s.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM), AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build())
        nm.createNotificationChannel(s)
        nm.createNotificationChannel(NotificationChannel(CH_REM, "تذكيرات مساري", NotificationManager.IMPORTANCE_DEFAULT))
        val wake = NotificationChannel(CH_WAKE, "منبّه الاستيقاظ", NotificationManager.IMPORTANCE_HIGH)
        wake.setSound(null, null)
        nm.createNotificationChannel(wake)
    }

    fun setPrayer(c: Context, json: String) { p(c).edit().putString("prayer", json).apply(); scheduleAll(c) }
    /** Réveil: {on, h, m, name, tasks[], phrases[]}. Prochaine occurrence (aujourd'hui sinon demain). */
    fun setWake(c: Context, json: String) { p(c).edit().putString("wake", json).apply(); scheduleAll(c) }

    fun setReminders(c: Context, json: String) { p(c).edit().putString("reminders", json).apply(); scheduleAll(c) }

    private fun pi(c: Context, code: Int, extras: Map<String, String>): PendingIntent {
        val i = Intent(c, AlarmReceiver::class.java).setAction("masari.alarm.$code")
        for ((k, v) in extras) i.putExtra(k, v)
        return PendingIntent.getBroadcast(c, code, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }
    private fun at(c: Context, ms: Long, code: Int, extras: Map<String, String>) {
        if (ms <= System.currentTimeMillis()) return
        val am = c.getSystemService(AlarmManager::class.java)
        val op = pi(c, code, extras)
        try {
            if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, ms, op)
            else am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, ms, op)
        } catch (e: SecurityException) { am.set(AlarmManager.RTC_WAKEUP, ms, op) }
    }
    private fun ms(d: LocalDate, minutes: Int): Long = LocalDateTime.of(d, java.time.LocalTime.of((minutes / 60) % 24, minutes % 60)).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli()

    fun scheduleAll(c: Context, includeWake: Boolean = true) {
        channels(c)
        val am = c.getSystemService(AlarmManager::class.java)
        for (code in 100..140) am.cancel(pi(c, code, emptyMap()))
        for (code in 200..260) am.cancel(pi(c, code, emptyMap()))
        // 1) الصلوات: اليوم وغدًا
        try {
            val o = JSONObject(p(c).getString("prayer", "{}")!!)
            if (o.has("lat")) {
                val ad = o.optJSONObject("adhan") ?: JSONObject(); val pre = o.optInt("pre", 0)
                var k = 0
                for (d in listOf(LocalDate.now(), LocalDate.now().plusDays(1))) {
                    val t = Prayer.times(d, o.getDouble("lat"), o.getDouble("lng"), o.optString("method", "MWL"), o.optInt("asr", 1))
                    for (name in listOf("fajr", "dhuhr", "asr", "maghrib", "isha")) {
                        if (ad.optInt(name, 1) == 1) {
                            at(c, ms(d, t[name]!!), 100 + k, mapOf("kind" to "salat", "title" to "حان وقت صلاة ${Prayer.NAMES[name]}", "text" to "حيّ على الصلاة"))
                            if (pre > 0) at(c, ms(d, t[name]!!) - pre * 60_000L, 120 + k, mapOf("kind" to "pre", "title" to "${Prayer.NAMES[name]} بعد $pre دقائق", "text" to "تهيّأ للصلاة"))
                        }
                        k++
                    }
                }
            }
        } catch (e: Exception) { }
        // 2) تذكيرات مساري (يرسلها الموقع: [{at, title, text}])
        try {
            val a = JSONArray(p(c).getString("reminders", "[]")!!)
            for (i in 0 until minOf(a.length(), 60)) { val r = a.getJSONObject(i); at(c, r.getLong("at"), 200 + i, mapOf("kind" to "remind", "title" to r.optString("title"), "text" to r.optString("text"))) }
        } catch (e: Exception) { }
        if (includeWake) scheduleWake(c)
        // 3) تقرير المساء للشريك 22:00، و4) إعادة الجدولة بعد منتصف الليل
        val today = LocalDate.now()
        val rep = ms(today, 22 * 60).let { if (it < System.currentTimeMillis()) ms(today.plusDays(1), 22 * 60) else it }
        at(c, rep, 300, mapOf("kind" to "report"))
        at(c, ms(today.plusDays(1), 5), 301, mapOf("kind" to "resched"))
    }

    private fun wakeActivity(c: Context) =
        Intent(c, WakeActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)

    private fun wakeConfig(c: Context): JSONObject? =
        try { JSONObject(p(c).getString("wake", "{}")!!).takeIf { it.optBoolean("on", false) || it.optInt("on", 0) == 1 }   /* la page envoie true/false, pas 1/0 */ }
        catch (_: org.json.JSONException) { null }

    @Synchronized fun scheduleWake(c: Context) {
        val am = c.getSystemService(AlarmManager::class.java)
        val oldIntent = Intent(c, AlarmReceiver::class.java).setAction("masari.alarm.$WAKE_ID")
        val old = PendingIntent.getBroadcast(c, WAKE_ID, oldIntent, PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE)
        if (old != null) {
            am.cancel(old)
            old.cancel()
        }
        val w = wakeConfig(c) ?: return
        val hour = w.optInt("h", -1)
        val minute = w.optInt("m", -1)
        if (hour !in 0..23 || minute !in 0..59) return
        val zone = ZoneId.systemDefault()
        val now = java.time.ZonedDateTime.now(zone)
        val local = now.toLocalDate().atTime(hour, minute)
        val today = local.atZone(zone)
        val next = if (today.isAfter(now)) today else local.plusDays(1).atZone(zone)
        val whenMs = next.toInstant().toEpochMilli()
        val extras = mapOf("kind" to "wake", "zone" to zone.id)
        // AlarmClock identifie un réveil demandé par l'utilisateur, y compris au déclenchement en arrière-plan.
        try {
            if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) {
                val show = PendingIntent.getActivity(c, WAKE_ID, Intent(c, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
                am.setAlarmClock(AlarmManager.AlarmClockInfo(whenMs, show), pi(c, WAKE_ID, extras))
                return
            }
        } catch (_: SecurityException) { }
        at(c, whenMs, WAKE_ID, extras)
    }

    fun wakeNotification(c: Context, fallback: Boolean = false): Notification {
        channels(c)
        val open = PendingIntent.getActivity(c, 7, wakeActivity(c), PendingIntent.FLAG_IMMUTABLE)
        return Notification.Builder(c, if (fallback) CH_SALAT else CH_WAKE)
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm).setContentTitle("مساري: استيقظ")
            .setContentText("المس لإيقاف المنبّه").setCategory(Notification.CATEGORY_ALARM)
            .setOngoing(true).setContentIntent(open).setFullScreenIntent(open, true).build()
    }

    fun fireWake(c: Context) {
        if (wakeConfig(c) == null) return
        WakeService.begin(c)
        if (!WakeService.start(c)) {
            try { c.getSystemService(NotificationManager::class.java).notify(WAKE_ID, wakeNotification(c, fallback = true)) }
            catch (_: SecurityException) { }
        }
        try { c.startActivity(wakeActivity(c)) } catch (_: RuntimeException) { }
    }

    fun notify(c: Context, ch: String, id: Int, title: String, text: String) {
        channels(c)
        val open = PendingIntent.getActivity(c, 0, Intent(c, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        val b = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(c, ch) else Notification.Builder(c)
        b.setSmallIcon(android.R.drawable.ic_lock_idle_alarm).setContentTitle(title).setContentText(text).setAutoCancel(true).setContentIntent(open)
        try { c.getSystemService(NotificationManager::class.java).notify(id, b.build()) } catch (e: SecurityException) { }
    }
}

/** Gardien du gardien : si le service de blocage a été actif puis disparaît (coupé ou tué), on prévient tout de suite. */
object Watchdog {
    fun check(c: Context) {
        try {
            val p = c.getSharedPreferences("masari", Context.MODE_PRIVATE)
            if (!p.getBoolean("accSeen", false)) return
            val on = (android.provider.Settings.Secure.getString(c.contentResolver, android.provider.Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES) ?: "").contains(c.packageName + "/")
            if (on) { p.edit().remove("accOffSince").apply(); return }
            if (p.getLong("accOffSince", 0L) == 0L) p.edit().putLong("accOffSince", System.currentTimeMillis()).apply()
            Alarms.notify(c, Alarms.CH_REM, 78, "🛡 الحماية متوقفة", "خدمة الحجب لم تعد مفعّلة. افتح مساري وأعد تفعيلها.")
            Events.add(c, "protect")
            Partner.send(c, "توقّف خدمة الحماية", "خدمة الحجب في مساري لم تعد مفعّلة على الهاتف.", "acc-off", 4, 60)
        } catch (e: Exception) { }
    }
}

class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        Watchdog.check(c)
        Policy.checkPending(c)
        when (i.getStringExtra("kind")) {
            "salat" -> Alarms.notify(c, Alarms.CH_SALAT, 1, i.getStringExtra("title") ?: "", i.getStringExtra("text") ?: "")
            "pre", "remind" -> Alarms.notify(c, Alarms.CH_REM, (System.currentTimeMillis() % 100000).toInt() + 10, i.getStringExtra("title") ?: "", i.getStringExtra("text") ?: "")
            "wake" -> {
                val zone = i.getStringExtra("zone")
                if (zone == null || zone == ZoneId.systemDefault().id) Alarms.fireWake(c)
                Alarms.scheduleWake(c)
            }
            "report" -> { Partner.report(c); Alarms.scheduleAll(c, includeWake = false) }
            "resched" -> Alarms.scheduleAll(c, includeWake = false)
        }
    }
}

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        val action = i.action
        val timeChanged = action == Intent.ACTION_TIME_CHANGED || action == Intent.ACTION_TIMEZONE_CHANGED
        Store.clockCheck(c, timeChanged = timeChanged)
        if (action == Intent.ACTION_BOOT_COMPLETED) { Alarms.scheduleAll(c); Watchdog.check(c) }
        if (timeChanged) Alarms.scheduleWake(c)
    }
}
