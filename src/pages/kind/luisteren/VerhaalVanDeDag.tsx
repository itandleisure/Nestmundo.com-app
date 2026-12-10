import "../voorlezen/voorlezen.css";
import "./luisteren.css";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../../../lib/session";
import { bandInfo, type AgeBand } from "../../../lib/ageBands";
import { haalVooraf } from "../../../lib/stem";
import { alleVerhalen, inTaal, vandaagSleutel, verhaalVanDeDag, type Verhaal } from "./verhalen";
import Plaatje from "../voorlezen/Plaatje";
import Lezer from "../voorlezen/Lezer";
import Welkom from "../../../huisstijl/Welkom";
import { VakIcoon } from "../../../huisstijl/Iconen";
import { Confetti } from "../../../huisstijl/Feest";

// Het luisterverhaal van de dag (standaard in Nestmundo, geen reclame, telt niet van de speeltijd af).
// Elke dag één nieuw verhaal met de vaste figuren, voorgelezen door de stem van Nestmundo. Verhalen die het kind
// al hoorde, blijven op de plank staan om nog eens te luisteren. Alles wordt op het toestel bijgehouden.

type Gehoord = { id: string; dag: string };
const sleutel = (id?: string) => `nm.luisterverhalen.${id ?? "?"}`;

export function leesGehoord(memberId?: string): Gehoord[] {
  try { return JSON.parse(localStorage.getItem(sleutel(memberId)) || "[]"); } catch { return []; }
}

// Is het verhaal van vandaag nog niet gehoord? (Voor het "Nieuw"-label op het startscherm.)
export function nieuwVandaag(memberId: string | undefined, band: AgeBand) {
  const vh = verhaalVanDeDag(band);
  return !leesGehoord(memberId).some((g) => g.id === vh.id && g.dag === vandaagSleutel());
}

export default function VerhaalVanDeDag() {
  const { member, preview } = useSession();
  const band = bandInfo(member?.age_band).key as AgeBand;
  const vandaag = verhaalVanDeDag(band);
  const [gehoord, setGehoord] = useState<Gehoord[]>(() => leesGehoord(member?.id));
  const [open, setOpen] = useState<Verhaal | null>(null);
  const [einde, setEinde] = useState(false);
  const taal = "nl"; // Spaans volgt zodra de verhalen vertaald zijn (zie verhalen.ts)

  // De stem van vandaag alvast ophalen, zodat het verhaal ook zonder internet voorgelezen wordt.
  useEffect(() => {
    if (preview) return;
    const { verhaal, taal: t } = inTaal(vandaag, taal);
    haalVooraf([verhaal.titel, ...verhaal.bladzijden.map((p) => p.tekst)], t).catch(() => {});
  }, [vandaag.id, preview]); // eslint-disable-line react-hooks/exhaustive-deps

  function klaar() {
    setEinde(true);
    if (!open) return;
    const nieuw = [...gehoord.filter((g) => g.id !== open.id), { id: open.id, dag: open.id === vandaag.id ? vandaagSleutel() : (gehoord.find((g) => g.id === open.id)?.dag ?? vandaagSleutel()) }];
    setGehoord(nieuw);
    try { localStorage.setItem(sleutel(member?.id), JSON.stringify(nieuw)); } catch { /* vol */ }
  }

  if (open && einde) return (
    <div className="wrap nest-feest">
      <Confetti aantal={30} />
      <h1>Einde!</h1>
      <div className="einde-plaatje"><Plaatje p={open.bladzijden[open.bladzijden.length - 1].plaatje} /></div>
      <p className="lezer-titel">{open.titel}</p>
      {open.id === vandaag.id && <p>Morgen is er weer een nieuw verhaal. 🌙</p>}
      <div className="row" style={{ justifyContent: "center", marginTop: "1rem" }}>
        <button className="opnieuw" onClick={() => setEinde(false)}>🔁 Nog een keer</button>
        <button className="secondary" onClick={() => setOpen(null)}>🎧 Terug</button>
      </div>
    </div>
  );

  if (open) {
    const { verhaal, taal: t } = inTaal(open, taal);
    return (
      <div className="wrap lezer-pagina">
        <Lezer boek={verhaal} stem={null} band={band} menselijk taal={t} onStop={() => setOpen(null)} onEinde={klaar} />
      </div>
    );
  }

  const alGehoord = gehoord.some((g) => g.id === vandaag.id && g.dag === vandaagSleutel());
  const plank = alleVerhalen().filter((vh) => vh.id !== vandaag.id && gehoord.some((g) => g.id === vh.id));

  return (
    <div className="wrap">
      <p style={{ marginTop: ".5rem" }}><Link className="nest-terug" to="/kind">← Terug</Link></p>
      <Welkom tekst="Het verhaal van vandaag" sub="Elke dag een nieuw verhaal. Luister maar!"
        rechts={<VakIcoon naam="luisteren" size={64} />} />
      <button className="card luister-vandaag" onClick={() => { setEinde(false); setOpen(vandaag); }}>
        <Plaatje p={vandaag.bladzijden[0].plaatje} />
        <span className="luister-titel">{!alGehoord && <span className="luister-nieuw">Nieuw</span>} {vandaag.titel}</span>
        <span className="luister-knop">▶️ Luisteren</span>
      </button>
      {plank.length > 0 && <>
        <h2 style={{ marginTop: "1.5rem" }}>Nog eens luisteren</h2>
        <div className="tiles boek-tegels">
          {plank.map((vh) => (
            <button key={vh.id} className="tile boek-tegel" onClick={() => { setEinde(false); setOpen(vh); }}>
              <Plaatje p={vh.bladzijden[0].plaatje} klein />
              <span className="boek-titel">{vh.titel}</span>
            </button>
          ))}
        </div>
      </>}
    </div>
  );
}
