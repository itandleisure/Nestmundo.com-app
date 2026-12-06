// Zet de bestanden voor gezichtsherkenning (MediaPipe, draait in de browser) in public/gezichten/.
// Ze komen uit node_modules, zodat de app ze zelf aanbiedt en er niets naar een externe dienst gaat.
import { copyFileSync, mkdirSync } from "node:fs";

const bron = "node_modules/@mediapipe/tasks-vision/wasm";
const doel = "public/gezichten";
mkdirSync(doel, { recursive: true });
for (const f of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"]) copyFileSync(`${bron}/${f}`, `${doel}/${f}`);
