package com.nestmundo.app;

import android.content.Intent;
import android.net.Uri;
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
        openTerugLink(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        openTerugLink(intent);
    }

    /**
     * Terug uit de browser na betalen (Stripe): nestmundo://open?naar=/abonnement?betaald=1
     * Alleen een pad binnen Nestmundo zelf, nooit een ander adres.
     */
    private void openTerugLink(Intent intent) {
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction())) return;
        Uri data = intent.getData();
        if (data == null || !"nestmundo".equals(data.getScheme()) || !"open".equals(data.getHost())) return;
        String naar = data.getQueryParameter("naar");
        if (naar == null || !naar.startsWith("/") || naar.startsWith("//") || naar.contains("\\")) return;
        if (getBridge() == null || getBridge().getWebView() == null) return;
        final String url = getBridge().getLocalUrl() + naar;
        getBridge().getWebView().post(() -> getBridge().getWebView().loadUrl(url));
        // Niet nog een keer openen als Android de activity later opnieuw maakt.
        intent.setData(null);
    }

    @Override
    public void onResume() {
        super.onResume();
        // Na een herstart opent de tablet als startscherm in Nestmundo; dan de bewaker weer starten.
        Kindermodus.startBewakerAlsAan(this);
    }
}
