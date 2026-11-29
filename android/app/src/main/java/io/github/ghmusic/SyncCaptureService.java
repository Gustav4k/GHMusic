package io.github.ghmusic;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioPlaybackCaptureConfiguration;
import android.media.AudioRecord;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import androidx.core.app.NotificationCompat;

// Sincronia automática da letra no celular: ouve só o áudio do próprio GHMusic (inclusive o player do YouTube dentro dele)
// e calcula, a cada 50 ms, a energia na faixa da voz. Só esses números vão para a página; o som não é gravado nem enviado.
public class SyncCaptureService extends Service {
    static volatile boolean running = false;
    private static final int RATE = 22050, FRAME = RATE / 20; // 50 ms
    private MediaProjection projection;
    private AudioRecord rec;
    private volatile boolean on = false;

    @Override public IBinder onBind(Intent i) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || running) return START_NOT_STICKY;
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 26 && nm != null) nm.createNotificationChannel(new NotificationChannel("ghm_sync", "Sincronia da letra", NotificationManager.IMPORTANCE_LOW));
        Notification n = new NotificationCompat.Builder(this, "ghm_sync")
            .setSmallIcon(getApplicationInfo().icon)
            .setContentTitle("GHMusic")
            .setContentText("Acertando o tempo das letras (nada é gravado)")
            .setOngoing(true).setSilent(true).build();
        if (Build.VERSION.SDK_INT >= 29) startForeground(4242, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION);
        else startForeground(4242, n);
        try {
            if (Build.VERSION.SDK_INT < 29) throw new IllegalStateException("Android 10+");
            MediaProjectionManager m = getSystemService(MediaProjectionManager.class);
            Intent data = Build.VERSION.SDK_INT >= 33 ? intent.getParcelableExtra("data", Intent.class) : intent.getParcelableExtra("data");
            projection = m.getMediaProjection(intent.getIntExtra("code", 0), data);
            projection.registerCallback(new MediaProjection.Callback() {
                @Override public void onStop() { stopSelf(); } // tela bloqueada ou o usuário parou pelo sistema
            }, new Handler(Looper.getMainLooper()));
            AudioPlaybackCaptureConfiguration cfg = new AudioPlaybackCaptureConfiguration.Builder(projection)
                .addMatchingUid(getApplicationInfo().uid) // só o som do próprio app
                .build();
            AudioFormat fmt = new AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT).setSampleRate(RATE).setChannelMask(AudioFormat.CHANNEL_IN_MONO).build();
            int min = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
            rec = new AudioRecord.Builder().setAudioFormat(fmt).setBufferSizeInBytes(Math.max(min, FRAME * 8)).setAudioPlaybackCaptureConfig(cfg).build();
            rec.startRecording();
            running = true; on = true;
            new Thread(this::loop, "ghm-sync").start();
            GHNativePlugin p = GHNativePlugin.instance; if (p != null) p.syncState(true, "");
        } catch (Exception e) {
            GHNativePlugin p = GHNativePlugin.instance; if (p != null) p.syncState(false, String.valueOf(e.getMessage()));
            stopSelf();
        }
        return START_NOT_STICKY;
    }

    // filtro passa-faixa 250–3500 Hz (dois biquads, receita RBJ)
    private static double[] biquad(boolean high, double f, double q) {
        double w = 2 * Math.PI * f / RATE, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
        double b0 = high ? (1 + c) / 2 : (1 - c) / 2, b1 = high ? -(1 + c) : 1 - c;
        return new double[] { b0 / a0, b1 / a0, b0 / a0, -2 * c / a0, (1 - al) / a0 };
    }

    private void loop() {
        short[] buf = new short[FRAME];
        double[] hp = biquad(true, 250, .707), lp = biquad(false, 3500, .707);
        double h1 = 0, h2 = 0, hy1 = 0, hy2 = 0, l1 = 0, l2 = 0, ly1 = 0, ly2 = 0;
        float[] batch = new float[10]; int k = 0;
        while (on) {
            int n = rec.read(buf, 0, FRAME);
            if (n <= 0) continue;
            if (GHNativePlugin.pcmOn) GHNativePlugin.pcmAdd(buf, n); // letra por IA: guarda o trecho até a página buscar
            double band = 0, all = 0;
            for (int i = 0; i < n; i++) {
                double x = buf[i] / 32768.0;
                all += x * x;
                double y = hp[0] * x + hp[1] * h1 + hp[2] * h2 - hp[3] * hy1 - hp[4] * hy2; h2 = h1; h1 = x; hy2 = hy1; hy1 = y;
                double z = lp[0] * y + lp[1] * l1 + lp[2] * l2 - lp[3] * ly1 - lp[4] * ly2; l2 = l1; l1 = y; ly2 = ly1; ly1 = z;
                band += z * z;
            }
            batch[k++] = (float) (band / n); batch[k++] = (float) (all / n);
            if (k == batch.length) { GHNativePlugin p = GHNativePlugin.instance; if (p != null) p.syncFrames(batch.clone()); k = 0; }
        }
    }

    @Override
    public void onDestroy() {
        on = false; running = false;
        try { if (rec != null) { rec.stop(); rec.release(); } } catch (Exception ignored) {}
        try { if (projection != null) projection.stop(); } catch (Exception ignored) {}
        GHNativePlugin p = GHNativePlugin.instance; if (p != null) p.syncState(false, "parou");
        super.onDestroy();
    }
}
