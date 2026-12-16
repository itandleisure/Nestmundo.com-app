import { vertaald } from "../../../../lib/taalpakket";
import Figuurtje from "../../../../huisstijl/Figuurtje";

// Gedeelde teksten voor de bordspellen tegen Nesto (Dag en Nacht, Zaadjes zaaien, Takken en touwtjes).
export const BORD = {
  gewonnen: vertaald("spel.bord.jij-hebt-gewonnen"),
  gelijk: vertaald("spel.bord.gelijkspel-allebei-knap"),
  verloren: vertaald("spel.bord.de-vogel-wint-deze-keer"),
  denkt: vertaald("spel.bord.de-vogel-denkt-na"),
  beurt: vertaald("spel.bord.jouw-beurt"),
  jij: vertaald("spel.bord.jij"),
  vogel: vertaald("spel.bord.vogel"),
  overslaan: vertaald("spel.bord.geen-zet-de-beurt-gaat-over"),
};
export type Uitslag = "win" | "gelijk" | "verlies";
export const uitslagNiveau = (u: Uitslag) => (u === "win" ? "up" : u === "gelijk" ? "same" : "down") as "up" | "same" | "down";

// Nesto zit naast het bord: zo zie je tegen wie je speelt. Denkt hij na, dan wiebelt hij even.
export function NestoBeurt({ tekst, denkt }: { tekst: string; denkt: boolean }) {
  return <div className={`ks-nesto ${denkt ? "denkt" : ""}`}><Figuurtje naam="nesto" size={58} /><span className="ks-beurt">{tekst}</span></div>;
}
