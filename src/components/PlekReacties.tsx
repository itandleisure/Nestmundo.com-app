import { useCallback, useEffect, useState } from "react";
import { useSession } from "../lib/session";
import { taalnaam, ui, uiv, datumTaal } from "../lib/taalpakket";
import { errText, supabase } from "../lib/supabase";
import { bewaarUitje, isNetwerkFout, leesUitje, metLimiet } from "../lib/offline";

interface Reactie {
  id: string; tekst: string; created_at: string; van_ons: boolean; status: string; mag_terugzetten: boolean;
  taal: string | null; vertaling: string | null;
}


const REDENEN = [
  { id: "persoonsgegevens", tekst: ui("ui.comp.plekreacties.er_staan_namen_telefoonnummers_of") },
  { id: "ongepast", tekst: ui("ui.comp.plekreacties.ongepast_of_niet_geschikt_voor") },
  { id: "reclame", tekst: ui("ui.comp.plekreacties.reclame_of_spam") },
  { id: "anders", tekst: ui("ui.comp.plekreacties.iets_anders") },
];

const datum = (s: string) => new Date(s).toLocaleDateString(datumTaal(), { day: "numeric", month: "long", year: "numeric" });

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
    setStatus(tekst.trim() ? ui("ui.comp.plekreacties.notitie_bewaard") : ui("ui.comp.plekreacties.notitie_weggehaald"));
  }

  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>{ui("ui.comp.plekreacties.onze_notitie")}</h2>
      <p className="muted" style={{ marginTop: 0 }}>{ui("ui.comp.plekreacties.alleen_jullie_gezin_ziet_dit")}</p>
      <textarea value={tekst} maxLength={2000} onChange={(e) => { setTekst(e.target.value); setStatus(""); }} readOnly={offline}
        style={{ minHeight: 80 }} aria-label={ui("ui.comp.plekreacties.notitie_voor_ons_gezin")} />
      {offline && <p className="muted" style={{ margin: ".2rem 0 0" }}>{ui("ui.comp.plekreacties.zonder_internet_kun_je_de")}</p>}
      {err && <div className="error">{err}</div>}
      {status && <div className="ok">{status}</div>}
      {tekst.trim() !== bewaard && <button style={{ marginTop: ".5rem" }} onClick={bewaar}>{ui("ui.comp.plekreacties.bewaren")}</button>}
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
    if (!confirm(ui("ui.comp.plekreacties.deze_reactie_verwijderen"))) return;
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
      <h2 style={{ marginTop: 0 }}>{ui("ui.comp.plekreacties.tips_van_gezinnen")}</h2>
      {melding && <div className="ok">{melding}</div>}
      {offlineSinds !== null && <p className="muted">{uiv("ui.comp.plekreacties.geen_internet_a", { a: offlineSinds
        ? ui("ui.comp.plekreacties.je_ziet_de_tips_van")
        : ui("ui.comp.plekreacties.open_dit_uitje_een_keer") })}</p>}
      {lijst.length === 0 && offlineSinds === null && <p className="muted">{ui("ui.comp.plekreacties.nog_geen_tips_wat_moeten")}</p>}
      {lijst.map((r) => (
        <div key={r.id} className="reactie">
          <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{r.vertaling && !origineel.has(r.id) ? r.vertaling : r.tekst}</p>
          {r.vertaling && (
            <p className="muted" style={{ margin: ".15rem 0 0", fontSize: ".85rem" }}>
              {origineel.has(r.id) ? ui("ui.comp.plekreacties.origineel") : uiv("ui.comp.plekreacties.vertaald_uit_a", { a: taalnaam(r.taal, undefined, true) ?? ui("ui.comp.plekreacties.een_andere_taal") })}
              {" · "}
              <button className="link" onClick={() => setOrigineel((s) => { const n = new Set(s); if (n.has(r.id)) n.delete(r.id); else n.add(r.id); return n; })}>
                {origineel.has(r.id) ? ui("ui.comp.plekreacties.toon_vertaling") : ui("ui.comp.plekreacties.toon_origineel")}
              </button>
            </p>
          )}
          <p className="muted" style={{ margin: ".2rem 0 0" }}>
            {r.van_ons ? ui("ui.comp.plekreacties.jullie") : ui("ui.comp.plekreacties.een_gezin")} · {datum(r.created_at)}
            {offlineSinds === null && <>{" · "}
            {r.van_ons
              ? <button className="link" onClick={() => weg(r)}>{ui("ui.comp.plekreacties.verwijderen")}</button>
              : <button className="link" onClick={() => { setMelding(""); setMelden(r); }}>{ui("ui.comp.plekreacties.melden")}</button>}</>}
          </p>
          {r.status === "verborgen" && <p className="error" style={{ margin: ".3rem 0" }}>{ui("ui.comp.plekreacties.verborgen_na_een_melding_alleen")}{r.mag_terugzetten && <> <button className="link" onClick={() => terug(r)}>{ui("ui.comp.plekreacties.terugzetten")}</button></>}
          </p>}
        </div>
      ))}
      {offlineSinds === null && <>
      <label htmlFor="reactie-nieuw" style={{ marginTop: ".75rem", display: "block" }}>{ui("ui.comp.plekreacties.tip_voor_andere_gezinnen")}</label>
      <textarea id="reactie-nieuw" value={tekst} maxLength={500} onChange={(e) => setTekst(e.target.value)}
        style={{ minHeight: 70 }} placeholder={ui("ui.comp.plekreacties.bijv_veel_schaduw_ijsjes_bij")} />
      <p className="muted" style={{ margin: ".2rem 0" }}>{ui("ui.comp.plekreacties.andere_gezinnen_zien_je_naam")}{" "}{ui("ui.comp.communityvragen.blijft_staan_na_stoppen")}</p>
      {err && <div className="error">{err}</div>}
      <button disabled={bezig || !tekst.trim()} onClick={plaats}>{ui("ui.comp.plekreacties.plaatsen")}</button>
      </>}

      {melden && <MeldReactie reactie={melden} sluit={() => setMelden(null)} gemeld={() => {
        setMelden(null);
        setMelding(ui("ui.comp.plekreacties.bedankt_voor_je_melding_de"));
        laad();
      }} />}
    </div>
  );
}

// Meldvenster, ook gebruikt voor vragen in de Verhuisgids (andere rpc).
export function MeldReactie({ reactie, sluit, gemeld, rpc = "meld_plek_reactie", wat = "reactie" }: {
  reactie: { id: string; tekst: string }; sluit: () => void; gemeld: () => void; rpc?: string; wat?: string;
}) {
  // "reactie" of "bericht", in de taal van de lezer.
  const woord = ui(`ui.comp.plekreacties.woord.${wat}`);
  const [reden, setReden] = useState("");
  const [toelichting, setToelichting] = useState("");
  const [err, setErr] = useState("");
  const [bezig, setBezig] = useState(false);

  async function verstuur() {
    if (!reden) return setErr(uiv("ui.comp.plekreacties.kies_waarom_je_deze_wat", { wat: woord }));
    setBezig(true);
    const { error } = await supabase.rpc(rpc, { p_id: reactie.id, p_reden: reden, p_toelichting: toelichting || null });
    setBezig(false);
    if (error) return setErr(errText(error));
    gemeld();
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="meldreactie-titel">
      <div className="card">
        <h2 id="meldreactie-titel">{uiv("ui.comp.plekreacties.a_melden", { a: woord[0].toUpperCase() + woord.slice(1) })}</h2>
        <blockquote className="muted" style={{ margin: "0 0 .5rem" }}>{reactie.tekst}</blockquote>
        <p className="muted">{uiv("ui.comp.plekreacties.a_niemand_ziet_wie_meldde", { a: wat === "bericht"
          ? ui("ui.comp.plekreacties.het_bericht_verdwijnt_meteen_het")
          : uiv("ui.comp.plekreacties.de_wat_verdwijnt_meteen_het", { wat: woord }) })}</p>
        {REDENEN.map((r) => (
          <label key={r.id} className="plekfoto-vinkje">
            <input type="radio" name="reden" value={r.id} checked={reden === r.id} onChange={() => setReden(r.id)} />
            <span>{r.tekst}</span>
          </label>
        ))}
        <label htmlFor="mr-toel">{ui("ui.comp.plekreacties.toelichting_niet_verplicht")}</label>
        <textarea id="mr-toel" maxLength={300} value={toelichting} onChange={(e) => setToelichting(e.target.value)} style={{ minHeight: 70 }} />
        {err && <div className="error">{err}</div>}
        <div className="row" style={{ marginTop: ".75rem" }}>
          <button className="terra" disabled={bezig} onClick={verstuur}>{ui("ui.comp.plekreacties.melden_2")}</button>
          <button className="secondary" onClick={sluit}>{ui("ui.comp.plekreacties.annuleren")}</button>
        </div>
      </div>
    </div>
  );
}
