import { useEffect, useRef, useState } from "react";
import { useSession } from "../../lib/session";
import { errText, supabase } from "../../lib/supabase";
import { bereidVoor, naarJpeg, openGezichten, schaalLaatste, tekenBewerkt, tikOpFoto, type Bewerking } from "../../lib/plekFoto";
import { ui, uiv } from "../../lib/taalpakket";

// De waarschuwing staat bovenaan en blijft in beeld zolang je een foto toevoegt.
export function FotoWaarschuwing() {
  return (
    <div className="plekfoto-let-op" role="note">
      <strong>{ui("ui.comp.plekfoto.plekfototoevoegen.let_op_deze_foto_zien")}</strong>
      <p>{ui("ui.comp.plekfoto.plekfototoevoegen.je_foto_komt_op_de")}</p>
      <ul>
        <li>{ui("ui.comp.plekfoto.plekfototoevoegen.fotografeer_de_plek_zoals_het")}</li>
        <li>{ui("ui.comp.plekfoto.plekfototoevoegen.zet_geen_kinderen_of_andere")}</li>
        <li>{ui("ui.comp.plekfoto.plekfototoevoegen.laat_geen_kentekens_huisnummers_of")}</li>
      </ul>
      <p>{ui("ui.comp.plekfoto.plekfototoevoegen.staat_er_toch_iemand_op")}</p>
      <p>{ui("ui.comp.plekfoto.plekfototoevoegen.foto_blijft_onherkenbaar")}</p>
    </div>
  );
}

interface Props {
  plekRef: string;
  onGeplaatst?: () => void;
}

const MAX_PER_KEER = 10;

interface Gekozen { id: string; bw: Bewerking; bekeken: boolean; duim: string }

// Een klein plaatje van de bewerkte foto (met afgedekte stukjes) voor de strook bovenaan.
function duimVan(bw: Bewerking) {
  const c = document.createElement("canvas");
  tekenBewerkt(bw, c);
  const k = document.createElement("canvas");
  const schaal = 160 / Math.max(c.width, c.height);
  k.width = Math.max(1, Math.round(c.width * schaal));
  k.height = Math.max(1, Math.round(c.height * schaal));
  k.getContext("2d")!.drawImage(c, 0, 0, k.width, k.height);
  return k.toDataURL("image/jpeg", 0.7);
}

// Eén of meer foto's tegelijk kiezen. De ouder zet zelf smileys op gezichten en bekijkt elke foto.
// Ziet de app (op het eigen toestel) nog een gezicht zonder smiley, dan gaat die foto eerst naar een beheerder.
export default function PlekFotoToevoegen({ plekRef, onGeplaatst }: Props) {
  const { family, member } = useSession();
  const [open, setOpen] = useState(false);
  const [bezig, setBezig] = useState<"" | "zoeken" | "plaatsen">("");
  const [voortgang, setVoortgang] = useState("");
  const [fotos, setFotos] = useState<Gekozen[]>([]);
  const [huidig, setHuidig] = useState(0);
  const [gecontroleerd, setGecontroleerd] = useState(false);
  const [err, setErr] = useState("");
  const [klaar, setKlaar] = useState(0);
  const [klaarControle, setKlaarControle] = useState(0);
  const [twijfelOk, setTwijfelOk] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const kiezer = useRef<HTMLInputElement>(null);

  const bw = fotos[huidig]?.bw ?? null;
  const [aanwijzen, setAanwijzen] = useState(false);
  useEffect(() => {
    if (bw && canvas.current) tekenBewerkt(bw, canvas.current, aanwijzen ? openGezichten(bw) : []);
  }, [bw, aanwijzen]);

  // Alleen volwassenen plaatsen foto's.
  if (!family || !member || member.role === "child") return null;

  function reset() {
    setFotos([]);
    setHuidig(0);
    setGecontroleerd(false);
    setErr("");
    if (kiezer.current) kiezer.current.value = "";
  }

  async function kies(e: React.ChangeEvent<HTMLInputElement>) {
    const lijst = Array.from(e.target.files ?? []);
    if (kiezer.current) kiezer.current.value = "";
    if (!lijst.length) return;
    setErr("");
    setKlaar(0);
    const ruimte = MAX_PER_KEER - fotos.length;
    if (lijst.length > ruimte) setErr(uiv("ui.comp.plekfoto.plekfototoevoegen.je_kunt_max_per_keer", { MAX_PER_KEER, b: Math.max(0, ruimte) }));
    const nieuw: Gekozen[] = [];
    setBezig("zoeken");
    for (const [i, file] of lijst.slice(0, Math.max(0, ruimte)).entries()) {
      setVoortgang(uiv("ui.algemeen.a_van_b", { a: i + 1, b: Math.min(lijst.length, ruimte) }));
      try {
        const b = await bereidVoor(file);
        nieuw.push({ id: crypto.randomUUID(), bw: b, bekeken: false, duim: duimVan(b) });
      } catch (x) {
        setErr(errText(x));
      }
    }
    setBezig("");
    setVoortgang("");
    if (!nieuw.length) return;
    const start = fotos.length;
    setFotos((f) => {
      const alles = [...f, ...nieuw];
      alles[start] = { ...alles[start], bekeken: true };
      return alles;
    });
    setHuidig(start);
    setGecontroleerd(false);
  }

  function zetHuidig(bewerkt: Bewerking) {
    setFotos((f) => f.map((x, i) => (i === huidig ? { ...x, bw: bewerkt, duim: duimVan(bewerkt) } : x)));
    setGecontroleerd(false); // na een wijziging opnieuw bevestigen
    setTwijfelOk(false);
  }

  function kijk(i: number) {
    setHuidig(i);
    setFotos((f) => f.map((x, j) => (j === i ? { ...x, bekeken: true } : x)));
  }

  function tik(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!bw || !canvas.current) return;
    const r = canvas.current.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * bw.bron.width;
    const py = ((e.clientY - r.top) / r.height) * bw.bron.height;
    zetHuidig(tikOpFoto(bw, px, py));
  }

  function ongedaan() {
    if (!bw) return;
    const i = bw.vlakken.map((v) => v.bron).lastIndexOf("zelf");
    if (i < 0) return;
    zetHuidig({ ...bw, vlakken: bw.vlakken.filter((_, j) => j !== i) });
  }

  function schaal(factor: number) {
    if (bw) zetHuidig(schaalLaatste(bw, factor));
  }

  function haalWeg() {
    const rest = fotos.filter((_, i) => i !== huidig);
    const n = Math.max(0, Math.min(huidig, rest.length - 1));
    setFotos(rest.map((x, j) => (j === n ? { ...x, bekeken: true } : x)));
    setHuidig(n);
  }

  const allesBekeken = fotos.length > 0 && fotos.every((f) => f.bekeken);

  // Foto's waarop de app nog een gezicht zonder smiley ziet (of waar nakijken niet lukte).
  const twijfel = fotos.map((f, i) => ({ i, open: openGezichten(f.bw).length, mislukt: !f.bw.herkenningGelukt }))
    .filter((x) => x.open > 0 || x.mislukt);

  async function plaats() {
    if (!fotos.length || !gecontroleerd || !allesBekeken || !family) return;
    if (twijfel.some((t) => t.open > 0) && !twijfelOk) return;
    setBezig("plaatsen");
    setErr("");
    let gelukt = 0;
    let controle = 0;
    const over: Gekozen[] = [];
    for (const [i, f] of fotos.entries()) {
      setVoortgang(uiv("ui.algemeen.a_van_b", { a: i + 1, b: fotos.length }));
      const pad = `${family.id}/${crypto.randomUUID()}.jpg`;
      try {
        const jpeg = await naarJpeg(f.bw);
        const up = await supabase.storage.from("plek-fotos").upload(pad, jpeg, { contentType: "image/jpeg", upsert: false });
        if (up.error) throw up.error;
        const { error } = await supabase.rpc("plaats_plek_foto", {
          p_family_id: family.id,
          p_plek_ref: plekRef,
          p_bestand: pad,
          p_breedte: f.bw.bron.width,
          p_hoogte: f.bw.bron.height,
          p_gezichten_vervaagd: f.bw.vlakken.length,
          p_niemand_herkenbaar: true,
          p_open_gezichten: openGezichten(f.bw).length,
          p_ter_controle: !f.bw.herkenningGelukt || openGezichten(f.bw).length > 0,
        });
        if (error) {
          await supabase.storage.from("plek-fotos").remove([pad]);
          throw error;
        }
        gelukt++;
        if (!f.bw.herkenningGelukt || openGezichten(f.bw).length > 0) controle++;
      } catch (x) {
        setErr(errText(x));
        over.push(f);
      }
    }
    setBezig("");
    setVoortgang("");
    if (gelukt) onGeplaatst?.();
    if (over.length) {
      // Wat niet lukte blijft staan, zodat je het opnieuw kunt proberen.
      setFotos(over);
      setHuidig(0);
      setKlaar(gelukt);
      setKlaarControle(controle);
      return;
    }
    reset();
    setKlaar(gelukt);
    setKlaarControle(controle);
    setOpen(false);
  }

  if (!open) {
    return (
      <div>
        {klaar > klaarControle && <div className="ok">{uiv("ui.comp.plekfoto.plekfototoevoegen.bedankt_a_nu_bij_deze", { a: klaar - klaarControle === 1 ? ui("ui.comp.plekfoto.plekfototoevoegen.je_foto_staat") : uiv("ui.comp.plekfoto.plekfototoevoegen.je_a_foto_s_staan", { a: klaar - klaarControle }) })}</div>}
        {klaarControle > 0 && <div className="ok">{uiv("ui.comp.plekfoto.plekfototoevoegen.a_eerst_door_nestmundo_bekeken", { a: klaarControle === 1 ? ui("ui.comp.plekfoto.plekfototoevoegen.een_foto_wordt") : `${klaarControle} foto's worden`, b: klaarControle === 1 ? ui("ui.comp.plekfoto.plekfototoevoegen.komt_hij") : ui("ui.comp.plekfoto.plekfototoevoegen.komen_ze") })}</div>}
        <button onClick={() => { setOpen(true); setKlaar(0); }}>{ui("ui.comp.plekfoto.plekfototoevoegen.foto_s_van_deze_plek")}</button>
      </div>
    );
  }

  const zelf = bw?.vlakken.length ?? 0;
  const nogTeBekijken = fotos.filter((f) => !f.bekeken).length;

  return (
    <div className="card plekfoto-toevoegen">
      <h2>{ui("ui.comp.plekfoto.plekfototoevoegen.foto_s_toevoegen")}</h2>
      <FotoWaarschuwing />

      <input ref={kiezer} type="file" accept="image/*" multiple onChange={kies} hidden />
      {!fotos.length && !bezig && (
        <>
          <p className="muted">{uiv("ui.comp.plekfoto.plekfototoevoegen.je_kunt_tot_max_per", { MAX_PER_KEER })}</p>
          <div className="row" style={{ marginTop: ".75rem" }}>
            <button onClick={() => kiezer.current?.click()}>{ui("ui.comp.plekfoto.plekfototoevoegen.kies_foto_s")}</button>
            <button className="secondary" onClick={() => { reset(); setOpen(false); }}>{ui("ui.comp.plekfoto.plekfototoevoegen.annuleren")}</button>
          </div>
        </>
      )}

      {bezig === "zoeken" && <p className="muted">{uiv("ui.comp.plekfoto.plekfototoevoegen.foto_s_klaarzetten_voortgang_dat", { voortgang })}</p>}

      {fotos.length > 1 && (
        <div className="plekfoto-strook" role="tablist" aria-label={ui("ui.comp.plekfoto.plekfototoevoegen.gekozen_foto_s")}>
          {fotos.map((f, i) => (
            <button key={f.id} role="tab" aria-selected={i === huidig} className={`plekfoto-duim ${i === huidig ? "aan" : ""}`}
              onClick={() => kijk(i)} aria-label={uiv("ui.comp.plekfoto.plekfototoevoegen.foto_ab", { a: i + 1, b: f.bekeken ? ", bekeken" : ui("ui.comp.plekfoto.plekfototoevoegen.nog_niet_bekeken") })}>
              <img src={f.duim} alt="" />
              {f.bekeken && <span className="plekfoto-duim-vink">✓</span>}
            </button>
          ))}
        </div>
      )}

      {bw && (
        <>
          {fotos.length > 1 && <p className="muted" style={{ margin: ".4rem 0 0" }}>{uiv("ui.comp.plekfoto.plekfototoevoegen.foto_a_van_length", { a: huidig + 1, length: fotos.length })}</p>}
          <div className="plekfoto-voorbeeld">
            <canvas ref={canvas} onPointerUp={tik} aria-label={ui("ui.comp.plekfoto.plekfototoevoegen.voorbeeld_van_je_foto_tik")} />
          </div>
          {zelf > 0 && (
            <div className="plekfoto-smileybalk" role="group" aria-label={ui("ui.comp.plekfoto.plekfototoevoegen.laatste_smiley_aanpassen")}>
              <span className="plekfoto-smileybalk-titel">{ui("ui.comp.plekfoto.plekfototoevoegen.laatste_smiley")}</span>
              <div className="plekfoto-smileybalk-maat">
                <button className="secondary" onClick={() => schaal(0.8)} aria-label={ui("ui.comp.plekfoto.plekfototoevoegen.laatste_smiley_kleiner_maken")}>{ui("ui.comp.plekfoto.plekfototoevoegen.kleiner")}</button>
                <button className="secondary" onClick={() => schaal(1.25)} aria-label={ui("ui.comp.plekfoto.plekfototoevoegen.laatste_smiley_groter_maken")}>{ui("ui.comp.plekfoto.plekfototoevoegen.groter")}</button>
              </div>
              <button className="plekfoto-smileybalk-weg" onClick={ongedaan}>{ui("ui.comp.plekfoto.plekfototoevoegen.laatste_smiley_weghalen")}</button>
            </div>
          )}
          <div className="plekfoto-acties">
            {huidig < fotos.length - 1 && <button onClick={() => kijk(huidig + 1)}>{ui("ui.comp.plekfoto.plekfototoevoegen.volgende_foto")}</button>}
            {fotos.length < MAX_PER_KEER && !bezig && <button className="secondary" onClick={() => kiezer.current?.click()}>{ui("ui.comp.plekfoto.plekfototoevoegen.meer_foto_s")}</button>}
            <button className="secondary plekfoto-niet" onClick={haalWeg}>{ui("ui.comp.plekfoto.plekfototoevoegen.deze_foto_niet_plaatsen")}</button>
          </div>

          <p className="ok" style={{ margin: ".5rem 0" }}>{ui("ui.comp.plekfoto.plekfototoevoegen.tik_op_elk_gezicht_om")}</p>
          {aanwijzen && openGezichten(bw).length > 0 && (
            <p className="muted">{ui("ui.comp.plekfoto.plekfototoevoegen.de_rode_stippellijn_laat_zien")}</p>
          )}
          {!bw.herkenningGelukt && (
            <p className="muted">{ui("ui.comp.plekfoto.plekfototoevoegen.nakijken_op_gemiste_gezichten_lukt")}</p>
          )}
          <p className="muted">{ui("ui.comp.plekfoto.plekfototoevoegen.ook_een_kenteken_of_naambordje")}</p>

          {nogTeBekijken > 0 ? (
            <p className="muted" style={{ marginTop: "1rem" }}>{uiv("ui.comp.plekfoto.plekfototoevoegen.bekijk_nog_a_voordat_je", { a: nogTeBekijken === 1 ? "1 foto" : `${nogTeBekijken} foto's` })}</p>
          ) : (
            <label className="plekfoto-vinkje">
              <input type="checkbox" checked={gecontroleerd} onChange={(e) => setGecontroleerd(e.target.checked)} />
              <span>{uiv("ui.comp.plekfoto.plekfototoevoegen.ik_heb_gecontroleerd_dat_er", { a: fotos.length === 1 ? ui("ui.comp.plekfoto.plekfototoevoegen.deze_foto") : uiv("ui.comp.plekfoto.plekfototoevoegen.alle_length_foto_s", { length: fotos.length }) })}</span>
            </label>
          )}

          {gecontroleerd && allesBekeken && twijfel.some((t) => t.open > 0) && !twijfelOk && (
            <div className="plekfoto-let-op" role="alert">
              <strong>{ui("ui.comp.plekfoto.plekfototoevoegen.staat_er_nog_een_gezicht")}</strong>
              <div className="plekfoto-acties">
                <button onClick={() => { setAanwijzen(true); kijk(twijfel.find((t) => t.open > 0)!.i); canvas.current?.scrollIntoView({ behavior: "smooth", block: "center" }); }}>{ui("ui.comp.plekfoto.plekfototoevoegen.nog_even_kijken")}</button>
                <button className="secondary" onClick={() => setTwijfelOk(true)}>{ui("ui.comp.plekfoto.plekfototoevoegen.er_staat_niemand_op_toch")}</button>
              </div>
              <p style={{ margin: ".6rem 0 0" }}>{uiv("ui.comp.plekfoto.plekfototoevoegen.de_app_ziet_misschien_nog", { a: twijfel.filter((t) => t.open > 0).map((t) => `foto ${t.i + 1}`).join(", ") })}</p>
              <p className="muted" style={{ margin: ".4rem 0 0" }}>{ui("ui.comp.plekfoto.plekfototoevoegen.plaats_je_toch_dan_bekijkt")}</p>
            </div>
          )}
          {err && <div className="error">{err}</div>}
          <div className="row">
            <button className="terra" disabled={!gecontroleerd || !allesBekeken || bezig === "plaatsen" || (twijfel.some((t) => t.open > 0) && !twijfelOk)} onClick={plaats}>
              {bezig === "plaatsen" ? uiv("ui.comp.plekfoto.plekfototoevoegen.bezig_met_plaatsen_voortgang", { voortgang }) : fotos.length === 1 ? ui("ui.comp.plekfoto.plekfototoevoegen.foto_plaatsen") : `${fotos.length} foto's plaatsen`}
            </button>
            <button className="secondary" onClick={() => { reset(); setOpen(false); }}>{ui("ui.comp.plekfoto.plekfototoevoegen.annuleren")}</button>
          </div>
        </>
      )}
      {!bw && err && <div className="error">{err}</div>}
    </div>
  );
}
