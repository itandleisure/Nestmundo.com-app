// Tijden uitspreken en opschrijven in het Nederlands, Spaans en Engels.
// Een tijd is een aantal minuten sinds middernacht (0 t/m 1439). De wijzerklok kijkt alleen naar t % 720.

export type Taal = "nl" | "es" | "en";
export const TALEN: Taal[] = ["nl", "es", "en"];
export const VLAG: Record<Taal, string> = { nl: "🇳🇱", es: "🇪🇸", en: "🇬🇧" };
export const isTaal = (x: unknown): x is Taal => x === "nl" || x === "es" || x === "en";

export const tx = (t: Taal, s: Record<Taal, string>) => s[t];

const NUM: Record<Taal, string[]> = {
  nl: ["nul", "één", "twee", "drie", "vier", "vijf", "zes", "zeven", "acht", "negen", "tien", "elf", "twaalf",
    "dertien", "veertien", "vijftien", "zestien", "zeventien", "achttien", "negentien", "twintig",
    "eenentwintig", "tweeëntwintig", "drieëntwintig", "vierentwintig", "vijfentwintig", "zesentwintig",
    "zevenentwintig", "achtentwintig", "negenentwintig", "dertig"],
  es: ["cero", "una", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce",
    "trece", "catorce", "quince", "dieciséis", "diecisiete", "dieciocho", "diecinueve", "veinte",
    "veintiuno", "veintidós", "veintitrés", "veinticuatro", "veinticinco", "veintiséis", "veintisiete",
    "veintiocho", "veintinueve", "treinta"],
  en: ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve",
    "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty",
    "twenty-one", "twenty-two", "twenty-three", "twenty-four", "twenty-five", "twenty-six", "twenty-seven",
    "twenty-eight", "twenty-nine", "thirty"],
};

const mod = (a: number, n: number) => ((a % n) + n) % n;
export const norm = (t: number) => mod(t, 1440);
/** Uur op de wijzerklok: 1 t/m 12. */
const uur12 = (h: number) => (mod(h, 12) === 0 ? 12 : mod(h, 12));

function uurWoord(taal: Taal, h: number): string {
  const u = uur12(h);
  if (taal === "es") return u === 1 ? "la una" : `las ${NUM.es[u]}`;
  return NUM[taal][u];
}

// Minuten die geen veelvoud van 5 zijn krijgen "minuten" erbij ("drie minuten voor half vier").
function minWoord(taal: Taal, n: number): string {
  const w = taal === "es" && n === 1 ? "uno" : NUM[taal][n];
  if (n % 5 === 0) return w;
  if (taal === "nl") return `${w} ${n === 1 ? "minuut" : "minuten"}`;
  if (taal === "en") return `${w} ${n === 1 ? "minute" : "minutes"}`;
  return w;
}

/** Zoals je het zegt op een wijzerklok: "kwart over drie", "las tres y cuarto", "quarter past three". */
export function zegTijd(t: number, taal: Taal): string {
  t = norm(t);
  const h = Math.floor(t / 60), m = t % 60;
  if (taal === "nl") {
    if (m === 0) return `${uurWoord("nl", h)} uur`;
    if (m < 15) return `${minWoord("nl", m)} over ${uurWoord("nl", h)}`;
    if (m === 15) return `kwart over ${uurWoord("nl", h)}`;
    if (m < 30) return `${minWoord("nl", 30 - m)} voor half ${uurWoord("nl", h + 1)}`;
    if (m === 30) return `half ${uurWoord("nl", h + 1)}`;
    if (m < 45) return `${minWoord("nl", m - 30)} over half ${uurWoord("nl", h + 1)}`;
    if (m === 45) return `kwart voor ${uurWoord("nl", h + 1)}`;
    return `${minWoord("nl", 60 - m)} voor ${uurWoord("nl", h + 1)}`;
  }
  if (taal === "es") {
    if (m === 0) return `${uurWoord("es", h)} en punto`;
    if (m <= 30) return `${uurWoord("es", h)} y ${m === 15 ? "cuarto" : m === 30 ? "media" : minWoord("es", m)}`;
    return `${uurWoord("es", h + 1)} menos ${m === 45 ? "cuarto" : minWoord("es", 60 - m)}`;
  }
  if (m === 0) return `${uurWoord("en", h)} o'clock`;
  if (m === 15) return `quarter past ${uurWoord("en", h)}`;
  if (m === 30) return `half past ${uurWoord("en", h)}`;
  if (m === 45) return `quarter to ${uurWoord("en", h + 1)}`;
  if (m < 30) return `${minWoord("en", m)} past ${uurWoord("en", h)}`;
  return `${minWoord("en", 60 - m)} to ${uurWoord("en", h + 1)}`;
}

/** Dagdeel bij een 24-uurstijd: "'s middags", "de la tarde", "in the afternoon". */
export function dagdeel(t: number, taal: Taal): string {
  const h = Math.floor(norm(t) / 60);
  if (taal === "nl") return h < 6 ? "'s nachts" : h < 12 ? "'s ochtends" : h < 18 ? "'s middags" : "'s avonds";
  if (taal === "es") return h < 6 ? "de la madrugada" : h < 12 ? "de la mañana" : h < 20 ? "de la tarde" : "de la noche";
  return h < 6 ? "at night" : h < 12 ? "in the morning" : h < 18 ? "in the afternoon" : "in the evening";
}

export const zegTijdDagdeel = (t: number, taal: Taal) => `${zegTijd(t, taal)} ${dagdeel(t, taal)}`;

/** Een hele zin: "Het is half vier." / "Son las tres y media." / "It's half past three." */
export function zinHetIs(t: number, taal: Taal, metDagdeel = false): string {
  const p = metDagdeel ? zegTijdDagdeel(t, taal) : zegTijd(t, taal);
  if (taal === "nl") return `Het is ${p}.`;
  if (taal === "en") return `It's ${p}.`;
  const h = uur12(Math.floor(norm(t) / 60) + (norm(t) % 60 > 30 ? 1 : 0));
  return `${h === 1 ? "Es" : "Son"} ${p}.`;
}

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
  const W = {
    nl: { h: () => "uur", m: (n: number) => (n === 1 ? "minuut" : "minuten"), en: "en" },
    es: { h: (n: number) => (n === 1 ? "hora" : "horas"), m: (n: number) => (n === 1 ? "minuto" : "minutos"), en: "y" },
    en: { h: (n: number) => (n === 1 ? "hour" : "hours"), m: (n: number) => (n === 1 ? "minute" : "minutes"), en: "and" },
  }[taal];
  const hs = `${h} ${W.h(h)}`, ms = `${m} ${W.m(m)}`;
  if (!h) return ms;
  if (!m) return hs;
  return `${hs} ${W.en} ${ms}`;
}

export const hoofdletter = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
