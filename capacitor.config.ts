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
};

export default config;
