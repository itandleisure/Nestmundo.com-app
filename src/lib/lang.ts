import type { Family, Member } from "./supabase";

export const LANGS = [
  { key: "nl", label: "Nederlands", flag: "🇳🇱" },
  { key: "es", label: "Español", flag: "🇪🇸" },
  { key: "en", label: "English", flag: "🇬🇧" },
] as const;

// Eigen keuze van de persoon, anders die van het gezin.
export const homeLang = (m?: Member | null, f?: Family | null) => m?.language ?? f?.language ?? "nl";
export const learnLang = (m?: Member | null, f?: Family | null) => m?.learn_language ?? f?.learn_language ?? "es";
