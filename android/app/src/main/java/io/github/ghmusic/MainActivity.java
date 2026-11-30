package io.github.ghmusic;

import android.os.Bundle;
import android.view.View;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    static MainActivity current;
    private boolean stopped = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(GHNativePlugin.class);
        super.onCreate(savedInstanceState);
        current = this;
        // Botão Voltar: pergunta à página se há algo aberto por cima (fila, letra, Retrospectiva, janela) e ela fecha.
        // Sem nada aberto, faz o de sempre (vai para a tela inicial do Android).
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
