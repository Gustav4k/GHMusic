package io.github.ghmusic;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import java.util.Calendar;

// Despertador com música. Na hora marcada o Android acorda este receptor (mesmo com o app fechado): ele toca o som de
// alarme do aparelho por uma notificação e abre o app, que começa a playlist. O som de alarme só para quando a música
// está tocando de verdade (ou a pessoa para) — sem internet, com o app bloqueado etc. o alarme continua avisando.
public class AlarmReceiver extends BroadcastReceiver {
    static final String FIRE = "io.github.ghmusic.ALARM", STOP = "io.github.ghmusic.ALARM_STOP", EXTRA = "ghm_alarm";
    private static final String PREFS = "ghm_alarm", CHANNEL = "ghm_alarm";
    private static final int NOTE = 4343, REQ = 21;

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    @Override
    public void onReceive(Context ctx, Intent intent) {
        String a = intent.getAction();
        if (FIRE.equals(a)) ring(ctx);
        else if (STOP.equals(a)) stopSound(ctx);
        else if (Intent.ACTION_BOOT_COMPLETED.equals(a) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) restore(ctx);
    }

    // days: dias em que repete, um bit por dia (bit 0 = domingo, como Calendar.DAY_OF_WEEK - 1); 0 = toca uma vez só
    static void set(Context ctx, long at, int days, long next, String title, String text, String stop) {
        prefs(ctx).edit().putLong("next", next).putLong("at", at).putInt("days", days).remove("daily").putString("title", title).putString("text", text).putString("stop", stop).apply();
        schedule(ctx, at);
    }

    static void cancel(Context ctx) {
        prefs(ctx).edit().remove("at").remove("pending").apply();
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        am.cancel(fireIntent(ctx));
        stopSound(ctx);
    }

    static void stopSound(Context ctx) {
        ((NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE)).cancel(NOTE);
    }

    private static PendingIntent fireIntent(Context ctx) {
        return PendingIntent.getBroadcast(ctx, REQ, new Intent(ctx, AlarmReceiver.class).setAction(FIRE), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static PendingIntent openIntent(Context ctx) {
        Intent i = new Intent(ctx, MainActivity.class).putExtra(EXTRA, true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(ctx, REQ + 1, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void schedule(Context ctx, long at) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        try { am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, openIntent(ctx)), fireIntent(ctx)); }
        catch (SecurityException e) { am.set(AlarmManager.RTC_WAKEUP, at, fireIntent(ctx)); } // sem a permissão de alarme exato: pode atrasar
    }

    private static void restore(Context ctx) { // celular reiniciado ou app atualizado: o Android esquece os alarmes
        SharedPreferences sp = prefs(ctx);
        long at = sp.getLong("at", 0);
        if (at == 0) return;
        if (at <= System.currentTimeMillis()) {
            if (days(sp) == 0) { sp.edit().remove("at").apply(); return; }
            at = following(sp, at);
            sp.edit().putLong("at", at).remove("next").apply();
        }
        schedule(ctx, at);
    }

    private static int days(SharedPreferences sp) { return sp.getInt("days", sp.getBoolean("daily", false) ? 127 : 0); } // "daily": marcado na 2.3.0

    private static long following(SharedPreferences sp, long at) { // na soneca, "next" guarda o horário de sempre
        long next = sp.getLong("next", 0);
        return next > System.currentTimeMillis() ? next : nextDay(at, days(sp));
    }

    private static long nextDay(long at, int days) { // mesmo horário no próximo dia marcado que ainda não passou
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(at);
        do c.add(Calendar.DAY_OF_MONTH, 1);
        while (c.getTimeInMillis() <= System.currentTimeMillis() || (days & 1 << (c.get(Calendar.DAY_OF_WEEK) - 1)) == 0);
        return c.getTimeInMillis();
    }

    private void ring(Context ctx) {
        SharedPreferences sp = prefs(ctx);
        long at = sp.getLong("at", 0);
        if (at == 0) return;
        if (days(sp) != 0) {
            long next = following(sp, at);
            sp.edit().putLong("at", next).remove("next").apply(); schedule(ctx, next);
        }
        else sp.edit().remove("at").apply();
        sp.edit().putLong("pending", System.currentTimeMillis()).apply();

        // volume de mídia no zero deixaria a música muda: sobe até pelo menos metade
        AudioManager au = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
        int half = au.getStreamMaxVolume(AudioManager.STREAM_MUSIC) / 2;
        try { if (au.getStreamVolume(AudioManager.STREAM_MUSIC) < half) au.setStreamVolume(AudioManager.STREAM_MUSIC, half, 0); } catch (SecurityException ignored) {}

        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        Uri sound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, sp.getString("title", "GHMusic"), NotificationManager.IMPORTANCE_HIGH);
            ch.setSound(sound, new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
            ch.enableVibration(true);
            nm.createNotificationChannel(ch);
        }
        PendingIntent stop = PendingIntent.getBroadcast(ctx, REQ + 2, new Intent(ctx, AlarmReceiver.class).setAction(STOP), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        PendingIntent open = openIntent(ctx);
        Notification n = new NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(ctx.getApplicationInfo().icon)
            .setContentTitle(sp.getString("title", "GHMusic"))
            .setContentText(sp.getString("text", ""))
            .setPriority(NotificationCompat.PRIORITY_MAX).setCategory(NotificationCompat.CATEGORY_ALARM)
            .setSound(sound, AudioManager.STREAM_ALARM)
            .setContentIntent(open).setFullScreenIntent(open, true)
            .addAction(0, sp.getString("stop", "OK"), stop)
            .setOngoing(true).setTimeoutAfter(10 * 60000)
            .build();
        n.flags |= Notification.FLAG_INSISTENT; // repete até alguém mexer
        try { nm.notify(NOTE, n); } catch (SecurityException ignored) {}
        GHNativePlugin p = GHNativePlugin.instance;
        if (p != null) p.alarmFired();
    }
}
