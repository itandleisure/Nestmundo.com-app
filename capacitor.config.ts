import type { CapacitorConfig } from '@capacitor/cli';

// Nestmundo als Android-app (en later iOS). De app draait de gebouwde webapp uit dist/.
const config: CapacitorConfig = {
  appId: 'com.nestmundo.app',
  appName: 'Nestmundo',
  webDir: 'dist',
  server: {
    // Videobellen met opa en oma draait in een venster van Whereby. Android geeft camera en microfoon alleen aan
    // adressen die de app vertrouwt; zonder deze regel weigert de app ze in dat venster.
    allowNavigation: ['nestmundo.whereby.com'],
  },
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
