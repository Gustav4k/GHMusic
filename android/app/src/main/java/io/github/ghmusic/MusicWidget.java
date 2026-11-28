package io.github.ghmusic;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Base64;
import android.view.View;
import android.widget.RemoteViews;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

// Widget da tela inicial: capa, música, artista e os botões anterior / tocar / próxima.
// A página manda o estado (GHNative.widget) e o widget devolve os toques nos botões para a página.
// Com o app fechado, qualquer toque abre o app (o Android não deixa um widget tocar música sozinho).
public class MusicWidget extends AppWidgetProvider {
    static final String ACTION = "io.github.ghmusic.WIDGET";
    private static final String PREFS = "ghm_widget";
    private static final int MAX_ART_BYTES = 3 * 1024 * 1024;
    private static final ExecutorService IO = Executors.newSingleThreadExecutor();

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) { render(ctx); }

    @Override
    public void onReceive(Context ctx, Intent intent) {
        super.onReceive(ctx, intent);
        if (!ACTION.equals(intent.getAction())) return;
        String c = intent.getStringExtra("c");
        if (c == null || !(c.equals("play") || c.equals("next") || c.equals("prev"))) return;
        GHNativePlugin p = GHNativePlugin.instance;
        if (p != null) { p.widgetCmd(c); return; }
        render(ctx); // app não está rodando: os botões passam a abrir o app
        try { ctx.startActivity(openApp(ctx)); } catch (Exception ignored) {}
    }

    // Chamado pela página (pelo plugin) sempre que muda a música, o play/pause ou o favorito.
    static void save(Context ctx, String title, String artist, boolean playing, boolean has, String idle, String art) {
        final Context app = ctx.getApplicationContext();
        SharedPreferences sp = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        boolean artChanged = !art.equals(sp.getString("artKey", ""));
        sp.edit().putString("title", title).putString("artist", artist).putBoolean("playing", playing)
            .putBoolean("has", has).putString("idle", idle).apply();
        if (!artChanged) { render(app); return; }
        render(app); // texto já, capa quando terminar de carregar
        IO.execute(() -> {
            Bitmap bm = art.isEmpty() ? null : loadArt(art);
            File f = artFile(app);
            if (bm == null) f.delete();
            else try (FileOutputStream out = new FileOutputStream(f)) { bm.compress(Bitmap.CompressFormat.JPEG, 88, out); } catch (Exception e) { f.delete(); }
            app.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("artKey", art).apply();
            render(app);
        });
    }

    static void render(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, MusicWidget.class));
        if (ids == null || ids.length == 0) return;
        SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        boolean has = sp.getBoolean("has", false), playing = sp.getBoolean("playing", false);
        boolean live = GHNativePlugin.instance != null;
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_music);
        v.setTextViewText(R.id.wg_title, has ? sp.getString("title", "") : "GHMusic");
        String idle = sp.getString("idle", "");
        v.setTextViewText(R.id.wg_artist, has ? sp.getString("artist", "") : (idle.isEmpty() ? ctx.getString(R.string.widget_idle) : idle));
        v.setImageViewResource(R.id.wg_play, has && playing && live ? R.drawable.wg_pause : R.drawable.wg_play);
        File f = artFile(ctx);
        Bitmap bm = has && f.exists() ? BitmapFactory.decodeFile(f.getPath()) : null;
        if (bm != null) { v.setImageViewBitmap(R.id.wg_art, bm); v.setViewVisibility(R.id.wg_logo, View.GONE); }
        else { v.setImageViewResource(R.id.wg_art, android.R.color.transparent); v.setViewVisibility(R.id.wg_logo, View.VISIBLE); }
        PendingIntent open = PendingIntent.getActivity(ctx, 10, openApp(ctx), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        v.setOnClickPendingIntent(R.id.wg_root, open);
        v.setOnClickPendingIntent(R.id.wg_prev, live ? cmd(ctx, "prev", 11) : open);
        v.setOnClickPendingIntent(R.id.wg_play, live ? cmd(ctx, "play", 12) : open);
        v.setOnClickPendingIntent(R.id.wg_next, live ? cmd(ctx, "next", 13) : open);
        mgr.updateAppWidget(ids, v);
    }

    private static PendingIntent cmd(Context ctx, String c, int code) {
        Intent i = new Intent(ctx, MusicWidget.class).setAction(ACTION).putExtra("c", c); // explícito: só este app recebe
        return PendingIntent.getBroadcast(ctx, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static Intent openApp(Context ctx) {
        Intent i = new Intent(ctx, MainActivity.class).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        return i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
    }

    private static File artFile(Context ctx) { return new File(ctx.getFilesDir(), "widget_art.jpg"); }

    // Capa: imagem embutida (data:) ou endereço https. Só https, com limite de tamanho e de tempo; o resultado é
    // decodificado como imagem e reduzido (o widget tem limite de memória), nunca executado.
    private static Bitmap loadArt(String art) {
        try {
            byte[] bytes;
            if (art.startsWith("data:image/")) {
                int comma = art.indexOf(',');
                if (comma < 0 || !art.substring(0, comma).endsWith(";base64") || art.length() > MAX_ART_BYTES) return null;
                bytes = Base64.decode(art.substring(comma + 1), Base64.DEFAULT);
            } else if (art.startsWith("https://")) {
                HttpURLConnection c = (HttpURLConnection) new URL(art).openConnection();
                c.setConnectTimeout(8000); c.setReadTimeout(8000); c.setInstanceFollowRedirects(true);
                try (InputStream in = c.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                    if (!c.getURL().getProtocol().equals("https")) return null;
                    byte[] buf = new byte[16384]; int n, total = 0;
                    while ((n = in.read(buf)) > 0) { total += n; if (total > MAX_ART_BYTES) return null; out.write(buf, 0, n); }
                    bytes = out.toByteArray();
                } finally { c.disconnect(); }
            } else return null;
            BitmapFactory.Options o = new BitmapFactory.Options(); o.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(bytes, 0, bytes.length, o);
            if (o.outWidth <= 0 || o.outHeight <= 0) return null;
            int s = 1; while (Math.max(o.outWidth, o.outHeight) / (s * 2) >= 720) s *= 2;
            BitmapFactory.Options o2 = new BitmapFactory.Options(); o2.inSampleSize = s;
            Bitmap bm = BitmapFactory.decodeByteArray(bytes, 0, bytes.length, o2);
            if (bm == null) return null;
            int max = Math.max(bm.getWidth(), bm.getHeight());
            if (max > 720) { float k = 720f / max; bm = Bitmap.createScaledBitmap(bm, Math.round(bm.getWidth() * k), Math.round(bm.getHeight() * k), true); }
            return bm;
        } catch (Exception | OutOfMemoryError e) { return null; }
    }
}
