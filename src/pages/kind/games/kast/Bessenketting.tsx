import { vertaald, vertaaldMet } from "../../../../lib/taalpakket";
import { useEffect, useRef, useState } from "react";
import Kader, { tx } from "../puzzels/Kader";
import { useRonde } from "../puzzels/ronde";
import { SpelDoek, geluid, toon } from "../actie/basis";
import { GROEP, leest, type SpelProps } from "./gemeen";

// Bessenketting: sleep met je vinger een ketting langs bessen van dezelfde kleur (naast elkaar, niet schuin).
// Laat los en ze gaan in Nesto's mandje; er vallen nieuwe bessen in. Verzamel de bessen van de opdracht voordat de
// zetten op zijn. Vanaf 6 jaar: maak je een rondje (een vierkantje), dan gaan alle bessen van die kleur in één keer mee.
// Kleuters: geen zetten-teller, weinig kleuren.

const B = 600, H = 820;
function cfg(g: number, l: number) {
  const i = l - 1;
  const kleuren = Math.min(5, [3, 4, 4, 5][g] + (l >= 4 && g < 3 ? 1 : 0));
  const soorten = Math.min(kleuren, [2, 2, 3, 3][g] + (l >= 3 ? 1 : 0));
  return {
    n: [5, 6, 6, 7][g],
    kleuren,
    doel: Array.from({ length: soorten }, () => [8, 12, 16, 20][g] + i * [2, 3, 4, 5][g]),
    zetten: g === 0 ? 0 : [0, 22, 22, 24][g] - i,
    rondje: g >= 1,
  };
}
const BES = ["#c8643b", "#3d8fd1", "#3aa66a", "#d9a441", "#7a6fd1"];

export default function Bessenketting({ lang = "nl", band = "8-9", startLevel = 1, onRound }: SpelProps) {
  const g = GROEP[band];
  const ronde = useRonde(startLevel, (l) => cfg(g, l), onRound);
  const c = ronde.p;
  const [stand, setStand] = useState({ nog: c.doel, zetten: c.zetten, klaar: false, gewonnen: false });
  const w = useRef({
    veld: [] as { k: number; y: number }[][], ketting: [] as [number, number][], rond: false, vinger: false,
    nog: [] as number[], zetten: 0, uit: false, begon: false, demo: 0, plops: [] as { x: number; y: number; k: number; t: number }[], sc: 1, ox: 0, oy: 0, tijd: 0,
  });
  const CEL = Math.floor((B - 40) / c.n), VX = (B - CEL * c.n) / 2, VY = 150;
  const nieuw = () => Math.floor(Math.random() * c.kleuren);

  useEffect(() => {
    const s = w.current;
    s.veld = Array.from({ length: c.n }, (_, q) => Array.from({ length: c.n }, (_, r) => ({ k: nieuw(), y: r - c.n - q * 0.3 })));
    Object.assign(s, { ketting: [], rond: false, vinger: false, nog: [...c.doel], zetten: c.zetten, uit: false, begon: false, demo: 0, plops: [] });
    setStand({ nog: [...c.doel], zetten: c.zetten, klaar: false, gewonnen: false });
  }, [ronde.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const doek = (x: number, y: number) => { const s = w.current; return { x: (x - s.ox) / s.sc, y: (y - s.oy) / s.sc }; };
  function celOnder(px: number, py: number): [number, number] | null {
    const p = doek(px, py);
    const q = Math.floor((p.x - VX) / CEL), r = Math.floor((p.y - VY) / CEL);
    if (q < 0 || r < 0 || q >= c.n || r >= c.n) return null;
    // alleen raak als je echt in de buurt van het midden bent (makkelijker om schuin langs te gaan)
    const mx = VX + (q + 0.5) * CEL, my = VY + (r + 0.5) * CEL;
    return Math.hypot(p.x - mx, p.y - my) < CEL * 0.46 ? [q, r] : null;
  }
  // veld[q][r]: kolom q, rij r
  const kl = (q: number, r: number) => w.current.veld[q][r].k;

  function neer(x: number, y: number) {
    const s = w.current; if (s.uit) return;
    const cel = celOnder(x, y); if (!cel) return;
    s.demo = -1; // het kind gaat zelf spelen: het voordoen stopt
    s.vinger = true; s.ketting = [cel]; s.rond = false;
    if (!s.begon) { s.begon = true; ronde.begin(); }
    geluid.tik();
  }
  function beweeg(x: number, y: number) {
    const s = w.current; if (!s.vinger || s.uit) return;
    const cel = celOnder(x, y); if (!cel) return;
    const kt = s.ketting, [lq, lr] = kt[kt.length - 1];
    if (cel[0] === lq && cel[1] === lr) return;
    if (Math.abs(cel[0] - lq) + Math.abs(cel[1] - lr) !== 1 || kl(...cel) !== kl(lq, lr)) return;
    const vorige = kt[kt.length - 2];
    if (vorige && vorige[0] === cel[0] && vorige[1] === cel[1]) { kt.pop(); s.rond = false; geluid.tik(); return; } // terug
    if (s.rond) return;
    const al = kt.some(([a, b]) => a === cel[0] && b === cel[1]);
    if (al) { if (c.rondje && kt.length >= 4) { kt.push(cel); s.rond = true; geluid.kassa(); } return; }
    kt.push(cel);
    toon(520 + kt.length * 60, 90); // elke bes in de ketting een toontje hoger
  }
  function los() {
    const s = w.current; if (!s.vinger) return;
    s.vinger = false;
    const kt = s.ketting; s.ketting = [];
    if (kt.length < 2 || s.uit) return;
    const k = kl(...kt[0]);
    const weg = new Set<string>();
    if (s.rond) { for (let q = 0; q < c.n; q++) for (let r = 0; r < c.n; r++) if (kl(q, r) === k) weg.add(`${q},${r}`); }
    else kt.forEach(([q, r]) => weg.add(`${q},${r}`));
    s.rond = false;
    // weghalen, vallen en aanvullen
    for (let q = 0; q < c.n; q++) {
      const blijft = s.veld[q].map((b, r) => ({ ...b, r })).filter((b) => !weg.has(`${q},${b.r}`));
      const erbij = c.n - blijft.length;
      for (let r = 0; r < c.n; r++) if (weg.has(`${q},${r}`)) s.plops.push({ x: VX + (q + 0.5) * CEL, y: VY + (r + 0.5) * CEL, k, t: 0 });
      s.veld[q] = [
        ...Array.from({ length: erbij }, (_, i) => ({ k: nieuw(), y: i - erbij - 0.5 })),
        ...blijft.map((b) => ({ k: b.k, y: b.y })),
      ];
    }
    if (k < s.nog.length) s.nog[k] = Math.max(0, s.nog[k] - weg.size);
    if (c.zetten) s.zetten--;
    geluid.ping();
    setStand((x) => ({ ...x, nog: [...s.nog], zetten: s.zetten }));
    if (s.nog.every((n) => n === 0)) { eind(true); return; }
    if (c.zetten && s.zetten <= 0) eind(false);
  }
  function eind(gewonnen: boolean) {
    const s = w.current; if (s.uit) return; s.uit = true;
    if (gewonnen) geluid.feest(); else geluid.oei();
    setStand((x) => ({ ...x, klaar: true, gewonnen }));
    const over = s.zetten / Math.max(1, c.zetten);
    ronde.klaar(!gewonnen ? "down" : !c.zetten || over >= 0.2 ? "up" : "same");
  }

  function stap(ctx: CanvasRenderingContext2D, cw: number, ch: number, dt: number) {
    const s = w.current;
    s.tijd += dt;
    // bessen vallen naar hun plek
    s.veld.forEach((kol) => kol.forEach((b, r) => { if (b.y < r) b.y = Math.min(r, b.y + dt * 9); }));
    s.plops.forEach((p) => (p.t += dt)); s.plops = s.plops.filter((p) => p.t < 0.45);

    s.sc = Math.min(cw / B, ch / H); s.ox = (cw - B * s.sc) / 2; s.oy = (ch - H * s.sc) / 2;
    ctx.clearRect(0, 0, cw, ch); ctx.save(); ctx.translate(s.ox, s.oy); ctx.scale(s.sc, s.sc);
    ctx.fillStyle = g >= 2 ? "#1f3b2c" : "#eef6ea"; ctx.beginPath(); ctx.roundRect(0, 0, B, H, 24); ctx.fill();
    // opdracht: welke bessen nog
    const n = s.nog.length, bw = Math.min(140, (B - 40) / n);
    s.nog.forEach((v, k) => {
      const x = B / 2 - (n * bw) / 2 + k * bw + bw / 2;
      bes(ctx, x - 22, 60, 20, BES[k], v === 0);
      ctx.fillStyle = g >= 2 ? "#fff" : "#163a5b"; ctx.font = "800 30px system-ui"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillText(v === 0 ? "✓" : String(v), x + 6, 62);
    });
    ctx.save(); ctx.beginPath(); ctx.rect(0, VY - 4, B, CEL * c.n + 8); ctx.clip();
    const kt = s.ketting;
    // de ketting (lijn tussen de bessen)
    if (kt.length) {
      const kk = BES[kl(...kt[0])];
      if (s.rond) { ctx.fillStyle = kk + "22"; ctx.fillRect(VX, VY, CEL * c.n, CEL * c.n); }
      ctx.strokeStyle = kk; ctx.lineWidth = CEL * 0.18; ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath(); kt.forEach(([q, r], i) => { const x = VX + (q + 0.5) * CEL, y = VY + (r + 0.5) * CEL; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.stroke();
    }
    s.veld.forEach((kol, q) => kol.forEach((b, r) => {
      const inK = kt.some(([a, bb]) => a === q && bb === r);
      const st = CEL * (inK ? 0.36 : 0.3) * (s.rond && b.k === kl(...kt[0]) ? 1 + Math.sin(s.tijd * 12) * 0.08 : 1);
      bes(ctx, VX + (q + 0.5) * CEL, VY + (b.y + 0.5) * CEL, st, BES[b.k]);
    }));
    ctx.restore();
    s.plops.forEach((p) => {
      ctx.globalAlpha = 1 - p.t / 0.45; ctx.strokeStyle = BES[p.k]; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(p.x, p.y, CEL * (0.3 + p.t), 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
    });
    if (s.demo >= 0 && !s.uit) { s.demo += dt; voordoen(ctx, s.demo, c.rondje, g >= 2, lang); }
    ctx.restore();
  }

  const uitleg = g === 0 ? "spel.bessenketting.uitleg-klein" : "spel.bessenketting.uitleg";
  return (
    <Kader lang={lang} id="bessenketting" titel={tx(lang, vertaald("spel.bessenketting.titel"))} lvl={ronde.lvl} maatje="lina"
      uitleg={tx(lang, vertaaldMet(uitleg, { z: c.zetten }))}
      voorlezen={leest(band)} klaar={stand.klaar} result={ronde.result} onNieuw={ronde.nieuw} rustig={!stand.gewonnen}
      klaarTitel={tx(lang, stand.gewonnen ? vertaald("spel.bessenketting.gewonnen") : vertaald("spel.bessenketting.op"))}>
      {c.zetten > 0 && <div className="bf-stand bs-stand"><span>👆 {tx(lang, vertaaldMet("spel.bessenketting.zetten", { n: stand.zetten }))}</span></div>}
      {!stand.klaar && <SpelDoek className="bs-doek" label={tx(lang, vertaald("spel.bessenketting.titel"))} stap={stap}
        onDown={neer} onMove={beweeg} onUp={los} />}
      {!stand.klaar && <p className="bk-voordoen"><button className="secondary" onClick={() => { w.current.demo = 0; }}>
        👆 {tx(lang, vertaald("spel.bessenketting.voordoen"))}</button></p>}
    </Kader>
  );
}

// Voordoen: over het speelveld ligt een klein voorbeeldveldje. Een vinger trekt een ketting langs drie rode bessen
// (die gaan in het mandje). Vanaf 6 jaar tekent de vinger daarna een rondje langs vier blauwe bessen: dan gaan alle
// blauwe bessen mee, ook die verderop. Het herhaalt zich tot het kind zelf het veld aanraakt.
const VB = [[0, 0, 0, 1], [2, 1, 1, 3], [3, 1, 1, 2]]; // [rij][kolom] -> kleur
function voordoen(ctx: CanvasRenderingContext2D, t0: number, rondje: boolean, donker: boolean, lang: string) {
  const C = 96, X = B / 2 - 2 * C, Y = 250;
  const duur = rondje ? 8 : 3.6, t = t0 % duur, rondjeFase = t >= 3.6;
  const ft = rondjeFase ? t - 3.6 : t;
  const pad: [number, number][] = rondjeFase ? [[1, 1], [2, 1], [2, 2], [1, 2], [1, 1]] : [[0, 0], [1, 0], [2, 0]];
  const kleur = rondjeFase ? 1 : 0;
  const tekenTijd = rondjeFase ? 2.6 : 2, plopNa = tekenTijd + 0.3;
  const midden = ([q, r]: [number, number]) => ({ x: X + (q + 0.5) * C, y: Y + (r + 0.5) * C });
  // waar is de vinger nu langs het pad?
  const f = Math.min(1, Math.max(0, (ft - 0.3) / (tekenTijd - 0.3))) * (pad.length - 1);
  const i = Math.min(pad.length - 2, Math.floor(f)), a = midden(pad[i]), b = midden(pad[i + 1]), d = f - i;
  const vinger = { x: a.x + (b.x - a.x) * d, y: a.y + (b.y - a.y) * d };
  // achtergrond
  ctx.fillStyle = donker ? "#163a2cfa" : "#fffffffa";
  ctx.beginPath(); ctx.roundRect(X - 30, Y - 90, 4 * C + 60, 3 * C + 120, 28); ctx.fill();
  ctx.fillStyle = donker ? "#fff" : "#163a5b"; ctx.font = "800 26px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(tx(lang, vertaald(rondjeFase ? "spel.bessenketting.demo-rondje" : "spel.bessenketting.demo-ketting")), B / 2, Y - 45, 4 * C + 40);
  const weg = (q: number, r: number) => ft > plopNa && VB[r][q] === kleur && (rondjeFase || pad.some(([pq, pr]) => pq === q && pr === r));
  // de lijn van de ketting
  if (ft > 0.3 && ft < plopNa) {
    ctx.strokeStyle = BES[kleur]; ctx.lineWidth = C * 0.18; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(midden(pad[0]).x, midden(pad[0]).y);
    for (let j = 1; j <= i; j++) ctx.lineTo(midden(pad[j]).x, midden(pad[j]).y);
    ctx.lineTo(vinger.x, vinger.y); ctx.stroke();
  }
  for (let r = 0; r < 3; r++) for (let q = 0; q < 4; q++) {
    const m = midden([q, r]);
    if (weg(q, r)) {
      const p = ft - plopNa;
      if (p < 0.45) { ctx.globalAlpha = 1 - p / 0.45; ctx.strokeStyle = BES[VB[r][q]]; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(m.x, m.y, C * (0.3 + p), 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
      continue;
    }
    // bij het rondje knipperen alle bessen van die kleur, ook die buiten het rondje
    const knip = rondjeFase && ft > tekenTijd - 0.2 && VB[r][q] === kleur ? 1 + Math.sin(t0 * 14) * 0.1 : 1;
    bes(ctx, m.x, m.y, C * 0.3 * knip, BES[VB[r][q]]);
  }
  // de vinger
  if (ft < plopNa + 0.2) {
    const druk = ft > 0.3 && ft < tekenTijd ? 1 : 0;
    ctx.save(); ctx.translate(vinger.x + 6, vinger.y + 10); ctx.rotate(-0.35);
    ctx.fillStyle = "#00000022"; ctx.beginPath(); ctx.ellipse(-6, 4, 16, 8, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#f1c9a5"; ctx.strokeStyle = "#a85f3c"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(-10, -6 + (1 - druk) * -10, 20, 54, 10); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(-22, 30 + (1 - druk) * -10, 46, 44, 16); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

// Een besje met een steeltje en een glimlichtje.
function bes(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, kl: string, vaag = false) {
  ctx.globalAlpha = vaag ? 0.35 : 1;
  ctx.fillStyle = kl; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.fillStyle = "#ffffff55"; ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.28, 0, 7); ctx.fill();
  ctx.strokeStyle = "#2b8253"; ctx.lineWidth = Math.max(2, r * 0.14); ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x, y - r * 0.9); ctx.quadraticCurveTo(x + r * 0.2, y - r * 1.4, x + r * 0.55, y - r * 1.35); ctx.stroke();
  ctx.globalAlpha = 1;
}
