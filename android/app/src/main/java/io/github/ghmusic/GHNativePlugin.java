package io.github.ghmusic;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.media.AudioAttributes;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Locale;

// Instalar a atualização de dentro do app (a página sozinha não consegue).
@CapacitorPlugin(name = "GHNative")
public class GHNativePlugin extends Plugin {
    static GHNativePlugin instance;
    // Só aceita APKs publicados no repositório do GHMusic.
    private static final String UPDATE_PREFIX = "https://github.com/Gustav4k/GHMusic/releases/download/";
    @Override
    public void load() { instance = this; }

    // Baixa o APK novo e instala por cima. No Android 12+ a atualização do próprio app não pede confirmação
    // (só a permissão "instalar apps desconhecidos" na primeira vez).
    @PluginMethod
    public void installApk(PluginCall call) {
        String url = call.getString("url", "");
        if (!url.startsWith(UPDATE_PREFIX) || !url.endsWith(".apk") || url.contains("..")) { call.reject("endereço não permitido"); return; }
        Context ctx = getContext();
        if (Build.VERSION.SDK_INT >= 26 && !ctx.getPackageManager().canRequestPackageInstalls()) {
            Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + ctx.getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(i);
            JSObject o = new JSObject();
            o.put("needPermission", true);
            call.resolve(o);
            return;
        }
        new Thread(() -> {
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                c.setInstanceFollowRedirects(true);
                c.setConnectTimeout(20000);
                c.setReadTimeout(30000);
                if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
                long total = c.getContentLengthLong();
                PackageInstaller pi = ctx.getPackageManager().getPackageInstaller();
                PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                p.setAppPackageName(ctx.getPackageName());
                if (Build.VERSION.SDK_INT >= 31) p.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
                if (total > 0) p.setSize(total);
                int id = pi.createSession(p);
                try (PackageInstaller.Session s = pi.openSession(id)) {
                    long got = 0;
                    try (InputStream in = c.getInputStream(); OutputStream out = s.openWrite("ghmusic.apk", 0, total > 0 ? total : -1)) {
                        byte[] b = new byte[65536];
                        int n, last = -1;
                        while ((n = in.read(b)) > 0) {
                            out.write(b, 0, n);
                            got += n;
                            int pct = total > 0 ? (int) (got * 100 / total) : 0;
                            if (pct != last) { last = pct; JSObject o = new JSObject(); o.put("p", pct); notifyListeners("updProgress", o); }
                        }
                        s.fsync(out);
                    }
                    if (total > 0 && got != total) { s.abandon(); throw new IOException("download incompleto"); }
                    Intent cb = new Intent(ctx, UpdateReceiver.class);
                    int fl = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
                    s.commit(PendingIntent.getBroadcast(ctx, id, cb, fl).getIntentSender());
                }
                call.resolve(new JSObject());
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        }).start();
    }

    // ---------- Voz do DJ ----------
    // Usa a voz de melhor qualidade instalada no aparelho para o idioma (no Google, as vozes neurais).
    private TextToSpeech tts;
    private boolean ttsOk = false;

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "");
        String lang = call.getString("lang", "pt-BR");
        if (text.isEmpty() || text.length() > 1000 || !lang.matches("[A-Za-z]{2,3}(-[A-Za-z]{2})?")) { call.reject("pedido inválido"); return; }
        Runnable go = () -> {
            Locale loc = Locale.forLanguageTag(lang);
            Voice best = bestVoice(loc);
            if (best != null) tts.setVoice(best); else tts.setLanguage(loc);
            int r = tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "dj" + System.nanoTime());
            if (r == TextToSpeech.SUCCESS) call.resolve(); else call.reject("fala falhou");
        };
        if (tts == null) {
            tts = new TextToSpeech(getContext(), status -> {
                ttsOk = status == TextToSpeech.SUCCESS;
                if (!ttsOk) { call.reject("sem voz no aparelho"); return; }
                tts.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String id) {}
                    @Override public void onDone(String id) { notifyListeners("ttsDone", new JSObject()); }
                    @Override public void onError(String id) { notifyListeners("ttsDone", new JSObject()); }
                });
                go.run();
            });
        } else if (ttsOk) go.run();
        else call.reject("sem voz no aparelho");
    }

    private Voice bestVoice(Locale loc) {
        Voice best = null;
        int bestScore = -1;
        try {
            for (Voice v : tts.getVoices()) {
                if (v.getFeatures() != null && v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue;
                Locale l = v.getLocale();
                if (!l.getLanguage().equals(loc.getLanguage())) continue;
                int score = v.getQuality() + (l.getCountry().equals(loc.getCountry()) ? 1000 : 0) + (v.isNetworkConnectionRequired() ? 1 : 0);
                if (score > bestScore) { bestScore = score; best = v; }
            }
        } catch (Exception ignored) {}
        return best;
    }

    @Override
    protected void handleOnDestroy() {
        if (tts != null) tts.shutdown();
        tts = null;
    }

    void installFailed(String msg) {
        JSObject o = new JSObject();
        o.put("message", msg == null ? "" : msg);
        notifyListeners("updFailed", o);
    }
}
