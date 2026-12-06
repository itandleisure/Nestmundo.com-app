import { useEffect, useRef, useState } from "react";
import { useSession } from "../../lib/session";
import { errText, supabase } from "../../lib/supabase";
import { bereidVoor, naarJpeg, tekenBewerkt, zelfVlak, type Bewerking } from "../../lib/plekFoto";

// De waarschuwing staat bovenaan en blijft in beeld zolang je een foto toevoegt.
export function FotoWaarschuwing() {
  return (
    <div className="plekfoto-let-op" role="note">
      <strong>Let op: deze foto zien andere gezinnen in Nestmundo</strong>
      <p>Je foto komt op de kaart bij deze plek. Andere gezinnen in de app kunnen hem zien.</p>
      <ul>
        <li>Fotografeer de plek, zoals het speeltoestel, de ingang of het uitzicht.</li>
        <li>Zet geen kinderen of andere mensen herkenbaar in beeld, ook je eigen kinderen niet.</li>
        <li>Laat geen kentekens, huisnummers of naambordjes zien.</li>
      </ul>
    </div>
  );
}

interface Props {
  plekRef: string;
  onGeplaatst?: () => void;
}

export default function PlekFotoToevoegen({ plekRef, onGeplaatst }: Props) {
  const { family, member } = useSession();
  const [open, setOpen] = useState(false);
  const [bezig, setBezig] = useState<"" | "zoeken" | "plaatsen">("");
  const [bw, setBw] = useState<Bewerking | null>(null);
  const [gecontroleerd, setGecontroleerd] = useState(false);
  const [err, setErr] = useState("");
  const [klaar, setKlaar] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const kiezer = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (bw && canvas.current) tekenBewerkt(bw, canvas.current);
  }, [bw]);

  // Alleen volwassenen plaatsen foto's.
  if (!family || !member || member.role === "child") return null;

  function reset() {
    setBw(null);
    setGecontroleerd(false);
    setErr("");
    if (kiezer.current) kiezer.current.value = "";
  }

  async function kies(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    reset();
    setKlaar(false);
    setBezig("zoeken");
    try {
      setBw(await bereidVoor(file));
    } catch (x) {
      setErr(errText(x));
    } finally {
      setBezig("");
    }
  }

  function tik(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!bw || !canvas.current) return;
    const r = canvas.current.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * bw.bron.width;
    const py = ((e.clientY - r.top) / r.height) * bw.bron.height;
    setBw({ ...bw, vlakken: [...bw.vlakken, zelfVlak(bw.bron, px, py)] });
    setGecontroleerd(false); // na een wijziging opnieuw bevestigen
  }

  function ongedaan() {
    if (!bw) return;
    const i = bw.vlakken.map((v) => v.bron).lastIndexOf("zelf");
    if (i < 0) return;
    setBw({ ...bw, vlakken: bw.vlakken.filter((_, j) => j !== i) });
  }

  async function plaats() {
    if (!bw || !gecontroleerd || !family) return;
    setBezig("plaatsen");
    setErr("");
    const pad = `${family.id}/${crypto.randomUUID()}.jpg`;
    try {
      const jpeg = await naarJpeg(bw);
      const up = await supabase.storage.from("plek-fotos").upload(pad, jpeg, { contentType: "image/jpeg", upsert: false });
      if (up.error) throw up.error;
      const { error } = await supabase.rpc("plaats_plek_foto", {
        p_family_id: family.id,
        p_plek_ref: plekRef,
        p_bestand: pad,
        p_breedte: bw.bron.width,
        p_hoogte: bw.bron.height,
        p_gezichten_vervaagd: bw.vlakken.filter((v) => v.bron === "auto").length,
        p_niemand_herkenbaar: true,
      });
      if (error) {
        await supabase.storage.from("plek-fotos").remove([pad]);
        throw error;
      }
      reset();
      setKlaar(true);
      setOpen(false);
      onGeplaatst?.();
    } catch (x) {
      setErr(errText(x));
    } finally {
      setBezig("");
    }
  }

  if (!open) {
    return (
      <div>
        {klaar && <div className="ok">Bedankt! Je foto staat nu bij deze plek.</div>}
        <button onClick={() => { setOpen(true); setKlaar(false); }}>📷 Foto van deze plek toevoegen</button>
      </div>
    );
  }

  const auto = bw?.vlakken.filter((v) => v.bron === "auto").length ?? 0;
  const zelf = bw?.vlakken.filter((v) => v.bron === "zelf").length ?? 0;

  return (
    <div className="card plekfoto-toevoegen">
      <h2>Foto toevoegen</h2>
      <FotoWaarschuwing />

      <input ref={kiezer} type="file" accept="image/*" onChange={kies} hidden />
      {!bw && !bezig && (
        <div className="row" style={{ marginTop: ".75rem" }}>
          <button onClick={() => kiezer.current?.click()}>Kies een foto</button>
          <button className="secondary" onClick={() => { reset(); setOpen(false); }}>Annuleren</button>
        </div>
      )}

      {bezig === "zoeken" && <p className="muted">Even kijken of er gezichten op de foto staan. Dat gebeurt alleen op je eigen toestel.</p>}

      {bw && (
        <>
          <div className="plekfoto-voorbeeld">
            <canvas ref={canvas} onPointerUp={tik} aria-label="Voorbeeld van je foto. Tik op een stukje om het te vervagen." />
          </div>
          {!bw.herkenningGelukt ? (
            <p className="error">Automatisch vervagen lukte niet op dit toestel. Tik zelf op elk gezicht om het te vervagen.</p>
          ) : auto > 0 ? (
            <p className="ok">We hebben {auto === 1 ? "1 gezicht" : `${auto} gezichten`} vervaagd. Kijk zelf nog even goed.</p>
          ) : (
            <p className="muted">We zagen geen gezichten. Kijk zelf nog even goed, mensen ver weg vinden we niet altijd.</p>
          )}
          <p className="muted">
            Tik op de foto om een stukje extra te vervagen, zoals een persoon, kenteken of naambordje.
            Locatie- en toestelgegevens halen we automatisch uit de foto.
          </p>
          <div className="row">
            {zelf > 0 && <button className="secondary" onClick={ongedaan}>Laatste vervaging terugdraaien</button>}
            <button className="secondary" onClick={() => { reset(); kiezer.current?.click(); }}>Andere foto kiezen</button>
          </div>

          <label className="plekfoto-vinkje">
            <input type="checkbox" checked={gecontroleerd} onChange={(e) => setGecontroleerd(e.target.checked)} />
            <span>Ik heb gecontroleerd dat er niemand herkenbaar op staat.</span>
          </label>

          {err && <div className="error">{err}</div>}
          <div className="row">
            <button className="terra" disabled={!gecontroleerd || bezig === "plaatsen"} onClick={plaats}>
              {bezig === "plaatsen" ? "Bezig met plaatsen…" : "Foto plaatsen"}
            </button>
            <button className="secondary" onClick={() => { reset(); setOpen(false); }}>Annuleren</button>
          </div>
        </>
      )}
      {!bw && err && <div className="error">{err}</div>}
    </div>
  );
}
