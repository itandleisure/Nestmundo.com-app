package com.nestmundo.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.provider.MediaStore;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Bewaker van de kindermodus: kijkt elke seconde welke app voorop staat. Is dat niet Nestmundo
 * (of iets wat Nestmundo zelf nodig heeft, zoals de camera of een toestemmingsvraag), dan haalt hij Nestmundo terug.
 * Er wordt niets opgeslagen of verstuurd.
 */
public class KindermodusBewaker extends Service {

    private static final String KANAAL = "kindermodus";
    private static final int MELDING = 4712;
    private static final long INTERVAL_MS = 800;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Set<String> toegestaan = new HashSet<>();
    private String laatsteVoorop = null;
    private long laatsteCheck = 0;

    private final Runnable kijk = new Runnable() {
        @Override
        public void run() {
            if (!Kindermodus.isAan(KindermodusBewaker.this)) {
                stopSelf();
                return;
            }
            controleer();
            handler.postDelayed(this, INTERVAL_MS);
        }
    };

    @Override
    public void onCreate() {
        super.onCreate();
        vulToegestaan();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        startAlsVoorgrond();
        handler.removeCallbacks(kijk);
        handler.post(kijk);
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacks(kijk);
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private void vulToegestaan() {
        toegestaan.add(getPackageName());
        toegestaan.add("android");
        toegestaan.add("com.android.systemui");
        // Toestemmingsvragen (camera, microfoon) en het kiezen of maken van een foto voor een tekening.
        toegestaan.add("com.android.permissioncontroller");
        toegestaan.add("com.google.android.permissioncontroller");
        toegestaan.add("com.android.documentsui");
        toegestaan.add("com.google.android.documentsui");
        toegestaan.add("com.android.providers.media.module");
        toegestaan.add("com.google.android.providers.media.module");
        PackageManager pm = getPackageManager();
        List<ResolveInfo> cams = pm.queryIntentActivities(new Intent(MediaStore.ACTION_IMAGE_CAPTURE), 0);
        for (ResolveInfo r : cams) {
            if (r.activityInfo != null) toegestaan.add(r.activityInfo.packageName);
        }
    }

    private void controleer() {
        UsageStatsManager usm = (UsageStatsManager) getSystemService(USAGE_STATS_SERVICE);
        if (usm == null) return;
        long nu = System.currentTimeMillis();
        long vanaf = laatsteCheck == 0 ? nu - 10_000 : laatsteCheck - 1_000;
        laatsteCheck = nu;
        UsageEvents events = usm.queryEvents(vanaf, nu);
        UsageEvents.Event e = new UsageEvents.Event();
        while (events.hasNextEvent()) {
            events.getNextEvent(e);
            int type = e.getEventType();
            if (type == UsageEvents.Event.ACTIVITY_RESUMED) {
                laatsteVoorop = e.getPackageName();
            }
        }
        if (laatsteVoorop != null && !toegestaan.contains(laatsteVoorop)) {
            laatsteVoorop = getPackageName();
            haalNestmundoTerug();
        }
    }

    private void haalNestmundoTerug() {
        Intent i = new Intent(this, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
        try {
            startActivity(i);
        } catch (Exception ignored) {
            // Zonder "Weergeven over andere apps" mag dit niet; de webapp vraagt die toestemming bij het aanzetten.
        }
    }

    private void startAlsVoorgrond() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm != null) {
            NotificationChannel ch = new NotificationChannel(KANAAL, "Kindermodus", NotificationManager.IMPORTANCE_MIN);
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
        PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class),
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, KANAAL) : new Notification.Builder(this);
        Notification n = b
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("Kindermodus staat aan")
            .setContentText("Deze tablet blijft in Nestmundo.")
            .setContentIntent(open)
            .setOngoing(true)
            .build();
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(MELDING, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        } else {
            startForeground(MELDING, n);
        }
    }
}
