// Tekenlessen: stap voor stap natekenen. Elke stap voegt een paar lijnen toe. Jongere kinderen krijgen
// alleen de grote vormen; oudere kinderen krijgen extra stappen met details ("vanaf" = jongste groep die de stap krijgt).
// Alle tekeningen staan op een vlak van 200 x 200. Werkt zonder internet: alles staat hier in de code.

import type { AgeBand } from "../../../lib/ageBands";
import { ui } from "../../../lib/taalpakket";

export type Scene = "zee" | "bos" | "tuin" | "lucht" | "schilderij" | "ruimte" | "weg" | "winter";

export interface Stap {
  zeg: string;                         // wat de app zegt en laat zien
  lijnen: string[];                    // SVG-paden die erbij komen
  vol?: string[];                      // paden die ingekleurd worden (bijv. oogjes)
  vanaf?: AgeBand;                     // vanaf welke leeftijdsgroep (standaard: iedereen)
}

export interface Les {
  id: string;
  naam: string;
  emoji: string;
  scene: Scene;
  vanaf?: AgeBand;                     // hele les pas vanaf deze groep
  uitknippen: boolean;                 // tekening losknippen van het papier (dier) of als schilderij laten zien
  stappen: Stap[];
  klaar: string;                       // tekst bij de levende tekening
}

const VOLGORDE: AgeBand[] = ["3-5", "6-7", "8-9", "10-12"];
const mag = (band: AgeBand, vanaf?: AgeBand) => !vanaf || VOLGORDE.indexOf(band) >= VOLGORDE.indexOf(vanaf);

const cirkel = (x: number, y: number, r: number) => `M${x - r} ${y} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0`;
const ovaal = (x: number, y: number, rx: number, ry: number) => `M${x - rx} ${y} a${rx} ${ry} 0 1 0 ${2 * rx} 0 a${rx} ${ry} 0 1 0 ${-2 * rx} 0`;
const r1 = (n: number) => Math.round(n * 10) / 10;
// Bloemblaadje: een druppel vanuit (cx, cy) in richting `hoek` (graden), lengte l, breedte b.
const blad = (cx: number, cy: number, hoek: number, l: number, b: number) => {
  const a = (hoek * Math.PI) / 180, dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx;
  const p = (u: number, v: number) => `${r1(cx + dx * u + nx * v)} ${r1(cy + dy * u + ny * v)}`;
  return `M${p(0, 0)} C${p(l * 0.4, b)} ${p(l, b)} ${p(l, 0)} C${p(l, -b)} ${p(l * 0.4, -b)} ${p(0, 0)} Z`;
};

export const LESSEN: Les[] = [
  {
    id: "vis", naam: ui("ui.kind.tekenen.lessen.vis"), emoji: "🐟", scene: "zee", uitknippen: true,
    klaar: ui("ui.kind.tekenen.lessen.kijk_jouw_vis_zwemt_in"),
    stappen: [
      { zeg: ui("ui.kind.tekenen.lessen.teken_eerst_een_groot_ovaal"), lijnen: ["M50 100 C70 60 140 55 160 100 C140 145 70 140 50 100 Z"] },
      { zeg: ui("ui.kind.tekenen.lessen.nu_de_staart_een_driehoek"), lijnen: ["M52 100 L18 68 L26 100 L18 132 Z"] },
      { zeg: ui("ui.kind.tekenen.lessen.teken_een_rond_oog_vooraan"), lijnen: [cirkel(135, 88, 7)], vol: [cirkel(137, 88, 3)] },
      { zeg: ui("ui.kind.tekenen.lessen.en_een_lachende_mond"), lijnen: ["M157 104 Q151 110 145 105"] },
      { zeg: ui("ui.kind.tekenen.lessen.de_vinnen_een_boogje_boven"), lijnen: ["M82 71 Q98 42 122 66", "M92 133 Q104 152 120 134"], vanaf: "6-7" },
      { zeg: ui("ui.kind.tekenen.lessen.een_gebogen_streep_achter_de"), lijnen: ["M117 76 Q105 100 117 124"], vanaf: "8-9" },
      { zeg: ui("ui.kind.tekenen.lessen.nu_de_schubben_kleine_boogjes"), lijnen: ["M72 94 q6 8 12 0", "M84 94 q6 8 12 0", "M96 94 q6 8 12 0", "M78 106 q6 8 12 0", "M90 106 q6 8 12 0", "M84 118 q6 8 12 0"], vanaf: "8-9" },
      { zeg: ui("ui.kind.tekenen.lessen.strepen_in_de_staart_en"), lijnen: ["M28 84 L46 98", "M28 116 L46 102", cirkel(178, 72, 4), cirkel(186, 54, 6)], vanaf: "10-12" },
      { zeg: ui("ui.kind.tekenen.lessen.kleur_je_vis_nu_in"), lijnen: [] },
    ],
  },
  {
    id: "beer", naam: ui("ui.kind.tekenen.lessen.beer"), emoji: "🐻", scene: "bos", uitknippen: true,
    klaar: ui("ui.kind.tekenen.lessen.jouw_beer_wandelt_door_het"),
    stappen: [
      { zeg: ui("ui.kind.tekenen.lessen.teken_een_grote_cirkel_dat"), lijnen: [cirkel(100, 80, 40)] },
      { zeg: ui("ui.kind.tekenen.lessen.twee_ronde_oren_bovenop_het"), lijnen: ["M57 56 A15 15 0 1 1 83 41", "M117 41 A15 15 0 1 1 143 56"] },
      { zeg: ui("ui.kind.tekenen.lessen.een_ovaal_voor_de_snuit"), lijnen: [ovaal(100, 96, 17, 12)], vol: ["M93 90 q7 -5 14 0 q-7 9 -14 0 Z"] },
      { zeg: ui("ui.kind.tekenen.lessen.twee_oogjes_en_een_mondje"), lijnen: ["M100 99 L100 103", "M93 103 Q100 109 107 103"], vol: [cirkel(85, 72, 4), cirkel(115, 72, 4)] },
      { zeg: ui("ui.kind.tekenen.lessen.nu_het_lijf_een_grote"), lijnen: ["M70 110 C48 140 55 182 100 182 C145 182 152 140 130 110"], vanaf: "6-7" },
      { zeg: ui("ui.kind.tekenen.lessen.twee_voeten_onderaan"), lijnen: [ovaal(78, 182, 16, 9), ovaal(122, 182, 16, 9)], vanaf: "6-7" },
      { zeg: ui("ui.kind.tekenen.lessen.armen_aan_de_zijkant_en"), lijnen: ["M73 128 Q54 150 68 166", "M127 128 Q146 150 132 166", ovaal(100, 152, 22, 20)], vanaf: "8-9" },
      { zeg: ui("ui.kind.tekenen.lessen.kleine_binnen_oortjes_en_kussentjes"), lijnen: [cirkel(70, 46, 6), cirkel(130, 46, 6), ovaal(78, 182, 7, 4), ovaal(122, 182, 7, 4)], vanaf: "10-12" },
      { zeg: ui("ui.kind.tekenen.lessen.kleur_je_beer_nu_bruin"), lijnen: [] },
    ],
  },
  {
    id: "huis", naam: ui("ui.kind.tekenen.lessen.huis"), emoji: "🏠", scene: "tuin", uitknippen: true,
    klaar: ui("ui.kind.tekenen.lessen.jouw_huis_staat_in_een"),
    stappen: [
      { zeg: ui("ui.kind.tekenen.lessen.teken_een_groot_vierkant_dat"), lijnen: ["M50 100 H150 V180 H50 Z"] },
      { zeg: ui("ui.kind.tekenen.lessen.nu_het_dak_een_driehoek"), lijnen: ["M40 100 L100 45 L160 100 Z"] },
      { zeg: ui("ui.kind.tekenen.lessen.een_deur_in_het_midden"), lijnen: ["M88 180 V140 H112 V180"] },
      { zeg: ui("ui.kind.tekenen.lessen.twee_ramen_links_en_rechts"), lijnen: ["M60 112 h22 v22 h-22 Z", "M118 112 h22 v22 h-22 Z"] },
      { zeg: ui("ui.kind.tekenen.lessen.een_kruis_in_elk_raam"), lijnen: ["M71 112 v22", "M60 123 h22", "M129 112 v22", "M118 123 h22", "M125 68 V50 H140 V82"], vanaf: "6-7" },
      { zeg: ui("ui.kind.tekenen.lessen.een_deurknop_de_grond_en"), lijnen: ["M18 180 H182", "M88 180 L80 198", "M112 180 L120 198"], vol: [cirkel(107, 162, 2.5)], vanaf: "8-9" },
      { zeg: ui("ui.kind.tekenen.lessen.dakpannen_twee_strepen_over_het"), lijnen: ["M61 82 H124", "M80 64 H120", "M166 180 V160", cirkel(166, 154, 6)], vanaf: "10-12" },
      { zeg: ui("ui.kind.tekenen.lessen.kleur_je_huis_nu_in"), lijnen: [] },
    ],
  },
  {
    id: "vogel", naam: ui("ui.kind.tekenen.lessen.vogel"), emoji: "🐦", scene: "lucht", uitknippen: true,
    klaar: ui("ui.kind.tekenen.lessen.jouw_vogel_vliegt_door_de"),
    stappen: [
      { zeg: ui("ui.kind.tekenen.lessen.teken_een_groot_ovaal_dat"), lijnen: [ovaal(95, 112, 45, 30)] },
      { zeg: ui("ui.kind.tekenen.lessen.een_cirkel_voor_het_hoofd"), lijnen: [cirkel(140, 82, 20)] },
      { zeg: ui("ui.kind.tekenen.lessen.een_puntige_snavel_en_een"), lijnen: ["M158 76 L180 85 L158 92"], vol: [cirkel(146, 78, 3)] },
      { zeg: ui("ui.kind.tekenen.lessen.een_vleugel_op_het_lijf"), lijnen: ["M72 108 Q94 72 122 100 Q100 122 72 108 Z"] },
      { zeg: ui("ui.kind.tekenen.lessen.een_staart_met_veren_aan"), lijnen: ["M52 104 L18 88 L28 112 L18 134 L55 120"], vanaf: "6-7" },
      { zeg: ui("ui.kind.tekenen.lessen.twee_pootjes_onder_het_lijf"), lijnen: ["M85 141 V160", "M105 141 V160", "M78 160 H92", "M98 160 H112"], vanaf: "8-9" },
      { zeg: ui("ui.kind.tekenen.lessen.veertjes_op_de_vleugel"), lijnen: ["M86 100 q6 -6 12 -2", "M94 108 q6 -6 12 -2", "M84 112 q6 -4 10 0"], vanaf: "10-12" },
      { zeg: ui("ui.kind.tekenen.lessen.kleur_je_vogel_nu_in"), lijnen: [] },
    ],
  },
  {
    id: "kat", naam: ui("ui.kind.tekenen.lessen.kat"), emoji: "🐱", scene: "bos", uitknippen: true,
    klaar: ui("ui.kind.tekenen.lessen.jouw_kat_gaat_op_wandeling"),
    stappen: [
      { zeg: ui("ui.kind.tekenen.lessen.teken_een_cirkel_dat_is"), lijnen: [cirkel(100, 70, 32)] },
      { zeg: ui("ui.kind.tekenen.lessen.twee_puntige_oren_bovenop"), lijnen: ["M76 50 L72 20 L95 40", "M105 40 L128 20 L124 50"] },
      { zeg: ui("ui.kind.tekenen.lessen.twee_oogjes_en_een_driehoekig"), lijnen: [], vol: [cirkel(88, 64, 4.5), cirkel(112, 64, 4.5), "M95 76 L105 76 L100 82 Z"] },
      { zeg: ui("ui.kind.tekenen.lessen.een_mondje_onder_de_neus"), lijnen: ["M100 82 Q95 90 88 86", "M100 82 Q105 90 112 86"] },
      { zeg: ui("ui.kind.tekenen.lessen.snorharen_drie_aan_elke_kant"), lijnen: ["M84 80 L58 74", "M84 84 L58 86", "M116 80 L142 74", "M116 84 L142 86"], vanaf: "6-7" },
      { zeg: ui("ui.kind.tekenen.lessen.het_lijf_een_grote_boog"), lijnen: ["M78 96 C60 130 62 180 100 180 C138 180 140 130 122 96"], vanaf: "6-7" },
      { zeg: ui("ui.kind.tekenen.lessen.twee_pootjes_en_een_lange"), lijnen: [ovaal(86, 180, 12, 7), ovaal(114, 180, 12, 7), "M136 168 C172 164 178 122 156 112"], vanaf: "8-9" },
      { zeg: ui("ui.kind.tekenen.lessen.strepen_op_het_hoofd_en"), lijnen: ["M92 41 L94 50", "M100 38 V48", "M108 41 L106 50", "M66 138 H80", "M120 138 H134", "M68 152 H80", "M120 152 H132"], vanaf: "10-12" },
      { zeg: ui("ui.kind.tekenen.lessen.kleur_je_kat_nu_in"), lijnen: [] },
    ],
  },
  {
    id: "hond", naam: ui("ui.kind.tekenen.lessen.hond"), emoji: "🐶", scene: "bos", uitknippen: true,
    klaar: ui("ui.kind.tekenen.lessen.jouw_hond_rent_door_het"),
    stappen: [
      { zeg: ui("ui.kind.tekenen.lessen.teken_een_groot_ovaal_dat_2"), lijnen: [ovaal(100, 82, 34, 38)] },
      { zeg: ui("ui.kind.tekenen.lessen.twee_lange_flaporen_aan_de"), lijnen: ["M70 60 C46 58 40 108 58 118 C66 104 66 84 72 72", "M130 60 C154 58 160 108 142 118 C134 104 134 84 128 72"] },
      { zeg: ui("ui.kind.tekenen.lessen.twee_oogjes_en_een_grote"), lijnen: [], vol: [cirkel(87, 74, 5), cirkel(113, 74, 5), ovaal(100, 94, 9, 6)] },
      { zeg: ui("ui.kind.tekenen.lessen.een_lachende_mond"), lijnen: ["M100 100 V108", "M88 108 Q100 118 112 108"] },
      { zeg: ui("ui.kind.tekenen.lessen.een_tong_die_uit_de"), lijnen: ["M95 113 Q100 128 105 113"], vanaf: "6-7" },
      { zeg: ui("ui.kind.tekenen.lessen.het_lijf_onder_het_hoofd"), lijnen: ["M76 114 C62 142 64 182 100 182 C136 182 138 142 124 114"], vanaf: "6-7" },
      { zeg: ui("ui.kind.tekenen.lessen.een_halsband_met_een_rond"), lijnen: ["M76 120 Q100 134 124 120", cirkel(100, 134, 4), ovaal(120, 158, 9, 7)], vanaf: "8-9" },
      { zeg: ui("ui.kind.tekenen.lessen.pootjes_en_een_kwispelende_staart"), lijnen: [ovaal(86, 182, 12, 7), ovaal(114, 182, 12, 7), "M134 166 Q158 160 160 134"], vanaf: "10-12" },
      { zeg: ui("ui.kind.tekenen.lessen.kleur_je_hond_nu_in"), lijnen: [] },
    ],
  },
  {
    id: "aap", naam: ui("ui.kind.tekenen.lessen.aap"), emoji: "🐵", scene: "bos", uitknippen: true,
    klaar: ui("ui.kind.tekenen.lessen.jouw_aap_huppelt_door_het_bos"),
    stappen: [
      { zeg: ui("ui.kind.tekenen.lessen.aap_teken_een_cirkel_hoofd"), lijnen: [cirkel(100, 62, 32)] },
      { zeg: ui("ui.kind.tekenen.lessen.aap_twee_ronde_oren_opzij"), lijnen: ["M69.6 52 A12 12 0 1 0 69.6 72", "M130.4 52 A12 12 0 1 1 130.4 72"] },
      { zeg: ui("ui.kind.tekenen.lessen.aap_gezichtje_als_een_hartje"), lijnen: ["M100 52 C90 40 72 44 74 62 C76 84 88 90 100 90 C112 90 124 84 126 62 C128 44 110 40 100 52 Z"] },
      { zeg: ui("ui.kind.tekenen.lessen.aap_oogjes_neusgaatjes_en_lach"), lijnen: ["M89 80 Q100 89 111 80"], vol: [cirkel(90, 60, 4), cirkel(110, 60, 4), cirkel(96, 72, 1.8), cirkel(104, 72, 1.8)] },
      { zeg: ui("ui.kind.tekenen.lessen.aap_het_lijf_een_grote_boog"), lijnen: ["M80 90 C62 120 66 168 100 168 C134 168 138 120 120 90"], vanaf: "6-7" },
      { zeg: ui("ui.kind.tekenen.lessen.aap_twee_voeten_onderaan"), lijnen: [ovaal(82, 170, 13, 7), ovaal(118, 170, 13, 7)], vanaf: "6-7" },
      { zeg: ui("ui.kind.tekenen.lessen.aap_lange_armen_en_een_buik"), lijnen: ["M77 106 Q50 128 56 154", cirkel(57, 160, 6), "M123 106 Q156 102 160 86", cirkel(161, 80, 6), ovaal(100, 134, 18, 22)], vanaf: "8-9" },
      { zeg: ui("ui.kind.tekenen.lessen.aap_een_lange_krulstaart"), lijnen: ["M132 150 C162 158 180 138 172 116 C166 102 150 106 156 120"], vanaf: "8-9" },
      { zeg: ui("ui.kind.tekenen.lessen.aap_binnen_oortjes_en_een_banaan"), lijnen: [cirkel(63, 62, 5), cirkel(137, 62, 5), "M156 76 C144 58 150 40 166 32 C160 46 162 62 172 74 Z"], vanaf: "10-12" },
      { zeg: ui("ui.kind.tekenen.lessen.kleur_je_aap_nu_in"), lijnen: [] },
    ],
  },
  {
    id: "schildpad", naam: ui("ui.kind.tekenen.lessen.schildpad"), emoji: "🐢", scene: "zee", uitknippen: true,
    klaar: ui("ui.kind.tekenen.lessen.jouw_schildpad_zwemt_in_de"),
    stappen: [
      { zeg: ui("ui.kind.tekenen.lessen.teken_een_grote_halve_cirkel"), lijnen: ["M45 120 C50 58 140 58 150 120 Z"] },
      { zeg: ui("ui.kind.tekenen.lessen.een_rond_hoofd_aan_de"), lijnen: ["M148 106 C158 92 184 94 184 110 C182 124 160 124 149 118"] },
      { zeg: ui("ui.kind.tekenen.lessen.twee_pootjes_onder_het_schild"), lijnen: ["M62 120 L58 140 H78 L80 120", "M116 120 L114 140 H134 L132 120"] },
      { zeg: ui("ui.kind.tekenen.lessen.een_oogje_en_een_lachje"), lijnen: ["M178 116 q-6 4 -12 0"], vol: [cirkel(170, 104, 3)] },
      { zeg: ui("ui.kind.tekenen.lessen.een_patroon_op_het_schild"), lijnen: ["M66 120 L78 90 H118 L130 120", "M78 90 L98 68 L118 90"], vanaf: "6-7" },
      { zeg: ui("ui.kind.tekenen.lessen.een_klein_puntig_staartje"), lijnen: ["M47 114 L30 120 L46 122"], vanaf: "8-9" },
      { zeg: ui("ui.kind.tekenen.lessen.een_rand_onder_het_schild"), lijnen: ["M42 126 H153", "M98 90 V120", "M62 102 L78 90", "M118 90 L136 102"], vanaf: "10-12" },
      { zeg: ui("ui.kind.tekenen.lessen.kleur_je_schildpad_nu_in"), lijnen: [] },
    ],
  },
  {
    id: "slak", naam: ui("ui.kind.tekenen.lessen.slak"), emoji: "🐌", scene: "bos", uitknippen: true,
    klaar: ui("ui.kind.tekenen.lessen.jouw_slak_kruipt_door_het"),
    stappen: [
      { zeg: ui("ui.kind.tekenen.lessen.teken_een_grote_cirkel_dat_2"), lijnen: [cirkel(85, 98, 36)] },
      { zeg: ui("ui.kind.tekenen.lessen.een_slinger_in_het_huisje"), lijnen: ["M85 98 a4 4 0 0 1 8 0 a6 6 0 0 1 -12 0 a10 10 0 0 1 20 0 a14 14 0 0 1 -28 0 a18 18 0 0 1 36 0"] },
      { zeg: ui("ui.kind.tekenen.lessen.het_lijf_van_de_slak"), lijnen: ["M38 140 Q38 132 60 134 H150 Q164 134 162 110 Q160 92 148 92 Q136 96 138 134"] },
      { zeg: ui("ui.kind.tekenen.lessen.twee_voelsprieten_met_bolletjes"), lijnen: ["M152 94 L160 66", "M144 94 L138 68"], vol: [cirkel(160, 64, 4), cirkel(138, 66, 4)] },
      { zeg: ui("ui.kind.tekenen.lessen.een_oogje_en_een_lachje"), lijnen: ["M158 116 q-4 4 -9 1"], vol: [cirkel(152, 104, 3)], vanaf: "6-7" },
      { zeg: ui("ui.kind.tekenen.lessen.stipjes_op_het_huisje"), lijnen: [], vol: [cirkel(60, 80, 3), cirkel(110, 78, 3), cirkel(112, 116, 3), cirkel(58, 118, 3)], vanaf: "8-9" },
      { zeg: ui("ui.kind.tekenen.lessen.grassprietjes_onder_de_slak"), lijnen: ["M20 142 H180", "M30 142 l4 -12 l4 12", "M170 142 l4 -12 l4 12"], vanaf: "10-12" },
      { zeg: ui("ui.kind.tekenen.lessen.kleur_je_slak_nu_in"), lijnen: [] },
    ],
  },
  {
    id: "vlinder", naam: ui("ui.kind.tekenen.lessen.vlinder"), emoji: "🦋", scene: "lucht", uitknippen: true,
    klaar: ui("ui.kind.tekenen.lessen.jouw_vlinder_fladdert_door_de"),
    stappen: [
      { zeg: ui("ui.kind.tekenen.lessen.teken_een_smal_lang_ovaal"), lijnen: [ovaal(100, 100, 8, 40)] },
      { zeg: ui("ui.kind.tekenen.lessen.twee_grote_vleugels_bovenaan_links"), lijnen: ["M95 88 C70 38 22 50 40 96 C52 110 80 106 95 100", "M105 88 C130 38 178 50 160 96 C148 110 120 106 105 100"] },
      { zeg: ui("ui.kind.tekenen.lessen.twee_kleinere_vleugels_onderaan"), lijnen: ["M95 106 C68 110 48 152 74 156 C90 156 96 132 97 118", "M105 106 C132 110 152 152 126 156 C110 156 104 132 103 118"] },
      { zeg: ui("ui.kind.tekenen.lessen.twee_voelsprieten_bovenop"), lijnen: ["M97 62 Q90 46 82 40", "M103 62 Q110 46 118 40"], vol: [cirkel(82, 40, 3), cirkel(118, 40, 3)] },
      { zeg: ui("ui.kind.tekenen.lessen.grote_rondjes_op_de_bovenste"), lijnen: [cirkel(62, 78, 9), cirkel(138, 78, 9)], vanaf: "6-7" },
      { zeg: ui("ui.kind.tekenen.lessen.kleine_rondjes_op_de_onderste"), lijnen: [cirkel(80, 138, 5), cirkel(120, 138, 5)], vanaf: "8-9" },
      { zeg: ui("ui.kind.tekenen.lessen.lijntjes_in_de_vleugels_voor"), lijnen: ["M95 96 Q70 90 48 72", "M105 96 Q130 90 152 72", "M96 112 Q80 124 72 146", "M104 112 Q120 124 128 146"], vanaf: "10-12" },
      { zeg: ui("ui.kind.tekenen.lessen.kleur_je_vlinder_nu_in"), lijnen: [] },
    ],
  },
  {
    id: "raket", naam: ui("ui.kind.tekenen.lessen.raket"), emoji: "🚀", scene: "ruimte", uitknippen: true,
    klaar: ui("ui.kind.tekenen.lessen.jouw_raket_vliegt_door_de"),
    stappen: [
      { zeg: ui("ui.kind.tekenen.lessen.teken_een_lange_vorm_met"), lijnen: ["M80 150 V70 Q100 24 120 70 V150 Z"] },
      { zeg: ui("ui.kind.tekenen.lessen.een_rond_raampje"), lijnen: [cirkel(100, 86, 12)] },
      { zeg: ui("ui.kind.tekenen.lessen.twee_vleugels_onderaan_links_en"), lijnen: ["M80 118 L58 156 L80 150", "M120 118 L142 156 L120 150"] },
      { zeg: ui("ui.kind.tekenen.lessen.vuur_onder_de_raket"), lijnen: ["M86 150 Q100 192 114 150"] },
      { zeg: ui("ui.kind.tekenen.lessen.een_streep_over_de_raket"), lijnen: ["M80 112 H120"], vanaf: "6-7" },
      { zeg: ui("ui.kind.tekenen.lessen.een_kleiner_vlammetje_in_het"), lijnen: ["M94 150 Q100 172 106 150", "M93 81 q4 -5 9 -4"], vanaf: "8-9" },
      { zeg: ui("ui.kind.tekenen.lessen.sterretjes_om_de_raket_heen"), lijnen: ["M30 40 h12 M36 34 v12", "M160 56 h12 M166 50 v12", "M40 150 h8 M44 146 v8"], vanaf: "10-12" },
      { zeg: ui("ui.kind.tekenen.lessen.kleur_je_raket_nu_in"), lijnen: [] },
    ],
  },
  {
    id: "auto", naam: ui("ui.kind.tekenen.lessen.auto"), emoji: "🚗", scene: "weg", uitknippen: true,
    klaar: ui("ui.kind.tekenen.lessen.jouw_auto_rijdt_over_de"),
    stappen: [
      { zeg: ui("ui.kind.tekenen.lessen.teken_de_auto_onderaan_lang"), lijnen: ["M30 130 V105 H60 L80 80 H130 L150 105 H175 V130 Z"] },
      { zeg: ui("ui.kind.tekenen.lessen.twee_grote_ronde_wielen"), lijnen: [cirkel(65, 132, 16), cirkel(145, 132, 16)] },
      { zeg: ui("ui.kind.tekenen.lessen.twee_ramen_in_het_dakje"), lijnen: ["M68 105 L84 86 H102 V105 Z", "M110 86 H126 L141 105 H110 Z"] },
      { zeg: ui("ui.kind.tekenen.lessen.een_deur_met_een_handvat"), lijnen: ["M106 105 V128", "M112 112 H120"] },
      { zeg: ui("ui.kind.tekenen.lessen.een_koplamp_voorop_en_een"), lijnen: ["M166 110 h9 v8 h-9 Z", cirkel(65, 132, 6), cirkel(145, 132, 6)], vanaf: "6-7" },
      { zeg: ui("ui.kind.tekenen.lessen.een_bumper_en_rookwolkjes_achter"), lijnen: ["M175 124 H182", cirkel(20, 124, 4), cirkel(10, 114, 6)], vanaf: "8-9" },
      { zeg: ui("ui.kind.tekenen.lessen.kleur_je_auto_nu_in"), lijnen: [] },
    ],
  },
  {
    id: "sneeuwpop", naam: ui("ui.kind.tekenen.lessen.sneeuwpop"), emoji: "⛄", scene: "winter", uitknippen: true,
    klaar: ui("ui.kind.tekenen.lessen.jouw_sneeuwpop_staat_in_de"),
    stappen: [
      { zeg: ui("ui.kind.tekenen.lessen.teken_een_grote_bal_onderaan"), lijnen: [cirkel(100, 150, 38)] },
      { zeg: ui("ui.kind.tekenen.lessen.een_kleinere_bal_erop"), lijnen: [cirkel(100, 90, 26)] },
      { zeg: ui("ui.kind.tekenen.lessen.en_de_kleinste_bal_bovenop"), lijnen: [cirkel(100, 46, 19)] },
      { zeg: ui("ui.kind.tekenen.lessen.oogjes_en_een_wortel_als"), lijnen: ["M100 50 L120 54 L100 57 Z"], vol: [cirkel(93, 44, 3), cirkel(107, 44, 3)] },
      { zeg: ui("ui.kind.tekenen.lessen.een_hoge_hoed_op_zijn"), lijnen: ["M80 32 H120", "M87 32 V8 H113 V32"], vanaf: "6-7" },
      { zeg: ui("ui.kind.tekenen.lessen.takken_als_armen_en_knopen"), lijnen: ["M73 90 L45 70 M52 75 L44 82", "M127 90 L155 70 M148 75 L156 82"], vol: [cirkel(100, 84, 3), cirkel(100, 98, 3), cirkel(100, 140, 3)], vanaf: "8-9" },
      { zeg: ui("ui.kind.tekenen.lessen.een_sjaal_en_een_lachende"), lijnen: ["M84 66 Q100 76 116 66", "M108 71 L112 92 L120 90 L116 70", "M93 57 q7 5 14 0"], vanaf: "10-12" },
      { zeg: ui("ui.kind.tekenen.lessen.kleur_de_hoed_de_wortel"), lijnen: [] },
    ],
  },
  {
    id: "bloem", naam: ui("ui.kind.tekenen.lessen.bloem"), emoji: "🌻", scene: "tuin", uitknippen: true,
    klaar: ui("ui.kind.tekenen.lessen.jouw_bloem_staat_in_de"),
    stappen: [
      { zeg: ui("ui.kind.tekenen.lessen.teken_een_rondje_dat_is"), lijnen: [cirkel(100, 70, 14)] },
      { zeg: ui("ui.kind.tekenen.lessen.blaadjes_rondom_het_hart"), lijnen: [0, 60, 120, 180, 240, 300].map((h) => blad(100 + 14 * Math.cos((h - 90) * Math.PI / 180), 70 + 14 * Math.sin((h - 90) * Math.PI / 180), h - 90, 30, 11)) },
      { zeg: ui("ui.kind.tekenen.lessen.een_lange_steel_naar_beneden"), lijnen: ["M100 114 V172"] },
      { zeg: ui("ui.kind.tekenen.lessen.twee_groene_blaadjes_aan_de"), lijnen: ["M100 150 Q72 130 62 146 Q80 160 100 150", "M100 132 Q128 112 138 128 Q120 142 100 132"] },
      { zeg: ui("ui.kind.tekenen.lessen.een_bloempot_onderaan"), lijnen: ["M68 172 H132 L124 198 H76 Z"], vanaf: "6-7" },
      { zeg: ui("ui.kind.tekenen.lessen.stipjes_in_het_hart_van"), lijnen: [], vol: [cirkel(95, 66, 2.5), cirkel(105, 66, 2.5), cirkel(100, 75, 2.5)], vanaf: "8-9" },
      { zeg: ui("ui.kind.tekenen.lessen.een_bijtje_dat_naar_de"), lijnen: [ovaal(162, 40, 9, 6), "M159 35 V45", "M165 35 V45", cirkel(158, 30, 4), cirkel(166, 30, 4)], vanaf: "10-12" },
      { zeg: ui("ui.kind.tekenen.lessen.kleur_je_bloem_nu_in"), lijnen: [] },
    ],
  },
  {
    id: "dino", naam: ui("ui.kind.tekenen.lessen.dinosaurus"), emoji: "🦕", scene: "bos", vanaf: "8-9", uitknippen: true,
    klaar: ui("ui.kind.tekenen.lessen.jouw_dinosaurus_stampt_door_het"),
    stappen: [
      { zeg: ui("ui.kind.tekenen.lessen.teken_een_groot_ovaal_dat_3"), lijnen: [ovaal(95, 125, 45, 28)] },
      { zeg: ui("ui.kind.tekenen.lessen.een_lange_nek_met_een"), lijnen: ["M124 110 C136 80 140 52 150 43 C160 34 178 38 176 50 C174 58 160 58 156 56 C150 70 146 96 139 116"] },
      { zeg: ui("ui.kind.tekenen.lessen.een_lange_staart_naar_achteren"), lijnen: ["M52 118 C30 116 15 130 8 146 C25 140 40 138 56 134"] },
      { zeg: ui("ui.kind.tekenen.lessen.vier_dikke_poten"), lijnen: ["M66 148 V176 H80 V152", "M88 152 V176 H100 V153", "M108 152 V176 H120 V151", "M126 147 V176 H138 V140"] },
      { zeg: ui("ui.kind.tekenen.lessen.een_oogje_en_een_lachje"), lijnen: ["M174 52 q-4 3 -8 2"], vol: [cirkel(165, 45, 2.5)] },
      { zeg: ui("ui.kind.tekenen.lessen.puntjes_op_de_rug"), lijnen: ["M68 102 l6 -10 l6 10", "M86 98 l6 -10 l6 10", "M104 98 l6 -10 l6 10"], vanaf: "10-12" },
      { zeg: ui("ui.kind.tekenen.lessen.vlekken_op_het_lijf"), lijnen: [cirkel(80, 122, 6), cirkel(102, 130, 5), cirkel(118, 118, 4)], vanaf: "10-12" },
      { zeg: ui("ui.kind.tekenen.lessen.kleur_je_dinosaurus_nu_in"), lijnen: [] },
    ],
  },
  {
    id: "landschap", naam: ui("ui.kind.tekenen.lessen.landschap"), emoji: "🏞️", scene: "schilderij", vanaf: "8-9", uitknippen: false,
    klaar: ui("ui.kind.tekenen.lessen.jouw_landschap_komt_tot_leven"),
    stappen: [
      { zeg: ui("ui.kind.tekenen.lessen.teken_een_golvende_lijn_over"), lijnen: ["M0 150 Q50 128 100 145 T200 135"] },
      { zeg: ui("ui.kind.tekenen.lessen.twee_bergen_erachter_grote_puntige"), lijnen: ["M20 140 L65 55 L106 132", "M90 128 L135 45 L186 136"] },
      { zeg: ui("ui.kind.tekenen.lessen.sneeuw_op_de_toppen_van"), lijnen: ["M53 78 L65 55 L77 78 L71 72 L65 80 L59 72 Z", "M122 70 L135 45 L148 70 L142 64 L135 72 L128 64 Z"] },
      { zeg: ui("ui.kind.tekenen.lessen.een_rivier_die_van_de"), lijnen: ["M100 143 C82 160 104 178 84 200", "M110 141 C100 165 130 178 124 200"] },
      { zeg: ui("ui.kind.tekenen.lessen.een_boom_een_stam_en"), lijnen: ["M32 186 V160", cirkel(32, 148, 14)] },
      { zeg: ui("ui.kind.tekenen.lessen.een_zon_in_de_lucht"), lijnen: [cirkel(170, 30, 12), "M98 28 q5 -5 10 0 q5 -5 10 0", "M70 40 q4 -4 8 0 q4 -4 8 0"] },
      { zeg: ui("ui.kind.tekenen.lessen.een_wolk_en_zonnestralen"), lijnen: ["M20 42 q4 -12 18 -6 q8 -10 20 0 q10 2 4 12 h-38 q-8 -2 -4 -6 Z", "M170 10 V4", "M152 30 H146", "M184 16 L189 11", "M156 16 L151 11"], vanaf: "10-12" },
      { zeg: ui("ui.kind.tekenen.lessen.kleur_je_landschap_nu_in"), lijnen: [] },
    ],
  },
];

export const lessenVoor = (band: AgeBand) => LESSEN.filter((l) => mag(band, l.vanaf));
export const stappenVoor = (les: Les, band: AgeBand) => les.stappen.filter((s) => mag(band, s.vanaf));
export const lesById = (id: string) => LESSEN.find((l) => l.id === id);
