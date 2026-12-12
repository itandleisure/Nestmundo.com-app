import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../../lib/session";
import { useOnline } from "../../lib/online";
import { errText, supabase } from "../../lib/supabase";
import HomeIcoon from "../../huisstijl/HomeIcoon";
import "../../huisstijl/huisstijl.css";
import { ui, uiv } from "../../lib/taalpakket";

export interface Tegel {
  id: string; icoon: string; label: string; extra?: ReactNode;
  to?: string; onClick?: () => void;
  offline?: boolean; // werkt ook zonder internet
}
export interface Snelkoppeling extends Tegel {
  groep: string;   // kopje in de keuzelijst, bijvoorbeeld de naam van een kind
  keuze?: string;  // tekst in de keuzelijst (anders het label)
}

// Volgorde: eerst wat de ouder zelf heeft vastgelegd, daarna tegels die er nog niet in stonden (nieuwe tegels komen achteraan).
// Snelkoppelingen staan alleen op het scherm als ze in de lijst staan. Een snelkoppeling naar een kind dat er niet meer is, valt weg.
function ordenen(order: string[] | null, tegels: Tegel[], snel: Snelkoppeling[]): Tegel[] {
  const alle = new Map<string, Tegel>([...tegels, ...snel].map((t) => [t.id, t]));
  const eerst = (order ?? []).map((id) => alle.get(id)).filter((t): t is Tegel => !!t);
  const gehad = new Set(eerst.map((t) => t.id));
  return [...eerst, ...tegels.filter((t) => !gehad.has(t.id))];
}

// De tegels op het startscherm van een ouder. Met "Startscherm indelen" schuif je tegels op hun plek
// en zet je snelkoppelingen naar instellingen erbij. Wordt per ouder opgeslagen, dus op telefoon en tablet hetzelfde.
export default function Startscherm({ tegels, snelkoppelingen }: { tegels: Tegel[]; snelkoppelingen: Snelkoppeling[] }) {
  const { member } = useSession();
  const online = useOnline();
  const [order, setOrder] = useState<string[] | null>(null);
  const [kanOpslaan, setKanOpslaan] = useState(true);
  const [bewerk, setBewerk] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!member) return;
    supabase.from("family_members").select("home_order").eq("id", member.id).maybeSingle()
      .then(({ data, error }) => {
        if (error) { setKanOpslaan(false); return; }
        setOrder((data?.home_order as string[] | null) ?? null);
      });
  }, [member]);

  const lijst = ordenen(order, tegels, snelkoppelingen);
  const isSnel = (id: string) => id.startsWith("snel:");
  const opScherm = new Set(lijst.map((t) => t.id));

  async function bewaar(next: string[] | null) {
    if (!member) return;
    const vorige = order;
    setOrder(next); setErr("");
    const { error } = await supabase.from("family_members").update({ home_order: next }).eq("id", member.id);
    if (error) { setOrder(vorige); setErr(errText(error)); }
  }
  const schuif = (i: number, stap: number) => {
    const ids = lijst.map((t) => t.id);
    const j = i + stap;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    bewaar(ids);
  };
  const haalWeg = (id: string) => bewaar(lijst.map((t) => t.id).filter((x) => x !== id));
  const zetErbij = (id: string) => bewaar([...lijst.map((t) => t.id), id]);
  const standaard = () => bewaar(null);

  const groepen = [...new Set(snelkoppelingen.map((s) => s.groep))];

  return (
    <>
      <div className={`hometiles${bewerk ? " indelen" : ""}`}>
        {lijst.map((t, i) => {
          const inhoud = <><HomeIcoon id={t.id} emoji={t.icoon} /><span className="home-label">{t.label}</span>{!bewerk && t.extra}</>;
          const app = isSnel(t.id) ? "snel" : t.id;
          if (bewerk) return (
            <div key={t.id} className="hometile" data-app={app}>
              {inhoud}
              {isSnel(t.id) && <button className="tile-weg" aria-label={uiv("ui.ouder.startscherm.label_weghalen", { label: t.label })} onClick={() => haalWeg(t.id)}>✕</button>}
              <div className="tile-schuif">
                <button aria-label={uiv("ui.ouder.startscherm.label_naar_voren", { label: t.label })} disabled={i === 0} onClick={() => schuif(i, -1)}>◀</button>
                <button aria-label={uiv("ui.ouder.startscherm.label_naar_achteren", { label: t.label })} disabled={i === lijst.length - 1} onClick={() => schuif(i, 1)}>▶</button>
              </div>
            </div>
          );
          if (!online && !t.offline) return (
            <div key={t.id} className="hometile alleen-online" data-app={app} aria-disabled="true"
              title={ui("ui.ouder.startscherm.werkt_alleen_met_internet")}>{inhoud}<span className="online-label">{ui("ui.ouder.startscherm.alleen_online")}</span></div>
          );
          return t.to
            ? <Link key={t.id} className="hometile" data-app={app} to={t.to}>{inhoud}</Link>
            : <button key={t.id} className="hometile" data-app={app} onClick={t.onClick}>{inhoud}</button>;
        })}
      </div>

      {!bewerk && online && <p className="indelen-knop">
        <button className="link" onClick={() => setBewerk(true)}>{ui("ui.ouder.startscherm.startscherm_indelen")}</button></p>}

      {bewerk && <div className="card indelen-kaart">
        <h2>{ui("ui.ouder.startscherm.startscherm_indelen")}</h2>
        {!kanOpslaan
          ? <p className="error">{ui("ui.ouder.startscherm.indelen_lukt_nu_even_niet")}</p>
          : <>
            <p className="muted">{ui("ui.ouder.startscherm.schuif_tegels_met_en_naar")}</p>
            {groepen.map((g) => (
              <div key={g} className="snel-groep">
                <h3>{g}</h3>
                <div className="snel-keuzes">
                  {snelkoppelingen.filter((s) => s.groep === g).map((s) => {
                    const staat = opScherm.has(s.id);
                    return (
                      <button key={s.id} className={`snel-keuze${staat ? " on" : ""}`} aria-pressed={staat}
                        onClick={() => staat ? haalWeg(s.id) : zetErbij(s.id)}>
                        <span>{staat ? "✓" : "+"}</span>{s.keuze ?? `${s.icoon} ${s.label}`}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </>}
        {err && <div className="error">{err}</div>}
        <div className="indelen-acties">
          <button onClick={() => setBewerk(false)}>{ui("ui.ouder.startscherm.klaar")}</button>
          {kanOpslaan && order && <button className="secondary" onClick={standaard}>{ui("ui.ouder.startscherm.terug_naar_standaard")}</button>}
        </div>
      </div>}
    </>
  );
}
