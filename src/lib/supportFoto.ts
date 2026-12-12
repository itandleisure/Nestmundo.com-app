import { laadFoto } from "./plekFoto";
import { supabase } from "./supabase";
import { ui } from "./taalpakket";

const BUCKET = "support-fotos";

// Verkleint de foto op het toestel en slaat hem opnieuw op als JPEG.
// Doordat hij opnieuw getekend wordt, gaan GPS-locatie en andere EXIF-gegevens eraf.
export async function maakSupportFoto(file: File): Promise<Blob> {
  const c = await laadFoto(file);
  return new Promise((ok, fout) => c.toBlob((b) => (b ? ok(b) : fout(new Error(ui("ui.lib.supportfoto.foto_omzetten_lukte_niet")))), "image/jpeg", 0.85));
}

export async function uploadSupportFoto(ticketId: string, foto: Blob) {
  const naam = `${ticketId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from(BUCKET).upload(naam, foto, { contentType: "image/jpeg" });
  if (error) throw new Error(ui("ui.lib.supportfoto.de_foto_kon_niet_worden"));
}

// Tijdelijke links (een uur) naar de foto's bij een vraag.
export async function supportFotoLinks(ticketId: string): Promise<string[]> {
  const { data } = await supabase.storage.from(BUCKET).list(ticketId, { sortBy: { column: "created_at", order: "asc" } });
  const paden = (data ?? []).filter((f) => f.name.endsWith(".jpg")).map((f) => `${ticketId}/${f.name}`);
  if (!paden.length) return [];
  const { data: links } = await supabase.storage.from(BUCKET).createSignedUrls(paden, 3600);
  return (links ?? []).map((l) => l.signedUrl).filter(Boolean) as string[];
}
