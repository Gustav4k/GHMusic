package io.github.ghmusic;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(GHNativePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
