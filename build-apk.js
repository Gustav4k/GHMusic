// Copia o app para www/, sincroniza com o projeto Android e gera GHMusic.apk.
const fs = require('fs'), { execSync } = require('child_process');
fs.mkdirSync('www', { recursive: true });
require('./build-app.js'); // js/*.js -> app.js
for (const f of ['index.html', 'app.js', 'icon.png', 'anthropic.js', 'tts.js', 'asr.js']) fs.copyFileSync(f, 'www/' + f); // voz do DJ e ouvido de letras (o resto é baixado e conferido no aparelho)
fs.cpSync('fonts', 'www/fonts', { recursive: true });
fs.cpSync('css', 'www/css', { recursive: true });
// Só no Android: em WebView antigo o Capacitor injeta a ponte nativa como script embutido, e a regra do PC a bloquearia.
{
  const page = fs.readFileSync('www/index.html', 'utf8'), from = "script-src 'self' blob:";
  if (!page.includes(from)) throw new Error('CSP mudou: revise o build-apk.js');
  fs.writeFileSync('www/index.html', page.replace(from, "script-src 'self' 'unsafe-inline' blob:"));
}

// Correção no plugin de mídia: um botão de fone apertado com o app parado abria o serviço sem notificação
// e o Android fechava o app à força. Agora o serviço cumpre a regra (notificação) e se encerra.
{
  const f = 'node_modules/@capgo/capacitor-media-session/android/src/main/java/com/capgo/mediasession/MediaSessionService.java';
  let j = fs.readFileSync(f, 'utf8');
  if (!j.includes('GHMusic-fix')) {
    const old = '        if (mediaSession != null) {\n            MediaButtonReceiver.handleIntent(mediaSession, intent);\n        }\n        return super.onStartCommand(intent, flags, startId);';
    if (!j.includes(old)) throw new Error('plugin de mídia mudou: revise a correção em build-apk.js');
    j = j.replace(old, `        if (mediaSession != null) {
            MediaButtonReceiver.handleIntent(mediaSession, intent);
        } else if (intent != null && Intent.ACTION_MEDIA_BUTTON.equals(intent.getAction())) { // GHMusic-fix
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && nm != null) nm.createNotificationChannel(new NotificationChannel(CHANNEL_ID, "Playback", NotificationManager.IMPORTANCE_LOW));
            android.app.Notification n = new NotificationCompat.Builder(this, CHANNEL_ID).setSmallIcon(R.drawable.ic_baseline_volume_up_24).setContentTitle("GHMusic").build();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) startForeground(NOTIFICATION_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK); else startForeground(NOTIFICATION_ID, n);
            stopForeground(true);
            stopSelf();
            return START_NOT_STICKY;
        }
        return super.onStartCommand(intent, flags, startId);`);
    fs.writeFileSync(f, j);
  }
}
// Segunda correção no mesmo plugin: o Android 12+ proíbe ligar o serviço com o app fora da tela; a recusa derrubava
// o app. Agora ela é ignorada e o serviço é ligado quando o app volta à tela.
{
  const f = 'node_modules/@capgo/capacitor-media-session/android/src/main/java/com/capgo/mediasession/MediaSessionPlugin.java';
  let j = fs.readFileSync(f, 'utf8');
  if (!j.includes('GHMusic-fix')) {
    const old = '        ContextCompat.startForegroundService(context, intent);\n        context.bindService(intent, serviceConnection, Context.BIND_AUTO_CREATE);\n    }';
    if (!j.includes(old)) throw new Error('plugin de mídia mudou: revise a correção em build-apk.js');
    j = j.replace(old, `        try {
            ContextCompat.startForegroundService(context, intent);
        } catch (IllegalStateException e) { // GHMusic-fix: ForegroundServiceStartNotAllowedException
            Log.w(TAG, "Media service not allowed in background", e);
            return;
        }
        context.bindService(intent, serviceConnection, Context.BIND_AUTO_CREATE);
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        if (startServiceOnlyDuringPlayback && service == null && isPlaybackActive()) startMediaService();
    }`);
    fs.writeFileSync(f, j);
  }
}
execSync('npx cap sync android', { stdio: 'inherit' });
execSync(`"${require('path').resolve('android', process.platform === 'win32' ? 'gradlew.bat' : 'gradlew')}" assembleDebug`, { cwd: 'android', stdio: 'inherit' });
fs.copyFileSync('android/app/build/outputs/apk/debug/app-debug.apk', 'GHMusic.apk');
console.log('Pronto: GHMusic.apk');
