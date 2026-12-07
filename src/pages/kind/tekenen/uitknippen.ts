// Knipt een tekening los van het witte papier, op het toestel zelf: pixels die op de papierkleur lijken
// worden doorzichtig, en de foto wordt bijgesneden tot de tekening. Zo kan de vis echt "zwemmen".

export async function laadCanvas(url: string): Promise<HTMLCanvasElement> {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = url;
  await img.decode();
  const c = document.createElement("canvas");
  const schaal = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight));
  c.width = Math.round(img.naturalWidth * schaal);
  c.height = Math.round(img.naturalHeight * schaal);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

export function knipUit(bron: HTMLCanvasElement): string {
  const schaal = Math.min(1, 600 / Math.max(bron.width, bron.height));
  const w = Math.max(1, Math.round(bron.width * schaal)), h = Math.max(1, Math.round(bron.height * schaal));
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bron, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  const p = img.data;

  // Papierkleur per stukje (grof raster), want licht valt vaak ongelijk over het papier.
  const G = 8, gw = Math.ceil(w / G), gh = Math.ceil(h / G);
  const papier = new Float32Array(gw * gh);
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
    const waarden: number[] = [];
    for (let y = gy * G; y < Math.min(h, gy * G + G); y += 2) for (let x = gx * G; x < Math.min(w, gx * G + G); x += 2) {
      const i = (y * w + x) * 4;
      waarden.push(p[i] + p[i + 1] + p[i + 2]);
    }
    waarden.sort((a, b) => a - b);
    papier[gy * gw + gx] = waarden[Math.floor(waarden.length * 0.85)] ?? 765;
  }
  // Gladstrijken: het papier rond lijnen is lichter dan de lijn zelf, neem het lichtste van de buren.
  const glad = new Float32Array(papier.length);
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
    let m = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const yy = gy + dy, xx = gx + dx;
      if (yy >= 0 && yy < gh && xx >= 0 && xx < gw) m = Math.max(m, papier[yy * gw + xx]);
    }
    glad[gy * gw + gx] = m;
  }

  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    const r = p[i], g = p[i + 1], b = p[i + 2];
    const helder = r + g + b;
    const ref = glad[Math.floor(y / G) * gw + Math.floor(x / G)];
    const kleur = Math.max(r, g, b) - Math.min(r, g, b); // kleurpotlood telt ook als het licht is
    const verschil = Math.max(ref - helder, kleur * 2.2 - 40);
    const a = Math.max(0, Math.min(255, (verschil - 45) * 4));
    p[i + 3] = a;
    if (a > 120) {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
  }
  ctx.putImageData(img, 0, 0);
  if (maxX < 0 || maxX - minX < 10 || maxY - minY < 10) return c.toDataURL("image/png");
  const marge = 6;
  minX = Math.max(0, minX - marge); minY = Math.max(0, minY - marge);
  maxX = Math.min(w - 1, maxX + marge); maxY = Math.min(h - 1, maxY + marge);
  const uit = document.createElement("canvas");
  uit.width = maxX - minX + 1; uit.height = maxY - minY + 1;
  uit.getContext("2d")!.drawImage(c, minX, minY, uit.width, uit.height, 0, 0, uit.width, uit.height);
  return uit.toDataURL("image/png");
}
