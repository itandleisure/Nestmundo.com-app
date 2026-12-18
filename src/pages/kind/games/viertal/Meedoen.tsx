// Meedoen met een spel voor 2 tot 4 spelers via de QR-code (op de tv of in de wachtruimte).
// /doe-mee/:kamer/:token – alleen als je bent ingelogd en mag meespelen (zie de serverfunctie viertal).
// /samen-op-tv – een ouder (of opa/oma met een account) begint zelf een spel, bijvoorbeeld om op de tv te zetten.
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useSession } from "../../../../lib/session";
import { homeLang } from "../../../../lib/lang";
import { memberAgeLevel, type AgeLevel } from "../../../../lib/ageLevel";
import { ui } from "../../../../lib/taalpakket";
import { viertalActie, type ViertalSpelId } from "../../../../lib/viertal";
import { VIERTAL_SPELLEN } from "../../../../../supabase/functions/_shared/viertal/index.ts";
import { SpelKop, SpelUitleg } from "../../../../huisstijl/Spel";
import { Kamer, VIERTAL_NAAM, VIERTAL_TEGEL } from "./Viertal";
import "../feest/feest.css";
import "./viertal.css";

export function Meedoen() {
  const { kamer, token } = useParams();
  const { member, family, loading } = useSession();
  const [binnen, setBinnen] = useState<string | null>(null);
  const [fout, setFout] = useState("");
  useEffect(() => {
    if (!member || !kamer || !token || binnen) return;
    viertalActie({ actie: "meedoen", ik: member.id, kamer, token }).then(() => setBinnen(kamer)).catch((e) => setFout((e as Error).message));
  }, [member, kamer, token, binnen]);
  if (loading) return null;
  if (!member) return <div className="wrap fe-menu"><SpelUitleg>{ui("ui.kind.games.viertal.tv.eerst_inloggen")}</SpelUitleg>
    <Link className="button" to="/inloggen">{ui("ui.kind.games.viertal.tv.inloggen")}</Link></div>;
  if (fout) return <div className="wrap fe-menu"><SpelUitleg>{fout}</SpelUitleg><Link to="/">{ui("ui.kind.games.terug")}</Link></div>;
  if (!binnen) return <div className="wrap fe-menu"><p>…</p></div>;
  const naarHuis = member.role === "child" ? "/kind/spelletjes" : "/";
  return <div className="wrap"><Kamer kamerId={binnen} memberId={member.id} taal={homeLang(member, family)}
    band={member.role === "child" ? memberAgeLevel(member) : undefined}
    onTerug={() => { location.href = naarHuis; }} onNogEens={() => { location.href = naarHuis; }} /></div>;
}

const GROEPEN: AgeLevel[] = ["3-5", "6-7", "8-9", "10-12"];

export function SamenOpTv() {
  const { member, family } = useSession();
  const [groep, setGroep] = useState<AgeLevel>("6-7");
  const [spel, setSpel] = useState<ViertalSpelId>("pad");
  const [aanvullen, setAanvullen] = useState(true);
  const [open, setOpen] = useState<string | null>(null);
  const [fout, setFout] = useState("");
  if (!member) return null;
  async function begin(vorige?: string) {
    setFout("");
    try {
      const a = await viertalActie({ actie: "nieuw", ik: member!.id, spel, gasten: [], groep, aanvullen, vorige });
      setOpen(a.kamer.id);
    } catch (e) { setFout((e as Error).message); }
  }
  if (open) return <div className="wrap"><Kamer kamerId={open} memberId={member.id} taal={homeLang(member, family)}
    onTerug={() => setOpen(null)} onNogEens={() => begin(open)} /></div>;
  return <div className="wrap fe-menu">
    <SpelKop id={VIERTAL_TEGEL[spel]} titel={ui("ui.kind.games.viertal.tv.titel")} links={<Link className="nest-terug sm-terug" to="/">←</Link>} />
    <SpelUitleg>{ui("ui.kind.games.viertal.tv.ouder_uitleg")}</SpelUitleg>
    <h3>{ui("ui.kind.games.viertal.tv.welk_spel")}</h3>
    <div className="fe-kies">{VIERTAL_SPELLEN.map((s) => <button key={s} className={`fe-chip klein ${spel === s ? "aan" : ""}`} aria-pressed={spel === s} onClick={() => setSpel(s)}>{VIERTAL_NAAM[s]()}</button>)}</div>
    <h3>{ui("ui.kind.games.viertal.tv.jongste")}</h3>
    <div className="fe-kies">{GROEPEN.map((g) => <button key={g} className={`fe-chip klein ${groep === g ? "aan" : ""}`} aria-pressed={groep === g} onClick={() => setGroep(g)}>{g}</button>)}</div>
    <label className="fe-vink"><input type="checkbox" checked={aanvullen} onChange={(e) => setAanvullen(e.target.checked)} />
      {ui("ui.kind.games.viertal.aanvullen_uitleg")}</label>
    {fout && <p className="error">{fout}</p>}
    <div><button className="fe-go" onClick={() => begin()}>{ui("ui.kind.games.viertal.tv.begin")}</button></div>
  </div>;
}
