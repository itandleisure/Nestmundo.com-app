// Foto's voor de inspiratiekaart klaarmaken, helemaal op het eigen toestel:
// 1. verkleinen tot maximaal 1600 pixels,
// 2. de ouder zet zelf smileys op gezichten (volledig afgedekt, niet vervaagd),
// 3. gezichten zoeken (MediaPipe, draait in de browser; model en code komen van onze eigen site) om na te
//    kijken of er een gezicht zonder smiley is; zo ja, dan bekijkt een beheerder de foto eerst,
// 4. opnieuw opslaan als JPEG. Omdat de foto opnieuw getekend wordt, verdwijnen alle
//    EXIF-gegevens zoals GPS-locatie, datum en toestel vanzelf.
// De originele foto verlaat het toestel nooit.

import type { FaceDetector } from "@mediapipe/tasks-vision";
import { ui } from "./taalpakket";
import { webBestand } from "./webadres";

export const MAX_ZIJDE = 1600;

export interface Vlak {
  x: number; // midden, in pixels van de verkleinde foto
  y: number;
  rx: number; // halve breedte/hoogte van de ellips
  ry: number;
  bron: "auto" | "zelf"; // auto = gezicht dat de app zag, zelf = smiley van de ouder
}

export interface Bewerking {
  bron: HTMLCanvasElement; // verkleinde, nog onbewerkte foto (alleen in het geheugen)
  vlakken: Vlak[];          // smileys die de ouder zette
  gevonden: Vlak[];         // gezichten die de app zag (alleen om na te kijken, niet zelf afgedekt)
  herkenningGelukt: boolean;
}

const binnen = (v: Vlak, x: number, y: number) => ((x - v.x) / v.rx) ** 2 + ((y - v.y) / v.ry) ** 2 <= 1;

// Gezichten die de app zag, maar waar geen smiley op staat.
export function openGezichten(b: Bewerking): Vlak[] {
  return b.gevonden.filter((g) => !b.vlakken.some((v) => binnen(v, g.x, g.y) || binnen(g, v.x, v.y)));
}

// Tik op de foto: op een smiley = weghalen; op een gezicht dat de app zag = passende smiley; anders een ronde smiley.
export function tikOpFoto(b: Bewerking, px: number, py: number): Bewerking {
  let raak = -1;
  b.vlakken.forEach((v, i) => { if (binnen(v, px, py)) raak = i; });
  if (raak >= 0) return { ...b, vlakken: b.vlakken.filter((_, i) => i !== raak) };
  const gezicht = b.gevonden.find((g) => binnen(g, px, py));
  const nieuw: Vlak = gezicht ? { ...gezicht, bron: "zelf" } : zelfVlak(b, px, py);
  return { ...b, vlakken: [...b.vlakken, nieuw] };
}

// Grenzen voor de straal van een smiley, zodat ze niet piepklein of enorm worden.
export function straalGrenzen(foto: HTMLCanvasElement): [number, number] {
  const kort = Math.min(foto.width, foto.height);
  return [Math.max(14, kort * 0.035), kort * 0.22];
}
const begrens = (r: number, [min, max]: [number, number]) => Math.round(Math.min(max, Math.max(min, r)));

// Laatst gezette smiley kleiner (factor < 1) of groter (factor > 1) maken.
export function schaalLaatste(b: Bewerking, factor: number): Bewerking {
  const i = b.vlakken.length - 1;
  if (i < 0) return b;
  const r = begrens(b.vlakken[i].rx * factor, straalGrenzen(b.bron));
  return { ...b, vlakken: b.vlakken.map((v, j) => (j === i ? { ...v, rx: r, ry: r } : v)) };
}

// Foto inlezen en verkleinen. Draaiing volgens EXIF wordt door de browser toegepast.
export async function laadFoto(file: File): Promise<HTMLCanvasElement> {
  if (!file.type.startsWith("image/")) throw new Error(ui("ui.lib.plekfoto.kies_een_foto"));
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error(ui("ui.lib.plekfoto.deze_foto_kan_niet_worden"));
  }
  const schaal = Math.min(1, MAX_ZIJDE / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bmp.width * schaal));
  c.height = Math.max(1, Math.round(bmp.height * schaal));
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c;
}

// ---------------------------------------------------------------
// Gezichten zoeken
// ---------------------------------------------------------------
let detector: Promise<FaceDetector> | null = null;

function laadDetector(): Promise<FaceDetector> {
  if (!detector) {
    detector = (async () => {
      const { FaceDetector } = await import("@mediapipe/tasks-vision");
      return FaceDetector.createFromOptions(
        { wasmLoaderPath: webBestand("/gezichten/vision_wasm_internal.js"), wasmBinaryPath: webBestand("/gezichten/vision_wasm_internal.wasm") },
        {
          baseOptions: { modelAssetPath: webBestand("/gezichten/blaze_face_full_range.tflite"), delegate: "CPU" },
          runningMode: "IMAGE",
          minDetectionConfidence: 0.35,
          minSuppressionThreshold: 0.3,
        },
      );
    })();
    detector.catch(() => { detector = null; });
  }
  return detector;
}

interface Box { x: number; y: number; w: number; h: number; score: number }

// Minimale zekerheid voor "hier staat een gezicht". Lager geeft veel vals alarm (knopen, vlaggen, handen).
const MIN_ZEKER = 0.6;

function overlap(a: Box, b: Box): number {
  const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const i = ix * iy;
  return i / Math.min(a.w * a.h, b.w * b.h);
}

// We zoeken in de hele foto én in uitsneden
// (2x2 tot 5x5 stukken), zodat kleinere gezichten verderop ook gevonden worden.
export async function zoekGezichten(foto: HTMLCanvasElement): Promise<Vlak[]> {
  const fd = await laadDetector();
  const W = foto.width, H = foto.height;
  const gevonden: Box[] = [];
  const stuk = document.createElement("canvas");

  for (const n of [1, 2, 3, 4, 5]) {
    const tw = W / n, th = H / n;
    const marge = n === 1 ? 0 : 0.2; // uitsneden overlappen, zodat een gezicht op de rand niet gemist wordt
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const x0 = Math.max(0, Math.floor(i * tw - tw * marge));
        const y0 = Math.max(0, Math.floor(j * th - th * marge));
        const x1 = Math.min(W, Math.ceil((i + 1) * tw + tw * marge));
        const y1 = Math.min(H, Math.ceil((j + 1) * th + th * marge));
        stuk.width = x1 - x0;
        stuk.height = y1 - y0;
        stuk.getContext("2d")!.drawImage(foto, x0, y0, stuk.width, stuk.height, 0, 0, stuk.width, stuk.height);
        const res = fd.detect(stuk);
        for (const d of res.detections) {
          const b = d.boundingBox;
          if (!b) continue;
          const score = d.categories?.[0]?.score ?? 0;
          if (score < MIN_ZEKER) continue;
          gevonden.push({ x: x0 + b.originX, y: y0 + b.originY, w: b.width, h: b.height, score });
        }
      }
    }
  }

  // Dubbele vondsten samenvoegen (houd de zekerste; die heeft meestal het strakste kader).
  gevonden.sort((a, b) => b.score - a.score);
  const uniek: Box[] = [];
  for (const b of gevonden) if (!uniek.some((u) => overlap(u, b) > 0.4)) uniek.push(b);

  // Ruim afdekken (ook haar, oren en kin), altijd als ronde smiley binnen vaste grenzen,
  // zodat alle smileys er hetzelfde uitzien.
  const grenzen = straalGrenzen(foto);
  return uniek.map((b) => {
    const r = begrens(Math.max(b.w * 0.85, b.h * 0.95), grenzen);
    return { x: b.x + b.w / 2, y: b.y + b.h / 2 - b.h * 0.1, rx: r, ry: r, bron: "auto" as const };
  });
}

// Vlak voor een tik op de foto (px, py in pixels van de foto). Staan er al smileys of gezichten,
// dan krijgt de nieuwe dezelfde grootte als de dichtstbijzijnde; anders een standaardmaat.
export function zelfVlak(b: Bewerking, px: number, py: number): Vlak {
  const grenzen = straalGrenzen(b.bron);
  const bekend = [...b.vlakken, ...b.gevonden];
  let r = Math.min(b.bron.width, b.bron.height) * 0.08;
  if (bekend.length) {
    const dichtst = bekend.reduce((a, v) => (Math.hypot(v.x - px, v.y - py) < Math.hypot(a.x - px, a.y - py) ? v : a));
    r = Math.min(dichtst.rx, dichtst.ry);
  }
  r = begrens(r, grenzen);
  return { x: px, y: py, rx: r, ry: r, bron: "zelf" };
}

// ---------------------------------------------------------------
// Afdekken en opslaan
// ---------------------------------------------------------------

// Tekent de foto met alle vlakken volledig afgedekt door een smiley-sticker.
// Bewust geen vervaging: van vervaagde gezichten kan AI soms weer iets herkenbaars maken.
// Onder een dicht vlak staat geen informatie meer, dus daar valt niets terug te halen.
export function tekenBewerkt(b: Bewerking, doel: HTMLCanvasElement, aanwijzen: Vlak[] = []) {
  const { bron, vlakken } = b;
  doel.width = bron.width;
  doel.height = bron.height;
  const ctx = doel.getContext("2d")!;
  ctx.drawImage(bron, 0, 0);
  for (const v of vlakken) {
    if (v.rx < 2 || v.ry < 2) continue;
    const s = Math.min(v.rx, v.ry);
    ctx.save();
    // Dicht vlak (geen doorschijnendheid).
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.ellipse(v.x, v.y, v.rx, v.ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#f6c945";
    ctx.fill();
    ctx.lineWidth = Math.max(2, s * 0.06);
    ctx.strokeStyle = "#d9a21b";
    ctx.stroke();
    // Ogen en mond.
    ctx.fillStyle = ctx.strokeStyle = "#3b2f1e";
    for (const dx of [-0.35, 0.35]) {
      ctx.beginPath();
      ctx.ellipse(v.x + dx * s, v.y - 0.22 * s, 0.09 * s, 0.13 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.lineWidth = Math.max(2, s * 0.08);
    ctx.lineCap = "round";
    ctx.arc(v.x, v.y + 0.02 * s, 0.45 * s, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
    ctx.restore();
  }
  // Alleen in het voorbeeld (nooit in de opgeslagen foto): gestippelde cirkel waar misschien nog een gezicht staat.
  for (const v of aanwijzen) {
    const s = Math.min(v.rx, v.ry);
    ctx.save();
    ctx.setLineDash([s * 0.25, s * 0.18]);
    ctx.lineWidth = Math.max(3, s * 0.08);
    ctx.strokeStyle = "#e0402a";
    ctx.beginPath();
    ctx.ellipse(v.x, v.y, v.rx, v.ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

// Nieuwe JPEG zonder EXIF/GPS.
export async function naarJpeg(b: Bewerking): Promise<Blob> {
  const c = document.createElement("canvas");
  tekenBewerkt(b, c);
  const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.85));
  if (!blob) throw new Error(ui("ui.lib.plekfoto.de_foto_kon_niet_worden"));
  return blob;
}

export async function bereidVoor(file: File): Promise<Bewerking> {
  const bron = await laadFoto(file);
  try {
    const gevonden = await zoekGezichten(bron);
    return { bron, vlakken: [], gevonden, herkenningGelukt: true };
  } catch (e) {
    console.warn("Gezichtsherkenning niet beschikbaar", e);
    return { bron, vlakken: [], gevonden: [], herkenningGelukt: false };
  }
}
