import "./voorlezen.css";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../../../lib/session";
import { supabase } from "../../../lib/supabase";
import { bewaarOffline, leesOffline, metLimiet } from "../../../lib/offline";
import { bandInfo, type AgeBand } from "../../../lib/ageBands";
import { laadOpnames, stemmenVoor, type Opname, type Stem } from "../../../lib/voorlezen";
import { boekjesVoor, type Boekje } from "./boekjes";
import Plaatje from "./Plaatje";
import Lezer from "./Lezer";
import Welkom from "../../../huisstijl/Welkom";
import { VakIcoon } from "../../../huisstijl/Iconen";
import { Confetti } from "../../../huisstijl/Feest";

export interface Lid { id: string; display_name: string; avatar: string }

// Gezinsleden (voor de namen bij de stemmen); zonder internet de laatst bekende lijst.
export async function laadLeden(uid: string, familyId: string): Promise<Lid[]> {
  const { data, error } = await metLimiet(supabase.from("family_members").select("id, display_name, avatar").eq("family_id", familyId));
  if (error || !data) return leesOffline<Lid[]>(uid, "voorlezen-leden")?.data ?? [];
  bewaarOffline(uid, "voorlezen-leden", data as Lid[]);
  return data as Lid[];
}

const gelezenSleutel = (id?: string) => `nm.gelezen.${id ?? "?"}`;

// Voorleesboekjes (onder Leren, telt niet van de speeltijd af): kies een boekje, kies wie er voorleest,
// en luister. De bladzijden slaan vanzelf om als de stem klaar is.
export default function Voorlezen() {
  const { member, session } = useSession();
  const band = bandInfo(member?.age_band).key as AgeBand;
  const [opnames, setOpnames] = useState<Opname[]>([]);
  const [leden, setLeden] = useState<Lid[]>([]);
  const [boek, setBoek] = useState<Boekje | null>(null);
  const [kiesStem, setKiesStem] = useState(false);
  const [stem, setStem] = useState<Stem | null>(null);
  const [einde, setEinde] = useState(false);
  const [gelezen, setGelezen] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem(gelezenSleutel(member?.id)) || "[]"); } catch { return []; }
  });

  const [laden, setLaden] = useState(false);

  // Opnames en gezinsleden ophalen; ook als de tablet terugkomt uit de slaapstand, zodat een opname die
  // opa of oma net op de telefoon maakte meteen te horen is.
  async function ververs() {
    const uid = session?.user.id;
    if (!member || !uid) return { o: opnames, l: leden };
    const [o, l] = await Promise.all([laadOpnames(uid, member.family_id), laadLeden(uid, member.family_id)]);
    setOpnames(o); setLeden(l);
    return { o, l };
  }
  useEffect(() => {
    ververs();
    const zichtbaar = () => { if (document.visibilityState === "visible") ververs(); };
    document.addEventListener("visibilitychange", zichtbaar);
    return () => document.removeEventListener("visibilitychange", zichtbaar);
  }, [member, session]); // eslint-disable-line react-hooks/exhaustive-deps

  const { eigen, meer } = boekjesVoor(band);
  const stemmen = boek ? stemmenVoor(opnames, boek.id, leden) : [];

  // Bij het openen eerst de nieuwste opnames ophalen: anders leest de voorleesstem voor terwijl opa of oma
  // het boekje net heeft ingesproken.
  async function open(b: Boekje) {
    setLaden(true);
    const { o, l } = await ververs().catch(() => ({ o: opnames, l: leden }));
    setLaden(false);
    setBoek(b); setEinde(false); setStem(null);
    setKiesStem(stemmenVoor(o, b.id, l).length > 0);
  }

  function klaar() {
    setEinde(true);
    if (!boek) return;
    const nieuw = [...new Set([...gelezen, boek.id])];
    setGelezen(nieuw);
    try { localStorage.setItem(gelezenSleutel(member?.id), JSON.stringify(nieuw)); } catch { /* vol */ }
  }

  if (boek && einde) return (
    <div className="wrap nest-feest">
      <Confetti aantal={30} />
      <h1>Einde!</h1>
      <div className="einde-plaatje"><Plaatje p={boek.bladzijden[boek.bladzijden.length - 1].plaatje} /></div>
      <p className="lezer-titel">{boek.titel}</p>
      <div className="row" style={{ justifyContent: "center", marginTop: "1rem" }}>
        <button className="opnieuw" onClick={() => setEinde(false)}>🔁 Nog een keer</button>
        <button className="secondary" onClick={() => setBoek(null)}>📚 Ander boekje</button>
      </div>
    </div>
  );

  if (boek && kiesStem) return (
    <div className="wrap" style={{ textAlign: "center" }}>
      <p style={{ textAlign: "left" }}><button className="link" onClick={() => setBoek(null)}>← Terug</button></p>
      <h1>Wie leest voor?</h1>
      <div className="tiles stem-tegels">
        {stemmen.map((s) => (
          <button key={s.member_id} className="tile" onClick={() => { setStem(s); setKiesStem(false); }}>
            <span className="big-emoji">{s.avatar}</span>{s.naam}
          </button>
        ))}
        <button className="tile" onClick={() => { setStem(null); setKiesStem(false); }}>
          <span className="big-emoji">📱</span>De voorleesstem
        </button>
      </div>
    </div>
  );

  if (boek) return (
    <div className="wrap lezer-pagina">
      <Lezer boek={boek} stem={stem} band={band} onStop={() => setBoek(null)} onEinde={klaar} />
    </div>
  );

  const tegel = (b: Boekje) => {
    const s = stemmenVoor(opnames, b.id, leden);
    return (
      <button key={b.id} className="tile boek-tegel" disabled={laden} onClick={() => open(b)}>
        <Plaatje p={b.bladzijden[0].plaatje} klein />
        <span className="boek-titel">{b.titel}</span>
        <span className="boek-info">
          {gelezen.includes(b.id) && <span title="Al gelezen">✅</span>}
          {s.map((x) => <span key={x.member_id} title={`Ingesproken door ${x.naam}`}>🎙️{x.avatar}</span>)}
        </span>
      </button>
    );
  };

  return (
    <div className="wrap">
      <p style={{ marginTop: ".5rem" }}><Link className="nest-terug" to="/kind/leren">← Terug</Link></p>
      <Welkom tekst="Welk boekje lezen we?" sub="Kies een boekje. Ik lees het voor en sla de bladzijden om."
        rechts={<VakIcoon naam="voorlezen" size={64} />} />
      <div className="tiles boek-tegels">{eigen.map(tegel)}</div>
      {meer.length > 0 && <>
        <h2 style={{ marginTop: "1.5rem" }}>Nog meer boekjes</h2>
        <div className="tiles boek-tegels">{meer.map(tegel)}</div>
      </>}
    </div>
  );
}
