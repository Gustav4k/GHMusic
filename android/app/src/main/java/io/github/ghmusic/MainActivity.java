package io.github.ghmusic;

import android.os.Bundle;
import android.view.View;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {
    static MainActivity current;
    private static final String SC_RATE_JS = "(() => { if (window.__ghmRate) return; window.__ghmRate = 1; let rate = 1; const seen = new Set(); const fix = a => { if (a.playbackRate !== rate) a.playbackRate = rate; a.preservesPitch = false; }; const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { if (!seen.has(this)) { seen.add(this); this.addEventListener('ratechange', () => fix(this)); } fix(this); return play.apply(this, arguments); }; addEventListener('message', e => { if (e.source !== parent) return; try { const m = JSON.parse(e.data); if (m.ghmRate >= .25 && m.ghmRate <= 4) { rate = +m.ghmRate; seen.forEach(fix); } } catch {} }); parent.postMessage(JSON.stringify({ ghmHook: 1 }), '*'); })()";
    private boolean stopped = false;
    private static long rebuiltAt = 0;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(GHNativePlugin.class);
        super.onCreate(savedInstanceState);
        current = this;
        if (getBridge() != null) getBridge().getWebView().getSettings().setUseWideViewPort(true); // a página muda o tamanho do texto pelo meta viewport
        wakeFor(getIntent());
        // Acelerada/desacelerada no YouTube: o tom acompanha a velocidade (como nos arquivos), em vez de esticar o áudio,
        // que deixa algumas músicas "borbulhando". Em 1x não muda nada. Roda só dentro das páginas do YouTube.
        if (getBridge() != null && WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT))
            WebViewCompat.addDocumentStartJavaScript(getBridge().getWebView(),
                "for (const n of ['play', 'ratechange']) document.addEventListener(n, e => { e.target.preservesPitch = false; }, true);",
                java.util.Collections.singleton("https://www.youtube.com"));
        // O mesmo no SoundCloud: o player deles não tem velocidade; o gancho muda o áudio de dentro dele e só aceita pedido da página do app.
        if (getBridge() != null && WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT))
            WebViewCompat.addDocumentStartJavaScript(getBridge().getWebView(), SC_RATE_JS, java.util.Collections.singleton("https://w.soundcloud.com"));
        // O sistema pode encerrar só a parte que desenha a página (comum em segundo plano no Xiaomi). O padrão seria fechar o app:
        // recria a tela, e a página retoma a música (ghm-rp). Uma vez a cada 30 s, para não entrar em ciclo se a página travar sempre.
        if (getBridge() != null) getBridge().addWebViewListener(new WebViewListener() {
            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                long now = android.os.SystemClock.elapsedRealtime();
                if (rebuiltAt != 0 && now - rebuiltAt < 30000) return false;
                rebuiltAt = now;
                runOnUiThread(MainActivity.this::recreate);
                return true;
            }
        });
        // Botão Voltar: a página fecha o que está aberto por cima ou volta para a tela anterior.
        // Se a página não responder (ainda carregando), faz o padrão do Android.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView wv = getBridge() != null ? getBridge().getWebView() : null;
                if (wv == null) { systemBack(this); return; }
                OnBackPressedCallback self = this;
                wv.evaluateJavascript("(window.ghmBack && window.ghmBack()) ? 1 : 0", r -> { if (!"1".equals(r)) systemBack(self); });
            }
        });
    }

    // despertador: aparece por cima da tela bloqueada e acende a tela
    private void wakeFor(android.content.Intent i) {
        boolean alarm = i != null && i.getBooleanExtra(AlarmReceiver.EXTRA, false);
        if (android.os.Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(alarm); setTurnScreenOn(alarm); }
    }

    @Override
    protected void onNewIntent(android.content.Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent); // a página pergunta depois se veio do aviso do reconhecimento
        wakeFor(intent);
    }

    private void systemBack(OnBackPressedCallback cb) {
        cb.setEnabled(false);
        getOnBackPressedDispatcher().onBackPressed();
        cb.setEnabled(true);
    }

    // Música em segundo plano: quando o app sai da tela (outro app, tela bloqueada), o Android avisa a página que ela
    // ficou invisível e o navegador interno pausa qualquer VÍDEO — o player do YouTube das músicas completas é um vídeo.
    // Enquanto uma música toca, a página continua "visível" para o navegador; pausada, volta ao normal (economiza bateria).
    @Override
    public void onStop() {
        super.onStop();
        stopped = true;
        keepAlive();
    }

    @Override
    public void onStart() {
        super.onStart();
        stopped = false;
    }

    @Override
    public void onDestroy() {
        if (current == this) current = null;
        super.onDestroy();
    }

    void keepAlive() {
        WebView wv = getBridge() != null ? getBridge().getWebView() : null;
        if (wv == null || !stopped) return;
        final int vis = GHNativePlugin.playing ? View.VISIBLE : View.GONE;
        // o Android manda o aviso de "invisível" logo depois do onStop: repete o certo em seguida
        wv.post(() -> { if (stopped) wv.dispatchWindowVisibilityChanged(vis); });
        wv.postDelayed(() -> { if (stopped) wv.dispatchWindowVisibilityChanged(GHNativePlugin.playing ? View.VISIBLE : View.GONE); }, 400);
    }
}
