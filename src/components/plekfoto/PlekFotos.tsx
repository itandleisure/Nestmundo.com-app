import { useCallback, useEffect, useState } from "react";
import { useSession } from "../../lib/session";
import { errText, supabase } from "../../lib/supabase";
import PlekFotoToevoegen from "./PlekFotoToevoegen";
import { ui } from "../../lib/taalpakket";

interface Foto { id: string; bestand: string; breedte: number | null; hoogte: number | null; created_at: string; van_ons: boolean; nummer?: number; uitgelicht?: boolean }

// Logo dat als laag over elke foto staat. Nieuw logo? Alleen dit pad aanpassen; de foto's zelf blijven schoon.
export const FOTO_LOGO = "/logo-donker.svg";
// Geen "afbeelding opslaan" via lang drukken of rechts klikken (een screenshot houdt dit niet tegen; daarvoor is het logo).
const geenOpslaan = { draggable: false, onContextMenu: (e: React.MouseEvent) => e.preventDefault() };

export const REDENEN: { id: string; tekst: string }[] = [
  { id: "kind", tekst: ui("ui.comp.plekfoto.plekfotos.er_staat_een_kind_herkenbaar") },
  { id: "persoon", tekst: ui("ui.comp.plekfoto.plekfotos.er_staat_een_volwassene_herkenbaar") },
  { id: "prive", tekst: ui("ui.comp.plekfoto.plekfotos.er_staan_privegegevens_op_zoals") },
  { id: "anders", tekst: ui("ui.comp.plekfoto.plekfotos.iets_anders") },
];

// Ondertekende links (10 minuten geldig): de foto's staan in een privé opslag en zijn alleen via de app te zien.
export async function fotoLinks(paden: string[]): Promise<Record<string, string>> {
  if (!paden.length) return {};
  const { data } = await supabase.storage.from("plek-fotos").createSignedUrls(paden, 600);
  const uit: Record<string, string> = {};
  for (const d of data ?? []) if (d.path && d.signedUrl) uit[d.path] = d.signedUrl;
  return uit;
}

// Foto's bij één plek op de kaart, met melden en (voor volwassenen) een foto toevoegen.
export default function PlekFotos({ plekRef, onUitgelicht }: { plekRef: string; onUitgelicht?: () => void }) {
  const { member } = useSession();
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [melden, setMelden] = useState<Foto | null>(null);
  const [melding, setMelding] = useState("");
  const [fout, setFout] = useState("");
  const [groot, setGroot] = useState<number | null>(null);
  const [beheerder, setBeheerder] = useState(false);
  const [ordenen, setOrdenen] = useState(false);

  const laad = useCallback(async () => {
    const { data, error } = await supabase.rpc("plek_fotos_bij", { p_plek_ref: plekRef });
    setFout(error ? errText(error) : "");
    const lijst = (data as Foto[]) ?? [];
    setFotos(lijst);
    setLinks(await fotoLinks(lijst.map((f) => f.bestand)));
  }, [plekRef]);

  useEffect(() => { laad(); }, [laad]);
  useEffect(() => {
    supabase.rpc("is_platform_admin").then(({ data }) => setBeheerder(data === true));
  }, []);

  // Beheerder: foto een plek naar voren (-1) of naar achteren (+1) schuiven en meteen opslaan.
  async function schuif(i: number, richting: -1 | 1) {
    const j = i + richting;
    if (j < 0 || j >= fotos.length) return;
    const nieuw = [...fotos];
    [nieuw[i], nieuw[j]] = [nieuw[j], nieuw[i]];
    setFotos(nieuw);
    const { error } = await supabase.rpc("admin_plek_fotos_volgorde", { p_plek_ref: plekRef, p_ids: nieuw.map((f) => f.id) });
    if (error) { setFout(errText(error)); laad(); }
  }

  async function lichtUit(f: Foto) {
    // Eerst de huidige volgorde vastleggen, zodat de rest op zijn plek blijft staan.
    await supabase.rpc("admin_plek_fotos_volgorde", { p_plek_ref: plekRef, p_ids: fotos.map((x) => x.id) });
    const { error } = await supabase.rpc("admin_plek_foto_uitlichten", { p_foto_id: f.id });
    if (error) setFout(errText(error));
    laad();
    onUitgelicht?.();
  }

  const volwassen = !!member && member.role !== "child";

  async function verwijder(f: Foto) {
    if (!confirm(ui("ui.comp.plekfoto.plekfotos.deze_foto_verwijderen"))) return;
    const { data, error } = await supabase.rpc("verwijder_plek_foto", { p_foto_id: f.id });
    if (!error && data) await supabase.storage.from("plek-fotos").remove([data as string]);
    laad();
  }

  return (
    <div>
      {melding && <div className="ok">{melding}</div>}
      {fout && <div className="error">{fout}</div>}
      {fotos.length === 0 ? (
        <p className="muted">{ui("ui.comp.plekfoto.plekfotos.nog_geen_foto_s_van")}</p>
      ) : (
        <div className="plekfoto-raster">
          {fotos.map((f, i) => (
            <figure key={f.id} className={`plekfoto${f.uitgelicht ? " uitgelicht" : ""}`}>
              {f.uitgelicht && <span className="plekfoto-ster">{ui("ui.comp.plekfoto.plekfotos.uitgelicht")}</span>}
              {links[f.bestand] ? (
                <button className="plekfoto-open" onClick={() => setGroot(i)} aria-label={ui("ui.comp.plekfoto.plekfotos.foto_groot_bekijken")}>
                  <img src={links[f.bestand]} alt={ui("ui.comp.plekfoto.plekfotos.foto_van_deze_plek")} loading="lazy" {...geenOpslaan} />
                  <img src={FOTO_LOGO} alt="" className="plekfoto-logo klein" {...geenOpslaan} />
                </button>
              ) : <div className="plekfoto-leeg" />}
              {ordenen ? (
                <figcaption className="plekfoto-orden">
                  <button className="secondary" onClick={() => schuif(i, -1)} disabled={i === 0} aria-label={ui("ui.comp.plekfoto.plekfotos.naar_voren")}>◀</button>
                  <button className={f.uitgelicht ? "" : "secondary"} onClick={() => lichtUit(f)}>
                    {f.uitgelicht ? "⭐ Uitgelicht" : "☆ Uitlichten"}
                  </button>
                  <button className="secondary" onClick={() => schuif(i, 1)} disabled={i === fotos.length - 1} aria-label={ui("ui.comp.plekfoto.plekfotos.naar_achteren")}>▶</button>
                </figcaption>
              ) : volwassen && (
                <figcaption>
                  {f.van_ons
                    ? <button className="link" onClick={() => verwijder(f)}>{ui("ui.comp.plekfoto.plekfotos.verwijderen")}</button>
                    : <button className="link" onClick={() => { setMelding(""); setMelden(f); }}>{ui("ui.comp.plekfoto.plekfotos.melden")}</button>}
                </figcaption>
              )}
            </figure>
          ))}
        </div>
      )}

      {beheerder && fotos.length > 0 && (
        <button className={ordenen ? "" : "secondary"} style={{ marginTop: ".75rem", width: "100%" }} onClick={() => setOrdenen((o) => !o)}>
          {ordenen ? ui("ui.comp.plekfoto.plekfotos.klaar_met_volgorde") : ui("ui.comp.plekfoto.plekfotos.volgorde_en_uitgelichte_foto_aanpassen")}
        </button>
      )}
      {ordenen && <p className="muted">{ui("ui.comp.plekfoto.plekfotos.met_en_schuif_je_een")}</p>}

      <div style={{ marginTop: "1rem" }}><PlekFotoToevoegen plekRef={plekRef} onGeplaatst={laad} /></div>

      {groot != null && fotos[groot] && (
        <FotoGroot fotos={fotos} links={links} start={groot} sluit={() => setGroot(null)} />
      )}

      {melden && (
        <MeldVenster
          foto={melden}
          beeld={links[melden.bestand]}
          sluit={() => setMelden(null)}
          gemeld={() => {
            setMelden(null);
            setMelding(ui("ui.comp.plekfoto.plekfotos.bedankt_voor_je_melding_de"));
            laad();
          }}
        />
      )}
    </div>
  );
}

// Schermvullend bekijken, met vegen of pijltjes naar de volgende foto. Het logo staat als laag erover.
function FotoGroot({ fotos, links, start, sluit }: {
  fotos: Foto[]; links: Record<string, string>; start: number; sluit: () => void;
}) {
  const [i, setI] = useState(start);
  const [veegStart, setVeegStart] = useState<number | null>(null);
  const f = fotos[i];
  const vorige = () => setI((x) => (x > 0 ? x - 1 : x));
  const volgende = () => setI((x) => (x < fotos.length - 1 ? x + 1 : x));

  useEffect(() => {
    const toets = (e: KeyboardEvent) => {
      if (e.key === "Escape") sluit();
      if (e.key === "ArrowLeft") setI((x) => (x > 0 ? x - 1 : x));
      if (e.key === "ArrowRight") setI((x) => (x < fotos.length - 1 ? x + 1 : x));
    };
    window.addEventListener("keydown", toets);
    const oud = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", toets); document.body.style.overflow = oud; };
  }, [sluit, fotos.length]);

  return (
    <div className="fotogroot" role="dialog" aria-modal="true" aria-label={ui("ui.comp.plekfoto.plekfotos.foto_groot_bekijken")}
      onTouchStart={(e) => setVeegStart(e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (veegStart == null) return;
        const dx = e.changedTouches[0].clientX - veegStart;
        if (dx > 50) vorige();
        if (dx < -50) volgende();
        setVeegStart(null);
      }}
      onClick={(e) => { if (e.target === e.currentTarget) sluit(); }}>
      <button className="fotogroot-sluit" onClick={sluit} aria-label={ui("ui.comp.plekfoto.plekfotos.sluiten")}>✕</button>
      <div className="fotogroot-vak">
        {links[f.bestand] && <img src={links[f.bestand]} alt={ui("ui.comp.plekfoto.plekfotos.foto_van_deze_plek")} {...geenOpslaan} />}
        <img src={FOTO_LOGO} alt="" className="plekfoto-logo" {...geenOpslaan} />
      </div>
      {fotos.length > 1 && (
        <div className="fotogroot-balk">
          <button className="fotogroot-pijl" onClick={vorige} disabled={i === 0} aria-label={ui("ui.comp.plekfoto.plekfotos.vorige_foto")}>‹</button>
          <span>{i + 1} / {fotos.length}</span>
          <button className="fotogroot-pijl" onClick={volgende} disabled={i === fotos.length - 1} aria-label={ui("ui.comp.plekfoto.plekfotos.volgende_foto")}>›</button>
        </div>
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
    if (!reden) return setErr(ui("ui.comp.plekfoto.plekfotos.kies_waarom_je_deze_foto"));
    setBezig(true);
    const { error } = await supabase.rpc("meld_plek_foto", { p_foto_id: foto.id, p_reden: reden, p_toelichting: toelichting || null });
    setBezig(false);
    if (error) return setErr(errText(error));
    gemeld();
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="meld-titel">
      <div className="card plekfoto-meld">
        <h2 id="meld-titel">{ui("ui.comp.plekfoto.plekfotos.foto_melden")}</h2>
        {beeld && <img src={beeld} alt="" className="plekfoto-meld-beeld" />}
        <p className="muted">{ui("ui.comp.plekfoto.plekfotos.de_foto_verdwijnt_meteen_van")}</p>
        {REDENEN.map((r) => (
          <label key={r.id} className="plekfoto-vinkje">
            <input type="radio" name="reden" value={r.id} checked={reden === r.id} onChange={() => setReden(r.id)} />
            <span>{r.tekst}</span>
          </label>
        ))}
        <label htmlFor="toelichting">{ui("ui.comp.plekfoto.plekfotos.toelichting_niet_verplicht")}</label>
        <textarea id="toelichting" maxLength={300} value={toelichting} onChange={(e) => setToelichting(e.target.value)}
          style={{ minHeight: 70 }} placeholder={ui("ui.comp.plekfoto.plekfotos.wat_zie_je_op_de")} />
        {err && <div className="error">{err}</div>}
        <div className="row" style={{ marginTop: ".75rem" }}>
          <button className="terra" disabled={bezig} onClick={verstuur}>{ui("ui.comp.plekfoto.plekfotos.foto_melden")}</button>
          <button className="secondary" onClick={sluit}>{ui("ui.comp.plekfoto.plekfotos.annuleren")}</button>
        </div>
      </div>
    </div>
  );
}
