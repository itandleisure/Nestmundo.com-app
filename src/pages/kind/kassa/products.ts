import { meertalig } from "../../../lib/taalpakket";
// Producten voor het kassaspel. Prijzen in centen.
// `whole` is een afgeronde prijs in hele euro's voor de jongste niveaus.
// De namen staan in de taalpakketten (src/taal/*.json, sleutel "kassa.<id>"), met lidwoord in de leertaal.
export interface Product { emoji: string; id: string; cents: number; whole: number; nl: string; es: string; en: string; [taal: string]: string | number }

const LIJST: [emoji: string, id: string, cents: number, whole: number][] = [
  ["🍎", "appel", 45, 1],
  ["🍌", "banaan", 35, 1],
  ["🍊", "sinaasappel", 40, 1],
  ["🍉", "watermeloen", 395, 4],
  ["🍓", "aardbeien", 250, 3],
  ["🍇", "druiven", 195, 2],
  ["🥕", "wortel", 25, 1],
  ["🍅", "tomaat", 30, 1],
  ["🥒", "komkommer", 65, 1],
  ["🥔", "aardappels", 175, 2],
  ["🍞", "brood", 135, 2],
  ["🥐", "croissant", 85, 1],
  ["🥛", "melk", 105, 1],
  ["🧀", "kaas", 350, 4],
  ["🥚", "eieren", 220, 2],
  ["🧈", "boter", 190, 2],
  ["🍚", "rijst", 125, 1],
  ["🍝", "pasta", 95, 1],
  ["🐟", "vis", 475, 5],
  ["🍗", "kip", 425, 4],
  ["🧃", "sapje", 80, 1],
  ["💧", "water", 55, 1],
  ["🍪", "koekjes", 150, 2],
  ["🍫", "chocolade", 115, 1],
  ["🍦", "ijsje", 275, 3],
  ["🍯", "honing", 325, 3],
  ["🧻", "wc-papier", 295, 3],
  ["🧼", "zeep", 145, 1],
];

export const PRODUCTS: Product[] = LIJST.map(([emoji, id, cents, whole]) =>
  meertalig("kassa." + id, { emoji, id, cents, whole }) as Product);

// Geld in centen. Getekend als eigen munten en briefjes, geen echte afbeeldingen.
export const COINS = [5, 10, 20, 50, 100, 200];
export const NOTES = [500, 1000, 2000];

export const euro = (cents: number, whole = false) =>
  whole ? `€${Math.round(cents / 100)}` : `€${Math.floor(cents / 100)},${String(cents % 100).padStart(2, "0")}`;

// Bedrag zo uitspreken dat een kind het begrijpt: "3 euro 25".
export const sayEuro = (cents: number) => {
  const e = Math.floor(cents / 100), c = cents % 100;
  if (e === 0) return `${c} cent`;
  return c ? `${e} euro ${c}` : `${e} euro`;
};
