package app.masari.lock

import android.content.Context
import android.content.SharedPreferences
import android.os.SystemClock
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.time.LocalTime

/**
 * Règles de blocage. Principe: tout ce qui RENFORCE s'applique tout de suite;
 * tout ce qui ASSOUPLIT attend 24 h (ou le code du partenaire, ou la fenêtre d'installation),
 * et le partenaire est prévenu.
 */
data class Cfg(
    val banned: Set<String> = emptySet(),        // bannies à vie (+ Play Store)
    val bannedNames: Set<String> = emptySet(),   // noms à refuser dans le Play Store
    val until: Set<String> = emptySet(),         // bloquées jusqu'à la fin des tâches du jour
    val allowed: Set<String> = emptySet(),       // toujours autorisées
    val blockAll: Boolean = false,
    val budgets: Map<String, Int> = emptyMap(),  // minutes par jour (ex. Telegram 20)
    val waFilter: Boolean = false,               // filtrer les notifications WhatsApp
    val waAllow: Set<String> = emptySet(),       // noms dont les notifications passent
    val webBlock: Boolean = false,
    val domains: Set<String> = emptySet(),
    val nightFrom: Int = -1,                     // mode nuit : début (minutes depuis minuit), -1 = désactivé
    val nightTo: Int = -1                        // mode nuit : fin
)

object Policy {
    private fun p(c: Context) = c.getSharedPreferences("masari", Context.MODE_PRIVATE)
    private fun set(a: JSONArray?): Set<String> { val s = HashSet<String>(); if (a != null) for (i in 0 until a.length()) { val v = a.optString(i).trim(); if (v.isNotEmpty()) s.add(v) }; return s }

    fun fromJson(o: JSONObject): Cfg {
        val b = HashMap<String, Int>(); val bo = o.optJSONObject("budgets")
        if (bo != null) for (k in bo.keys()) { val v = bo.optInt(k, -1); if (v >= 0) b[k] = v }
        val from = o.optInt("nightFrom", -1)
        val to = o.optInt("nightTo", -1)
        val nightEnabled = from in 0 until 1440 && to in 0 until 1440 && from != to
        return Cfg(set(o.optJSONArray("banned")), set(o.optJSONArray("bannedNames")), set(o.optJSONArray("until")), set(o.optJSONArray("allowed")),
            o.optBoolean("blockAll"), b, o.optBoolean("waFilter"), set(o.optJSONArray("waAllow")), o.optBoolean("webBlock"),
            set(o.optJSONArray("domains")).map { it.lowercase().removePrefix("www.") }.filter { it.contains('.') }.toSet(),
            if (nightEnabled) from else -1, if (nightEnabled) to else -1)
    }
    fun toJson(c: Cfg): JSONObject = JSONObject()
        .put("banned", JSONArray(c.banned.toList())).put("bannedNames", JSONArray(c.bannedNames.toList()))
        .put("until", JSONArray(c.until.toList())).put("allowed", JSONArray(c.allowed.toList())).put("blockAll", c.blockAll)
        .put("budgets", JSONObject(c.budgets as Map<*, *>)).put("waFilter", c.waFilter).put("waAllow", JSONArray(c.waAllow.toList()))
        .put("webBlock", c.webBlock).put("domains", JSONArray(c.domains.toList())).put("nightFrom", c.nightFrom).put("nightTo", c.nightTo)

    /** Configuration en vigueur (reprend les anciens réglages de la v1 au premier lancement). */
    fun current(c: Context): Cfg {
        val s = p(c).getString("cfg", null)
        if (s != null) return try { fromJson(JSONObject(s)) } catch (e: Exception) { Cfg() }
        return Cfg(until = Store.blocked(c), allowed = Store.allowed(c), blockAll = Store.blockAll(c), webBlock = Store.webBlock(c), domains = Store.domains(c))
    }
    private fun save(c: Context, cfg: Cfg) {
        p(c).edit().putString("cfg", toJson(cfg).toString()).apply()
        Store.setBlocked(c, cfg.until); Store.setAllowed(c, cfg.allowed); Store.setBlockAll(c, cfg.blockAll)
        Store.setWebBlock(c, cfg.webBlock); Store.setDomains(c, cfg.domains.joinToString("\n"))
    }

    private fun minuteOffset(start: Int, minute: Int) = Math.floorMod(minute - start, 1440)

    /** Durée (min) de la fenêtre de nuit ; 0 si désactivée. */
    private fun nightLen(c: Cfg): Int =
        if (c.nightFrom in 0 until 1440 && c.nightTo in 0 until 1440) minuteOffset(c.nightFrom, c.nightTo) else 0

    private fun coversNight(cur: Cfg, nw: Cfg): Boolean {
        val oldLength = nightLen(cur)
        return oldLength == 0 || minuteOffset(nw.nightFrom, cur.nightFrom) + oldLength <= nightLen(nw)
    }

    /** Vrai si on est dans la fenêtre de nuit (qui peut passer minuit). */
    fun nightNow(c: Context, cfg: Cfg): Boolean {
        val length = nightLen(cfg)
        if (length == 0) return false
        fun contains(t: LocalTime) = minuteOffset(cfg.nightFrom, t.hour * 60 + t.minute) < length
        return Store.nightClockProtects(c, ::contains) || contains(LocalTime.now())
    }

    /** La version la plus stricte des deux : ce qui peut s'appliquer sans délai. */
    fun strengthen(cur: Cfg, nw: Cfg): Cfg {
        val budgets = HashMap<String, Int>()
        for (k in cur.budgets.keys + nw.budgets.keys) {
            val a = cur.budgets[k]; val b = nw.budgets[k]
            budgets[k] = if (a == null) b!! else if (b == null) a else minOf(a, b)
        }
        val waAllow = if (!cur.waFilter) nw.waAllow else cur.waAllow intersect nw.waAllow
        val night = if (coversNight(cur, nw)) nw else cur
        return Cfg(cur.banned union nw.banned, cur.bannedNames union nw.bannedNames, cur.until union nw.until, cur.allowed intersect nw.allowed,
            cur.blockAll || nw.blockAll, budgets, cur.waFilter || nw.waFilter, waAllow, cur.webBlock || nw.webBlock, cur.domains union nw.domains,
            night.nightFrom, night.nightTo)
    }

    /** Retourne "applied", "pending" ou "bad-code". */
    fun request(c: Context, nw: Cfg, partnerCode: String?): String = synchronized(Store) {
        Store.clockCheck(c)
        val cur = current(c)
        val strong = strengthen(cur, nw)
        val free = Store.setupWindow(c) || Store.disableAllowed(c)
        val nightPreserved = coversNight(cur, nw)
        if (strong == nw || (free && nightPreserved)) { save(c, nw); p(c).edit().remove("pending").apply(); return@synchronized "applied" }
        if (!partnerCode.isNullOrBlank()) {
            if (Codes.verifyPartnerLimited(c, partnerCode)) { save(c, nw); p(c).edit().remove("pending").apply(); Partner.send(c, "تخفيف القيود", "أُدخل رمزك لتخفيف قواعد الحجب.", "partner-ok"); return@synchronized "applied" }
            return@synchronized "bad-code"
        }
        save(c, strong)
        val pending = JSONObject().put("cfg", toJson(nw)).put("elapsedAt", SystemClock.elapsedRealtime() + Store.WAIT)
        p(c).edit().putString("pending", pending.toString()).apply()
        Partner.send(c, "طلب تخفيف القيود", "طلب تخفيف قواعد الحجب، يُطبَّق بعد 24 ساعة إن لم يُلغَ.", "weaken")
        Events.add(c, "weaken")
        "pending"
    }

    fun pendingAt(c: Context): Long = synchronized(Store) {
        Store.clockCheck(c)
        val item = pending(c) ?: return@synchronized 0L
        val now = SystemClock.elapsedRealtime()
        System.currentTimeMillis() + (deadline(c, item, now) - now).coerceAtLeast(0L)
    }

    fun cancelPending(c: Context) = synchronized(Store) { p(c).edit().remove("pending").apply() }

    fun checkPending(c: Context): Unit = synchronized(Store) {
        Store.clockCheck(c)
        val item = pending(c) ?: return@synchronized
        val now = SystemClock.elapsedRealtime()
        if (now >= deadline(c, item, now)) {
            save(c, fromJson(item.getJSONObject("cfg")))
            cancelPending(c)
        }
    }

    private fun pending(c: Context): JSONObject? {
        val raw = p(c).getString("pending", null) ?: return null
        return try {
            JSONObject(raw).also { it.getJSONObject("cfg") }
        } catch (_: org.json.JSONException) {
            p(c).edit().remove("pending").apply()
            null
        }
    }

    private fun deadline(c: Context, item: JSONObject, now: Long): Long {
        val at = item.optLong("elapsedAt", -1L)
        if (at >= 0L) return at
        val newAt = now + Store.WAIT
        p(c).edit().putString("pending", item.removeWallDeadline(newAt).toString()).apply()
        return newAt
    }

    private fun JSONObject.removeWallDeadline(at: Long): JSONObject {
        remove("at")
        return put("elapsedAt", at)
    }

    internal fun movePending(c: Context, edit: SharedPreferences.Editor, moved: (Long) -> Long) {
        val item = pending(c) ?: return
        val at = item.optLong("elapsedAt", -1L)
        if (at >= 0L) edit.putString("pending", item.put("elapsedAt", maxOf(0L, moved(at))).toString())
    }

    internal fun restartPending(c: Context, edit: SharedPreferences.Editor, now: Long) {
        val item = pending(c) ?: return
        edit.putString("pending", item.removeWallDeadline(now + Store.WAIT).toString())
    }

    /* ---------- budget de temps par application ---------- */
    fun usedSec(c: Context, pkg: String): Long = usageToday(c).optLong(pkg, 0L)
    fun addUsage(c: Context, pkg: String, sec: Long) = synchronized(Store) {
        if (sec == 0L) return@synchronized
        Store.clockCheck(c)
        val key = Store.usageKey(c)
        val o = usage(c, key)
        o.put(pkg, o.optLong(pkg, 0L) + sec)
        p(c).edit().putString(key, o.toString()).apply()
    }
    /** Horloge touchée : tout ce qui a un budget est considéré comme épuisé pour la date courante. */
    internal fun exhaustBudgets(c: Context, edit: SharedPreferences.Editor, key: String) {
        val cfg = current(c); if (cfg.budgets.isEmpty()) return
        val o = usage(c, key)
        for ((k, m) in cfg.budgets) o.put(k, maxOf(o.optLong(k, 0L), m * 60L))
        edit.putString(key, o.toString())
    }

    private fun usage(c: Context, key: String): JSONObject =
        try { JSONObject(p(c).getString(key, "{}")!!) } catch (_: org.json.JSONException) { JSONObject() }

    fun usageToday(c: Context): JSONObject = synchronized(Store) {
        Store.clockCheck(c)
        usage(c, Store.usageKey(c))
    }
}

/** Journal du jour (pour le rapport au partenaire). */
object Events {
    private fun p(c: Context) = c.getSharedPreferences("masari", Context.MODE_PRIVATE)
    private fun key() = "ev_" + LocalDate.now()
    fun add(c: Context, what: String) {
        val o = today(c); o.put(what, o.optInt(what, 0) + 1)
        p(c).edit().putString(key(), o.toString()).apply()
    }
    fun today(c: Context): JSONObject = try { JSONObject(p(c).getString(key(), "{}")!!) } catch (e: Exception) { JSONObject() }
}
