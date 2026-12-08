import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import { LEARN_SUBJECTS } from "../../lib/sections";
import { uurTekst } from "../../lib/coaches";

type Les = { id: string; coach_voornaam: string; coach_avatar: string; start_at: string; duur_min: number; ouder_in_buurt: boolean };
type Huiswerk = { coach_voornaam: string; coach_avatar: string; huiswerk: string[] };

// Op het kinderscherm: de les van vandaag met een coach (grote knop), en het huiswerk van de laatste les.
export default function CoachlesBanner() {
  const [les, setLes] = useState<Les | null>(null);
  const [hw, setHw] = useState<Huiswerk | null>(null);
  const [nu, setNu] = useState(Date.now());

  useEffect(() => {
    const laad = () => {
      supabase.rpc("mijn_coachles_kind").then(({ data }) => setLes(((data as Les[]) ?? [])[0] ?? null));
      setNu(Date.now());
    };
    laad();
    supabase.rpc("mijn_huiswerk").then(({ data }) => setHw(((data as Huiswerk[]) ?? [])[0] ?? null));
    const t = setInterval(laad, 30_000);
    return () => clearInterval(t);
  }, []);

  const open = les && nu > new Date(les.start_at).getTime() - 10 * 60_000;
  return (
    <>
      {les && (open
        ? <Link to={`/les/${les.id}`} className="les-banner">
          <span className="big-emoji">{les.coach_avatar}</span>
          <span><b>Les met {les.coach_voornaam}!</b><br />{les.ouder_in_buurt ? "Tik hier om naar de les te gaan 🎥" : "Vraag papa of mama om op hun telefoon te bevestigen 👋"}</span>
        </Link>
        : <div className="les-banner">
          <span className="big-emoji">{les.coach_avatar}</span>
          <span>Vandaag om <b>{uurTekst(les.start_at)}</b> les met {les.coach_voornaam}</span>
        </div>)}
      {hw && <Link to="/kind/leren" className="les-banner" style={{ background: "#fff" }}>
        <span className="big-emoji">📝</span>
        <span>Huiswerk van {hw.coach_voornaam}: {hw.huiswerk.map((h) => LEARN_SUBJECTS.find((s) => s.id === h)?.label ?? h).join(", ")}</span>
      </Link>}
    </>
  );
}
