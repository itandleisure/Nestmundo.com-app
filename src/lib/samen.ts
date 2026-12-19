// Samen spelen: online tegen broertjes, zusjes en door beide ouders goedgekeurde vriendjes.
// De spelregels staan in supabase/functions/_shared/samen (dezelfde code als op de server).
// Online zetten gaan via de serverfunctie `samenspelen`; lijsten en klassementen via database-functies.
import { useCallback, useEffect, useRef, useState } from "react";
import { functionsUrl, publishableKey, supabase } from "./supabase";
import type { SamenSpelId, Speler } from "../../supabase/functions/_shared/samen/index.ts";
import { verversInBeeld } from "./verversen";
import { luisterSamen } from "./samenLive";
import { meertalig, pakket, tekst, vertaald, type Vertaald, ui, uiv, heeftTekst } from "./taalpakket";

export type { SamenSpelId } from "../../supabase/functions/_shared/samen/index.ts";

// ---------------------------------------------------------------
// Bijnamen: alleen vaste woorden, in de taal van wie kijkt.
// Dezelfde sleutels staan in de database (samen_bijvoeglijk / samen_dieren).
// ---------------------------------------------------------------
type Taal = "nl" | "es" | "en" | "de";
export const BIJVOEGLIJK: Record<string, Record<Taal, string>> = {
  snel: vertaald("app.samen.snelle"),
  dapper: vertaald("app.samen.dappere"),
  vrolijk: vertaald("app.samen.vrolijke"),
  sterk: vertaald("app.samen.sterke"),
  slim: vertaald("app.samen.slimme"),
  stoer: vertaald("app.samen.stoere"),
  wild: vertaald("app.samen.wilde"),
  vrij: vertaald("app.samen.vrije"),
  blij: vertaald("app.samen.blije"),
  groot: vertaald("app.samen.grote"),
  lenig: vertaald("app.samen.lenige"),
  kalm: vertaald("app.samen.kalme"),
  taai: vertaald("app.samen.taaie"),
  sprankel: vertaald("app.samen.sprankelende"),
};
const dier = (id: string, icoon: string) => meertalig("app.samen.dier." + id, { icoon }) as { icoon: string } & Vertaald;
export const DIEREN: Record<string, { icoon: string } & Record<Taal, string>> = {
  uil: dier("uil", "🦉"),
  vos: dier("vos", "🦊"),
  panda: dier("panda", "🐼"),
  dolfijn: dier("dolfijn", "🐬"),
  tijger: dier("tijger", "🐯"),
  leeuw: dier("leeuw", "🦁"),
  beer: dier("beer", "🐻"),
  haas: dier("haas", "🐇"),
  egel: dier("egel", "🦔"),
  schildpad: dier("schildpad", "🐢"),
  pinguin: dier("pinguin", "🐧"),
  koala: dier("koala", "🐨"),
  otter: dier("otter", "🦦"),
  valk: dier("valk", "🦅"),
  eekhoorn: dier("eekhoorn", "🐿️"),
  walvis: dier("walvis", "🐳"),
};

export interface Bijnaam { bijnaam_a: string | null; bijnaam_b: string | null; nummer: number | null }

export function bijnaamTekst(b: Bijnaam, taal = "nl"): string {
  const t = (pakket(taal) ? taal : "nl") as Taal;
  const a = BIJVOEGLIJK[b.bijnaam_a ?? ""]?.[t] ?? "";
  const d = DIEREN[b.bijnaam_b ?? ""]?.[t] ?? "";
  // Volgorde per taal: "Snelle Vos", maar "Zorro veloz" ("app.samen.bijnaam").
  const woorden = tekst(t, "app.samen.bijnaam").replace("{a}", a).replace("{d}", d);
  return `${woorden.trim()} ${b.nummer ?? ""}`.trim();
}
export const bijnaamIcoon = (b: Bijnaam) => DIEREN[b.bijnaam_b ?? ""]?.icoon ?? "🐣";

// ---------------------------------------------------------------
// De spellen
// ---------------------------------------------------------------
export const SAMEN_INFO: Record<SamenSpelId, { naam: string; kort: string; regels: string[] }> = {
  vier: {
    naam: ui("ui.lib.samen.vier_in_het_nest"), kort: ui("ui.lib.samen.eitjes_op_een_rij"),
    regels: [
      ui("ui.lib.samen.tik_op_een_rijtje_je"),
      ui("ui.lib.samen.om_de_beurt_wie_als"),
    ],
  },
  zee: {
    naam: ui("ui.lib.samen.zeezoeker"), kort: ui("ui.lib.samen.zoek_de_bootjes"),
    regels: [
      ui("ui.lib.samen.jullie_hebben_allebei_bootjes_verstopt"),
      ui("ui.lib.samen.tik_op_een_vakje_in"),
      ui("ui.lib.samen.wie_als_eerste_alle_bootjes"),
    ],
  },
  hokjes: {
    naam: ui("ui.lib.samen.hokjespik"), kort: ui("ui.lib.samen.pik_de_meeste_hokjes"),
    regels: [
      ui("ui.lib.samen.om_de_beurt_trek_je"),
      ui("ui.lib.samen.maak_je_een_hokje_dicht"),
      ui("ui.lib.samen.wie_de_meeste_hokjes_heeft"),
    ],
  },
  drie: {
    naam: ui("ui.lib.samen.drie_op_een_tak"), kort: ui("ui.lib.samen.drie_vogeltjes_op_een_rij"),
    regels: [
      ui("ui.lib.samen.om_de_beurt_zet_je"),
      ui("ui.lib.samen.drie_op_een_rij_recht"),
    ],
  },
  // Ook tijdens het bellen met opa en oma (zelfde namen en uitleg als op het belscherm).
  paar: { naam: ui("ui.comp.belscherm.paartjes_samen"), kort: ui("ui.comp.belscherm.draai_om_de_beurt_twee"), regels: [ui("ui.comp.belscherm.draai_om_de_beurt_twee")] },
  dam: { naam: ui("ui.comp.belscherm.dam_in_het_nest"), kort: ui("ui.comp.belscherm.schuif_je_eitje_schuin_vooruit"), regels: [ui("ui.comp.belscherm.schuif_je_eitje_schuin_vooruit")] },
  schaak: { naam: ui("ui.comp.belscherm.koningsjacht"), kort: ui("ui.comp.belscherm.tik_op_een_stuk_en"), regels: [ui("ui.comp.belscherm.tik_op_een_stuk_en")] },
  teken: { naam: ui("ui.comp.belscherm.teken_en_raad"), kort: ui("ui.comp.belscherm.een_tekent_de_ander_raadt"), regels: [ui("ui.comp.belscherm.een_tekent_de_ander_raadt")] },
};

// Na een potje mag je de ander één van deze vaste emoticons sturen. Bewust geen chat of eigen tekst.
export type Emoticon = "duim" | "feest" | "klap" | "lach" | "hand" | "wauw";
export const EMOTICONS: { id: Emoticon; teken: string; naam: string }[] = [
  { id: "duim", teken: "👍", naam: ui("ui.lib.samen.duimpje") }, { id: "feest", teken: "🎉", naam: ui("ui.lib.samen.feest") },
  { id: "klap", teken: "👏", naam: ui("ui.lib.samen.goed_gedaan") }, { id: "lach", teken: "😄", naam: ui("ui.lib.samen.leuk") },
  { id: "hand", teken: "🤝", naam: ui("ui.lib.samen.goed_gespeeld") }, { id: "wauw", teken: "😮", naam: ui("ui.lib.samen.wauw") },
];
export const emoticonTeken = (e?: string | null) => EMOTICONS.find((x) => x.id === e)?.teken ?? "";

// Kleuren van de twee spelers (eigen kleuren uit de huisstijl).
export const SPELER_KLEUR = ["#e3ae3f", "#c8643b"] as const; // honing, terra
export const SPELER_NAAM_KLEUR = ["geel", "oranje"] as const;

// ---------------------------------------------------------------
// Serverfunctie
// ---------------------------------------------------------------
export interface Partij {
  id: string; spel: SamenSpelId; groep: string; speler_a: string; speler_b: string;
  status: "uitnodiging" | "bezig" | "klaar" | "opgegeven" | "geweigerd" | "ingetrokken" | "gestopt" | "verlopen";
  beurt: Speler; winnaar: Speler | null; punten_a: number; punten_b: number; versie: number; updated_at: string;
  reactie_a?: Emoticon | null; reactie_b?: Emoticon | null;
}
export interface PartijAntwoord { partij: Partij; ik: Speler; staat: unknown }

// Foutmelding van de server in de taal van het kind. De server stuurt een code mee; zonder bekende code (bijv. een
// onverwachte serverfout) een gewone "Dat lukte niet". Spelregel-meldingen (422) komen zonder code en blijven zoals ze zijn.
function samenFout(j: { error?: string; code?: string; n?: number }): string {
  if (j.code && heeftTekst("nl", `ui.lib.samen.fout.${j.code}`)) return uiv(`ui.lib.samen.fout.${j.code}`, { n: j.n ?? "" });
  if (!j.error || ["server", "bad_request", "method"].includes(j.error)) return ui("ui.lib.samen.dat_lukte_niet_probeer_het");
  return j.error;
}

export async function samenActie(body: Record<string, unknown>): Promise<PartijAntwoord> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const r = await fetch(`${functionsUrl}/samenspelen`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: publishableKey, Authorization: `Bearer ${token ?? publishableKey}` },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(samenFout(j)), { status: r.status });
  return j as PartijAntwoord;
}

// ---------------------------------------------------------------
// Lijsten
// ---------------------------------------------------------------
export interface Tegenstander extends Bijnaam { member_id: string; soort: "gezin" | "vriend"; naam: string | null; avatar: string | null }
export interface PartijRij extends Bijnaam {
  id: string; spel: SamenSpelId; groep: string; status: Partij["status"]; beurt: Speler; winnaar: Speler | null;
  versie: number; updated_at: string; ik: Speler; punten: number; ik_reactie?: Emoticon | null; tegen_reactie?: Emoticon | null;
  tegen_id: string; tegen_naam: string | null; tegen_avatar: string | null; tegen_a: string | null; tegen_b: string | null; tegen_nummer: number | null;
}

// Naam van de tegenstander zoals het kind die kent: broertje/zusje bij naam, vriendje met de naam die de ouders gaven,
// anders de bijnaam.
export function tegenNaam(x: { naam?: string | null; tegen_naam?: string | null; tegen_a?: string | null; tegen_b?: string | null; tegen_nummer?: number | null } & Partial<Bijnaam>, taal = "nl") {
  const eigen = x.naam ?? x.tegen_naam;
  if (eigen) return eigen;
  return bijnaamTekst({ bijnaam_a: x.bijnaam_a ?? x.tegen_a ?? null, bijnaam_b: x.bijnaam_b ?? x.tegen_b ?? null, nummer: x.nummer ?? x.tegen_nummer ?? null }, taal);
}
export const tegenIcoon = (x: PartijRij | Tegenstander) =>
  ("tegen_avatar" in x ? x.tegen_avatar : x.avatar) ??
  bijnaamIcoon({ bijnaam_a: null, bijnaam_b: "tegen_b" in x ? x.tegen_b : x.bijnaam_b, nummer: null });

// Partijen van dit kind, live bijgewerkt (de app hoort het meteen als er een uitnodiging of zet is).
export function useSamenPartijen(memberId: string | undefined, actief = true) {
  const [partijen, setPartijen] = useState<PartijRij[] | null>(null);
  const [fout, setFout] = useState("");
  const timer = useRef<number | undefined>(undefined);
  const laad = useCallback(async () => {
    if (!memberId) return;
    const { data, error } = await supabase.rpc("samen_mijn_partijen", { p_member: memberId });
    if (error) { setFout(error.message); return; }
    setFout("");
    setPartijen((data as PartijRij[]) ?? []);
  }, [memberId]);
  useEffect(() => {
    if (!memberId || !actief) return;
    laad();
    const wijziging = () => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(laad, 250);
    };
    // Alleen partijen waarin dit kind meespeelt. Zonder filter krijgt elk kind elke zet van iedereen binnen,
    // en dat loopt vast bij veel gezinnen.
    // Seintje van de server bij elke nieuwe uitnodiging of zet waarin dit kind meespeelt (zie samenLive.ts).
    const uit = luisterSamen(memberId, wijziging);
    // Voor het geval live bijwerken niet lukt: elke minuut opnieuw kijken, alleen als het scherm in beeld is.
    const stop = verversInBeeld(laad, 60_000);
    return () => { uit(); stop(); window.clearTimeout(timer.current); };
  }, [memberId, actief, laad]);
  return { partijen, fout, laad };
}

// Hoeveel spellen wachten op dit kind (uitnodiging of jouw beurt)? Voor het bolletje op de tegel.
export function wachtOpMij(lijst: PartijRij[] | null): number {
  return (lijst ?? []).filter((p) => (p.status === "uitnodiging" && p.ik === 1) || (p.status === "bezig" && p.beurt === p.ik)).length;
}

// Live één partij volgen.
export function usePartij(partijId: string | null, ik: string | undefined) {
  const [data, setData] = useState<PartijAntwoord | null>(null);
  const [fout, setFout] = useState("");
  const versie = useRef(-1);
  const laad = useCallback(async () => {
    if (!partijId || !ik) return;
    try {
      const a = await samenActie({ actie: "bekijk", ik, partij: partijId });
      versie.current = a.partij.versie;
      setData(a); setFout("");
    } catch (e) { setFout((e as Error).message); }
  }, [partijId, ik]);
  useEffect(() => {
    if (!partijId || !ik) return;
    laad();
    const uit = luisterSamen(ik, (sein) => { if (sein.id === partijId && sein.versie > versie.current) laad(); });
    const stop = verversInBeeld(laad, 15_000);
    return () => { uit(); stop(); };
  }, [partijId, ik, laad]);
  const doe = useCallback(async (body: Record<string, unknown>) => {
    if (!partijId || !ik) return;
    try {
      const a = await samenActie({ ...body, ik, partij: partijId });
      versie.current = a.partij.versie;
      setData(a); setFout("");
    } catch (e) {
      setFout((e as { status?: number }).status === 409 ? "" : (e as Error).message);
      laad();
    }
  }, [partijId, ik, laad]);
  return { data, fout, doe, laad, setData };
}

// ---------------------------------------------------------------
// Klassement
// ---------------------------------------------------------------
export interface KlassementRij extends Bijnaam { ik: boolean; naam?: string | null; avatar?: string | null; punten: number; plek?: number }
export interface Klassement { bereik: "vrienden" | "land"; land?: string; groep?: string; doe_mee?: boolean; rijen: KlassementRij[] }

export const LANDEN: { code: string; naam: string; vlag: string }[] = [
  { code: "NL", naam: ui("ui.lib.samen.nederland"), vlag: "🇳🇱" }, { code: "BE", naam: ui("ui.lib.samen.belgie"), vlag: "🇧🇪" },
  { code: "DE", naam: ui("ui.lib.samen.duitsland"), vlag: "🇩🇪" }, { code: "ES", naam: ui("ui.lib.samen.spanje"), vlag: "🇪🇸" },
  { code: "IT", naam: ui("ui.lib.samen.italie"), vlag: "🇮🇹" }, { code: "FR", naam: ui("ui.lib.samen.frankrijk"), vlag: "🇫🇷" },
  { code: "GB", naam: ui("ui.lib.samen.verenigd_koninkrijk"), vlag: "🇬🇧" }, { code: "PT", naam: ui("ui.lib.samen.portugal"), vlag: "🇵🇹" },
  { code: "AT", naam: ui("ui.lib.samen.oostenrijk"), vlag: "🇦🇹" }, { code: "CH", naam: ui("ui.lib.samen.zwitserland"), vlag: "🇨🇭" },
  { code: "LU", naam: ui("ui.lib.samen.luxemburg"), vlag: "🇱🇺" }, { code: "IE", naam: ui("ui.lib.samen.ierland"), vlag: "🇮🇪" },
];
export const landInfo = (c?: string | null) => LANDEN.find((l) => l.code === c) ?? LANDEN[0];
