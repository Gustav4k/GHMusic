package io.github.ghmusic;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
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

    void installFailed(String msg) {
        JSObject o = new JSObject();
        o.put("message", msg == null ? "" : msg);
        notifyListeners("updFailed", o);
    }
}
