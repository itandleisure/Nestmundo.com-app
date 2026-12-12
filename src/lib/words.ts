import { spreek } from "./stem";
import { meertalig, perTaal } from "./taalpakket";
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

export function speak(text: string, lang: string) {
  void spreek(text, lang);
}
