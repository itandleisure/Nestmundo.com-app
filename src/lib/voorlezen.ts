import { supabase } from "./supabase";
import { bewaarOffline, leesOffline, metLimiet } from "./offline";

// Opnames bij de voorleesboekjes: papa, mama, opa of oma spreken een boekje in, bladzijde voor bladzijde.
// Alleen het eigen gezin hoort ze (privé opslag). Op de tablet worden beluisterde opnames bewaard, zodat het
// boekje ook zonder internet met die stem voorleest; bij uitloggen gaat dat weer weg (zie wisOffline).

const BUCKET = "voorlezen";
export const AUDIO_CACHE = "nestmundo-voorlezen";

export interface Opname {
  id: string;
  family_id: string;
  member_id: string;
  boek: string;
  pagina: number;
  bestand: string;
  duur_ms: number | null;
  created_at: string;
}

export interface Stem { member_id: string; naam: string; avatar: string; paginas: Record<number, Opname> }

// Alle opnames van het gezin (zonder internet: de laatst bekende lijst).
export async function laadOpnames(uid: string, familyId: string): Promise<Opname[]> {
  const { data, error } = await metLimiet(supabase.from("voorlees_opnames").select("*").eq("family_id", familyId));
  if (error || !data) return leesOffline<Opname[]>(uid, "voorlezen")?.data ?? [];
  bewaarOffline(uid, "voorlezen", data as Opname[]);
  return data as Opname[];
}

// Per boek: wie heeft er (een deel) ingesproken?
export function stemmenVoor(opnames: Opname[], boek: string, leden: { id: string; display_name: string; avatar: string }[]): Stem[] {
  const per: Record<string, Stem> = {};
  for (const o of opnames) {
    if (o.boek !== boek) continue;
    const lid = leden.find((l) => l.id === o.member_id);
    per[o.member_id] ??= { member_id: o.member_id, naam: lid?.display_name ?? "Iemand", avatar: lid?.avatar ?? "🙂", paginas: {} };
    per[o.member_id].paginas[o.pagina] = o;
  }
  return Object.values(per);
}

// Speelbare link naar een opname: eerst kijken of hij al op het toestel staat, anders ophalen en bewaren.
export async function opnameUrl(bestand: string): Promise<string | null> {
  const sleutel = `/voorlezen-opname/${bestand}`;
  try {
    const c = await caches.open(AUDIO_CACHE);
    const bewaard = await c.match(sleutel);
    if (bewaard) return URL.createObjectURL(await bewaard.blob());
    const { data } = await supabase.storage.from(BUCKET).createSignedUrl(bestand, 600);
    if (!data?.signedUrl) return null;
    const r = await fetch(data.signedUrl);
    if (!r.ok) return null;
    const blob = await r.blob();
    await c.put(sleutel, new Response(blob, { headers: { "Content-Type": blob.type } }));
    return URL.createObjectURL(blob);
  } catch {
    // Geen Cache API (of geen internet): dan rechtstreeks proberen.
    const { data } = await supabase.storage.from(BUCKET).createSignedUrl(bestand, 600).catch(() => ({ data: null }));
    return data?.signedUrl ?? null;
  }
}

// Opnemen met de microfoon van het toestel. Safari neemt op als mp4, de rest als webm.
export function opnameFormaat(): { mime: string; ext: string; type: string } {
  const opties = [
    { mime: "audio/webm;codecs=opus", ext: "webm", type: "audio/webm" },
    { mime: "audio/mp4", ext: "m4a", type: "audio/mp4" },
    { mime: "audio/ogg;codecs=opus", ext: "ogg", type: "audio/ogg" },
  ];
  const r = typeof MediaRecorder !== "undefined" ? opties.find((o) => MediaRecorder.isTypeSupported(o.mime)) : undefined;
  return r ?? { mime: "", ext: "webm", type: "audio/webm" };
}

export async function bewaarOpname(familyId: string, memberId: string, boek: string, pagina: number, blob: Blob, duurMs: number) {
  const type = blob.type.includes("mp4") ? { ext: "m4a", type: "audio/mp4" }
    : blob.type.includes("ogg") ? { ext: "ogg", type: "audio/ogg" } : { ext: "webm", type: "audio/webm" };
  const naam = `${familyId}/${memberId}/${boek}-${pagina}-${crypto.randomUUID().slice(0, 8)}.${type.ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(naam, blob, { contentType: type.type });
  if (error) throw new Error("Bewaren lukte niet. Is er internet?");
  const { data: oud, error: e2 } = await supabase.rpc("bewaar_voorlees_opname", {
    p_member_id: memberId, p_boek: boek, p_pagina: pagina, p_bestand: naam, p_duur_ms: Math.min(600000, Math.round(duurMs)),
  });
  if (e2) {
    await supabase.storage.from(BUCKET).remove([naam]);
    throw new Error("Bewaren lukte niet. Probeer het nog eens.");
  }
  if (oud) await supabase.storage.from(BUCKET).remove([oud as string]);
}

export async function wisOpname(o: Opname) {
  const { data: bestand, error } = await supabase.rpc("wis_voorlees_opname", { p_id: o.id });
  if (error) throw new Error("Weghalen lukte niet.");
  if (bestand) await supabase.storage.from(BUCKET).remove([bestand as string]);
}
