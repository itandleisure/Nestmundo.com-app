import { useCallback, useEffect, useState } from "react";
import { useSession } from "../lib/session";
import { errText, supabase } from "../lib/supabase";
import { bewaarUitje, isNetwerkFout, leesUitje, metLimiet } from "../lib/offline";

interface Reactie {
  id: string; tekst: string; created_at: string; van_ons: boolean; status: string; mag_terugzetten: boolean;
  taal: string | null; vertaling: string | null;
}

const TAALNAAM: Record<string, string> = {
  nl: "het Nederlands", es: "het Spaans", en: "het Engels", de: "het Duits", fr: "het Frans", pt: "het Portugees", it: "het Italiaans",
};

const REDENEN = [
  { id: "persoonsgegevens", tekst: "Er staan namen, telefoonnummers of andere persoonsgegevens in" },
  { id: "ongepast", tekst: "Ongepast of niet geschikt voor gezinnen" },
  { id: "reclame", tekst: "Reclame of spam" },
  { id: "anders", tekst: "Iets anders" },
];

const datum = (s: string) => new Date(s).toLocaleDateString("nl-NL", { day: "numeric", month: "long", year: "numeric" });

// Eigen gezinsnotitie: alleen jullie gezin ziet hem.
export function PlekNotitie({ plekRef }: { plekRef: string }) {
  const { family, session } = useSession();
  const uid = session?.user.id ?? "";
  const [offline, setOffline] = useState(false);
  const [tekst, setTekst] = useState("");
  const [bewaard, setBewaard] = useState("");
  const [status, setStatus] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!family) return;
    metLimiet(supabase.rpc("mijn_plek_notitie", { p_family_id: family.id, p_plek_ref: plekRef })).then(({ data, error }) => {
      if (error && isNetwerkFout(error)) {
        // Geen internet: de notitie van de vorige keer tonen (alleen lezen).
        const t = (uid && leesUitje<string>(uid, "notities", plekRef)?.data) || "";
        setOffline(true); setTekst(t); setBewaard(t);
        return;
      }
      const t = ((data as { tekst: string }[]) ?? [])[0]?.tekst ?? "";
      setOffline(false); setTekst(t); setBewaard(t);
      if (!error && uid) bewaarUitje(uid, "notities", plekRef, t);
    });
  }, [family, plekRef, uid]);

  async function bewaar() {
    if (!family) return;
    setErr(""); setStatus("");
    const { error } = await supabase.rpc("bewaar_plek_notitie", { p_family_id: family.id, p_plek_ref: plekRef, p_tekst: tekst });
    if (error) return setErr(errText(error));
    setBewaard(tekst.trim());
    if (uid) bewaarUitje(uid, "notities", plekRef, tekst.trim());
    setStatus(tekst.trim() ? "Notitie bewaard." : "Notitie weggehaald.");
  }

  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>📝 Onze notitie</h2>
      <p className="muted" style={{ marginTop: 0 }}>Alleen jullie gezin ziet dit. Handig voor "hier parkeren" of "neem waterschoenen mee".</p>
      <textarea value={tekst} maxLength={2000} onChange={(e) => { setTekst(e.target.value); setStatus(""); }} readOnly={offline}
        style={{ minHeight: 80 }} aria-label="Notitie voor ons gezin" />
      {offline && <p className="muted" style={{ margin: ".2rem 0 0" }}>Zonder internet kun je de notitie lezen, maar niet aanpassen.</p>}
      {err && <div className="error">{err}</div>}
      {status && <div className="ok">{status}</div>}
      {tekst.trim() !== bewaard && <button style={{ marginTop: ".5rem" }} onClick={bewaar}>Bewaren</button>}
    </div>
  );
}

// Reacties voor alle gezinnen, zonder namen.
export function PlekReacties({ plekRef }: { plekRef: string }) {
  const { family, member, session } = useSession();
  const uid = session?.user.id ?? "";
  const [offlineSinds, setOfflineSinds] = useState<string | null>(null);
  const taal = (member?.language || family?.language || "nl").slice(0, 2);
  const [origineel, setOrigineel] = useState<Set<string>>(new Set());
  const [lijst, setLijst] = useState<Reactie[]>([]);
  const [tekst, setTekst] = useState("");
  const [err, setErr] = useState("");
  const [melding, setMelding] = useState("");
  const [melden, setMelden] = useState<Reactie | null>(null);
  const [bezig, setBezig] = useState(false);

  const laad = useCallback(async (vertaal = true) => {
    const { data, error } = await metLimiet(supabase.rpc("plek_reacties_bij", { p_plek_ref: plekRef, p_taal: taal }));
    if (error && isNetwerkFout(error)) {
      // Geen internet: de tips van de vorige keer dat dit uitje open stond.
      const oud = uid ? leesUitje<Reactie[]>(uid, "tips", plekRef) : null;
      setOfflineSinds(oud?.tijd ?? "");
      setLijst(oud?.data ?? []);
      return;
    }
    const l = (data as Reactie[]) ?? [];
    setLijst(l);
    setOfflineSinds(null);
    if (!error && uid) bewaarUitje(uid, "tips", plekRef, l);
    // Tips in een andere (of nog onbekende) taal één keer laten vertalen, daarna opnieuw laden.
    if (vertaal && l.some((r) => r.status === "zichtbaar" && !r.vertaling && r.taal !== taal)) {
      const { data: v, error } = await supabase.functions.invoke("vertaal-tips", { body: { plek_ref: plekRef, taal } });
      if (!error && (v as { vertaald?: number })?.vertaald) laad(false);
    }
  }, [plekRef, taal, uid]);
  useEffect(() => { laad(); }, [laad]);
  useEffect(() => {
    const opnieuw = () => laad();
    window.addEventListener("online", opnieuw);
    return () => window.removeEventListener("online", opnieuw);
  }, [laad]);

  async function plaats() {
    if (!family || !tekst.trim()) return;
    setErr(""); setBezig(true);
    const { error } = await supabase.rpc("plaats_plek_reactie", { p_family_id: family.id, p_plek_ref: plekRef, p_tekst: tekst });
    setBezig(false);
    if (error) return setErr(errText(error));
    setTekst("");
    laad();
  }
  async function weg(r: Reactie) {
    if (!confirm("Deze reactie verwijderen?")) return;
    const { error } = await supabase.rpc("verwijder_plek_reactie", { p_id: r.id });
    if (error) return setErr(errText(error));
    laad();
  }
  async function terug(r: Reactie) {
    const { error } = await supabase.rpc("zet_plek_reactie_terug", { p_id: r.id });
    if (error) return setErr(errText(error));
    laad();
  }

  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>💬 Tips van gezinnen</h2>
      {melding && <div className="ok">{melding}</div>}
      {offlineSinds !== null && <p className="muted">📴 Geen internet. {offlineSinds
        ? "Je ziet de tips van de laatste keer dat je dit uitje opende."
        : "Open dit uitje een keer met internet, dan zie je de tips daarna ook zonder internet."}</p>}
      {lijst.length === 0 && offlineSinds === null && <p className="muted">Nog geen tips. Wat moeten andere gezinnen weten?</p>}
      {lijst.map((r) => (
        <div key={r.id} className="reactie">
          <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{r.vertaling && !origineel.has(r.id) ? r.vertaling : r.tekst}</p>
          {r.vertaling && (
            <p className="muted" style={{ margin: ".15rem 0 0", fontSize: ".85rem" }}>
              {origineel.has(r.id) ? "Origineel" : `Vertaald uit ${TAALNAAM[r.taal ?? ""] ?? "een andere taal"}`}
              {" · "}
              <button className="link" onClick={() => setOrigineel((s) => { const n = new Set(s); if (n.has(r.id)) n.delete(r.id); else n.add(r.id); return n; })}>
                {origineel.has(r.id) ? "Toon vertaling" : "Toon origineel"}
              </button>
            </p>
          )}
          <p className="muted" style={{ margin: ".2rem 0 0" }}>
            {r.van_ons ? "Jullie" : "Een gezin"} · {datum(r.created_at)}
            {offlineSinds === null && <>{" · "}
            {r.van_ons
              ? <button className="link" onClick={() => weg(r)}>Verwijderen</button>
              : <button className="link" onClick={() => { setMelding(""); setMelden(r); }}>🚩 Melden</button>}</>}
          </p>
          {r.status === "verborgen" && <p className="error" style={{ margin: ".3rem 0" }}>
            Verborgen na een melding. Alleen jullie zien hem nu.
            {r.mag_terugzetten && <> <button className="link" onClick={() => terug(r)}>Terugzetten</button></>}
          </p>}
        </div>
      ))}
      {offlineSinds === null && <>
      <label htmlFor="reactie-nieuw" style={{ marginTop: ".75rem", display: "block" }}>Tip voor andere gezinnen</label>
      <textarea id="reactie-nieuw" value={tekst} maxLength={500} onChange={(e) => setTekst(e.target.value)}
        style={{ minHeight: 70 }} placeholder="Bijv. veel schaduw, ijsjes bij de ingang, in augustus erg druk" />
      <p className="muted" style={{ margin: ".2rem 0" }}>Andere gezinnen zien je naam niet. Zet er geen namen of telefoonnummers in. Gezinnen met een andere taal zien je tip automatisch vertaald.</p>
      {err && <div className="error">{err}</div>}
      <button disabled={bezig || !tekst.trim()} onClick={plaats}>Plaatsen</button>
      </>}

      {melden && <MeldReactie reactie={melden} sluit={() => setMelden(null)} gemeld={() => {
        setMelden(null);
        setMelding("Bedankt voor je melding. De reactie is meteen verborgen en wordt bekeken.");
        laad();
      }} />}
    </div>
  );
}

// Meldvenster, ook gebruikt voor vragen in de Verhuisgids (andere rpc).
export function MeldReactie({ reactie, sluit, gemeld, rpc = "meld_plek_reactie", wat = "reactie" }: {
  reactie: { id: string; tekst: string }; sluit: () => void; gemeld: () => void; rpc?: string; wat?: string;
}) {
  const [reden, setReden] = useState("");
  const [toelichting, setToelichting] = useState("");
  const [err, setErr] = useState("");
  const [bezig, setBezig] = useState(false);

  async function verstuur() {
    if (!reden) return setErr(`Kies waarom je deze ${wat} meldt.`);
    setBezig(true);
    const { error } = await supabase.rpc(rpc, { p_id: reactie.id, p_reden: reden, p_toelichting: toelichting || null });
    setBezig(false);
    if (error) return setErr(errText(error));
    gemeld();
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="meldreactie-titel">
      <div className="card">
        <h2 id="meldreactie-titel">{wat === "reactie" ? "Reactie" : "Bericht"} melden</h2>
        <blockquote className="muted" style={{ margin: "0 0 .5rem" }}>{reactie.tekst}</blockquote>
        <p className="muted">{wat === "reactie"
          ? "De reactie verdwijnt meteen. Het gezin dat hem schreef of iemand van Nestmundo bekijkt hem daarna."
          : "Het bericht verdwijnt meteen. Het gezin dat het schreef of iemand van Nestmundo bekijkt het daarna."} Niemand ziet wie meldde.</p>
        {REDENEN.map((r) => (
          <label key={r.id} className="plekfoto-vinkje">
            <input type="radio" name="reden" value={r.id} checked={reden === r.id} onChange={() => setReden(r.id)} />
            <span>{r.tekst}</span>
          </label>
        ))}
        <label htmlFor="mr-toel">Toelichting (niet verplicht)</label>
        <textarea id="mr-toel" maxLength={300} value={toelichting} onChange={(e) => setToelichting(e.target.value)} style={{ minHeight: 70 }} />
        {err && <div className="error">{err}</div>}
        <div className="row" style={{ marginTop: ".75rem" }}>
          <button className="terra" disabled={bezig} onClick={verstuur}>Melden</button>
          <button className="secondary" onClick={sluit}>Annuleren</button>
        </div>
      </div>
    </div>
  );
}
