import { vertaald } from "../../../../lib/taalpakket";
import { useState } from "react";
import type { AgeLevel } from "../../../../lib/ageLevel";
import { telSpelStart, useGameLevel } from "../../../../lib/gameLevel";
import Sudoku from "../sudoku/Sudoku";
import Woordzoeker from "../woordzoeker/Woordzoeker";
import Kamers from "./Kamers";
import ZonMaan from "./ZonMaan";
import Tentjes from "./Tentjes";
import Bruggen from "./Bruggen";
import Doolhof from "./Doolhof";
import Verbind from "./Verbind";
import Verschillen from "./Verschillen";
import Rebus from "./Rebus";
import Kruiswoord from "./Kruiswoord";
import Tegenpolen from "./Tegenpolen";
import Cijferleggen from "./Cijferleggen";
import Speurneus from "./Speurneus";
import { PuzzelSluiten, tx } from "./Kader";
import Welkom from "../../../../huisstijl/Welkom";
import VakTegel from "../../../../huisstijl/VakTegel";
import { VakIcoon } from "../../../../huisstijl/Iconen";
import { vakStijl } from "../../../../huisstijl/kleuren";
import { speak } from "../../../../lib/words";
import "./puzzels.css";

// Alle puzzels bij elkaar. Elke puzzel heeft een eigen niveau (1-5) binnen de leeftijdsgroep van het kind,
// bijgehouden in learn_levels met subject "spel-<puzzel>".

const PUZZELS = [
  { id: "sudoku", emoji: "🔢", naam: vertaald("spel.puzzels.sudoku"), C: Sudoku },
  { id: "woordzoeker", emoji: "🔎", naam: vertaald("spel.puzzels.woordzoeker"), C: Woordzoeker },
  { id: "kamers", emoji: "🧱", naam: vertaald("spel.puzzels.cijferkamers"), C: Kamers },
  { id: "zonmaan", emoji: "🌗", naam: vertaald("spel.puzzels.zon-en-maan"), C: ZonMaan },
  { id: "tentjes", emoji: "⛺", naam: vertaald("spel.puzzels.tentjes"), C: Tentjes },
  { id: "bruggen", emoji: "🌉", naam: vertaald("spel.puzzels.eilandbruggen"), C: Bruggen },
  { id: "doolhof", emoji: "🌀", naam: vertaald("spel.puzzels.doolhof"), C: Doolhof },
  { id: "verbind", emoji: "✏️", naam: vertaald("spel.puzzels.verbind-de-stippen"), C: Verbind },
  { id: "rebus", emoji: "🧠", naam: vertaald("spel.puzzels.rebus"), C: Rebus },
  { id: "kruiswoord", emoji: "📝", naam: vertaald("spel.puzzels.kruiswoord"), C: Kruiswoord },
  { id: "tegenpolen", emoji: "↔️", naam: vertaald("spel.puzzels.tegenpolen"), C: Tegenpolen },
  { id: "cijferleggen", emoji: "🔟", naam: vertaald("spel.puzzels.cijferleggen"), C: Cijferleggen },
  { id: "verschillen", emoji: "🔍", naam: vertaald("spel.puzzels.zoek-de-verschillen"), C: Verschillen },
  // Logicapuzzel met aanwijzingen (soort: logigram). Kleuters in plaatjes en voorgelezen.
  { id: "speurneus", emoji: "🕵️", naam: vertaald("spel.puzzels.speurneus"), C: Speurneus },
] as const;
type PuzzelId = (typeof PUZZELS)[number]["id"];

// Welke puzzels een kind ziet, hangt af van de leeftijdsgroep. Kleuters krijgen alleen puzzels zonder lezen.
const PER_GROEP: Record<AgeLevel, readonly PuzzelId[] | "alles"> = {
  "3-5": ["doolhof", "verbind", "verschillen", "tegenpolen", "zonmaan", "speurneus"],
  "6-7": ["doolhof", "verbind", "verschillen", "tegenpolen", "sudoku", "woordzoeker", "zonmaan", "tentjes", "rebus", "speurneus"],
  "8-9": "alles",
  "10-12": "alles",
};

export default function Puzzels({ memberId, lang = "nl", band, onKeuze }: {
  memberId?: string; lang?: string; band: AgeLevel; onKeuze?: (gekozen: boolean) => void;
}) {
  const [keuze, setKeuze] = useState<PuzzelId | null>(null);
  const kies = (id: PuzzelId | null) => { setKeuze(id); onKeuze?.(id !== null); if (id) telSpelStart(memberId, id); };
  if (!keuze) {
    const zichtbaar = PUZZELS.filter((p) => { const g = PER_GROEP[band] ?? "alles"; return g === "alles" || g.includes(p.id); });
    const kop = tx(lang, vertaald("spel.puzzels.welke-puzzel-kies-je"));
    const sub = tx(lang, vertaald("spel.puzzels.elke-puzzel-wordt-een-beetje-moeilijker"));
    return (
      <div className="pz-menu">
        <Welkom maatje="lina" tekst={kop} sub={sub} voorlezen={() => speak(kop, lang)} rechts={<VakIcoon naam="puzzels" size={64} />} />
        <div className="vaktegels">
          {zichtbaar.map((p, n) => (
            <VakTegel key={p.id} nr={n} {...vakStijl(p.id)} titel={tx(lang, p.naam)} onClick={() => kies(p.id)} />
          ))}
        </div>
      </div>
    );
  }
  const p = PUZZELS.find((x) => x.id === keuze)!;
  return (
    <>
      <button className="nest-terug" onClick={() => kies(null)} style={{ marginBottom: ".6rem", border: 0 }}>← {tx(lang, vertaald("spel.puzzels.andere-puzzels"))}</button>
      <PuzzelSluiten.Provider value={() => kies(null)}>
        <Speel key={p.id} id={p.id} C={p.C} memberId={memberId} lang={lang} band={band} />
      </PuzzelSluiten.Provider>
    </>
  );
}

function Speel({ id, C, memberId, lang, band }: {
  id: string; C: (typeof PUZZELS)[number]["C"]; memberId?: string; lang: string; band: AgeLevel;
}) {
  const [level, save] = useGameLevel(memberId, `spel-${id}`);
  return <C lang={lang} band={band} startLevel={level} onRound={save} />;
}
