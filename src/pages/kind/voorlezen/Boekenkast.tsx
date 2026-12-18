import { Link } from "react-router-dom";
import type { AgeBand } from "../../../lib/ageBands";
import type { Stem } from "../../../lib/voorlezen";
import { huidigeLeesTaal, ui, uiv } from "../../../lib/taalpakket";
import Figuurtje from "../../../huisstijl/Figuurtje";
import { leerMaatje } from "../../../huisstijl/Maatje";
import { hoofdstukVan, leesMinuten, type Boekje } from "./boekjes";
import Plaatje from "./Plaatje";

// De boekenkast voor 6 tot 12 jaar: rustiger en "groter" dan de plaatjestegels voor kleuters.
// Boeken met een echte omslag (kleur, soort verhaal, titel, hoofdstukken en leestijd), een rij "Verder lezen"
// met de bladwijzer, en oma Rosa (het maatje van voorlezen) klein bovenaan in plaats van een grote tekstballon.

export interface Bladwijzer { p: number; t: number } // bladzijde en wanneer (ms) het kind daar was

export function Omslag({ boek, gelezen, bladwijzer, stemmen, onClick, disabled }: {
  boek: Boekje; gelezen: boolean; bladwijzer?: Bladwijzer; stemmen: Stem[]; onClick: () => void; disabled?: boolean;
}) {
  const h = boek.hoofdstukken?.length ?? 0;
  const bezig = bladwijzer && bladwijzer.p > 0 ? bladwijzer.p / boek.bladzijden.length : 0;
  return (
    <button className="omslag" style={{ "--omslag": boek.kleur ?? "#33405e" } as React.CSSProperties} onClick={onClick} disabled={disabled}>
      <span className="omslag-boek">
        <span className="omslag-beeld"><Plaatje p={boek.bladzijden[0].plaatje} klein bijsnijden /></span>
        {boek.genre && <span className="omslag-genre">{ui(`ui.kind.voorlezen.boekenkast.genre.${boek.genre}`)}</span>}
        <span className="omslag-titel">{boek.titel}</span>
        {gelezen && <span className="omslag-uit">{ui("ui.kind.voorlezen.boekenkast.gelezen")}</span>}
      </span>
      <span className="omslag-info">
        {h > 0 ? uiv("ui.kind.voorlezen.boekenkast.n_hoofdstukken", { n: h }) : ui("ui.kind.voorlezen.boekenkast.kort_verhaal")}
        {" · "}{uiv("ui.kind.voorlezen.boekenkast.minuten", { n: leesMinuten(boek) })}
        {stemmen.length > 0 && <span className="omslag-stemmen">{stemmen.map((s) => <span key={s.member_id}
          title={uiv("ui.kind.voorlezen.voorlezen.ingesproken_door_naam", { naam: s.naam })}>🎙️{s.avatar}</span>)}</span>}
      </span>
      {bezig > 0 && <span className="omslag-balk"><span style={{ width: `${Math.round(bezig * 100)}%` }} /></span>}
    </button>
  );
}

export default function Boekenkast({ band, eigen, meer, gelezen, bladwijzers, stemmenVan, laden, onOpen }: {
  band: AgeBand; eigen: Boekje[]; meer: Boekje[]; gelezen: string[]; bladwijzers: Record<string, Bladwijzer>;
  stemmenVan: (b: Boekje) => Stem[]; laden: boolean; onOpen: (b: Boekje) => void;
}) {
  // Het boek waar het kind het laatst in las (en nog niet uit heeft).
  const alle = [...eigen, ...meer];
  const verder = alle
    .filter((b) => (bladwijzers[b.id]?.p ?? 0) > 0)
    .sort((a, b) => bladwijzers[b.id].t - bladwijzers[a.id].t)[0];
  const omslag = (b: Boekje) => <Omslag key={b.id} boek={b} gelezen={gelezen.includes(b.id)} bladwijzer={bladwijzers[b.id]}
    stemmen={stemmenVan(b)} disabled={laden} onClick={() => onOpen(b)} />;

  let verderRegel = "";
  if (verder) {
    const p = bladwijzers[verder.id].p, h = hoofdstukVan(verder, p);
    verderRegel = h >= 0
      ? uiv("ui.kind.voorlezen.boekenkast.hoofdstuk_van", { n: h + 1, totaal: verder.hoofdstukken!.length })
      : uiv("ui.kind.voorlezen.boekenkast.bladzijde_van", { n: p + 1, totaal: verder.bladzijden.length });
  }

  return (
    <div className={`wrap kast groep-${band}`}>
      <p style={{ marginTop: ".5rem" }}><Link className="nest-terug" to="/kind/leren">{ui("ui.kind.voorlezen.voorlezen.terug")}</Link></p>
      <header className="kast-kop">
        <Figuurtje naam={leerMaatje("voorlezen")} size={76} taal={huidigeLeesTaal()} />
        <div>
          <h1>{ui("ui.kind.voorlezen.boekenkast.titel")}</h1>
          <p>{ui("ui.kind.voorlezen.boekenkast.sub")}</p>
        </div>
      </header>

      {verder && <button className="kast-verder" style={{ "--omslag": verder.kleur ?? "#33405e" } as React.CSSProperties}
        disabled={laden} onClick={() => onOpen(verder)}>
        <span className="kast-verder-beeld"><Plaatje p={verder.bladzijden[bladwijzers[verder.id].p]?.plaatje ?? verder.bladzijden[0].plaatje} klein bijsnijden /></span>
        <span className="kast-verder-tekst">
          <span className="kast-label">{ui("ui.kind.voorlezen.boekenkast.verder_lezen")}</span>
          <strong>{verder.titel}</strong>
          <span>{verderRegel}</span>
          <span className="omslag-balk"><span style={{ width: `${Math.round((bladwijzers[verder.id].p / verder.bladzijden.length) * 100)}%` }} /></span>
        </span>
        <span className="kast-verder-knop">{ui("ui.kind.voorlezen.boekenkast.verder")}</span>
      </button>}

      <h2 className="kast-plank-kop">{ui("ui.kind.voorlezen.boekenkast.voor_jou")}</h2>
      <div className="kast-plank">{eigen.map(omslag)}</div>
      {meer.length > 0 && <>
        <h2 className="kast-plank-kop">{ui("ui.kind.voorlezen.boekenkast.meer_boeken")}</h2>
        <div className="kast-plank">{meer.map(omslag)}</div>
      </>}
    </div>
  );
}
