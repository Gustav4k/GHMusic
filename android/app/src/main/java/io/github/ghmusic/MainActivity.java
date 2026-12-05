package io.github.ghmusic;

import android.os.Bundle;
import android.view.View;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    static MainActivity current;
    private boolean stopped = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(GHNativePlugin.class);
        super.onCreate(savedInstanceState);
        current = this;
        wakeFor(getIntent());
        // Acelerada/desacelerada no YouTube: o tom acompanha a velocidade (como nos arquivos), em vez de esticar o áudio,
        // que deixa algumas músicas "borbulhando". Em 1x não muda nada. Roda só dentro das páginas do YouTube.
        if (getBridge() != null && WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT))
            WebViewCompat.addDocumentStartJavaScript(getBridge().getWebView(),
                "for (const n of ['play', 'ratechange']) document.addEventListener(n, e => { e.target.preservesPitch = false; }, true);",
                java.util.Collections.singleton("https://www.youtube.com"));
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
