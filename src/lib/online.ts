import { useEffect, useState } from "react";

// Heeft het toestel nu internet? Verandert vanzelf als de telefoon of tablet in vliegtuigstand gaat of weer verbinding heeft.
export function useOnline(): boolean {
  const [online, setOnline] = useState(() => typeof navigator === "undefined" ? true : navigator.onLine);
  useEffect(() => {
    const aan = () => setOnline(true);
    const uit = () => setOnline(false);
    window.addEventListener("online", aan);
    window.addEventListener("offline", uit);
    return () => { window.removeEventListener("online", aan); window.removeEventListener("offline", uit); };
  }, []);
  return online;
}
