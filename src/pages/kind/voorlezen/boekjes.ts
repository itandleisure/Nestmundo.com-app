// Voorleesboekjes: eigen verhaaltjes van Nestmundo (zelf geschreven, eigen figuren, vrij van rechten van anderen).
// Elke bladzijde heeft een plaatje en een stukje tekst. De app leest voor (of de stem van papa, mama, opa of oma)
// en slaat de bladzijde om als de stem klaar is. Alles staat hier in de code, dus het werkt zonder internet.
//
// Nieuw boekje erbij? Voeg het onderaan toe. Houd de tekst per leeftijdsgroep:
// 3-5 één of twee korte zinnen, 6-7 korte zinnen met makkelijke woorden, 8-9 een paar zinnen, 10-12 een alinea.
// Let op: verander je de tekst van een bladzijde, dan passen opnames die gezinnen al maakten misschien niet meer.

import type { AgeBand } from "../../../lib/ageBands";
import { ui } from "../../../lib/taalpakket";

export type Soort =
  | "vogel" | "nest" | "ei" | "boom" | "struik" | "bloem" | "zon" | "maan" | "ster" | "wolk" | "regen" | "berg" | "rots"
  | "huis" | "vuurtoren" | "toren" | "boot" | "vis" | "slak" | "egel" | "hond" | "kat" | "bal" | "appel" | "mens"
  | "kaart" | "brief" | "blad" | "lichtbundel" | "golf" | "hartje" | "tekst" | "figuur" | "vallster";

export interface Ding {
  t: Soort;
  x: number;
  y: number;
  s?: number;          // grootte (1 = normaal)
  k?: string;          // kleur
  k2?: string;         // tweede kleur (haar, dak, kuif)
  v?: string;          // variant, bijv. "vlieg", "herfst", "lang bril", "aan"
  r?: number;          // draaien in graden
  spiegel?: boolean;   // andere kant op kijken
  anim?: "zweef" | "wiebel" | "spring" | "drijf" | "val";
}

export interface Tafereel {
  lucht: "dag" | "avond" | "nacht" | "storm";
  grond: "gras" | "bos" | "herfst" | "zand" | "strand" | "zee" | "binnen" | "dorp" | "lucht";
  dingen: Ding[];
}

export interface Bladzijde { tekst: string; plaatje: Tafereel }

// Soort verhaal, voor de boekenkast van 6 tot 12 jaar (kleuters zien dit niet).
export type Genre = "spanning" | "avontuur" | "grappig" | "rustig";

export interface Hoofdstuk { titel: string; vanaf: number } // vanaf: index van de eerste bladzijde

export interface Boekje {
  id: string;
  titel: string;
  groep: AgeBand;
  bladzijden: Bladzijde[];
  genre?: Genre;
  kleur?: string;            // kleur van de omslag in de boekenkast
  hoofdstukken?: Hoofdstuk[]; // boeken met hoofdstukken (8-12 jaar); zonder: één kort verhaal
}

const PIP = "#f4a261", MAMA = "#e76f51", PAPA = "#2a9d8f", BRAM = "#c68b59";

export const BOEKJES: Boekje[] = [
  {
    id: "pip-vliegt-uit", titel: ui("ui.kind.voorlezen.boekjes.pip_vliegt_uit"), groep: "3-5",
    bladzijden: [
      { tekst: ui("ui.kind.voorlezen.boekjes.dit_is_pip_pip_woont"), plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "zon", x: 60, y: 50 }, { t: "wolk", x: 320, y: 45, anim: "drijf" },
        { t: "boom", x: 210, y: 240, s: 1.35 }, { t: "nest", x: 250, y: 118 }, { t: "vogel", x: 250, y: 108, k: PIP, anim: "wiebel" },
        { t: "bloem", x: 70, y: 235 }, { t: "bloem", x: 340, y: 228, k: "#f6bd60" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.mama_vliegt_papa_vliegt_pip"), plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "wolk", x: 90, y: 60, anim: "drijf" }, { t: "boom", x: 300, y: 250, s: 1.35 },
        { t: "nest", x: 340, y: 128 }, { t: "vogel", x: 338, y: 118, k: PIP, spiegel: true },
        { t: "vogel", x: 110, y: 120, s: 1.4, k: MAMA, v: "vlieg", anim: "zweef" }, { t: "vogel", x: 190, y: 80, s: 1.4, k: PAPA, v: "vlieg", anim: "zweef" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.pip_klappert_met_de_vleugels"), plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "zon", x: 340, y: 50 }, { t: "boom", x: 180, y: 250, s: 1.35 }, { t: "nest", x: 220, y: 128 },
        { t: "vogel", x: 220, y: 112, s: 1.2, k: PIP, v: "vlieg", anim: "spring" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.oei_pip_valt_zacht_in"), plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "boom", x: 320, y: 250, s: 1.35 }, { t: "struik", x: 110, y: 236, s: 1.3 },
        { t: "bloem", x: 150, y: 238 }, { t: "bloem", x: 175, y: 240, k: "#f6bd60" }, { t: "bloem", x: 200, y: 236, k: "#9d4edd" },
        { t: "bloem", x: 225, y: 240 }, { t: "vogel", x: 188, y: 212, k: PIP, r: -20, anim: "wiebel" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.nog_een_keer_flap_flap"), plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "zon", x: 70, y: 55 }, { t: "wolk", x: 300, y: 60, anim: "drijf" },
        { t: "vogel", x: 200, y: 140, s: 1.6, k: PIP, v: "vlieg", anim: "zweef" },
        { t: "bloem", x: 60, y: 238 }, { t: "bloem", x: 340, y: 238, k: "#9d4edd" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.hoog_in_de_lucht_zingt"), plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "wolk", x: 80, y: 70, anim: "drijf" }, { t: "wolk", x: 330, y: 50, s: .8, anim: "drijf" },
        { t: "vogel", x: 120, y: 150, s: 1.3, k: MAMA, v: "vlieg", anim: "zweef" }, { t: "vogel", x: 200, y: 110, s: 1.3, k: PIP, v: "vlieg", anim: "zweef" },
        { t: "vogel", x: 280, y: 150, s: 1.3, k: PAPA, v: "vlieg", anim: "zweef" }, { t: "hartje", x: 230, y: 70 }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.moe_en_blij_gaat_pip"), plaatje: { lucht: "nacht", grond: "gras", dingen: [
        { t: "maan", x: 80, y: 60 }, { t: "ster", x: 150, y: 40 }, { t: "ster", x: 330, y: 30 }, { t: "ster", x: 370, y: 80 }, { t: "ster", x: 40, y: 120 },
        { t: "boom", x: 230, y: 250, s: 1.35 }, { t: "nest", x: 270, y: 128 },
        { t: "vogel", x: 255, y: 118, s: .9, k: MAMA }, { t: "vogel", x: 270, y: 116, k: PIP }, { t: "vogel", x: 288, y: 118, s: .9, k: PAPA, spiegel: true }] } },
    ],
  },
  {
    id: "waar-is-de-rode-bal", titel: ui("ui.kind.voorlezen.boekjes.waar_is_de_rode_bal"), groep: "3-5",
    bladzijden: [
      { tekst: ui("ui.kind.voorlezen.boekjes.dit_is_bram_de_hond"), plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "zon", x: 340, y: 50 }, { t: "huis", x: 80, y: 205 }, { t: "hond", x: 210, y: 235, s: 1.6, k: BRAM }, { t: "bal", x: 300, y: 235, s: 1.2 }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.bram_gooit_de_bal_hup"), plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "wolk", x: 100, y: 50, anim: "drijf" }, { t: "hond", x: 120, y: 235, s: 1.6, k: BRAM, anim: "spring" }, { t: "bal", x: 320, y: 90, v: "stuiter" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.is_de_bal_bij_de"), plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "hond", x: 90, y: 235, s: 1.3, k: BRAM }, { t: "slak", x: 220, y: 236, s: 1.5, anim: "wiebel" }, { t: "bloem", x: 320, y: 240, s: 1.6, k: "#e63946" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.is_de_bal_bij_de_2"), plaatje: { lucht: "dag", grond: "strand", dingen: [
        { t: "zon", x: 60, y: 50 }, { t: "boot", x: 300, y: 196, s: 1.3, k: "#e63946" }, { t: "vis", x: 180, y: 200, s: 1.2, anim: "zweef" },
        { t: "golf", x: 200, y: 180 }, { t: "hond", x: 90, y: 245, s: 1.3, k: BRAM }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.is_de_bal_bij_de_3"), plaatje: { lucht: "dag", grond: "bos", dingen: [
        { t: "boom", x: 330, y: 220, s: 1.1 }, { t: "egel", x: 220, y: 235, s: 1.6 }, { t: "appel", x: 290, y: 236, s: 1.2 }, { t: "hond", x: 90, y: 238, s: 1.3, k: BRAM }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.kijk_daar_in_de_struik"), plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "struik", x: 260, y: 236, s: 1.8 }, { t: "bal", x: 262, y: 206, anim: "wiebel" }, { t: "hond", x: 110, y: 236, s: 1.5, k: BRAM, anim: "spring" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.bram_is_blij_woef_woef"), plaatje: { lucht: "avond", grond: "gras", dingen: [
        { t: "zon", x: 330, y: 150, s: 1.2 }, { t: "huis", x: 70, y: 205, v: "licht" }, { t: "hond", x: 210, y: 236, s: 1.7, k: BRAM, anim: "spring" },
        { t: "bal", x: 285, y: 236 }, { t: "hartje", x: 255, y: 120 }] } },
    ],
  },
  {
    id: "het-nest-aan-zee", titel: ui("ui.kind.voorlezen.boekjes.het_nest_aan_zee"), groep: "6-7",
    bladzijden: [
      { tekst: ui("ui.kind.voorlezen.boekjes.het_wordt_koud_in_het"), plaatje: { lucht: "storm", grond: "herfst", dingen: [
        { t: "wolk", x: 100, y: 50, k: "#dfe3ea", anim: "drijf" }, { t: "boom", x: 220, y: 240, s: 1.35, v: "herfst" }, { t: "nest", x: 262, y: 130 },
        { t: "vogel", x: 262, y: 120, k: PIP }, { t: "blad", x: 120, y: 120 }, { t: "blad", x: 330, y: 90, k: "#d4542b" }, { t: "blad", x: 80, y: 180, k: "#f0a330" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.papa_vogel_zegt_we_gaan"), plaatje: { lucht: "storm", grond: "herfst", dingen: [
        { t: "boom", x: 200, y: 240, s: 1.35, v: "kaal" }, { t: "nest", x: 230, y: 140 },
        { t: "vogel", x: 212, y: 130, k: PAPA, s: 1.2 }, { t: "vogel", x: 240, y: 128, k: PIP, spiegel: true }, { t: "zon", x: 350, y: 60, s: .6 }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.tjip_is_een_beetje_bang"), plaatje: { lucht: "avond", grond: "herfst", dingen: [
        { t: "boom", x: 200, y: 240, s: 1.35, v: "kaal" }, { t: "nest", x: 230, y: 140 }, { t: "vogel", x: 230, y: 128, s: 1.2, k: PIP, r: -8 }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.ze_vliegen_over_de_bergen"), plaatje: { lucht: "dag", grond: "zee", dingen: [
        { t: "berg", x: 110, y: 160 }, { t: "berg", x: 230, y: 160, s: .7, k: "#a3acbd" }, { t: "golf", x: 120, y: 200 }, { t: "golf", x: 300, y: 230 },
        { t: "vogel", x: 230, y: 90, k: PAPA, s: 1.1, v: "vlieg", anim: "zweef" }, { t: "vogel", x: 280, y: 110, k: PIP, v: "vlieg", anim: "zweef" },
        { t: "vogel", x: 320, y: 85, k: MAMA, s: 1.1, v: "vlieg", anim: "zweef" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.daar_is_het_nieuwe_land"), plaatje: { lucht: "dag", grond: "strand", dingen: [
        { t: "zon", x: 330, y: 55 }, { t: "boom", x: 70, y: 240, s: 1.1, v: "olijf" }, { t: "golf", x: 220, y: 185 },
        { t: "vogel", x: 220, y: 236, k: PIP, anim: "spring" }, { t: "vogel", x: 270, y: 236, s: 1.2, k: MAMA, spiegel: true }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.een_vogel_met_een_rode"), plaatje: { lucht: "dag", grond: "strand", dingen: [
        { t: "zon", x: 60, y: 50 }, { t: "vogel", x: 150, y: 236, s: 1.4, k: PIP }, { t: "vogel", x: 260, y: 236, s: 1.4, k: "#6c757d", k2: "#e63946", spiegel: true, anim: "wiebel" },
        { t: "tekst", x: 260, y: 160, v: ui("ui.kind.voorlezen.boekjes.hola") }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.dan_zegt_tjip_ook_hola"), plaatje: { lucht: "dag", grond: "strand", dingen: [
        { t: "vogel", x: 160, y: 236, s: 1.4, k: PIP, anim: "spring" }, { t: "vogel", x: 240, y: 236, s: 1.4, k: "#6c757d", k2: "#e63946", spiegel: true, anim: "spring" },
        { t: "tekst", x: 160, y: 160, v: ui("ui.kind.voorlezen.boekjes.hola") }, { t: "hartje", x: 200, y: 140 }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.samen_bouwen_ze_een_nest"), plaatje: { lucht: "avond", grond: "strand", dingen: [
        { t: "zon", x: 320, y: 140, s: 1.2 }, { t: "boom", x: 150, y: 240, s: 1.2, v: "olijf" }, { t: "nest", x: 150, y: 150 },
        { t: "vogel", x: 135, y: 140, k: PIP }, { t: "vogel", x: 165, y: 140, k: "#6c757d", k2: "#e63946", spiegel: true }] } },
    ],
  },
  {
    id: "sam-neemt-de-tijd", titel: ui("ui.kind.voorlezen.boekjes.sam_neemt_de_tijd"), groep: "6-7",
    bladzijden: [
      { tekst: ui("ui.kind.voorlezen.boekjes.sam_de_slak_is_langzaam"), plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "zon", x: 60, y: 50 }, { t: "slak", x: 200, y: 236, s: 2 }, { t: "bloem", x: 330, y: 238 }, { t: "struik", x: 70, y: 236 }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.bram_de_hond_rent_voorbij"), plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "slak", x: 110, y: 236, s: 1.5 }, { t: "hond", x: 270, y: 236, s: 1.5, k: BRAM, anim: "spring" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.pip_vliegt_voorbij_kom_op"), plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "wolk", x: 300, y: 50, anim: "drijf" }, { t: "slak", x: 130, y: 236, s: 1.5 }, { t: "vogel", x: 270, y: 110, s: 1.3, k: PIP, v: "vlieg", anim: "zweef" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.sam_kruipt_verder_dan_ziet"), plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "slak", x: 140, y: 236, s: 1.5 }, { t: "ei", x: 250, y: 232, s: 1.8, k: "#bde0fe", anim: "wiebel" }, { t: "bloem", x: 300, y: 236, k: "#f6bd60" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.dat_ei_is_uit_het"), plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "boom", x: 340, y: 250, s: 1.2 }, { t: "slak", x: 110, y: 236, s: 1.3 }, { t: "ei", x: 180, y: 234, s: 1.5 },
        { t: "hond", x: 250, y: 236, s: 1.2, k: BRAM, spiegel: true }, { t: "vogel", x: 200, y: 150, k: PIP, v: "vlieg", anim: "zweef" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.bram_tilt_het_ei_heel"), plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "boom", x: 260, y: 250, s: 1.35 }, { t: "nest", x: 298, y: 128 }, { t: "ei", x: 290, y: 118 }, { t: "ei", x: 304, y: 120 },
        { t: "vogel", x: 250, y: 100, k: PIP, v: "vlieg", anim: "zweef" }, { t: "hond", x: 120, y: 236, s: 1.3, k: BRAM }, { t: "slak", x: 60, y: 238 }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.dank_je_wel_sam_zegt"), plaatje: { lucht: "avond", grond: "gras", dingen: [
        { t: "zon", x: 340, y: 150 }, { t: "slak", x: 140, y: 236, s: 1.6 }, { t: "vogel", x: 230, y: 236, s: 1.2, k: PIP, spiegel: true },
        { t: "hond", x: 300, y: 238, s: 1.1, k: BRAM, spiegel: true }, { t: "hartje", x: 185, y: 150 }] } },
    ],
  },
  {
    id: "wie-zit-er-in-het-ei", titel: ui("ui.kind.voorlezen.boekjes.wie_zit_er_in_het"), groep: "3-5",
    bladzijden: [
      { tekst: ui("ui.kind.voorlezen.boekjes.pip_ziet_iets_in_het"), plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "zon", x: 60, y: 50 }, { t: "boom", x: 210, y: 245, s: 1.35 }, { t: "nest", x: 250, y: 122 },
        { t: "ei", x: 256, y: 112, k: "#bde0fe" }, { t: "vogel", x: 232, y: 112, k: PIP, anim: "wiebel" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.het_ei_wiebelt_wiebel_wiebel"), plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "nest", x: 200, y: 200, s: 2.4 }, { t: "ei", x: 200, y: 178, s: 3, k: "#bde0fe", anim: "wiebel" }, { t: "vogel", x: 310, y: 230, s: 1.4, k: PIP, spiegel: true }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.krak_krak_er_zit_een"), plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "nest", x: 200, y: 200, s: 2.4 }, { t: "ei", x: 200, y: 178, s: 3, k: "#bde0fe", anim: "spring" }, { t: "tekst", x: 200, y: 70, v: ui("ui.kind.voorlezen.boekjes.krak") },
        { t: "vogel", x: 310, y: 230, s: 1.4, k: PIP, spiegel: true }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.wie_zit_er_in_het_2"), plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "nest", x: 200, y: 200, s: 2.4 }, { t: "vogel", x: 200, y: 172, s: 1.1, k: "#f6d365", anim: "spring" },
        { t: "vogel", x: 310, y: 230, s: 1.4, k: PIP, spiegel: true }, { t: "hartje", x: 260, y: 110 }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.dag_broertje_zegt_pip_tjiep"), plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "wolk", x: 320, y: 50, anim: "drijf" }, { t: "vogel", x: 160, y: 230, s: 1.6, k: PIP }, { t: "vogel", x: 240, y: 230, s: 1, k: "#f6d365", spiegel: true, anim: "spring" },
        { t: "tekst", x: 240, y: 160, v: ui("ui.kind.voorlezen.boekjes.tjiep") }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.pip_en_het_kleine_vogeltje"), plaatje: { lucht: "nacht", grond: "gras", dingen: [
        { t: "maan", x: 80, y: 60 }, { t: "ster", x: 160, y: 40 }, { t: "ster", x: 340, y: 35 }, { t: "ster", x: 370, y: 90 },
        { t: "boom", x: 230, y: 250, s: 1.35 }, { t: "nest", x: 270, y: 128 },
        { t: "vogel", x: 260, y: 118, k: PIP }, { t: "vogel", x: 282, y: 118, s: .7, k: "#f6d365", spiegel: true }] } },
    ],
  },
  {
    id: "de-fles-in-de-zee", titel: ui("ui.kind.voorlezen.boekjes.de_fles_in_de_zee"), groep: "6-7",
    bladzijden: [
      { tekst: ui("ui.kind.voorlezen.boekjes.lies_gaat_met_bram_de"), plaatje: { lucht: "dag", grond: "strand", dingen: [
        { t: "zon", x: 340, y: 50 }, { t: "golf", x: 200, y: 180 }, { t: "mens", x: 150, y: 244, k: "#2a9d8f", k2: "#e9c46a", v: "lang" }, { t: "hond", x: 240, y: 244, k: BRAM }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.bram_rent_naar_de_zee"), plaatje: { lucht: "dag", grond: "strand", dingen: [
        { t: "golf", x: 120, y: 185 }, { t: "golf", x: 290, y: 200 }, { t: "hond", x: 220, y: 214, s: 1.2, k: BRAM, anim: "spring" }, { t: "mens", x: 80, y: 246, k: "#2a9d8f", k2: "#e9c46a", v: "lang" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.daar_drijft_iets_op_het"), plaatje: { lucht: "dag", grond: "zee", dingen: [
        { t: "golf", x: 120, y: 200 }, { t: "brief", x: 220, y: 196, s: 1.2, r: -10, anim: "zweef" }, { t: "golf", x: 300, y: 230 }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.lies_maakt_de_fles_open"), plaatje: { lucht: "dag", grond: "zand", dingen: [
        { t: "kaart", x: 200, y: 200, s: 1.8 }, { t: "mens", x: 320, y: 246, k: "#2a9d8f", k2: "#e9c46a", v: "lang", spiegel: true }, { t: "hond", x: 80, y: 246, k: BRAM }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.een_schat_roept_lies_ze"), plaatje: { lucht: "dag", grond: "zand", dingen: [
        { t: "rots", x: 300, y: 230, s: .8 }, { t: "mens", x: 160, y: 246, k: "#2a9d8f", k2: "#e9c46a", v: "lang", anim: "spring" }, { t: "hond", x: 240, y: 246, k: BRAM, anim: "spring" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.ze_vinden_geen_goud_ze"), plaatje: { lucht: "dag", grond: "zand", dingen: [
        { t: "brief", x: 200, y: 220, s: 1.6 }, { t: "hartje", x: 200, y: 140 }, { t: "mens", x: 300, y: 246, k: "#2a9d8f", k2: "#e9c46a", v: "lang", spiegel: true }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.lies_schrijft_terug_ze_stopt"), plaatje: { lucht: "avond", grond: "strand", dingen: [
        { t: "zon", x: 330, y: 150, s: 1.2 }, { t: "brief", x: 240, y: 190, r: 10, anim: "zweef" },
        { t: "mens", x: 120, y: 246, k: "#2a9d8f", k2: "#e9c46a", v: "lang" }, { t: "hond", x: 60, y: 248, s: .9, k: BRAM }] } },
    ],
  },
  {
    id: "het-lichtje-van-noor", titel: ui("ui.kind.voorlezen.boekjes.het_lichtje_van_noor"), groep: "8-9",
    bladzijden: [
      { tekst: ui("ui.kind.voorlezen.boekjes.aan_het_eind_van_het"), plaatje: { lucht: "avond", grond: "strand", dingen: [
        { t: "rots", x: 290, y: 216, s: 1.4 }, { t: "vuurtoren", x: 300, y: 196, v: "aan" }, { t: "boot", x: 110, y: 196, s: .8, k: "#2a9d8f" }, { t: "golf", x: 150, y: 182 }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.noor_woont_in_het_huisje"), plaatje: { lucht: "dag", grond: "zand", dingen: [
        { t: "vuurtoren", x: 320, y: 220 }, { t: "huis", x: 90, y: 214, k: "#fff", k2: "#2b6cb0" },
        { t: "mens", x: 180, y: 240, k: "#e76f51", k2: "#5b3a1e", v: "lang" }, { t: "mens", x: 235, y: 240, k: "#6c757d", k2: "#d9d9d9", v: ui("ui.kind.voorlezen.boekjes.groot_bril"), spiegel: true }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.op_een_avond_waait_het"), plaatje: { lucht: "storm", grond: "zee", dingen: [
        { t: "wolk", x: 90, y: 40, k: "#6c757d", anim: "drijf" }, { t: "wolk", x: 260, y: 30, k: "#5c677d", anim: "drijf" }, { t: "regen", x: 200, y: 70 },
        { t: "rots", x: 300, y: 210, s: 1.6 }, { t: "vuurtoren", x: 300, y: 190 }, { t: "golf", x: 100, y: 200 }, { t: "golf", x: 180, y: 235 }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.ver_weg_ziet_noor_een"), plaatje: { lucht: "nacht", grond: "zee", dingen: [
        { t: "regen", x: 120, y: 60 }, { t: "boot", x: 110, y: 196, s: .9, k: "#2a9d8f" }, { t: "rots", x: 300, y: 214, s: 1.6 }, { t: "vuurtoren", x: 300, y: 194 },
        { t: "golf", x: 200, y: 230 }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.noor_pakt_haar_zaklamp_en"), plaatje: { lucht: "nacht", grond: "binnen", dingen: [
        { t: "mens", x: 200, y: 240, s: 1.5, k: "#e76f51", k2: "#5b3a1e", v: "lang", anim: "spring" }, { t: "lichtbundel", x: 228, y: 170, s: .8 }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.boven_zwaait_ze_met_de"), plaatje: { lucht: "nacht", grond: "zee", dingen: [
        { t: "ster", x: 40, y: 30 }, { t: "rots", x: 310, y: 214, s: 1.6 }, { t: "vuurtoren", x: 310, y: 194 },
        { t: "lichtbundel", x: 300, y: 18, spiegel: true }, { t: "boot", x: 120, y: 200, s: .9, k: "#2a9d8f", r: -6 }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.de_volgende_ochtend_staat_de"), plaatje: { lucht: "dag", grond: "zand", dingen: [
        { t: "zon", x: 60, y: 50 }, { t: "huis", x: 300, y: 214, k: "#fff", k2: "#2b6cb0" },
        { t: "mens", x: 140, y: 240, s: 1.1, k: "#1f4e79", k2: "#8c5a33", v: ui("ui.kind.voorlezen.boekjes.groot_pet_baard") }, { t: "vis", x: 170, y: 212, s: .7 },
        { t: "mens", x: 215, y: 240, k: "#e76f51", k2: "#5b3a1e", v: "lang", spiegel: true }, { t: "hartje", x: 180, y: 120 }] } },
    ],
  },
  {
    id: "de-kaart-van-opa", titel: ui("ui.kind.voorlezen.boekjes.de_kaart_van_opa"), groep: "10-12",
    bladzijden: [
      { tekst: ui("ui.kind.voorlezen.boekjes.mila_woont_nu_drie_weken"), plaatje: { lucht: "dag", grond: "dorp", dingen: [
        { t: "zon", x: 340, y: 50 }, { t: "huis", x: 110, y: 214, k: "#fff", k2: "#c8643b" }, { t: "huis", x: 230, y: 214, s: .8, k: "#fff", k2: "#c8643b" },
        { t: "mens", x: 320, y: 244, k: "#9d4edd", k2: "#3d2a1e", v: "lang" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.op_een_dag_ligt_er"), plaatje: { lucht: "dag", grond: "binnen", dingen: [
        { t: "kaart", x: 220, y: 190, s: 2 }, { t: "brief", x: 90, y: 236, s: 1.2 }, { t: "mens", x: 330, y: 250, s: 1.2, k: "#9d4edd", k2: "#3d2a1e", v: "lang", spiegel: true }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.het_eerste_geheim_zoek_de"), plaatje: { lucht: "dag", grond: "dorp", dingen: [
        { t: "boom", x: 230, y: 236, s: 1.5, v: "olijf" }, { t: "mens", x: 90, y: 244, k: "#9d4edd", k2: "#3d2a1e", v: "lang" }, { t: "kaart", x: 120, y: 214, s: .5 }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.het_tweede_geheim_zoek_een"), plaatje: { lucht: "dag", grond: "strand", dingen: [
        { t: "wolk", x: 90, y: 50, anim: "drijf" }, { t: "toren", x: 260, y: 214 }, { t: "mens", x: 190, y: 224, k: "#9d4edd", k2: "#3d2a1e", v: "lang" }, { t: "golf", x: 100, y: 185 }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.bij_het_torentje_zit_een"), plaatje: { lucht: "dag", grond: "zand", dingen: [
        { t: "toren", x: 330, y: 214, s: .9 }, { t: "mens", x: 150, y: 240, s: 1.2, k: "#9d4edd", k2: "#3d2a1e", v: "lang" },
        { t: "kaart", x: 195, y: 212, s: .6 }, { t: "mens", x: 245, y: 240, s: 1.2, k: "#f4a261", k2: "#1d2430", spiegel: true }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.samen_zoeken_ze_verder_de"), plaatje: { lucht: "dag", grond: "dorp", dingen: [
        { t: "huis", x: 70, y: 214, k: "#fff", k2: "#c8643b", v: "blauw" }, { t: "huis", x: 170, y: 214, k: "#fff", k2: "#c8643b", v: "blauw" }, { t: "kat", x: 260, y: 236, s: 1.2 },
        { t: "mens", x: 320, y: 246, k: "#9d4edd", k2: "#3d2a1e", v: "lang" }, { t: "mens", x: 360, y: 246, k: "#f4a261", k2: "#1d2430" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.die_avond_tekent_mila_haar"), plaatje: { lucht: "nacht", grond: "binnen", dingen: [
        { t: "maan", x: 100, y: 80, s: .6 }, { t: "kaart", x: 200, y: 236, s: 1.6 }, { t: "brief", x: 320, y: 236, s: 1.3 }, { t: "hartje", x: 330, y: 180 }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.een_week_later_belt_opa"), plaatje: { lucht: "avond", grond: "dorp", dingen: [
        { t: "zon", x: 340, y: 150 }, { t: "huis", x: 90, y: 214, k: "#fff", k2: "#c8643b", v: "licht" },
        { t: "mens", x: 220, y: 244, s: 1.2, k: "#9d4edd", k2: "#3d2a1e", v: "lang", anim: "spring" }, { t: "hartje", x: 260, y: 120 }] } },
    ],
  },
  // Avonturen met de vaste Nestmundo-figuren (Mila, Teo, Kiko, Lina, Nesto, opa Max en oma Rosa).
  {
    id: "waar-is-kiko", titel: ui("ui.kind.voorlezen.boekjes.waar_is_kiko"), groep: "3-5",
    bladzijden: [
      { tekst: ui("ui.kind.voorlezen.boekjes.teo_wil_spelen_met_kiko"), plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "zon", x: 60, y: 50 }, { t: "wolk", x: 300, y: 50, anim: "drijf" }, { t: "huis", x: 300, y: 200, k: "#fff", k2: "#c8643b" },
        { t: "figuur", x: 150, y: 236, s: 1.1, v: "teo" }, { t: "bal", x: 215, y: 236, k: "#3d8fd1" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.zit_kiko_achter_de_boom"), plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "boom", x: 230, y: 236, s: 1.2 }, { t: "egel", x: 280, y: 238, s: 1.3, anim: "wiebel" }, { t: "figuur", x: 110, y: 240, v: "teo" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.zit_kiko_bij_de_bloemen"), plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "bloem", x: 200, y: 238 }, { t: "bloem", x: 230, y: 240, k: "#efc56b" }, { t: "bloem", x: 260, y: 236, k: "#9d4edd" },
        { t: "slak", x: 300, y: 240, s: 1.3 }, { t: "figuur", x: 110, y: 240, v: "teo", spiegel: true }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.wat_beweegt_daar_in_de"), plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "figuur", x: 250, y: 186, s: .9, v: "kiko", anim: "wiebel" }, { t: "struik", x: 250, y: 244, s: 2.1 },
        { t: "figuur", x: 100, y: 240, v: "teo" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.daar_is_kiko_hij_heeft"), plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "struik", x: 340, y: 236, s: 1.4 }, { t: "figuur", x: 230, y: 240, v: "kiko", anim: "spring" }, { t: "bal", x: 280, y: 236, k: "#3d8fd1" },
        { t: "figuur", x: 120, y: 240, v: "teo", anim: "spring" }, { t: "hartje", x: 180, y: 90 }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.teo_gooit_de_bal_kiko"), plaatje: { lucht: "avond", grond: "gras", dingen: [
        { t: "zon", x: 330, y: 150, s: 1.2 }, { t: "bal", x: 220, y: 120, k: "#3d8fd1", v: "stuiter" },
        { t: "figuur", x: 110, y: 240, v: "teo" }, { t: "figuur", x: 290, y: 240, v: "kiko", anim: "spring" }] } },
    ],
  },
  {
    id: "de-hut-in-het-bos", titel: ui("ui.kind.voorlezen.boekjes.de_hut_in_het_bos"), groep: "6-7",
    bladzijden: [
      { tekst: ui("ui.kind.voorlezen.boekjes.mila_en_teo_gaan_naar"), plaatje: { lucht: "dag", grond: "bos", dingen: [
        { t: "boom", x: 60, y: 210, v: "den" }, { t: "boom", x: 340, y: 205, v: "den", s: 1.1 }, { t: "zon", x: 200, y: 45 },
        { t: "figuur", x: 150, y: 240, v: "mila" }, { t: "figuur", x: 220, y: 242, s: .85, v: "teo" }, { t: "figuur", x: 275, y: 244, s: .8, v: "kiko" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.mila_zoekt_lange_takken_teo"), plaatje: { lucht: "dag", grond: "herfst", dingen: [
        { t: "boom", x: 320, y: 210, v: "herfst" }, { t: "blad", x: 300, y: 90 }, { t: "blad", x: 340, y: 110 },
        { t: "figuur", x: 120, y: 240, v: "mila" }, { t: "figuur", x: 210, y: 242, s: .85, v: "teo" }, { t: "figuur", x: 280, y: 244, s: .8, v: "kiko", anim: "spring" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.ze_zetten_de_takken_tegen"), plaatje: { lucht: "dag", grond: "bos", dingen: [
        { t: "boom", x: 200, y: 210, s: 1.3 }, { t: "struik", x: 170, y: 232, s: 1.5, k: "#c9a253" }, { t: "struik", x: 235, y: 232, s: 1.4, k: "#b88d3f" },
        { t: "figuur", x: 80, y: 240, v: "mila", anim: "spring" }, { t: "figuur", x: 320, y: 242, s: .85, v: "teo", anim: "spring" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.dan_wordt_de_lucht_grijs"), plaatje: { lucht: "storm", grond: "bos", dingen: [
        { t: "wolk", x: 110, y: 50, k: "#6c757d", anim: "drijf" }, { t: "wolk", x: 290, y: 40, k: "#5c677d", anim: "drijf" }, { t: "regen", x: 120, y: 90 }, { t: "regen", x: 280, y: 90 },
        { t: "boom", x: 200, y: 210, s: 1.3 }, { t: "struik", x: 170, y: 232, s: 1.5, k: "#c9a253" }, { t: "struik", x: 235, y: 232, s: 1.4, k: "#b88d3f" },
        { t: "figuur", x: 330, y: 244, s: .8, v: "kiko" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.snel_de_hut_in_ze"), plaatje: { lucht: "storm", grond: "bos", dingen: [
        { t: "regen", x: 90, y: 80 }, { t: "regen", x: 310, y: 80 },
        { t: "boom", x: 210, y: 210, s: 1.3 },
        { t: "figuur", x: 170, y: 240, s: .8, v: "mila" }, { t: "figuur", x: 218, y: 242, s: .7, v: "teo" }, { t: "figuur", x: 258, y: 244, s: .65, v: "kiko" },
        { t: "struik", x: 105, y: 240, s: 1.5, k: "#c9a253" }, { t: "struik", x: 320, y: 240, s: 1.5, k: "#b88d3f" }, { t: "hartje", x: 215, y: 120 }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.wie_zit_daar_op_een"), plaatje: { lucht: "storm", grond: "bos", dingen: [
        { t: "regen", x: 80, y: 80 }, { t: "boom", x: 260, y: 220, s: 1.3 }, { t: "figuur", x: 260, y: 120, s: .7, v: "nesto", anim: "wiebel" },
        { t: "figuur", x: 110, y: 242, s: .85, v: "teo" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.daar_is_de_zon_weer"), plaatje: { lucht: "avond", grond: "bos", dingen: [
        { t: "zon", x: 330, y: 140, s: 1.2 }, { t: "boom", x: 60, y: 210, v: "den" },
        { t: "figuur", x: 160, y: 240, v: "mila" }, { t: "figuur", x: 225, y: 242, s: .85, v: "teo" }, { t: "figuur", x: 280, y: 244, s: .8, v: "kiko", anim: "spring" }] } },
    ],
  },
  {
    id: "mist-op-het-meer", titel: ui("ui.kind.voorlezen.boekjes.mist_op_het_meer"), groep: "8-9",
    bladzijden: [
      { tekst: ui("ui.kind.voorlezen.boekjes.midden_in_het_meer_ligt"), plaatje: { lucht: "dag", grond: "zee", dingen: [
        { t: "zon", x: 60, y: 50 }, { t: "rots", x: 300, y: 165, s: 1.6 }, { t: "boom", x: 290, y: 160, s: .5 }, { t: "boom", x: 315, y: 158, s: .45 },
        { t: "boot", x: 130, y: 200, s: 1.2, k: "#c8643b" }, { t: "golf", x: 220, y: 215 }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.kiko_moet_op_de_kant"), plaatje: { lucht: "dag", grond: "strand", dingen: [
        { t: "figuur", x: 130, y: 244, v: "kiko" }, { t: "boot", x: 300, y: 185, s: .8, k: "#c8643b" }, { t: "golf", x: 240, y: 190 }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.op_het_eiland_is_alles"), plaatje: { lucht: "dag", grond: "gras", dingen: [
        { t: "boom", x: 320, y: 210, s: 1.1 }, { t: "nest", x: 330, y: 100 }, { t: "egel", x: 200, y: 238 },
        { t: "figuur", x: 100, y: 240, v: "mila" }, { t: "figuur", x: 160, y: 240, v: "lina" }, { t: "hartje", x: 250, y: 200 }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.dan_merken_ze_dat_het"), plaatje: { lucht: "storm", grond: "zee", dingen: [
        { t: "boot", x: 200, y: 205, s: 1.2, k: "#c8643b" }, { t: "wolk", x: 90, y: 150, s: 2, k: "#e9edf2" }, { t: "wolk", x: 310, y: 140, s: 2.2, k: "#e9edf2" },
        { t: "wolk", x: 200, y: 110, s: 2.4, k: "#dfe5ec", anim: "drijf" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.welke_kant_moeten_we_op"), plaatje: { lucht: "storm", grond: "zee", dingen: [
        { t: "wolk", x: 100, y: 120, s: 2.2, k: "#e9edf2" }, { t: "wolk", x: 300, y: 110, s: 2.2, k: "#e9edf2", anim: "drijf" },
        { t: "boot", x: 200, y: 210, s: 1.3, k: "#c8643b" }, { t: "tekst", x: 330, y: 190, v: ui("ui.kind.voorlezen.boekjes.woef"), k: "#fff" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.het_is_kiko_lina_roept"), plaatje: { lucht: "dag", grond: "strand", dingen: [
        { t: "wolk", x: 80, y: 60, s: 1.6, k: "#eef2f6", anim: "drijf" }, { t: "boot", x: 250, y: 185, s: .9, k: "#c8643b" },
        { t: "figuur", x: 110, y: 244, v: "kiko", anim: "spring" }, { t: "tekst", x: 110, y: 120, v: ui("ui.kind.voorlezen.boekjes.woef") }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.op_de_kant_krijgt_kiko"), plaatje: { lucht: "avond", grond: "strand", dingen: [
        { t: "zon", x: 330, y: 150, s: 1.2 }, { t: "figuur", x: 100, y: 240, v: "mila" }, { t: "figuur", x: 165, y: 244, v: "kiko", anim: "wiebel" },
        { t: "figuur", x: 230, y: 240, v: "lina" }, { t: "figuur", x: 300, y: 240, s: 1.1, v: "opa" }, { t: "hartje", x: 165, y: 110 }] } },
    ],
  },
  {
    id: "de-nacht-van-de-vallende-sterren", titel: ui("ui.kind.voorlezen.boekjes.de_nacht_van_de_vallende"), groep: "10-12",
    bladzijden: [
      { tekst: ui("ui.kind.voorlezen.boekjes.een_nacht_per_jaar_vallen"), plaatje: { lucht: "avond", grond: "gras", dingen: [
        { t: "zon", x: 345, y: 70, s: 1.1 }, { t: "huis", x: 90, y: 200, k: "#fff", k2: "#c8643b", v: "licht" },
        { t: "figuur", x: 190, y: 240, v: "mila" }, { t: "figuur", x: 250, y: 240, v: "lina" }, { t: "figuur", x: 320, y: 240, s: 1.1, v: "opa" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.ze_lopen_met_zaklampen_de"), plaatje: { lucht: "nacht", grond: "bos", dingen: [
        { t: "maan", x: 330, y: 50, s: .7 }, { t: "berg", x: 300, y: 200, s: 1.2, k: "#3d4a63" },
        { t: "figuur", x: 90, y: 240, s: .8, v: "kiko" }, { t: "figuur", x: 160, y: 240, v: "mila" },
        { t: "figuur", x: 225, y: 240, v: "lina" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.boven_leggen_ze_dekens_op"), plaatje: { lucht: "nacht", grond: "gras", dingen: [
        { t: "ster", x: 40, y: 40 }, { t: "ster", x: 90, y: 70 }, { t: "ster", x: 140, y: 35 }, { t: "ster", x: 190, y: 60 }, { t: "ster", x: 240, y: 30 },
        { t: "ster", x: 290, y: 65 }, { t: "ster", x: 340, y: 40 }, { t: "ster", x: 370, y: 90 }, { t: "ster", x: 60, y: 120 }, { t: "ster", x: 210, y: 110 },
        { t: "figuur", x: 150, y: 240, s: .8, v: "mila" }, { t: "figuur", x: 210, y: 240, s: .8, v: "lina" }, { t: "figuur", x: 270, y: 242, s: .7, v: "opa" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.het_duurt_lang_lina_begint"), plaatje: { lucht: "nacht", grond: "gras", dingen: [
        { t: "ster", x: 50, y: 50 }, { t: "ster", x: 130, y: 30 }, { t: "ster", x: 300, y: 40 }, { t: "ster", x: 360, y: 90 },
        { t: "vallster", x: 260, y: 100, s: 1.6 }, { t: "figuur", x: 200, y: 240, s: .9, v: "kiko" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.daar_roepen_ze_tegelijk_daarna"), plaatje: { lucht: "nacht", grond: "gras", dingen: [
        { t: "vallster", x: 110, y: 70, s: 1.2 }, { t: "vallster", x: 260, y: 50 }, { t: "vallster", x: 330, y: 120, s: .8 },
        { t: "ster", x: 350, y: 40 }, { t: "figuur", x: 130, y: 240, v: "mila", anim: "spring" }, { t: "figuur", x: 200, y: 240, v: "lina", anim: "spring" }, { t: "figuur", x: 290, y: 240, s: 1.1, v: "opa" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.mila_doet_bij_elke_ster"), plaatje: { lucht: "nacht", grond: "gras", dingen: [
        { t: "maan", x: 70, y: 60, s: .6 }, { t: "ster", x: 200, y: 40 }, { t: "ster", x: 320, y: 60 }, { t: "hartje", x: 160, y: 130 },
        { t: "figuur", x: 130, y: 240, v: "mila" }, { t: "figuur", x: 210, y: 244, v: "kiko", anim: "wiebel" }, { t: "figuur", x: 290, y: 240, v: "lina" }] } },
      { tekst: ui("ui.kind.voorlezen.boekjes.als_ze_naar_beneden_lopen"), plaatje: { lucht: "avond", grond: "gras", dingen: [
        { t: "boom", x: 90, y: 210, s: 1.1 }, { t: "figuur", x: 95, y: 108, s: .6, v: "nesto", anim: "wiebel" },
        { t: "figuur", x: 200, y: 240, s: .9, v: "mila" }, { t: "figuur", x: 255, y: 240, s: .9, v: "lina" }, { t: "figuur", x: 315, y: 242, s: .7, v: "kiko" }] } },
    ],
  },
];

// Boeken met hoofdstukken (8 tot 12 jaar). De teksten staan in de taalpakketten onder
// ui.kind.voorlezen.boekjes.<sleutel>.titel, .h<n>.titel en .h<n>.p<m>. Elk hoofdstuk heeft één plaatje
// (een rustig tafereel bovenaan), dat bij alle bladzijden van dat hoofdstuk hoort.
function hoofdstukkenBoek(b: { id: string; sleutel: string; groep: AgeBand; genre: Genre; kleur: string;
  hoofdstukken: { paginas: number; plaatje: Tafereel }[] }): Boekje {
  const k = `ui.kind.voorlezen.boekjes.${b.sleutel}`;
  const bladzijden: Bladzijde[] = [];
  const hoofdstukken: Hoofdstuk[] = [];
  b.hoofdstukken.forEach((h, i) => {
    hoofdstukken.push({ titel: ui(`${k}.h${i + 1}.titel`), vanaf: bladzijden.length });
    for (let m = 1; m <= h.paginas; m++) bladzijden.push({ tekst: ui(`${k}.h${i + 1}.p${m}`), plaatje: h.plaatje });
  });
  return { id: b.id, titel: ui(`${k}.titel`), groep: b.groep, genre: b.genre, kleur: b.kleur, bladzijden, hoofdstukken };
}

BOEKJES.push(
  hoofdstukkenBoek({ id: "het-briefje-in-de-muur", sleutel: "blauwe_deur", groep: "8-9", genre: "spanning", kleur: "#2f5d8a", hoofdstukken: [
    { paginas: 3, plaatje: { lucht: "dag", grond: "dorp", dingen: [
      { t: "huis", x: 80, y: 205, k: "#fff", k2: "#3d6fa3" }, { t: "huis", x: 320, y: 205, k: "#f4ead8", k2: "#3d6fa3" },
      { t: "kat", x: 330, y: 150, s: .8 }, { t: "figuur", x: 200, y: 244, v: "mila" }, { t: "brief", x: 150, y: 190, s: .6, anim: "wiebel" }] } },
    { paginas: 3, plaatje: { lucht: "dag", grond: "dorp", dingen: [
      { t: "wolk", x: 320, y: 50, anim: "drijf" }, { t: "huis", x: 70, y: 205, k: "#fff", k2: "#3d6fa3" },
      { t: "figuur", x: 170, y: 244, v: "mila" }, { t: "figuur", x: 240, y: 244, v: "lina" }, { t: "kaart", x: 205, y: 150, s: .8, anim: "zweef" }] } },
    { paginas: 3, plaatje: { lucht: "avond", grond: "dorp", dingen: [
      { t: "huis", x: 290, y: 205, k: "#f4ead8", k2: "#3d6fa3" }, { t: "boom", x: 70, y: 240, s: .9, v: "olijf" },
      { t: "figuur", x: 150, y: 244, v: "lina" }, { t: "figuur", x: 205, y: 244, v: "mila" }] } },
    { paginas: 3, plaatje: { lucht: "avond", grond: "gras", dingen: [
      { t: "zon", x: 340, y: 140, s: 1.1 }, { t: "huis", x: 80, y: 205, k: "#f4ead8", k2: "#3d6fa3", v: "licht" },
      { t: "mens", x: 300, y: 238, k: "#7a5c8e", k2: "#eeeeee", v: "lang" }, { t: "figuur", x: 190, y: 244, v: "mila" }, { t: "figuur", x: 245, y: 244, v: "lina" }] } },
  ] }),
  hoofdstukkenBoek({ id: "signaal-in-de-nacht", sleutel: "signaal", groep: "10-12", genre: "spanning", kleur: "#1d3b4f", hoofdstukken: [
    { paginas: 3, plaatje: { lucht: "dag", grond: "binnen", dingen: [
      { t: "figuur", x: 110, y: 244, s: 1.1, v: "opa" }, { t: "figuur", x: 210, y: 244, v: "lina" }, { t: "figuur", x: 290, y: 244, v: "mila" }] } },
    { paginas: 3, plaatje: { lucht: "nacht", grond: "binnen", dingen: [
      { t: "maan", x: 340, y: 50, s: .6 }, { t: "figuur", x: 140, y: 244, s: 1.1, v: "opa" }, { t: "figuur", x: 240, y: 244, v: "lina" },
      { t: "tekst", x: 230, y: 90, v: "· — · · — —", k: "#c8643b" }] } },
    { paginas: 3, plaatje: { lucht: "nacht", grond: "zee", dingen: [
      { t: "ster", x: 60, y: 40 }, { t: "ster", x: 200, y: 30 }, { t: "vuurtoren", x: 320, y: 200, v: "aan" }, { t: "lichtbundel", x: 320, y: 90 },
      { t: "rots", x: 110, y: 200 }, { t: "boot", x: 180, y: 210, s: .8, k: "#c8643b" }] } },
    { paginas: 3, plaatje: { lucht: "dag", grond: "zee", dingen: [
      { t: "zon", x: 70, y: 55 }, { t: "vuurtoren", x: 330, y: 200 }, { t: "boot", x: 170, y: 205, s: 1.2, k: "#f4ead8" }, { t: "golf", x: 240, y: 225 }] } },
  ] }),
  hoofdstukkenBoek({ id: "het-dagboek-van-lina", sleutel: "dagboek", groep: "10-12", genre: "grappig", kleur: "#b5523b", hoofdstukken: [
    { paginas: 3, plaatje: { lucht: "dag", grond: "gras", dingen: [
      { t: "huis", x: 80, y: 205 }, { t: "figuur", x: 190, y: 244, v: "lina" }, { t: "figuur", x: 250, y: 244, s: .85, v: "teo" },
      { t: "figuur", x: 320, y: 246, s: .8, v: "kiko", anim: "wiebel" }] } },
    { paginas: 3, plaatje: { lucht: "dag", grond: "gras", dingen: [
      { t: "zon", x: 340, y: 50 }, { t: "figuur", x: 120, y: 244, v: "lina" }, { t: "figuur", x: 200, y: 244, s: .85, v: "teo" },
      { t: "figuur", x: 300, y: 200, s: .7, v: "nesto", anim: "wiebel" }] } },
    { paginas: 3, plaatje: { lucht: "dag", grond: "dorp", dingen: [
      { t: "mens", x: 320, y: 238, k: "#c8643b", v: "pet" }, { t: "figuur", x: 240, y: 246, s: .8, v: "kiko", anim: "spring" },
      { t: "figuur", x: 150, y: 244, s: .85, v: "teo" }, { t: "figuur", x: 80, y: 244, v: "lina" }] } },
    { paginas: 3, plaatje: { lucht: "avond", grond: "dorp", dingen: [
      { t: "huis", x: 320, y: 205, v: "licht" }, { t: "figuur", x: 90, y: 244, v: "lina" }, { t: "figuur", x: 150, y: 244, s: .85, v: "teo" },
      { t: "figuur", x: 210, y: 244, v: "mila" }, { t: "figuur", x: 260, y: 246, s: .8, v: "kiko" }, { t: "hartje", x: 150, y: 120 }] } },
  ] }),
);

// Soort en omslagkleur van de korte verhalen voor 6 tot 12 jaar (de kleuterboekjes hebben dit niet nodig).
const KAST: Record<string, { genre: Genre; kleur: string }> = {
  "het-nest-aan-zee": { genre: "avontuur", kleur: "#2a7f8f" },
  "sam-neemt-de-tijd": { genre: "grappig", kleur: "#6a8d3a" },
  "de-fles-in-de-zee": { genre: "avontuur", kleur: "#2f6fa3" },
  "de-hut-in-het-bos": { genre: "avontuur", kleur: "#4f7a3a" },
  "het-lichtje-van-noor": { genre: "spanning", kleur: "#33405e" },
  "mist-op-het-meer": { genre: "spanning", kleur: "#56657a" },
  "de-kaart-van-opa": { genre: "avontuur", kleur: "#a0603a" },
  "de-nacht-van-de-vallende-sterren": { genre: "rustig", kleur: "#2b2f5c" },
};
BOEKJES.forEach((b) => { if (KAST[b.id]) Object.assign(b, { ...KAST[b.id], ...b }); });

/** Het hoofdstuk (0, 1, 2 ...) waar bladzijde p in staat; -1 als het boek geen hoofdstukken heeft. */
export function hoofdstukVan(b: Boekje, p: number): number {
  if (!b.hoofdstukken?.length) return -1;
  let h = 0;
  b.hoofdstukken.forEach((x, i) => { if (x.vanaf <= p) h = i; });
  return h;
}

/** Geschatte leestijd in minuten (rustig voorlezen: ongeveer 130 woorden per minuut). */
export const leesMinuten = (b: Boekje) =>
  Math.max(1, Math.round(b.bladzijden.reduce((n, x) => n + x.tekst.split(/\s+/).length, 0) / 130));

const VOLGORDE: AgeBand[] = ["3-5", "6-7", "8-9", "10-12"];

// Eerst de boekjes voor de eigen leeftijd, dan de rest (jongere en oudere groepen).
// Vanaf 8 jaar staan de kleuterboekjes er niet meer tussen: die voelen voor een lezer te kinderachtig.
export function boekjesVoor(band: AgeBand): { eigen: Boekje[]; meer: Boekje[] } {
  const zonderKleuter = band === "8-9" || band === "10-12";
  return {
    eigen: BOEKJES.filter((b) => b.groep === band),
    meer: BOEKJES.filter((b) => b.groep !== band && !(zonderKleuter && b.groep === "3-5"))
      .sort((a, b) => VOLGORDE.indexOf(a.groep) - VOLGORDE.indexOf(b.groep)),
  };
}

export const boekById = (id: string) => BOEKJES.find((b) => b.id === id);
