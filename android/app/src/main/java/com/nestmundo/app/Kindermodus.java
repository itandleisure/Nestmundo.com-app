package com.nestmundo.app;

import android.app.AppOpsManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.os.Build;
import android.os.Process;
import android.provider.Settings;

/**
 * Kindermodus: de tablet blijft in Nestmundo.
 * - Nestmundo is het startscherm (via de activity-alias ".Startscherm", alleen aan als de kindermodus aan staat).
 * - De bewaker (KindermodusBewaker) haalt Nestmundo terug naar voren als een kind een andere app opent.
 * Uitzetten kan alleen vanuit Nestmundo, met de ouderpincode (die controle zit in de webapp).
 */
final class Kindermodus {

    /**
     * Wat deze app van de telefoon kan. Moet gelijk lopen met NIVEAU in scripts/app-bundel.mjs: een nieuwe versie
     * van de webapp met een hoger niveau wordt pas gebruikt na een update van de app in de winkel.
     */
    static final int NIVEAU = 1;

    private static final String PREFS = "nestmundo.kindermodus";
    private static final String AAN = "aan";

    private Kindermodus() {}

    static boolean isAan(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(AAN, false);
    }

    static void setAan(Context c, boolean aan) {
        SharedPreferences.Editor e = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit();
        e.putBoolean(AAN, aan).apply();
    }

    static ComponentName startschermAlias(Context c) {
        return new ComponentName(c, c.getPackageName() + ".Startscherm");
    }

    /** Nestmundo wel of niet aanbieden als startscherm-app. */
    static void setStartschermAangeboden(Context c, boolean aangeboden) {
        c.getPackageManager().setComponentEnabledSetting(
            startschermAlias(c),
            aangeboden ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
            PackageManager.DONT_KILL_APP
        );
    }

    /** Is Nestmundo nu het standaard startscherm? */
    static boolean isStartscherm(Context c) {
        Intent home = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
        ResolveInfo r = c.getPackageManager().resolveActivity(home, PackageManager.MATCH_DEFAULT_ONLY);
        return r != null && r.activityInfo != null && c.getPackageName().equals(r.activityInfo.packageName);
    }

    /** Mag Nestmundo zien welke app voorop staat (Gebruikstoegang)? */
    static boolean heeftGebruikstoegang(Context c) {
        AppOpsManager ops = (AppOpsManager) c.getSystemService(Context.APP_OPS_SERVICE);
        if (ops == null) return false;
        int mode;
        if (Build.VERSION.SDK_INT >= 29) {
            mode = ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), c.getPackageName());
        } else {
            mode = ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), c.getPackageName());
        }
        return mode == AppOpsManager.MODE_ALLOWED;
    }

    /** Mag Nestmundo zichzelf terug naar voren halen (Weergeven over andere apps)? */
    static boolean magOverAndereApps(Context c) {
        return Settings.canDrawOverlays(c);
    }

    static void startBewakerAlsAan(Context c) {
        if (!isAan(c)) return;
        try {
            Intent i = new Intent(c, KindermodusBewaker.class);
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i);
            else c.startService(i);
        } catch (Exception ignored) {
            // Start lukt niet op de achtergrond; bij de volgende keer dat Nestmundo voorop komt opnieuw.
        }
    }

    static void stopBewaker(Context c) {
        c.stopService(new Intent(c, KindermodusBewaker.class));
    }
}
