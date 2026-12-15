// Feestspel: de minigames. Eigen spelregels, eigen namen en eigen ontwerp (geen namaak van bestaande spellen).
// Elke minigame is een klein object met een vaste vorm: tik(dt) laat de tijd lopen, druk(i) is speler i die
// drukt of kiest, bot(i) is wat een computerspeler (Mila, Teo of Lina) doet en klaar() geeft de uitslag.
// Niveau: g = leeftijdsgroep (0 = 3-5 … 3 = 10-12), niveau 1-5 binnen de groep, skill = hoe goed de computer speelt.
import type { ReactNode } from "react";
import { ui, uiv } from "../../../../lib/taalpakket";
import { K } from "../../../../huisstijl/kleuren";
import { Ballon, Bes, Blaadje, Kuiken, LeegNest, Licht, Mandje, NestToren, Takje, Tak, Uil, Vlag, Vogel, Vorm } from "./tekeningen";

export type Bediening = "knop" | "keuze" | "stuur";
export interface Speler { kleur: string; naam: string; bot: boolean }
export interface Omgeving {
  sp: Speler[]; g: number; niveau: number; skill: number;
  meld: (i: number, goed: boolean) => void; // geluid en knipperen bij iets dat niet door een druk komt (vangen in een mandje)
}
export type BotZet = null | { k?: number } | { stuur: -1 | 0 | 1 };
export interface Uitslag { rang: number[][]; punten?: number[] }
export interface Keuzes { aantal: number; open: boolean; teken: (k: number) => ReactNode; label: (k: number) => string }
export interface Mini {
  bediening: Bediening;
  tik(dt: number): void;
  druk(i: number, k?: number): -1 | 0 | 1;
  stuur?(i: number, r: -1 | 0 | 1): void;
  bot(i: number, dt: number): BotZet;
  klaar(): Uitslag | null;
  teken(): ReactNode;
  keuzes?(): Keuzes;
  gekozen?(i: number): number | null;
}
export interface MiniDef { id: string; past?: (n: number) => boolean; maak: (o: Omgeving) => Mini }

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const alle = (n: number) => Array.from({ length: n }, (_, i) => i);
const kansen = (p: number) => Math.random() < p;

// Spelers in groepjes van hoog naar laag (gelijke waarden = gedeelde plek).
export function rangOp(waarden: number[], spelers = alle(waarden.length), hoogWint = true): number[][] {
  const orde = [...spelers].sort((a, b) => (hoogWint ? waarden[b] - waarden[a] : waarden[a] - waarden[b]));
  const groepen: number[][] = [];
  orde.forEach((p, j) => {
    if (j > 0 && waarden[p] === waarden[orde[j - 1]]) groepen[groepen.length - 1].push(p);
    else groepen.push([p]);
  });
  return groepen;
}

// Een computerspeler die op een eigen tempo tikt (met wat schommeling).
function tikker(o: Omgeving, basis: number, extra: number) {
  const acc = o.sp.map(() => rnd(0, 0.3));
  const tempo = o.sp.map(() => basis + o.skill * extra + rnd(-0.6, 0.6));
  return (i: number, dt: number) => {
    acc[i] += dt;
    if (acc[i] < 1 / tempo[i]) return false;
    acc[i] = rnd(-0.08, 0.05);
    return true;
  };
}

function Banen({ children }: { children: ReactNode }) { return <div className="fe-banen">{children}</div>; }

// ---------------------------------------------------------------------------------------------
// 1. Knoppenrace: tik zo snel je kan, wie eerst bij de vlag is wint.
const race: MiniDef = {
  id: "race",
  maak(o) {
    const doel = 16 + o.g * 6 + o.niveau * 2;
    const pos = o.sp.map(() => 0), fin: number[] = [];
    let na = -1;
    const tik = tikker(o, 3.2, 4);
    return {
      bediening: "knop",
      tik(dt) { if (na >= 0) na += dt; },
      druk(i) {
        if (na >= 0 || pos[i] >= doel) return 0;
        pos[i]++;
        if (pos[i] >= doel) { fin.push(i); na = 0; }
        return 1;
      },
      bot: (i, dt) => (tik(i, dt) ? {} : null),
      klaar() {
        if (na < 0.6) return null;
        const rest = alle(o.sp.length).filter((j) => !fin.includes(j));
        return { rang: [fin, ...rangOp(pos, rest)] };
      },
      teken: () => <Banen>{o.sp.map((s, i) => <div key={i} className="fe-baan">
        <span className="fe-finish"><Vlag size={34} /></span>
        <span className="fe-loper" style={{ left: `calc(${(pos[i] / doel) * 100}% * .84)` }}><Vogel kleur={s.kleur} size={44} /></span>
      </div>)}</Banen>,
    };
  },
};

// 2. Wie is het snelst? Wacht op groen en druk dan meteen. Te vroeg = af.
const reactie: MiniDef = {
  id: "reactie",
  maak(o) {
    let t = 0, groen = false, einde = -1;
    const wacht = rnd(1.8, 4.2), vroeg: number[] = [], tijd: (number | null)[] = o.sp.map(() => null);
    const botWacht = o.sp.map(() => 0.22 + (1 - o.skill) * 0.45 + rnd(0, 0.2));
    const botVroeg = o.sp.map(() => (kansen(0.1 * (1 - o.skill)) ? rnd(0.8, wacht - 0.2) : -1));
    const gedaan = (i: number) => vroeg.includes(i) || tijd[i] !== null;
    return {
      bediening: "knop",
      tik(dt) { t += dt; if (!groen && t >= wacht) groen = true; },
      druk(i) {
        if (gedaan(i)) return 0;
        if (!groen) { vroeg.push(i); return -1; }
        tijd[i] = t - wacht; return 1;
      },
      bot(i) {
        if (gedaan(i)) return null;
        if (!groen) return botVroeg[i] > 0 && t >= botVroeg[i] ? {} : null;
        return t - wacht >= botWacht[i] ? {} : null;
      },
      klaar() {
        const iedereen = o.sp.every((_, i) => gedaan(i));
        if (iedereen && einde < 0) einde = t;
        const af = (einde >= 0 && t - einde > 0.9) || (groen && t > wacht + 3);
        if (!af) return null;
        const snel = alle(o.sp.length).filter((i) => tijd[i] !== null).sort((a, b) => tijd[a]! - tijd[b]!).map((i) => [i]);
        const niets = alle(o.sp.length).filter((i) => !gedaan(i));
        return { rang: [...snel, ...(niets.length ? [niets] : []), ...(vroeg.length ? [vroeg] : [])] };
      },
      teken: () => <div className="fe-midden">
        <div className={`fe-licht ${groen ? "groen" : ""}`}><Licht groen={groen} size={190} /><b>{groen ? ui("ui.kind.games.feest.nu") : ""}</b></div>
        <div className="fe-tijden">{o.sp.map((s, i) => <span key={i} className={`fe-tijd ${vroeg.includes(i) ? "fout" : ""}`}>
          <Vogel kleur={s.kleur} size={34} />
          {vroeg.includes(i) ? ui("ui.kind.games.feest.te_vroeg") : tijd[i] !== null ? (o.g >= 2 ? `${tijd[i]!.toFixed(2)} s` : "✓") : ""}
        </span>)}</div>
      </div>,
    };
  },
};

// 3. Ballon oppompen: tik om je ballon op te blazen. Wie hem het eerst laat knallen, wint.
const ballon: MiniDef = {
  id: "ballon",
  maak(o) {
    const max = 12 + o.g * 4 + o.niveau;
    const n = o.sp.map(() => 0), fin: number[] = [];
    let na = -1;
    const tik = tikker(o, 3, 4);
    return {
      bediening: "knop",
      tik(dt) { if (na >= 0) na += dt; },
      druk(i) { if (na >= 0) return 0; n[i]++; if (n[i] >= max) { fin.push(i); na = 0; } return 1; },
      bot: (i, dt) => (tik(i, dt) ? {} : null),
      klaar() {
        if (na < 0.9) return null;
        return { rang: [fin, ...rangOp(n, alle(o.sp.length).filter((j) => !fin.includes(j)))] };
      },
      teken: () => <div className="fe-ballonnen">{o.sp.map((s, i) => <div key={i} className="fe-bwrap">
        <div className={`fe-ballon ${n[i] >= max ? "knal" : ""}`} style={n[i] >= max ? undefined : { transform: `scale(${0.3 + (n[i] / max) * 0.8})` }}><Ballon kleur={s.kleur} /></div>
        <Vogel kleur={s.kleur} size={40} />
      </div>)}</div>,
    };
  },
};

// 4. Precies op de streep: druk als je bolletje op de gele streep staat.
const streep: MiniDef = {
  id: "streep",
  maak(o) {
    let t = 0;
    const fase = o.sp.map(() => rnd(0, 6)), stil: (number | null)[] = o.sp.map(() => null);
    const snel = 1.3 + o.g * 0.35 + o.niveau * 0.12;
    const fout = o.sp.map(() => rnd(-1, 1) * (0.02 + (1 - o.skill) * 0.14));
    const vanaf = o.sp.map(() => rnd(0.8, 2.5));
    const p = (i: number) => stil[i] ?? (Math.sin(t * snel + fase[i]) + 1) / 2;
    let einde = -1;
    return {
      bediening: "knop",
      tik(dt) {
        t += dt;
        if (einde < 0 && (stil.every((v) => v !== null) || t > 9)) { o.sp.forEach((_, i) => { if (stil[i] === null) stil[i] = p(i); }); einde = t; }
      },
      druk(i) { if (stil[i] !== null || einde >= 0) return 0; stil[i] = p(i); return Math.abs(stil[i]! - 0.5) < 0.06 ? 1 : 0; },
      bot(i) { return stil[i] === null && t > vanaf[i] && Math.abs(p(i) - (0.5 + fout[i])) < 0.015 ? {} : null; },
      klaar() {
        if (einde < 0 || t - einde < 1) return null;
        const af = stil.map((v) => Math.round(Math.abs(v! - 0.5) * 100));
        return { rang: rangOp(af, undefined, false) };
      },
      teken: () => <Banen>{o.sp.map((s, i) => <div key={i} className="fe-baan">
        <span className="fe-streep" />
        <span className={`fe-bol ${stil[i] !== null ? "stil" : ""}`} style={{ left: `calc(${p(i) * 100}% * .88)` }}><Vogel kleur={s.kleur} size={40} /></span>
      </div>)}</Banen>,
    };
  },
};

// 5. Jouw kleur! Druk alleen als jouw kleur in het grote vak staat.
const kleur: MiniDef = {
  id: "kleur",
  maak(o) {
    const doel = o.g === 0 ? 3 : 5;
    const pt = o.sp.map(() => 0);
    let t = 0, wissel = 0, k = -1, sinds = 0, gepakt = new Set<number>();
    const reactie = o.sp.map(() => 0.35 + (1 - o.skill) * 0.5 + rnd(0, 0.2));
    let botFout = new Set<number>();
    const nieuw = () => {
      let n; do n = Math.floor(Math.random() * (o.sp.length + 1)); while (n === k);
      k = n; gepakt = new Set(); sinds = 0; wissel = rnd(0.9, 1.4) + (o.g === 0 ? 0.6 : 0) - o.niveau * 0.05;
      botFout = new Set(o.sp.map((_, i) => i).filter((i) => i !== k && kansen(0.12 * (1 - o.skill))));
    };
    nieuw();
    let einde = -1;
    return {
      bediening: "knop",
      tik(dt) {
        if (einde >= 0) { einde += dt; return; }
        t += dt; sinds += dt; wissel -= dt;
        if (wissel <= 0) nieuw();
        if (t > 40) einde = 0;
      },
      druk(i) {
        if (einde >= 0 || gepakt.has(i)) return 0;
        gepakt.add(i);
        if (k === i) { pt[i]++; if (pt[i] >= doel) einde = 0; return 1; }
        pt[i] = Math.max(0, pt[i] - 1); return -1;
      },
      bot(i) {
        if (gepakt.has(i)) return null;
        if (k === i && sinds > reactie[i]) return {};
        if (botFout.has(i) && sinds > reactie[i] + 0.1) return {};
        return null;
      },
      klaar: () => (einde > 0.7 ? { rang: rangOp(pt) } : null),
      teken: () => <div className="fe-midden">
        <div className="fe-vak" style={{ background: k < o.sp.length ? o.sp[k].kleur : "#fff" }}>
          {k < o.sp.length ? <Vogel kleur="#ffffff" size={110} /> : <LeegNest size={110} />}
        </div>
        <Stand sp={o.sp} pt={pt} doel={doel} />
      </div>,
    };
  },
};

function Stand({ sp, pt, doel }: { sp: Speler[]; pt: number[]; doel?: number }) {
  return <div className="fe-stand">{sp.map((s, i) => <span key={i} style={{ background: s.kleur }}>
    <Vogel kleur="#ffffff" size={26} /><b>{pt[i]}</b>{doel ? <small>/{doel}</small> : null}
  </span>)}</div>;
}

// 6. Pas op, de uil! Pik zaadjes zolang de uil slaapt. Gaat zijn oog open: stilzitten.
const uil: MiniDef = {
  id: "uil",
  maak(o) {
    const doel = 12 + o.g * 4 + o.niveau;
    const zaad = o.sp.map(() => 0);
    let fase: "slaap" | "wiebel" | "wakker" = "slaap", duur = rnd(1.5, 3), inFase = 0;
    const wiebelDuur = [1.0, 0.75, 0.6, 0.5][o.g] - o.niveau * 0.02;
    let gestraft = new Set<number>();
    const botStop = o.sp.map(() => 0);
    const tik = tikker(o, 3, 3.5);
    let einde = -1;
    const zet = (f: typeof fase) => {
      fase = f; inFase = 0;
      duur = f === "slaap" ? rnd(1.4, 3.6) : f === "wiebel" ? wiebelDuur : rnd(1.2, 2.2);
      if (f === "wiebel") o.sp.forEach((_, i) => { botStop[i] = 0.25 + (1 - o.skill) * 0.55 + rnd(0, 0.25); });
      if (f === "wakker") gestraft = new Set();
    };
    return {
      bediening: "knop",
      tik(dt) {
        if (einde >= 0) { einde += dt; return; }
        inFase += dt;
        if (inFase >= duur) zet(fase === "slaap" ? "wiebel" : fase === "wiebel" ? "wakker" : "slaap");
      },
      druk(i) {
        if (einde >= 0) return 0;
        if (fase === "wakker") {
          if (gestraft.has(i)) return 0;
          gestraft.add(i); zaad[i] = Math.max(0, zaad[i] - 3); return -1;
        }
        zaad[i]++;
        if (zaad[i] >= doel) einde = 0;
        return 1;
      },
      bot(i, dt) {
        if (!tik(i, dt)) return null;
        if (fase === "slaap") return {};
        if (fase === "wiebel") return inFase < botStop[i] ? {} : null;
        return null;
      },
      klaar: () => (einde > 0.7 ? { rang: rangOp(zaad) } : null),
      teken: () => <div className="fe-midden">
        <div className={`fe-uilplek ${fase}`}><Uil fase={fase} size={170} /></div>
        <div className="fe-voortgang">{o.sp.map((s, i) => <div key={i} className="fe-balk">
          <Vogel kleur={s.kleur} size={30} /><span><i style={{ width: `${(zaad[i] / doel) * 100}%`, background: s.kleur }} /></span>
        </div>)}</div>
      </div>,
    };
  },
};

// 7. Nestbouwers: tik takjes naar je nest. Het gouden takje is 5 takjes waard, voor wie het eerst tikt.
const nest: MiniDef = {
  id: "nest",
  maak(o) {
    const duur = o.g === 0 ? 12 : 10;
    const takjes = o.sp.map(() => 0);
    let t = 0;
    const goudMomenten = [rnd(2, 4), rnd(5, 7), rnd(7.5, duur - 1)];
    const goudDuur = 1.7 - o.g * 0.25;
    let goud: { tot: number; van: number; door: number | null } | null = null;
    const tik = tikker(o, 3, 3.5);
    const botGoud = o.sp.map(() => 0.3 + (1 - o.skill) * 0.6 + rnd(0, 0.3));
    return {
      bediening: "knop",
      tik(dt) {
        t += dt;
        if (goudMomenten.length && t >= goudMomenten[0]) { goudMomenten.shift(); goud = { van: t, tot: t + goudDuur, door: null }; }
        if (goud && t > goud.tot + 0.6) goud = null;
      },
      druk(i) {
        if (t >= duur) return 0;
        takjes[i]++;
        if (goud && goud.door === null && t <= goud.tot) { goud.door = i; takjes[i] += 5; }
        return 1;
      },
      bot(i, dt) {
        if (t >= duur) return null;
        if (goud && goud.door === null && t <= goud.tot && t - goud.van > botGoud[i]) return {};
        return tik(i, dt) ? {} : null;
      },
      klaar: () => (t >= duur + 0.8 ? { rang: rangOp(takjes) } : null),
      teken: () => {
        const max = Math.max(20, ...takjes);
        return <div className="fe-midden">
          <div className="fe-klok"><i style={{ width: `${Math.max(0, 1 - t / duur) * 100}%` }} /></div>
          <div className={`fe-goud ${goud ? "zie" : ""} ${goud?.door != null ? "weg" : ""}`}>
            <Takje goud size={90} />{goud?.door != null && <Vogel kleur={o.sp[goud.door].kleur} size={36} />}
          </div>
          <div className="fe-nesten">{o.sp.map((s, i) => <div key={i} className="fe-nestkolom">
            <NestToren kleur={s.kleur} takjes={takjes[i]} max={max} /><b style={{ background: s.kleur }}>{takjes[i]}</b>
          </div>)}</div>
        </div>;
      },
    };
  },
};

// 8. Bessenvangers: schuif je mandje en vang de bessen. Rotte bessen niet!
const bessen: MiniDef = {
  id: "bessen",
  maak(o) {
    const duur = 20;
    const val = Math.max(1.4, 2.8 - o.g * 0.35 - o.niveau * 0.1);
    const elke = Math.max(0.45, 0.85 - o.g * 0.08 - o.niveau * 0.03);
    const rotKans = o.g === 0 ? 0.12 : 0.25;
    const x = o.sp.map(() => 0.5), r = o.sp.map(() => 0 as -1 | 0 | 1), pt = o.sp.map(() => 0);
    // Elke baan krijgt precies dezelfde bessen, zodat het eerlijk is.
    const bes: { t: number; x: number; rot: boolean; weg: boolean[] }[] = [];
    let t = 0, volgende = 0.5;
    const denk = o.sp.map(() => 0), doelX = o.sp.map(() => 0.5);
    const BAK = 0.86;
    const y = (b: { t: number }) => (t - b.t) / val;
    return {
      bediening: "stuur",
      tik(dt) {
        t += dt;
        if (t < duur - val && t >= volgende) { bes.push({ t, x: rnd(0.08, 0.92), rot: kansen(rotKans), weg: o.sp.map(() => false) }); volgende = t + elke * rnd(0.8, 1.2); }
        o.sp.forEach((_, i) => { x[i] = Math.min(0.94, Math.max(0.06, x[i] + r[i] * dt * 1.5)); });
        for (const b of bes) {
          const by = y(b);
          if (by < BAK - 0.04 || by > BAK + 0.06) continue;
          o.sp.forEach((_, i) => {
            if (b.weg[i] || Math.abs(b.x - x[i]) > 0.15) return;
            b.weg[i] = true;
            if (b.rot) { pt[i] = Math.max(0, pt[i] - 1); o.meld(i, false); } else { pt[i]++; o.meld(i, true); }
          });
        }
      },
      druk: () => 0,
      stuur(i, rr) { r[i] = rr; },
      bot(i, dt) {
        denk[i] -= dt;
        if (denk[i] <= 0) {
          denk[i] = 0.25 + (1 - o.skill) * 0.45;
          const kan = bes.filter((b) => !b.weg[i] && y(b) < BAK && (!b.rot || kansen(0.15 * (1 - o.skill))))
            .sort((a, b) => y(b) - y(a))[0];
          doelX[i] = kan ? kan.x + rnd(-0.08, 0.08) * (1 - o.skill) : x[i];
        }
        const d = doelX[i] - x[i];
        return { stuur: Math.abs(d) < 0.04 ? 0 : d > 0 ? 1 : -1 };
      },
      klaar: () => (t >= duur ? { rang: rangOp(pt) } : null),
      teken: () => <div className="fe-midden">
        <div className="fe-klok"><i style={{ width: `${Math.max(0, 1 - t / duur) * 100}%` }} /></div>
        <div className="fe-vangbanen">{o.sp.map((s, i) => <div key={i} className="fe-vangbaan">
          {bes.map((b, j) => { const by = y(b); return !b.weg[i] && by <= 1.05 ? <span key={j} className="fe-bes" style={{ left: `${b.x * 100}%`, top: `${by * 100}%` }}><Bes rot={b.rot} size={32} /></span> : null; })}
          <span className="fe-mand" style={{ left: `${x[i] * 100}%`, top: `${BAK * 100}%` }}><Mandje kleur={s.kleur} size={62} /></span>
          <b className="fe-vangpunt" style={{ background: s.kleur }}>{pt[i]}</b>
        </div>)}</div>
      </div>,
    };
  },
};

// 9. Wie zat waar? Het kuiken kruipt in een nestje, de nestjes schuiven. Waar zit het kuiken?
const nesten: MiniDef = {
  id: "nesten",
  maak(o) {
    const k = [3, 3, 4, 5][o.g];
    const wissels = 3 + o.g + o.niveau;
    const wDuur = Math.max(0.28, 0.75 - o.g * 0.1 - o.niveau * 0.05);
    const plek = alle(k); // plek[nest] = vak
    const kuiken = Math.floor(Math.random() * k);
    let fase: "toon" | "dek" | "schuif" | "kies" | "onthul" = "toon", inFase = 0, gedaan = 0;
    let wissel: [number, number] | null = null;
    const keus: (number | null)[] = o.sp.map(() => null), tijd = o.sp.map(() => 99);
    const botTijd = o.sp.map(() => rnd(0.9, 2.6) - o.skill * 0.5);
    const botGoed = o.sp.map(() => kansen(0.45 + o.skill * 0.45));
    let einde = false;
    const nieuweWissel = () => {
      const a = Math.floor(Math.random() * k); let b; do b = Math.floor(Math.random() * k); while (b === a);
      wissel = [plek.indexOf(a), plek.indexOf(b)];
    };
    const vakX = (v: number) => ((v + 0.5) / k) * 100;
    return {
      bediening: "keuze",
      tik(dt) {
        inFase += dt;
        if (fase === "toon" && inFase > 1.8) { fase = "dek"; inFase = 0; }
        else if (fase === "dek" && inFase > 0.7) { fase = "schuif"; inFase = 0; nieuweWissel(); }
        else if (fase === "schuif" && inFase >= wDuur) {
          const [na, nb] = wissel!; [plek[na], plek[nb]] = [plek[nb], plek[na]];
          gedaan++; inFase = 0;
          if (gedaan >= wissels) { fase = "kies"; wissel = null; } else nieuweWissel();
        } else if (fase === "kies" && (keus.every((c) => c !== null) || inFase > 9)) { fase = "onthul"; inFase = 0; }
        else if (fase === "onthul" && inFase > 1.6) einde = true;
      },
      druk(i, v) {
        if (fase !== "kies" || keus[i] !== null || v === undefined) return 0;
        keus[i] = v; tijd[i] = inFase;
        return 0; // goed of fout zie je pas bij het onthullen
      },
      bot(i) {
        if (fase !== "kies" || keus[i] !== null || inFase < botTijd[i]) return null;
        const goed = plek[kuiken];
        if (botGoed[i]) return { k: goed };
        let v; do v = Math.floor(Math.random() * k); while (v === goed && k > 1);
        return { k: v };
      },
      klaar() {
        if (!einde) return null;
        const goed = plek[kuiken];
        const juist = alle(o.sp.length).filter((i) => keus[i] === goed).sort((a, b) => tijd[a] - tijd[b]).map((i) => [i]);
        const mis = alle(o.sp.length).filter((i) => keus[i] !== goed);
        return { rang: [...juist, ...(mis.length ? [mis] : [])] };
      },
      keuzes: () => ({ aantal: k, open: fase === "kies", teken: (v) => <Vorm n={v} size={30} kleur="#fff" />, label: (v) => uiv("ui.kind.games.feest.nest_n", { n: v + 1 }) }),
      gekozen: (i) => keus[i],
      teken: () => <div className="fe-midden">
        <div className="fe-nestrij">
          {plek.map((v, n) => {
            let xx = vakX(v), yy = 0;
            if (wissel && fase === "schuif") {
              const [va, vb] = wissel; const f = Math.min(1, inFase / wDuur); const e = f * f * (3 - 2 * f);
              if (v === va) { xx = vakX(va) + (vakX(vb) - vakX(va)) * e; yy = -Math.sin(f * Math.PI) * 26; }
              if (v === vb) { xx = vakX(vb) + (vakX(va) - vakX(vb)) * e; yy = Math.sin(f * Math.PI) * 26; }
            }
            const open = fase === "toon" || fase === "onthul";
            return <span key={n} className="fe-nestje" style={{ left: `${xx}%`, transform: `translate(-50%, ${yy}px)` }}>
              {open && n === kuiken && <span className="fe-kuiken"><Kuiken size={54} /></span>}
              <LeegNest size={100} dicht={!open} />
            </span>;
          })}
        </div>
        <div className="fe-vakken">{alle(k).map((v) => <span key={v} style={{ left: `${vakX(v)}%` }}>
          <Vorm n={v} size={28} />
          <span className="fe-wie">{o.sp.map((s, i) => keus[i] === v && fase === "onthul" ? <Vogel key={i} kleur={s.kleur} size={24} /> : null)}</span>
        </span>)}</div>
      </div>,
    };
  },
};

// 10. Hoeveel vogels? Een zwerm vliegt voorbij. Tik het goede aantal. Drie rondes.
const tellen: MiniDef = {
  id: "tellen",
  maak(o) {
    const RONDES = 3;
    const bereik: [number, number] = [[1, 5], [3, 10], [5, 14], [8, 18]][o.g] as [number, number];
    const vlieg = [5, 4.2, 3.6, 3.2][o.g] - o.niveau * 0.15;
    const pt = o.sp.map(() => 0);
    let ronde = 0, fase: "vlieg" | "kies" | "onthul" = "vlieg", inFase = 0, einde = false;
    let aantal = 0, opties: number[] = [], vogels: { y: number; d: number }[] = [], blaadjes: { y: number; d: number }[] = [];
    let keus: (number | null)[] = [], eerste: number | null = null;
    let botTijd: number[] = [], botGoed: boolean[] = [];
    const start = () => {
      const lo = Math.min(bereik[1] - 1, bereik[0] + o.niveau - 1);
      aantal = Math.round(rnd(lo, bereik[1]));
      const s = new Set([aantal]);
      while (s.size < 3) { const v = aantal + Math.round(rnd(-2.4, 2.4)); if (v > 0) s.add(v); }
      opties = [...s].sort((a, b) => a - b);
      vogels = alle(aantal).map((j) => ({ y: rnd(0.1, 0.8), d: (j / aantal) * (vlieg * 0.45) + rnd(0, 0.25) }));
      blaadjes = o.g >= 3 ? alle(Math.round(rnd(2, 5))).map(() => ({ y: rnd(0.1, 0.8), d: rnd(0, vlieg * 0.5) })) : [];
      keus = o.sp.map(() => null); eerste = null; fase = "vlieg"; inFase = 0;
      botTijd = o.sp.map(() => rnd(1, 3.2) - o.skill * 0.6); botGoed = o.sp.map(() => kansen(0.4 + o.skill * 0.5));
    };
    start();
    const pos = (d: number) => (inFase - d) / (vlieg * 0.55);
    return {
      bediening: "keuze",
      tik(dt) {
        if (einde) return;
        inFase += dt;
        if (fase === "vlieg" && inFase > vlieg) { fase = "kies"; inFase = 0; }
        else if (fase === "kies" && (keus.every((c) => c !== null) || inFase > 10)) { fase = "onthul"; inFase = 0; }
        else if (fase === "onthul" && inFase > 1.6) { ronde++; if (ronde >= RONDES) einde = true; else start(); }
      },
      druk(i, k) {
        if (fase !== "kies" || keus[i] !== null || k === undefined) return 0;
        keus[i] = k;
        if (opties[k] === aantal) { pt[i] += eerste === null ? 2 : 1; if (eerste === null) eerste = i; return 1; }
        return -1;
      },
      bot(i) {
        if (fase !== "kies" || keus[i] !== null || inFase < botTijd[i]) return null;
        const goed = opties.indexOf(aantal);
        return { k: botGoed[i] ? goed : (goed + 1 + Math.floor(Math.random() * 2)) % 3 };
      },
      klaar: () => (einde ? { rang: rangOp(pt) } : null),
      keuzes: () => ({
        aantal: 3, open: fase === "kies",
        teken: (k) => <span className="fe-getal">{opties[k]}{o.g === 0 && <small>{"•".repeat(opties[k])}</small>}</span>,
        label: (k) => String(opties[k]),
      }),
      gekozen: (i) => keus[i],
      teken: () => <div className="fe-midden">
        <div className="fe-rondes">{alle(RONDES).map((r) => <i key={r} className={r < ronde ? "af" : r === ronde ? "nu" : ""} />)}</div>
        <div className="fe-lucht">
          {fase === "vlieg" && vogels.map((v, j) => { const p = pos(v.d); return p > -0.1 && p < 1.1 ? <span key={j} className="fe-zwerm" style={{ left: `${p * 100}%`, top: `${v.y * 100}%` }}><Vogel kleur={K.lucht} size={42} draai={false} /></span> : null; })}
          {fase === "vlieg" && blaadjes.map((v, j) => { const p = pos(v.d); return p > -0.1 && p < 1.1 ? <span key={"b" + j} className="fe-zwerm blad" style={{ left: `${p * 100}%`, top: `${v.y * 100}%` }}><Blaadje size={30} /></span> : null; })}
          {fase === "kies" && <span className="fe-vraag">?</span>}
          {fase === "onthul" && <span className="fe-antwoord">{aantal}</span>}
        </div>
        <Stand sp={o.sp} pt={pt} />
      </div>,
    };
  },
};

// 11. Samen sjouwen: twee aan twee een grote tak naar huis dragen. Om de beurt tikken!
// Met 4 spelers: team links tegen team rechts. Met 2 spelers: samen tegen de klok.
const sjouwen: MiniDef = {
  id: "sjouwen",
  past: (n) => n === 2 || n === 4,
  maak(o) {
    const teams = o.sp.length === 4 ? [[0, 1], [2, 3]] : [[0, 1]];
    const doel = 18 + o.g * 5 + o.niveau * 2;
    const klok = o.sp.length === 2 ? doel / (2.6 + o.g * 0.5) + 4 : Infinity;
    const pos = teams.map(() => 0), laatst: (number | null)[] = teams.map(() => null), wiebel = teams.map(() => 0);
    let t = 0, winnaar: number | null = null, einde = -1;
    const team = (i: number) => teams.findIndex((tm) => tm.includes(i));
    const botWacht = o.sp.map(() => 0);
    return {
      bediening: "knop",
      tik(dt) {
        t += dt; wiebel.forEach((_, j) => { wiebel[j] = Math.max(0, wiebel[j] - dt); });
        if (einde >= 0) { einde += dt; return; }
        if (t >= klok) einde = 0;
      },
      druk(i) {
        const j = team(i);
        if (j < 0 || einde >= 0) return 0;
        if (laatst[j] === i) { wiebel[j] = 0.35; return -1; }
        laatst[j] = i; pos[j]++;
        if (pos[j] >= doel) { winnaar = j; einde = 0; }
        return 1;
      },
      bot(i, dt) {
        const j = team(i);
        if (laatst[j] === i || einde >= 0) { botWacht[i] = 0.12 + (1 - o.skill) * 0.35 + rnd(0, 0.12); return null; }
        botWacht[i] -= dt;
        return botWacht[i] <= 0 ? {} : null;
      },
      klaar() {
        if (einde < 0.8) return null;
        if (teams.length === 1) return winnaar === 0 ? { rang: [[0, 1]] } : { rang: [[0, 1]], punten: [0, 0] };
        const w = winnaar ?? (pos[0] === pos[1] ? -1 : pos[0] > pos[1] ? 0 : 1);
        if (w < 0) return { rang: [[0, 1, 2, 3]] };
        return { rang: [teams[w], teams[1 - w]] };
      },
      teken: () => <div className="fe-midden">
        {teams.length === 1 && <div className="fe-klok"><i style={{ width: `${Math.max(0, 1 - t / klok) * 100}%` }} /></div>}
        <div className="fe-sjouwbanen">{teams.map((tm, j) => <div key={j} className={`fe-sjouwbaan ${wiebel[j] > 0 ? "wiebel" : ""}`}>
          <span className="fe-thuis"><LeegNest size={70} /></span>
          <span className="fe-draag" style={{ left: `calc(${(pos[j] / doel) * 100}% * .74)` }}>
            <Tak breedte={150} />
            <span className="fe-dragers">{tm.map((i) => <span key={i} className={laatst[j] === i ? "net" : ""}><Vogel kleur={o.sp[i].kleur} size={40} /></span>)}</span>
          </span>
        </div>)}</div>
      </div>,
    };
  },
};

export const MINIS: MiniDef[] = [race, reactie, ballon, streep, kleur, uil, nest, bessen, nesten, tellen, sjouwen];
export const miniNaam = (id: string) => ui(`ui.kind.games.feest.mini.${id}.naam`);
export const miniUitleg = (id: string, n: number) =>
  id === "sjouwen" && n === 2 ? ui("ui.kind.games.feest.mini.sjouwen.uitleg_samen") : ui(`ui.kind.games.feest.mini.${id}.uitleg`);
