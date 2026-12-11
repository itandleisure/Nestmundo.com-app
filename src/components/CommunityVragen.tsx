import { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "../lib/session";
import { errText, supabase } from "../lib/supabase";
import { bewaarUitje, isNetwerkFout, leesUitje, metLimiet } from "../lib/offline";
import { MeldReactie } from "./PlekReacties";
import { ONDERWERPEN, kennerTekst, onderwerpVan, type Kennis } from "../lib/community";

interface Bericht {
  id: string; vraag_id: string | null; onderwerp: string; tekst: string; created_at: string; van_ons: boolean; status: string;
  mag_terugzetten: boolean; taal: string | null; vertaling: string | null; volg_ik?: boolean; nieuw?: boolean; opgelost?: boolean;
  kenner?: string | null; heeft_antwoord?: boolean;
}

const TAALNAAM: Record<string, string> = {
  nl: "het Nederlands", es: "het Spaans", en: "het Engels", de: "het Duits", fr: "het Frans", pt: "het Portugees", it: "het Italiaans",
};
const datum = (s: string) => new Date(s).toLocaleDateString("nl-NL", { day: "numeric", month: "long", year: "numeric" });

// Aantal vragen per land en onderwerp.
type Telling = { land: string; onderwerp: string; aantal: number };
export function useCommunityTellingen() {
  const [rijen, setRijen] = useState<Telling[]>([]);
  useEffect(() => {
    (async () => {
      const { data, error } = await metLimiet(supabase.rpc("community_aantallen"));
      if (!error && data) setRijen(data as Telling[]);
    })();
  }, []);
  return rijen;
}
// Aantal vragen per onderwerp (in één land, of in alle landen).
export function telPerOnderwerp(rijen: Telling[], land?: string | null) {
  const uit: Record<string, number> = {};
  for (const r of rijen) if (!land || r.land === land) uit[r.onderwerp] = (uit[r.onderwerp] ?? 0) + r.aantal;
  return uit;
}
export function useCommunityAantallen(land?: string | null) {
  return telPerOnderwerp(useCommunityTellingen(), land);
}

// Vragen zonder antwoord over landen die ik ken ("Kun jij helpen?").
export type HulpGevraagd = { land: string; aantal: number; nieuw: number };
export function useHulpGevraagd() {
  const { member } = useSession();
  const [lijst, setLijst] = useState<HulpGevraagd[]>([]);
  useEffect(() => {
    if (!member) return;
    const laad = async () => {
      const { data, error } = await metLimiet(supabase.rpc("community_hulp_gevraagd"));
      if (!error) setLijst(((data as HulpGevraagd[]) ?? []).filter((r) => r.aantal > 0));
    };
    laad();
    window.addEventListener("community-kennis", laad);
    return () => window.removeEventListener("community-kennis", laad);
  }, [member]);
  return lijst;
}
export async function hulpGezien() {
  await supabase.rpc("community_hulp_gezien");
  window.dispatchEvent(new Event("community-kennis"));
}

// Landen die ik ken (of het voorstel uit de verhuisroute).
export function useLandkennis() {
  const [kennis, setKennis] = useState<Kennis[] | null>(null);
  useEffect(() => {
    const laad = async () => {
      const { data, error } = await metLimiet(supabase.rpc("mijn_landkennis"));
      if (!error) setKennis((data as Kennis[]) ?? []);
    };
    laad();
    window.addEventListener("community-kennis", laad);
    return () => window.removeEventListener("community-kennis", laad);
  }, []);
  return kennis;
}

// Gevolgde vragen met nieuwe antwoorden (voor het bolletje en de melding op het ouderscherm).
export type NieuwAntwoord = { vraag_id: string; onderwerp: string; vraag: string; aantal: number; land?: string };
export function useNieuweAntwoorden() {
  const { family, member } = useSession();
  const taal = (member?.language || family?.language || "nl").slice(0, 2);
  const [lijst, setLijst] = useState<NieuwAntwoord[]>([]);
  useEffect(() => {
    if (!member) return;
    const laad = async () => {
      const { data, error } = await metLimiet(supabase.rpc("community_nieuwe_antwoorden", { p_taal: taal }));
      if (!error) setLijst((data as NieuwAntwoord[]) ?? []);
    };
    laad();
    window.addEventListener("community-gezien", laad);
    return () => window.removeEventListener("community-gezien", laad);
  }, [member, taal]);
  return lijst;
}

// Vragen en antwoorden van gezinnen in één onderwerp ("alle" = alles). Zonder namen, vertaald in de eigen taal.
export default function CommunityVragen({ onderwerp, land, alleenOpen, opNieuw }: { onderwerp: string; land: string; alleenOpen?: boolean; opNieuw?: () => void }) {
  const alle = onderwerp === "alle";
  const [nieuwOnderwerp, setNieuwOnderwerp] = useState("");
  const { family, member, session } = useSession();
  const uid = session?.user.id ?? "";
  const taal = (member?.language || family?.language || "nl").slice(0, 2);
  const [lijst, setLijst] = useState<Bericht[]>([]);
  const [offlineSinds, setOfflineSinds] = useState<string | null>(null);
  const [origineel, setOrigineel] = useState<Set<string>>(new Set());
  const [vraag, setVraag] = useState("");
  const [antwoord, setAntwoord] = useState<Record<string, string>>({});
  const [antwoordOpen, setAntwoordOpen] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [melding, setMelding] = useState("");
  const [melden, setMelden] = useState<Bericht | null>(null);
  const [bezig, setBezig] = useState(false);

  const laad = useCallback(async (vertaal = true) => {
    const { data, error } = await metLimiet(supabase.rpc("community_berichten", { p_onderwerp: alle ? null : onderwerp, p_taal: taal, p_land: land }));
    if (error && isNetwerkFout(error)) {
      const oud = uid ? leesUitje<Bericht[]>(uid, "community", `${land}:${onderwerp}`) : null;
      setOfflineSinds(oud?.tijd ?? "");
      setLijst(oud?.data ?? []);
      return;
    }
    if (error) return setErr(errText(error));
    const l = (data as Bericht[]) ?? [];
    setLijst(l); setOfflineSinds(null);
    if (uid) bewaarUitje(uid, "community", `${land}:${onderwerp}`, l);
    // Nieuwe antwoorden op gevolgde vragen zijn nu gezien (ze blijven in deze lijst nog als "Nieuw" gemarkeerd).
    const gezien = [...new Set(l.filter((b) => b.nieuw && b.vraag_id).map((b) => b.vraag_id as string))];
    if (vertaal && gezien.length) supabase.rpc("markeer_vragen_gezien", { p_vraag_ids: gezien }).then(() => window.dispatchEvent(new Event("community-gezien")));
    if (vertaal && l.some((b) => b.status === "zichtbaar" && !b.vertaling && b.taal !== taal)) {
      const { data: v, error: ve } = await supabase.functions.invoke("vertaal-tips", { body: { onderwerp, taal } });
      if (!ve && (v as { vertaald?: number })?.vertaald) laad(false);
    }
  }, [onderwerp, alle, taal, uid, land]);
  useEffect(() => { laad(); }, [laad]);

  const vragen = useMemo(() => lijst.filter((b) => !b.vraag_id && (!alleenOpen || (!b.heeft_antwoord && !b.opgelost && !b.van_ons))), [lijst, alleenOpen]);
  const antwoordenBij = (id: string) => lijst.filter((b) => b.vraag_id === id).sort((a, b) => a.created_at.localeCompare(b.created_at));

  async function plaats(vraagId: string | null) {
    const tekst = vraagId ? antwoord[vraagId] ?? "" : vraag;
    if (!family || !tekst.trim()) return;
    const ow = alle ? nieuwOnderwerp : onderwerp;
    if (!vraagId && !ow) return setErr("Kies eerst een onderwerp voor je vraag.");
    setErr(""); setMelding(""); setBezig(true);
    const { data, error } = await supabase.rpc("plaats_community_bericht", {
      p_family_id: family.id, p_onderwerp: vraagId ? null : ow, p_vraag_id: vraagId, p_tekst: tekst, p_land: land,
    });
    setBezig(false);
    if (error) return setErr(isNetwerkFout(error) ? "Geen internet: niet geplaatst. Probeer het straks opnieuw." : errText(error));
    const r = (data as { aangepast: boolean }[] | null)?.[0];
    if (r?.aangepast) setMelding("Geplaatst. We hebben namen, nummers, e-mailadressen of links eruit gehaald, voor jullie privacy.");
    if (vraagId) { setAntwoord((a) => ({ ...a, [vraagId]: "" })); setAntwoordOpen(null); } else setVraag("");
    laad(); opNieuw?.();
  }
  async function volg(q: Bericht) {
    const aan = !q.volg_ik;
    setLijst((l) => l.map((b) => (b.id === q.id ? { ...b, volg_ik: aan } : b)));
    const { error } = await supabase.rpc("volg_vraag", { p_vraag_id: q.id, p_volgen: aan });
    if (error) { setErr(errText(error)); laad(false); return; }
    setMelding(aan ? "Je volgt deze vraag. Komt er een antwoord, dan zie je dat op je startscherm." : "Je volgt deze vraag niet meer.");
  }
  async function opgelost(q: Bericht) {
    const aan = !q.opgelost;
    if (aan && !confirm("Is je vraag opgelost? Dan sluiten we hem: er kunnen geen nieuwe antwoorden meer bij. Je kunt hem later weer openen.")) return;
    const { error } = await supabase.rpc("zet_vraag_opgelost", { p_vraag_id: q.id, p_opgelost: aan });
    if (error) return setErr(errText(error));
    setMelding(aan ? "Fijn dat het is opgelost! De vraag is gesloten. Andere gezinnen kunnen de antwoorden nog wel lezen." : "De vraag staat weer open voor antwoorden.");
    laad(false);
  }
  async function weg(b: Bericht) {
    if (!confirm(b.vraag_id ? "Dit antwoord verwijderen?" : "Deze vraag verwijderen? De antwoorden verdwijnen ook.")) return;
    const { error } = await supabase.rpc("verwijder_gids_bericht", { p_id: b.id });
    if (error) return setErr(errText(error));
    laad(); opNieuw?.();
  }
  async function terug(b: Bericht) {
    const { error } = await supabase.rpc("zet_gids_bericht_terug", { p_id: b.id });
    if (error) return setErr(errText(error));
    laad();
  }

  const online = offlineSinds === null;
  const Tekst = ({ b }: { b: Bericht }) => <>
    <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{b.vertaling && !origineel.has(b.id) ? b.vertaling : b.tekst}</p>
    {b.vertaling && <p className="muted" style={{ margin: ".15rem 0 0", fontSize: ".85rem" }}>
      {origineel.has(b.id) ? "Origineel" : `Vertaald uit ${TAALNAAM[b.taal ?? ""] ?? "een andere taal"}`}{" · "}
      <button className="link" onClick={() => setOrigineel((s) => { const n = new Set(s); if (n.has(b.id)) n.delete(b.id); else n.add(b.id); return n; })}>
        {origineel.has(b.id) ? "Toon vertaling" : "Toon origineel"}
      </button>
    </p>}
    <p className="muted" style={{ margin: ".2rem 0 0", fontSize: ".85rem" }}>
      {b.van_ons ? "Jullie" : "Een gezin"}{b.kenner ? <span className="gv-kenner"> · {kennerTekst(b.kenner)}</span> : null} · {datum(b.created_at)}
      {online && <>{" · "}{b.van_ons
        ? <button className="link" onClick={() => weg(b)}>Verwijderen</button>
        : <button className="link" onClick={() => { setMelding(""); setMelden(b); }}>🚩 Melden</button>}</>}
    </p>
    {b.status === "verborgen" && <p className="error" style={{ margin: ".3rem 0" }}>
      Verborgen na een melding. Alleen jullie zien dit nu.
      {b.mag_terugzetten && <> <button className="link" onClick={() => terug(b)}>Terugzetten</button></>}
    </p>}
  </>;

  return (
    <div className="gv">
      {melding && <div className="ok">{melding}</div>}
      {!online && <p className="muted">📴 Geen internet. {offlineSinds ? "Je ziet de vragen van de laatste keer." : "Open dit een keer met internet om de vragen te zien."}</p>}
      {vragen.length === 0 && online && <p className="muted">{alleenOpen ? "Alle vragen hebben al een antwoord. Dank je wel!" : <>Nog geen vragen{alle ? "" : " over dit onderwerp"}. Stel de eerste!</>}</p>}
      {vragen.map((q) => {
        const antw = antwoordenBij(q.id);
        return (
          <div key={q.id} className={`gv-vraag ${q.opgelost ? "opgelost" : ""}`}>
            {q.opgelost && <span className="gv-opgelost">✅ Opgelost</span>}
            {alle && onderwerpVan(q.onderwerp) && <p className="gv-onderwerp">{onderwerpVan(q.onderwerp)!.icoon} {onderwerpVan(q.onderwerp)!.label}</p>}
            <Tekst b={q} />
            {antw.length > 0 && <div className="gv-antwoorden">
              {antw.map((a) => <div key={a.id} className={`gv-antwoord ${a.nieuw ? "nieuw" : ""}`}>{a.nieuw && <span className="gv-nieuw">Nieuw</span>}<Tekst b={a} /></div>)}
            </div>}
            {online && q.status === "zichtbaar" && !q.opgelost && <button className={`gv-volg ${q.volg_ik ? "aan" : ""}`} aria-pressed={!!q.volg_ik} onClick={() => volg(q)}>
              {q.volg_ik ? "🔔 Je volgt deze vraag" : "🔕 Volgen"}
            </button>}
            {online && q.van_ons && q.status === "zichtbaar" && <button className="gv-volg gv-oplos" onClick={() => opgelost(q)}>
              {q.opgelost ? "↺ Vraag weer openen" : "✅ Opgelost, sluit vraag"}
            </button>}
            {online && q.status === "zichtbaar" && !q.opgelost && (antwoordOpen === q.id ? <div style={{ marginTop: ".4rem" }}>
              <textarea value={antwoord[q.id] ?? ""} maxLength={1000} style={{ minHeight: 60 }} aria-label="Jouw antwoord"
                placeholder="Wat weet jij hierover?" onChange={(e) => setAntwoord((a) => ({ ...a, [q.id]: e.target.value }))} />
              <div className="row" style={{ marginTop: ".3rem" }}>
                <button disabled={bezig || !(antwoord[q.id] ?? "").trim()} onClick={() => plaats(q.id)}>Antwoord plaatsen</button>
                <button className="link" onClick={() => setAntwoordOpen(null)}>Annuleren</button>
              </div>
            </div> : <button className="link" style={{ marginTop: ".3rem" }} onClick={() => setAntwoordOpen(q.id)}>↩︎ Antwoorden{antw.length ? ` (${antw.length})` : ""}</button>)}
          </div>
        );
      })}
      {online && !alleenOpen && <>
        <label htmlFor="gv-nieuw" style={{ marginTop: ".6rem" }}>Stel een vraag</label>
        {alle && <select aria-label="Onderwerp" value={nieuwOnderwerp} onChange={(e) => setNieuwOnderwerp(e.target.value)} style={{ marginBottom: ".4rem" }}>
          <option value="">Kies een onderwerp…</option>
          {ONDERWERPEN.map((o) => <option key={o.id} value={o.id}>{o.icoon} {o.label}</option>)}
        </select>}
        <textarea id="gv-nieuw" value={vraag} maxLength={1000} onChange={(e) => setVraag(e.target.value)} style={{ minHeight: 60 }}
          placeholder="Bijv. hoe lang duurde dit bij jullie? Welke verhuizer raden jullie aan?" />
        <p className="muted" style={{ margin: ".2rem 0" }}>Andere gezinnen zien je naam niet. Telefoonnummers, e-mailadressen, links en de namen uit jullie gezin halen we er automatisch uit. Gezinnen met een andere taal lezen je vraag vertaald. Je volgt je eigen vraag automatisch: komt er een antwoord, dan zie je dat op je startscherm.</p>
        <button disabled={bezig || !vraag.trim()} onClick={() => plaats(null)}>Vraag plaatsen</button>
      </>}
      {err && <div className="error">{err}</div>}
      {melden && <MeldReactie reactie={melden} rpc="meld_gids_bericht" wat="bericht" sluit={() => setMelden(null)} gemeld={() => {
        setMelden(null);
        setMelding("Bedankt voor je melding. Het bericht is meteen verborgen en wordt bekeken.");
        laad(); opNieuw?.();
      }} />}
    </div>
  );
}
