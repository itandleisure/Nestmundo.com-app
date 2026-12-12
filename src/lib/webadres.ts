import { Capacitor } from "@capacitor/core";

// Links die buiten Nestmundo geopend worden (e-mails, uitnodigingen, wachtwoord vergeten) moeten altijd naar de
// website wijzen. In de Android/iOS-app is location.origin "https://localhost"; daar heeft niemand anders iets aan.
export const webOrigin: string = Capacitor.isNativePlatform() ? "https://app.nestmundo.com" : location.origin;
