import { useEffect, useRef, useState } from "react";
import { useSession } from "../../lib/session";
import { errText, supabase } from "../../lib/supabase";
import { bereidVoor, naarJpeg, openGezichten, schaalLaatste, tekenBewerkt, tikOpFoto, type Bewerking } from "../../lib/plekFoto";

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
      <p>🙂 Staat er toch iemand op? Tik op elk gezicht, dan komt er een smiley overheen die het helemaal afdekt. Daarna kijkt de app op je eigen telefoon nog na of er een gezicht gemist is. Zo ja, dan bekijkt Nestmundo die foto eerst voordat hij online komt. De originele foto blijft op je telefoon en wordt nergens bewaard.</p>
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
    if (lijst.length > ruimte) setErr(`Je kunt ${MAX_PER_KEER} foto's tegelijk plaatsen. We nemen de eerste ${Math.max(0, ruimte)}.`);
    const nieuw: Gekozen[] = [];
    setBezig("zoeken");
    for (const [i, file] of lijst.slice(0, Math.max(0, ruimte)).entries()) {
      setVoortgang(`${i + 1} van ${Math.min(lijst.length, ruimte)}`);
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
      setVoortgang(`${i + 1} van ${fotos.length}`);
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
        {klaar > klaarControle && <div className="ok">Bedankt! {klaar - klaarControle === 1 ? "Je foto staat" : `Je ${klaar - klaarControle} foto's staan`} nu bij deze plek.</div>}
        {klaarControle > 0 && <div className="ok">{klaarControle === 1 ? "Eén foto wordt" : `${klaarControle} foto's worden`} eerst door Nestmundo bekeken, omdat er misschien nog een gezicht zonder smiley op staat. Daarna {klaarControle === 1 ? "komt hij" : "komen ze"} online.</div>}
        <button onClick={() => { setOpen(true); setKlaar(0); }}>📷 Foto's van deze plek toevoegen</button>
      </div>
    );
  }

  const zelf = bw?.vlakken.length ?? 0;
  const nogTeBekijken = fotos.filter((f) => !f.bekeken).length;

  return (
    <div className="card plekfoto-toevoegen">
      <h2>Foto's toevoegen</h2>
      <FotoWaarschuwing />

      <input ref={kiezer} type="file" accept="image/*" multiple onChange={kies} hidden />
      {!fotos.length && !bezig && (
        <>
          <p className="muted">Je kunt tot {MAX_PER_KEER} foto's tegelijk kiezen.</p>
          <div className="row" style={{ marginTop: ".75rem" }}>
            <button onClick={() => kiezer.current?.click()}>Kies foto's</button>
            <button className="secondary" onClick={() => { reset(); setOpen(false); }}>Annuleren</button>
          </div>
        </>
      )}

      {bezig === "zoeken" && <p className="muted">Foto's klaarzetten ({voortgang}). Dat gebeurt alleen op je eigen toestel.</p>}

      {fotos.length > 1 && (
        <div className="plekfoto-strook" role="tablist" aria-label="Gekozen foto's">
          {fotos.map((f, i) => (
            <button key={f.id} role="tab" aria-selected={i === huidig} className={`plekfoto-duim ${i === huidig ? "aan" : ""}`}
              onClick={() => kijk(i)} aria-label={`Foto ${i + 1}${f.bekeken ? ", bekeken" : ", nog niet bekeken"}`}>
              <img src={f.duim} alt="" />
              {f.bekeken && <span className="plekfoto-duim-vink">✓</span>}
            </button>
          ))}
        </div>
      )}

      {bw && (
        <>
          {fotos.length > 1 && <p className="muted" style={{ margin: ".4rem 0 0" }}>Foto {huidig + 1} van {fotos.length}</p>}
          <div className="plekfoto-voorbeeld">
            <canvas ref={canvas} onPointerUp={tik} aria-label="Voorbeeld van je foto. Tik op een gezicht om er een smiley op te zetten, of op een smiley om hem weg te halen." />
          </div>
          <p className="ok" style={{ margin: ".5rem 0" }}>👉 Tik op elk gezicht om er een smiley op te zetten. Tik op een smiley om hem weg te halen.</p>
          {aanwijzen && openGezichten(bw).length > 0 && (
            <p className="muted">De rode stippellijn laat zien waar de app nog een gezicht denkt te zien. Tik erop voor een smiley, of plaats de foto toch als er niemand staat.</p>
          )}
          {!bw.herkenningGelukt && (
            <p className="muted">Nakijken op gemiste gezichten lukt niet op dit toestel. Nestmundo bekijkt je foto's daarom eerst voordat ze online komen.</p>
          )}
          <p className="muted">
            Ook een kenteken of naambordje kun je zo afdekken.
            Locatie- en toestelgegevens halen we automatisch uit de foto.
          </p>
          {zelf > 0 && (
            <div className="row" style={{ flexWrap: "wrap", gap: ".5rem", alignItems: "center", marginBottom: ".5rem" }}>
              <span className="muted">Laatste smiley:</span>
              <button className="secondary" style={{ minWidth: "3rem", padding: ".4rem .8rem" }} onClick={() => schaal(0.8)} aria-label="Laatste smiley kleiner maken">－</button>
              <button className="secondary" style={{ minWidth: "3rem", padding: ".4rem .8rem" }} onClick={() => schaal(1.25)} aria-label="Laatste smiley groter maken">＋</button>
              <button className="secondary" style={{ padding: ".4rem .8rem" }} onClick={ongedaan}>Weghalen</button>
            </div>
          )}
          <div className="row" style={{ flexWrap: "wrap", gap: ".5rem" }}>
            {huidig < fotos.length - 1 && <button onClick={() => kijk(huidig + 1)}>Volgende foto →</button>}
            <button className="secondary" onClick={haalWeg}>Deze foto niet plaatsen</button>
            {fotos.length < MAX_PER_KEER && !bezig && <button className="secondary" onClick={() => kiezer.current?.click()}>＋ Meer foto's</button>}
          </div>

          {nogTeBekijken > 0 ? (
            <p className="muted" style={{ marginTop: "1rem" }}>
              Bekijk nog {nogTeBekijken === 1 ? "1 foto" : `${nogTeBekijken} foto's`} voordat je ze plaatst.
            </p>
          ) : (
            <label className="plekfoto-vinkje">
              <input type="checkbox" checked={gecontroleerd} onChange={(e) => setGecontroleerd(e.target.checked)} />
              <span>Ik heb gecontroleerd dat er op {fotos.length === 1 ? "deze foto" : `alle ${fotos.length} foto's`} niemand herkenbaar staat.</span>
            </label>
          )}

          {gecontroleerd && allesBekeken && twijfel.some((t) => t.open > 0) && !twijfelOk && (
            <div className="plekfoto-let-op" role="alert">
              <strong>Staat er nog een gezicht zonder smiley?</strong>
              <p>De app ziet misschien nog een gezicht op {twijfel.filter((t) => t.open > 0).map((t) => `foto ${t.i + 1}`).join(", ")}.</p>
              <div className="row" style={{ flexWrap: "wrap", gap: ".5rem" }}>
                <button onClick={() => { setAanwijzen(true); kijk(twijfel.find((t) => t.open > 0)!.i); canvas.current?.scrollIntoView({ behavior: "smooth", block: "center" }); }}>Nog even kijken</button>
                <button className="secondary" onClick={() => setTwijfelOk(true)}>Er staat niemand op, toch plaatsen</button>
              </div>
              <p className="muted" style={{ margin: ".4rem 0 0" }}>Plaats je toch, dan bekijkt Nestmundo die foto eerst voordat hij online komt.</p>
            </div>
          )}
          {err && <div className="error">{err}</div>}
          <div className="row">
            <button className="terra" disabled={!gecontroleerd || !allesBekeken || bezig === "plaatsen" || (twijfel.some((t) => t.open > 0) && !twijfelOk)} onClick={plaats}>
              {bezig === "plaatsen" ? `Bezig met plaatsen (${voortgang})…` : fotos.length === 1 ? "Foto plaatsen" : `${fotos.length} foto's plaatsen`}
            </button>
            <button className="secondary" onClick={() => { reset(); setOpen(false); }}>Annuleren</button>
          </div>
        </>
      )}
      {!bw && err && <div className="error">{err}</div>}
    </div>
  );
}
