package com.attendai.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(WifiVerifierPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
