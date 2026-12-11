// Samen spelen: online tegen broertjes, zusjes en door beide ouders goedgekeurde vriendjes.
// De spelregels staan in supabase/functions/_shared/samen (dezelfde code als op de server).
// Online zetten gaan via de serverfunctie `samenspelen`; lijsten en klassementen via database-functies.
import { useCallback, useEffect, useRef, useState } from "react";
import { functionsUrl, publishableKey, supabase } from "./supabase";
import type { SamenSpelId, Speler } from "../../supabase/functions/_shared/samen/index.ts";
import { verversInBeeld } from "./verversen";

export type { SamenSpelId } from "../../supabase/functions/_shared/samen/index.ts";

// ---------------------------------------------------------------
// Bijnamen: alleen vaste woorden, in de taal van wie kijkt.
// Dezelfde sleutels staan in de database (samen_bijvoeglijk / samen_dieren).
// ---------------------------------------------------------------
type Taal = "nl" | "es" | "en";
export const BIJVOEGLIJK: Record<string, Record<Taal, string>> = {
  snel: { nl: "Snelle", en: "Speedy", es: "veloz" },
  dapper: { nl: "Dappere", en: "Brave", es: "valiente" },
  vrolijk: { nl: "Vrolijke", en: "Happy", es: "alegre" },
  sterk: { nl: "Sterke", en: "Strong", es: "fuerte" },
  slim: { nl: "Slimme", en: "Clever", es: "brillante" },
  stoer: { nl: "Stoere", en: "Cool", es: "genial" },
  wild: { nl: "Wilde", en: "Wild", es: "salvaje" },
  vrij: { nl: "Vrije", en: "Free", es: "libre" },
  blij: { nl: "Blije", en: "Cheerful", es: "feliz" },
  groot: { nl: "Grote", en: "Mighty", es: "grande" },
  lenig: { nl: "Lenige", en: "Nimble", es: "ágil" },
  kalm: { nl: "Kalme", en: "Calm", es: "paciente" },
  taai: { nl: "Taaie", en: "Tough", es: "tenaz" },
  sprankel: { nl: "Sprankelende", en: "Sparkly", es: "chispeante" },
};
export const DIEREN: Record<string, { icoon: string } & Record<Taal, string>> = {
  uil: { icoon: "🦉", nl: "Uil", en: "Owl", es: "Búho" },
  vos: { icoon: "🦊", nl: "Vos", en: "Fox", es: "Zorro" },
  panda: { icoon: "🐼", nl: "Panda", en: "Panda", es: "Panda" },
  dolfijn: { icoon: "🐬", nl: "Dolfijn", en: "Dolphin", es: "Delfín" },
  tijger: { icoon: "🐯", nl: "Tijger", en: "Tiger", es: "Tigre" },
  leeuw: { icoon: "🦁", nl: "Leeuw", en: "Lion", es: "León" },
  beer: { icoon: "🐻", nl: "Beer", en: "Bear", es: "Oso" },
  haas: { icoon: "🐇", nl: "Haas", en: "Hare", es: "Liebre" },
  egel: { icoon: "🦔", nl: "Egel", en: "Hedgehog", es: "Erizo" },
  schildpad: { icoon: "🐢", nl: "Schildpad", en: "Turtle", es: "Tortuga" },
  pinguin: { icoon: "🐧", nl: "Pinguïn", en: "Penguin", es: "Pingüino" },
  koala: { icoon: "🐨", nl: "Koala", en: "Koala", es: "Koala" },
  otter: { icoon: "🦦", nl: "Otter", en: "Otter", es: "Nutria" },
  valk: { icoon: "🦅", nl: "Valk", en: "Falcon", es: "Halcón" },
  eekhoorn: { icoon: "🐿️", nl: "Eekhoorn", en: "Squirrel", es: "Ardilla" },
  walvis: { icoon: "🐳", nl: "Walvis", en: "Whale", es: "Ballena" },
};

export interface Bijnaam { bijnaam_a: string | null; bijnaam_b: string | null; nummer: number | null }

export function bijnaamTekst(b: Bijnaam, taal = "nl"): string {
  const t = (["nl", "es", "en"].includes(taal) ? taal : "nl") as Taal;
  const a = BIJVOEGLIJK[b.bijnaam_a ?? ""]?.[t] ?? "";
  const d = DIEREN[b.bijnaam_b ?? ""]?.[t] ?? "";
  const woorden = t === "es" ? `${d} ${a}` : `${a} ${d}`;
  return `${woorden.trim()} ${b.nummer ?? ""}`.trim();
}
export const bijnaamIcoon = (b: Bijnaam) => DIEREN[b.bijnaam_b ?? ""]?.icoon ?? "🐣";

// ---------------------------------------------------------------
// De spellen
// ---------------------------------------------------------------
export const SAMEN_INFO: Record<SamenSpelId, { naam: string; kort: string; regels: string[] }> = {
  vier: {
    naam: "Vier in het Nest", kort: "Eitjes op een rij",
    regels: [
      "Tik op een rijtje: je eitje rolt naar beneden.",
      "Om de beurt. Wie als eerste genoeg eitjes op een rij heeft (recht, omhoog of schuin), wint!",
    ],
  },
  zee: {
    naam: "Zeezoeker", kort: "Zoek de bootjes",
    regels: [
      "Jullie hebben allebei bootjes verstopt in je eigen zee.",
      "Tik op een vakje in de zee van de ander. Raak? Dan mag je nog een keer!",
      "Wie als eerste alle bootjes van de ander vindt, wint.",
    ],
  },
  hokjes: {
    naam: "Hokjespik", kort: "Pik de meeste hokjes",
    regels: [
      "Om de beurt trek je één streepje tussen twee stippen.",
      "Maak je een hokje dicht? Dan is het van jou en mag je nog een keer.",
      "Wie de meeste hokjes heeft, wint.",
    ],
  },
  drie: {
    naam: "Drie op een Tak", kort: "Drie vogeltjes op een rij",
    regels: [
      "Om de beurt zet je een vogeltje op een tak.",
      "Drie op een rij (recht of schuin) wint!",
    ],
  },
};

// Na een potje mag je de ander één van deze vaste emoticons sturen. Bewust geen chat of eigen tekst.
export type Emoticon = "duim" | "feest" | "klap" | "lach" | "hand" | "wauw";
export const EMOTICONS: { id: Emoticon; teken: string; naam: string }[] = [
  { id: "duim", teken: "👍", naam: "Duimpje" }, { id: "feest", teken: "🎉", naam: "Feest" },
  { id: "klap", teken: "👏", naam: "Goed gedaan" }, { id: "lach", teken: "😄", naam: "Leuk!" },
  { id: "hand", teken: "🤝", naam: "Goed gespeeld" }, { id: "wauw", teken: "😮", naam: "Wauw" },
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

export async function samenActie(body: Record<string, unknown>): Promise<PartijAntwoord> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const r = await fetch(`${functionsUrl}/samenspelen`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: publishableKey, Authorization: `Bearer ${token ?? publishableKey}` },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error ?? "Dat lukte niet. Probeer het nog eens."), { status: r.status });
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
    const kanaal = supabase.channel(`samen-${memberId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "samen_partijen", filter: `speler_a=eq.${memberId}` }, wijziging)
      .on("postgres_changes", { event: "*", schema: "public", table: "samen_partijen", filter: `speler_b=eq.${memberId}` }, wijziging)
      .subscribe();
    // Voor het geval live bijwerken niet lukt: elke minuut opnieuw kijken, alleen als het scherm in beeld is.
    const stop = verversInBeeld(laad, 60_000);
    return () => { supabase.removeChannel(kanaal); stop(); window.clearTimeout(timer.current); };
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
    const kanaal = supabase.channel(`partij-${partijId}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "samen_partijen", filter: `id=eq.${partijId}` }, (m) => {
        const v = (m.new as { versie?: number }).versie ?? 0;
        if (v > versie.current) laad();
      })
      .subscribe();
    const stop = verversInBeeld(laad, 15_000);
    return () => { supabase.removeChannel(kanaal); stop(); };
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
  { code: "NL", naam: "Nederland", vlag: "🇳🇱" }, { code: "BE", naam: "België", vlag: "🇧🇪" },
  { code: "DE", naam: "Duitsland", vlag: "🇩🇪" }, { code: "ES", naam: "Spanje", vlag: "🇪🇸" },
  { code: "IT", naam: "Italië", vlag: "🇮🇹" }, { code: "FR", naam: "Frankrijk", vlag: "🇫🇷" },
  { code: "GB", naam: "Verenigd Koninkrijk", vlag: "🇬🇧" }, { code: "PT", naam: "Portugal", vlag: "🇵🇹" },
  { code: "AT", naam: "Oostenrijk", vlag: "🇦🇹" }, { code: "CH", naam: "Zwitserland", vlag: "🇨🇭" },
  { code: "LU", naam: "Luxemburg", vlag: "🇱🇺" }, { code: "IE", naam: "Ierland", vlag: "🇮🇪" },
];
export const landInfo = (c?: string | null) => LANDEN.find((l) => l.code === c) ?? LANDEN[0];
