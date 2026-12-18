import { laadFoto } from "./plekFoto";
import { meldOuders } from "./ouderPush";
import { supabase } from "./supabase";
import { ui } from "./taalpakket";

const BUCKET = "tekeningen";

export interface Tekening {
  id: string;
  family_id: string;
  member_id: string;
  les: string;
  leeftijd: "3-5" | "6-7" | "8-9" | "10-12";
  bestand: string;
  status: "nieuw" | "beoordeeld";
  minuten: number;
  sterren: number;
  bericht: string | null;
  in_boek: boolean;
  created_at: string;
  beoordeeld_at: string | null;
}

// Foto van de tekening: verkleinen op het toestel en opnieuw opslaan als JPEG.
// Doordat hij opnieuw getekend wordt, gaan GPS-locatie en andere EXIF-gegevens eraf.
export async function maakTekeningFoto(file: File): Promise<{ canvas: HTMLCanvasElement; blob: Blob }> {
  const groot = await laadFoto(file);
  const schaal = Math.min(1, 1200 / Math.max(groot.width, groot.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(groot.width * schaal);
  canvas.height = Math.round(groot.height * schaal);
  canvas.getContext("2d")!.drawImage(groot, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((ok, fout) =>
    canvas.toBlob((b) => (b ? ok(b) : fout(new Error(ui("ui.lib.tekeningen.foto_omzetten_lukte_niet")))), "image/jpeg", 0.85));
  return { canvas, blob };
}

export async function stuurTekening(familyId: string, memberId: string, les: string, leeftijd: string, foto: Blob) {
  const naam = `${familyId}/${memberId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from(BUCKET).upload(naam, foto, { contentType: "image/jpeg" });
  if (error) throw new Error(ui("ui.lib.tekeningen.de_foto_kon_niet_worden"));
  const { error: e2 } = await supabase.rpc("stuur_tekening", { p_member_id: memberId, p_les: les, p_leeftijd: leeftijd, p_bestand: naam });
  if (e2) throw new Error(e2.message.includes("genoeg") ? ui("ui.lib.tekeningen.je_hebt_vandaag_al_heel") : ui("ui.lib.tekeningen.versturen_lukte_niet_probeer_het"));
  meldOuders();
}

// Tijdelijke links (een uur) naar de foto's.
export async function tekeningLinks(paden: string[]): Promise<Record<string, string>> {
  if (!paden.length) return {};
  const { data } = await supabase.storage.from(BUCKET).createSignedUrls(paden, 3600);
  const uit: Record<string, string> = {};
  (data ?? []).forEach((l) => { if (l.path && l.signedUrl) uit[l.path] = l.signedUrl; });
  return uit;
}

export async function verwijderTekening(t: Tekening) {
  const { error } = await supabase.storage.from(BUCKET).remove([t.bestand]);
  if (error) throw new Error(ui("ui.lib.tekeningen.verwijderen_lukte_niet"));
  const { error: e2 } = await supabase.rpc("verwijder_tekening", { p_id: t.id });
  if (e2) throw new Error(ui("ui.lib.tekeningen.verwijderen_lukte_niet"));
}

// Alleen voor ouders: bewust delen via de deelknop van de telefoon (bijvoorbeeld naar opa en oma in een app).
export const kanDelen = () => typeof navigator !== "undefined" && "share" in navigator && "canShare" in navigator;

export async function deelTekening(url: string, titel: string) {
  const blob = await (await fetch(url)).blob();
  const file = new File([blob], `${titel.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.jpg`, { type: "image/jpeg" });
  if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: titel });
  else {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file); a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
}
