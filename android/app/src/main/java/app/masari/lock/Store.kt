package app.masari.lock

import android.content.Context
import android.os.SystemClock
import android.provider.Settings
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId

object Store {
    private fun p(c: Context) = c.getSharedPreferences("masari", Context.MODE_PRIVATE)
    fun today(): String = LocalDate.now().toString()

    fun secret(c: Context): String = p(c).getString("secret", "") ?: ""
    fun setSecret(c: Context, s: String) { p(c).edit().putString("secret", s.trim().replace(" ", "")).apply() }
    fun mode(c: Context): String = p(c).getString("mode", "self") ?: "self"
    fun setMode(c: Context, m: String) { p(c).edit().putString("mode", m).apply() }
    fun blockAll(c: Context): Boolean = p(c).getBoolean("blockAll", false)
    fun setBlockAll(c: Context, v: Boolean) { p(c).edit().putBoolean("blockAll", v).apply() }
    fun blocked(c: Context): Set<String> = HashSet(p(c).getStringSet("blocked", emptySet()) ?: emptySet())
    fun setBlocked(c: Context, s: Set<String>) { p(c).edit().putStringSet("blocked", HashSet(s)).apply() }
    fun allowed(c: Context): Set<String> = HashSet(p(c).getStringSet("allowed", emptySet()) ?: emptySet())
    fun setAllowed(c: Context, s: Set<String>) { p(c).edit().putStringSet("allowed", HashSet(s)).apply() }
    fun webBlock(c: Context): Boolean = p(c).getBoolean("webBlock", false)
    fun setWebBlock(c: Context, v: Boolean) { p(c).edit().putBoolean("webBlock", v).apply() }
    /** أسماء ظهرت في إشعارات واتساب مؤخرًا (للاختيار منها بدل الكتابة)؛ الأحدث أولًا */
    fun waSeen(c: Context): List<String> = (p(c).getString("waSeen", "") ?: "").split("\n").filter { it.isNotBlank() }
    fun addWaSeen(c: Context, name: String) {
        val n = name.trim(); if (n.isEmpty() || n.length > 60) return
        val l = ArrayList<String>(); l.add(n); l.addAll(waSeen(c).filter { it != n })
        p(c).edit().putString("waSeen", l.take(40).joinToString("\n")).apply()
    }
    @Volatile private var domRaw: String? = null
    @Volatile private var domSet: Set<String> = emptySet()
    /** Résultat mis en cache : cette fonction est appelée à chaque requête DNS. */
    fun domains(c: Context): Set<String> {
        val raw = p(c).getString("domains", "") ?: ""
        if (raw == domRaw) return domSet
        val set = raw.split(Regex("[\\s,]+")).map { it.trim().lowercase().removePrefix("www.") }.filter { it.contains('.') }.toSet()
        domSet = set; domRaw = raw; return set
    }
    fun setDomains(c: Context, t: String) { p(c).edit().putString("domains", t).apply() }
    // v2 : deux clés séparées — celle du jour (calculée par le site Masari) et celle du partenaire (Google Authenticator)
    fun selfSecret(c: Context): String = p(c).getString("selfSecret", null) ?: (if (mode(c) == "self") secret(c) else "")
    fun setSelfSecret(c: Context, s: String) { p(c).edit().putString("selfSecret", s.trim()).apply() }
    fun partnerSecret(c: Context): String = p(c).getString("partnerSecret", null) ?: (if (mode(c) == "partner") secret(c) else "")
    fun setPartnerSecret(c: Context, s: String) { p(c).edit().putString("partnerSecret", s.trim()).apply() }
    // Passage de 10 minutes vers les réglages protégés, accordé par le code du partenaire
    fun settingsPass(c: Context): Boolean = passActive(c, "settingsPassElapsed")
    fun setSettingsPass(c: Context) = setPass(c, "settingsPassElapsed", 10 * 60_000L)
    // وقت إضافي ذاتي (٥ دقائق) لتطبيق ذي ميزانية: الأول فورًا، ثم الانتظار يتضاعف ساعة بعد ساعة، وبحدّ ٣ في اليوم
    fun extraCount(c: Context): Int {
        clockCheck(c)
        if (clockGuardActive(c)) return 3
        return if (p(c).getString("exDay", "") == today()) p(c).getInt("exN", 0) else 0
    }
    @Synchronized fun extraWaitMs(c: Context): Long {
        val n = extraCount(c); if (n == 0) return 0L
        val now = SystemClock.elapsedRealtime()
        val prefs = p(c)
        if (clockGuardActive(c)) return prefs.getLong("cwHoldUntil", now) - now
        val start = prefs.getLong("exAtElapsed", -1L)
        if (start >= 0L) return maxOf(0L, start + n * 3600_000L - now)
        prefs.edit().putLong("exAtElapsed", now).apply()
        return n * 3600_000L
    }
    fun extraLeft(c: Context): Int = 3 - extraCount(c)
    @Synchronized fun recordExtra(c: Context) {
        val count = extraCount(c)
        p(c).edit().putString("exDay", today()).putInt("exN", count + 1)
            .putLong("exAtElapsed", SystemClock.elapsedRealtime()).apply()
    }
    fun dayDoneToday(c: Context): Boolean = grantedToday(c, "dayDone")
    @Synchronized fun setDayDone(c: Context) {
        clockCheck(c)
        val day = today()
        p(c).edit().putString("dayDone", day).putString("unlocked", day).apply()
    }
    fun unlocked(c: Context): Boolean = grantedToday(c, "unlocked") || emergencyActive(c)
    fun emergencyActive(c: Context): Boolean = passActive(c, "emergencyElapsed")
    fun setEmergency(c: Context) = setPass(c, "emergencyElapsed", WINDOW)
    @Synchronized fun setUnlocked(c: Context) {
        clockCheck(c)
        p(c).edit().putString("unlocked", today()).apply()
    }

    @Synchronized private fun grantedToday(c: Context, key: String): Boolean {
        clockCheck(c)
        val prefs = p(c)
        val granted = prefs.getString(key, null) ?: return false
        if (granted == today()) return true
        prefs.edit().remove(key).apply()
        return false
    }

    @Synchronized private fun passActive(c: Context, key: String): Boolean {
        clockCheck(c)
        return p(c).getLong(key, 0L) > SystemClock.elapsedRealtime()
    }

    @Synchronized private fun setPass(c: Context, key: String, duration: Long) {
        clockCheck(c)
        p(c).edit().putLong(key, SystemClock.elapsedRealtime() + duration).apply()
    }

    // طلب إلغاء الحماية: انتظار 24 ساعة ثم نافذة 30 دقيقة
    fun disableReq(c: Context): Long {
        clockCheck(c)
        return p(c).getLong("disableReq", 0L)
    }
    @Synchronized fun requestDisable(c: Context) {
        clockCheck(c)
        p(c).edit().putLong("disableReq", System.currentTimeMillis())
            .putLong("disableReadyElapsed", SystemClock.elapsedRealtime() + WAIT).apply()
    }
    @Synchronized fun setDisableReq(c: Context, t: Long) {
        clockCheck(c)
        val edit = p(c).edit()
        if (t == 0L) edit.remove("disableReq").remove("disableReadyElapsed")
        else edit.putLong("disableReq", t).putLong("disableReadyElapsed",
            SystemClock.elapsedRealtime() + WAIT - maxOf(0L, System.currentTimeMillis() - t))
        edit.apply()
    }
    internal const val WAIT = 24L * 3600_000L
    private const val WINDOW = 30L * 60_000L
    private const val SMALL_FIX = 60_000L
    // نافذة إعداد: ٣٠ دقيقة بعد أول فتح لمساري بعد التثبيت، حتى تُنهي الإعداد دون عوائق
    fun firstRun(c: Context): Long = p(c).getLong("firstRun", 0L)
    @Synchronized fun markFirstRun(c: Context) {
        clockCheck(c)
        if (firstRun(c) == 0L) p(c).edit().putLong("firstRun", System.currentTimeMillis())
            .putLong("setupElapsed", SystemClock.elapsedRealtime() + WINDOW).apply()
    }
    fun setupWindow(c: Context): Boolean = passActive(c, "setupElapsed")
    @Synchronized fun disableAllowed(c: Context): Boolean {
        if (setupWindow(c)) return true
        val remaining = remainingDisable(c) ?: return false
        if (remaining < -WINDOW) { setDisableReq(c, 0L); return false }
        return remaining <= 0L
    }
    @Synchronized fun disableRemainingMs(c: Context): Long = remainingDisable(c)?.coerceAtLeast(0L) ?: -1L

    private fun remainingDisable(c: Context): Long? {
        if (disableReq(c) == 0L) return null
        val prefs = p(c)
        val now = SystemClock.elapsedRealtime()
        val deadline = prefs.getLong("disableReadyElapsed", Long.MIN_VALUE)
        if (deadline != Long.MIN_VALUE) return deadline - now
        prefs.edit().putLong("disableReadyElapsed", now + WAIT).apply()
        return WAIT
    }

    // حماية من التخمين
    fun failCount(c: Context): Int = p(c).getInt("fails", 0)
    @Synchronized fun lockRemainingMs(c: Context): Long {
        clockCheck(c)
        val prefs = p(c)
        val now = SystemClock.elapsedRealtime()
        if (prefs.getLong("lockedUntil", 0L) > 0L) {
            prefs.edit().remove("lockedUntil").putLong("lockElapsed", now + 5 * 60_000L).apply()
        }
        return (prefs.getLong("lockElapsed", 0L) - now).coerceAtLeast(0L)
    }
    @Synchronized fun recordFail(c: Context) {
        clockCheck(c)
        val n = failCount(c) + 1
        val e = p(c).edit().putInt("fails", n)
        if (n >= 5) { e.putLong("lockElapsed", SystemClock.elapsedRealtime() + 5 * 60_000L).putInt("fails", 0) }
        e.apply()
    }
    fun clearFails(c: Context) { p(c).edit().putInt("fails", 0).remove("lockedUntil").remove("lockElapsed").apply() }

    private var bootCount: Int? = null

    /** L'ancre reste fixe entre deux incidents pour détecter aussi les petits écarts cumulés. */
    @Synchronized fun clockCheck(c: Context, timeChanged: Boolean = false) {
        val prefs = p(c)
        val wall = System.currentTimeMillis()
        val el = SystemClock.elapsedRealtime()
        val zone = ZoneId.systemDefault().id
        val boot = bootCount ?: Settings.Global.getInt(c.contentResolver, Settings.Global.BOOT_COUNT, -1).also { bootCount = it }
        val aw = prefs.getLong("cwWall", Long.MIN_VALUE)
        val ae = prefs.getLong("cwEl", 0L)
        val oldZone = prefs.getString("cwZone", null)
        val oldBoot = prefs.getInt("cwBoot", -1)
        val hasAnchor = aw != Long.MIN_VALUE
        val rebooted = hasAnchor && (el < ae || (oldBoot >= 0 && boot >= 0 && oldBoot != boot))
        val drifted = hasAnchor && Math.abs((wall - aw) - (el - ae)) > 2_000L
        // Heure réglée par le réseau : l'utilisateur ne peut pas la modifier. Une petite correction ou un redémarrage n'est alors pas un incident
        // (sinon chaque redémarrage viderait les budgets, alerterait le partenaire et fermerait la plage de nuit pendant 24 h).
        val autoTime = Settings.Global.getInt(c.contentResolver, Settings.Global.AUTO_TIME, 0) == 1
        if (hasAnchor && autoTime && oldZone == zone && oldBoot >= 0) {
            val since = wall - aw
            if (!rebooted && (drifted || timeChanged) && Math.abs(since - (el - ae)) <= SMALL_FIX) {
                prefs.edit().putLong("cwWall", wall).putLong("cwEl", el).apply(); return
            }
            if (rebooted && boot == oldBoot + 1 && since >= 0L) { afterReboot(c, el, ae, since, wall, boot); return }
        }
        val changed = timeChanged || rebooted || drifted || (oldZone != null && oldZone != zone)
        if (!changed && hasAnchor && oldZone != null) return

        val edit = prefs.edit().putLong("cwWall", wall).putLong("cwEl", el).putString("cwZone", zone).putInt("cwBoot", boot)
        if (!changed) { edit.apply(); return }

        if (hasAnchor && !rebooted && oldZone != null && !clockGuardActive(c)) {
            edit.putString("cwNightZone", oldZone).putLong("cwNightWall", aw + el - ae).putLong("cwNightEl", el)
        } else if (rebooted || oldZone == null || drifted || oldZone != zone) {
            edit.remove("cwNightZone")
        }
        val budgetKey = "usage_" + today()
        edit.putLong("cwHoldUntil", el + WAIT).putString("cwBudgetKey", budgetKey)
            .remove("dayDone").remove("unlocked").remove("setupElapsed").remove("settingsPassElapsed").remove("emergencyElapsed")
            .remove("settingsPass").remove("emergencyUntil").remove("adminOpenUntil")
            .remove("exDay").remove("exN").remove("exAt").remove("exAtElapsed")
        if (prefs.getLong("disableReq", 0L) != 0L) {
            edit.putLong("disableReq", wall).putLong("disableReadyElapsed", el + WAIT)
        }
        if (rebooted && prefs.getLong("lockElapsed", 0L) > ae) edit.putLong("lockElapsed", el + 5 * 60_000L)
        val lastAlert = prefs.getLong("cwAlertElapsed", -1L)
        val notifyPartner = rebooted || lastAlert < 0L || el - lastAlert >= WINDOW
        if (notifyPartner) edit.putLong("cwAlertElapsed", el)
        Policy.restartPending(c, edit, el)
        Policy.exhaustBudgets(c, edit, budgetKey)
        edit.apply()
        Events.add(c, "clock")
        if (notifyPartner) Partner.send(c, "تغيير وقت الهاتف", "تغيّر وقت الهاتف أو منطقته الزمنية، أو أُعيد تشغيله. أُغلقت الاستثناءات وأُعيد الانتظار.", "clock", 4)
    }

    /** Redémarrage normal : l'horloge monotone repart de zéro, on y reporte chaque délai avec le temps qu'il lui restait. */
    private fun afterReboot(c: Context, el: Long, ae: Long, since: Long, wall: Long, boot: Int) {
        val prefs = p(c)
        val edit = prefs.edit().putLong("cwWall", wall).putLong("cwEl", el).putInt("cwBoot", boot)
        fun moved(old: Long) = el + (old - ae - since)
        for (k in listOf("setupElapsed", "settingsPassElapsed", "emergencyElapsed")) edit.remove(k)   // ouvertures temporaires : fermées
        for (k in listOf("cwHoldUntil", "cwNightEl", "disableReadyElapsed", "lockElapsed")) {
            val v = prefs.getLong(k, Long.MIN_VALUE); if (v != Long.MIN_VALUE) edit.putLong(k, moved(v))
        }
        if (prefs.contains("exAtElapsed")) edit.putLong("exAtElapsed", el)   // l'attente du temps en plus repart
        edit.remove("cwAlertElapsed")
        Policy.movePending(c, edit, ::moved)
        edit.apply()
    }

    private fun clockGuardActive(c: Context) = SystemClock.elapsedRealtime() < p(c).getLong("cwHoldUntil", 0L)

    fun usageKey(c: Context): String {
        if (clockGuardActive(c)) p(c).getString("cwBudgetKey", null)?.let { return it }
        return "usage_" + today()
    }

    /** En cas d'incident, conserve aussi la nuit selon l'heure précédente pendant 24 h. */
    @Synchronized fun nightClockProtects(c: Context, inNight: (LocalTime) -> Boolean): Boolean {
        clockCheck(c)
        if (!clockGuardActive(c)) return false
        val prefs = p(c)
        val oldZone = prefs.getString("cwNightZone", null) ?: return true
        val oldNow = prefs.getLong("cwNightWall", 0L) + SystemClock.elapsedRealtime() - prefs.getLong("cwNightEl", 0L)
        return inNight(Instant.ofEpochMilli(oldNow).atZone(ZoneId.of(oldZone)).toLocalTime())
    }
}
