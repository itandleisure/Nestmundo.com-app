// Nestmundo-huisstijl: de kleuren komen uit het logo (zie docs/huisstijl.md).
export const K = {
  navy: "#1f4e79", diep: "#163a5b", terra: "#c8643b", perzik: "#eba07a", honing: "#efc56b",
  blad: "#3aa66a", lucht: "#3d8fd1", zand: "#f7f3ee", wit: "#ffffff",
  // Afgeleide tinten (alleen voor schaduw en licht in tekeningen)
  bladDonker: "#2b8253", honingDonker: "#d9a441", luchtLicht: "#a9d0f0", perzikLicht: "#f8d6c2", terraDonker: "#a54f2c",
} as const;

// Tegelkleuren, in deze volgorde rondom gebruikt.
export type TegelKleur = "lucht" | "blad" | "honing" | "terra" | "perzik" | "navy";

// Vaste kleur en icoon per vak, zodat een kind een vak overal aan dezelfde kleur herkent.
export const VAK_STIJL: Record<string, { icoon: string; kleur: TegelKleur }> = {
  woordjes: { icoon: "woordjes", kleur: "lucht" },
  sommen: { icoon: "sommen", kleur: "honing" },
  klok: { icoon: "klok", kleur: "terra" },
  kassa: { icoon: "kassa", kleur: "blad" },
  tekenen: { icoon: "tekenen", kleur: "perzik" },
  voorlezen: { icoon: "voorlezen", kleur: "navy" },
  aardrijkskunde: { icoon: "aardrijkskunde", kleur: "blad" },
  topografie: { icoon: "topografie", kleur: "perzik" },
  geschiedenis: { icoon: "geschiedenis", kleur: "terra" },
  natuur: { icoon: "natuur", kleur: "honing" },
  // Spelletjes
  paartjes: { icoon: "paartjes", kleur: "lucht" },
  ballonnen: { icoon: "ballonnen", kleur: "perzik" },
  poetsen: { icoon: "poetsen", kleur: "blad" },
  vlieguit: { icoon: "vlieguit", kleur: "lucht" },
  kiezels: { icoon: "kiezels", kleur: "navy" },
  puzzels: { icoon: "puzzels", kleur: "terra" },
  pixels: { icoon: "pixels", kleur: "navy" },
  salto: { icoon: "salto", kleur: "terra" },
  oogst: { icoon: "oogst", kleur: "honing" },
  wolkenwereld: { icoon: "wolkenwereld", kleur: "lucht" },
  landjepik: { icoon: "landjepik", kleur: "blad" },
  feest: { icoon: "feest", kleur: "honing" },
  samen: { icoon: "samen", kleur: "terra" },
  kleurenstapel: { icoon: "kleurenstapel", kleur: "lucht" }, // kaartspel voor 2 tot 4 spelers (Viertal)
  cijferstenen: { icoon: "cijferstenen", kleur: "blad" }, // tegelspel met getallenrijen voor 2 tot 4 spelers (Viertal)
  eierpad: { icoon: "eierpad", kleur: "honing" }, // bordspel met gouden eitjes voor 2 tot 4 spelers (Viertal)
  vier: { icoon: "vierinhetnest", kleur: "lucht" }, // zelfde icoon als in de Spellenkast
  zee: { icoon: "zee", kleur: "lucht" },
  hokjes: { icoon: "hokjes", kleur: "honing" },
  drie: { icoon: "drieopeentak", kleur: "blad" },
  paar: { icoon: "paartjes", kleur: "perzik" }, // Paartjes Samen (online en bij het bellen)
  dam: { icoon: "dammen", kleur: "terra" },
  schaak: { icoon: "koningsjacht", kleur: "navy" },
  kast: { icoon: "kast", kleur: "perzik" },
  // Spellenkast
  drieopeentak: { icoon: "drieopeentak", kleur: "blad" },
  vierinhetnest: { icoon: "vierinhetnest", kleur: "lucht" },
  vogelzang: { icoon: "vogelzang", kleur: "honing" },
  kiekeboemollen: { icoon: "kiekeboemollen", kleur: "blad" },
  schuifplaatje: { icoon: "schuifplaatje", kleur: "lucht" },
  lantaarntjes: { icoon: "lantaarntjes", kleur: "navy" },
  kronkelworm: { icoon: "kronkelworm", kleur: "honing" },
  nestjesstapelen: { icoon: "nestjesstapelen", kleur: "terra" },
  schelpenstrand: { icoon: "schelpenstrand", kleur: "perzik" },
  raadhetwoord: { icoon: "raadhetwoord", kleur: "terra" },
  bessenflipper: { icoon: "bessenflipper", kleur: "terra" },
  takkentouwtjes: { icoon: "takkentouwtjes", kleur: "blad" },
  nestjestoren: { icoon: "nestjestoren", kleur: "honing" },
  verfplas: { icoon: "verfplas", kleur: "lucht" },
  hogerlager: { icoon: "hogerlager", kleur: "terra" },
  watkomterna: { icoon: "watkomterna", kleur: "perzik" },
  dagennacht: { icoon: "dagennacht", kleur: "navy" },
  zaadjeszaaien: { icoon: "zaadjeszaaien", kleur: "honing" },
  kleurcode: { icoon: "kleurcode", kleur: "blad" },
  // Pakket 2: uit het oude spellenportaal
  tellen: { icoon: "tellen", kleur: "lucht" },
  sorteren: { icoon: "sorteren", kleur: "honing" },
  patroon: { icoon: "patroon", kleur: "perzik" },
  nietbij: { icoon: "nietbij", kleur: "blad" },
  schaduw: { icoon: "schaduw", kleur: "navy" },
  legpuzzel: { icoon: "legpuzzel", kleur: "terra" },
  kronkelpad: { icoon: "kronkelpad", kleur: "honing" },
  xylofoon: { icoon: "xylofoon", kleur: "lucht" },
  rijmpjes: { icoon: "rijmpjes", kleur: "perzik" },
  letters: { icoon: "letters", kleur: "blad" },
  vijfletters: { icoon: "vijfletters", kleur: "navy" },
  dammen: { icoon: "dammen", kleur: "terra" },
  schaken: { icoon: "schaken", kleur: "lucht" },
  blokstapel: { icoon: "blokstapel", kleur: "navy" },
  kristalruil: { icoon: "kristalruil", kleur: "navy" },
  grijpmachine: { icoon: "grijpmachine", kleur: "perzik" },
  turbosprint: { icoon: "turbosprint", kleur: "honing" },
  poolen: { icoon: "poolen", kleur: "blad" },
  voetbal: { icoon: "voetbal", kleur: "lucht" },
  ontsnap: { icoon: "ontsnap", kleur: "terra" },
  hapvis: { icoon: "hapvis", kleur: "lucht" },
  bellenschieter: { icoon: "bellenschieter", kleur: "lucht" },
  blokkenkist: { icoon: "blokkenkist", kleur: "honing" },
  bessenketting: { icoon: "bessenketting", kleur: "blad" },
  heuvelcrosser: { icoon: "heuvelcrosser", kleur: "terra" },
  koppenduel: { icoon: "koppenduel", kleur: "navy" },
  // Puzzels
  sudoku: { icoon: "sudoku", kleur: "lucht" },
  woordzoeker: { icoon: "woordzoeker", kleur: "perzik" },
  kamers: { icoon: "kamers", kleur: "honing" },
  zonmaan: { icoon: "zonmaan", kleur: "navy" },
  tentjes: { icoon: "tentjes", kleur: "blad" },
  bruggen: { icoon: "bruggen", kleur: "lucht" },
  doolhof: { icoon: "doolhof", kleur: "terra" },
  verbind: { icoon: "verbind", kleur: "honing" },
  rebus: { icoon: "rebus", kleur: "blad" },
  kruiswoord: { icoon: "kruiswoord", kleur: "navy" },
  tegenpolen: { icoon: "tegenpolen", kleur: "perzik" },
  cijferleggen: { icoon: "cijferleggen", kleur: "terra" },
  verschillen: { icoon: "verschillen", kleur: "lucht" },
  speurneus: { icoon: "speurneus", kleur: "honing" },
};
export const vakStijl = (id: string) => VAK_STIJL[id] ?? { icoon: "ster", kleur: "lucht" as TegelKleur };

// 3-7 jaar: lichte dagstijl. 8-12 jaar: stoerdere avondstijl (net als bij de actiespellen).
export const nestThema = (band: string | null | undefined) => (band === "8-9" || band === "10-12" ? "nest-avond" : "nest-dag");
