// Zet nieuwe teksten uit src/taal/*.json in de database (tabel taalpakketten), via de serverfunctie taalpakket-import.
// Teksten die al in de database staan blijven staan. Nodig: een tijdelijke beheersleutel (zie scripts/stemmen-vooraf.mjs).
// Gebruik: STEM_VOORAF=... SUPABASE_URL=... SUPABASE_ANON_KEY=... node scripts/taalpakket-import.mjs <sleutel-begin> [...]
import fs from "fs";
import path from "path";

const beginnen = process.argv.slice(2);
if (!beginnen.length) { console.error("Geef minstens één sleutel-begin op."); process.exit(1); }
const { STEM_VOORAF, SUPABASE_URL, SUPABASE_ANON_KEY } = process.env;
if (!STEM_VOORAF || !SUPABASE_URL || !SUPABASE_ANON_KEY) { console.error("STEM_VOORAF, SUPABASE_URL en SUPABASE_ANON_KEY nodig."); process.exit(1); }
const map = path.join(path.dirname(new URL(import.meta.url).pathname), "../src/taal");
for (const f of fs.readdirSync(map).filter((x) => x.endsWith(".json")).sort()) {
  const p = JSON.parse(fs.readFileSync(path.join(map, f), "utf8"));
  const teksten = Object.fromEntries(Object.entries(p.teksten).filter(([k]) => beginnen.some((b) => k.startsWith(b))));
  if (!Object.keys(teksten).length) continue;
  const r = await fetch(`${SUPABASE_URL}/functions/v1/taalpakket-import`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, "x-stem-vooraf": STEM_VOORAF },
    body: JSON.stringify({ taal: p.taal, teksten }),
  });
  console.log(p.taal, r.status, await r.text());
}
