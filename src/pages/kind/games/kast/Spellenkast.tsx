import { useState } from "react";
import type { AgeLevel } from "../../../../lib/ageLevel";
import { telSpelStart, useGameLevel } from "../../../../lib/gameLevel";
import { speak } from "../../../../lib/words";
import Welkom from "../../../../huisstijl/Welkom";
import VakTegel from "../../../../huisstijl/VakTegel";
import { VakIcoon } from "../../../../huisstijl/Iconen";
import { vakStijl } from "../../../../huisstijl/kleuren";
import { PuzzelSluiten, tx } from "../puzzels/Kader";
import DrieOpEenTak from "./DrieOpEenTak";
import VierInHetNest from "./VierInHetNest";
import RaadHetWoord from "./RaadHetWoord";
import Schelpenstrand from "./Schelpenstrand";
import NestjesStapelen from "./NestjesStapelen";
import Kronkelworm from "./Kronkelworm";
import Schuifplaatje from "./Schuifplaatje";
import Lantaarntjes from "./Lantaarntjes";
import Vogelzang from "./Vogelzang";
import KiekeboeMollen from "./KiekeboeMollen";
import "../puzzels/puzzels.css";
import "./kast.css";

// De Spellenkast: bekende soorten spellen (zie docs/spellenlijst.md), elk met een eigen naam en eigen ontwerp.
// Elk spel heeft een eigen niveau (1-5) binnen de leeftijdsgroep, in learn_levels met subject "spel-<id>".

const SPELLEN = [
  { id: "drieopeentak", naam: { nl: "Drie op een tak", en: "Three on a branch", es: "Tres en la rama" }, C: DrieOpEenTak, groepen: "alle" },
  { id: "vierinhetnest", naam: { nl: "Vier in het nest", en: "Four in the nest", es: "Cuatro en el nido" }, C: VierInHetNest, groepen: "alle" },
  { id: "vogelzang", naam: { nl: "Vogelzang", en: "Birdsong", es: "Canto de pájaros" }, C: Vogelzang, groepen: "alle" },
  { id: "kiekeboemollen", naam: { nl: "Kiekeboe-mollen", en: "Peekaboo moles", es: "Topos cucú" }, C: KiekeboeMollen, groepen: "alle" },
  { id: "schuifplaatje", naam: { nl: "Schuifplaatje", en: "Slide picture", es: "Imagen deslizante" }, C: Schuifplaatje, groepen: "alle" },
  { id: "lantaarntjes", naam: { nl: "Lantaarntjes", en: "Lanterns", es: "Farolillos" }, C: Lantaarntjes, groepen: "6+" },
  { id: "kronkelworm", naam: { nl: "Kronkelworm", en: "Wiggle worm", es: "Gusano zigzag" }, C: Kronkelworm, groepen: "6+" },
  { id: "nestjesstapelen", naam: { nl: "Nestjes stapelen", en: "Nest stacker", es: "Apila nidos" }, C: NestjesStapelen, groepen: "6+" },
  { id: "schelpenstrand", naam: { nl: "Schelpenstrand", en: "Shell beach", es: "Playa de conchas" }, C: Schelpenstrand, groepen: "6+" },
  { id: "raadhetwoord", naam: { nl: "Raad het woord", en: "Guess the word", es: "Adivina la palabra" }, C: RaadHetWoord, groepen: "6+" },
] as const;
type Id = (typeof SPELLEN)[number]["id"];

export default function Spellenkast({ memberId, lang = "nl", band, onKeuze }: {
  memberId?: string; lang?: string; band: AgeLevel; onKeuze?: (gekozen: boolean) => void;
}) {
  const [keuze, setKeuze] = useState<Id | null>(null);
  const kies = (id: Id | null) => { setKeuze(id); onKeuze?.(id !== null); if (id) telSpelStart(memberId, id); };
  if (!keuze) {
    const zichtbaar = SPELLEN.filter((s) => s.groepen === "alle" || band !== "3-5");
    const kop = tx(lang, { nl: "Wat spelen we vandaag?", en: "What shall we play today?", es: "¿A qué jugamos hoy?" });
    const sub = tx(lang, { nl: "Bekende spellen, op de Nestmundo-manier. Speel tegen de vogels!", en: "Well-known games, the Nestmundo way. Play against the birds!", es: "Juegos conocidos, al estilo Nestmundo. ¡Juega contra los pájaros!" });
    return (
      <div className="pz-menu">
        <Welkom tekst={kop} sub={sub} voorlezen={() => speak(kop, lang)} rechts={<VakIcoon naam="kast" size={64} />} />
        <div className="vaktegels">
          {zichtbaar.map((s, n) => <VakTegel key={s.id} nr={n} {...vakStijl(s.id)} titel={tx(lang, s.naam)} onClick={() => kies(s.id)} />)}
        </div>
      </div>
    );
  }
  const s = SPELLEN.find((x) => x.id === keuze)!;
  return (
    <>
      <button className="nest-terug" onClick={() => kies(null)} style={{ marginBottom: ".6rem", border: 0 }}>← {tx(lang, { nl: "Andere spellen", en: "Other games", es: "Otros juegos" })}</button>
      <PuzzelSluiten.Provider value={() => kies(null)}>
        <Speel key={s.id} id={s.id} C={s.C} memberId={memberId} lang={lang} band={band} />
      </PuzzelSluiten.Provider>
    </>
  );
}

function Speel({ id, C, memberId, lang, band }: { id: string; C: (typeof SPELLEN)[number]["C"]; memberId?: string; lang: string; band: AgeLevel }) {
  const [level, save] = useGameLevel(memberId, `spel-${id}`);
  return <C lang={lang} band={band} startLevel={level} onRound={save} />;
}
