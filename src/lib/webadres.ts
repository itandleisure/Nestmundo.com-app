import { Capacitor } from "@capacitor/core";

// Links die buiten Nestmundo geopend worden (e-mails, uitnodigingen, wachtwoord vergeten) moeten altijd naar de
// website wijzen. In de Android/iOS-app is location.origin "https://localhost"; daar heeft niemand anders iets aan.
export const webOrigin: string = Capacitor.isNativePlatform() ? "https://app.nestmundo.com" : location.origin;

// Grote bestanden (luisterverhalen, gezichtsherkenning) zitten niet in de app zelf: de app haalt ze van de website
// als ze nodig zijn (en bewaart ze dan op het toestel). Zo blijft de app klein en elke update ook.
export const webBestand = (pad: string): string => (Capacitor.isNativePlatform() ? `https://app.nestmundo.com${pad}` : pad);
