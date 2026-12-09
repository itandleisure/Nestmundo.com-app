// Vragenbank: een vraag is [niveau 1-5, vraag, antwoorden (het eerste is goed), uitleg, plaatje?].
// Een antwoord dat met een plaatje begint ("🐄 koe") krijgt dat plaatje groot op de knop.
import type { AgeBand } from "../../../lib/ageBands";
import type { Optie, VakVraag } from "./vakken";

export type BankVraag = [number, string, string[], string, string?];
export type Bank = Record<AgeBand, BankVraag[]>;

export const schud = <T,>(a: T[]): T[] => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
};

export function optie(s: string): Optie {
  const m = s.match(/^(\S+)\s+(.+)$/);
  if (m && /^[^\p{L}\p{N}'"(]/u.test(m[1])) return { emoji: m[1], tekst: m[2] };
  if (/^[^\p{L}\p{N}'"(]+$/u.test(s)) return { emoji: s, tekst: "" };
  return { tekst: s };
}

// Zet een rij antwoorden (het eerste is goed) om naar geschudde opties.
export function maakOpties(antwoorden: string[]): { opties: Optie[]; goed: number } {
  const goedTekst = antwoorden[0];
  const s = schud(antwoorden);
  return { opties: s.map(optie), goed: s.indexOf(goedTekst) };
}

export function vanBank(b: BankVraag): VakVraag {
  const [, vraag, antwoorden, uitleg, plaatje] = b;
  return { vraag, plaatje, uitleg, ...maakOpties(antwoorden) };
}

// Kies n vragen rond het niveau: vooral van dit niveau en het niveau eronder, soms makkelijker.
// Vragen van de laatste rondes (op dit toestel onthouden) komen pas later terug.
export function kiesUitBank(bank: BankVraag[], niveau: number, n: number, onthoudKey: string): BankVraag[] {
  let recent: string[] = [];
  try { recent = JSON.parse(localStorage.getItem(onthoudKey) || "[]"); } catch { /* niets */ }
  const pool = bank.filter((q) => q[0] <= niveau);
  // Te weinig vragen op dit niveau? Vul aan met de makkelijkste vragen van het niveau erboven.
  const hoger = bank.filter((q) => q[0] > niveau).sort((a, b) => a[0] - b[0]);
  while (pool.length < n && hoger.length) pool.push(hoger.shift()!);
  const gewicht = (q: BankVraag) => (q[0] >= niveau - 1 ? 3 : 1) * (recent.includes(q[1]) ? 0.15 : 1);
  const gekozen: BankVraag[] = [];
  const rest = [...pool];
  while (gekozen.length < n && rest.length) {
    const tot = rest.reduce((s, q) => s + gewicht(q), 0);
    let r = Math.random() * tot, i = 0;
    for (; i < rest.length - 1; i++) { r -= gewicht(rest[i]); if (r <= 0) break; }
    gekozen.push(rest.splice(i, 1)[0]);
  }
  try { localStorage.setItem(onthoudKey, JSON.stringify([...gekozen.map((q) => q[1]), ...recent].slice(0, 30))); } catch { /* vol */ }
  return gekozen;
}
