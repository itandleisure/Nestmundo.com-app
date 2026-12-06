import { useCallback, useEffect, useState } from "react";
import { useSession } from "../../lib/session";
import { errText, supabase } from "../../lib/supabase";
import PlekFotoToevoegen from "./PlekFotoToevoegen";

interface Foto { id: string; bestand: string; breedte: number | null; hoogte: number | null; created_at: string; van_ons: boolean }

export const REDENEN: { id: string; tekst: string }[] = [
  { id: "kind", tekst: "Er staat een kind herkenbaar op" },
  { id: "persoon", tekst: "Er staat een volwassene herkenbaar op" },
  { id: "prive", tekst: "Er staan privégegevens op, zoals een kenteken, huisnummer of naambordje" },
  { id: "anders", tekst: "Iets anders" },
];

// Ondertekende links: de foto's staan in een privé opslag en zijn alleen via de app te zien.
export async function fotoLinks(paden: string[]): Promise<Record<string, string>> {
  if (!paden.length) return {};
  const { data } = await supabase.storage.from("plek-fotos").createSignedUrls(paden, 3600);
  const uit: Record<string, string> = {};
  for (const d of data ?? []) if (d.path && d.signedUrl) uit[d.path] = d.signedUrl;
  return uit;
}

// Foto's bij één plek op de kaart, met melden en (voor volwassenen) een foto toevoegen.
export default function PlekFotos({ plekRef }: { plekRef: string }) {
  const { member } = useSession();
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [melden, setMelden] = useState<Foto | null>(null);
  const [melding, setMelding] = useState("");

  const laad = useCallback(async () => {
    const { data } = await supabase.rpc("plek_fotos_bij", { p_plek_ref: plekRef });
    const lijst = (data as Foto[]) ?? [];
    setFotos(lijst);
    setLinks(await fotoLinks(lijst.map((f) => f.bestand)));
  }, [plekRef]);

  useEffect(() => { laad(); }, [laad]);

  const volwassen = !!member && member.role !== "child";

  async function verwijder(f: Foto) {
    if (!confirm("Deze foto verwijderen?")) return;
    const { data, error } = await supabase.rpc("verwijder_plek_foto", { p_foto_id: f.id });
    if (!error && data) await supabase.storage.from("plek-fotos").remove([data as string]);
    laad();
  }

  return (
    <div>
      {melding && <div className="ok">{melding}</div>}
      {fotos.length === 0 ? (
        <p className="muted">Nog geen foto's van deze plek.</p>
      ) : (
        <div className="plekfoto-raster">
          {fotos.map((f) => (
            <figure key={f.id} className="plekfoto">
              {links[f.bestand] ? <img src={links[f.bestand]} alt="Foto van deze plek" loading="lazy" /> : <div className="plekfoto-leeg" />}
              {volwassen && (
                <figcaption>
                  {f.van_ons
                    ? <button className="link" onClick={() => verwijder(f)}>Verwijderen</button>
                    : <button className="link" onClick={() => { setMelding(""); setMelden(f); }}>🚩 Melden</button>}
                </figcaption>
              )}
            </figure>
          ))}
        </div>
      )}

      <div style={{ marginTop: "1rem" }}><PlekFotoToevoegen plekRef={plekRef} onGeplaatst={laad} /></div>

      {melden && (
        <MeldVenster
          foto={melden}
          beeld={links[melden.bestand]}
          sluit={() => setMelden(null)}
          gemeld={() => {
            setMelden(null);
            setMelding("Bedankt voor je melding. De foto is meteen verborgen en wordt bekeken.");
            laad();
          }}
        />
      )}
    </div>
  );
}

function MeldVenster({ foto, beeld, sluit, gemeld }: { foto: Foto; beeld?: string; sluit: () => void; gemeld: () => void }) {
  const [reden, setReden] = useState("");
  const [toelichting, setToelichting] = useState("");
  const [err, setErr] = useState("");
  const [bezig, setBezig] = useState(false);

  async function verstuur() {
    if (!reden) return setErr("Kies waarom je deze foto meldt.");
    setBezig(true);
    const { error } = await supabase.rpc("meld_plek_foto", { p_foto_id: foto.id, p_reden: reden, p_toelichting: toelichting || null });
    setBezig(false);
    if (error) return setErr(errText(error));
    gemeld();
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="meld-titel">
      <div className="card plekfoto-meld">
        <h2 id="meld-titel">Foto melden</h2>
        {beeld && <img src={beeld} alt="" className="plekfoto-meld-beeld" />}
        <p className="muted">De foto verdwijnt meteen van de kaart. Het gezin dat hem plaatste of iemand van Nestmundo bekijkt hem daarna. Zij zien niet wie de foto meldde.</p>
        {REDENEN.map((r) => (
          <label key={r.id} className="plekfoto-vinkje">
            <input type="radio" name="reden" value={r.id} checked={reden === r.id} onChange={() => setReden(r.id)} />
            <span>{r.tekst}</span>
          </label>
        ))}
        <label htmlFor="toelichting">Toelichting (niet verplicht)</label>
        <textarea id="toelichting" maxLength={300} value={toelichting} onChange={(e) => setToelichting(e.target.value)}
          style={{ minHeight: 70 }} placeholder="Wat zie je op de foto?" />
        {err && <div className="error">{err}</div>}
        <div className="row" style={{ marginTop: ".75rem" }}>
          <button className="terra" disabled={bezig} onClick={verstuur}>Foto melden</button>
          <button className="secondary" onClick={sluit}>Annuleren</button>
        </div>
      </div>
    </div>
  );
}
