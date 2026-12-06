// Foto's voor de inspiratiekaart klaarmaken, helemaal op het eigen toestel:
// 1. verkleinen tot maximaal 1600 pixels,
// 2. gezichten zoeken (MediaPipe, draait in de browser; model en code komen van onze eigen site),
// 3. gezichten en zelf aangetikte stukjes vervagen,
// 4. opnieuw opslaan als JPEG. Omdat de foto opnieuw getekend wordt, verdwijnen alle
//    EXIF-gegevens zoals GPS-locatie, datum en toestel vanzelf.
// De originele foto verlaat het toestel nooit.

import type { FaceDetector } from "@mediapipe/tasks-vision";

export const MAX_ZIJDE = 1600;

export interface Vlak {
  x: number; // midden, in pixels van de verkleinde foto
  y: number;
  rx: number; // halve breedte/hoogte van de ellips
  ry: number;
  bron: "auto" | "zelf";
}

export interface Bewerking {
  bron: HTMLCanvasElement; // verkleinde, nog onbewerkte foto (alleen in het geheugen)
  vlakken: Vlak[];
  herkenningGelukt: boolean;
}

// Foto inlezen en verkleinen. Draaiing volgens EXIF wordt door de browser toegepast.
export async function laadFoto(file: File): Promise<HTMLCanvasElement> {
  if (!file.type.startsWith("image/")) throw new Error("Kies een foto.");
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("Deze foto kan niet worden geopend. Probeer een JPG- of PNG-foto.");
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
        { wasmLoaderPath: "/gezichten/vision_wasm_internal.js", wasmBinaryPath: "/gezichten/vision_wasm_internal.wasm" },
        {
          baseOptions: { modelAssetPath: "/gezichten/blaze_face_full_range.tflite", delegate: "CPU" },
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

interface Box { x: number; y: number; w: number; h: number }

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
          gevonden.push({ x: x0 + b.originX, y: y0 + b.originY, w: b.width, h: b.height });
        }
      }
    }
  }

  // Dubbele vondsten samenvoegen (houd de grootste).
  gevonden.sort((a, b) => b.w * b.h - a.w * a.h);
  const uniek: Box[] = [];
  for (const b of gevonden) if (!uniek.some((u) => overlap(u, b) > 0.4)) uniek.push(b);

  // Ruim vervagen: ook haar, oren en kin.
  return uniek.map((b) => ({
    x: b.x + b.w / 2,
    y: b.y + b.h / 2 - b.h * 0.1,
    rx: b.w * 0.85,
    ry: b.h * 1.0,
    bron: "auto" as const,
  }));
}

// Vlak voor een tik op de foto (px, py in pixels van de foto).
export function zelfVlak(foto: HTMLCanvasElement, px: number, py: number): Vlak {
  const r = Math.max(24, Math.round(Math.min(foto.width, foto.height) * 0.09));
  return { x: px, y: py, rx: r, ry: r, bron: "zelf" };
}

// ---------------------------------------------------------------
// Vervagen en opslaan
// ---------------------------------------------------------------

// Tekent de foto met alle vlakken vervaagd. Werkt in elke browser (ook Safari): het stukje
// wordt sterk verkleind en weer vergroot, waardoor er geen herkenbare details overblijven.
export function tekenBewerkt(b: Bewerking, doel: HTMLCanvasElement) {
  const { bron, vlakken } = b;
  doel.width = bron.width;
  doel.height = bron.height;
  const ctx = doel.getContext("2d")!;
  ctx.drawImage(bron, 0, 0);
  const klein = document.createElement("canvas");
  for (const v of vlakken) {
    const x0 = Math.max(0, Math.floor(v.x - v.rx)), y0 = Math.max(0, Math.floor(v.y - v.ry));
    const x1 = Math.min(bron.width, Math.ceil(v.x + v.rx)), y1 = Math.min(bron.height, Math.ceil(v.y + v.ry));
    const w = x1 - x0, h = y1 - y0;
    if (w < 2 || h < 2) continue;
    // Ongeveer 6 blokjes over de breedte: genoeg om de plek te zien, te weinig voor een gezicht.
    klein.width = Math.max(2, Math.round(6 * w / Math.max(w, h)));
    klein.height = Math.max(2, Math.round(6 * h / Math.max(w, h)));
    const kc = klein.getContext("2d")!;
    kc.imageSmoothingEnabled = true;
    kc.drawImage(bron, x0, y0, w, h, 0, 0, klein.width, klein.height);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(v.x, v.y, v.rx, v.ry, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(klein, 0, 0, klein.width, klein.height, x0, y0, w, h);
    ctx.restore();
  }
}

// Nieuwe JPEG zonder EXIF/GPS.
export async function naarJpeg(b: Bewerking): Promise<Blob> {
  const c = document.createElement("canvas");
  tekenBewerkt(b, c);
  const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.85));
  if (!blob) throw new Error("De foto kon niet worden opgeslagen.");
  return blob;
}

export async function bereidVoor(file: File): Promise<Bewerking> {
  const bron = await laadFoto(file);
  try {
    const vlakken = await zoekGezichten(bron);
    return { bron, vlakken, herkenningGelukt: true };
  } catch (e) {
    console.warn("Gezichtsherkenning niet beschikbaar", e);
    return { bron, vlakken: [], herkenningGelukt: false };
  }
}
