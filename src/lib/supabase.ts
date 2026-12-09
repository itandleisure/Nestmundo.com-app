import { createClient } from "@supabase/supabase-js";

// Dit zijn openbare gegevens; de beveiliging zit in de database-regels.
const url = import.meta.env.VITE_SUPABASE_URL ?? "https://pnudjevqmhnqdcarcuor.supabase.co";
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_JqzgaMnUN54I7CwBku3Asw_skw3-a0H";

if (!key) console.warn("VITE_SUPABASE_PUBLISHABLE_KEY ontbreekt");

export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

export const functionsUrl = `${url}/functions/v1`;
export const publishableKey = key;

export type Role = "owner" | "parent" | "child" | "grandparent";

export interface Member {
  id: string;
  family_id: string;
  user_id: string | null;
  role: Role;
  display_name: string;
  avatar: string;
  birth_year: number | null;
  age_band: "3-5" | "6-7" | "8-9" | "10-12" | null;
  last_seen_at: string | null;
  home_sections?: string[] | null;
  home_order?: string[] | null;
  learn_subjects?: string[] | null;
  games?: string[] | null;
  language?: string | null;
  learn_language?: string | null;
}

export interface Family {
  id: string;
  name: string;
  language: string;
  learn_language: string | null;
  goals: string[];
  onboarded_at: string | null;
  timezone: string;
}

export interface SectionStatus {
  enabled: boolean;
  daily_limit_minutes: number | null;
  used_seconds: number;
  remaining_seconds: number | null;
}

export interface PlaytimeStatus {
  day: string;
  base_minutes: number;
  earned_minutes: number;
  max_earn_minutes: number;
  bonus_minutes: number;
  total_minutes: number;
  used_seconds: number;
  remaining_seconds: number;
  youtube_kids_mode: boolean;
  sections: Record<"games" | "videos" | "learn", SectionStatus>;
}

export const isParent = (r?: Role) => r === "owner" || r === "parent";

// Vriendelijke foutmelding in het Nederlands.
export function errText(e: unknown): string {
  const msg = (e as { message?: string })?.message ?? String(e);
  if (/Invalid login credentials/i.test(msg)) return "E-mailadres of wachtwoord klopt niet.";
  if (/Email not confirmed/i.test(msg)) return "Bevestig eerst je e-mailadres via de link in je mail.";
  if (/already registered/i.test(msg)) return "Er bestaat al een account met dit e-mailadres.";
  // Supabase controleert nieuwe wachtwoorden tegen bekende gelekte wachtwoorden (HaveIBeenPwned).
  if (/known to be weak|pwned|leaked/i.test(msg))
    return "Dit wachtwoord is eerder uitgelekt bij een ander bedrijf en is daardoor niet veilig. Kies een ander wachtwoord.";
  if (/Password should be/i.test(msg)) return "Kies een wachtwoord van minstens 8 tekens.";
  return msg;
}
