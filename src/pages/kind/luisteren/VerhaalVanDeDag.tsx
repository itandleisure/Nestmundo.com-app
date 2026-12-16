import "./luisteren.css";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../../../lib/session";
import { bewaarVerhaal, LUISTERVERHALEN, vandaagSleutel, verhaalVanDeDag, type Luisterverhaal } from "./luisterverhalen";
import Speler from "./Speler";
import Welkom from "../../../huisstijl/Welkom";
import { VakIcoon } from "../../../huisstijl/Iconen";
import { Confetti } from "../../../huisstijl/Feest";
import { ui, uiv } from "../../../lib/taalpakket";

// Het luisterverhaal van de dag (standaard in Nestmundo, geen reclame, telt niet van de speeltijd af).
// Elke dag één nieuw verhaal van 3 tot 5 minuten, voor alle kinderen hetzelfde. Verhalen die het kind al hoorde,
// blijven op de plank staan om nog eens te luisteren. Wat gehoord is, wordt alleen op het toestel bijgehouden.

type Gehoord = { id: string; dag: string };
const sleutel = (id?: string) => `nm.luisterverhalen.v2.${id ?? "?"}`;

export function leesGehoord(memberId?: string): Gehoord[] {
  try { return JSON.parse(localStorage.getItem(sleutel(memberId)) || "[]"); } catch { return []; }
}

// Is het verhaal van vandaag nog niet gehoord? (Voor het "Nieuw"-label op het startscherm.)
export function nieuwVandaag(memberId: string | undefined) {
  const vh = verhaalVanDeDag();
  return !leesGehoord(memberId).some((g) => g.id === vh.id && g.dag === vandaagSleutel());
}

export default function VerhaalVanDeDag() {
  const { member, preview } = useSession();
  const vandaag = verhaalVanDeDag();
  const [gehoord, setGehoord] = useState<Gehoord[]>(() => leesGehoord(member?.id));
  const [open, setOpen] = useState<Luisterverhaal | null>(null);
  const [einde, setEinde] = useState(false);

  // Het verhaal van vandaag alvast op het toestel zetten, zodat het ook zonder internet speelt.
  useEffect(() => { if (!preview) bewaarVerhaal(vandaag).catch(() => {}); }, [vandaag.id, preview]); // eslint-disable-line react-hooks/exhaustive-deps

  function klaar() {
    setEinde(true);
    if (!open) return;
    const oud = gehoord.find((g) => g.id === open.id);
    const nieuw = [...gehoord.filter((g) => g.id !== open.id), { id: open.id, dag: open.id === vandaag.id ? vandaagSleutel() : (oud?.dag ?? vandaagSleutel()) }];
    setGehoord(nieuw);
    try { localStorage.setItem(sleutel(member?.id), JSON.stringify(nieuw)); } catch { /* vol */ }
  }

  if (open && einde) return (
    <div className="wrap nest-feest" style={{ textAlign: "center" }}>
      <Confetti aantal={30} />
      <h1>{ui("ui.kind.luisteren.verhaalvandedag.einde")}</h1>
      <img className="ls-omslag" src={open.map + open.stukken[open.stukken.length - 1].plaatje} alt="" />
      <p className="ls-titel-licht">{open.titel}</p>
      {open.id === vandaag.id && <p>{ui("ui.kind.luisteren.verhaalvandedag.morgen_is_er_weer_een")}</p>}
      <div className="row" style={{ justifyContent: "center", marginTop: "1rem" }}>
        <button className="opnieuw" onClick={() => setEinde(false)}>{ui("ui.kind.luisteren.verhaalvandedag.nog_een_keer")}</button>
        <button className="secondary" onClick={() => setOpen(null)}>{ui("ui.kind.luisteren.verhaalvandedag.terug")}</button>
      </div>
    </div>
  );

  if (open) return <Speler verhaal={open} onStop={() => setOpen(null)} onEinde={klaar} />;

  const alGehoord = gehoord.some((g) => g.id === vandaag.id && g.dag === vandaagSleutel());
  const plank = LUISTERVERHALEN.filter((vh) => vh.id !== vandaag.id && gehoord.some((g) => g.id === vh.id));
  const minuten = Math.round(vandaag.duur / 60);

  return (
    <div className="wrap">
      <p style={{ marginTop: ".5rem" }}><Link className="nest-terug" to="/kind">{ui("ui.kind.luisteren.verhaalvandedag.terug_2")}</Link></p>
      <Welkom maatje="oma" tekst={ui("ui.kind.luisteren.verhaalvandedag.het_verhaal_van_vandaag")} sub={ui("ui.kind.luisteren.verhaalvandedag.elke_dag_een_nieuw_verhaal")}
        rechts={<VakIcoon naam="luisteren" size={64} />} />
      <button className="luister-vandaag" onClick={() => { setEinde(false); setOpen(vandaag); }}>
        <img className="ls-omslag" src={vandaag.map + vandaag.stukken[0].plaatje} alt="" />
        <span className="luister-titel">{!alGehoord && <span className="luister-nieuw">{ui("ui.kind.luisteren.verhaalvandedag.nieuw")}</span>} {vandaag.titel}</span>
        <span className="luister-info">{uiv("ui.kind.luisteren.verhaalvandedag.voorgelezen_door_stem_ongeveer_minuten", { stem: vandaag.stem, minuten })}</span>
        <span className="luister-knop">{ui("ui.kind.luisteren.verhaalvandedag.luisteren")}</span>
      </button>
      {plank.length > 0 && <>
        <h2 style={{ marginTop: "1.5rem" }}>{ui("ui.kind.luisteren.verhaalvandedag.nog_eens_luisteren")}</h2>
        <div className="tiles ls-plank">
          {plank.map((vh) => (
            <button key={vh.id} className="tile" onClick={() => { setEinde(false); setOpen(vh); }}>
              <img className="ls-omslag klein" src={vh.map + vh.stukken[0].plaatje} alt="" />
              <span>{vh.titel}</span>
            </button>
          ))}
        </div>
      </>}
    </div>
  );
}
