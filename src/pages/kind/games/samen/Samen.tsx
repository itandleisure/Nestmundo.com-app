// Samen spelen: spellen voor twee spelers.
// - LokaalSpel: tegen een vogel uit het nest (werkt zonder internet) of samen op deze tablet.
// - SamenSpelen: online tegen broertjes, zusjes en vriendjes die beide ouders hebben goedgekeurd, met klassementen.
// - OnlineSpel: één online partij, live bijgewerkt. De server controleert elke zet.
import { useEffect, useMemo, useState } from "react";
import { REGELS, type Groep, type Niveau, type SamenSpelId, type Speler } from "../../../../../supabase/functions/_shared/samen/index.ts";
import { SpelKlaar, SpelKop, SpelUitleg } from "../../../../huisstijl/Spel";
import VakTegel from "../../../../huisstijl/VakTegel";
import { vakStijl } from "../../../../huisstijl/kleuren";
import { useGameLevel } from "../../../../lib/gameLevel";
import { useOnline } from "../../../../lib/online";
import { speak } from "../../../../lib/words";
import { supabase } from "../../../../lib/supabase";
import {
  BIJVOEGLIJK, bijnaamIcoon, EMOTICONS, emoticonTeken, bijnaamTekst, DIEREN, landInfo, SAMEN_INFO, samenActie, SPELER_NAAM_KLEUR, tegenIcoon, tegenNaam,
  usePartij, useSamenPartijen, type Bijnaam, type Klassement, type PartijRij, type Tegenstander,
} from "../../../../lib/samen";
import { DrieBord, Eitje, HokjesBord, VierBord, Vogeltje, ZeeBord } from "./Borden";
import "./samen.css";

const ALLE: SamenSpelId[] = ["vier", "zee", "hokjes", "drie"];
type Zet = Record<string, unknown>;

// Het juiste bord voor het spel.
export function Bord({ spel, staat, ik, magZetten, onZet }: { spel: SamenSpelId; staat: unknown; ik: Speler; magZetten: boolean; onZet: (z: Zet) => void }) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const s = staat as any;
  if (spel === "vier") return <VierBord s={s} magZetten={magZetten} onZet={onZet} />;
  if (spel === "drie") return <DrieBord s={s} magZetten={magZetten} onZet={onZet} />;
  if (spel === "hokjes") return <HokjesBord s={s} magZetten={magZetten} onZet={(z) => onZet(z as unknown as Zet)} />;
  return <ZeeBord s={s} ik={ik} magZetten={magZetten} onZet={(z) => onZet(z as Zet)} />;
}

function Speler1({ wie, spel }: { wie: Speler; spel: SamenSpelId }) {
  return spel === "drie" ? <Vogeltje wie={wie} size={34} /> : <Eitje wie={wie} size={26} />;
}

// Bovenbalk: wie speelt, wie is aan de beurt, en bij Hokjespik de stand.
export function Spelers({ spel, namen, beurt, klaar, staat }: { spel: SamenSpelId; namen: [string, string]; beurt: Speler; klaar: boolean; staat: unknown }) {
  const score = spel === "hokjes" ? (staat as { score: [number, number] }).score : null;
  return <div className="sm-spelers">
    {([0, 1] as Speler[]).map((w) => (
      <div key={w} className={`sm-speler ${!klaar && beurt === w ? "aan-de-beurt" : ""}`}>
        <Speler1 wie={w} spel={spel} />
        <span className="sm-naam">{namen[w]}</span>
        {score && <b className="sm-score">{score[w]}</b>}
      </div>
    ))}
  </div>;
}

const NIVEAU_VAN = (level: number): Niveau => (level <= 2 ? "makkelijk" : level <= 4 ? "gewoon" : "slim");

// ---------------------------------------------------------------
// Tegen een vogel of samen op de tablet
// ---------------------------------------------------------------
export function LokaalSpel({ spel, band, memberId, onSluit, onOnline }: {
  spel: SamenSpelId; band: Groep; memberId?: string; onSluit: () => void; onOnline: () => void;
}) {
  const info = SAMEN_INFO[spel];
  const R = REGELS[spel];
  const [level, saveLevel] = useGameLevel(memberId, `spel-${spel}`);
  const [stand, setStand] = useState<"kies" | "vogel" | "samen">("kies");
  const [staat, setStaat] = useState<unknown>(() => R.nieuw(band));
  const [opgeslagen, setOpgeslagen] = useState(false);
  const online = useOnline();
  const u = R.uitslag(staat);
  const beurt = R.beurt(staat) as Speler;
  const vogelBeurt = stand === "vogel" && beurt === 1 && !u.klaar;

  useEffect(() => {
    if (!vogelBeurt) return;
    const t = setTimeout(() => setStaat((s: unknown) => R.zet(s, 1, R.computer(s, 1, NIVEAU_VAN(level)))), 750);
    return () => clearTimeout(t);
  }, [vogelBeurt, staat, R, level]);

  // Na een potje tegen de vogel: niveau omhoog bij winnen, omlaag bij verliezen.
  useEffect(() => {
    if (stand !== "vogel" || !u.klaar || opgeslagen) return;
    setOpgeslagen(true);
    saveLevel(u.winnaar === 0 ? "up" : u.winnaar === 1 ? "down" : "same");
  }, [stand, u.klaar, u.winnaar, opgeslagen, saveLevel]);

  const opnieuw = () => { setStaat(R.nieuw(band)); setOpgeslagen(false); };
  const zet = (z: Zet) => { try { setStaat(R.zet(staat, beurt, z)); } catch { /* zet mag niet: niets doen */ } };

  if (stand === "kies") return <div className="nm-opzet sm-opzet">
    <SpelKop id={spel} titel={info.naam} niveau={level} />
    <h2>Tegen wie speel je?</h2>
    <div className="sm-keuzes">
      <button className="sm-keuze" onClick={() => { opnieuw(); setStand("vogel"); }}>
        <span className="sm-keuze-icoon">🦉</span><b>Tegen de Uil</b><small>Werkt altijd, ook zonder internet</small>
      </button>
      {spel !== "zee" && <button className="sm-keuze" onClick={() => { opnieuw(); setStand("samen"); }}>
        <span className="sm-keuze-icoon">👫</span><b>Samen op deze tablet</b><small>Om de beurt tikken</small>
      </button>}
      <button className="sm-keuze sm-online" onClick={onOnline} disabled={!online}>
        <span className="sm-keuze-icoon">🌍</span><b>Online met een vriendje</b><small>{online ? "Ook als je vriendje ver weg woont" : "Alleen met internet"}</small>
      </button>
    </div>
    <div className="card" style={{ marginTop: "1.2rem" }}>
      <strong>Zo speel je</strong>
      <ul className="nm-regels">{info.regels.map((r) => <li key={r}>{r}</li>)}</ul>
    </div>
  </div>;

  const namen: [string, string] = stand === "vogel" ? ["Jij", "Uil"] : [`Speler ${SPELER_NAAM_KLEUR[0]}`, `Speler ${SPELER_NAAM_KLEUR[1]}`];
  const tekst = u.klaar ? "" : vogelBeurt ? "De Uil denkt na…" : stand === "samen" ? `${namen[beurt]} is aan de beurt.` : "Jij bent aan de beurt!";
  return <div className="sm-spel">
    <SpelKop id={spel} titel={info.naam} niveau={stand === "vogel" ? level : undefined}
      links={<button className="nest-terug sm-terug" onClick={() => setStand("kies")}>←</button>} />
    <Spelers spel={spel} namen={namen} beurt={beurt} klaar={u.klaar} staat={staat} />
    {tekst && <SpelUitleg voorlezen={() => speak(tekst, "nl")}>{tekst}</SpelUitleg>}
    <Bord spel={spel} staat={stand === "vogel" ? R.zicht(staat, 0) : staat} ik={stand === "vogel" ? 0 : beurt}
      magZetten={!u.klaar && !vogelBeurt} onZet={zet} />
    {u.klaar && <SpelKlaar compact geluid={u.winnaar !== 1 || stand === "samen"} rustig={stand === "vogel" && u.winnaar === 1}
      titel={u.winnaar === null ? "Gelijkspel!" : stand === "vogel" ? (u.winnaar === 0 ? "Jij wint!" : "De Uil wint deze keer.") : `${namen[u.winnaar]} wint!`}
      knoppen={<>
        <button className="opnieuw" onClick={opnieuw}>Nog een keer</button>
        <button className="secondary" onClick={onSluit}>Sluiten</button>
      </>} />}
  </div>;
}

// ---------------------------------------------------------------
// Online: overzicht, uitnodigen en klassement
// ---------------------------------------------------------------
export function SamenSpelen({ memberId, band, taal, preview, startSpel, onSluit }: {
  memberId?: string; band: Groep; taal: string; preview?: boolean; startSpel?: SamenSpelId; onSluit: () => void;
}) {
  const online = useOnline();
  const { partijen, laad } = useSamenPartijen(memberId, online && !preview);
  const [tab, setTab] = useState<"spelen" | "klassement">("spelen");
  const [ik, setIk] = useState<(Bijnaam & { openbaar: boolean; land: string | null }) | null>(null);
  const [tegen, setTegen] = useState<Tegenstander[] | null>(null);
  const [kiesTegen, setKiesTegen] = useState<Tegenstander | null>(null);
  const [open, setOpen] = useState<PartijRij | null>(null);
  const [bijnaamKiezen, setBijnaamKiezen] = useState(false);
  const [fout, setFout] = useState("");
  const [bezig, setBezig] = useState(false);

  useEffect(() => {
    if (!memberId || !online || preview) return;
    supabase.rpc("samen_ik", { p_member: memberId }).then(({ data }) => setIk(data as typeof ik));
    supabase.rpc("samen_tegenstanders", { p_member: memberId }).then(({ data }) => setTegen((data as Tegenstander[]) ?? []));
  }, [memberId, online, preview]);

  if (preview) return <Kader onSluit={onSluit}><p>Samen spelen werkt als je kind zelf is ingelogd op de tablet. Bij meekijken kun je het niet uitproberen.</p></Kader>;
  if (!online) return <Kader onSluit={onSluit}><SpelUitleg>Online spelen kan alleen met internet. Tegen de Uil spelen kan altijd!</SpelUitleg></Kader>;

  if (open) {
    const rij = open;
    return <OnlineSpel partijId={rij.id} spel={rij.spel} memberId={memberId!} taal={taal}
      tegen={{ naam: tegenNaam(rij, taal), icoon: tegenIcoon(rij) }}
      onTerug={() => { setOpen(null); laad(); }}
      onNogEens={async () => {
        try {
          const a = await samenActie({ actie: "nieuw", ik: memberId, tegen: rij.tegen_id, spel: rij.spel, groep: band });
          setOpen({ ...rij, id: a.partij.id, status: a.partij.status, ik: 0, versie: a.partij.versie });
        } catch (e) { setFout((e as Error).message); setOpen(null); }
      }} />;
  }

  async function nieuw(t: Tegenstander, spel: SamenSpelId) {
    setBezig(true); setFout("");
    try {
      const a = await samenActie({ actie: "nieuw", ik: memberId, tegen: t.member_id, spel, groep: band });
      setKiesTegen(null);
      setOpen({
        id: a.partij.id, spel, groep: band, status: a.partij.status, beurt: a.partij.beurt, winnaar: null, versie: a.partij.versie,
        updated_at: a.partij.updated_at, ik: 0, punten: 0, tegen_id: t.member_id, tegen_naam: t.naam, tegen_avatar: t.avatar,
        tegen_a: t.bijnaam_a, tegen_b: t.bijnaam_b, tegen_nummer: t.nummer, bijnaam_a: null, bijnaam_b: null, nummer: null,
      });
    } catch (e) { setFout((e as Error).message); }
    setBezig(false);
  }

  async function antwoord(p: PartijRij, ja: boolean) {
    try {
      await samenActie({ actie: "antwoord", ik: memberId, partij: p.id, ja });
      if (ja) setOpen({ ...p, status: "bezig" }); else laad();
    } catch (e) { setFout((e as Error).message); }
  }

  const uitnodigingen = (partijen ?? []).filter((p) => p.status === "uitnodiging" && p.ik === 1);
  const lopend = (partijen ?? []).filter((p) => p.status === "bezig" || (p.status === "uitnodiging" && p.ik === 0));
  const klaar = (partijen ?? []).filter((p) => !["bezig", "uitnodiging"].includes(p.status)).slice(0, 8);

  return <div className="sm-hub">
    <SpelKop id="samen" titel="Samen spelen" links={<button className="nest-terug sm-terug" onClick={onSluit}>←</button>} />
    {ik && <div className="sm-ik">
      <span className="sm-ik-icoon">{bijnaamIcoon(ik)}</span>
      <span>Je speelnaam: <b>{bijnaamTekst(ik, taal)}</b><small>Andere kinderen zien alleen deze naam.</small></span>
      <button className="secondary" onClick={() => setBijnaamKiezen(!bijnaamKiezen)}>Andere naam</button>
    </div>}
    {bijnaamKiezen && ik && memberId && <BijnaamKiezer huidig={ik} taal={taal} onKies={async (a, b) => {
      await supabase.rpc("samen_bijnaam", { p_member: memberId, p_a: a, p_b: b });
      setIk({ ...ik, bijnaam_a: a, bijnaam_b: b }); setBijnaamKiezen(false);
    }} />}

    <div className="row sm-tabs" role="tablist">
      <button className={`chip nm-groot ${tab === "spelen" ? "on" : ""}`} onClick={() => setTab("spelen")}>🎲 Spelen</button>
      <button className={`chip nm-groot ${tab === "klassement" ? "on" : ""}`} onClick={() => setTab("klassement")}>🏆 Klassement</button>
    </div>
    {fout && <div className="error">{fout}</div>}

    {tab === "klassement" && memberId && <KlassementView memberId={memberId} taal={taal} land={ik?.land ?? null} />}

    {tab === "spelen" && <>
      {uitnodigingen.map((p) => (
        <div key={p.id} className="card sm-uitnodiging">
          <span className="sm-groot-icoon">{tegenIcoon(p)}</span>
          <div><b>{tegenNaam(p, taal)}</b> wil {SAMEN_INFO[p.spel].naam} met je spelen!</div>
          <div className="row">
            <button className="terra" onClick={() => antwoord(p, true)}>Ja, spelen!</button>
            <button className="secondary" onClick={() => antwoord(p, false)}>Nu niet</button>
          </div>
        </div>
      ))}

      {lopend.length > 0 && <>
        <h2>Jullie spellen</h2>
        <div className="sm-lijst">
          {lopend.map((p) => {
            const jij = p.status === "bezig" && p.beurt === p.ik;
            return <button key={p.id} className={`sm-rij ${jij ? "jouw-beurt" : ""}`} onClick={() => setOpen(p)}>
              <span className="sm-groot-icoon">{tegenIcoon(p)}</span>
              <span><b>{SAMEN_INFO[p.spel].naam}</b> met {tegenNaam(p, taal)}<small>
                {p.status === "uitnodiging" ? "Wachten tot je vriendje meedoet…" : jij ? "Jij bent aan de beurt!" : "Je vriendje is aan de beurt"}</small></span>
              {jij && <span className="tile-bolletje">!</span>}
            </button>;
          })}
        </div>
      </>}

      <h2>Nieuw spel</h2>
      {tegen === null ? <p className="muted">Even kijken…</p> : tegen.length === 0 ? <SpelUitleg voorlezen={() => speak("Vraag papa of mama om een vriendje toe te voegen.", "nl")}>
        Nog niemand om mee te spelen. Vraag papa of mama om een vriendje toe te voegen!
      </SpelUitleg> : !kiesTegen ? <>
        <p className="muted">Met wie wil je spelen?</p>
        <div className="sm-tegen">
          {tegen.map((t) => (
            <button key={t.member_id} className="sm-tegen-knop" onClick={() => setKiesTegen(t)}>
              <span className="sm-groot-icoon">{t.avatar ?? bijnaamIcoon(t)}</span>
              <b>{tegenNaam(t, taal)}</b>
              {t.naam && t.soort === "vriend" && <small>{bijnaamTekst(t, taal)}</small>}
            </button>
          ))}
        </div>
      </> : <>
        <p>Welk spel speel je met <b>{tegenNaam(kiesTegen, taal)}</b>? <button className="secondary" onClick={() => setKiesTegen(null)}>Iemand anders</button></p>
        <div className="vaktegels">
          {ALLE.filter((s) => s !== "drie" || band === "3-5" || band === "6-7").map((s, n) => (
            <VakTegel key={s} nr={n} {...vakStijl(s)} titel={SAMEN_INFO[s].naam} onClick={() => !bezig && nieuw(kiesTegen, s)}
              nieuw={s === startSpel} />
          ))}
        </div>
      </>}

      {klaar.length > 0 && <>
        <h2>Laatst gespeeld</h2>
        <div className="sm-lijst">
          {klaar.map((p) => (
            <button key={p.id} className="sm-rij sm-oud" onClick={() => setOpen(p)}>
              <span className="sm-groot-icoon">{tegenIcoon(p)}</span>
              <span><b>{SAMEN_INFO[p.spel].naam}</b> met {tegenNaam(p, taal)}<small>{uitslagTekst(p)}</small></span>
              {p.tegen_reactie && <span className="sm-emo-klein" title="Van je vriendje">{emoticonTeken(p.tegen_reactie)}</span>}
              {p.punten > 0 && <span className="sm-punten">+{p.punten}</span>}
            </button>
          ))}
        </div>
      </>}
    </>}
  </div>;
}

function uitslagTekst(p: { status: string; winnaar: Speler | null; ik: Speler }): string {
  switch (p.status) {
    case "klaar": return p.winnaar === null ? "Gelijkspel" : p.winnaar === p.ik ? "Jij won! 🎉" : "Je vriendje won";
    case "opgegeven": return p.winnaar === p.ik ? "Je vriendje stopte. Jij wint!" : "Je bent gestopt";
    case "geweigerd": return "Je vriendje wilde nu niet";
    case "verlopen": return "Niemand deed meer een zet";
    case "gestopt": return "Gestopt door papa of mama";
    default: return "";
  }
}

function Kader({ children, onSluit }: { children: React.ReactNode; onSluit: () => void }) {
  return <div className="sm-hub">
    <SpelKop id="samen" titel="Samen spelen" links={<button className="nest-terug sm-terug" onClick={onSluit}>←</button>} />
    {children}
  </div>;
}

function BijnaamKiezer({ huidig, taal, onKies }: { huidig: Bijnaam; taal: string; onKies: (a: string, b: string) => void }) {
  const [a, setA] = useState(huidig.bijnaam_a ?? "snel");
  const [b, setB] = useState(huidig.bijnaam_b ?? "uil");
  const t = (["nl", "es", "en"].includes(taal) ? taal : "nl") as "nl";
  return <div className="card sm-bijnaam">
    <div className="sm-bijnaam-voorbeeld">{DIEREN[b]?.icoon} <b>{bijnaamTekst({ bijnaam_a: a, bijnaam_b: b, nummer: huidig.nummer }, taal)}</b></div>
    <div className="sm-chips">{Object.entries(DIEREN).map(([k, d]) => (
      <button key={k} className={`chip ${k === b ? "on" : ""}`} onClick={() => setB(k)}>{d.icoon} {d[t]}</button>
    ))}</div>
    <div className="sm-chips">{Object.entries(BIJVOEGLIJK).map(([k, w]) => (
      <button key={k} className={`chip ${k === a ? "on" : ""}`} onClick={() => setA(k)}>{w[t]}</button>
    ))}</div>
    <button className="terra" onClick={() => onKies(a, b)}>Deze wil ik!</button>
  </div>;
}

function KlassementView({ memberId, taal, land }: { memberId: string; taal: string; land: string | null }) {
  const [bereik, setBereik] = useState<"vrienden" | "land">("vrienden");
  const [week, setWeek] = useState(true);
  const [spel, setSpel] = useState<SamenSpelId | null>(null);
  const [k, setK] = useState<Klassement | null>(null);
  useEffect(() => {
    setK(null);
    supabase.rpc("samen_klassement", { p_member: memberId, p_bereik: bereik, p_spel: spel, p_week: week, p_land: null })
      .then(({ data }) => setK(data as Klassement));
  }, [memberId, bereik, week, spel]);
  const l = landInfo(k?.land ?? land);
  return <div className="sm-klassement">
    <div className="row">
      <button className={`chip ${bereik === "vrienden" ? "on" : ""}`} onClick={() => setBereik("vrienden")}>👫 Vriendjes</button>
      <button className={`chip ${bereik === "land" ? "on" : ""}`} onClick={() => setBereik("land")}>{l.vlag} {l.naam}</button>
      <span style={{ flex: 1 }} />
      <button className={`chip ${week ? "on" : ""}`} onClick={() => setWeek(true)}>Deze week</button>
      <button className={`chip ${!week ? "on" : ""}`} onClick={() => setWeek(false)}>Altijd</button>
    </div>
    <div className="row sm-chips">
      <button className={`chip ${spel === null ? "on" : ""}`} onClick={() => setSpel(null)}>Alle spellen</button>
      {ALLE.map((s) => <button key={s} className={`chip ${spel === s ? "on" : ""}`} onClick={() => setSpel(s)}>{SAMEN_INFO[s].naam}</button>)}
    </div>
    <p className="muted">Winnen = 3 punten, gelijk = 2, meedoen = 1.</p>
    {k === null ? <p className="muted">Even kijken…</p> : <>
      {k.bereik === "land" && !k.doe_mee && <SpelUitleg voorlezen={() => speak("Wil je ook in het klassement? Vraag papa of mama om het aan te zetten.", "nl")}>
        Wil jij ook in het klassement van {l.naam}? Vraag papa of mama om het aan te zetten!
      </SpelUitleg>}
      {k.rijen.length === 0 ? <p className="muted">Nog niemand heeft punten. Speel een spel en sta bovenaan!</p> :
        <ol className="sm-stand">
          {k.rijen.map((r, i) => (
            <li key={i} className={r.ik ? "ik" : ""}>
              <span className="sm-plek">{r.plek ?? i + 1}</span>
              <span className="sm-groot-icoon">{r.avatar ?? bijnaamIcoon(r)}</span>
              <span className="sm-naam">{r.ik ? `Jij (${bijnaamTekst(r, taal)})` : r.naam ?? bijnaamTekst(r, taal)}</span>
              <b>{r.punten}</b>
            </li>
          ))}
        </ol>}
      {k.bereik === "land" && <p className="muted">In het klassement van {l.naam} staan alleen kinderen van jouw leeftijd, met hun speelnaam.</p>}
    </>}
  </div>;
}

// ---------------------------------------------------------------
// Eén online partij
// ---------------------------------------------------------------
export function OnlineSpel({ partijId, spel, memberId, taal, tegen, onTerug, onNogEens }: {
  partijId: string; spel: SamenSpelId; memberId: string; taal: string; tegen: { naam: string; icoon: string };
  onTerug: () => void; onNogEens: () => void;
}) {
  const { data, fout, doe } = usePartij(partijId, memberId);
  const [bezig, setBezig] = useState(false);
  const [stoppen, setStoppen] = useState(false);
  const info = SAMEN_INFO[spel];
  const zet = async (z: Zet) => { setBezig(true); await doe({ actie: "zet", zet: z, versie: data?.partij.versie }); setBezig(false); };
  const p = data?.partij;
  const ik = data?.ik ?? 0;
  const namen = useMemo<[string, string]>(() => (ik === 0 ? ["Jij", tegen.naam] : [tegen.naam, "Jij"]), [ik, tegen.naam]);
  void taal;

  if (!data || !p) return <div className="sm-spel"><SpelKop id={spel} titel={info.naam} links={<button className="nest-terug sm-terug" onClick={onTerug}>←</button>} />
    {fout ? <div className="error">{fout}</div> : <p className="muted">Even laden…</p>}</div>;

  const klaar = !["uitnodiging", "bezig"].includes(p.status);
  const mijnBeurt = p.status === "bezig" && p.beurt === ik;
  let tekst = "";
  if (p.status === "uitnodiging") tekst = ik === 0 ? `Wachten tot ${tegen.naam} meedoet…` : `${tegen.naam} wil met je spelen!`;
  else if (p.status === "bezig") tekst = mijnBeurt ? "Jij bent aan de beurt!" : `${tegen.naam} is aan de beurt…`;
  const winnaarIk = p.winnaar === ik;
  const punten = ik === 0 ? p.punten_a : p.punten_b;
  // Zeezoeker: bootjes schudden mag al tijdens het wachten.
  const zeeWacht = spel === "zee" && p.status === "uitnodiging";

  return <div className="sm-spel">
    <SpelKop id={spel} titel={info.naam} links={<button className="nest-terug sm-terug" onClick={onTerug}>←</button>}
      rechts={<span className="sm-tegen-kop">{tegen.icoon}</span>} />
    <Spelers spel={spel} namen={namen} beurt={p.beurt} klaar={klaar} staat={data.staat} />
    {tekst && <SpelUitleg stemming={mijnBeurt ? "zwaai" : "rustig"}>{tekst}</SpelUitleg>}
    {p.status === "uitnodiging" && ik === 1 && <div className="row" style={{ justifyContent: "center", marginBottom: ".8rem" }}>
      <button className="terra nm-groot" onClick={() => doe({ actie: "antwoord", ja: true })}>Ja, spelen!</button>
      <button className="secondary nm-groot" onClick={() => { doe({ actie: "antwoord", ja: false }); onTerug(); }}>Nu niet</button>
    </div>}
    {fout && <div className="error">{fout}</div>}
    <div className={bezig ? "sm-wacht" : ""}>
      <Bord spel={spel} staat={data.staat} ik={ik} magZetten={mijnBeurt && !bezig}
        onZet={(z) => { if (mijnBeurt || (zeeWacht && "schud" in z)) zet(z); }} />
    </div>
    {klaar && <SpelKlaar compact geluid={winnaarIk || p.winnaar === null} rustig={!(winnaarIk || (p.status === "klaar" && p.winnaar === null))}
      titel={p.status === "klaar" ? (p.winnaar === null ? "Gelijkspel!" : winnaarIk ? "Jij wint!" : `${tegen.naam} wint!`) : uitslagTekst({ status: p.status, winnaar: p.winnaar, ik })}
      knoppen={<>
        {["klaar", "opgegeven"].includes(p.status) && <button className="opnieuw" onClick={onNogEens}>Nog een keer</button>}
        <button className="secondary" onClick={onTerug}>Terug</button>
      </>}>
      {punten > 0 && <span>+{punten} {punten === 1 ? "punt" : "punten"} voor het klassement</span>}
    </SpelKlaar>}
    {["klaar", "opgegeven"].includes(p.status) && <div className="sm-emo">
      {(ik === 0 ? p.reactie_b : p.reactie_a) && <div className="sm-emo-van"><span className="sm-emo-groot">{emoticonTeken(ik === 0 ? p.reactie_b : p.reactie_a)}</span> van {tegen.naam}</div>}
      <div className="sm-emo-vraag">Stuur {tegen.naam} een plaatje:</div>
      <div className="sm-emo-knoppen">
        {EMOTICONS.map((e) => {
          const gekozen = (ik === 0 ? p.reactie_a : p.reactie_b) === e.id;
          return <button key={e.id} className={`sm-emo-knop ${gekozen ? "on" : ""}`} aria-label={e.naam} aria-pressed={gekozen}
            onClick={() => doe({ actie: "reactie", emoticon: e.id })}>{e.teken}</button>;
        })}
      </div>
    </div>}
    {!klaar && <div className="sm-onder">
      {!stoppen ? <button className="secondary" onClick={() => setStoppen(true)}>Stoppen</button> : <>
        <span>Echt stoppen? {p.status === "bezig" ? "Dan wint je vriendje." : ""}</span>
        <button className="terra" onClick={async () => { await doe({ actie: "opgeven" }); setStoppen(false); }}>Ja, stoppen</button>
        <button className="secondary" onClick={() => setStoppen(false)}>Nee, verder spelen</button>
      </>}
    </div>}
  </div>;
}
