import type { CapacitorConfig } from '@capacitor/cli';

// Nestmundo als Android-app (en later iOS). De app draait de gebouwde webapp uit dist/.
const config: CapacitorConfig = {
  appId: 'com.nestmundo.app',
  appName: 'Nestmundo',
  webDir: 'dist',
  android: {
    // Geen debugger in de winkelversie.
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    // Updates van de webapp zonder de winkel, alleen van app.nestmundo.com (zie src/lib/appUpdate.ts).
    // Geen diensten van Capgo zelf: geen statistieken, geen kanalen, geen automatische update-server.
    CapacitorUpdater: {
      autoUpdate: false,
      statsUrl: '',
      channelUrl: '',
      updateUrl: '',
      appReadyTimeout: 15000,
      autoDeleteFailed: true,
      autoDeletePrevious: true,
      resetWhenUpdate: true,
    },
  },
};

export default config;
