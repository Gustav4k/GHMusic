package io.github.ghmusic;

import android.Manifest;
import android.app.Activity;
import android.app.PendingIntent;
import android.media.projection.MediaProjectionConfig;
import android.media.projection.MediaProjectionManager;
import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.PermissionState;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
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
@CapacitorPlugin(name = "GHNative", permissions = { @Permission(alias = "notif", strings = { "android.permission.POST_NOTIFICATIONS" }), @Permission(alias = "mic", strings = { Manifest.permission.RECORD_AUDIO }), @Permission(alias = "bt", strings = { "android.permission.BLUETOOTH_CONNECT" }) })
public class GHNativePlugin extends Plugin {
    static GHNativePlugin instance;
    static volatile boolean playing = false; // a página quer tocar (MainActivity mantém a página "visível" em segundo plano)
    // Só aceita APKs publicados no repositório do GHMusic.
    private static final String UPDATE_PREFIX = "https://github.com/Gustav4k/GHMusic/releases/download/";
    @Override
    public void load() { instance = this; MusicWidget.render(getContext()); } // app aberto: botões do widget controlam a música


    // Widget da tela inicial: a página manda o que está tocando (só texto e a capa; nada é executado).
    @PluginMethod
    public void widget(PluginCall call) {
        String art = call.getString("art", "");
        if (art == null || !(art.startsWith("https://") || art.startsWith("data:image/"))) art = "";
        boolean want = Boolean.TRUE.equals(call.getBoolean("want", false));
        sounding = Boolean.TRUE.equals(call.getBoolean("playing", false));
        if (want != playing) { playing = want; MainActivity a = MainActivity.current; if (a != null) a.runOnUiThread(a::keepAlive); }
        MusicWidget.save(getContext(), clip(call.getString("title", ""), 300), clip(call.getString("artist", ""), 300),
            Boolean.TRUE.equals(call.getBoolean("playing", false)), Boolean.TRUE.equals(call.getBoolean("has", false)),
            clip(call.getString("idle", ""), 80), art);
        call.resolve();
    }
    static String clip(String s, int n) { return s == null ? "" : s.length() > n ? s.substring(0, n) : s; }
    // Pede ao launcher para colocar o widget na tela inicial (o Android mostra a confirmação).
    @PluginMethod
    public void widgetPin(PluginCall call) {
        boolean ok = false;
        if (Build.VERSION.SDK_INT >= 26) {
            android.appwidget.AppWidgetManager m = android.appwidget.AppWidgetManager.getInstance(getContext());
            if (m.isRequestPinAppWidgetSupported())
                ok = m.requestPinAppWidget(new android.content.ComponentName(getContext(), MusicWidget.class), null, null);
        }
        JSObject o = new JSObject(); o.put("ok", ok); call.resolve(o);
    }
    // Dispositivos: nome do celular e áudio Bluetooth conectado. A lista de saídas não pede permissão; saber o tipo
    // (carro, caixa, fone) pede "Dispositivos por perto" no Android 12+, só quando há algo conectado e a pessoa abre a lista.
    private boolean btAsked = false;
    @PluginMethod
    public void devices(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 31 && Boolean.TRUE.equals(call.getBoolean("ask", false)) && !btAsked
                && getPermissionState("bt") != PermissionState.GRANTED && !btOutputs().isEmpty()) {
            btAsked = true; requestPermissionForAlias("bt", call, "btResult"); return;
        }
        listDevices(call);
    }
    @PermissionCallback
    private void btResult(PluginCall call) { listDevices(call); }
    private java.util.List<android.media.AudioDeviceInfo> btOutputs() {
        java.util.List<android.media.AudioDeviceInfo> out = new java.util.ArrayList<>();
        if (Build.VERSION.SDK_INT < 23) return out;
        android.media.AudioManager am = (android.media.AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        for (android.media.AudioDeviceInfo d : am.getDevices(android.media.AudioManager.GET_DEVICES_OUTPUTS)) {
            int t = d.getType(); // 7 SCO, 8 A2DP, 23 aparelho auditivo, 26 fone BLE, 27 caixa BLE
            if (t == 7 || t == 8 || t == 23 || t == 26 || t == 27) out.add(d);
        }
        return out;
    }
    private void listDevices(PluginCall call) {
        Context ctx = getContext();
        String name = Settings.Global.getString(ctx.getContentResolver(), "device_name");
        if (name == null || name.trim().isEmpty()) name = Build.MODEL;
        String routed = null; // para onde a música está indo agora (Android 13+ conta; antes disso, o primeiro estéreo)
        if (Build.VERSION.SDK_INT >= 33) {
            android.media.AudioManager am = (android.media.AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
            routed = "";
            for (android.media.AudioDeviceInfo d : am.getAudioDevicesForAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).build()))
                routed += "|" + d.getProductName() + "#" + d.getType() + "|";
        }
        boolean mayClass = Build.VERSION.SDK_INT >= 28 && (Build.VERSION.SDK_INT < 31 || getPermissionState("bt") == PermissionState.GRANTED);
        java.util.LinkedHashMap<String, JSObject> found = new java.util.LinkedHashMap<>();
        for (android.media.AudioDeviceInfo d : btOutputs()) {
            String n = String.valueOf(d.getProductName());
            boolean out = routed != null ? routed.contains("|" + n + "#" + d.getType() + "|") : found.isEmpty() && d.getType() != 7;
            JSObject o = found.get(n);
            if (o != null) { if (out) o.put("out", true); continue; } // o mesmo aparelho aparece como chamada e como música
            int cod = 0;
            if (mayClass) try {
                android.bluetooth.BluetoothManager bm = (android.bluetooth.BluetoothManager) ctx.getSystemService(Context.BLUETOOTH_SERVICE);
                android.bluetooth.BluetoothClass c = bm.getAdapter().getRemoteDevice(d.getAddress()).getBluetoothClass();
                if (c != null) cod = c.getDeviceClass();
            } catch (Exception ignored) {}
            o = new JSObject(); o.put("name", n); o.put("cod", cod); o.put("out", out); found.put(n, o);
        }
        JSArray bt = new JSArray();
        for (JSObject o : found.values()) bt.put(o);
        JSObject r = new JSObject(); r.put("name", name); r.put("bt", bt); call.resolve(r);
    }
    // Janela do próprio Android para escolher por onde sai o som (Android 14+); antes disso, as configurações de Bluetooth.
    @PluginMethod
    public void outputSwitcher(PluginCall call) {
        boolean ok = false;
        if (Build.VERSION.SDK_INT >= 34) try { ok = android.media.MediaRouter2.getInstance(getContext()).showSystemOutputSwitcher(); } catch (Exception ignored) {}
        if (!ok) try { getActivity().startActivity(new Intent(Settings.ACTION_BLUETOOTH_SETTINGS)); } catch (Exception ignored) {}
        call.resolve();
    }
    // Outro app tocando: o Android não avisa quando o outro app só "abaixa o volume" dos demais (ou pede o foco por instantes).
    // Este vigia conta os players de mídia tocando agora no aparelho (de todos os apps, sem saber quais) e avisa a página.
    private android.media.AudioManager.AudioPlaybackCallback audioWatch;
    @PluginMethod
    public void watchAudio(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 26) {
            android.media.AudioManager am = (android.media.AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            if (audioWatch == null) {
                audioWatch = new android.media.AudioManager.AudioPlaybackCallback() {
                    @Override public void onPlaybackConfigChanged(java.util.List<android.media.AudioPlaybackConfiguration> cs) { audioPlayers(cs); learnOwn(cs); }
                };
                am.registerAudioPlaybackCallback(audioWatch, new android.os.Handler(android.os.Looper.getMainLooper()));
            }
            audioPlayers(am.getActivePlaybackConfigurations());
        }
        call.resolve();
    }
    // Qual player é o do próprio app (o Android esconde o dono, mas não o número "piid"): o que fica 1,5 s tocando sozinho
    // enquanto a página toca. Assim o som do app, que demora uns 10 s para desligar, não conta como "outro app".
    private int ownPlayer = -1;
    private boolean sounding; // a música do app está saindo agora (não só querendo tocar)
    private Runnable learn;
    private void learnOwn(java.util.List<android.media.AudioPlaybackConfiguration> cs) {
        if (learn != null) holdH.removeCallbacks(learn);
        learn = null;
        final java.util.List<Integer> solo = mediaIds(cs);
        if (holdTick != null || solo.size() != 1) return;
        learn = () -> {
            android.media.AudioManager am = (android.media.AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            if (sounding && holdTick == null && solo.equals(mediaIds(am.getActivePlaybackConfigurations()))) ownPlayer = solo.get(0);
        };
        holdH.postDelayed(learn, 1500);
    }
    // Pausada porque outro app começou a tocar: assim que os outros calam (e não há ligação), avisa a página.
    private final android.os.Handler holdH = new android.os.Handler(android.os.Looper.getMainLooper());
    private Runnable holdTick;
    // fone tirado ou Bluetooth desligado enquanto espera: não volta sozinha (sairia pelo alto-falante)
    private android.content.BroadcastReceiver noisy;
    private void holdStop() {
        if (holdTick != null) holdH.removeCallbacks(holdTick);
        holdTick = null;
        if (noisy != null) { getContext().unregisterReceiver(noisy); noisy = null; }
    }
    private void holdDone(boolean go) { holdStop(); JSObject o = new JSObject(); o.put("go", go); notifyListeners("holdEnd", o); }
    @PluginMethod
    public void holdResume(PluginCall call) {
        final boolean on = Boolean.TRUE.equals(call.getBoolean("on", false)), known = Boolean.TRUE.equals(call.getBoolean("known", false));
        holdH.post(() -> {
            holdStop();
            if (!on || Build.VERSION.SDK_INT < 26) return;
            noisy = new android.content.BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) { holdDone(false); } };
            androidx.core.content.ContextCompat.registerReceiver(getContext(), noisy, new android.content.IntentFilter(android.media.AudioManager.ACTION_AUDIO_BECOMING_NOISY), androidx.core.content.ContextCompat.RECEIVER_NOT_EXPORTED);
            final android.media.AudioManager am = (android.media.AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            final long start = android.os.SystemClock.elapsedRealtime();
            holdTick = new Runnable() {
                boolean seen = known; long quiet = 0;
                final int own = mediaIds(am.getActivePlaybackConfigurations()).contains(ownPlayer) ? ownPlayer : -1;
                @Override public void run() {
                    long now = android.os.SystemClock.elapsedRealtime(), age = now - start;
                    java.util.List<Integer> ids = mediaIds(am.getActivePlaybackConfigurations());
                    ids.remove(Integer.valueOf(own));
                    int n = ids.size();
                    boolean call = am.getMode() != android.media.AudioManager.MODE_NORMAL, busy = call || n > 0;
                    // sem saber qual é o player do app: ele ainda conta por uns 10 s depois da pausa e sozinho não prova que há outro
                    if (call || (own >= 0 ? n >= 1 : n >= 2 || (age > 14000 && n >= 1))) seen = true;
                    if (busy) quiet = 0; else if (quiet == 0) quiet = now;
                    // pausa que não foi por outro app, ou espera de mais de 3 h: não volta sozinha
                    if ((!seen && age > 20000) || age > 3 * 3600_000L) { holdDone(false); return; }
                    // 0,5 s de silêncio: menos que isso, a troca de vídeo do outro app já traria a música de volta
                    if (seen && quiet > 0 && now - quiet >= 500) { holdDone(true); return; }
                    holdH.postDelayed(this, 100);
                }
            };
            holdH.post(holdTick);
        });
        call.resolve();
    }
    private java.util.List<Integer> mediaIds(java.util.List<android.media.AudioPlaybackConfiguration> cs) {
        java.util.List<Integer> ids = new java.util.ArrayList<>();
        for (android.media.AudioPlaybackConfiguration c : cs) {
            int u = c.getAudioAttributes().getUsage();
            // shortcut: o estado do player só aparece no texto (getPlayerState é API interna); se o Android mudar o texto, o vigia para de contar (nada quebra)
            String s = String.valueOf(c);
            if (!s.contains("state:started") || (u != AudioAttributes.USAGE_MEDIA && u != AudioAttributes.USAGE_GAME && u != AudioAttributes.USAGE_UNKNOWN)) continue;
            java.util.regex.Matcher m = java.util.regex.Pattern.compile("piid:(\\d+)").matcher(s);
            ids.add(m.find() ? Integer.parseInt(m.group(1)) : -2);
        }
        return ids;
    }
    private void audioPlayers(java.util.List<android.media.AudioPlaybackConfiguration> cs) {
        JSArray ids = new JSArray();
        for (int id : mediaIds(cs)) ids.put(id);
        JSObject o = new JSObject(); o.put("ids", ids);
        o.put("fg", getActivity().getLifecycle().getCurrentState().isAtLeast(androidx.lifecycle.Lifecycle.State.RESUMED)); // GHMusic na tela
        notifyListeners("audioPlayers", o);
    }
    // ---------- Chaves dos usuários (YouTube, Claude): criptografadas com uma chave do Android Keystore (AES-GCM) ----------
    // A chave de criptografia nunca sai do chip de segurança do aparelho; no armazenamento do app fica só o texto cifrado.
    private static final java.util.Set<String> SECRETS = new java.util.HashSet<>(java.util.Arrays.asList("ytkey", "djkey", "synckey", "auddkey"));
    private static javax.crypto.SecretKey secretKey() throws Exception {
        java.security.KeyStore ks = java.security.KeyStore.getInstance("AndroidKeyStore"); ks.load(null);
        if (!ks.containsAlias("ghm_secrets")) {
            javax.crypto.KeyGenerator kg = javax.crypto.KeyGenerator.getInstance(android.security.keystore.KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
            kg.init(new android.security.keystore.KeyGenParameterSpec.Builder("ghm_secrets", android.security.keystore.KeyProperties.PURPOSE_ENCRYPT | android.security.keystore.KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(android.security.keystore.KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(android.security.keystore.KeyProperties.ENCRYPTION_PADDING_NONE).build());
            kg.generateKey();
        }
        return (javax.crypto.SecretKey) ks.getKey("ghm_secrets", null);
    }
    @PluginMethod
    public void secretGet(PluginCall call) {
        String name = call.getString("name", "");
        if (!SECRETS.contains(name)) { call.reject("não permitido"); return; }
        JSObject o = new JSObject();
        o.put("value", secret(getContext(), name));
        call.resolve(o);
    }
    static String secret(Context ctx, String name) { // "" se não há (ou não deu para abrir)
        try {
            String v = ctx.getSharedPreferences("ghm_secrets", Context.MODE_PRIVATE).getString(name, "");
            if (v.isEmpty()) return "";
            byte[] all = android.util.Base64.decode(v, android.util.Base64.NO_WRAP);
            javax.crypto.Cipher c = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding");
            c.init(javax.crypto.Cipher.DECRYPT_MODE, secretKey(), new javax.crypto.spec.GCMParameterSpec(128, all, 0, 12));
            return new String(c.doFinal(all, 12, all.length - 12), java.nio.charset.StandardCharsets.UTF_8);
        } catch (Exception e) { return ""; }
    }
    @PluginMethod
    public void secretSet(PluginCall call) {
        String name = call.getString("name", ""), value = call.getString("value", "");
        if (!SECRETS.contains(name) || value == null || value.length() > 300 || !value.matches("[A-Za-z0-9_-]*")) { call.reject("não permitido"); return; }
        try {
            android.content.SharedPreferences.Editor ed = getContext().getSharedPreferences("ghm_secrets", Context.MODE_PRIVATE).edit();
            if (value.isEmpty()) ed.remove(name);
            else {
                javax.crypto.Cipher c = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding");
                c.init(javax.crypto.Cipher.ENCRYPT_MODE, secretKey());
                byte[] iv = c.getIV(), ct = c.doFinal(value.getBytes(java.nio.charset.StandardCharsets.UTF_8)), all = new byte[iv.length + ct.length];
                System.arraycopy(iv, 0, all, 0, iv.length); System.arraycopy(ct, 0, all, iv.length, ct.length);
                ed.putString(name, android.util.Base64.encodeToString(all, android.util.Base64.NO_WRAP));
            }
            ed.apply(); call.resolve();
        } catch (Exception e) { call.reject("erro ao guardar"); }
    }

    // ---------- Criar a chave do YouTube: páginas do Google numa aba do Chrome dentro do app ----------
    // O Google não deixa entrar na conta por WebView; a aba do Chrome (Custom Tab) é o navegador de verdade, sem sair do app.
    @PluginMethod
    public void openGoogle(PluginCall call) {
        String which = call.getString("which", "");
        String url = "enable".equals(which) ? "https://console.cloud.google.com/flows/enableapi?apiid=youtube.googleapis.com"
            : "key".equals(which) ? "https://console.cloud.google.com/apis/credentials" : null;
        if (url == null) { call.reject("não permitido"); return; }
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
        android.os.Bundle ex = new android.os.Bundle(); ex.putBinder("android.support.customtabs.extra.SESSION", null); i.putExtras(ex); // pede a aba do Chrome
        i.putExtra("android.support.customtabs.extra.TOOLBAR_COLOR", 0xff0b0b0b);
        try { getActivity().startActivity(i); call.resolve(); } catch (Exception e) { call.reject("sem navegador"); }
    }
    // Área de transferência: só devolve o texto se ele for uma chave de API do Google (o resto nunca chega à página)
    private static final java.util.regex.Pattern GKEY = java.util.regex.Pattern.compile("^AIza[0-9A-Za-z_-]{35}$");
    @PluginMethod
    public void clipKey(PluginCall call) {
        JSObject o = new JSObject(); o.put("key", "");
        try {
            android.content.ClipboardManager cm = (android.content.ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
            if (cm != null && cm.hasPrimaryClip() && cm.getPrimaryClip().getItemCount() > 0) {
                CharSequence t = cm.getPrimaryClip().getItemAt(0).coerceToText(getContext());
                String v = t == null ? "" : t.toString().trim();
                if (GKEY.matcher(v).matches()) o.put("key", v);
            }
        } catch (Exception ignored) {}
        call.resolve(o);
    }
    @PluginMethod
    public void clipClear(PluginCall call) {
        String v = call.getString("value", "");
        try {
            android.content.ClipboardManager cm = (android.content.ClipboardManager) getContext().getSystemService(Context.CLIPBOARD_SERVICE);
            if (cm != null && cm.hasPrimaryClip() && v != null && !v.isEmpty()) {
                CharSequence t = cm.getPrimaryClip().getItemAt(0).coerceToText(getContext());
                if (t != null && v.equals(t.toString().trim())) {
                    if (Build.VERSION.SDK_INT >= 28) cm.clearPrimaryClip(); else cm.setPrimaryClip(android.content.ClipData.newPlainText("", ""));
                }
            }
        } catch (Exception ignored) {}
        call.resolve();
    }

    // Xiaomi e outros: a economia de bateria congela o app em segundo plano (música para, app demora a abrir).
    // Mostra o pedido do próprio Android para o GHMusic não ser restringido (a pessoa confirma ou não).
    @PluginMethod
    public void batteryOk(PluginCall call) {
        JSObject o = new JSObject();
        android.os.PowerManager pm = (android.os.PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
        o.put("ok", Build.VERSION.SDK_INT < 23 || (pm != null && pm.isIgnoringBatteryOptimizations(getContext().getPackageName())));
        call.resolve(o);
    }
    @PluginMethod
    public void batteryAsk(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getContext().getPackageName()));
            getActivity().startActivity(i);
        } catch (Exception e) {
            try { getActivity().startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getContext().getPackageName()))); } catch (Exception ignored) {}
        }
        call.resolve();
    }

    // ---------- Links do GHMusic e compartilhar ----------
    // Só links ghmusic://open?d=… chegam à página; o conteúdo é conferido lá antes de usar.
    private static final java.util.regex.Pattern LINK = java.util.regex.Pattern.compile("^ghmusic://open/?\\?d=(z\\.)?[A-Za-z0-9_-]{4,20000}$");
    private String pendingLink = null;
    private String linkOf(Intent i) {
        if (i == null || !Intent.ACTION_VIEW.equals(i.getAction()) || i.getData() == null) return null;
        String u = i.getData().toString();
        return LINK.matcher(u).matches() ? u : null;
    }
    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        String u = linkOf(intent);
        if (u != null) { JSObject o = new JSObject(); o.put("url", u); notifyListeners("link", o); }
    }
    @PluginMethod
    public void takeLink(PluginCall call) { // link que abriu o app do zero (o app ainda não estava aberto)
        JSObject o = new JSObject();
        String u = pendingLink != null ? pendingLink : linkOf(getActivity() != null ? getActivity().getIntent() : null);
        pendingLink = null;
        if (getActivity() != null) getActivity().setIntent(new Intent(getActivity(), MainActivity.class)); // não abre de novo
        o.put("url", u == null ? "" : u); call.resolve(o);
    }
    // Idioma escolhido no app para os textos do sistema (avisos, widget, atalho). Vazio = o do celular.
    @PluginMethod
    public void setLang(PluginCall call) {
        String lang = call.getString("lang", "");
        if (!lang.matches("([A-Za-z]{2,3}(-[A-Za-z]{2,4})?)?")) { call.reject("pedido inválido"); return; }
        if (Build.VERSION.SDK_INT >= 33) {
            android.app.LocaleManager lm = getContext().getSystemService(android.app.LocaleManager.class);
            android.os.LocaleList l = lang.isEmpty() ? android.os.LocaleList.getEmptyLocaleList() : android.os.LocaleList.forLanguageTags(lang);
            if (!lm.getApplicationLocales().equals(l)) lm.setApplicationLocales(l);
        }
        call.resolve();
    }
    @PluginMethod
    public void share(PluginCall call) { // menu de compartilhar do Android (WhatsApp, copiar link…)
        String text = clip(call.getString("text", ""), 30000), title = clip(call.getString("title", "GHMusic"), 200);
        Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text).putExtra(Intent.EXTRA_SUBJECT, title);
        try { getActivity().startActivity(Intent.createChooser(i, title)); call.resolve(); } catch (Exception e) { call.reject("sem app para compartilhar"); }
    }

    void widgetCmd(String c) { JSObject o = new JSObject(); o.put("action", c); notifyListeners("widget", o); }

    // Baixa o APK novo e instala por cima. No Android 12+ a atualização do próprio app não pede confirmação
    // (só a permissão "instalar apps desconhecidos" na primeira vez).
    private final java.util.concurrent.atomic.AtomicInteger updRun = new java.util.concurrent.atomic.AtomicInteger(); // muda = o download anterior para

    @PluginMethod
    public void installCancel(PluginCall call) { updRun.incrementAndGet(); call.resolve(); }

    @PluginMethod
    public void installApk(PluginCall call) {
        String url = call.getString("url", ""), digest = call.getString("digest", "");
        if (!url.matches(java.util.regex.Pattern.quote(UPDATE_PREFIX) + "[\\w.-]+/[\\w.-]+\\.apk") || url.contains("..")) { call.reject("endereço não permitido"); return; }
        // impressão digital publicada pelo GitHub: o APK baixado só é instalado se o SHA-256 bater
        if (digest == null || !digest.matches("sha256:[0-9a-f]{64}")) { call.reject("sem impressão digital"); return; }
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
        final int run = updRun.incrementAndGet();
        new Thread(() -> {
            try {
                java.io.File f = fetchApk(url, digest, run);
                updFile = f; updAsked = false;
                commitApk(f, true);
                call.resolve(new JSObject());
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        }).start();
    }
    private volatile java.io.File updFile;
    private volatile boolean updAsked; // já pediu a confirmação normal do Android

    // Baixa para o cache, com novas tentativas que continuam de onde parou. O arquivo já conferido não é baixado outra vez.
    private java.io.File fetchApk(String url, String digest, int run) throws Exception {
        java.io.File dir = new java.io.File(getContext().getCacheDir(), "update"), f = new java.io.File(dir, digest.substring(7, 23) + ".apk");
        dir.mkdirs();
        java.io.File[] old = dir.listFiles();
        if (old != null) for (java.io.File o : old) if (!o.equals(f)) o.delete();
        IOException last = new IOException("sem resposta");
        for (int tries = 0; tries < 6; tries++) {
            if (updRun.get() != run) throw new IOException("cancelado");
            if (f.length() > 0 && digest.equals(sha(f))) { progress(100); return f; }
            if (tries > 0) Thread.sleep(Math.min(8000, 1000L << (tries - 1)));
            HttpURLConnection c = null;
            try {
                long have = f.length();
                c = (HttpURLConnection) new URL(url).openConnection();
                c.setInstanceFollowRedirects(true);
                c.setConnectTimeout(15000);
                c.setReadTimeout(20000);
                c.setRequestProperty("Accept-Encoding", "identity");
                if (have > 0) c.setRequestProperty("Range", "bytes=" + have + "-");
                int code = c.getResponseCode();
                if (code == 416) { f.delete(); throw new IOException("HTTP 416"); } // pedaço guardado não serve: recomeça
                if (code != 200 && code != 206) throw new IOException("HTTP " + code);
                if (code == 200) have = 0;
                long len = c.getContentLengthLong(), total = len > 0 ? have + len : 0;
                try (InputStream in = c.getInputStream(); OutputStream out = new java.io.FileOutputStream(f, have > 0)) {
                    byte[] b = new byte[65536];
                    int n, shown = -1;
                    while ((n = in.read(b)) > 0) {
                        if (updRun.get() != run) throw new IOException("cancelado");
                        out.write(b, 0, n);
                        have += n;
                        int pct = total > 0 ? (int) Math.min(99, have * 100 / total) : 0;
                        if (pct != shown) { shown = pct; progress(pct); }
                    }
                }
                if (total > 0 && have >= total && !digest.equals(sha(f))) { f.delete(); throw new IOException("arquivo não confere com o publicado"); }
            } catch (IOException e) {
                last = e;
            } finally {
                if (c != null) c.disconnect();
            }
        }
        if (f.length() > 0 && digest.equals(sha(f))) { progress(100); return f; }
        throw last;
    }
    private void progress(int pct) { JSObject o = new JSObject(); o.put("p", pct); notifyListeners("updProgress", o); }
    private static String sha(java.io.File f) throws Exception {
        java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
        try (InputStream in = new java.io.FileInputStream(f)) { byte[] b = new byte[65536]; int n; while ((n = in.read(b)) > 0) md.update(b, 0, n); }
        StringBuilder hex = new StringBuilder("sha256:"); for (byte x : md.digest()) hex.append(String.format("%02x", x));
        return hex.toString();
    }
    private void commitApk(java.io.File f, boolean silent) throws Exception {
        Context ctx = getContext();
        PackageInstaller pi = ctx.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        p.setAppPackageName(ctx.getPackageName());
        p.setSize(f.length());
        if (Build.VERSION.SDK_INT >= 31) p.setRequireUserAction(silent ? PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED : PackageInstaller.SessionParams.USER_ACTION_REQUIRED);
        int id = pi.createSession(p);
        try (PackageInstaller.Session s = pi.openSession(id)) {
            try (InputStream in = new java.io.FileInputStream(f); OutputStream out = s.openWrite("ghmusic.apk", 0, f.length())) {
                byte[] b = new byte[65536]; int n;
                while ((n = in.read(b)) > 0) out.write(b, 0, n);
                s.fsync(out);
            }
            int fl = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            s.commit(PendingIntent.getBroadcast(ctx, id, new Intent(ctx, UpdateReceiver.class), fl).getIntentSender());
        } catch (Exception e) {
            try { pi.abandonSession(id); } catch (Exception ignored) {}
            throw e;
        }
    }
    void installAsked() { updAsked = true; }
    // O Android recusou. Sem ter mostrado a confirmação (alguns aparelhos barram a instalação silenciosa), tenta de novo do jeito normal.
    void installFailed(String msg) {
        java.io.File f = updFile;
        if (!updAsked && f != null && f.exists()) {
            updAsked = true;
            new Thread(() -> { try { commitApk(f, false); } catch (Exception e) { failed(e.getMessage()); } }).start();
            return;
        }
        failed(msg);
    }
    private void failed(String msg) { JSObject o = new JSObject(); o.put("message", msg == null ? "" : msg); notifyListeners("updFailed", o); }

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
        holdStop();
        if (tts != null) tts.shutdown();
        tts = null;
        getContext().stopService(new Intent(getContext(), SyncCaptureService.class));
        if (audioWatch != null && Build.VERSION.SDK_INT >= 26) { ((android.media.AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE)).unregisterAudioPlaybackCallback(audioWatch); audioWatch = null; }
        if (instance == this) instance = null;
        MusicWidget.render(getContext()); // app fechado: os botões do widget passam a abrir o app
    }

    // ---------- Despertador com música ----------
    @PluginMethod
    public void alarmSet(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notif") != PermissionState.GRANTED) { requestPermissionForAlias("notif", call, "alarmPerm"); return; }
        armAlarm(call);
    }

    @PermissionCallback
    private void alarmPerm(PluginCall call) { armAlarm(call); }

    private void armAlarm(PluginCall call) {
        boolean allowed = androidx.core.app.NotificationManagerCompat.from(getContext()).areNotificationsEnabled();
        Long at = call.getData().has("at") ? call.getData().optLong("at") : null;
        if (allowed && at != null && at > System.currentTimeMillis())
            AlarmReceiver.set(getContext(), at, call.getData().optInt("days") & 127, call.getData().optLong("next"), clip(call.getString("title", ""), 80), clip(call.getString("text", ""), 120), clip(call.getString("stop", ""), 40));
        JSObject o = new JSObject(); o.put("ok", allowed); call.resolve(o);
    }

    @PluginMethod
    public void alarmCancel(PluginCall call) { AlarmReceiver.cancel(getContext()); call.resolve(); }

    @PluginMethod
    public void alarmTake(PluginCall call) { // tocou há pouco e a página ainda não atendeu?
        android.content.SharedPreferences sp = AlarmReceiver.prefs(getContext());
        long p = sp.getLong("pending", 0);
        if (p > 0) sp.edit().remove("pending").apply();
        JSObject o = new JSObject(); o.put("pending", p > 0 && System.currentTimeMillis() - p < 600000); call.resolve(o);
    }

    @PluginMethod
    public void alarmQuiet(PluginCall call) { // a música começou: cala o toque, a não ser que a música esteja indo só para um fone/caixa Bluetooth
        if (btOutputs().isEmpty()) AlarmReceiver.stopSound(getContext());
        call.resolve();
    }

    @PluginMethod
    public void alarmStop(PluginCall call) { AlarmReceiver.stopSound(getContext()); call.resolve(); }

    void alarmFired() { notifyListeners("alarm", new JSObject()); }

    // ---------- Reconhecer músicas ----------
    @PluginMethod
    public void recStart(PluginCall call) {
        if (RecognizeService.running) { call.resolve(); return; }
        boolean notif = Build.VERSION.SDK_INT >= 33 && getPermissionState("notif") != PermissionState.GRANTED; // o nome chega por aviso
        if (notif || getPermissionState("mic") != PermissionState.GRANTED) { requestPermissionForAliases(new String[] { "mic", "notif" }, call, "recPerm"); return; }
        recGo(call);
    }

    @PermissionCallback
    private void recPerm(PluginCall call) {
        if (getPermissionState("mic") == PermissionState.GRANTED) recGo(call); else call.reject("permissão negada");
    }

    private void recGo(PluginCall call) {
        if (!RecognizeService.PHONE.equals(call.getString("source", ""))) {
            ContextCompat.startForegroundService(getContext(), new Intent(getContext(), RecognizeService.class).putExtra(RecognizeService.SOURCE, RecognizeService.MIC));
            call.resolve(); return;
        }
        if (Build.VERSION.SDK_INT < 29) { call.reject("precisa do Android 10 ou mais novo"); return; }
        MediaProjectionManager m = getContext().getSystemService(MediaProjectionManager.class);
        startActivityForResult(call, Build.VERSION.SDK_INT >= 34 ? m.createScreenCaptureIntent(MediaProjectionConfig.createConfigForDefaultDisplay()) : m.createScreenCaptureIntent(), "recProj");
    }

    @ActivityCallback
    private void recProj(PluginCall call, ActivityResult r) {
        if (call == null) return;
        if (r.getResultCode() != Activity.RESULT_OK || r.getData() == null) { call.reject("recusado"); return; }
        ContextCompat.startForegroundService(getContext(), new Intent(getContext(), RecognizeService.class)
            .putExtra(RecognizeService.SOURCE, RecognizeService.PHONE).putExtra("code", r.getResultCode()).putExtra("data", r.getData()));
        call.resolve();
    }

    @PluginMethod
    public void recCancel(PluginCall call) {
        if (RecognizeService.running || RecognizeService.waiting != null) getContext().startService(new Intent(getContext(), RecognizeService.class).setAction(RecognizeService.CANCEL));
        call.resolve();
    }

    // O trecho gravado há pouco (uma vez só: o arquivo é apagado ao entregar).
    @PluginMethod
    public void recTake(PluginCall call) {
        android.content.SharedPreferences sp = RecognizeService.prefs(getContext());
        long at = sp.getLong("at", 0);
        JSObject o = new JSObject();
        String title = sp.getString("title", "");
        // trecho: vale 30 min; nome já descoberto: um dia (o aviso pode ser tocado bem depois)
        boolean fresh = at > 0 && System.currentTimeMillis() - at < (title.isEmpty() ? 30 : 1440) * 60000L;
        o.put("has", fresh); o.put("running", RecognizeService.running);
        if (fresh) {
            boolean silent = sp.getBoolean("silent", false);
            o.put("silent", silent); o.put("source", sp.getString("source", ""));
            o.put("title", title); o.put("artist", sp.getString("artist", "")); o.put("tried", sp.getBoolean("tried", false));
            java.io.File f = RecognizeService.file(getContext());
            if (!silent && title.isEmpty()) try (java.io.FileInputStream in = new java.io.FileInputStream(f); java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream()) {
                byte[] buf = new byte[16384]; int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                o.put("data", android.util.Base64.encodeToString(out.toByteArray(), android.util.Base64.NO_WRAP));
            } catch (IOException e) { o.put("silent", true); }
            f.delete();
        }
        if (at > 0) sp.edit().remove("at").apply();
        call.resolve(o);
    }

    @PluginMethod
    public void recResult(PluginCall call) { // atualiza o aviso com o nome da música (só quando o app está fora da tela)
        if (!RecognizeService.appOnScreen()) RecognizeService.notifyResult(getContext(), clip(call.getString("title", ""), 120), clip(call.getString("text", ""), 160));
        getActivity().runOnUiThread(() -> { // a página já respondeu: o serviço pode desligar
            if (RecognizeService.waiting != null) getContext().startService(new Intent(getContext(), RecognizeService.class).setAction(RecognizeService.CANCEL));
        });
        call.resolve();
    }

    @PluginMethod
    public void recOpened(PluginCall call) { // o app foi aberto pelo aviso do reconhecimento?
        Activity a = getActivity();
        boolean open = a != null && a.getIntent() != null && a.getIntent().getBooleanExtra(RecognizeService.EXTRA_OPEN, false);
        if (open) a.getIntent().removeExtra(RecognizeService.EXTRA_OPEN);
        JSObject o = new JSObject(); o.put("open", open); call.resolve(o);
    }

    @PluginMethod
    public void tileAdd(PluginCall call) { // Android 13+: o próprio sistema pergunta se pode pôr o atalho
        boolean asked = false;
        if (Build.VERSION.SDK_INT >= 33) try {
            android.app.StatusBarManager sb = getContext().getSystemService(android.app.StatusBarManager.class);
            sb.requestAddTileService(new android.content.ComponentName(getContext(), RecognizeTile.class), getContext().getString(R.string.rec_name),
                android.graphics.drawable.Icon.createWithResource(getContext(), R.drawable.ic_listen), getContext().getMainExecutor(), r -> {});
            asked = true;
        } catch (Exception ignored) {}
        JSObject o = new JSObject(); o.put("ok", asked); call.resolve(o);
    }

    @PluginMethod
    public void recWidgetPin(PluginCall call) {
        boolean ok = false;
        if (Build.VERSION.SDK_INT >= 26) {
            android.appwidget.AppWidgetManager m = android.appwidget.AppWidgetManager.getInstance(getContext());
            if (m.isRequestPinAppWidgetSupported()) ok = m.requestPinAppWidget(new android.content.ComponentName(getContext(), RecognizeWidget.class), null, null);
        }
        JSObject o = new JSObject(); o.put("ok", ok); call.resolve(o);
    }

    void recDone() { notifyListeners("recDone", new JSObject()); }

    void recError(String why) { JSObject o = new JSObject(); o.put("why", why == null ? "" : why); notifyListeners("recError", o); }

    // ---------- Sincronia automática da letra ----------
    // O Android só deixa ouvir o som do próprio app com a autorização de "captura" do sistema (uma vez por sessão)
    // e a permissão de áudio. O microfone não é usado: a captura é só do som que o GHMusic toca.
    @PluginMethod
    public void syncStart(PluginCall call) {
        if (Build.VERSION.SDK_INT < 29) { call.reject("precisa do Android 10 ou mais novo"); return; }
        if (SyncCaptureService.running) { JSObject o = new JSObject(); o.put("on", true); call.resolve(o); return; }
        if (getPermissionState("mic") != PermissionState.GRANTED) { requestPermissionForAlias("mic", call, "micResult"); return; }
        askProjection(call);
    }

    @PermissionCallback
    private void micResult(PluginCall call) {
        if (getPermissionState("mic") == PermissionState.GRANTED) askProjection(call);
        else call.reject("permissão negada");
    }

    private void askProjection(PluginCall call) {
        MediaProjectionManager m = getContext().getSystemService(MediaProjectionManager.class);
        Intent i = Build.VERSION.SDK_INT >= 34 ? m.createScreenCaptureIntent(MediaProjectionConfig.createConfigForDefaultDisplay()) : m.createScreenCaptureIntent();
        startActivityForResult(call, i, "projResult");
    }

    @ActivityCallback
    private void projResult(PluginCall call, ActivityResult r) {
        if (call == null) return;
        if (r.getResultCode() != Activity.RESULT_OK || r.getData() == null) { call.reject("recusado"); return; }
        Intent s = new Intent(getContext(), SyncCaptureService.class).putExtra("code", r.getResultCode()).putExtra("data", r.getData());
        ContextCompat.startForegroundService(getContext(), s);
        JSObject o = new JSObject(); o.put("on", true); call.resolve(o);
    }

    @PluginMethod
    public void syncStop(PluginCall call) {
        getContext().stopService(new Intent(getContext(), SyncCaptureService.class));
        call.resolve();
    }

    @PluginMethod
    public void syncStatus(PluginCall call) {
        JSObject o = new JSObject();
        o.put("on", SyncCaptureService.running);
        o.put("supported", Build.VERSION.SDK_INT >= 29);
        call.resolve(o);
    }

    // ---------- Letra por IA (músicas do YouTube) ----------
    // Com a captura acima ligada, guarda o som do próprio app (PCM 16 bits, 22050 Hz, mono) só enquanto a página pede,
    // no máximo 60 s; a página busca a cada 20 s, manda à IA da pessoa e o trecho é apagado.
    static volatile boolean pcmOn = false;
    private static final java.io.ByteArrayOutputStream pcm = new java.io.ByteArrayOutputStream();
    static void pcmAdd(short[] b, int n) {
        synchronized (pcm) {
            if (pcm.size() > 22050 * 2 * 60) return;
            for (int i = 0; i < n; i++) { pcm.write(b[i] & 0xff); pcm.write((b[i] >> 8) & 0xff); }
        }
    }

    @PluginMethod
    public void pcmStart(PluginCall call) {
        synchronized (pcm) { pcm.reset(); }
        pcmOn = call.getBoolean("on", true);
        JSObject o = new JSObject(); o.put("capturing", SyncCaptureService.running); call.resolve(o);
    }

    @PluginMethod
    public void pcmTake(PluginCall call) {
        byte[] b;
        synchronized (pcm) { b = pcm.toByteArray(); pcm.reset(); }
        JSObject o = new JSObject();
        o.put("rate", 22050);
        o.put("data", android.util.Base64.encodeToString(b, android.util.Base64.NO_WRAP));
        call.resolve(o);
    }

    void syncFrames(float[] f) {
        JSArray a = new JSArray();
        try { for (float x : f) a.put(Float.isFinite(x) ? (double) x : 0d); } catch (org.json.JSONException e) { return; }
        JSObject o = new JSObject(); o.put("f", a);
        notifyListeners("syncFrames", o);
    }

    void syncState(boolean on, String why) {
        JSObject o = new JSObject(); o.put("on", on); o.put("why", why == null ? "" : why);
        notifyListeners("syncState", o);
    }

}
