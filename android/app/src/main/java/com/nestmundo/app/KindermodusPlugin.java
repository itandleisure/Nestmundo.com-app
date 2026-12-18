package com.nestmundo.app;

import android.app.role.RoleManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** De brug tussen de webapp en de kindermodus op Android. */
@CapacitorPlugin(name = "Kindermodus")
public class KindermodusPlugin extends Plugin {

    private static final int VRAAG_GEBRUIKSTOEGANG = 4712;
    private static final int VRAAG_OVER_ANDERE_APPS = 4713;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private Runnable wachter;
    private boolean voorop = true;

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        voorop = true;
    }

    @Override
    protected void handleOnPause() {
        super.handleOnPause();
        voorop = false;
    }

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
                       new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS), VRAAG_GEBRUIKSTOEGANG);
        wachtEnKomTerug(VRAAG_GEBRUIKSTOEGANG);
        call.resolve();
    }

    @PluginMethod
    public void vraagOverAndereApps(PluginCall call) {
        openInstelling(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getContext().getPackageName())),
                       new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION), VRAAG_OVER_ANDERE_APPS);
        wachtEnKomTerug(VRAAG_OVER_ANDERE_APPS);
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

    private void openInstelling(Intent precies, Intent algemeen, int code) {
        // Met startActivityForResult kunnen we het instellingenscherm zelf weer sluiten (zie wachtEnKomTerug).
        try {
            getActivity().startActivityForResult(precies, code);
        } catch (Exception e) {
            try { getActivity().startActivityForResult(algemeen, code); } catch (Exception ignored) { }
        }
    }

    /**
     * Zodra de ouder de toestemming aanzet, sluiten we het instellingenscherm en staat Nestmundo weer voorop.
     * Zo hoeft de ouder niet zelf terug te gaan. We kijken hooguit drie minuten.
     */
    private void wachtEnKomTerug(final int code) {
        if (wachter != null) handler.removeCallbacks(wachter);
        final long tot = System.currentTimeMillis() + 180_000;
        wachter = new Runnable() {
            @Override
            public void run() {
                Context c = getContext();
                boolean klaar = code == VRAAG_GEBRUIKSTOEGANG ? Kindermodus.heeftGebruikstoegang(c) : Kindermodus.magOverAndereApps(c);
                if (voorop && !klaar) { wachter = null; return; } // de ouder is zelf al terug
                if (!klaar) {
                    if (System.currentTimeMillis() < tot) handler.postDelayed(this, 500);
                    else wachter = null;
                    return;
                }
                wachter = null;
                try { getActivity().finishActivity(code); } catch (Exception ignored) { }
                // Lukt sluiten niet (sommige merken), haal Nestmundo dan zelf naar voren.
                handler.postDelayed(new Runnable() {
                    @Override
                    public void run() {
                        if (voorop) return;
                        try {
                            Context c = getContext();
                            c.startActivity(new Intent(c, MainActivity.class)
                                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT));
                        } catch (Exception ignored) { }
                    }
                }, 600);
            }
        };
        // Even wachten: eerst moet het instellingenscherm open zijn (dan staat Nestmundo niet meer voorop).
        handler.postDelayed(wachter, 1200);
    }
}
