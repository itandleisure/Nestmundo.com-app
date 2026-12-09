import "./tekenen.css";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../../../lib/session";
import { supabase } from "../../../lib/supabase";
import { bandInfo, type AgeBand } from "../../../lib/ageBands";
import { speak } from "../../../lib/words";
import { stilte } from "../../../lib/stem";
import { GameHeader } from "../../../components/GameUi";
import { maakTekeningFoto, stuurTekening, tekeningLinks, type Tekening } from "../../../lib/tekeningen";
import { lesById, lessenVoor, stappenVoor, type Les } from "./lessen";
import LesTekening, { tekenDuur } from "./LesTekening";
import Scene from "./Scene";
import { knipUit, laadCanvas } from "./uitknippen";
import Welkom from "../../../huisstijl/Welkom";
import { VakIcoon } from "../../../huisstijl/Iconen";

type Fase = "kijk" | "jij";

// Stap voor stap tekenen (onder Leren, telt niet van de speeltijd af). De app tekent een stap voor,
// het kind tekent hem na op papier en drukt op "Klaar". Aan het eind maakt het kind een foto; die gaat naar
// papa of mama, en de tekening komt tot leven in een eigen wereldje (een vis in de zee, een beer in het bos ...).
export default function Tekenen() {
  const { member, preview } = useSession();
  const band = bandInfo(member?.age_band).key as AgeBand;
  const [les, setLes] = useState<Les | null>(null);
  const [stap, setStap] = useState(0);
  const [fase, setFase] = useState<Fase>("kijk");
  const [herhaal, setHerhaal] = useState(0);
  const [foto, setFoto] = useState(false);
  const [bezig, setBezig] = useState("");
  const [levend, setLevend] = useState<{ les: Les; src: string; tekst?: string } | null>(null);
  const [fout, setFout] = useState("");
  const [mijn, setMijn] = useState<Tekening[]>([]);
  const [links, setLinks] = useState<Record<string, string>>({});
  const invoer = useRef<HTMLInputElement>(null);

  const stappen = les ? stappenVoor(les, band) : [];
  const huidig = stappen[stap];

  useEffect(() => {
    if (!member || preview) return;
    supabase.from("tekeningen").select("*").eq("member_id", member.id).order("created_at", { ascending: false }).limit(12)
      .then(async ({ data }) => {
        const lijst = (data as Tekening[]) ?? [];
        setMijn(lijst);
        setLinks(await tekeningLinks(lijst.map((t) => t.bestand)));
      });
  }, [member, preview, levend]);

  // Elke nieuwe stap: voorlezen, voortekenen, en daarna "nu jij".
  useEffect(() => {
    if (!les || foto || !huidig) return;
    setFase("kijk");
    speak(huidig.zeg, "nl");
    const duur = tekenDuur(huidig.lijnen.length, huidig.vol?.length ?? 0);
    const t = setTimeout(() => {
      setFase("jij");
      if (huidig.lijnen.length) speak("Teken jij het nu na. Klaar? Druk dan op de groene knop.", "nl");
    }, Math.max(duur, 1.5) * 1000);
    return () => clearTimeout(t);
  }, [les, stap, herhaal, foto]); // eslint-disable-line react-hooks/exhaustive-deps

  function begin(l: Les) { setLes(l); setStap(0); setFoto(false); setLevend(null); setFout(""); setHerhaal((h) => h + 1); }
  function stoppen() { stilte(); setLes(null); setFoto(false); }
  function volgende() {
    if (stap + 1 < stappen.length) setStap(stap + 1);
    else { setFoto(true); speak("Klaar! Maak nu een foto van je tekening.", "nl"); }
  }

  async function fotoGekozen(file?: File) {
    if (!file || !les || !member) return;
    setFout(""); setBezig("Even kijken naar je tekening…");
    try {
      const { canvas, blob } = await maakTekeningFoto(file);
      const src = les.uitknippen ? knipUit(canvas) : canvas.toDataURL("image/jpeg", 0.85);
      let tekst: string | undefined;
      if (preview) tekst = "Je kijkt mee: deze tekening wordt niet verstuurd.";
      else {
        setBezig("Versturen naar papa en mama…");
        try {
          await stuurTekening(member.family_id, member.id, les.id, band, blob);
          tekst = "Verstuurd naar papa en mama! 📬";
        } catch (e) {
          tekst = e instanceof Error ? e.message : "Versturen lukte niet.";
        }
      }
      setLevend({ les, src, tekst });
      speak(les.klaar, "nl");
      setLes(null); setFoto(false);
    } catch (e) {
      setFout(e instanceof Error ? e.message : "Die foto lukte niet. Probeer het nog eens.");
    } finally {
      setBezig("");
      if (invoer.current) invoer.current.value = "";
    }
  }

  async function bekijk(t: Tekening) {
    const l = lesById(t.les);
    const url = links[t.bestand];
    if (!l || !url) return;
    setBezig("Even laden…");
    try {
      const c = await laadCanvas(url);
      setLevend({ les: l, src: l.uitknippen ? knipUit(c) : url });
      speak(l.klaar, "nl");
    } catch {
      setFout("Deze tekening kon niet worden geladen.");
    } finally { setBezig(""); }
  }

  if (levend) return (
    <div className="wrap" style={{ textAlign: "center" }}>
      <h1>{levend.les.emoji} {levend.les.klaar}</h1>
      <Scene soort={levend.les.scene} src={levend.src} lesId={levend.les.id} />
      {levend.tekst && <p className="ok" style={{ display: "inline-block", marginTop: "1rem" }}>{levend.tekst}</p>}
      <div className="les-knoppen">
        <button className="terra" onClick={() => setLevend(null)}>🎨 Nog een tekening</button>
        <Link className="btn secondary" to="/kind/leren">Klaar</Link>
      </div>
    </div>
  );

  if (les && foto) return (
    <div className="wrap" style={{ textAlign: "center" }}>
      <GameHeader onStop={stoppen} step={stappen.length} total={stappen.length + 1} />
      <h1>📷 Maak een foto van je tekening</h1>
      <p className="les-zeg">Leg je tekening op tafel en houd de tablet recht erboven. Zorg dat je alleen het papier ziet.</p>
      <LesTekening les={les} band={band} klein />
      <input ref={invoer} type="file" accept="image/*" capture="environment" hidden onChange={(e) => fotoGekozen(e.target.files?.[0])} />
      <div className="les-knoppen">
        <button className="terra" disabled={!!bezig} onClick={() => invoer.current?.click()}>📷 Maak een foto</button>
        <button className="secondary" disabled={!!bezig} onClick={() => setFoto(false)}>← Terug</button>
      </div>
      {bezig && <p className="les-wacht">{bezig}</p>}
      {fout && <div className="error">{fout}</div>}
      {preview && <p className="muted">Je kijkt mee als ouder: de foto wordt niet verstuurd.</p>}
    </div>
  );

  if (les && huidig) return (
    <div className="wrap">
      <GameHeader onStop={stoppen} step={stap} total={stappen.length + 1} right={<span>{les.emoji}</span>} />
      <LesTekening les={les} band={band} tot={stap} animeer sleutel={herhaal * 100 + stap} />
      <p className="les-zeg">
        <button className="link" aria-label="Nog eens voorlezen" onClick={() => speak(huidig.zeg, "nl")}>🔊</button> {huidig.zeg}
      </p>
      {fase === "kijk"
        ? <p className="les-wacht"><span className="teken-potlood">✏️</span> Kijk goed hoe het gaat…</p>
        : <>
          {huidig.lijnen.length > 0 && <p className="les-wacht">Nu jij! Teken het na op je papier.</p>}
          <div className="les-knoppen">
            <button className="secondary" onClick={() => setHerhaal((h) => h + 1)}>🔁 Nog eens kijken</button>
            {stap > 0 && <button className="secondary" onClick={() => setStap(stap - 1)}>← Vorige</button>}
            <button style={{ background: "var(--groen)" }} onClick={volgende}>
              {stap + 1 < stappen.length ? "✅ Klaar! Volgende stap" : "✅ Mijn tekening is klaar"}</button>
          </div>
        </>}
    </div>
  );

  const statusTekst = (t: Tekening) => t.status === "nieuw" ? "⏳ Papa of mama kijkt nog"
    : [t.minuten ? `+${t.minuten} min` : "", t.sterren ? `+${t.sterren} ⭐` : "", t.bericht ? `“${t.bericht}”` : "🎉"].filter(Boolean).join(" ");

  return (
    <div className="wrap">
      <p style={{ marginTop: ".5rem" }}><Link className="nest-terug" to="/kind/leren">← Terug</Link></p>
      <Welkom tekst="Wat wil je tekenen?" sub="Pak een papier en een potlood. Ik teken het stap voor stap voor, en jij tekent het na!"
        rechts={<VakIcoon naam="tekenen" size={64} />} />
      <div className="tiles">
        {lessenVoor(band).map((l) => (
          <button key={l.id} className="tile les-tegel" onClick={() => { begin(l); }}>
            <LesTekening les={l} band={band} klein />
            {l.emoji} {l.naam}
          </button>
        ))}
      </div>
      {bezig && <p className="les-wacht">{bezig}</p>}
      {fout && <div className="error">{fout}</div>}
      {mijn.length > 0 && <>
        <h2 style={{ marginTop: "1.5rem" }}>Mijn tekeningen</h2>
        <div className="tekening-grid">
          {mijn.map((t) => (
            <button key={t.id} className="tekening-kaart" onClick={() => bekijk(t)}>
              {links[t.bestand] ? <img src={links[t.bestand]} alt={lesById(t.les)?.naam ?? "Tekening"} /> : <span className="big-emoji">{lesById(t.les)?.emoji}</span>}
              <span className="tekening-status">{statusTekst(t)}</span>
            </button>
          ))}
        </div>
      </>}
      <p style={{ marginTop: "1rem" }}><Link to="/kind/tekenboek">📒 Ons tekenboek bekijken</Link></p>
    </div>
  );
}
