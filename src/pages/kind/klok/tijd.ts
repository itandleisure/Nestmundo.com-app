// Tijden uitspreken en opschrijven, in elke taal met een taalpakket dat klokkijken kent (sleutels "klok.*").
// Een tijd is een aantal minuten sinds middernacht (0 t/m 1439). De wijzerklok kijkt alleen naar t % 720.
//
// Hoe je een tijd zegt verschilt per taal ("kwart over drie", "las tres y cuarto", "quarter past three").
// Daarom staat per stuk van het uur een zinnetje in het pakket, met invulplekken:
//   klok.m0 (heel uur), klok.m1_14, klok.m15, klok.m16_29, klok.m30, klok.m31_44, klok.m45, klok.m46_59
//   {uur} = het uur, {volgend} = het volgende uur, {min} = minuten over het uur, {rest} = minuten tot het volgende uur,
//   {tothalf} = minuten tot half, {nahalf} = minuten na half.
// Een nieuwe taal (bijv. Duits: "Viertel nach drei", "zehn vor halb vier") is zo alleen teksten, geen code.
import { heeftTekst, pakket, perTaal, taalCodes, tekst } from "../../../lib/taalpakket";

export type Taal = string;
/** De talen waarin de klok kan praten. */
export const talen = (): Taal[] => taalCodes().filter((t) => heeftTekst(t, "klok.getallen"));
export const VLAG = perTaal((p) => p.vlag);
export const isTaal = (x: unknown): x is Taal => typeof x === "string" && heeftTekst(x, "klok.getallen");
export const taalNaam = (t: Taal) => pakket(t)?.naam ?? t;

/** Een tekst uit het taalpakket, met invulplekken {naam}. */
export const kt = (taal: Taal, sleutel: string, v: Record<string, string> = {}) =>
  tekst(taal, sleutel).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "");
/** Een lijstje uit het taalpakket ("a|b|c"). */
export const ktLijst = (taal: Taal, sleutel: string) => tekst(taal, sleutel).split("|");
/** Variant van een zin als de tijd met "één uur" begint ("Es la una" in plaats van "Son las ..."), anders de gewone. */
const metEen = (taal: Taal, sleutel: string, tijd: string) =>
  heeftTekst(taal, sleutel + ".een") && tijd.startsWith(uurWoord(taal, 1)) ? sleutel + ".een" : sleutel;

const mod = (a: number, n: number) => ((a % n) + n) % n;
export const norm = (t: number) => mod(t, 1440);
/** Uur op de wijzerklok: 1 t/m 12. */
const uur12 = (h: number) => (mod(h, 12) === 0 ? 12 : mod(h, 12));

const getal = (taal: Taal, n: number) => ktLijst(taal, "klok.getallen")[n] ?? String(n);

function uurWoord(taal: Taal, h: number): string {
  const u = uur12(h);
  const eigen = `klok.uurwoord.${u}`;
  return heeftTekst(taal, eigen) ? tekst(taal, eigen) : kt(taal, "klok.uurwoord", { n: getal(taal, u) });
}

// Minuten die geen veelvoud van 5 zijn krijgen "minuten" erbij ("drie minuten voor half vier").
function minWoord(taal: Taal, n: number): string {
  const w = heeftTekst(taal, `klok.minwoord.${n}`) ? tekst(taal, `klok.minwoord.${n}`) : getal(taal, n);
  if (n % 5 === 0) return w;
  return kt(taal, n === 1 ? "klok.minuut" : "klok.minuten", { w });
}

/** Zoals je het zegt op een wijzerklok: "kwart over drie", "las tres y cuarto", "quarter past three". */
export function zegTijd(t: number, taal: Taal): string {
  t = norm(t);
  const h = Math.floor(t / 60), m = t % 60;
  const stuk = m === 0 ? "m0" : m < 15 ? "m1_14" : m === 15 ? "m15" : m < 30 ? "m16_29" : m === 30 ? "m30"
    : m < 45 ? "m31_44" : m === 45 ? "m45" : "m46_59";
  const lazy = (f: () => string) => f; // alleen uitrekenen wat de zin gebruikt
  const v: Record<string, () => string> = {
    uur: lazy(() => uurWoord(taal, h)), volgend: lazy(() => uurWoord(taal, h + 1)),
    min: lazy(() => minWoord(taal, m)), rest: lazy(() => minWoord(taal, 60 - m)),
    tothalf: lazy(() => minWoord(taal, 30 - m)), nahalf: lazy(() => minWoord(taal, m - 30)),
  };
  // Eigen variant als het uur één is ("ein Uhr" in plaats van "eins Uhr"), als de taal die heeft.
  const zin = uur12(h) === 1 && heeftTekst(taal, `klok.${stuk}.een`) ? `klok.${stuk}.een` : `klok.${stuk}`;
  return tekst(taal, zin).replace(/\{(\w+)\}/g, (_, k) => v[k]?.() ?? "");
}

/** Dagdeel bij een 24-uurstijd: "'s middags", "de la tarde", "in the afternoon". */
export function dagdeel(t: number, taal: Taal): string {
  const h = Math.floor(norm(t) / 60);
  const [a, b, c] = ktLijst(taal, "klok.dagdeel.grenzen").map(Number);
  const deel = h < a ? "nacht" : h < b ? "ochtend" : h < c ? "middag" : "avond";
  return tekst(taal, `klok.dagdeel.${deel}`);
}

export const zegTijdDagdeel = (t: number, taal: Taal) => `${zegTijd(t, taal)} ${dagdeel(t, taal)}`;

/** Een hele zin: "Het is half vier." / "Son las tres y media." / "It's half past three." */
export function zinHetIs(t: number, taal: Taal, metDagdeel = false): string {
  const p = metDagdeel ? zegTijdDagdeel(t, taal) : zegTijd(t, taal);
  return kt(taal, metEen(taal, "klok.hetis", p), { tijd: p });
}

/** Een vraag of zin waarin een tijd {p} voorkomt; met de "één uur"-variant als die er is. */
export const zinMetTijd = (taal: Taal, sleutel: string, v: Record<string, string>) =>
  kt(taal, v.p ? metEen(taal, sleutel, v.p) : sleutel, v);

const pad = (n: number) => String(n).padStart(2, "0");
/** Digitaal: 12-uurs "3:45" of 24-uurs "15:45". */
export function digitaal(t: number, uur24 = false): string {
  t = norm(t);
  const h = Math.floor(t / 60), m = t % 60;
  return uur24 ? `${pad(h)}:${pad(m)}` : `${uur12(h)}:${pad(m)}`;
}

/** Een tijdsduur: "2 uur en 15 minuten", "2 horas y 15 minutos", "2 hours and 15 minutes". */
export function duur(min: number, taal: Taal): string {
  const h = Math.floor(min / 60), m = min % 60;
  const hs = `${h} ${tekst(taal, h === 1 ? "klok.duur.uur" : "klok.duur.uren")}`;
  const ms = `${m} ${tekst(taal, m === 1 ? "klok.duur.minuut" : "klok.duur.minuten")}`;
  if (!h) return ms;
  if (!m) return hs;
  return `${hs} ${tekst(taal, "klok.duur.en")} ${ms}`;
}

export const hoofdletter = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
