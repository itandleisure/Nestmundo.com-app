import { useState } from "react";
import Figuurtje from "./Figuurtje";
import Nesto from "./Nesto";
import type { Karakter } from "./karakters";
import { huidigeLeesTaal, ui } from "../lib/taalpakket";
import type { StemKarakter } from "../lib/stem";
import "./huisstijl.css";

// De Nestmundo-familie helpt mee in de hele app. Nesto blijft de gids; naast hem staat een "maatje" uit de familie.
// Bij leren heeft elk vak een vast maatje, zodat een kind weet wie er bij welk vak helpt:
//   lezen en taal: Lina (het buurmeisje uit het nieuwe land), rekenen: Mila (bij kleuters telt Teo mee),
//   klokkijken: oma Rosa, winkeltje: opa Max, tekenen: Teo, voorlezen: oma Rosa,
//   aardrijkskunde: Mila, topografie: Lina, geschiedenis: opa Max, natuur: Kiko.
const LEER: Record<string, Karakter> = {
  woordjes: "lina", sommen: "mila", klok: "oma", kassa: "opa", tekenen: "teo", voorlezen: "oma",
  aardrijkskunde: "mila", topografie: "lina", geschiedenis: "opa", natuur: "kiko",
};
export function leerMaatje(vak: string, band?: string): Karakter {
  if (vak === "sommen" && band === "3-5") return "teo";
  return LEER[vak] ?? "mila";
}

// Elke dag een ander maatje op de beginschermen (zelfde hele dag, zodat het niet bij elk scherm wisselt).
const FAMILIE: Karakter[] = ["mila", "teo", "lina", "kiko", "oma", "opa"];
export function dagMaatje(schuif = 0): Karakter {
  const dag = Math.floor(Date.now() / 86_400_000);
  return FAMILIE[(dag + schuif) % FAMILIE.length];
}

// Feestje na een les: Nesto en het maatje van het vak naast elkaar. Is het niet gelukt, dan staan ze er rustig bij.
export function NestoMetMaatje({ maatje, blij, size = 130 }: { maatje: Karakter; blij: boolean; size?: number }) {
  return <div className={`nest-met-maatje ${blij ? "blij" : ""}`}>
    <Nesto size={size} stemming={blij ? "blij" : "rustig"} />
    <span className="nmm-maatje"><Figuurtje naam={maatje} size={Math.round(size * .8)} taal={huidigeLeesTaal()} /></span>
  </div>;
}

// Wat het maatje zegt na een antwoord. Kiko blaft alleen.
export function maatjeZegt(naam: Karakter, goed: boolean, n = 0) {
  if (naam === "kiko") return ui(goed ? "ui.huisstijl.maatje.kiko_goed" : "ui.huisstijl.maatje.kiko_bijna");
  return goed ? ui(`ui.huisstijl.maatje.goed_${(n % 3) + 1}`) : ui(`ui.huisstijl.maatje.bijna_${(n % 2) + 1}`);
}

// Met welke stem het maatje praat. Kiko blaft alleen, dus dan zegt Nesto het complimentje.
export const maatjeStem = (naam: Karakter): StemKarakter => (naam === "kiko" ? "nesto" : naam);

// Wat het maatje hardop zegt na een antwoord (voor kinderen die nog niet lezen). Bij Kiko zegt Nesto het in woorden.
export const maatjeZegtHardop = (naam: Karakter, goed: boolean, n = 0) => maatjeZegt(naam === "kiko" ? "mila" : naam, goed, n);

// Het maatje leert mee tijdens een les: staat erbij, springt bij een goed antwoord en moedigt aan bij een fout.
// goed: null = nog geen antwoord.
export function Meeleer({ naam, goed, nr = 0 }: { naam: Karakter; goed: boolean | null; nr?: number }) {
  return <div className={`meeleer ${goed === true ? "goed" : goed === false ? "bijna" : ""}`} aria-live="polite">
    <span key={`${nr}-${goed}`} className="ml-fig"><Figuurtje naam={naam} size={96} taal={huidigeLeesTaal()} /></span>
    {goed !== null && <span className="ml-ballon">{maatjeZegt(naam, goed, nr)}</span>}
  </div>;
}

// Voor ouders: een figuur uit de familie met een korte tekst in een ballon (mobiel eerst: klein en op één regel).
export function FamilieGroet({ naam, tekst }: { naam?: Karakter; tekst: string }) {
  const [wie] = useState<Karakter>(() => naam ?? dagMaatje());
  return <div className="familie-groet">
    <Figuurtje naam={wie} size={64} taal={huidigeLeesTaal()} />
    <p className="fgr-ballon">{tekst}</p>
  </div>;
}
