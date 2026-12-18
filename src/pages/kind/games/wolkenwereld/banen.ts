// De werelden van Wolkenwereld, met code gemaakt voor elke leeftijdsgroep en elk niveau (1-5).
// Elke keer een beetje anders (willekeurig), zodat een kind niet steeds dezelfde baan speelt.
//
// Coördinaten: y is omhoog, de hindernisbaan loopt vooruit langs +z. x, y, z is het midden van een blok;
// sx, sy, sz zijn de halve maten.

export type Soort = "gras" | "steen" | "wolk" | "lava" | "veer" | "val" | "tegel" | "check" | "finish" | "trap" | "boom";
export interface Blok {
  x: number; y: number; z: number; sx: number; sy: number; sz: number; soort: Soort; kleur?: number;
  beweeg?: { as: "x" | "y" | "z"; amp: number; snel: number; fase: number };
  eiland?: boolean; // een grote rots eronder, zoals een zwevend eiland
  nr?: number;      // volgnummer van het vlaggetje
}
export interface Punt { x: number; y: number; z: number }
export interface Wereld {
  blokken: Blok[]; start: Punt; munten: Punt[]; vlaggen: number; finish?: Punt; lina?: Punt;
  tijd: number;          // seconden (0 = geen tijd)
  levens: number;        // 0 = onbeperkt (Nesto vangt je op)
  valTijd: number;       // wiebeltegels: zoveel seconden na erop stappen valt een tegel
  terugTijd: number;     // wiebeltegels: na zoveel seconden komt een tegel terug (0 = nooit)
  bodem: number;         // wie hieronder valt, valt eruit
}
export type Modus = "baan" | "munten" | "tegels" | "eigen"; // eigen = een zelfgebouwde wereld (zie eigen.ts)

const PASTEL = [0x3d8fd1, 0xefc56b, 0xeba07a, 0x8e5bd6, 0x3aa66a, 0xc8643b];
const r = (a: number, b: number) => a + Math.random() * (b - a);
const kies = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

// Een boom: alleen de stam is een blok (daar bots je tegen), de kruin wordt erbovenop getekend.
export const boom = (x: number, z: number, y = 0): Blok => ({ x, y: y + 0.6, z, sx: 0.25, sy: 0.6, sz: 0.25, soort: "boom" });

// Hoe ver en hoog een kind kan springen: zie motor.ts (SPRONG en LOOP). Alles hieronder blijft daar ruim binnen.
export function maakWereld(modus: Modus, g: number, lvl: number): Wereld {
  if (modus === "munten") return muntenEiland(g, lvl);
  if (modus === "tegels") return wiebelTegels(g, lvl);
  return hindernisbaan(g, lvl);
}

function hindernisbaan(g: number, lvl: number): Wereld {
  const k = lvl - 1;
  const aantal = [7, 11, 15, 19][g] + k * 2;
  const om = [3, 4, 4, 5][g];                                     // elke zoveel stukken een vlaggetje
  const gat: [number, number] = [[0.5, 1.1], [0.9, 1.8], [1.3, 2.4], [1.6, 2.8]][g].map((x) => x + k * 0.12) as [number, number];
  const maat = [2.2, 1.7, 1.35, 1.1][g] - k * 0.06;               // halve breedte van een gewoon blok
  const omhoog = [0.5, 0.9, 1.1, 1.25][g];
  // Welke soorten stukken mogen er in deze groep en op dit niveau?
  const soorten: string[] = ["gewoon", "gewoon", "trap"];
  if (g >= 1 || lvl >= 3) soorten.push("veer");
  if (g >= 1 && lvl >= 2 || g >= 2) soorten.push("lava");
  if (g >= 2 || g === 1 && lvl >= 3) soorten.push("beweeg");
  if (g >= 2) soorten.push("smal", "val");
  if (g >= 3 || g === 2 && lvl >= 3) soorten.push("beweeg", "val", "zigzag");

  const blokken: Blok[] = [];
  const voeg = (b: Blok) => { blokken.push(b); return b; };
  voeg({ x: 0, y: -0.5, z: 0, sx: 3.5, sy: 0.5, sz: 3.5, soort: "gras", eiland: true });
  voeg(boom(-2.7, -2.7)); voeg(boom(2.8, -2.2));
  let x = 0, y = 0, z = 3.5, vlag = 0, kleur = 0;
  const volgende = () => PASTEL[kleur++ % PASTEL.length];

  // Eén stuk van de baan. Daarna (na elke zoveel stukken) een vlaggetje.
  const stuk = (s: string) => {
    const dx = g === 0 ? r(-0.8, 0.8) : r(-2, 2);
    const nx = Math.max(-6, Math.min(6, x + dx));
    if (s === "trap") {
      // drie treetjes omhoog (laag genoeg om op te lopen)
      for (let t = 0; t < 3; t++) {
        z += 0.55; y += 0.3;
        voeg({ x, y: y - 0.25, z, sx: maat, sy: 0.25, sz: 0.55, soort: "trap", kleur: 0xf7f3ee });
        z += 0.55;
      }
      return;
    }
    let dy = r(-0.6, omhoog);
    // hoog springen en ver springen tegelijk is te moeilijk: bij een hoge sprong een korter gat
    const g1 = dy > 0.7 ? Math.min(r(gat[0], gat[1]), 2.1) : r(gat[0], gat[1]);
    if (s === "veer") {
      // een springkussen: daarna komt een hoog blok
      z += g1 + maat; x = nx;
      voeg({ x, y: y - 0.25, z, sx: maat, sy: 0.25, sz: maat, soort: "steen", kleur: volgende() });
      voeg({ x, y: y + 0.05, z, sx: 0.7, sy: 0.1, sz: 0.7, soort: "veer" });
      z += maat + g1 + maat; y += 3.2;
      voeg({ x, y: y - 0.25, z, sx: maat, sy: 0.25, sz: maat, soort: "steen", kleur: volgende() });
      z += maat;
      return;
    }
    if (s === "lava") {
      // een lang blok met een gloeiende strook in het midden: daar spring je overheen
      const lang = 1.4, strook = [0.5, 0.6, 0.75, 0.9][g];
      z += g1 + lang; x = nx; y += Math.min(dy, 0.4);
      voeg({ x, y: y - 0.25, z: z - lang / 2 - strook / 2, sx: maat, sy: 0.25, sz: lang / 2, soort: "steen", kleur: 0x9aa3ad });
      voeg({ x, y: y - 0.2, z: z + 0.0, sx: maat, sy: 0.2, sz: strook / 2, soort: "lava" });
      voeg({ x, y: y - 0.25, z: z + lang / 2 + strook / 2, sx: maat, sy: 0.25, sz: lang / 2, soort: "steen", kleur: 0x9aa3ad });
      z += lang + strook / 2;
      return;
    }
    if (s === "smal") {
      // een smalle balk: goed recht lopen
      const l = r(2, 3.2);
      z += g1 + l; x = nx; y += Math.min(dy, 0.5);
      voeg({ x, y: y - 0.2, z, sx: 0.4, sy: 0.2, sz: l, soort: "steen", kleur: 0xc79a5a });
      z += l;
      return;
    }
    if (s === "zigzag") {
      // kleine blokjes links-rechts
      for (let t = 0; t < 3; t++) {
        z += r(gat[0], gat[1]) + 0.7; x = t % 2 ? nx + 1.2 : nx - 1.2; y += r(-0.2, 0.6);
        voeg({ x, y: y - 0.2, z, sx: 0.7, sy: 0.2, sz: 0.7, soort: "steen", kleur: volgende() });
        z += 0.7;
      }
      x = nx;
      return;
    }
    if (s === "beweeg") {
      // een blok dat heen en weer schuift (of op en neer)
      const as = kies(["x", "x", "y"] as const);
      dy = Math.min(dy, 0.4);
      z += g1 + maat; y += dy; x = nx;
      voeg({ x, y: y - 0.25, z, sx: maat, sy: 0.25, sz: maat, soort: "wolk",
        beweeg: { as, amp: as === "x" ? 2.2 : 1, snel: [0.7, 0.8, 1, 1.2][g] + k * 0.06, fase: r(0, 6) } });
      z += maat;
      return;
    }
    if (s === "val") {
      // houten planken die even na erop stappen naar beneden vallen
      z += g1 + maat; y += Math.min(dy, 0.6); x = nx;
      voeg({ x, y: y - 0.15, z, sx: maat, sy: 0.15, sz: maat, soort: "val", kleur: 0xc79a5a });
      z += maat;
      return;
    }
    // gewoon blok
    z += g1 + maat; y += dy; x = nx;
    voeg({ x, y: y - 0.25, z, sx: maat, sy: 0.25, sz: maat, soort: "steen", kleur: volgende() });
    z += maat;
  };
  for (let i = 0; i < aantal; i++) {
    stuk(kies(soorten));
    // een vlaggetje (checkpoint) op een groot, veilig blok
    if ((i + 1) % om === 0 && i < aantal - 1) {
      z += r(gat[0], gat[1]) + 2;
      voeg({ x, y: y - 0.5, z, sx: 2.2, sy: 0.5, sz: 2, soort: "check", nr: ++vlag, eiland: true });
      z += 2;
    }
  }
  z += r(gat[0], gat[1]) + 3.5;
  voeg({ x, y: y - 0.5, z, sx: 3.5, sy: 0.5, sz: 3.5, soort: "finish", eiland: true });
  voeg(boom(x - 2.8, z + 2.8, y)); voeg(boom(x + 2.9, z - 2.6, y));
  const bodem = Math.min(...blokken.map((b) => b.y)) - 10;
  return {
    blokken, start: { x: 0, y: 0, z: -1 }, munten: [], vlaggen: vlag, finish: { x, y, z }, lina: { x: x + 1.6, y, z: z + 1.2 },
    tijd: 0, levens: 0, valTijd: 0.7, terugTijd: 3, bodem,
  };
}

function muntenEiland(g: number, lvl: number): Wereld {
  const k = lvl - 1;
  const half = [9, 11, 13, 14][g];
  const blokken: Blok[] = [{ x: 0, y: -0.5, z: 0, sx: half, sy: 0.5, sz: half, soort: "gras", eiland: true }];
  const munten: Punt[] = [];
  const aantal = [8, 12, 16, 20][g] + k * 2;
  // trapjes en torentjes om op te klimmen (vanaf 6 jaar ook zwevende en schuivende blokken)
  const torens = [2, 4, 6, 8][g] + Math.floor(k / 2);
  for (let t = 0; t < torens; t++) {
    const a = (t / torens) * Math.PI * 2 + r(-0.3, 0.3), d = r(half * 0.35, half * 0.75);
    const tx = Math.cos(a) * d, tz = Math.sin(a) * d;
    const hoog = g === 0 ? 1 : Math.min(4, 1 + Math.floor(r(0, 2 + g)));
    for (let h = 0; h < hoog; h++) {
      // elke laag iets kleiner en iets verschoven: een trap om omhoog te springen
      blokken.push({ x: tx + h * 0.9, y: 0.5 * (h * 2 + 1) * 0.6, z: tz, sx: 1.4 - h * 0.15, sy: 0.3, sz: 1.4 - h * 0.15, soort: "steen", kleur: PASTEL[(t + h) % PASTEL.length] });
    }
    if (g > 0) munten.push({ x: tx + (hoog - 1) * 0.9, y: hoog * 0.6 + 0.7, z: tz });
  }
  if (g >= 2) {
    for (let t = 0; t < 2 + g; t++) {
      const a = r(0, Math.PI * 2), d = r(3, half - 2);
      const b: Blok = { x: Math.cos(a) * d, y: 2.2 + r(0, 1), z: Math.sin(a) * d, sx: 1.1, sy: 0.25, sz: 1.1, soort: "wolk",
        beweeg: { as: kies(["x", "z"] as const), amp: 2.5, snel: 0.6 + k * 0.08, fase: r(0, 6) } };
      blokken.push(b);
      munten.push({ x: b.x, y: b.y + 1, z: b.z });
      // een springkussen ernaast om erop te komen
      blokken.push({ x: b.x + 2.5, y: 0.1, z: b.z + 2.5, sx: 0.7, sy: 0.1, sz: 0.7, soort: "veer" });
    }
  }
  // bomen om tussendoor te lopen (niet op de plek waar je begint)
  for (let t = 0; t < 6 + g * 2; t++) {
    const a = r(0, Math.PI * 2), d = r(3, half - 1.2);
    const bx = Math.cos(a) * d, bz = Math.sin(a) * d;
    if (blokken.some((b) => Math.abs(b.x - bx) < b.sx + 1 && Math.abs(b.z - bz) < b.sz + 1 && b.soort !== "gras")) continue;
    blokken.push(boom(bx, bz));
  }
  const vrij = (x: number, z: number) => !blokken.some((b) => b.soort === "boom" && Math.hypot(b.x - x, b.z - z) < 1);
  while (munten.length < aantal) {
    const a = r(0, Math.PI * 2), d = r(1.5, half - 1);
    if (vrij(Math.cos(a) * d, Math.sin(a) * d)) munten.push({ x: Math.cos(a) * d, y: 0.8, z: Math.sin(a) * d });
  }
  return {
    blokken, start: { x: 0, y: 0, z: 0 }, munten: munten.slice(0, aantal), vlaggen: 0, lina: { x: 2, y: 0, z: 2 },
    tijd: [0, 120, 100, 90][g] - k * 5, levens: 0, valTijd: 0, terugTijd: 0, bodem: -10,
  };
}

function wiebelTegels(g: number, lvl: number): Wereld {
  const k = lvl - 1;
  const n = [5, 6, 7, 8][g];
  const m = 2.2, tus = 0.25;
  const blokken: Blok[] = [];
  const midden = ((n - 1) * (m + tus)) / 2;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    blokken.push({ x: i * (m + tus) - midden, y: -0.25, z: j * (m + tus) - midden, sx: m / 2, sy: 0.25, sz: m / 2, soort: "tegel", kleur: PASTEL[(i + j) % PASTEL.length] });
  }
  return {
    blokken, start: { x: 0, y: 0.2, z: 0 }, munten: [], vlaggen: 0, lina: { x: m + tus, y: 0.2, z: m + tus },
    tijd: [30, 40, 50, 60][g] + k * 5, levens: [0, 3, 3, 3][g],
    valTijd: [1.4, 1.0, 0.8, 0.6][g] - k * 0.05, terugTijd: [4, 6, 8, 10][g] + k, bodem: -8,
  };
}
