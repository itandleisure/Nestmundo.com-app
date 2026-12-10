import type { AgeLevel } from "../../../../lib/ageLevel";
import type { RoundResult } from "../../../../lib/gameLevel";

// Gedeelde hulpjes voor de spellen in de Spellenkast (klassieke spelregels, eigen naam en eigen ontwerp).
export interface SpelProps { lang?: string; band?: AgeLevel; startLevel?: number; onRound?: (r: RoundResult) => void }
export const GROEP: Record<AgeLevel, number> = { "3-5": 0, "6-7": 1, "8-9": 2, "10-12": 3 };
export const kleuter = (band: AgeLevel) => band === "3-5";
export const leest = (band: AgeLevel) => band === "3-5" || band === "6-7"; // uitleg automatisch voorlezen
export const kies = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

// Stukken voor bordspellen: het kind speelt met blaadjes, de vogels van Nesto met bessen.
export function Blad({ klein }: { klein?: boolean }) {
  return <svg className={`ks-stuk ${klein ? "klein" : ""}`} viewBox="0 0 100 100" aria-hidden="true">
    <path d="M18 82C14 44 40 14 84 16c2 44-26 70-66 66z" fill="#3aa66a" />
    <path d="M24 76C40 58 56 42 74 26" stroke="#2b8253" strokeWidth="6" strokeLinecap="round" fill="none" />
    <path d="M30 40c6-10 16-16 26-18" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".8" />
  </svg>;
}
export function Bes({ klein }: { klein?: boolean }) {
  return <svg className={`ks-stuk ${klein ? "klein" : ""}`} viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="56" r="32" fill="#c8643b" />
    <path d="M50 24c0-8 6-12 12-12M50 24c-6-6-14-6-18-2" stroke="#2b8253" strokeWidth="6" strokeLinecap="round" fill="none" />
    <path d="M34 46a18 18 0 0 1 10-10" stroke="#f8d6c2" strokeWidth="6" strokeLinecap="round" fill="none" />
  </svg>;
}
