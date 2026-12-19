// Opa en oma openen hun link vaak vanuit WhatsApp. Sommige ingebouwde browsers (van WhatsApp, Facebook, Instagram)
// geven de microfoon of camera niet door aan het videobellen. Dan helpt het om de link in Safari of Chrome te openen.
import { Capacitor } from "@capacitor/core";

const ua = () => (typeof navigator === "undefined" ? "" : navigator.userAgent);
export const isIos = () => /iPhone|iPad|iPod/i.test(ua()) || (/Macintosh/.test(ua()) && navigator.maxTouchPoints > 1);
export const isAndroid = () => /Android/i.test(ua());

/** Draait deze pagina in de ingebouwde browser van een app (WhatsApp, Facebook, Instagram ...)? */
export function inAppBrowser(): boolean {
  if (Capacitor.isNativePlatform()) return false;
  return /WhatsApp|FBAN|FBAV|FB_IAB|Instagram|Line\/|Snapchat|; wv\)/i.test(ua());
}

/** Een link die deze pagina opent in Safari (iPhone/iPad) of Chrome (Android). Anders null. */
export function inBrowserLink(url = window.location.href): string | null {
  if (!/^https:\/\//.test(url)) return null;
  if (isIos()) return `x-safari-${url}`;
  if (isAndroid()) {
    const zonder = url.replace(/^https:\/\//, "");
    return `intent://${zonder}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end`;
  }
  return null;
}

/** Mag deze pagina de microfoon (en camera) gebruiken? Vraagt het meteen, zodat ook het videovenster het daarna mag. */
export async function testMicrofoon(video: boolean): Promise<"ok" | "geweigerd" | "geen"> {
  if (!navigator.mediaDevices?.getUserMedia) return "geen";
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true, video });
    s.getTracks().forEach((t) => t.stop());
    return "ok";
  } catch (e) {
    const n = (e as DOMException).name;
    return n === "NotFoundError" || n === "OverconstrainedError" ? "geen" : "geweigerd";
  }
}
