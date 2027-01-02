package io.github.ghmusic;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.os.Build;

// Resposta do instalador do Android. Se ele precisar de confirmação (Android antigo, ou a primeira vez), abre a tela dele.
public class UpdateReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent i) {
        int st = i.getIntExtra(PackageInstaller.EXTRA_STATUS, -999);
        if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent confirm = Build.VERSION.SDK_INT >= 33 ? i.getParcelableExtra(Intent.EXTRA_INTENT, Intent.class) : i.getParcelableExtra(Intent.EXTRA_INTENT);
            if (GHNativePlugin.instance != null) GHNativePlugin.instance.installAsked();
            if (confirm != null) { confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); ctx.startActivity(confirm); }
        } else if (st != PackageInstaller.STATUS_SUCCESS && GHNativePlugin.instance != null) {
            GHNativePlugin.instance.installFailed(i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
        }
    }
}
