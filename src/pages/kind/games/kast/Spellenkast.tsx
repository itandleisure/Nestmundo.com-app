import { vertaald } from "../../../../lib/taalpakket";
import type { AgeLevel } from "../../../../lib/ageLevel";
import { useGameLevel } from "../../../../lib/gameLevel";
import { PuzzelSluiten } from "../puzzels/Kader";
import type { KastId } from "../../../../lib/games";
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
import DagEnNacht from "./DagEnNacht";
import ZaadjesZaaien from "./ZaadjesZaaien";
import TakkenEnTouwtjes from "./TakkenEnTouwtjes";
import Nestjestoren from "./Nestjestoren";
import Verfplas from "./Verfplas";
import Kleurcode from "./Kleurcode";
import HogerOfLager from "./HogerOfLager";
import WatKomtErna from "./WatKomtErna";
import Bessenflipper from "./Bessenflipper";
import Tellen from "./Tellen";
import Sorteren from "./Sorteren";
import Patroon from "./Patroon";
import WatHoortErNietBij from "./WatHoortErNietBij";
import SchaduwZoeken from "./SchaduwZoeken";
import Legpuzzel from "./Legpuzzel";
import Kronkelpad from "./Kronkelpad";
import Xylofoon from "./Xylofoon";
import Rijmpjes from "./Rijmpjes";
import LettersSchrijven from "./LettersSchrijven";
import VijfLetters from "./VijfLetters";
import { Dammen, Schaken } from "./Bordvogel";
import Blokstapel from "./Blokstapel";
import Grijpmachine from "./Grijpmachine";
import Turbosprint from "./Turbosprint";
import Poolen from "./Poolen";
import Voetbal from "./Voetbal";
import Ontsnap from "./Ontsnap";
import Kristalruil from "./Kristalruil";
import Hapvis from "./Hapvis";
import Bellenschieter from "./Bellenschieter";
import Blokkenkist from "./Blokkenkist";
import Bessenketting from "./Bessenketting";
import Heuvelcrosser from "./Heuvelcrosser";
import Koppenduel from "./Koppenduel";
import "../puzzels/puzzels.css";
import "./kast.css";
import "./kast2.css";

// Spellen uit de vroegere Spellenkast: bekende soorten spellen (zie docs/spellenlijst.md), elk met een eigen naam en eigen ontwerp.
// Elk spel heeft nu een eigen tegel op het spelletjesscherm (lijst en leeftijden: src/lib/games.ts).
// Elk spel heeft een eigen niveau (1-5) binnen de leeftijdsgroep, in learn_levels met subject "spel-<id>".

const SPELLEN = [
  { id: "drieopeentak", naam: vertaald("spel.spellenkast.drie-op-een-tak"), C: DrieOpEenTak, groepen: "alle" },
  { id: "vierinhetnest", naam: vertaald("spel.spellenkast.vier-in-het-nest"), C: VierInHetNest, groepen: "alle" },
  { id: "vogelzang", naam: vertaald("spel.spellenkast.vogelzang"), C: Vogelzang, groepen: "alle" },
  { id: "kiekeboemollen", naam: vertaald("spel.spellenkast.kiekeboe-mollen"), C: KiekeboeMollen, groepen: "alle" },
  { id: "schuifplaatje", naam: vertaald("spel.spellenkast.schuifplaatje"), C: Schuifplaatje, groepen: "alle" },
  { id: "lantaarntjes", naam: vertaald("spel.spellenkast.lantaarntjes"), C: Lantaarntjes, groepen: "6+" },
  { id: "kronkelworm", naam: vertaald("spel.spellenkast.kronkelworm"), C: Kronkelworm, groepen: "6+" },
  { id: "nestjesstapelen", naam: vertaald("spel.spellenkast.nestjes-stapelen"), C: NestjesStapelen, groepen: "6+" },
  { id: "schelpenstrand", naam: vertaald("spel.spellenkast.schelpenstrand"), C: Schelpenstrand, groepen: "6+" },
  { id: "raadhetwoord", naam: vertaald("spel.spellenkast.raad-het-woord"), C: RaadHetWoord, groepen: "6+" },
  // Pakket 3
  { id: "bessenflipper", naam: vertaald("spel.spellenkast.bessenflipper"), C: Bessenflipper, groepen: "alle" },
  { id: "takkentouwtjes", naam: vertaald("spel.spellenkast.takken-en-touwtjes"), C: TakkenEnTouwtjes, groepen: "alle" },
  { id: "nestjestoren", naam: vertaald("spel.spellenkast.nestjestoren"), C: Nestjestoren, groepen: "alle" },
  { id: "verfplas", naam: vertaald("spel.spellenkast.verfplas"), C: Verfplas, groepen: "alle" },
  { id: "hogerlager", naam: vertaald("spel.spellenkast.hoger-of-lager"), C: HogerOfLager, groepen: "alle" },
  { id: "watkomterna", naam: vertaald("spel.spellenkast.wat-komt-erna"), C: WatKomtErna, groepen: "alle" },
  { id: "dagennacht", naam: vertaald("spel.spellenkast.dag-en-nacht"), C: DagEnNacht, groepen: "6+" },
  { id: "zaadjeszaaien", naam: vertaald("spel.spellenkast.zaadjes-zaaien"), C: ZaadjesZaaien, groepen: "6+" },
  { id: "kleurcode", naam: vertaald("spel.spellenkast.kleurcode"), C: Kleurcode, groepen: "6+" },
  // Pakket 2: overgezet uit het oude spellenportaal, in de Nestmundo-look en voor alle leeftijden
  { id: "tellen", naam: vertaald("spel.spellenkast.tellen"), C: Tellen, groepen: "alle" },
  { id: "sorteren", naam: vertaald("spel.spellenkast.sorteren"), C: Sorteren, groepen: "alle" },
  { id: "patroon", naam: vertaald("spel.spellenkast.patroon"), C: Patroon, groepen: "alle" },
  { id: "nietbij", naam: vertaald("spel.spellenkast.wat-hoort-er-niet-bij"), C: WatHoortErNietBij, groepen: "alle" },
  { id: "schaduw", naam: vertaald("spel.spellenkast.schaduw-zoeken"), C: SchaduwZoeken, groepen: "alle" },
  { id: "legpuzzel", naam: vertaald("spel.spellenkast.legpuzzel"), C: Legpuzzel, groepen: "alle" },
  { id: "xylofoon", naam: vertaald("spel.spellenkast.xylofoon"), C: Xylofoon, groepen: "alle" },
  { id: "rijmpjes", naam: vertaald("spel.spellenkast.rijmpjes"), C: Rijmpjes, groepen: "alle" },
  { id: "letters", naam: vertaald("spel.spellenkast.letters-schrijven"), C: LettersSchrijven, groepen: "alle" },
  { id: "kronkelpad", naam: vertaald("spel.spellenkast.kronkelpad"), C: Kronkelpad, groepen: "alle" },
  { id: "dammen", naam: vertaald("spel.spellenkast.dammen"), C: Dammen, groepen: "alle" },
  { id: "schaken", naam: vertaald("spel.spellenkast.schaken"), C: Schaken, groepen: "6+" },
  { id: "vijfletters", naam: vertaald("spel.spellenkast.vijf-letters"), C: VijfLetters, groepen: "6+" },
  { id: "grijpmachine", naam: vertaald("spel.spellenkast.grijpmachine"), C: Grijpmachine, groepen: "alle" },
  { id: "turbosprint", naam: vertaald("spel.spellenkast.turbosprint"), C: Turbosprint, groepen: "alle" },
  { id: "voetbal", naam: vertaald("spel.spellenkast.voetbal"), C: Voetbal, groepen: "alle" },
  { id: "ontsnap", naam: vertaald("spel.spellenkast.ontsnap"), C: Ontsnap, groepen: "alle" },
  { id: "blokstapel", naam: vertaald("spel.spellenkast.blokstapel"), C: Blokstapel, groepen: "alle" },
  { id: "poolen", naam: vertaald("spel.spellenkast.poolen"), C: Poolen, groepen: "alle" },
  // Pakket 6 (actie)
  { id: "kristalruil", naam: vertaald("spel.spellenkast.kristalruil"), C: Kristalruil, groepen: "alle" },
  // Nieuw: eet de kleinere vissen, ontwijk de grotere
  { id: "hapvis", naam: vertaald("spel.spellenkast.hapvis"), C: Hapvis, groepen: "alle" },
  // Pakket 8: nieuwe soorten uit de voorbeeldlijst van Frans (bellen schieten, blokjes leggen, stippen verbinden, crossfiets, 1 tegen 1)
  { id: "bellenschieter", naam: vertaald("spel.spellenkast.bellenschieter"), C: Bellenschieter, groepen: "alle" },
  { id: "blokkenkist", naam: vertaald("spel.spellenkast.blokkenkist"), C: Blokkenkist, groepen: "alle" },
  { id: "bessenketting", naam: vertaald("spel.spellenkast.bessenketting"), C: Bessenketting, groepen: "alle" },
  { id: "heuvelcrosser", naam: vertaald("spel.spellenkast.heuvelcrosser"), C: Heuvelcrosser, groepen: "alle" },
  { id: "koppenduel", naam: vertaald("spel.spellenkast.koppenduel"), C: Koppenduel, groepen: "alle" },
] as const;

// Eén spel uit de kast, met een eigen tegel op het spelletjesscherm. Sluiten in het spel gaat terug naar alle spelletjes.
export default function KastSpel({ id, memberId, lang = "nl", band, onSluit }: {
  id: KastId; memberId?: string; lang?: string; band: AgeLevel; onSluit: () => void;
}) {
  const s = SPELLEN.find((x) => x.id === id);
  if (!s) return null;
  return (
    <PuzzelSluiten.Provider value={onSluit}>
      <Speel key={s.id} id={s.id} C={s.C} memberId={memberId} lang={lang} band={band} />
    </PuzzelSluiten.Provider>
  );
}

function Speel({ id, C, memberId, lang, band }: { id: string; C: (typeof SPELLEN)[number]["C"]; memberId?: string; lang: string; band: AgeLevel }) {
  const [level, save] = useGameLevel(memberId, `spel-${id}`);
  return <C lang={lang} band={band} startLevel={level} onRound={save} />;
}
