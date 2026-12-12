import { vertaaldMet } from "../../../../lib/taalpakket";
// Eigen foto of tekening omzetten naar een kleurplaat. Alles gebeurt op dit apparaat:
// de foto wordt nergens heen gestuurd en niet bewaard, alleen het kleine raster met kleuren.
import { sorteer, type Kleurplaat } from "./plaatjes";

type RGB = [number, number, number];
const afstand = (a: RGB, b: RGB) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
const hex = (c: RGB) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

export async function fotoNaarKleurplaat(bestand: File, n: number, aantalKleuren: number): Promise<Kleurplaat> {
  const bitmap = await createImageBitmap(bestand);
  const kant = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = n; canvas.height = n;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, (bitmap.width - kant) / 2, (bitmap.height - kant) / 2, kant, kant, 0, 0, n, n);
  bitmap.close();
  const data = ctx.getImageData(0, 0, n, n).data;
  const pixels: RGB[] = [];
  for (let i = 0; i < data.length; i += 4) pixels.push([data[i], data[i + 1], data[i + 2]]);

  // k-means: begin met kleuren die zo ver mogelijk uit elkaar liggen.
  const centra: RGB[] = [pixels[Math.floor(pixels.length / 2)]];
  while (centra.length < aantalKleuren) {
    let beste = pixels[0], verst = -1;
    for (const p of pixels) {
      const d = Math.min(...centra.map((c) => afstand(p, c)));
      if (d > verst) { verst = d; beste = p; }
    }
    if (verst < 200) break; // niet meer kleuren in de foto
    centra.push(beste);
  }
  let toewijzing = new Array<number>(pixels.length).fill(0);
  for (let ronde = 0; ronde < 12; ronde++) {
    toewijzing = pixels.map((p) => {
      let b = 0;
      for (let k = 1; k < centra.length; k++) if (afstand(p, centra[k]) < afstand(p, centra[b])) b = k;
      return b;
    });
    const som = centra.map(() => [0, 0, 0, 0]);
    pixels.forEach((p, i) => { const s = som[toewijzing[i]]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; });
    som.forEach((s, k) => { if (s[3]) centra[k] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
  }
  // Losse spikkels wegpoetsen: een vakje krijgt de kleur die rondom het vaakst voorkomt.
  const glad = toewijzing.map((v, i) => {
    const x = i % n, y = Math.floor(i / n);
    const tel = new Map<number, number>();
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= n || ny >= n) continue;
      const k = toewijzing[ny * n + nx];
      tel.set(k, (tel.get(k) ?? 0) + (dx === 0 && dy === 0 ? 2 : 1));
    }
    let beste = v;
    tel.forEach((t, k) => { if (t > (tel.get(beste) ?? 0)) beste = k; });
    return beste;
  });
  return sorteer({
    n,
    vakjes: glad,
    kleuren: centra.map((c, i) => ({ hex: hex(c), naam: vertaaldMet("spel.foto.kleur", { a: i + 1 }) })),
  });
}
