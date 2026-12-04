package io.github.ghmusic;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioPlaybackCaptureConfiguration;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import androidx.core.app.NotificationCompat;
import androidx.lifecycle.Lifecycle;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;

// Reconhecer músicas: grava um trecho curto (até 12 s), do som que o celular está tocando (outro app, Android 10+)
// ou do microfone. Espera o som começar (até 25 s), para dar tempo de voltar ao outro app. O trecho fica só na memória
// temporária do app até a página buscar; é a página que identifica a música.
public class RecognizeService extends Service {
    static final String SOURCE = "source", PHONE = "phone", MIC = "mic", CANCEL = "io.github.ghmusic.REC_CANCEL", EXTRA_OPEN = "ghm_rec";
    private static final String PREFS = "ghm_rec", CHANNEL = "ghm_rec";
    private static final int NOTE = 4344, RESULT_NOTE = 4345, RATE = 16000, SECONDS = 12, WAIT = 25;
    static volatile boolean running = false;
    private volatile boolean cancelled = false;
    private MediaProjection projection;

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }
    static File file(Context c) { return new File(c.getCacheDir(), "reconhecer.wav"); }

    @Override public IBinder onBind(Intent i) { return null; }

    private static void channel(Context c) {
        if (Build.VERSION.SDK_INT >= 26) c.getSystemService(NotificationManager.class)
            .createNotificationChannel(new NotificationChannel(CHANNEL, c.getString(R.string.rec_name), NotificationManager.IMPORTANCE_DEFAULT));
    }

    // aviso com o resultado (a página também atualiza este aviso quando descobre a música)
    static void notifyResult(Context c, String title, String text) {
        channel(c);
        Intent open = new Intent(c, MainActivity.class).putExtra(EXTRA_OPEN, true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        Notification n = new NotificationCompat.Builder(c, CHANNEL)
            .setSmallIcon(R.drawable.ic_listen).setContentTitle(title).setContentText(text)
            .setContentIntent(PendingIntent.getActivity(c, 31, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE))
            .setAutoCancel(true).setOnlyAlertOnce(true).build();
        try { c.getSystemService(NotificationManager.class).notify(RESULT_NOTE, n); } catch (SecurityException ignored) {}
    }

    static boolean appOnScreen() {
        MainActivity a = MainActivity.current;
        return a != null && a.getLifecycle().getCurrentState().isAtLeast(Lifecycle.State.RESUMED);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && CANCEL.equals(intent.getAction())) { cancelled = true; if (!running) stopSelf(); return START_NOT_STICKY; }
        if (intent == null || running) return START_NOT_STICKY;
        String source = PHONE.equals(intent.getStringExtra(SOURCE)) ? PHONE : MIC;
        channel(this);
        PendingIntent stop = PendingIntent.getService(this, 32, new Intent(this, RecognizeService.class).setAction(CANCEL), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification n = new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_listen).setContentTitle(getString(R.string.rec_listening))
            .setContentText(getString(PHONE.equals(source) ? R.string.rec_phone : R.string.rec_mic))
            .addAction(0, getString(R.string.rec_cancel), stop).setOngoing(true).setSilent(true).build();
        try {
            if (Build.VERSION.SDK_INT >= 30) startForeground(NOTE, n, PHONE.equals(source) ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION : ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE);
            else if (Build.VERSION.SDK_INT >= 29 && PHONE.equals(source)) startForeground(NOTE, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION);
            else startForeground(NOTE, n);
            getSystemService(NotificationManager.class).cancel(RESULT_NOTE);
            AudioRecord rec = PHONE.equals(source) ? phoneRecorder(intent) : micRecorder();
            if (rec.getState() != AudioRecord.STATE_INITIALIZED) { rec.release(); throw new IllegalStateException("gravador indisponível"); }
            running = true; cancelled = false;
            new Thread(() -> listen(rec, source), "ghm-rec").start();
        } catch (Exception e) {
            GHNativePlugin p = GHNativePlugin.instance;
            if (p != null) p.recError(String.valueOf(e.getMessage()));
            if (!appOnScreen()) notifyResult(this, getString(R.string.rec_failed), getString(R.string.rec_tap));
            stopSelf();
        }
        return START_NOT_STICKY;
    }

    @SuppressWarnings("MissingPermission") // a permissão é pedida antes de iniciar o serviço
    private AudioRecord micRecorder() {
        int min = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
        return new AudioRecord(MediaRecorder.AudioSource.MIC, RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, Math.max(min, RATE));
    }

    @SuppressWarnings("MissingPermission")
    private AudioRecord phoneRecorder(Intent intent) {
        if (Build.VERSION.SDK_INT < 29) throw new IllegalStateException("Android 10+");
        MediaProjectionManager m = getSystemService(MediaProjectionManager.class);
        Intent data = Build.VERSION.SDK_INT >= 33 ? intent.getParcelableExtra("data", Intent.class) : intent.getParcelableExtra("data");
        projection = m.getMediaProjection(intent.getIntExtra("code", 0), data);
        projection.registerCallback(new MediaProjection.Callback() {
            @Override public void onStop() { cancelled = true; }
        }, new Handler(Looper.getMainLooper()));
        AudioPlaybackCaptureConfiguration cfg = new AudioPlaybackCaptureConfiguration.Builder(projection)
            .addMatchingUsage(AudioAttributes.USAGE_MEDIA).addMatchingUsage(AudioAttributes.USAGE_GAME).addMatchingUsage(AudioAttributes.USAGE_UNKNOWN).build();
        AudioFormat fmt = new AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT).setSampleRate(RATE).setChannelMask(AudioFormat.CHANNEL_IN_MONO).build();
        int min = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
        return new AudioRecord.Builder().setAudioFormat(fmt).setBufferSizeInBytes(Math.max(min, RATE)).setAudioPlaybackCaptureConfig(cfg).build();
    }

    private void listen(AudioRecord rec, String source) {
        ByteBuffer out = ByteBuffer.allocate(RATE * SECONDS * 2).order(ByteOrder.LITTLE_ENDIAN);
        boolean heard = false;
        try {
            rec.startRecording();
            short[] buf = new short[RATE / 10];
            long deadline = System.currentTimeMillis() + WAIT * 1000L;
            while (!cancelled && out.hasRemaining()) {
                int n = rec.read(buf, 0, buf.length);
                if (n <= 0) break;
                if (!heard) {
                    int peak = 0;
                    for (int i = 0; i < n; i++) peak = Math.max(peak, Math.abs((int) buf[i]));
                    heard = peak > (PHONE.equals(source) ? 120 : 600); // captura interna: silêncio é zero; microfone tem ruído de fundo
                    if (!heard) { if (System.currentTimeMillis() > deadline) break; continue; }
                }
                for (int i = 0; i < n && out.hasRemaining(); i++) out.putShort(buf[i]);
            }
        } catch (Exception ignored) {
        } finally {
            try { rec.stop(); } catch (Exception ignored) {}
            rec.release();
        }
        finish(out, heard && out.position() >= RATE * 3 * 2, source); // menos de 3 s de som não dá para reconhecer
    }

    private void finish(ByteBuffer pcm, boolean ok, String source) {
        new Handler(Looper.getMainLooper()).post(() -> {
            running = false;
            if (!cancelled) {
                boolean silent = !ok;
                if (!silent) try (FileOutputStream f = new FileOutputStream(file(this))) { wav(f, pcm.array(), pcm.position()); } catch (Exception e) { silent = true; }
                prefs(this).edit().putLong("at", System.currentTimeMillis()).putBoolean("silent", silent).putString("source", source).apply();
                if (!appOnScreen()) notifyResult(this, getString(silent ? R.string.rec_silent : R.string.rec_done), getString(R.string.rec_tap));
                GHNativePlugin p = GHNativePlugin.instance;
                if (p != null) p.recDone();
            }
            stopForeground(true);
            stopSelf();
        });
    }

    private static void wav(FileOutputStream f, byte[] pcm, int len) throws java.io.IOException {
        ByteBuffer h = ByteBuffer.allocate(44).order(ByteOrder.LITTLE_ENDIAN);
        h.put("RIFF".getBytes()).putInt(36 + len).put("WAVEfmt ".getBytes()).putInt(16).putShort((short) 1).putShort((short) 1)
            .putInt(RATE).putInt(RATE * 2).putShort((short) 2).putShort((short) 16).put("data".getBytes()).putInt(len);
        f.write(h.array());
        f.write(pcm, 0, len);
    }

    @Override
    public void onDestroy() {
        cancelled = true;
        try { if (projection != null) projection.stop(); } catch (Exception ignored) {}
        super.onDestroy();
    }
}
