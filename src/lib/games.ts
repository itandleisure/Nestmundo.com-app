// Alle spelletjes met de leeftijdsgroepen waarvoor ze bedoeld zijn.
// Een kind ziet standaard alleen de spellen van zijn eigen groep. Een ouder kan in Beheer > Leerstof
// per kind spellen aan- of uitzetten (family_members.games; leeg = volgens de leeftijdsgroep).
import type { Member } from "./supabase";
import type { AgeLevel } from "./ageLevel";
import { ui } from "./taalpakket";

export type SpelId = "paartjes" | "ballonnen" | "poetsen" | "vlieguit" | "kiezels" | "puzzels" | "pixels" | "salto" | "oogst" | "landjepik" | "feest" | "kleurenstapel" | "eierpad" | "cijferstenen"
  | "samen" | "zee" | "hokjes" | "wolkenwereld" | KastId;

// De spellen die vroeger samen achter één tegel "Spellenkast" zaten. Nu heeft elk spel een eigen tegel
// (de spellen zelf staan nog in src/pages/kind/games/kast/). "6+" = niet voor kleuters.
const KAST: [KastId, string, "alle" | "6+"][] = [
  ["drieopeentak", "drie-op-een-tak", "alle"], ["vierinhetnest", "vier-in-het-nest", "alle"], ["vogelzang", "vogelzang", "alle"],
  ["kiekeboemollen", "kiekeboe-mollen", "alle"], ["schuifplaatje", "schuifplaatje", "alle"], ["lantaarntjes", "lantaarntjes", "6+"],
  ["kronkelworm", "kronkelworm", "6+"], ["nestjesstapelen", "nestjes-stapelen", "6+"], ["schelpenstrand", "schelpenstrand", "6+"],
  ["raadhetwoord", "raad-het-woord", "6+"], ["bessenflipper", "bessenflipper", "alle"], ["takkentouwtjes", "takken-en-touwtjes", "alle"],
  ["nestjestoren", "nestjestoren", "alle"], ["verfplas", "verfplas", "alle"], ["hogerlager", "hoger-of-lager", "alle"],
  ["watkomterna", "wat-komt-erna", "alle"], ["dagennacht", "dag-en-nacht", "6+"], ["zaadjeszaaien", "zaadjes-zaaien", "6+"],
  ["kleurcode", "kleurcode", "6+"], ["tellen", "tellen", "alle"], ["sorteren", "sorteren", "alle"], ["patroon", "patroon", "alle"],
  ["nietbij", "wat-hoort-er-niet-bij", "alle"], ["schaduw", "schaduw-zoeken", "alle"], ["legpuzzel", "legpuzzel", "alle"],
  ["xylofoon", "xylofoon", "alle"], ["rijmpjes", "rijmpjes", "alle"], ["letters", "letters-schrijven", "alle"],
  ["kronkelpad", "kronkelpad", "alle"], ["dammen", "dammen", "alle"], ["schaken", "schaken", "6+"], ["vijfletters", "vijf-letters", "6+"],
  ["grijpmachine", "grijpmachine", "alle"], ["turbosprint", "turbosprint", "alle"], ["voetbal", "voetbal", "alle"], ["ontsnap", "ontsnap", "alle"],
  ["blokstapel", "blokstapel", "alle"], ["poolen", "poolen", "alle"], ["kristalruil", "kristalruil", "alle"], ["hapvis", "hapvis", "alle"],
  ["bellenschieter", "bellenschieter", "alle"], ["blokkenkist", "blokkenkist", "alle"], ["bessenketting", "bessenketting", "alle"], ["heuvelcrosser", "heuvelcrosser", "alle"], ["koppenduel", "koppenduel", "alle"],
];
export type KastId = "drieopeentak" | "vierinhetnest" | "vogelzang" | "kiekeboemollen" | "schuifplaatje" | "lantaarntjes" | "kronkelworm"
  | "nestjesstapelen" | "schelpenstrand" | "raadhetwoord" | "bessenflipper" | "takkentouwtjes" | "nestjestoren" | "verfplas" | "hogerlager"
  | "watkomterna" | "dagennacht" | "zaadjeszaaien" | "kleurcode" | "tellen" | "sorteren" | "patroon" | "nietbij" | "schaduw" | "legpuzzel"
  | "xylofoon" | "rijmpjes" | "letters" | "kronkelpad" | "dammen" | "schaken" | "vijfletters" | "grijpmachine" | "turbosprint" | "voetbal"
  | "ontsnap" | "blokstapel" | "poolen" | "kristalruil" | "hapvis"
  | "bellenschieter" | "blokkenkist" | "bessenketting" | "heuvelcrosser" | "koppenduel";
export const KAST_IDS = KAST.map(([id]) => id);
export const isKastSpel = (id: string | null): id is KastId => !!id && (KAST_IDS as string[]).includes(id);
export const ALLE_GROEPEN: AgeLevel[] = ["3-5", "6-7", "8-9", "10-12"];

export const SPELLEN: { id: SpelId; emoji: string; naam: string; groepen: AgeLevel[] }[] = [
  { id: "paartjes", emoji: "🃏", naam: ui("ui.lib.games.paartjes_zoeken"), groepen: ALLE_GROEPEN },
  { id: "ballonnen", emoji: "🎈", naam: ui("ui.lib.games.ballonnen_prikken"), groepen: ["3-5", "6-7"] },
  { id: "poetsen", emoji: "🪥", naam: ui("ui.lib.games.tanden_poetsen"), groepen: ["3-5", "6-7"] },
  { id: "vlieguit", emoji: "🪺", naam: ui("ui.lib.games.vlieg_uit"), groepen: ALLE_GROEPEN },
  { id: "kiezels", emoji: "🪨", naam: ui("ui.lib.games.kiezels"), groepen: ALLE_GROEPEN },
  { id: "puzzels", emoji: "🧩", naam: ui("ui.lib.games.puzzels"), groepen: ALLE_GROEPEN },
  { id: "pixels", emoji: "🎨", naam: ui("ui.lib.games.pixelnest"), groepen: ALLE_GROEPEN },
  { id: "salto", emoji: "🧃", naam: ui("ui.lib.games.hup_pakkie"), groepen: ALLE_GROEPEN },
  { id: "oogst", emoji: "🚜", naam: ui("ui.lib.games.oogstmeester"), groepen: ALLE_GROEPEN },
  // Wolkenwereld: eigen 3D-avonturenwereld met een poppetje om aan te kleden, een hindernisbaan en minigames (src/pages/kind/games/wolkenwereld/).
  { id: "wolkenwereld", emoji: "☁️", naam: ui("ui.lib.games.wolkenwereld"), groepen: ALLE_GROEPEN },
  { id: "landjepik", emoji: "🟩", naam: ui("ui.lib.games.landjepik"), groepen: ALLE_GROEPEN },
  // Feestspel: korte minigames voor 1 tot 4 spelers op één tablet (src/pages/kind/games/feest/).
  { id: "feest", emoji: "🎉", naam: ui("ui.lib.games.feestspel"), groepen: ALLE_GROEPEN },
  // Kleurenstapel: kaartspel voor 2 tot 4 spelers, offline of online via de wachtruimte (src/pages/kind/games/viertal/).
  { id: "kleurenstapel", emoji: "🃏", naam: ui("ui.lib.games.kleurenstapel"), groepen: ALLE_GROEPEN },
  // Eierpad: bordspel met dobbelsteen, gouden eitjes en minispelletjes voor 2 tot 4 spelers (ook via de wachtruimte).
  { id: "eierpad", emoji: "🥚", naam: ui("ui.lib.games.eierpad"), groepen: ALLE_GROEPEN },
  // Cijferstenen: tegelspel met getallenrijen voor 2 tot 4 spelers (ook via de wachtruimte).
  { id: "cijferstenen", emoji: "🔢", naam: ui("ui.lib.games.cijferstenen"), groepen: ALLE_GROEPEN },
  // Spellen voor twee spelers: online met broertjes, zusjes en vriendjes (src/pages/kind/games/samen/).
  // Vier in het Nest en Drie op een Tak tegen de computer hebben een eigen tegel (hieronder); online in Samen spelen.
  { id: "samen", emoji: "🌍", naam: ui("ui.lib.games.samen_spelen"), groepen: ALLE_GROEPEN },
  { id: "zee", emoji: "⛵", naam: ui("ui.lib.games.zeezoeker"), groepen: ALLE_GROEPEN },
  { id: "hokjes", emoji: "🔲", naam: ui("ui.lib.games.hokjespik"), groepen: ALLE_GROEPEN },
  ...KAST.map(([id, sleutel, groep]) => ({ id, emoji: "🎲", naam: ui(`spel.spellenkast.${sleutel}`), groepen: groep === "alle" ? ALLE_GROEPEN : ALLE_GROEPEN.slice(1) })),
];

// Een opgeslagen keuze van een ouder van vóór de losse tegels: "kast" betekent alle spellen die in de Spellenkast zaten.
export const zonderKast = (lijst: string[] | null | undefined): SpelId[] | null =>
  lijst ? [...new Set(lijst.flatMap((x) => (x === "kast" ? KAST_IDS : [x])))] as SpelId[] : null;

export const standaardSpellen = (band: AgeLevel): SpelId[] => SPELLEN.filter((s) => s.groepen.includes(band)).map((s) => s.id);

// Welke spellen ziet dit kind (of deze ouder die zelf speelt in een gekozen groep)?
export function zichtbareSpellen(member: Member | null | undefined, band: AgeLevel): SpelId[] {
  const eigen = member?.role === "child" ? zonderKast(member.games as string[] | null | undefined) : null;
  return eigen ?? standaardSpellen(band);
}

export const groepenTekst = (g: AgeLevel[]) =>
  g.length === ALLE_GROEPEN.length ? ui("ui.lib.games.alle_leeftijden") : `${g[0].split("-")[0]} tot ${g[g.length - 1].split("-")[1]} jaar`;
