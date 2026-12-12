// Maakt na het bouwen een zip van de webapp voor de Android/iOS-app (updates zonder de winkel, zie src/lib/appUpdate.ts).
// Uitkomst: dist/app-bundel/<id>.zip en dist/app-bundel/laatste.json. Vercel zet dat op app.nestmundo.com.
// Grote bestanden (luisterverhalen, gezichtsherkenning) gaan niet mee: de app haalt die apart van de website.
import { readFileSync, readdirSync, statSync, mkdirSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { zipSync } from "fflate";

// Verhoog dit (en NIVEAU in android/.../Kindermodus.java) als de webapp iets nieuws van de telefoon nodig heeft,
// zoals een nieuwe plug-in. Oudere apps slaan zo'n versie dan over tot ze via de winkel zijn bijgewerkt.
const NIVEAU = 1;
export const NIET_IN_APP = ["verhalen", "gezichten", "app-bundel"];

const DIST = new URL("../dist/", import.meta.url).pathname;
const { id } = JSON.parse(readFileSync(join(DIST, "bundel.json"), "utf8"));
const versie = Number(readFileSync(new URL("../src/version.ts", import.meta.url), "utf8").match(/APP_VERSIE\s*=\s*(\d+)/)?.[1] ?? 0);

const bestanden = {};
function voegToe(map) {
  for (const naam of readdirSync(map)) {
    const pad = join(map, naam);
    const rel = relative(DIST, pad);
    if (NIET_IN_APP.includes(rel.split("/")[0])) continue;
    if (statSync(pad).isDirectory()) voegToe(pad);
    else bestanden[rel] = readFileSync(pad);
  }
}
voegToe(DIST);

const uit = join(DIST, "app-bundel");
mkdirSync(uit, { recursive: true });
const zip = zipSync(bestanden, { level: 9 });
writeFileSync(join(uit, `${id}.zip`), zip);
writeFileSync(join(uit, "laatste.json"), JSON.stringify({
  id, appVersie: versie, niveau: NIVEAU, url: `https://app.nestmundo.com/app-bundel/${id}.zip`,
}));
console.log(`app-bundel: ${Object.keys(bestanden).length} bestanden, ${(zip.length / 1024).toFixed(0)} kB (${id})`);
