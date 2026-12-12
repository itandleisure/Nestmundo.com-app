import { opnameUrl, type Opname } from "./voorlezen";
import { ui } from "./taalpakket";

// Een ingesproken boekje bewaren als één geluidsbestand (WAV), bijvoorbeeld als herinnering aan de stem van oma.
// Alles gebeurt op het toestel: de opnames per bladzijde worden achter elkaar gezet, met een korte stilte ertussen.

const RATE = 22050;
const STILTE_S = 1.2;

export async function maakGeluidsbestand(opnames: Opname[]): Promise<Blob> {
  const ctx = new OfflineAudioContext(1, 1, RATE);
  const stukken: Float32Array[] = [];
  for (const o of [...opnames].sort((a, b) => a.pagina - b.pagina)) {
    const url = await opnameUrl(o.bestand);
    if (!url) throw new Error(ui("ui.lib.herinnering.een_opname_kon_niet_worden"));
    const buf = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
    if (url.startsWith("blob:")) URL.revokeObjectURL(url);
    // Naar mono: alle kanalen middelen.
    const mono = new Float32Array(buf.length);
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < d.length; i++) mono[i] += d[i] / buf.numberOfChannels;
    }
    stukken.push(mono, new Float32Array(Math.round(RATE * STILTE_S)));
  }
  const n = stukken.reduce((s, x) => s + x.length, 0);
  const wav = new DataView(new ArrayBuffer(44 + n * 2));
  const tekst = (p: number, s: string) => { for (let i = 0; i < s.length; i++) wav.setUint8(p + i, s.charCodeAt(i)); };
  tekst(0, "RIFF"); wav.setUint32(4, 36 + n * 2, true); tekst(8, "WAVE"); tekst(12, "fmt ");
  wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 1, true);
  wav.setUint32(24, RATE, true); wav.setUint32(28, RATE * 2, true); wav.setUint16(32, 2, true); wav.setUint16(34, 16, true);
  tekst(36, "data"); wav.setUint32(40, n * 2, true);
  let p = 44;
  for (const s of stukken) for (let i = 0; i < s.length; i++, p += 2) wav.setInt16(p, Math.max(-1, Math.min(1, s[i])) * 0x7fff, true);
  return new Blob([wav.buffer], { type: "audio/wav" });
}

export async function deelOfDownload(blob: Blob, naam: string) {
  const file = new File([blob], naam, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: naam }); return; }
    catch (e) { if ((e as Error).name === "AbortError") return; /* anders: downloaden */ }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file); a.download = naam; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
