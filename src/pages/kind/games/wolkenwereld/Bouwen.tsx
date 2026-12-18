import { useEffect, useRef, useState } from "react";
import { SpelKop } from "../../../../huisstijl/Spel";
import Nesto from "../../../../huisstijl/Nesto";
import { geluid } from "../actie/basis";
import { Bouwplaats, type BouwMelding, type Gereedschap } from "./bouw";
import { BOUW_KLEUREN, MAX, beginWereld, bewaarWereld, bijwerken, gezinWerelden, gooiWeg, mijnWerelden, nieuwId, type BouwSoort, type Bouwsel, type EigenWereld } from "./eigen";
import type { Pop } from "./figuren3d";
import { MuziekKnop } from "./MuziekKnop";

// De schermen van "Zelf bouwen": de lijst met je eigen werelden en die van je gezin, en de bouwplaats zelf.
// Delen kan alleen binnen het eigen gezin. Er is geen chat en niemand van buiten het gezin ziet iets.

type T = (k: string, w?: Record<string, string | number>) => string;
const hex = (k: number) => `#${k.toString(16).padStart(6, "0")}`;
const ICOON: Record<Exclude<BouwSoort, "blok">, string> = { veer: "⏫", lava: "🔥", vlag: "🚩", ster: "⭐", munt: "🪙", boom: "🌳", start: "🧍" };

export function BouwLijst({ t, g, memberId, familyId, zeg, onNieuw, onBouw, onSpeel, onTerug }: {
  t: T; g: number; memberId?: string; familyId?: string; zeg: (s: string) => void;
  onNieuw: () => void; onBouw: (w: EigenWereld) => void; onSpeel: (w: EigenWereld, vanMij: boolean) => void; onTerug: () => void;
}) {
  const [mijn, setMijn] = useState(() => mijnWerelden(memberId));
  const [gezin, setGezin] = useState(() => gezinWerelden(memberId));
  const [weg, setWeg] = useState<string | null>(null);
  const uitleg = t(g === 0 ? "bouw.uitleg.klein" : "bouw.uitleg");
  useEffect(() => {
    zeg(uitleg);
    let weg = false;
    bijwerken(memberId, familyId).then((r) => { if (r && !weg) { setMijn(r.mijn); setGezin(r.gezin); } }, () => {});
    return () => { weg = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const delen = async (w: EigenWereld) => {
    const nu = { ...w, gedeeld: !w.gedeeld };
    await bewaarWereld(memberId, familyId, nu).catch(() => {});
    setMijn(mijnWerelden(memberId));
    zeg(t(nu.gedeeld ? "bouw.gedeeld" : "bouw.niet-gedeeld"));
  };
  const gooi = async (id: string) => {
    setWeg(null);
    await gooiWeg(memberId, familyId, id).catch(() => {});
    setMijn(mijnWerelden(memberId));
  };

  return (
    <div className="ww">
      <SpelKop id="wolkenwereld" titel={t("modus.bouwen")} links={<button className="ww-terug" onClick={onTerug} aria-label={t("ander-avontuur")}>◀</button>}
        rechts={<MuziekKnop t={t} />} />
      <div className="ww-lucht">
      <div className="ww-nesto" onClick={() => zeg(uitleg)} role="button">
        <Nesto size={56} stemming="zwaai" /><span className="ww-ballon">{uitleg}</span>
      </div>
      <button className="ww-avontuur ww-bouwen ww-nieuw" onClick={onNieuw}>
        <span className="ww-icoon" aria-hidden="true">+</span>
        <span className="ww-naam"><b>{t("bouw.nieuw")}</b></span>
      </button>
      {mijn.length > 0 && <h3 className="ww-kopje">{t("bouw.mijn")}</h3>}
      <div className="ww-werelden">
        {mijn.map((w) => (
          <div key={w.id} className="ww-wereld">
            <WereldPlaatje items={w.data} />
            <b className="ww-wnaam">{w.naam}</b>
            <div className="ww-wknoppen">
              <button className="ww-knop terra" onClick={() => onSpeel(w, true)} aria-label={t("bouw.spelen")}>▶ {g > 0 && t("bouw.spelen")}</button>
              <button className="ww-knop" onClick={() => onBouw(w)} aria-label={t("bouw.verder-bouwen")}>🔨 {g > 0 && t("bouw.verder-bouwen")}</button>
              {familyId && <button className={`ww-knop ww-deel ${w.gedeeld ? "aan" : ""}`} onClick={() => void delen(w)} aria-pressed={w.gedeeld}
                aria-label={t(w.gedeeld ? "bouw.gedeeld" : "bouw.niet-gedeeld")}>{w.gedeeld ? "👨‍👩‍👧" : "🔒"} {g > 0 && t(w.gedeeld ? "bouw.gedeeld.kort" : "bouw.niet-gedeeld.kort")}</button>}
              {weg === w.id
                ? <span className="ww-zeker"><span>{t("bouw.verwijderen-zeker")}</span>
                    <button className="ww-knop terra" onClick={() => void gooi(w.id)} aria-label={t("bouw.verwijderen")}>✓</button>
                    <button className="ww-knop" onClick={() => setWeg(null)} aria-label={t("bouw.terug")}>✗</button></span>
                : <button className="ww-knop" onClick={() => { setWeg(w.id); zeg(t("bouw.verwijderen-zeker")); }} aria-label={t("bouw.verwijderen")}>🗑</button>}
            </div>
          </div>
        ))}
      </div>
      {familyId && <>
        <h3 className="ww-kopje">{t("bouw.gezin")}</h3>
        {gezin.length === 0 && <p className="ww-leeg">{t("bouw.gezin.leeg")}</p>}
        <div className="ww-werelden">
          {gezin.map((w) => (
            <div key={w.id} className="ww-wereld">
              <WereldPlaatje items={w.data} />
              <b className="ww-wnaam">{w.naam}</b>
              <small>{t("bouw.van", { naam: w.makerNaam ?? "" })}</small>
              <div className="ww-wknoppen">
                <button className="ww-knop terra" onClick={() => onSpeel(w, false)} aria-label={t("bouw.spelen")}>▶ {t("bouw.spelen")}</button>
              </div>
            </div>
          ))}
        </div>
      </>}
      </div>
    </div>
  );
}

// Een klein plaatje van bovenaf, zodat ook wie nog niet leest zijn eigen wereld herkent.
function WereldPlaatje({ items }: { items: Bouwsel[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const ctx = c.getContext("2d"); if (!ctx) return;
    const n = 17, s = c.width / n;
    ctx.fillStyle = "#a9d0f0"; ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = "#7cc96a"; ctx.fillRect(3 * s, 3 * s, 11 * s, 11 * s);
    const kleur = (i: Bouwsel) => i.t === "blok" ? hex(BOUW_KLEUREN[i.k ?? 0] ?? 0x3d8fd1) : i.t === "lava" ? "#ff6a2a" : i.t === "ster" ? "#efc56b"
      : i.t === "vlag" ? "#ffffff" : i.t === "veer" ? "#e0383e" : i.t === "boom" ? "#2b8253" : i.t === "munt" ? "#d9a441" : "#163a5b";
    for (const i of [...items].sort((a, b) => a.y - b.y)) {
      ctx.fillStyle = kleur(i);
      const klein = i.t === "munt" || i.t === "boom" || i.t === "start";
      const x = (i.x + 8) * s, y = (i.z + 8) * s;
      if (klein) { ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, s * 0.32, 0, Math.PI * 2); ctx.fill(); }
      else ctx.fillRect(x + 0.5, y + 0.5, s - 1, s - 1);
    }
  }, [items]);
  return <canvas ref={ref} width={136} height={136} className="ww-plaatje" aria-hidden="true" />;
}

export function BouwScherm({ t, g, pop, wereld, memberId, familyId, zeg, onSpeel, onTerug }: {
  t: T; g: number; pop: Pop; wereld: EigenWereld | null; memberId?: string; familyId?: string; zeg: (s: string) => void;
  onSpeel: (w: EigenWereld) => void; onTerug: () => void;
}) {
  const klein = g === 0;
  const [w, setW] = useState<EigenWereld>(() => wereld ?? {
    id: nieuwId(), naam: t("bouw.naam.standaard", { n: mijnWerelden(memberId).length + 1 }), data: beginWereld(), gedeeld: !!familyId,
    bijgewerkt: new Date().toISOString(),
  });
  const doek = useRef<HTMLCanvasElement>(null);
  const plaats = useRef<Bouwplaats | null>(null);
  const [gr, setGr] = useState<Gereedschap>({ t: "blok", k: 0 });
  const [kanTerug, setKanTerug] = useState(false);
  const [aantal, setAantal] = useState(w.data.length);
  const [ballon, setBallon] = useState<string | null>(null);
  const [leegZeker, setLeegZeker] = useState(false);
  const [geen3d, setGeen3d] = useState(false);
  const ballonTimer = useRef(0);
  const bewaarTimer = useRef(0);
  const laatste = useRef(w);
  laatste.current = w;

  const toon = (s: string) => {
    setBallon(s); window.clearTimeout(ballonTimer.current);
    ballonTimer.current = window.setTimeout(() => setBallon(null), 2400);
    zeg(s);
  };
  const bewaar = (nu: EigenWereld) => { window.clearTimeout(bewaarTimer.current); return bewaarWereld(memberId, familyId, nu).catch(() => {}); };

  useEffect(() => {
    try {
      const verander = (items: Bouwsel[], terug: boolean) => {
        setKanTerug(terug); setAantal(items.length);
        setW((x) => ({ ...x, data: items }));
        // steeds even bewaren, zodat er nooit iets kwijtraakt
        window.clearTimeout(bewaarTimer.current);
        bewaarTimer.current = window.setTimeout(() => void bewaar(laatste.current), 1500);
      };
      const melding = (m: BouwMelding) => {
        if (m === "neer") geluid.plof();
        else if (m === "weg") geluid.tik();
        else { geluid.oei(); toon(t(`bouw.${m}`)); }
      };
      plaats.current = new Bouwplaats(doek.current!, w.data, pop, { verander, melding });
      if (import.meta.env.DEV) (window as unknown as { __bouwplaats: unknown }).__bouwplaats = plaats.current; // alleen voor testen
    } catch { setGeen3d(true); }
    window.setTimeout(() => toon(t(klein ? "bouw.uitleg.klein" : "bouw.tik")), 500);
    return () => { plaats.current?.stop(); plaats.current = null; window.clearTimeout(bewaarTimer.current); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const kies = (x: Gereedschap) => {
    setGr(x); if (plaats.current) plaats.current.gereedschap = x;
    geluid.tik();
    zeg(t(x === "weg" ? "bouw.weg" : `bouw.${x.t}`));
  };
  const zelfde = (x: Gereedschap) => (x === "weg" || gr === "weg" ? x === gr : x.t === gr.t && (x.k ?? 0) === (gr.k ?? 0));

  const kleuren = klein ? BOUW_KLEUREN.slice(0, 4) : BOUW_KLEUREN;
  const dingen: Exclude<BouwSoort, "blok">[] = klein ? ["boom", "munt", "ster"] : ["veer", "lava", "vlag", "ster", "munt", "boom", "start"];

  return (
    <div className="ww">
      <SpelKop id="wolkenwereld" titel={t("modus.bouwen")}
        links={<button className="ww-terug" onClick={async () => { await bewaar(w); onTerug(); }} aria-label={t("bouw.terug")}>◀</button>}
        rechts={<>{!klein && <input className="ww-naamveld" value={w.naam} maxLength={40} aria-label={t("bouw.naam")}
          onChange={(e) => setW((x) => ({ ...x, naam: e.target.value }))} onBlur={() => void bewaar({ ...w, naam: w.naam.trim() || t("bouw.naam.standaard", { n: 1 }) })} />}<MuziekKnop t={t} /></>} />
      <div className="ww-veld ww-bouwveld">
        <canvas ref={doek} className="ww-doek ww-bouwdoek" aria-label={t("modus.bouwen")} />
        {geen3d && <div className="ww-geen3d">{t("geen-3d")}</div>}
        {ballon && <div className="ww-zegt"><Nesto size={44} stemming="blij" /><span>{ballon}</span></div>}
        {!klein && <div className="ww-hud"><span>🧱 {aantal}/{MAX}</span></div>}
        <div className="ww-bouwzij">
          <button className="ww-rond" onClick={() => plaats.current?.terug()} disabled={!kanTerug} aria-label={t("bouw.ongedaan")}>↶</button>
          <button className="ww-rond" onClick={() => plaats.current?.zoom(0.8)} aria-label={t("bouw.inzoomen")}>＋</button>
          <button className="ww-rond" onClick={() => plaats.current?.zoom(1.25)} aria-label={t("bouw.uitzoomen")}>－</button>
          {!klein && (leegZeker
            ? <><button className="ww-rond terra" onClick={() => { plaats.current?.leeg(); setLeegZeker(false); }} aria-label={t("bouw.leeg")}>✓</button>
                <button className="ww-rond" onClick={() => setLeegZeker(false)} aria-label={t("bouw.terug")}>✗</button></>
            : <button className="ww-rond" onClick={() => { setLeegZeker(true); toon(t("bouw.leeg-zeker")); }} aria-label={t("bouw.leeg")}>🧹</button>)}
        </div>
        <button className="ww-spring ww-speel" onClick={async () => { const nu = { ...w, data: plaats.current?.lijst() ?? w.data }; await bewaar(nu); onSpeel(nu); }}
          aria-label={t("bouw.spelen")}>
          <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M14 8l26 16-26 16z" fill="currentColor" /></svg>
          <span>{t("bouw.spelen")}</span>
        </button>
      </div>
      <div className={`ww-gereedschap ${klein ? "klein" : ""}`} role="toolbar" aria-label={t("modus.bouwen")}>
        {kleuren.map((k, i) => (
          <button key={`k${i}`} className={`ww-ding ${zelfde({ t: "blok", k: i }) ? "aan" : ""}`} onClick={() => kies({ t: "blok", k: i })}
            aria-label={`${t("bouw.blok")} ${i + 1}`} aria-pressed={zelfde({ t: "blok", k: i })}>
            <span className="ww-blokje" style={{ background: hex(k) }} />
          </button>
        ))}
        {dingen.map((d) => (
          <button key={d} className={`ww-ding ${zelfde({ t: d }) ? "aan" : ""}`} onClick={() => kies({ t: d })} aria-label={t(`bouw.${d}`)} aria-pressed={zelfde({ t: d })}>
            <span aria-hidden="true">{ICOON[d]}</span>{!klein && <small>{t(`bouw.${d}`)}</small>}
          </button>
        ))}
        <button className={`ww-ding ww-gum ${gr === "weg" ? "aan" : ""}`} onClick={() => kies("weg")} aria-label={t("bouw.weg")} aria-pressed={gr === "weg"}>
          <span aria-hidden="true">🧽</span>{!klein && <small>{t("bouw.weg")}</small>}
        </button>
      </div>
    </div>
  );
}
