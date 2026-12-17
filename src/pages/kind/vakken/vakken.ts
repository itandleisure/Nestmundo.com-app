// Schoolvakken in Leren: Aardrijkskunde, Topografie, Geschiedenis en Natuur en techniek.
// Elk vak heeft een leerlijn per leeftijdsgroep (gekoppeld aan de groepen van de basisschool),
// en binnen elke groep 5 niveaus die vanzelf meelopen met wat het kind goed of fout doet.
// Eigen vragen en eigen ontwerp van Nestmundo.
import type { AgeBand } from "../../../lib/ageBands";
import type { Kaart } from "./kaart";
import { ui } from "../../../lib/taalpakket";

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

// themas: wat er in de leerlijn zit. algemeen: dezelfde leerlijn zonder Nederlandse onderwerpen (hunebedden, VOC),
// voor kinderen die niet over Nederland leren (zie inhoudLanden in topografie.ts).
export interface Leerlijn { groep: string; bouw: string; themas: string; algemeen?: string }

export interface Vak {
  id: VakId;
  naam: string;
  emoji: string;
  leerlijn: Record<AgeBand, Leerlijn>;
}

const G: Record<AgeBand, [string, string]> = {
  "3-5": [ui("ui.kind.vakken.vakken.schoolgroep.groep_1_2"), ui("ui.kind.vakken.vakken.onderbouw")],
  "6-7": [ui("ui.kind.vakken.vakken.schoolgroep.groep_3_4"), ui("ui.kind.vakken.vakken.onderbouw")],
  "8-9": [ui("ui.kind.vakken.vakken.schoolgroep.groep_5_6"), ui("ui.kind.vakken.vakken.middenbouw")],
  "10-12": [ui("ui.kind.vakken.vakken.schoolgroep.groep_7_8"), ui("ui.kind.vakken.vakken.bovenbouw")],
};
const lijn = (t: Record<AgeBand, string | [string, string]>) =>
  Object.fromEntries(Object.entries(t).map(([b, x]) => {
    const [themas, algemeen] = Array.isArray(x) ? x : [x, undefined];
    return [b, { groep: G[b as AgeBand][0], bouw: G[b as AgeBand][1], themas, algemeen }];
  })) as Record<AgeBand, Leerlijn>;

/** De onderwerpen van een leerlijn voor dit gezin: zonder Nederland in de lesstof de algemene versie. */
export const themasVoor = (l: Leerlijn, landen: readonly string[]) => (!landen.includes("NL") && l.algemeen) || l.themas;

export const VAKKEN: Vak[] = [
  {
    id: "aardrijkskunde", naam: ui("ui.kind.vakken.vakken.aardrijkskunde"), emoji: "🌍",
    leerlijn: lijn({
      "3-5": ui("ui.kind.vakken.vakken.weer_en_seizoenen_wat_trek"),
      "6-7": [ui("ui.kind.vakken.vakken.seizoenen_en_maanden_dijken_en"), ui("ui.kind.vakken.vakken.algemeen.aardrijkskunde_6_7")],
      "8-9": [ui("ui.kind.vakken.vakken.nederland_en_het_water_rivieren"), ui("ui.kind.vakken.vakken.algemeen.aardrijkskunde_8_9")],
      "10-12": ui("ui.kind.vakken.vakken.de_wereld_klimaat_evenaar_vulkanen"),
    }),
  },
  {
    id: "topografie", naam: ui("ui.kind.vakken.vakken.topografie"), emoji: "🗺️",
    leerlijn: lijn({
      "3-5": [ui("ui.kind.vakken.vakken.land_en_water_op_de"), ui("ui.kind.vakken.vakken.algemeen.topografie_3_5")],
      "6-7": ui("ui.kind.vakken.vakken.werelddelen_de_zee_de_bekendste"),
      "8-9": ui("ui.kind.vakken.vakken.alle_provincies_en_hun_hoofdsteden"),
      "10-12": ui("ui.kind.vakken.vakken.landen_en_hoofdsteden_van_europa"),
    }),
  },
  {
    id: "geschiedenis", naam: ui("ui.kind.vakken.vakken.geschiedenis"), emoji: "🏰",
    leerlijn: lijn({
      "3-5": ui("ui.kind.vakken.vakken.vroeger_en_nu_opa_en"),
      "6-7": [ui("ui.kind.vakken.vakken.hunebedden_romeinen_ridders_vikingen_wil"), ui("ui.kind.vakken.vakken.algemeen.geschiedenis_6_7")],
      "8-9": [ui("ui.kind.vakken.vakken.tijdvakken_middeleeuwen_gouden_eeuw_en"), ui("ui.kind.vakken.vakken.algemeen.geschiedenis_8_9")],
      "10-12": [ui("ui.kind.vakken.vakken.wereldoorlogen_anne_frank_watersnood_dek"), ui("ui.kind.vakken.vakken.algemeen.geschiedenis_10_12")],
    }),
  },
  {
    id: "natuur", naam: ui("ui.kind.vakken.vakken.natuur_en_techniek"), emoji: "🔬",
    leerlijn: lijn({
      "3-5": ui("ui.kind.vakken.vakken.dieren_en_hun_jongen_je"),
      "6-7": ui("ui.kind.vakken.vakken.insecten_en_zoogdieren_planten_ijs"),
      "8-9": ui("ui.kind.vakken.vakken.voedselketen_je_lichaam_zon_en"),
      "10-12": ui("ui.kind.vakken.vakken.cellen_en_dna_fotosynthese_zwaartekracht"),
    }),
  },
];

export const vakInfo = (id?: string) => VAKKEN.find((v) => v.id === id);
export const vakSubject = (id: VakId, band: AgeBand) => `${id}-${band}`;
export const VRAGEN_PER_RONDE = (band: AgeBand) => (band === "3-5" ? 5 : 8);
