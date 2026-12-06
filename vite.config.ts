import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";

// Zet de versienummers uit src/version.ts in /version.json, zodat de app kan zien of er een nieuwe versie is.
function versieBestand(): Plugin {
  const lees = () => {
    const src = readFileSync(new URL("./src/version.ts", import.meta.url), "utf8");
    const versie = Number(src.match(/APP_VERSIE\s*=\s*(\d+)/)?.[1] ?? 0);
    const blok = src.match(/ONDERDELEN[^{]*\{([^}]*)\}/)?.[1] ?? "";
    const onderdelen = Object.fromEntries([...blok.matchAll(/(\w+):\s*(\d+)/g)].map((m) => [m[1], Number(m[2])]));
    return JSON.stringify({ versie, onderdelen });
  };
  return {
    name: "nestmundo-versie",
    generateBundle() { this.emitFile({ type: "asset", fileName: "version.json", source: lees() }); },
    configureServer(server) {
      server.middlewares.use("/version.json", (_req, res) => { res.setHeader("Content-Type", "application/json"); res.end(lees()); });
    },
  };
}

export default defineConfig({ plugins: [react(), versieBestand()] });
