package com.nestmundo.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Eigen plug-in voor de kindermodus (startscherm en bewaker), zie KindermodusPlugin.
        registerPlugin(KindermodusPlugin.class);
        // Aanbrengen: kortingscode uit de Google Play-link, zie DoorverwijzingPlugin.
        registerPlugin(DoorverwijzingPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }

    @Override
    public void onResume() {
        super.onResume();
        // Na een herstart opent de tablet als startscherm in Nestmundo; dan de bewaker weer starten.
        Kindermodus.startBewakerAlsAan(this);
    }
}
