// Producten voor het kassaspel. Prijzen in centen.
// `whole` is een afgeronde prijs in hele euro's voor de jongste niveaus.
export interface Product { emoji: string; nl: string; es: string; en: string; cents: number; whole: number }

export const PRODUCTS: Product[] = [
  { emoji: "🍎", nl: "appel", es: "la manzana", en: "the apple", cents: 45, whole: 1 },
  { emoji: "🍌", nl: "banaan", es: "el plátano", en: "the banana", cents: 35, whole: 1 },
  { emoji: "🍊", nl: "sinaasappel", es: "la naranja", en: "the orange", cents: 40, whole: 1 },
  { emoji: "🍉", nl: "watermeloen", es: "la sandía", en: "the watermelon", cents: 395, whole: 4 },
  { emoji: "🍓", nl: "aardbeien", es: "las fresas", en: "the strawberries", cents: 250, whole: 3 },
  { emoji: "🍇", nl: "druiven", es: "las uvas", en: "the grapes", cents: 195, whole: 2 },
  { emoji: "🥕", nl: "wortel", es: "la zanahoria", en: "the carrot", cents: 25, whole: 1 },
  { emoji: "🍅", nl: "tomaat", es: "el tomate", en: "the tomato", cents: 30, whole: 1 },
  { emoji: "🥒", nl: "komkommer", es: "el pepino", en: "the cucumber", cents: 65, whole: 1 },
  { emoji: "🥔", nl: "aardappels", es: "las patatas", en: "the potatoes", cents: 175, whole: 2 },
  { emoji: "🍞", nl: "brood", es: "el pan", en: "the bread", cents: 135, whole: 2 },
  { emoji: "🥐", nl: "croissant", es: "el cruasán", en: "the croissant", cents: 85, whole: 1 },
  { emoji: "🥛", nl: "melk", es: "la leche", en: "the milk", cents: 105, whole: 1 },
  { emoji: "🧀", nl: "kaas", es: "el queso", en: "the cheese", cents: 350, whole: 4 },
  { emoji: "🥚", nl: "eieren", es: "los huevos", en: "the eggs", cents: 220, whole: 2 },
  { emoji: "🧈", nl: "boter", es: "la mantequilla", en: "the butter", cents: 190, whole: 2 },
  { emoji: "🍚", nl: "rijst", es: "el arroz", en: "the rice", cents: 125, whole: 1 },
  { emoji: "🍝", nl: "pasta", es: "la pasta", en: "the pasta", cents: 95, whole: 1 },
  { emoji: "🐟", nl: "vis", es: "el pescado", en: "the fish", cents: 475, whole: 5 },
  { emoji: "🍗", nl: "kip", es: "el pollo", en: "the chicken", cents: 425, whole: 4 },
  { emoji: "🧃", nl: "sapje", es: "el zumo", en: "the juice", cents: 80, whole: 1 },
  { emoji: "💧", nl: "water", es: "el agua", en: "the water", cents: 55, whole: 1 },
  { emoji: "🍪", nl: "koekjes", es: "las galletas", en: "the cookies", cents: 150, whole: 2 },
  { emoji: "🍫", nl: "chocolade", es: "el chocolate", en: "the chocolate", cents: 115, whole: 1 },
  { emoji: "🍦", nl: "ijsje", es: "el helado", en: "the ice cream", cents: 275, whole: 3 },
  { emoji: "🍯", nl: "honing", es: "la miel", en: "the honey", cents: 325, whole: 3 },
  { emoji: "🧻", nl: "wc-papier", es: "el papel higiénico", en: "the toilet paper", cents: 295, whole: 3 },
  { emoji: "🧼", nl: "zeep", es: "el jabón", en: "the soap", cents: 145, whole: 1 },
];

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
