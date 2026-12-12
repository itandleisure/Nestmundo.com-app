import { useEffect, useRef, useState } from "react";
import { bestandUrl, type Luisterverhaal } from "./luisterverhalen";
import { ui, uiv } from "../../../lib/taalpakket";

// De luisterspeler: groot plaatje bij elk stuk van het verhaal, een balk om door te spoelen, grote knoppen,
// en de tekst eronder waarin het woord oplicht dat wordt voorgelezen. Tik op een stuk tekst om daarheen te gaan.

const tijd = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export default function Speler({ verhaal, onStop, onEinde }: { verhaal: Luisterverhaal; onStop: () => void; onEinde: () => void }) {
  const audio = useRef<HTMLAudioElement>(null);
  const tekstRef = useRef<HTMLDivElement>(null);
  const [nu, setNu] = useState(0);
  const [speelt, setSpeelt] = useState(false);
  const [klaar, setKlaar] = useState(false);
  const [plaatjes, setPlaatjes] = useState<string[]>([]);

  // Audio en plaatjes laden (van het toestel als ze daar al staan).
  useEffect(() => {
    let weg = false;
    const urls: string[] = [];
    (async () => {
      const a = await bestandUrl(verhaal.map + verhaal.audio);
      urls.push(a);
      const p = await Promise.all(verhaal.stukken.map((s) => bestandUrl(verhaal.map + s.plaatje)));
      urls.push(...p);
      if (weg) return;
      setPlaatjes(p);
      if (audio.current) { audio.current.src = a; setKlaar(true); audio.current.play().then(() => setSpeelt(true)).catch(() => {}); }
    })();
    return () => { weg = true; audio.current?.pause(); urls.forEach((u) => u.startsWith("blob:") && URL.revokeObjectURL(u)); };
  }, [verhaal]);

  // Tijd bijhouden: tijdens het spelen elke frame, zodat het oplichtende woord precies meeloopt.
  useEffect(() => {
    if (!speelt) return;
    let id = 0;
    const stap = () => { if (audio.current) setNu(audio.current.currentTime); id = requestAnimationFrame(stap); };
    id = requestAnimationFrame(stap);
    return () => cancelAnimationFrame(id);
  }, [speelt]);

  let stukNr = 0;
  verhaal.stukken.forEach((s, i) => { if (s.start <= nu + 0.05) stukNr = i; });

  // Het stuk dat nu klinkt in beeld houden.
  useEffect(() => {
    const vak = tekstRef.current;
    const el = vak?.querySelector<HTMLElement>(".ls-stuk.nu");
    if (vak && el) vak.scrollTo({ top: el.offsetTop - 12, behavior: "smooth" });
  }, [stukNr]);

  // Lange stukken op een telefoon: meeschuiven zodat het woord dat klinkt in beeld blijft.
  const seconde = Math.floor(nu);
  useEffect(() => {
    const vak = tekstRef.current;
    const w = vak?.querySelector<HTMLElement>(".ls-woord.aan");
    if (!vak || !w) return;
    const y = w.offsetTop; // .ls-tekst is de offsetParent
    if (y > vak.scrollTop + vak.clientHeight - 60) vak.scrollTo({ top: y - vak.clientHeight / 3, behavior: "smooth" });
  }, [seconde]);

  const naar = (t: number) => {
    const a = audio.current; if (!a) return;
    a.currentTime = Math.max(0, Math.min(verhaal.duur, t)); setNu(a.currentTime);
  };
  const speelPauze = () => {
    const a = audio.current; if (!a) return;
    if (a.paused) a.play().then(() => setSpeelt(true)).catch(() => {}); else { a.pause(); setSpeelt(false); }
  };
  const volgende = () => {
    const v = verhaal.stukken[stukNr + 1];
    if (v) naar(v.start); else naar(verhaal.duur);
  };

  return (
    <div className="ls-speler">
      <div className="ls-kop">
        <button className="ls-rond" onClick={onStop} aria-label={ui("ui.kind.luisteren.speler.stoppen")}>✕</button>
        <div><div className="ls-titel">{verhaal.titel}</div><div className="ls-stem">{uiv("ui.kind.luisteren.speler.voorgelezen_door_stem", { stem: verhaal.stem })}</div></div>
      </div>

      <div className="ls-beeld">
        {plaatjes.map((p, i) => <img key={i} src={p} alt="" className={i === stukNr ? "aan" : ""} draggable={false} />)}
        {!klaar && <div className="ls-laden">{ui("ui.kind.luisteren.speler.even_laden")}</div>}
      </div>

      <input className="ls-balk" type="range" min={0} max={verhaal.duur} step={0.1} value={nu}
        style={{ "--deel": `${(nu / verhaal.duur) * 100}%` } as React.CSSProperties}
        onChange={(e) => naar(Number(e.target.value))} aria-label={ui("ui.kind.luisteren.speler.waar_in_het_verhaal")} />
      <div className="ls-tijden"><span>{tijd(nu)}</span><span>{tijd(verhaal.duur)}</span></div>

      <div className="ls-knoppen">
        <button className="ls-klein" onClick={() => naar(nu - 15)} aria-label={ui("ui.kind.luisteren.speler.15_seconden_terug")}>↺<small>15</small></button>
        <button className="ls-groot" onClick={speelPauze} disabled={!klaar} aria-label={speelt ? ui("ui.kind.luisteren.speler.pauze") : ui("ui.kind.luisteren.speler.afspelen")}>{speelt ? "❚❚" : "▶"}</button>
        <button className="ls-klein" onClick={volgende} aria-label={ui("ui.kind.luisteren.speler.volgend_stuk")}>⏭</button>
      </div>

      <div className="ls-tekst" ref={tekstRef}>
        {verhaal.stukken.map((s, i) => (
          <p key={i} className={`ls-stuk ${i === stukNr ? "nu" : ""}`} onClick={() => naar(s.start)}>
            {i === stukNr
              ? s.tekst.split(" ").map((w, j) => {
                const [b, e] = s.woorden[j] ?? [0, 0];
                return <span key={j} className={nu >= b && nu < e + 0.15 ? "ls-woord aan" : nu >= e ? "ls-woord geweest" : "ls-woord"}>{w} </span>;
              })
              : s.tekst}
          </p>
        ))}
      </div>

      <audio ref={audio} preload="auto"
        onPause={() => setSpeelt(false)} onPlay={() => setSpeelt(true)}
        onEnded={() => { setSpeelt(false); onEinde(); }} />
    </div>
  );
}
