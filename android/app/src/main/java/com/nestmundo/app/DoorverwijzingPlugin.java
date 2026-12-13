package com.nestmundo.app;

import com.android.installreferrer.api.InstallReferrerClient;
import com.android.installreferrer.api.InstallReferrerStateListener;
import com.android.installreferrer.api.ReferrerDetails;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Aanbrengen: de code uit de Google Play-link (…&referrer=ref%3DCODE) uitlezen na de installatie.
 * Google Play geeft alleen de tekst van de link door die de ouder zelf aanklikte; verder niets.
 * Zie src/lib/aanbrengen.ts (refUitWinkel).
 */
@CapacitorPlugin(name = "Doorverwijzing")
public class DoorverwijzingPlugin extends Plugin {

    @PluginMethod
    public void lees(PluginCall call) {
        final InstallReferrerClient client;
        try {
            client = InstallReferrerClient.newBuilder(getContext()).build();
        } catch (Exception e) {
            call.resolve(new JSObject());
            return;
        }
        client.startConnection(new InstallReferrerStateListener() {
            @Override
            public void onInstallReferrerSetupFinished(int code) {
                JSObject r = new JSObject();
                try {
                    if (code == InstallReferrerClient.InstallReferrerResponse.OK) {
                        ReferrerDetails d = client.getInstallReferrer();
                        r.put("referrer", d.getInstallReferrer());
                    }
                } catch (Exception e) {
                    // geen code: dan typt de ouder hem zelf in
                } finally {
                    try { client.endConnection(); } catch (Exception ignored) { }
                }
                call.resolve(r);
            }

            @Override
            public void onInstallReferrerServiceDisconnected() {
                // niets: de app vraagt het bij de volgende start opnieuw zolang er nog geen antwoord was
            }
        });
    }
}
