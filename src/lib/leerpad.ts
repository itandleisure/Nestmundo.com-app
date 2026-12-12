// Leerpad: de lessen van een vak op volgorde, als een slingerend pad van het nest naar de bergtop.
// Per vak en leeftijdsgroep 5 stukken (= niveau 1 t/m 5), elk met 10 stops:
//   les, les, les, snelle ronde, les, les, herhaalronde, les, les, kroonronde.
// Zo weet een kind altijd wat er komt ("nog 2 lessen tot de snelle ronde!").
// Het past zich aan: alles goed bij een gewone les = sprong (de volgende gewone les overslaan);
// veel fout = dezelfde les nog eens, maar dan iets makkelijker. Eigen ontwerp van Nestmundo.
//
// Voortgang: op dit toestel (werkt zonder internet) en op de server (tabel learn_path via leerpad_stap).
// Sterren, stickers en speeltijd blijven via record_learning gaan, zoals altijd.
import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";
import { isSelfPlay } from "./session";
import { passMark } from "./questions";
import { ui, uiv } from "./taalpakket";

export type StopSoort = "les" | "snel" | "herhaal" | "kroon";
export interface Stop { nr: number; stuk: number; soort: StopSoort; titel: string; lesNr: number }

export const STUKKEN = [
  { naam: ui("ui.lib.leerpad.het_nest"), decor: "nest" },
  { naam: ui("ui.lib.leerpad.de_bloemenwei"), decor: "bloem" },
  { naam: ui("ui.lib.leerpad.de_rivier"), decor: "golf" },
  { naam: ui("ui.lib.leerpad.het_bos"), decor: "boom" },
  { naam: ui("ui.lib.leerpad.de_bergtop"), decor: "berg" },
] as const;

const PATROON: StopSoort[] = ["les", "les", "les", "snel", "les", "les", "herhaal", "les", "les", "kroon"];

export const STOPS: Stop[] = STUKKEN.flatMap((_, s) => {
  let les = 0;
  return PATROON.map((soort, j) => ({
    nr: s * PATROON.length + j, stuk: s + 1, soort, lesNr: soort === "les" ? ++les : 0,
    titel: soort === "les" ? uiv("ui.lib.leerpad.les_les", { les }) : soort === "snel" ? ui("ui.lib.leerpad.snelle_ronde") : soort === "herhaal" ? ui("ui.lib.leerpad.herhaalronde") : ui("ui.lib.leerpad.kroonronde"),
  }));
});
export const AANTAL_STOPS = STOPS.length;

export const SOORT_UITLEG: Record<StopSoort, string> = {
  les: ui("ui.lib.leerpad.een_gewone_les"),
  snel: ui("ui.lib.leerpad.snelle_ronde_antwoord_voordat_de"),
  herhaal: ui("ui.lib.leerpad.herhaalronde_oefen_nog_eens_wat"),
  kroon: ui("ui.lib.leerpad.kroonronde_een_beetje_moeilijker_haal"),
};

// Hoe moeilijk de vragen bij deze stop zijn (niveau 1-5). Ging het de vorige keer moeilijk, dan iets makkelijker.
export function niveauVan(stop: Stop, moeite: boolean): number {
  const basis = stop.soort === "kroon" ? Math.min(5, stop.stuk + 1) : stop.soort === "herhaal" ? Math.max(1, stop.stuk - 1) : stop.stuk;
  return Math.max(1, moeite ? basis - 1 : basis);
}

// Seconden per vraag in de snelle ronde.
export const SNEL_SECONDEN: Record<string, number> = { "3-5": 20, "6-7": 15, "8-9": 12, "10-12": 10 };

// Volgende bijzondere stop vanaf de huidige: "nog 2 lessen tot de snelle ronde".
export function volgendeBijzonder(klaar: number): { stop: Stop; lessenTussen: number } | null {
  for (let n = klaar; n < AANTAL_STOPS; n++) {
    if (STOPS[n].soort !== "les") return { stop: STOPS[n], lessenTussen: n - klaar };
  }
  return null;
}

export interface Afloop { gehaald: boolean; sprong: boolean; kroon: boolean; klaarVoor: number; klaarNa: number; makkelijker: boolean }

interface Opslag { klaar: number; moeite?: number }

// Sleutel op de server: subject + groep (sommen en woordjes hebben de groep nog niet in hun naam).
export const padSleutel = (subject: string, band: string) => (subject.endsWith(band) ? subject : `${subject}|${band}`);

export function useLeerpad(memberId: string | undefined, sleutel: string, startNiveau: number) {
  const lokaal = memberId ? `nm.leerpad2.${memberId}.${sleutel}` : "";   // 2: pad met 10 stops per stuk
  const [opslag, setOpslag] = useState<Opslag | null>(null);

  useEffect(() => {
    if (!memberId) return;
    let o: Opslag | null = null;
    try { o = JSON.parse(localStorage.getItem(lokaal) || "null"); } catch { /* niets */ }
    setOpslag(o);
    if (isSelfPlay() || !navigator.onLine) return;
    supabase.from("learn_path").select("done").eq("member_id", memberId).eq("subject", sleutel).maybeSingle()
      .then(({ data, error }) => {
        if (error) return; // tabel nog niet op de server: dan alleen op dit toestel
        const server = data?.done as number | undefined;
        const hier = o?.klaar;
        if (server != null && (hier == null || server > hier)) {
          const n = { ...(o ?? {}), klaar: server };
          setOpslag(n);
          try { localStorage.setItem(lokaal, JSON.stringify(n)); } catch { /* vol */ }
        } else if (hier != null && (server == null || hier > server)) {
          stuurNaarServer(memberId, sleutel, hier); // zonder internet gespeeld: nu alsnog bewaren
        }
      });
  }, [memberId, sleutel, lokaal]);

  // Nog nooit op het pad geweest? Dan begin je bij het stuk dat past bij je niveau van vroeger.
  const klaar = opslag?.klaar ?? Math.max(0, (Math.min(5, startNiveau) - 1) * PATROON.length);
  const moeite = opslag?.moeite;

  const afronden = useCallback((stopNr: number, goed: number, totaal: number): Afloop => {
    const stop = STOPS[stopNr];
    const gehaald = goed >= passMark(totaal);
    let nieuw = klaar;
    let sprong = false;
    if (gehaald && stopNr === klaar) {
      nieuw = klaar + 1;
      if (stop.soort === "les" && goed === totaal && STOPS[nieuw]?.soort === "les") { nieuw++; sprong = true; }
    }
    nieuw = Math.min(nieuw, AANTAL_STOPS);
    const makkelijker = !gehaald && goed * 2 < totaal && stopNr === klaar;
    const n: Opslag = { klaar: nieuw, moeite: makkelijker ? stopNr : gehaald ? undefined : moeite };
    setOpslag(n);
    try { localStorage.setItem(lokaal, JSON.stringify(n)); } catch { /* vol */ }
    if (memberId && nieuw > klaar) stuurNaarServer(memberId, sleutel, nieuw);
    return { gehaald, sprong, kroon: gehaald && stop.soort === "kroon", klaarVoor: klaar, klaarNa: nieuw, makkelijker };
  }, [klaar, moeite, lokaal, memberId, sleutel]);

  return { klaar, moeiteBij: moeite, afronden };
}

function stuurNaarServer(memberId: string, sleutel: string, klaar: number) {
  if (isSelfPlay() || !navigator.onLine) return; // komt later vanzelf mee (zie de check hierboven)
  supabase.rpc("leerpad_stap", { p_member_id: memberId, p_subject: sleutel, p_done: klaar }).then(() => {}, () => {});
}
