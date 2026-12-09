// Schoolvakken in Leren: Aardrijkskunde, Topografie, Geschiedenis en Natuur en techniek.
// Elk vak heeft een leerlijn per leeftijdsgroep (gekoppeld aan de groepen van de basisschool),
// en binnen elke groep 5 niveaus die vanzelf meelopen met wat het kind goed of fout doet.
// Eigen vragen en eigen ontwerp van Nestmundo.
import type { AgeBand } from "../../../lib/ageBands";
import type { Kaart } from "./kaart";

export type VakId = "aardrijkskunde" | "topografie" | "geschiedenis" | "natuur";

export interface Optie { tekst: string; emoji?: string }

export interface VakVraag {
  vraag: string;
  plaatje?: string;           // groot plaatje boven de vraag
  opties: Optie[];            // al geschud; goed = index van het goede antwoord
  goed: number;
  uitleg: string;
  // Topografie
  kaart?: Kaart;
  tik?: string[];             // tik op de kaart: deze gebieden (of "zee") zijn goed
  kleuren?: Record<string, "doel" | "zacht">;
  punt?: { naam: string; x: number; y: number };
  silhouet?: boolean;
}

export interface Leerlijn { groep: string; bouw: string; themas: string }

export interface Vak {
  id: VakId;
  naam: string;
  emoji: string;
  leerlijn: Record<AgeBand, Leerlijn>;
}

const G: Record<AgeBand, [string, string]> = {
  "3-5": ["Groep 1-2", "onderbouw"],
  "6-7": ["Groep 3-4", "onderbouw"],
  "8-9": ["Groep 5-6", "middenbouw"],
  "10-12": ["Groep 7-8", "bovenbouw"],
};
const lijn = (t: Record<AgeBand, string>) =>
  Object.fromEntries(Object.entries(t).map(([b, themas]) => [b, { groep: G[b as AgeBand][0], bouw: G[b as AgeBand][1], themas }])) as Record<AgeBand, Leerlijn>;

export const VAKKEN: Vak[] = [
  {
    id: "aardrijkskunde", naam: "Aardrijkskunde", emoji: "🌍",
    leerlijn: lijn({
      "3-5": "Weer en seizoenen, wat trek je aan, strand, bos, berg en zee",
      "6-7": "Seizoenen en maanden, dijken en duinen, windrichtingen, kaart en legenda",
      "8-9": "Nederland en het water, rivieren, schaal, provincies, Spanje",
      "10-12": "De wereld: klimaat, evenaar, vulkanen, bevolking, tijdzones",
    }),
  },
  {
    id: "topografie", naam: "Topografie", emoji: "🗺️",
    leerlijn: lijn({
      "3-5": "Land en water op de kaart, vlaggen, de vorm van Nederland en Spanje",
      "6-7": "Werelddelen, de zee, de bekendste provincies",
      "8-9": "Alle provincies en hun hoofdsteden, grote steden, Spanje",
      "10-12": "Landen en hoofdsteden van Europa, regio's en steden van Spanje, oceanen",
    }),
  },
  {
    id: "geschiedenis", naam: "Geschiedenis", emoji: "🏰",
    leerlijn: lijn({
      "3-5": "Vroeger en nu, opa en oma, ridders en kastelen, dinosaurussen",
      "6-7": "Hunebedden, Romeinen, ridders, Vikingen, Willem van Oranje",
      "8-9": "Tijdvakken, middeleeuwen, Gouden Eeuw en VOC, Tachtigjarige Oorlog",
      "10-12": "Wereldoorlogen, Anne Frank, Watersnood, dekolonisatie, Spanje na Franco",
    }),
  },
  {
    id: "natuur", naam: "Natuur en techniek", emoji: "🔬",
    leerlijn: lijn({
      "3-5": "Dieren en hun jongen, je zintuigen, drijven en zinken, magneten",
      "6-7": "Insecten en zoogdieren, planten, ijs en stoom, stroom en lampjes",
      "8-9": "Voedselketen, je lichaam, zon en planeten, duurzame energie, hefbomen",
      "10-12": "Cellen en DNA, fotosynthese, zwaartekracht, licht, schakelingen, klimaat",
    }),
  },
];

export const vakInfo = (id?: string) => VAKKEN.find((v) => v.id === id);
export const vakSubject = (id: VakId, band: AgeBand) => `${id}-${band}`;
export const VRAGEN_PER_RONDE = (band: AgeBand) => (band === "3-5" ? 5 : 8);
