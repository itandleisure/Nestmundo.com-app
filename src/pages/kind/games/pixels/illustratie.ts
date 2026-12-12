import { vertaald, vertaaldMet } from "../../../../lib/taalpakket";
// Van een illustratie (een eigen plaatje met dikke lijnen en schaduw) naar een kleurplaat met vakjes.
// Werkt op het apparaat zelf, ook offline (de plaatjes zitten in de app).
//
// 1. Het plaatje wordt getekend op 8x8 pixels per vakje.
// 2. Met k-means worden de kleuren teruggebracht tot een vast aantal tinten (meer voor oudere kinderen).
// 3. Elk vakje krijgt de tint die er het meest in voorkomt. Donkere lijnen tellen extra mee,
//    zodat de omlijning ook op een klein raster heel blijft.
// 4. De donkerste tint is de omlijning: die staat er al (zoals bij een echte kleurplaat).
// 5. Bijna-wit aan de rand van het plaatje is achtergrond: die hoeft niet gekleurd te worden.
import { LEEG, RAND, sorteer, type Kleurplaat } from "./plaatjes";

type RGB = [number, number, number];
const SUB = 8;

// Afstand in een kleurruimte die een beetje op het oog lijkt (rood en blauw tellen minder dan groen).
const afstand = (a: RGB, b: RGB) => {
  const r = (a[0] + b[0]) / 2;
  const dr = a[0] - b[0], dg = a[1] - b[1], db = a[2] - b[2];
  return (2 + r / 256) * dr * dr + 4 * dg * dg + (2 + (255 - r) / 256) * db * db;
};
const licht = (c: RGB) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
const hex = (c: RGB) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

const cache = new Map<string, Promise<HTMLImageElement>>();
export function laadAfbeelding(src: string): Promise<HTMLImageElement> {
  if (!cache.has(src)) {
    cache.set(src, new Promise((ok, fout) => {
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = fout;
      img.src = src;
    }));
  }
  return cache.get(src)!;
}

export function illustratieNaarKleurplaat(img: CanvasImageSource & { width: number; height: number }, n: number, aantalKleuren: number): Kleurplaat {
  const m = n * SUB;
  const cv = document.createElement("canvas");
  cv.width = cv.height = m;
  const ctx = cv.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, m, m);
  ctx.imageSmoothingQuality = "high";
  const kant = Math.min(img.width, img.height);
  ctx.drawImage(img, (img.width - kant) / 2, (img.height - kant) / 2, kant, kant, 0, 0, m, m);
  const d = ctx.getImageData(0, 0, m, m).data;
  const px = (i: number): RGB => [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]];
  const isWit = (c: RGB) => c[0] > 238 && c[1] > 238 && c[2] > 238;

  // k-means op een steekproef van de niet-witte pixels.
  const monster: RGB[] = [];
  for (let i = 0; i < m * m; i += 3) { const c = px(i); if (!isWit(c)) monster.push(c); }
  const centra: RGB[] = [];
  // Start: de donkerste pixel (de lijnen) en daarna steeds de verste.
  centra.push(monster.reduce((a, b) => (licht(b) < licht(a) ? b : a), monster[0] ?? [0, 0, 0]));
  const dichtst = monster.map((p) => afstand(p, centra[0]));
  while (centra.length < aantalKleuren && monster.length) {
    let beste = 0;
    for (let i = 1; i < monster.length; i++) if (dichtst[i] > dichtst[beste]) beste = i;
    if (dichtst[beste] < 40) break;
    centra.push(monster[beste]);
    monster.forEach((p, i) => { dichtst[i] = Math.min(dichtst[i], afstand(p, monster[beste])); });
  }
  const wijs = (p: RGB) => {
    let b = 0, bd = Infinity;
    for (let k = 0; k < centra.length; k++) { const a = afstand(p, centra[k]); if (a < bd) { bd = a; b = k; } }
    return b;
  };
  for (let ronde = 0; ronde < 10; ronde++) {
    const som = centra.map(() => [0, 0, 0, 0]);
    for (const p of monster) { const s = som[wijs(p)]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; }
    som.forEach((s, k) => { if (s[3]) centra[k] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
  }
  const lijn = centra.reduce((a, _, k) => (licht(centra[k]) < licht(centra[a]) ? k : a), 0);
  const lijnIsDonker = licht(centra[lijn]) < 70;

  // Per vakje: welke tint komt het meest voor?
  const WIT = centra.length;
  const vakjes: number[] = new Array(n * n);
  const tel = new Array<number>(centra.length + 1);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    tel.fill(0);
    for (let sy = 0; sy < SUB; sy++) for (let sx = 0; sx < SUB; sx++) {
      const p = px((y * SUB + sy) * m + x * SUB + sx);
      tel[isWit(p) ? WIT : wijs(p)]++;
    }
    const totaal = SUB * SUB;
    let beste = 0;
    for (let k = 1; k < tel.length; k++) if (tel[k] > tel[beste]) beste = k;
    if (lijnIsDonker && tel[lijn] >= totaal * (n <= 36 ? 0.45 : 0.3)) beste = lijn; // lijnen blijven heel
    vakjes[y * n + x] = beste;
  }

  // Wit dat met de rand van het plaatje verbonden is = achtergrond (leeg). Wit binnenin (ogen, glimlichtjes) kleur je wel.
  const achter = new Uint8Array(n * n);
  const stapel: number[] = [];
  for (let i = 0; i < n; i++) stapel.push(i, (n - 1) * n + i, i * n, i * n + n - 1);
  while (stapel.length) {
    const i = stapel.pop()!;
    if (achter[i] || vakjes[i] !== WIT) continue;
    achter[i] = 1;
    const x = i % n;
    if (x > 0) stapel.push(i - 1);
    if (x < n - 1) stapel.push(i + 1);
    if (i >= n) stapel.push(i - n);
    if (i < n * (n - 1)) stapel.push(i + n);
  }

  const kleuren: Kleurplaat["kleuren"] = centra.map((c, k) => ({ hex: hex(c), naam: vertaaldMet("spel.illustratie.kleur", { a: k + 1 }) }));
  kleuren.push({ hex: "#ffffff", naam: vertaald("spel.illustratie.wit") });
  return sorteer({
    n,
    kleuren,
    vakjes: vakjes.map((v, i) => (achter[i] ? LEEG : lijnIsDonker && v === lijn ? RAND : v)),
  });
}
