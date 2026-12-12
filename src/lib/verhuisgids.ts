import { ui } from "./taalpakket";
// Verhuisgids: emigratie-checklist voor ouders, per land van vertrek en land van bestemming.
// De inhoud staat hier in de app; in de database bewaren we alleen per gezin de route, de vertrekdatum en wat bezig/klaar is.
// Regels veranderen: pas GECONTROLEERD aan als je de lijst nakijkt, en verwijs altijd naar de officiële bron.
// Een stap-id nooit hergebruiken voor iets anders (oude vinkjes blijven anders hangen).
//
// Een land toevoegen:
// 1. Zet het in LANDEN (naam, taal, vlag).
// 2. Schrijf stappen met naar: ["XX"] (aankomst daar) en eventueel van: ["XX"] (vertrek daaruit). Begin de id met de landcode.
// 3. Zet het onderwerp van nieuwe stappen in PER_STAP in src/lib/community.ts.
// Stappen zonder van/naar gelden voor elke route. In teksten wordt {naar}, {van} en {taal} ingevuld.

export const GECONTROLEERD = "december 2026";

export type Land = "NL" | "ES" | "IT";
export type Vertrekland = Land | "anders";
export const LANDEN: Record<Land, { naam: string; taal: string; vlag: string }> = {
  NL: { naam: ui("ui.lib.verhuisgids.nederland"), taal: "Nederlands", vlag: "🇳🇱" },
  ES: { naam: ui("ui.lib.verhuisgids.spanje"), taal: "Spaans", vlag: "🇪🇸" },
  IT: { naam: ui("ui.lib.verhuisgids.italie"), taal: "Italiaans", vlag: "🇮🇹" },
};
export const BESTEMMINGEN = Object.keys(LANDEN) as Land[];
export const VERTREKLANDEN: Vertrekland[] = [...BESTEMMINGEN, "anders"];
export const landNaam = (l: Vertrekland) => (l === "anders" ? ui("ui.lib.verhuisgids.een_ander_land") : LANDEN[l].naam);
export const landVlag = (l: Vertrekland) => (l === "anders" ? "🌍" : LANDEN[l].vlag);
export type Route = { van: Vertrekland; naar: Land };
export const STANDAARD_ROUTE: Route = { van: "NL", naar: "ES" };

export type Fase = "voor" | "aankomst" | "later";
const FASES_BASIS: { id: Fase; label: string; uitleg: string }[] = [
  { id: "voor", label: ui("ui.lib.verhuisgids.voor_vertrek"), uitleg: ui("ui.lib.verhuisgids.het_half_jaar_voordat_jullie") },
  { id: "aankomst", label: ui("ui.lib.verhuisgids.eerste_maanden"), uitleg: ui("ui.lib.verhuisgids.de_eerste_drie_maanden_in") },
  { id: "later", label: ui("ui.lib.verhuisgids.jaar_1_2"), uitleg: ui("ui.lib.verhuisgids.als_jullie_er_eenmaal_wonen") },
];

export type Stap = {
  id: string;
  fase: Fase;
  // Alleen bij vertrek uit deze landen / aankomst in deze landen. Leeg = altijd.
  van?: Vertrekland[];
  naar?: Land[];
  titel: string;
  kort: string;
  uitleg: string;
  // Praktische tip van ouders die het zelf deden; komt opvallend in beeld.
  tip?: string;
  // Handige externe rekenhulp of tool bij de tip.
  hulp?: { naam: string; url: string };
  // Dagen ten opzichte van de vertrekdatum (negatief = ervoor). Bepaalt volgorde en "Binnenkort".
  dag: number;
  bron?: { naam: string; url: string };
  // Link naar een onderdeel van de app zelf.
  app?: { label: string; pad: string };
};

const ALLE_STAPPEN: Stap[] = [
  // ---------------- Voor vertrek ----------------
  {
    id: "id-geldig", van: ["NL"], fase: "voor", dag: -180, titel: ui("ui.lib.verhuisgids.paspoorten_en_id_kaarten_verlengen"),
    kort: ui("ui.lib.verhuisgids.van_iedereen_ook_als_ze"),
    uitleg: ui("ui.lib.verhuisgids.voor_bijna_alles_in_naar"),
    tip: ui("ui.lib.verhuisgids.verleng_ze_nu_al_ook"),
    bron: { naam: "rijksoverheid.nl", url: "https://www.rijksoverheid.nl/onderwerpen/paspoort-en-identiteitskaart" },
  },
  {
    id: "school-kiezen", naar: ["ES"], fase: "voor", dag: -180, titel: ui("ui.lib.verhuisgids.school_kiezen_en_aanmelden"),
    kort: ui("ui.lib.verhuisgids.openbare_concertada_internationale_of_tw"),
    uitleg: ui("ui.lib.verhuisgids.aanmelden_voor_openbare_scholen_gaat"),
    tip: ui("ui.lib.verhuisgids.anders_dan_in_nederland_en"),
    bron: { naam: "educacionfpydeportes.gob.es", url: "https://www.educacionfpydeportes.gob.es/" },
  },
  {
    id: "spaans-kinderen", naar: ["ES"], fase: "voor", dag: -180, titel: ui("ui.lib.verhuisgids.kinderen_alvast_spaans_laten_oefenen"),
    kort: ui("ui.lib.verhuisgids.zet_de_leertaal_op_spaans"),
    uitleg: ui("ui.lib.verhuisgids.kies_bij_elk_kind_in"),
    app: { label: ui("ui.lib.verhuisgids.naar_beheer"), pad: "/beheer" },
  },
  {
    id: "nie", naar: ["ES"], fase: "voor", dag: -180, titel: ui("ui.lib.verhuisgids.nie_nummer_aanvragen"),
    kort: ui("ui.lib.verhuisgids.zo_vroeg_mogelijk_het_kost"),
    uitleg: ui("ui.lib.verhuisgids.het_nie_is_je_spaanse"),
    tip: ui("ui.lib.verhuisgids.vraag_het_nie_zo_vroeg"),
    bron: { naam: ui("ui.lib.verhuisgids.spaanse_politie_sede"), url: "https://sede.policia.gob.es/portalCiudadano/_es/tramites_extranjeria_tramite_certificadoregistro_ciudadanoue.php" },
  },
  {
    id: "akten", van: ["NL"], fase: "voor", dag: -120, titel: ui("ui.lib.verhuisgids.gezinspapieren_regelen"),
    kort: ui("ui.lib.verhuisgids.geboorte_en_huwelijksakten_meertalig"),
    uitleg: ui("ui.lib.verhuisgids.instanties_in_naar_vragen_vaak"),
    tip: ui("ui.lib.verhuisgids.hebben_jullie_kinderen_maar_zijn"),
    bron: { naam: "rijksoverheid.nl", url: "https://www.rijksoverheid.nl/" },
  },
  {
    id: "zorg-regelen", naar: ["ES"], fase: "voor", dag: -90, titel: ui("ui.lib.verhuisgids.zorgverzekering_in_spanje_regelen"),
    kort: ui("ui.lib.verhuisgids.begin_3_maanden_van_tevoren"),
    uitleg: ui("ui.lib.verhuisgids.ga_je_in_spanje_werken"),
    bron: { naam: "hetcak.nl", url: "https://hetcak.nl/zorgverzekering-buitenland/pensioen-uitkering/emigreren" },
  },
  {
    id: "verhuizer", fase: "voor", dag: -90, titel: ui("ui.lib.verhuisgids.verhuizer_boeken"),
    kort: ui("ui.lib.verhuisgids.vraag_3_offertes_en_vergelijk"),
    uitleg: ui("ui.lib.verhuisgids.je_kunt_een_verhuizer_uit"),
    tip: ui("ui.lib.verhuisgids.verhuizers_hebben_vaak_meerdere_pakkette"),
  },
  {
    id: "opruimen", fase: "voor", dag: -120, titel: ui("ui.lib.verhuisgids.opruimen_wat_gaat_er_mee"),
    kort: ui("ui.lib.verhuisgids.verkopen_of_weggeven_is_vaak"),
    uitleg: ui("ui.lib.verhuisgids.loop_het_huis_door_en"),
    tip: ui("ui.lib.verhuisgids.reken_het_even_uit_vervoeren"),
  },
  {
    id: "huisdieren", fase: "voor", dag: -60, titel: ui("ui.lib.verhuisgids.huisdieren_klaarmaken_voor_de_reis"),
    kort: ui("ui.lib.verhuisgids.chip_eu_dierenpaspoort_en_rabiesprik"),
    uitleg: ui("ui.lib.verhuisgids.honden_katten_en_fretten_hebben"),
    bron: { naam: "nvwa.nl", url: "https://www.nvwa.nl/" },
  },
  {
    id: "leerplicht", van: ["NL"], fase: "voor", dag: -30, titel: ui("ui.lib.verhuisgids.kinderen_afmelden_bij_school"),
    kort: ui("ui.lib.verhuisgids.school_geeft_het_door_aan"),
    uitleg: ui("ui.lib.verhuisgids.meld_de_kinderen_af_bij"),
    tip: ui("ui.lib.verhuisgids.gaan_jullie_maar_een_tijdje"),
    bron: { naam: "rijksoverheid.nl", url: "https://www.rijksoverheid.nl/onderwerpen/leerplicht" },
  },
  {
    id: "svb", van: ["NL"], fase: "voor", dag: -30, titel: ui("ui.lib.verhuisgids.kinderbijslag_verhuizing_doorgeven_aan_d"),
    kort: ui("ui.lib.verhuisgids.ook_bij_pensioen_of_aow"),
    uitleg: ui("ui.lib.verhuisgids.geef_je_vertrek_op_tijd"),
    bron: { naam: "svb.nl", url: "https://www.svb.nl/" },
  },
  {
    id: "toeslagen", van: ["NL"], fase: "voor", dag: -30, titel: ui("ui.lib.verhuisgids.toeslagen_stopzetten"),
    kort: ui("ui.lib.verhuisgids.zorg_huur_en_kinderopvangtoeslag_kindgeb"),
    uitleg: ui("ui.lib.verhuisgids.na_vertrek_heb_je_meestal"),
    bron: { naam: "belastingdienst.nl", url: "https://www.belastingdienst.nl/wps/wcm/connect/nl/buitenland/content/emigreren-checklist" },
  },
  {
    id: "zorg-stoppen", van: ["NL"], fase: "voor", dag: -30, titel: ui("ui.lib.verhuisgids.nederlandse_zorgverzekering_stoppen"),
    kort: ui("ui.lib.verhuisgids.per_datum_van_uitschrijving"),
    uitleg: ui("ui.lib.verhuisgids.je_zorgverzekeraar_stopt_de_verzekering"),
    bron: { naam: "hetcak.nl", url: "https://hetcak.nl/zorgverzekering-buitenland/pensioen-uitkering/emigreren" },
  },
  {
    id: "auto-nl", van: ["NL"], fase: "voor", dag: -30, titel: ui("ui.lib.verhuisgids.auto_meenemen_of_verkopen"),
    kort: ui("ui.lib.verhuisgids.bij_meenemen_later_uitschrijven_bij"),
    uitleg: ui("ui.lib.verhuisgids.neem_je_de_auto_mee"),
    tip: ui("ui.lib.verhuisgids.exporteer_je_de_auto_dan"),
    hulp: { naam: ui("ui.lib.verhuisgids.rekenhulp_bpm_teruggave_bij_export"), url: "https://vwe.nl/bpm-calculator-export/" },
    bron: { naam: "belastingdienst.nl", url: "https://www.belastingdienst.nl/wps/wcm/connect/nl/bpm/content/teruggaaf-bpm-export-gebruikt-motorrijtuig" },
  },
  {
    id: "abonnementen", fase: "voor", dag: -30, titel: ui("ui.lib.verhuisgids.abonnementen_opzeggen"),
    kort: ui("ui.lib.verhuisgids.energie_internet_telefoon_sport_kranten"),
    uitleg: ui("ui.lib.verhuisgids.let_op_opzegtermijnen_houd_je"),
  },
  {
    id: "medisch", fase: "voor", dag: -30, titel: ui("ui.lib.verhuisgids.medische_papieren_verzamelen"),
    kort: ui("ui.lib.verhuisgids.vaccinatieboekjes_recepten_dossier"),
    uitleg: ui("ui.lib.verhuisgids.vraag_bij_de_huisarts_tandarts"),
  },
  {
    id: "digid", van: ["NL"], fase: "voor", dag: -14, titel: ui("ui.lib.verhuisgids.digid_houden"),
    kort: ui("ui.lib.verhuisgids.ook_vanuit_het_buitenland_nodig"),
    uitleg: ui("ui.lib.verhuisgids.met_digid_regel_je_later"),
    bron: { naam: "digid.nl", url: "https://www.digid.nl/" },
  },
  {
    id: "uitschrijven", van: ["NL"], fase: "voor", dag: -5, titel: ui("ui.lib.verhuisgids.uitschrijven_bij_de_gemeente"),
    kort: ui("ui.lib.verhuisgids.kort_voor_vertrek_vraag_je"),
    uitleg: ui("ui.lib.verhuisgids.meld_bij_je_gemeente_dat"),
    bron: { naam: "belastingdienst.nl", url: "https://www.belastingdienst.nl/wps/wcm/connect/nl/buitenland/content/emigreren-checklist" },
  },

  // ---------------- Eerste maanden ----------------
  {
    id: "empadronamiento", naar: ["ES"], fase: "aankomst", dag: 7, titel: ui("ui.lib.verhuisgids.inschrijven_bij_de_gemeente_empadronamie"),
    kort: ui("ui.lib.verhuisgids.bij_het_ayuntamiento_van_je"),
    uitleg: ui("ui.lib.verhuisgids.met_je_huurcontract_of_koopakte"),
  },
  {
    id: "bank-es", naar: ["ES"], fase: "aankomst", dag: 14, titel: ui("ui.lib.verhuisgids.spaanse_bankrekening_openen"),
    kort: ui("ui.lib.verhuisgids.meestal_met_nie_en_paspoort"),
    uitleg: ui("ui.lib.verhuisgids.veel_spaanse_rekeningen_huur_school"),
    tip: ui("ui.lib.verhuisgids.ben_je_nog_geen_resident"),
  },
  {
    id: "school-start", naar: ["ES"], fase: "aankomst", dag: 14, titel: ui("ui.lib.verhuisgids.school_inschrijving_afronden"),
    kort: ui("ui.lib.verhuisgids.uniform_boeken_overblijven_comedor"),
    uitleg: ui("ui.lib.verhuisgids.lever_de_laatste_papieren_in"),
  },
  {
    id: "buurt", fase: "aankomst", dag: 14, titel: ui("ui.lib.verhuisgids.de_buurt_leren_kennen"),
    kort: ui("ui.lib.verhuisgids.speeltuinen_zwembaden_parken"),
    uitleg: ui("ui.lib.verhuisgids.bekijk_wat_andere_gezinnen_in"),
    app: { label: ui("ui.lib.verhuisgids.naar_uitjes"), pad: "/uitjes" },
  },
  {
    id: "registro-ue", naar: ["ES"], fase: "aankomst", dag: 30, titel: ui("ui.lib.verhuisgids.registreren_als_eu_burger"),
    kort: ui("ui.lib.verhuisgids.certificado_de_registro_binnen_3"),
    uitleg: ui("ui.lib.verhuisgids.blijf_je_langer_dan_3"),
    bron: { naam: ui("ui.lib.verhuisgids.spaanse_politie_sede"), url: "https://sede.policia.gob.es/portalCiudadano/_es/tramites_extranjeria_tramite_certificadoregistro_ciudadanoue.php" },
  },
  {
    id: "zorg-es", naar: ["ES"], fase: "aankomst", dag: 30, titel: ui("ui.lib.verhuisgids.zorgkaart_en_huisarts_regelen"),
    kort: ui("ui.lib.verhuisgids.tarjeta_sanitaria_bij_het_centro"),
    uitleg: ui("ui.lib.verhuisgids.met_je_inschrijving_bij_de"),
    bron: { naam: "seg-social.es", url: "https://www.seg-social.es/" },
  },
  {
    id: "auto-es", naar: ["ES"], fase: "aankomst", dag: 30, titel: ui("ui.lib.verhuisgids.auto_inschrijven_in_spanje"),
    kort: ui("ui.lib.verhuisgids.binnen_30_dagen_na_aankomst"),
    uitleg: ui("ui.lib.verhuisgids.als_inwoner_mag_je_niet"),
    bron: { naam: "agenciatributaria.gob.es", url: "https://sede.agenciatributaria.gob.es/Sede/en_gb/vehiculos-embarcaciones/importar-vehiculo/importar-vehiculo/circular-vehiculo-matricula-extranjera.html" },
  },
  {
    id: "adres-nl", van: ["NL"], fase: "aankomst", dag: 30, titel: ui("ui.lib.verhuisgids.nieuw_adres_doorgeven_in_nederland"),
    kort: ui("ui.lib.verhuisgids.svb_belastingdienst_pensioenfonds_bank"),
    uitleg: ui("ui.lib.verhuisgids.de_gemeente_geeft_je_nieuwe"),
  },
  {
    id: "verzekeringen", naar: ["ES"], fase: "aankomst", dag: 45, titel: ui("ui.lib.verhuisgids.verzekeringen_in_spanje_afsluiten"),
    kort: ui("ui.lib.verhuisgids.woning_aansprakelijkheid_auto"),
    uitleg: ui("ui.lib.verhuisgids.verzekeringen_uit_van_dekken_vaak"),
    tip: ui("ui.lib.verhuisgids.een_spaanse_autoverzekering_betaal_je"),
  },
  {
    id: "hypotheek", naar: ["ES"], fase: "later", dag: 90, titel: ui("ui.lib.verhuisgids.huis_kopen_hypotheek_regelen"),
    kort: ui("ui.lib.verhuisgids.als_jullie_in_spanje_een"),
    uitleg: ui("ui.lib.verhuisgids.een_spaanse_hypotheek_kun_je"),
    tip: ui("ui.lib.verhuisgids.ben_je_nog_geen_inwoner"),
  },
  {
    id: "gestoria", naar: ["ES"], fase: "voor", dag: -90, titel: ui("ui.lib.verhuisgids.een_gestor_fiscalist_of_notaris"),
    kort: ui("ui.lib.verhuisgids.hulp_bij_papierwerk_en_belasting"),
    uitleg: ui("ui.lib.verhuisgids.een_gestor_gestoria_helpt_met"),
    tip: ui("ui.lib.verhuisgids.schakel_ze_vroeg_in_in"),
  },

  // ---------------- Jaar 1-2 ----------------
  {
    id: "m-formulier", van: ["NL"], fase: "later", dag: 120, titel: ui("ui.lib.verhuisgids.nederlandse_aangifte_over_het_vertrekjaa"),
    kort: ui("ui.lib.verhuisgids.het_m_formulier"),
    uitleg: ui("ui.lib.verhuisgids.over_het_jaar_dat_je"),
    bron: { naam: "belastingdienst.nl", url: "https://www.belastingdienst.nl/wps/wcm/connect/nl/buitenland/content/emigreren-checklist" },
  },
  {
    id: "nederlands-bijhouden", van: ["NL"], fase: "later", dag: 120, titel: ui("ui.lib.verhuisgids.nederlands_laten_bijhouden"),
    kort: ui("ui.lib.verhuisgids.gewoon_hier_in_nestmundo"),
    uitleg: ui("ui.lib.verhuisgids.op_school_in_naar_gaat"),
    tip: ui("ui.lib.verhuisgids.wil_je_er_ook_les"),
    app: { label: ui("ui.lib.verhuisgids.leertaal_kiezen_in_beheer"), pad: "/beheer" },
    bron: { naam: ui("ui.lib.verhuisgids.stichtingnob_nl_ntc"), url: "https://www.stichtingnob.nl/" },
  },
  {
    id: "school-evaluatie", fase: "later", dag: 180, titel: ui("ui.lib.verhuisgids.hoe_gaat_het_op_school"),
    kort: ui("ui.lib.verhuisgids.gesprek_met_de_juf_of"),
    uitleg: ui("ui.lib.verhuisgids.vraag_na_een_paar_maanden"),
    app: { label: ui("ui.lib.verhuisgids.leertaal_kiezen_in_beheer"), pad: "/beheer" },
  },
  {
    id: "renta", naar: ["ES"], fase: "later", dag: 365, titel: ui("ui.lib.verhuisgids.spaanse_belastingaangifte_renta"),
    kort: ui("ui.lib.verhuisgids.ieder_voorjaar_meestal_april_tot"),
    uitleg: ui("ui.lib.verhuisgids.ben_je_fiscaal_inwoner_van"),
    bron: { naam: "agenciatributaria.gob.es", url: "https://sede.agenciatributaria.gob.es/" },
  },
  {
    id: "rijbewijs", naar: ["ES"], fase: "later", dag: 365, titel: ui("ui.lib.verhuisgids.rijbewijs_verlengen_in_spanje"),
    kort: ui("ui.lib.verhuisgids.als_je_nederlandse_rijbewijs_verloopt"),
    uitleg: ui("ui.lib.verhuisgids.een_rijbewijs_uit_een_eu"),
    bron: { naam: "nederlandwereldwijd.nl", url: "https://www.nederlandwereldwijd.nl/rijbewijs-buitenland/verlengen-spanje" },
  },
  {
    id: "paspoort-buitenland", van: ["NL"], fase: "later", dag: 365, titel: "Paspoort verlengen vanuit {naar}",
    kort: ui("ui.lib.verhuisgids.via_de_ambassade_of_een"),
    uitleg: ui("ui.lib.verhuisgids.kijk_een_half_jaar_voor"),
    tip: ui("ui.lib.verhuisgids.combineer_het_met_een_bezoek"),
    bron: { naam: "nederlandwereldwijd.nl", url: "https://www.nederlandwereldwijd.nl/" },
  },
  // ================= Vertrek uit een ander land (algemeen) =================
  {
    id: "anders-id-geldig", van: ["anders", "ES", "IT"], fase: "voor", dag: -180, titel: ui("ui.lib.verhuisgids.paspoorten_en_id_kaarten_nakijken"),
    kort: ui("ui.lib.verhuisgids.verleng_ze_nu_ook_als"),
    uitleg: ui("ui.lib.verhuisgids.voor_bijna_alles_in_naar_2"),
    tip: ui("ui.lib.verhuisgids.doe_het_hele_gezin_op"),
  },
  {
    id: "anders-akten", van: ["anders", "ES", "IT"], fase: "voor", dag: -120, titel: ui("ui.lib.verhuisgids.gezinspapieren_regelen"),
    kort: ui("ui.lib.verhuisgids.geboorte_en_huwelijksakten_liefst_meerta"),
    uitleg: ui("ui.lib.verhuisgids.instanties_in_naar_vragen_vaak_2"),
  },
  {
    id: "anders-afmelden", van: ["anders"], fase: "voor", dag: -14, titel: ui("ui.lib.verhuisgids.afmelden_bij_gemeente_school_en"),
    kort: ui("ui.lib.verhuisgids.vraag_wat_er_in_je"),
    uitleg: ui("ui.lib.verhuisgids.in_de_meeste_landen_meld"),
  },
  {
    id: "anders-belasting", van: ["anders"], fase: "later", dag: 120, titel: ui("ui.lib.verhuisgids.belasting_over_het_vertrekjaar"),
    kort: ui("ui.lib.verhuisgids.vaak_nog_een_aangifte_in"),
    uitleg: ui("ui.lib.verhuisgids.over_het_jaar_waarin_je"),
  },

  // ================= Vertrek uit Spanje =================
  {
    id: "es-school-baja", van: ["ES"], fase: "voor", dag: -30, titel: ui("ui.lib.verhuisgids.kinderen_afmelden_bij_de_spaanse"),
    kort: ui("ui.lib.verhuisgids.vraag_een_bewijs_van_de"),
    uitleg: ui("ui.lib.verhuisgids.meld_de_kinderen_af_bij_2"),
  },
  {
    id: "es-auto-uit", van: ["ES"], fase: "voor", dag: -30, titel: ui("ui.lib.verhuisgids.auto_meenemen_of_verkopen"),
    kort: "Meenemen = in {naar} inschrijven en in Spanje afmelden",
    uitleg: ui("ui.lib.verhuisgids.neem_je_de_auto_mee_2"),
    bron: { naam: "dgt.es", url: "https://www.dgt.es/" },
  },
  {
    id: "es-hacienda", van: ["ES"], fase: "voor", dag: -14, titel: ui("ui.lib.verhuisgids.vertrek_doorgeven_aan_de_spaanse"),
    kort: ui("ui.lib.verhuisgids.nieuw_adres_en_vertrekdatum_aan"),
    uitleg: ui("ui.lib.verhuisgids.geef_je_nieuwe_adres_in"),
    bron: { naam: "agenciatributaria.gob.es", url: "https://sede.agenciatributaria.gob.es/" },
  },
  {
    id: "es-suministros", van: ["ES"], fase: "voor", dag: -14, titel: ui("ui.lib.verhuisgids.gas_water_licht_en_internet"),
    kort: ui("ui.lib.verhuisgids.ook_de_automatische_afschrijvingen_van"),
    uitleg: ui("ui.lib.verhuisgids.zeg_de_contracten_op_per"),
  },
  {
    id: "es-padron-baja", van: ["ES"], fase: "voor", dag: -5, titel: ui("ui.lib.verhuisgids.uitschrijven_bij_het_ayuntamiento"),
    kort: ui("ui.lib.verhuisgids.baja_del_padron_bij_vertrek"),
    uitleg: ui("ui.lib.verhuisgids.meld_bij_het_ayuntamiento_dat"),
    bron: { naam: "exteriores.gob.es", url: "https://www.exteriores.gob.es/" },
  },

  // ================= Vertrek uit Italië =================
  {
    id: "it-scuola-uit", van: ["IT"], fase: "voor", dag: -30, titel: ui("ui.lib.verhuisgids.kinderen_afmelden_bij_de_italiaanse"),
    kort: ui("ui.lib.verhuisgids.vraag_een_nulla_osta_en"),
    uitleg: ui("ui.lib.verhuisgids.meld_de_kinderen_af_bij_3"),
  },
  {
    id: "it-aire", van: ["IT"], fase: "voor", dag: -5, titel: ui("ui.lib.verhuisgids.uitschrijven_bij_de_comune_of"),
    kort: ui("ui.lib.verhuisgids.italianen_via_het_consulaat_anderen"),
    uitleg: ui("ui.lib.verhuisgids.heb_je_de_italiaanse_nationaliteit"),
    bron: { naam: "esteri.it", url: "https://www.esteri.it/" },
  },

  // ================= Aankomst in Italië =================
  {
    id: "it-taal-kinderen", naar: ["IT"], fase: "voor", dag: -180, titel: ui("ui.lib.verhuisgids.kinderen_laten_wennen_aan_het"),
    kort: ui("ui.lib.verhuisgids.liedjes_boekjes_en_een_taalcoach"),
    uitleg: ui("ui.lib.verhuisgids.italiaans_zit_nog_niet_in"),
    app: { label: ui("ui.lib.verhuisgids.naar_taalcoaches"), pad: "/taalcoaches" },
  },
  {
    id: "it-codice-fiscale", naar: ["IT"], fase: "voor", dag: -150, titel: ui("ui.lib.verhuisgids.codice_fiscale_aanvragen"),
    kort: ui("ui.lib.verhuisgids.het_italiaanse_belastingnummer_voor_iede"),
    uitleg: ui("ui.lib.verhuisgids.de_codice_fiscale_is_je"),
    tip: ui("ui.lib.verhuisgids.vraag_hem_voor_het_hele"),
    bron: { naam: ui("ui.lib.verhuisgids.esteri_it_codice_fiscale"), url: "https://www.esteri.it/it/servizi-consolari-e-visti/italiani-all-estero/codice_fiscale/" },
  },
  {
    id: "it-scuola", naar: ["IT"], fase: "voor", dag: -120, titel: ui("ui.lib.verhuisgids.school_kiezen_en_aanmelden"),
    kort: ui("ui.lib.verhuisgids.inschrijven_kan_het_hele_jaar"),
    uitleg: ui("ui.lib.verhuisgids.in_italie_zijn_kinderen_van"),
    bron: { naam: ui("ui.lib.verhuisgids.mim_gov_it_ministerie_van"), url: "https://www.mim.gov.it/" },
  },
  {
    id: "it-zorg-regelen", naar: ["IT"], fase: "voor", dag: -90, titel: ui("ui.lib.verhuisgids.zorgverzekering_voor_italie_regelen"),
    kort: ui("ui.lib.verhuisgids.nodig_voor_de_inschrijving_als"),
    uitleg: ui("ui.lib.verhuisgids.ga_je_in_italie_werken"),
  },
  {
    id: "it-hulp", naar: ["IT"], fase: "voor", dag: -90, titel: ui("ui.lib.verhuisgids.een_commercialista_of_patronato_zoeken"),
    kort: ui("ui.lib.verhuisgids.hulp_bij_papierwerk_en_belasting"),
    uitleg: ui("ui.lib.verhuisgids.een_commercialista_helpt_met_belasting"),
  },
  {
    id: "it-residenza", naar: ["IT"], fase: "aankomst", dag: 7, titel: ui("ui.lib.verhuisgids.inschrijven_bij_de_comune_residenza"),
    kort: ui("ui.lib.verhuisgids.verplicht_als_je_langer_dan"),
    uitleg: ui("ui.lib.verhuisgids.schrijf_het_gezin_in_bij"),
    tip: ui("ui.lib.verhuisgids.je_krijgt_eerst_een_bewijs"),
    bron: { naam: ui("ui.lib.verhuisgids.polizia_di_stato"), url: "https://www.poliziadistato.it/" },
  },
  {
    id: "it-banca", naar: ["IT"], fase: "aankomst", dag: 14, titel: ui("ui.lib.verhuisgids.italiaanse_bankrekening_openen"),
    kort: ui("ui.lib.verhuisgids.met_codice_fiscale_en_paspoort"),
    uitleg: ui("ui.lib.verhuisgids.huur_school_energie_en_belasting"),
  },
  {
    id: "it-ssn", naar: ["IT"], fase: "aankomst", dag: 30, titel: ui("ui.lib.verhuisgids.inschrijven_bij_de_zorg_ssn"),
    kort: ui("ui.lib.verhuisgids.bij_de_asl_met_je"),
    uitleg: ui("ui.lib.verhuisgids.met_je_inschrijving_bij_de_2"),
    bron: { naam: "salute.gov.it", url: "https://www.salute.gov.it/" },
  },
  {
    id: "it-auto", naar: ["IT"], fase: "aankomst", dag: 60, titel: ui("ui.lib.verhuisgids.auto_inschrijven_in_italie"),
    kort: ui("ui.lib.verhuisgids.binnen_3_maanden_na_je"),
    uitleg: ui("ui.lib.verhuisgids.ben_je_inwoner_van_italie"),
    bron: { naam: "aci.it", url: "https://www.aci.it/" },
  },
  {
    id: "it-buurt-taal", naar: ["IT"], fase: "aankomst", dag: 30, titel: ui("ui.lib.verhuisgids.italiaans_voor_jezelf"),
    kort: ui("ui.lib.verhuisgids.cursus_bij_de_comune_of"),
    uitleg: ui("ui.lib.verhuisgids.veel_gemeenten_en_de_cpia"),
  },
  {
    id: "it-tasse", naar: ["IT"], fase: "later", dag: 365, titel: ui("ui.lib.verhuisgids.italiaanse_belastingaangifte"),
    kort: ui("ui.lib.verhuisgids.elk_jaar_met_hulp_van"),
    uitleg: ui("ui.lib.verhuisgids.ben_je_fiscaal_inwoner_van_2"),
    bron: { naam: "agenziaentrate.gov.it", url: "https://www.agenziaentrate.gov.it/" },
  },
  {
    id: "it-rijbewijs", naar: ["IT"], fase: "later", dag: 365, titel: ui("ui.lib.verhuisgids.rijbewijs_verlengen_in_italie"),
    kort: ui("ui.lib.verhuisgids.als_je_eu_rijbewijs_verloopt"),
    uitleg: ui("ui.lib.verhuisgids.een_rijbewijs_uit_een_eu_2"),
  },

  // ================= Aankomst in Nederland =================
  {
    id: "nl-taal-kinderen", naar: ["NL"], fase: "voor", dag: -180, titel: ui("ui.lib.verhuisgids.kinderen_alvast_nederlands_laten_oefenen"),
    kort: ui("ui.lib.verhuisgids.zet_de_leertaal_op_nederlands"),
    uitleg: ui("ui.lib.verhuisgids.kies_bij_elk_kind_in_2"),
    app: { label: ui("ui.lib.verhuisgids.naar_beheer"), pad: "/beheer" },
  },
  {
    id: "nl-school", naar: ["NL"], fase: "voor", dag: -90, titel: ui("ui.lib.verhuisgids.school_kiezen_en_aanmelden"),
    kort: "Je kiest zelf een school; vanaf 5 jaar leerplichtig",
    uitleg: ui("ui.lib.verhuisgids.in_nederland_kies_je_zelf"),
    bron: { naam: ui("ui.lib.verhuisgids.rijksoverheid_nl_leerplicht"), url: "https://www.rijksoverheid.nl/onderwerpen/leerplicht" },
  },
  {
    id: "nl-inschrijven", naar: ["NL"], fase: "aankomst", dag: 3, titel: ui("ui.lib.verhuisgids.inschrijven_bij_de_gemeente_en"),
    kort: ui("ui.lib.verhuisgids.binnen_5_dagen_na_aankomst"),
    uitleg: ui("ui.lib.verhuisgids.blijf_je_langer_dan_4"),
    tip: ui("ui.lib.verhuisgids.maak_de_afspraak_al_voor"),
    bron: { naam: "nederlandwereldwijd.nl", url: "https://www.nederlandwereldwijd.nl/wonen-werken/basisregistratie-personen/inschrijven-in-de-brp/wanneer-moet-ik-me-inschrijven-bij-een-nederlandse-gemeente" },
  },
  {
    id: "nl-zorgverzekering", naar: ["NL"], fase: "aankomst", dag: 14, titel: ui("ui.lib.verhuisgids.zorgverzekering_afsluiten"),
    kort: "Verplicht; kinderen tot 18 zijn gratis meeverzekerd",
    uitleg: ui("ui.lib.verhuisgids.woon_of_werk_je_in"),
    bron: { naam: ui("ui.lib.verhuisgids.rijksoverheid_nl_zorgverzekering"), url: "https://www.rijksoverheid.nl/onderwerpen/zorgverzekering" },
  },
  {
    id: "nl-bank", naar: ["NL"], fase: "aankomst", dag: 14, titel: ui("ui.lib.verhuisgids.nederlandse_bankrekening_openen"),
    kort: ui("ui.lib.verhuisgids.met_paspoort_en_bsn"),
    uitleg: ui("ui.lib.verhuisgids.huur_zorgverzekering_en_toeslagen_gaan"),
  },
  {
    id: "nl-digid", naar: ["NL"], fase: "aankomst", dag: 21, titel: ui("ui.lib.verhuisgids.digid_aanvragen"),
    kort: ui("ui.lib.verhuisgids.inloggen_bij_de_overheid"),
    uitleg: ui("ui.lib.verhuisgids.met_digid_regel_je_online"),
    bron: { naam: "digid.nl", url: "https://www.digid.nl/" },
  },
  {
    id: "nl-huisarts", naar: ["NL"], fase: "aankomst", dag: 21, titel: ui("ui.lib.verhuisgids.huisarts_tandarts_en_consultatiebureau"),
    kort: ui("ui.lib.verhuisgids.inschrijven_bij_een_huisarts_in"),
    uitleg: ui("ui.lib.verhuisgids.in_nederland_ga_je_bij"),
  },
  {
    id: "nl-kinderbijslag", naar: ["NL"], fase: "aankomst", dag: 30, titel: ui("ui.lib.verhuisgids.kinderbijslag_aanvragen_bij_de_svb"),
    kort: ui("ui.lib.verhuisgids.per_kwartaal_voor_kinderen_tot"),
    uitleg: ui("ui.lib.verhuisgids.woon_of_werk_je_in_2"),
    bron: { naam: "svb.nl", url: "https://www.svb.nl/" },
  },
  {
    id: "nl-toeslagen", naar: ["NL"], fase: "aankomst", dag: 30, titel: ui("ui.lib.verhuisgids.toeslagen_nakijken"),
    kort: ui("ui.lib.verhuisgids.zorg_huur_en_kinderopvangtoeslag_kindgeb"),
    uitleg: ui("ui.lib.verhuisgids.afhankelijk_van_je_inkomen_kun"),
    bron: { naam: ui("ui.lib.verhuisgids.belastingdienst_nl_toeslagen"), url: "https://www.belastingdienst.nl/" },
  },
  {
    id: "nl-auto", naar: ["NL"], fase: "aankomst", dag: 30, titel: ui("ui.lib.verhuisgids.auto_inschrijven_in_nederland"),
    kort: ui("ui.lib.verhuisgids.keuring_bij_de_rdw_en"),
    uitleg: ui("ui.lib.verhuisgids.neem_je_je_auto_mee"),
    bron: { naam: "rdw.nl", url: "https://www.rdw.nl/" },
  },
  {
    id: "nl-aangifte", naar: ["NL"], fase: "later", dag: 120, titel: ui("ui.lib.verhuisgids.belastingaangifte_over_het_jaar_van"),
    kort: ui("ui.lib.verhuisgids.het_m_formulier"),
    uitleg: ui("ui.lib.verhuisgids.over_het_jaar_dat_je_2"),
    bron: { naam: "belastingdienst.nl", url: "https://www.belastingdienst.nl/" },
  },
  {
    id: "nl-rijbewijs", naar: ["NL"], fase: "later", dag: 365, titel: ui("ui.lib.verhuisgids.rijbewijs_verlengen_in_nederland"),
    kort: ui("ui.lib.verhuisgids.als_je_eu_rijbewijs_verloopt"),
    uitleg: ui("ui.lib.verhuisgids.een_rijbewijs_uit_een_eu_3"),
    bron: { naam: "rdw.nl", url: "https://www.rdw.nl/" },
  },
];

export type StapStatus = "bezig" | "klaar";
export type Voortgang = Record<string, StapStatus>;

function vulIn(t: string, r: Route) {
  const naar = LANDEN[r.naar];
  return t.replaceAll("{naar}", naar.naam).replaceAll("{taal}", naar.taal)
    .replaceAll("{van}", r.van === "anders" ? "je huidige land" : LANDEN[r.van].naam);
}

// De stappen die bij deze route horen, met de landnamen ingevuld.
export function stappenVoor(r: Route): Stap[] {
  return ALLE_STAPPEN
    .filter((s) => (!s.van || s.van.includes(r.van)) && (!s.naar || s.naar.includes(r.naar)))
    .map((s) => ({ ...s, titel: vulIn(s.titel, r), kort: vulIn(s.kort, r), uitleg: vulIn(s.uitleg, r), tip: s.tip && vulIn(s.tip, r) }));
}

export const fasesVoor = (r: Route) => FASES_BASIS.map((f) => ({ ...f, uitleg: vulIn(f.uitleg, r) }));

export function datumVanStap(vertrek: string | null, stap: Stap): Date | null {
  if (!vertrek) return null;
  const d = new Date(vertrek + "T12:00:00");
  d.setDate(d.getDate() + stap.dag);
  return d;
}

export const dagenTot = (d: Date) => Math.round((d.getTime() - Date.now()) / 86400000);

export function telling(v: Voortgang, stappen: Stap[]) {
  const ids = new Set(stappen.map((s) => s.id));
  let klaar = 0, bezig = 0;
  for (const [id, st] of Object.entries(v)) {
    if (!ids.has(id)) continue;
    if (st === "klaar") klaar++; else if (st === "bezig") bezig++;
  }
  return { klaar, bezig, totaal: stappen.length };
}

// In welke fase zit het gezin nu, op basis van de vertrekdatum?
export function huidigeFase(vertrek: string | null): Fase {
  if (!vertrek) return "voor";
  const dagen = dagenTot(new Date(vertrek + "T12:00:00"));
  if (dagen > 0) return "voor";
  return dagen > -100 ? "aankomst" : "later";
}
