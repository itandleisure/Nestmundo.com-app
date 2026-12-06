// Woordjes voor het leren van een taal. Werkt ook voor kinderen die nog niet lezen:
// de app spreekt het woord uit en het kind kiest het juiste plaatje.
export interface Word { emoji: string; nl: string; es: string; en: string }

export const WORDS: Word[] = [
  { emoji: "🐶", nl: "hond", es: "perro", en: "dog" },
  { emoji: "🐱", nl: "kat", es: "gato", en: "cat" },
  { emoji: "🏠", nl: "huis", es: "casa", en: "house" },
  { emoji: "☀️", nl: "zon", es: "sol", en: "sun" },
  { emoji: "🌙", nl: "maan", es: "luna", en: "moon" },
  { emoji: "🍎", nl: "appel", es: "manzana", en: "apple" },
  { emoji: "🍌", nl: "banaan", es: "plátano", en: "banana" },
  { emoji: "💧", nl: "water", es: "agua", en: "water" },
  { emoji: "🍞", nl: "brood", es: "pan", en: "bread" },
  { emoji: "🥛", nl: "melk", es: "leche", en: "milk" },
  { emoji: "🚗", nl: "auto", es: "coche", en: "car" },
  { emoji: "🌳", nl: "boom", es: "árbol", en: "tree" },
  { emoji: "🌸", nl: "bloem", es: "flor", en: "flower" },
  { emoji: "🐟", nl: "vis", es: "pez", en: "fish" },
  { emoji: "🐦", nl: "vogel", es: "pájaro", en: "bird" },
  { emoji: "⚽", nl: "bal", es: "pelota", en: "ball" },
  { emoji: "📚", nl: "boek", es: "libro", en: "book" },
  { emoji: "🏫", nl: "school", es: "escuela", en: "school" },
  { emoji: "🌊", nl: "zee", es: "mar", en: "sea" },
  { emoji: "🏖️", nl: "strand", es: "playa", en: "beach" },
  { emoji: "🍦", nl: "ijsje", es: "helado", en: "ice cream" },
  { emoji: "🐴", nl: "paard", es: "caballo", en: "horse" },
  { emoji: "🐮", nl: "koe", es: "vaca", en: "cow" },
  { emoji: "🐭", nl: "muis", es: "ratón", en: "mouse" },
  { emoji: "👟", nl: "schoen", es: "zapato", en: "shoe" },
  { emoji: "🛏️", nl: "bed", es: "cama", en: "bed" },
  { emoji: "🚲", nl: "fiets", es: "bicicleta", en: "bicycle" },
  { emoji: "🍕", nl: "pizza", es: "pizza", en: "pizza" },
  { emoji: "👋", nl: "hallo", es: "hola", en: "hello" },
  { emoji: "🙏", nl: "dankjewel", es: "gracias", en: "thank you" },
];

export const VOICE: Record<string, string> = { es: "es-ES", en: "en-GB", nl: "nl-NL" };
export const LANG_NAME: Record<string, string> = { es: "Spaans", en: "Engels", nl: "Nederlands" };

export function speak(text: string, lang: string) {
  if (!("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = VOICE[lang] ?? "es-ES";
  u.rate = 0.85;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
