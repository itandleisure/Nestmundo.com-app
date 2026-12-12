import type { AgeBand } from "../../../lib/ageBands";
import { stappenVoor, type Les } from "./lessen";
import { uiv } from "../../../lib/taalpakket";

// Laat de tekening zien tot en met stap `tot`. De nieuwste stap wordt "voorgetekend": de lijnen
// verschijnen één voor één, alsof iemand ze tekent. Eerdere stappen staan er al (grijs-blauw).
export default function LesTekening({ les, band, tot, animeer = false, sleutel = 0, klein = false }: {
  les: Les; band: AgeBand; tot?: number; animeer?: boolean; sleutel?: number; klein?: boolean;
}) {
  const stappen = stappenVoor(les, band);
  const laatste = tot ?? stappen.length - 1;
  let vertraging = 0;
  return (
    <svg viewBox="0 0 200 200" className={`les-tekening${klein ? " klein" : ""}`} role="img" aria-label={uiv("ui.kind.tekenen.lestekening.voorbeeld_naam", { naam: les.naam })}>
      <rect x="0" y="0" width="200" height="200" rx="8" fill="#fff" />
      {stappen.slice(0, laatste + 1).map((s, i) => {
        const nieuw = animeer && i === laatste;
        return (
          <g key={`${i}-${nieuw ? sleutel : "x"}`} className={nieuw ? "stap-nieuw" : "stap-oud"}>
            {s.lijnen.map((d, j) => {
              const stijl = nieuw ? { animationDelay: `${0.2 + j * 1.1}s` } : undefined;
              if (nieuw) vertraging = 0.2 + j * 1.1;
              return <path key={j} d={d} pathLength={1} className={nieuw ? "teken-lijn" : undefined} style={stijl}
                fill="none" stroke={nieuw ? "var(--terra)" : "#2b3a55"} strokeWidth={klein ? 4 : 3}
                strokeLinecap="round" strokeLinejoin="round" />;
            })}
            {(s.vol ?? []).map((d, j) => (
              <path key={`v${j}`} d={d} fill={nieuw ? "var(--terra)" : "#2b3a55"} className={nieuw ? "teken-vlak" : undefined}
                style={nieuw ? { animationDelay: `${vertraging + 0.8 + j * 0.3}s` } : undefined} />
            ))}
          </g>
        );
      })}
    </svg>
  );
}

// De hele tekening als plaatje (data-adres), zonder animatie. Doorzichtig: zonder wit papier, om los te knippen.
export function lesTekeningPlaatje(les: Les, band: AgeBand, doorzichtig = false): string {
  const kl = "#2b3a55";
  const lijnen = stappenVoor(les, band).map((s) =>
    s.lijnen.map((d) => `<path d="${d}" fill="none" stroke="${kl}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`).join("")
    + (s.vol ?? []).map((d) => `<path d="${d}" fill="${kl}"/>`).join("")).join("");
  const papier = doorzichtig ? "" : `<rect x="0" y="0" width="200" height="200" rx="8" fill="#fff"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="400" height="400">${papier}${lijnen}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

// Hoe lang het voortekenen van een stap duurt (seconden), voor de "kijk mee"-fase.
export const tekenDuur = (aantalLijnen: number, aantalVlakken: number) => 0.2 + aantalLijnen * 1.1 + (aantalVlakken ? 1.2 : 0);
