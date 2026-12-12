import { heeftTekst, vertaald } from "../../../../lib/taalpakket";
// Gedeelde woordenschat voor de woordpuzzels (rebus, kruiswoord): alle woorden met een plaatje uit de
// woordzoeker-thema's en de leerwoordjes, per taal in hoofdletters zonder accenten.
import { WORDS } from "../../../../lib/words";
import { THEMAS } from "../woordzoeker/thema";
import { norm } from "../woordzoeker/engine";

// Een taal = een taalpakket met een alfabet voor de puzzels.
export type Taal = string;
export interface LexWoord { emoji: string; tekst: string; letters: string; nl: string; es: string; en: string; [taal: string]: string }

const cache = new Map<Taal, LexWoord[]>();

export function lexicon(taal: Taal): LexWoord[] {
  const hit = cache.get(taal);
  if (hit) return hit;
  const gezienWoord = new Set<string>();
  const gezienPlaatje = new Set<string>();
  const out: LexWoord[] = [];
  const alle = [...THEMAS.flatMap((t) => t.woorden), ...WORDS];
  for (const w of alle) {
    const letters = norm(w[taal]);
    // Eén woord per plaatje en per spelling, zodat het plaatje altijd maar één antwoord heeft.
    if (letters.length < 2 || /\s/.test(w[taal].trim()) || gezienWoord.has(letters) || gezienPlaatje.has(w.emoji)) continue;
    gezienWoord.add(letters);
    gezienPlaatje.add(w.emoji);
    out.push({ emoji: w.emoji, tekst: w[taal], letters, nl: w.nl, es: w.es, en: w.en });
  }
  cache.set(taal, out);
  return out;
}

export const ALFABET: Record<Taal, string> = vertaald("spel.lexicon.abcdefghijklmnopqrstuvwxyz");

export const isTaal = (x: string | undefined): x is Taal => !!x && heeftTekst(x, "spel.lexicon.abcdefghijklmnopqrstuvwxyz");
