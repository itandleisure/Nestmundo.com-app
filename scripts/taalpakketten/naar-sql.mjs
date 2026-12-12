// Zet de taalpakketten uit de app (src/taal/*.json) om naar SQL voor de tabel public.taalpakketten.
// Gebruik: node scripts/taalpakketten/naar-sql.mjs > supabase/migrations/<tijd>_taalpakketten_bijwerken.sql
//
// Nieuwe sleutels uit de app komen erbij; teksten die een beheerder in de database al heeft verbeterd blijven staan
// (de database wint). Zo kan de app nieuwe woorden krijgen zonder verbeteringen te overschrijven.
import fs from "fs";
import path from "path";

const map = path.join(path.dirname(new URL(import.meta.url).pathname), "../../src/taal");
const q = (s) => "'" + String(s).replaceAll("'", "''") + "'";
const regels = fs.readdirSync(map).filter((f) => f.endsWith(".json")).sort().map((f) => {
  const p = JSON.parse(fs.readFileSync(path.join(map, f), "utf8"));
  const teksten = JSON.stringify(p.teksten);
  if (teksten.includes("$tk$")) throw new Error(`${f}: tekst bevat $tk$`);
  return `  (${q(p.taal)}, ${q(p.naam)}, ${q(p.naam_nl)}, ${q(p.vlag)}, ${q(p.stem)}, $tk$${teksten}$tk$::jsonb)`;
});
console.log(`insert into public.taalpakketten (taal, naam, naam_nl, vlag, stem, teksten) values
${regels.join(",\n")}
on conflict (taal) do update set teksten = excluded.teksten || public.taalpakketten.teksten;`);
