package io.github.ghmusic;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.AudioManager;
import android.media.projection.MediaProjectionConfig;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import android.os.Bundle;
import android.widget.Toast;
import androidx.core.content.ContextCompat;
import java.util.ArrayList;
import java.util.List;

// Tela invisível aberta pelo atalho dos controles rápidos e pelo widget: pede o que o Android exige, liga a gravação
// e fecha na hora, para a pessoa continuar no app onde a música está tocando (TikTok, vídeo, outro player).
public class RecognizeActivity extends Activity {
    private static final int PERMS = 1, PROJECTION = 2;
    private boolean phone;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        if (saved != null) return; // recriada no meio do pedido: o Android entrega a resposta sozinho
        if (RecognizeService.running) { Toast.makeText(this, R.string.rec_listening, Toast.LENGTH_SHORT).show(); finish(); return; }
        AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        // tem som tocando no celular: ouve por dentro (funciona de fone); senão, ouve o ambiente pelo microfone
        phone = Build.VERSION.SDK_INT >= 29 && am.isMusicActive();
        List<String> need = new ArrayList<>();
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) need.add(Manifest.permission.RECORD_AUDIO);
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) need.add(Manifest.permission.POST_NOTIFICATIONS);
        if (need.isEmpty()) go(); else requestPermissions(need.toArray(new String[0]), PERMS);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) go();
        else { Toast.makeText(this, R.string.rec_denied, Toast.LENGTH_LONG).show(); finish(); }
    }

    private void go() {
        if (!phone) { start(new Intent()); finish(); return; }
        MediaProjectionManager m = getSystemService(MediaProjectionManager.class);
        startActivityForResult(Build.VERSION.SDK_INT >= 34 ? m.createScreenCaptureIntent(MediaProjectionConfig.createConfigForDefaultDisplay()) : m.createScreenCaptureIntent(), PROJECTION);
    }

    @Override
    protected void onActivityResult(int req, int result, Intent data) {
        if (req == PROJECTION && result == RESULT_OK && data != null) start(new Intent().putExtra("code", result).putExtra("data", data));
        finish();
    }

    private void start(Intent extras) {
        Intent s = new Intent(this, RecognizeService.class).putExtras(extras).putExtra(RecognizeService.SOURCE, phone ? RecognizeService.PHONE : RecognizeService.MIC);
        ContextCompat.startForegroundService(this, s);
        Toast.makeText(this, R.string.rec_listening, Toast.LENGTH_SHORT).show();
    }
}
