import type { Family, Member } from "./supabase";
import { pakket, taalCodes } from "./taalpakket";

// De talen die de app kent, uit de taalpakketten (src/lib/taalpakket.ts). Een nieuw pakket = een nieuwe taal.
export const talen = () => taalCodes().map((key) => { const p = pakket(key)!; return { key, label: p.naam, flag: p.vlag }; });

// Eigen keuze van de persoon, anders die van het gezin.
export const homeLang = (m?: Member | null, f?: Family | null) => m?.language ?? f?.language ?? "nl";
export const learnLang = (m?: Member | null, f?: Family | null) => m?.learn_language ?? f?.learn_language ?? "es";
