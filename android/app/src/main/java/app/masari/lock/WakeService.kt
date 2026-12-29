package app.masari.lock

import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager

/** La sonnerie continue si Android ferme l'écran de saisie. */
class WakeService : Service() {
    private var player: MediaPlayer? = null
    private val main = Handler(Looper.getMainLooper())
    private var volume = 0
    /** Moto Actions (« prendre pour couper le son ») met le volume d'alarme à 0 dès qu'on prend le téléphone : on le remet au niveau de départ tant que la phrase n'est pas écrite. */
    private val keepVolume = object : Runnable {
        override fun run() {
            val am = getSystemService(AudioManager::class.java)
            try { if (am.getStreamVolume(AudioManager.STREAM_ALARM) < volume) am.setStreamVolume(AudioManager.STREAM_ALARM, volume, 0) }
            catch (_: SecurityException) { }
            main.postDelayed(this, 1000)
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (!active(this)) {
            stopSelf(startId)
            return START_NOT_STICKY
        }
        if (player == null) {
            startForeground(Alarms.WAKE_ID, Alarms.wakeNotification(this))
            val audio = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build()
            val uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
            try {
                player = MediaPlayer.create(this, uri, null, audio, AudioManager.AUDIO_SESSION_ID_GENERATE)
                player?.apply {
                    setWakeMode(this@WakeService, PowerManager.PARTIAL_WAKE_LOCK)
                    isLooping = true
                    start()
                }
                volume = getSystemService(AudioManager::class.java).getStreamVolume(AudioManager.STREAM_ALARM)
                main.removeCallbacks(keepVolume)
                main.postDelayed(keepVolume, 1000)
            } catch (_: RuntimeException) {
                player?.release()
                player = null
            }
        }
        return START_STICKY
    }

    override fun onDestroy() {
        main.removeCallbacks(keepVolume)
        player?.release()
        player = null
        stopForeground(STOP_FOREGROUND_REMOVE)
        super.onDestroy()
    }

    companion object {
        private fun p(c: Context) = c.getSharedPreferences("masari", Context.MODE_PRIVATE)
        private fun intent(c: Context) = Intent(c, WakeService::class.java)

        fun active(c: Context) = p(c).getBoolean("wakeRinging", false)

        fun begin(c: Context) { p(c).edit().putBoolean("wakeRinging", true).apply() }

        fun start(c: Context): Boolean = try {
            c.startForegroundService(intent(c))
            true
        } catch (_: IllegalStateException) {
            false
        } catch (_: SecurityException) {
            false
        }

        fun dismiss(c: Context): Boolean {
            if (!active(c)) return false
            p(c).edit().remove("wakeRinging").apply()
            c.stopService(intent(c))
            c.getSystemService(NotificationManager::class.java).cancel(Alarms.WAKE_ID)
            return true
        }
    }
}
