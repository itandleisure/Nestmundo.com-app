package com.nestmundo.app;

import android.app.role.RoleManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** De brug tussen de webapp en de kindermodus op Android. */
@CapacitorPlugin(name = "Kindermodus")
public class KindermodusPlugin extends Plugin {

    @Override
    public void load() {
        Kindermodus.startBewakerAlsAan(getContext());
    }

    /** Welk niveau deze app heeft (voor updates zonder de winkel, zie src/lib/appUpdate.ts). */
    @PluginMethod
    public void appInfo(PluginCall call) {
        JSObject r = new JSObject();
        r.put("niveau", Kindermodus.NIVEAU);
        call.resolve(r);
    }

    @PluginMethod
    public void status(PluginCall call) {
        Context c = getContext();
        JSObject r = new JSObject();
        r.put("aan", Kindermodus.isAan(c));
        r.put("startscherm", Kindermodus.isStartscherm(c));
        r.put("gebruikstoegang", Kindermodus.heeftGebruikstoegang(c));
        r.put("overAndereApps", Kindermodus.magOverAndereApps(c));
        call.resolve(r);
    }

    /** Laat Android vragen of Nestmundo het startscherm mag worden. */
    @PluginMethod
    public void kiesStartscherm(PluginCall call) {
        Context c = getContext();
        Kindermodus.setStartschermAangeboden(c, true);
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                RoleManager rm = c.getSystemService(RoleManager.class);
                if (rm != null && rm.isRoleAvailable(RoleManager.ROLE_HOME) && !rm.isRoleHeld(RoleManager.ROLE_HOME)) {
                    getActivity().startActivityForResult(rm.createRequestRoleIntent(RoleManager.ROLE_HOME), 4711);
                    call.resolve();
                    return;
                }
            }
            getActivity().startActivity(new Intent(Settings.ACTION_HOME_SETTINGS));
        } catch (Exception e) {
            // Sommige merken hebben geen eigen scherm: dan de keuze van Android zelf tonen.
            Intent home = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
            getActivity().startActivity(Intent.createChooser(home, "Kies Nestmundo als startscherm"));
        }
        call.resolve();
    }

    @PluginMethod
    public void vraagGebruikstoegang(PluginCall call) {
        openInstelling(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, Uri.parse("package:" + getContext().getPackageName())),
                       new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS));
        call.resolve();
    }

    @PluginMethod
    public void vraagOverAndereApps(PluginCall call) {
        openInstelling(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getContext().getPackageName())),
                       new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION));
        call.resolve();
    }

    /** Aanzetten. De webapp zet dit pas aan als alle drie de stappen klaar zijn. */
    @PluginMethod
    public void zetAan(PluginCall call) {
        Context c = getContext();
        Kindermodus.setAan(c, true);
        Kindermodus.setStartschermAangeboden(c, true);
        Kindermodus.startBewakerAlsAan(c);
        call.resolve();
    }

    /** Uitzetten (na de ouderpincode in de webapp). Nestmundo is daarna geen startscherm meer. */
    @PluginMethod
    public void zetUit(PluginCall call) {
        Context c = getContext();
        Kindermodus.setAan(c, false);
        Kindermodus.stopBewaker(c);
        Kindermodus.setStartschermAangeboden(c, false);
        call.resolve();
    }

    private void openInstelling(Intent precies, Intent algemeen) {
        try {
            getActivity().startActivity(precies);
        } catch (Exception e) {
            try { getActivity().startActivity(algemeen); } catch (Exception ignored) { }
        }
    }
}
