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
  { id: "sudoku", emoji: "🔢", naam: { nl: "Sudoku", en: "Sudoku", es: "Sudoku" }, C: Sudoku },
  { id: "woordzoeker", emoji: "🔎", naam: { nl: "Woordzoeker", en: "Word search", es: "Sopa de letras" }, C: Woordzoeker },
  { id: "kamers", emoji: "🧱", naam: { nl: "Cijferkamers", en: "Number rooms", es: "Habitaciones" }, C: Kamers },
  { id: "zonmaan", emoji: "🌗", naam: { nl: "Zon en Maan", en: "Sun and Moon", es: "Sol y Luna" }, C: ZonMaan },
  { id: "tentjes", emoji: "⛺", naam: { nl: "Tentjes", en: "Tents", es: "Tiendas" }, C: Tentjes },
  { id: "bruggen", emoji: "🌉", naam: { nl: "Eilandbruggen", en: "Island bridges", es: "Puentes" }, C: Bruggen },
  { id: "doolhof", emoji: "🌀", naam: { nl: "Doolhof", en: "Maze", es: "Laberinto" }, C: Doolhof },
  { id: "verbind", emoji: "✏️", naam: { nl: "Verbind de stippen", en: "Connect the dots", es: "Une los puntos" }, C: Verbind },
  { id: "rebus", emoji: "🧠", naam: { nl: "Rebus", en: "Rebus", es: "Jeroglífico" }, C: Rebus },
  { id: "kruiswoord", emoji: "📝", naam: { nl: "Kruiswoord", en: "Crossword", es: "Crucigrama" }, C: Kruiswoord },
  { id: "tegenpolen", emoji: "↔️", naam: { nl: "Tegenpolen", en: "Opposites", es: "Contrarios" }, C: Tegenpolen },
  { id: "cijferleggen", emoji: "🔟", naam: { nl: "Cijferleggen", en: "Number fit", es: "Encaja números" }, C: Cijferleggen },
  { id: "verschillen", emoji: "🔍", naam: { nl: "Zoek de verschillen", en: "Spot the difference", es: "Busca las diferencias" }, C: Verschillen },
] as const;
type PuzzelId = (typeof PUZZELS)[number]["id"];

// Welke puzzels een kind ziet, hangt af van de leeftijdsgroep. Kleuters krijgen alleen puzzels zonder lezen.
const PER_GROEP: Record<AgeLevel, readonly PuzzelId[] | "alles"> = {
  "3-5": ["doolhof", "verbind", "verschillen", "tegenpolen", "zonmaan"],
  "6-7": ["doolhof", "verbind", "verschillen", "tegenpolen", "sudoku", "woordzoeker", "zonmaan", "tentjes", "rebus"],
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
    const kop = tx(lang, { nl: "Welke puzzel kies je?", en: "Which puzzle do you pick?", es: "¿Qué puzle eliges?" });
    const sub = tx(lang, { nl: "Elke puzzel wordt een beetje moeilijker als het goed gaat.", en: "Every puzzle gets a little harder when you do well.", es: "Cada puzle se vuelve un poco más difícil si lo haces bien." });
    return (
      <div className="pz-menu">
        <Welkom tekst={kop} sub={sub} voorlezen={() => speak(kop, lang)} rechts={<VakIcoon naam="puzzels" size={64} />} />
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
      <button className="nest-terug" onClick={() => kies(null)} style={{ marginBottom: ".6rem", border: 0 }}>← {tx(lang, { nl: "Andere puzzels", en: "Other puzzles", es: "Otros puzles" })}</button>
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
