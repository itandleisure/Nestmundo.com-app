import { useEffect, useState } from "react";
import { SpelKlaar } from "../../../../huisstijl/Spel";
import Figuurtje from "../../../../huisstijl/Figuurtje";
import type { Karakter } from "../../../../huisstijl/karakters";
import { COMPUTER_SPELERS, KLEUREN, KLEUR_INFO, type Kleur, type Leeftijd } from "../spelbasis/shared";
import Opzet, { type Instellingen } from "../spelbasis/Opzet";
import { ACTIE_INFO, bovenste, computerZet, doeZet, nieuwSpel, pastOp, regelsVoor, type Kaart, type Staat } from "./engine";
import "../spelbasis/spellen.css";
import { ui, uiv } from "../../../../lib/taalpakket";

export function regelTekst(l: Leeftijd): string[] {
  const r = regelsVoor(l);
  const lijst = [
    ui("ui.kind.games.vlieguit.vlieguit.leg_een_kaart_met_dezelfde"),
    ui("ui.kind.games.vlieguit.vlieguit.past_er_niets_tik_op"),
  ];
  for (const a of r.acties) lijst.push(`${ACTIE_INFO[a].icoon} ${ACTIE_INFO[a].naam}: ${ACTIE_INFO[a].uitleg}`);
  if (r.tjilpRegel) lijst.push(ui("ui.kind.games.vlieguit.vlieguit.nog_2_kaarten_tik_op"));
  lijst.push(ui("ui.kind.games.vlieguit.vlieguit.wie_als_eerste_alle_kaarten"));
  return lijst;
}

export function KaartView(props: { kaart: Kaart; licht?: boolean; dof?: boolean; onClick?: () => void; klein?: boolean }) {
  const k = props.kaart;
  const info = k.kleur ? KLEUR_INFO[k.kleur] : null;
  const midden = k.soort === "getal" ? info!.icoon : ACTIE_INFO[k.soort].icoon;
  const hoek = k.soort === "getal" ? String(k.waarde) : "";
  const naam = k.soort === "getal" ? `${info!.naam} ${k.waarde}` : `${ACTIE_INFO[k.soort].naam}${info ? ` ${info.naam}` : ""}`;
  return (
    <button
      className={`vu-kaart ${k.soort === "regenboog" ? "vu-regenboog" : ""} ${props.licht ? "vu-licht" : ""} ${props.dof ? "vu-dof" : ""} ${props.klein ? "vu-klein" : ""}`}
      style={info ? { background: info.kleur } : undefined}
      onClick={props.onClick}
      disabled={!props.onClick}
      aria-label={naam}
    >
      <span className="vu-hoek">{hoek}</span>
      <span className="vu-midden">
        {k.soort === "getal" ? <><b>{k.waarde}</b><small>{midden}</small></> : <b className="vu-actie">{midden}</b>}
      </span>
      <span className="vu-hoek vu-onder">{hoek}</span>
    </button>
  );
}

function Spel({ inst, onSluit }: { inst: Instellingen; onSluit: () => void }) {
  const regels = regelsVoor(inst.leeftijd);
  const maak = () =>
    nieuwSpel(
      [{ naam: ui("ui.kind.games.vlieguit.vlieguit.jij"), icoon: "🙂", mens: true }, ...COMPUTER_SPELERS.slice(0, inst.tegenstanders).map((c) => ({ ...c, mens: false }))],
      regels,
    );
  const [staat, setStaat] = useState<Staat>(maak);
  const [kiesKleurVoor, setKiesKleurVoor] = useState<number | null>(null);
  const [tjilp, setTjilp] = useState(false);

  const aanDeBeurt = staat.spelers[staat.beurt];
  const mijnBeurt = aanDeBeurt.mens && staat.winnaar === null;
  const ik = staat.spelers[0];

  // Computerspelers doen hun zet na een korte pauze, zodat je kunt zien wat er gebeurt.
  useEffect(() => {
    if (staat.winnaar !== null || aanDeBeurt.mens) return;
    const t = setTimeout(() => setStaat((s) => doeZet(s, computerZet(s, regels.niveau))), 1100);
    return () => clearTimeout(t);
  }, [staat, aanDeBeurt.mens, regels.niveau]);

  useEffect(() => { if (!mijnBeurt) setTjilp(false); }, [mijnBeurt]);

  function leg(k: Kaart, kleur?: Kleur) {
    if (!mijnBeurt || !pastOp(staat, k)) return;
    if (k.soort === "regenboog" && !kleur) { setKiesKleurVoor(k.id); return; }
    setKiesKleurVoor(null);
    setStaat(doeZet(staat, { type: "leg", kaartId: k.id, kleur, tjilp }));
    setTjilp(false);
  }

  const kanIets = ik.hand.some((k) => pastOp(staat, k));
  const top = bovenste(staat);
  const gesorteerd = [...ik.hand].sort((a, b) =>
    (a.kleur ? KLEUREN.indexOf(a.kleur) : 9) - (b.kleur ? KLEUREN.indexOf(b.kleur) : 9) || a.waarde - b.waarde || a.soort.localeCompare(b.soort));

  return (
    <div className="vu">
      <div className="nm-tegenstanders">
        {staat.spelers.slice(1).map((p, i) => (
          <div key={i} className={`nm-tegenstander ${staat.beurt === i + 1 ? "aan" : ""}`}>
            {p.karakter ? <Figuurtje naam={p.karakter as Karakter} size={52} /> : <span className="big-emoji">{p.icoon}</span>}
            <div><strong>{p.naam}</strong><div className="vu-ruggen" aria-label={`${p.hand.length} kaarten`}>
              {Array.from({ length: Math.min(p.hand.length, 10) }, (_, j) => <i key={j} />)}
              <span>{p.hand.length}</span>
            </div></div>
          </div>
        ))}
      </div>

      <div className="vu-tafel">
        <button className={`vu-kaart vu-rug ${mijnBeurt && !staat.getrokken && !kanIets ? "vu-licht" : ""}`}
          onClick={() => mijnBeurt && setStaat(doeZet(staat, { type: "pak" }))} disabled={!mijnBeurt || staat.getrokken} aria-label={ui("ui.kind.games.vlieguit.vlieguit.pak_een_kaart")}>
          <span className="vu-midden"><b className="vu-actie">🪺</b></span>
        </button>
        <KaartView kaart={top} />
        <div className="vu-kleur" style={{ background: KLEUR_INFO[staat.kleur].kleur }} title={ui("ui.kind.games.vlieguit.vlieguit.deze_kleur_is_aan_de")}>
          {KLEUR_INFO[staat.kleur].icoon}
        </div>
      </div>

      <p className="nm-melding" aria-live="polite">
        {staat.winnaar === null ? (mijnBeurt ? (staat.getrokken ? ui("ui.kind.games.vlieguit.vlieguit.leg_de_nieuwe_kaart_of") : ui("ui.kind.games.vlieguit.vlieguit.jij_bent_aan_de_beurt")) : uiv("ui.kind.games.spelbasis.shared.naam_denkt_na", { naam: aanDeBeurt.naam })) : ""}
        <br /><span className="muted">{staat.melding}</span>
      </p>

      <div className="vu-hand">
        {gesorteerd.map((k) => {
          const past = pastOp(staat, k);
          return <KaartView key={k.id} kaart={k} licht={mijnBeurt && regels.hulp && past} dof={mijnBeurt && regels.hulp && !past}
            onClick={mijnBeurt && past ? () => leg(k) : undefined} />;
        })}
      </div>

      <div className="row" style={{ justifyContent: "center", marginTop: ".8rem" }}>
        {mijnBeurt && staat.getrokken && <button className="secondary" onClick={() => setStaat(doeZet(staat, { type: "pas" }))}>{ui("ui.kind.games.vlieguit.vlieguit.pas")}</button>}
        {mijnBeurt && regels.tjilpRegel && ik.hand.length === 2 && (
          <button className={tjilp ? "terra" : "secondary"} onClick={() => setTjilp(true)}>{ui("ui.kind.games.vlieguit.vlieguit.tjilp")}</button>
        )}
      </div>

      {kiesKleurVoor !== null && (
        <div className="overlay">
          <div className="card" style={{ textAlign: "center" }}>
            <h2>{ui("ui.kind.games.vlieguit.vlieguit.kies_een_kleur")}</h2>
            <div className="row" style={{ justifyContent: "center" }}>
              {KLEUREN.map((c) => (
                <button key={c} className="nm-kleurknop" style={{ background: KLEUR_INFO[c].kleur }}
                  onClick={() => leg(ik.hand.find((k) => k.id === kiesKleurVoor)!, c)}>
                  <span>{KLEUR_INFO[c].icoon}</span>{KLEUR_INFO[c].naam}
                </button>
              ))}
            </div>
            <button className="link" onClick={() => setKiesKleurVoor(null)}>{ui("ui.kind.games.vlieguit.vlieguit.toch_niet")}</button>
          </div>
        </div>
      )}

      {staat.winnaar !== null && (
        <div className="overlay">
          <SpelKlaar titel={staat.winnaar === 0 ? ui("ui.kind.games.vlieguit.vlieguit.jij_vliegt_uit_gewonnen") : uiv("ui.kind.games.naam_wint_dit_keer", { naam: staat.spelers[staat.winnaar].naam })} rustig={staat.winnaar !== 0} knoppen={<>
            <button className="opnieuw" onClick={() => setStaat(maak())}>{ui("ui.kind.games.vlieguit.vlieguit.nog_een_keer")}</button>
            <button className="secondary" onClick={onSluit}>{ui("ui.kind.games.vlieguit.vlieguit.sluiten")}</button>
          </>}><span className="muted">{staat.melding}</span></SpelKlaar>
        </div>
      )}
    </div>
  );
}

export default function VliegUit({ standaardLeeftijd, onSluit }: { standaardLeeftijd: Leeftijd; onSluit: () => void }) {
  const [inst, setInst] = useState<Instellingen | null>(null);
  if (!inst) return <Opzet titel={ui("ui.kind.games.vlieguit.vlieguit.vlieg_uit")} icoon="🪺" vak="vlieguit" regels={regelTekst} standaardLeeftijd={standaardLeeftijd} onStart={setInst} />;
  return <Spel inst={inst} onSluit={onSluit} />;
}
