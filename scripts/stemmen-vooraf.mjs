// Neem nieuwe app-teksten alvast op met de menselijke stem (ElevenLabs, via de serverfunctie `stem`).
// Zo horen kinderen nieuwe lesvragen meteen met de stem van Nesto, ook als ze daarna offline gaan.
// Elke tekst kost maar één keer tegoed: wat al is opgenomen wordt overgeslagen.
//
// Gebruik:
//   STEM_VOORAF=<beheersleutel> SUPABASE_URL=https://<project>.supabase.co SUPABASE_ANON_KEY=... \
//     node scripts/stemmen-vooraf.mjs <sleutel-begin> [<sleutel-begin> ...] [--droog] [--zonder=a1,a2,a3]
// Voorbeeld: node scripts/stemmen-vooraf.mjs ui.kind.vakken.natuur.n. --zonder=a1,a2,a3
// De beheersleutel is tijdelijk: zet de SHA-256 ervan met een einddatum in tabel stem_vooraf (zie migratie
// 20261219200100_stem_vooraf.sql). Daarna kun je de rij weer weghalen.
// --tegelijk=N zet het aantal gelijktijdige opnames (standaard 3).
// --droog telt alleen de tekens (geen opnames). --zonder slaat sleutels over die op die delen eindigen.
// Talen: nl, en, es, de (de talen met een gekozen stem). Karakter: nesto (de stem die lesvragen voorleest).
import fs from "fs";
import path from "path";

const args = process.argv.slice(2);
const droog = args.includes("--droog");
const zonder = (args.find((a) => a.startsWith("--zonder=")) ?? "").slice(9).split(",").filter(Boolean);
const beginnen = args.filter((a) => !a.startsWith("--"));
if (!beginnen.length) { console.error("Geef minstens één sleutel-begin op."); process.exit(1); }

const map = path.join(path.dirname(new URL(import.meta.url).pathname), "../src/taal");
// Zelfde opschoning als spreek() in src/lib/stem.ts, zodat de opname bij dezelfde tekst hoort.
const schoon = (t) => t.replace(/\p{Extended_Pictographic}/gu, "").replace(/[«»]/g, "").replace(/→/g, ",")
  .replace(/️/g, "").replace(/\s+/g, " ").trim();

const taken = [];
for (const taal of ["nl", "en", "es", "de"]) {
  const { teksten } = JSON.parse(fs.readFileSync(path.join(map, `${taal}.json`), "utf8"));
  for (const [k, v] of Object.entries(teksten)) {
    if (!beginnen.some((b) => k.startsWith(b))) continue;
    if (zonder.some((z) => k.endsWith(`.${z}`))) continue;
    const t = schoon(String(v));
    if (t) taken.push({ taal, tekst: t });
  }
}
const tekens = taken.reduce((n, x) => n + x.tekst.length, 0);
console.log(`${taken.length} teksten, ${tekens} tekens`);
if (droog) process.exit(0);

const { STEM_VOORAF, SUPABASE_URL, SUPABASE_ANON_KEY } = process.env;
if (!STEM_VOORAF || !SUPABASE_URL || !SUPABASE_ANON_KEY) { console.error("STEM_VOORAF, SUPABASE_URL en SUPABASE_ANON_KEY nodig."); process.exit(1); }
// --tegelijk=N: zoveel opnames tegelijk (standaard 3).
const tegelijk = Math.max(1, Number((args.find((a) => a.startsWith("--tegelijk=")) ?? "=3").split("=")[1]) || 3);
let goed = 0, fout = 0, klaar = 0, volgende = 0;
async function werker() {
  while (volgende < taken.length) {
    const x = taken[volgende++];
    const r = await fetch(`${SUPABASE_URL}/functions/v1/stem`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, "x-stem-vooraf": STEM_VOORAF },
      body: JSON.stringify({ tekst: x.tekst, taal: x.taal, karakter: "nesto" }),
    }).catch(() => null);
    const d = r ? await r.json().catch(() => null) : null;
    if (d?.url) goed++; else { fout++; console.error(`mislukt (${x.taal}): ${x.tekst.slice(0, 60)}`, r?.status, d); }
    if (++klaar % 50 === 0) console.log(`${klaar}/${taken.length}`);
  }
}
await Promise.all(Array.from({ length: tegelijk }, werker));
console.log(`klaar: ${goed} opgenomen of al aanwezig, ${fout} mislukt`);
