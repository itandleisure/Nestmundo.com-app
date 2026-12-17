import { spreek } from "./stem";
import { huidigeLeesTaal, meertalig, perTaal } from "./taalpakket";
// Woordjes voor het leren van een taal. Werkt ook voor kinderen die nog niet lezen:
// de app spreekt het woord uit en het kind kiest het juiste plaatje.
// De woorden zelf staan in de taalpakketten (src/taal/*.json, sleutel "woord.<id>").
export interface Word { emoji: string; id: string; nl: string; es: string; en: string; [taal: string]: string }

const LIJST: [emoji: string, id: string][] = [
  ["🐶", "hond"],
  ["🐱", "kat"],
  ["🏠", "huis"],
  ["☀️", "zon"],
  ["🌙", "maan"],
  ["🍎", "appel"],
  ["🍌", "banaan"],
  ["💧", "water"],
  ["🍞", "brood"],
  ["🥛", "melk"],
  ["🚗", "auto"],
  ["🌳", "boom"],
  ["🌸", "bloem"],
  ["🐟", "vis"],
  ["🐦", "vogel"],
  ["⚽", "bal"],
  ["📚", "boek"],
  ["🏫", "school"],
  ["🌊", "zee"],
  ["🏖️", "strand"],
  ["🍦", "ijsje"],
  ["🐴", "paard"],
  ["🐮", "koe"],
  ["🐭", "muis"],
  ["👟", "schoen"],
  ["🛏️", "bed"],
  ["🚲", "fiets"],
  ["🍕", "pizza"],
  ["👋", "hallo"],
  ["🙏", "dankjewel"],
];

export const WORDS: Word[] = LIJST.map(([emoji, id]) => meertalig("woord." + id, { emoji, id }) as Word);

// Taalcode voor de stem van het toestel en de naam van de taal in het Nederlands, uit de taalpakketten.
export const VOICE = perTaal((p) => p.stem);
export const LANG_NAME = perTaal((p) => p.naam_nl);

// Een tekst in een andere taal dan de leestaal (de taal die het kind leert) spreekt de stem van die taal uit
// (zie "woord" in lib/stem.ts). Teksten in de leestaal blijven bij Nesto.
export function speak(text: string, lang: string) {
  const vreemd = lang.slice(0, 2).toLowerCase() !== huidigeLeesTaal();
  void spreek(text, lang, vreemd ? { karakter: "woord" } : {});
}
