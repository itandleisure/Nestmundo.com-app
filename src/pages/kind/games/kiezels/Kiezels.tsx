import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { SpelKlaar } from "../../../../huisstijl/Spel";
import Figuurtje from "../../../../huisstijl/Figuurtje";
import type { Karakter } from "../../../../huisstijl/karakters";
import { COMPUTER_SPELERS, KLEUREN, KLEUR_INFO, type Leeftijd } from "../spelbasis/shared";
import Opzet, { type Instellingen } from "../spelbasis/Opzet";
import { bedenkBeurt, computerBeurt, controleer, legBeurt, nieuwSpel, orden, pakSteen, regelsVoor, type Rij, type Staat, type Steen } from "./engine";
import "../spelbasis/spellen.css";
import { ui, uiv } from "../../../../lib/taalpakket";

export function regelTekst(l: Leeftijd): string[] {
  const r = regelsVoor(l);
  const lijst = [
    uiv("ui.kind.games.kiezels.kiezels.je_krijgt_a_stenen_met", { a: r.stenenPerSpeler, hoogsteGetal: r.hoogsteGetal }),
    ui("ui.kind.games.kiezels.kiezels.rijtje_zelfde_kleur_cijfers_op"),
    ui("ui.kind.games.kiezels.kiezels.groepje_zelfde_cijfer_allemaal_een"),
  ];
  if (r.kameleons) lijst.push(ui("ui.kind.games.kiezels.kiezels.de_kameleon_mag_voor_elke"));
  if (r.minimumEerste > 0) lijst.push(uiv("ui.kind.games.kiezels.kiezels.de_eerste_keer_leg_je", { minimumEerste: r.minimumEerste }));
  lijst.push(ui("ui.kind.games.kiezels.kiezels.daarna_mag_je_alles_op"));
  lijst.push(ui("ui.kind.games.kiezels.kiezels.tik_op_stenen_om_ze"));
  lijst.push(ui("ui.kind.games.kiezels.kiezels.kun_je_niks_pak_een"));
  return lijst;
}

export function SteenView(props: { steen: Steen; gekozen?: boolean; tip?: boolean; onClick?: () => void }) {
  const s = props.steen;
  const info = s.kleur ? KLEUR_INFO[s.kleur] : null;
  return (
    <button
      className={`kz-steen ${props.gekozen ? "kz-gekozen" : ""} ${props.tip ? "kz-tip" : ""} ${info ? "" : "kz-kameleon"}`}
      style={info ? { color: info.kleur } : undefined}
      onClick={props.onClick}
      disabled={!props.onClick}
      aria-label={info ? `${info.naam} ${s.getal}` : ui("ui.kind.games.kiezels.kiezels.kameleon")}
      aria-pressed={props.gekozen}
    >
      {info ? <><b>{s.getal}</b><small>{info.icoon}</small></> : <b>🦎</b>}
    </button>
  );
}

function Spel({ inst, onSluit }: { inst: Instellingen; onSluit: () => void }) {
  const regels = regelsVoor(inst.leeftijd);
  const maak = () =>
    nieuwSpel(
      [{ naam: ui("ui.kind.games.kiezels.kiezels.jij"), icoon: "🙂", mens: true }, ...COMPUTER_SPELERS.slice(0, inst.tegenstanders).map((c) => ({ ...c, mens: false }))],
      regels,
    );
  const [staat, setStaat] = useState<Staat>(maak);
  // Werkversie van de tafel en het rekje tijdens jouw beurt.
  const [tafel, setTafel] = useState<Rij[]>(staat.tafel);
  const [rek, setRek] = useState<Steen[]>(staat.spelers[0].rek);
  const [gekozen, setGekozen] = useState<number[]>([]);
  const [fout, setFout] = useState<string | null>(null);
  const [tips, setTips] = useState<number[]>([]);
  const [sorteer, setSorteer] = useState<"kleur" | "getal">("kleur");

  const aanDeBeurt = staat.spelers[staat.beurt];
  const mijnBeurt = aanDeBeurt.mens && staat.winnaar === null;
  const ik = staat.spelers[0];

  // Bij elke nieuwe spelstand: werkversie gelijkzetten.
  useEffect(() => {
    setTafel(staat.tafel); setRek(staat.spelers[0].rek); setGekozen([]); setFout(null); setTips([]);
  }, [staat]);

  useEffect(() => {
    if (staat.winnaar !== null || aanDeBeurt.mens) return;
    const t = setTimeout(() => setStaat((s) => computerBeurt(s)), 1300);
    return () => clearTimeout(t);
  }, [staat, aanDeBeurt.mens]);

  const veranderd = rek.length !== ik.rek.length || tafel.length !== staat.tafel.length
    || tafel.some((t, i) => t.length !== staat.tafel[i]?.length);
  const vanRek = useMemo(() => new Set(ik.rek.map((x) => x.id)), [ik.rek]);
  const vasteIds = useMemo(() => new Set(staat.tafel.flat().map((x) => x.id)), [staat.tafel]);

  function kies(x: Steen) {
    if (!mijnBeurt) return;
    if (!ik.uitgekomen && vasteIds.has(x.id)) {
      setFout(ui("ui.kind.games.kiezels.kiezels.eerst_zelf_uitkomen_met_je"));
      return;
    }
    setFout(null);
    setGekozen((g) => (g.includes(x.id) ? g.filter((i) => i !== x.id) : [...g, x.id]));
  }

  // Haalt de gekozen stenen weg van waar ze nu liggen.
  function pakGekozen(): { stenen: Steen[]; tafel: Rij[]; rek: Steen[] } {
    const alle = [...rek, ...tafel.flat()];
    const stenen = gekozen.map((id) => alle.find((x) => x.id === id)!).filter(Boolean);
    return {
      stenen,
      tafel: tafel.map((t) => t.filter((x) => !gekozen.includes(x.id))),
      rek: rek.filter((x) => !gekozen.includes(x.id)),
    };
  }

  function naarRij(i: number | "nieuw") {
    if (!gekozen.length) return;
    const p = pakGekozen();
    let nieuw = p.tafel;
    if (i === "nieuw") nieuw = [...nieuw, p.stenen];
    else nieuw = nieuw.map((t, j) => (j === i ? [...t, ...p.stenen] : t));
    setTafel(nieuw.filter((t) => t.length > 0)); setRek(p.rek); setGekozen([]); setTips([]);
  }

  function naarRek() {
    const p = pakGekozen();
    if (p.stenen.some((x) => !vanRek.has(x.id))) {
      setFout(ui("ui.kind.games.kiezels.kiezels.stenen_die_al_op_tafel"));
      return;
    }
    setTafel(p.tafel.filter((t) => t.length > 0)); setRek([...p.rek, ...p.stenen]); setGekozen([]);
  }

  function terugzetten() {
    setTafel(staat.tafel); setRek(ik.rek); setGekozen([]); setFout(null);
  }

  function klaar() {
    const probleem = controleer(staat, tafel, rek);
    if (probleem) { setFout(probleem); return; }
    setStaat(legBeurt(staat, tafel, rek));
  }

  function tip() {
    const plan = bedenkBeurt({ ...staat, tafel: staat.tafel }, "gewoon");
    if (!plan) { setFout(ui("ui.kind.games.kiezels.kiezels.ik_zie_niks_om_te")); return; }
    setFout(null);
    setTips(ik.rek.filter((x) => !plan.rek.some((y) => y.id === x.id)).map((x) => x.id));
  }

  const rekGesorteerd = [...rek].sort((a, b) => {
    const ka = a.kleur ? KLEUREN.indexOf(a.kleur) : 9;
    const kb = b.kleur ? KLEUREN.indexOf(b.kleur) : 9;
    return sorteer === "kleur" ? ka - kb || a.getal - b.getal : (a.getal || 99) - (b.getal || 99) || ka - kb;
  });

  return (
    <div className="kz">
      <div className="nm-tegenstanders">
        {staat.spelers.slice(1).map((p, i) => (
          <div key={i} className={`nm-tegenstander ${staat.beurt === i + 1 ? "aan" : ""}`}>
            {p.karakter ? <Figuurtje naam={p.karakter as Karakter} size={52} /> : <span className="big-emoji">{p.icoon}</span>}
            <div><strong>{p.naam}</strong><div className="muted">{uiv("ui.kind.games.kiezels.kiezels.length_stenen", { length: p.rek.length })}</div></div>
          </div>
        ))}
        <div className="nm-tegenstander"><span className="big-emoji">🫙</span><div><strong>{ui("ui.kind.games.kiezels.kiezels.pot")}</strong><div className="muted">{uiv("ui.kind.games.kiezels.kiezels.length_stenen", { length: staat.pot.length })}</div></div></div>
      </div>

      <div className="kz-tafel">
        {tafel.length === 0 && <p className="muted" style={{ margin: "auto" }}>{ui("ui.kind.games.kiezels.kiezels.de_tafel_is_nog_leeg")}</p>}
        {tafel.map((t, i) => {
          const o = orden(t, regels.hoogsteGetal);
          const stenen = o ? o.stenen : t;
          const plusje = mijnBeurt && gekozen.length > 0 && (ik.uitgekomen || !vasteIds.has(t[0].id));
          return (
            <div key={i} className={`kz-rij ${o ? "" : "kz-fout"}`} style={{ "--n": stenen.length + (plusje ? 1 : 0) } as CSSProperties}>
              {stenen.map((x) => (
                <SteenView key={x.id} steen={x} gekozen={gekozen.includes(x.id)} onClick={mijnBeurt ? () => kies(x) : undefined} />
              ))}
              {plusje && (
                <button className="kz-hier" onClick={() => naarRij(i)} aria-label={ui("ui.kind.games.kiezels.kiezels.leg_hier")}>＋</button>
              )}
            </div>
          );
        })}
        {mijnBeurt && gekozen.length > 0 && (
          <button className="kz-rij kz-nieuw" onClick={() => naarRij("nieuw")}>{ui("ui.kind.games.kiezels.kiezels.nieuw_rijtje_of_groepje")}</button>
        )}
      </div>

      <p className="nm-melding" aria-live="polite">
        {staat.winnaar === null ? (mijnBeurt ? (ik.uitgekomen ? ui("ui.kind.games.kiezels.kiezels.jij_bent_aan_de_beurt") : regels.minimumEerste
          ? uiv("ui.kind.games.kiezels.kiezels.jij_bent_aan_de_beurt_2", { minimumEerste: regels.minimumEerste }) : ui("ui.kind.games.kiezels.kiezels.jij_bent_aan_de_beurt"))
          : uiv("ui.kind.games.spelbasis.shared.naam_denkt_na", { naam: aanDeBeurt.naam })) : ""}
        <br /><span className="muted">{staat.melding}</span>
      </p>
      {fout && <div className="error">{fout}</div>}

      <div className="kz-rek">
        {rekGesorteerd.map((x) => (
          <SteenView key={x.id} steen={x} gekozen={gekozen.includes(x.id)} tip={tips.includes(x.id)} onClick={mijnBeurt ? () => kies(x) : undefined} />
        ))}
      </div>

      <div className="row" style={{ justifyContent: "center", marginTop: ".8rem" }}>
        <button className="secondary" onClick={() => setSorteer(sorteer === "kleur" ? "getal" : "kleur")}>{uiv("ui.kind.games.kiezels.kiezels.sorteer_op_a", { a: sorteer === "kleur" ? "cijfer" : "kleur" })}</button>
        {mijnBeurt && gekozen.some((id) => vanRek.has(id) && !rek.some((x) => x.id === id)) && (
          <button className="secondary" onClick={naarRek}>{ui("ui.kind.games.kiezels.kiezels.terug_in_mijn_rekje")}</button>
        )}
        {mijnBeurt && veranderd && <button className="secondary" onClick={terugzetten}>{ui("ui.kind.games.kiezels.kiezels.terugzetten")}</button>}
        {mijnBeurt && regels.hulp && !veranderd && <button className="secondary" onClick={tip}>{ui("ui.kind.games.kiezels.kiezels.tip")}</button>}
        {mijnBeurt && !veranderd && <button onClick={() => setStaat(pakSteen(staat))}>{staat.pot.length ? ui("ui.kind.games.kiezels.kiezels.pak_een_steen") : ui("ui.kind.games.kiezels.kiezels.pas")}</button>}
        {mijnBeurt && veranderd && <button className="terra" onClick={klaar}>{ui("ui.kind.games.kiezels.kiezels.klaar")}</button>}
      </div>

      {staat.winnaar !== null && (
        <div className="overlay">
          <SpelKlaar titel={staat.winnaar === 0 ? ui("ui.kind.games.kiezels.kiezels.gewonnen_al_je_kiezels_liggen") : uiv("ui.kind.games.naam_wint_dit_keer", { naam: staat.spelers[staat.winnaar].naam })} rustig={staat.winnaar !== 0} knoppen={<>
            <button className="opnieuw" onClick={() => setStaat(maak())}>{ui("ui.kind.games.kiezels.kiezels.nog_een_keer")}</button>
            <button className="secondary" onClick={onSluit}>{ui("ui.kind.games.kiezels.kiezels.sluiten")}</button>
          </>}><span className="muted">{staat.melding}</span></SpelKlaar>
        </div>
      )}
    </div>
  );
}

export default function Kiezels({ standaardLeeftijd, onSluit }: { standaardLeeftijd: Leeftijd; onSluit: () => void }) {
  const [inst, setInst] = useState<Instellingen | null>(null);
  if (!inst) return <Opzet titel={ui("ui.kind.games.kiezels.kiezels.kiezels")} icoon="🪨" vak="kiezels" regels={regelTekst} standaardLeeftijd={standaardLeeftijd} onStart={setInst} />;
  return <Spel inst={inst} onSluit={onSluit} />;
}
