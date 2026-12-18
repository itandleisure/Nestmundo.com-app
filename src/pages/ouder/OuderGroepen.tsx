import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import HomeIcoon from "../../huisstijl/HomeIcoon";
import { useOnline } from "../../lib/online";
import { useSession } from "../../lib/session";
import { errText, supabase } from "../../lib/supabase";
import { ui, uiv } from "../../lib/taalpakket";

export interface GroepTegel {
  id: string; icoon: string; label: string; extra?: ReactNode;
  to?: string; onClick?: () => void;
  offline?: boolean; // werkt ook zonder internet
}
export interface Groep { id: string; icoon: string; titel: string; uitleg: string; tegels: GroepTegel[] }

// Indeling per ouder in family_members.home_order: groepen in eigen volgorde als "groep:<id>", verborgen als "-groep:<id>".
// Andere waarden (de losse tegels van het oude startscherm) tellen niet meer mee. Nieuwe groepen komen achteraan.
function ordenen(order: string[] | null, groepen: Groep[]) {
  const ids = (order ?? []).filter((x) => /^-?groep:/.test(x));
  const verborgen = new Set(ids.filter((x) => x.startsWith("-")).map((x) => x.slice(7)));
  const eerst = ids.map((x) => x.replace(/^-?groep:/, "")).map((id) => groepen.find((g) => g.id === id)).filter((g): g is Groep => !!g);
  const gehad = new Set(eerst.map((g) => g.id));
  return { lijst: [...eerst, ...groepen.filter((g) => !gehad.has(g.id))], verborgen };
}

// Het startscherm van een ouder in groepen. Bovenaan een rij knoppen die meeschuift en naar een groep springt,
// daaronder "Vandaag" en per groep een kopje, een korte uitleg en kleine tegels. Lege groepen vallen weg.
// Met "Startscherm indelen" zet een ouder groepen uit (bijvoorbeeld Verhuizen) of in een andere volgorde.
export default function OuderGroepen({ groepen, vandaag }: { groepen: Groep[]; vandaag: ReactNode }) {
  const { member } = useSession();
  const online = useOnline();
  const [order, setOrder] = useState<string[] | null>(null);
  const [kanOpslaan, setKanOpslaan] = useState(true);
  const [bewerk, setBewerk] = useState(false);
  const [err, setErr] = useState("");
  const [actief, setActief] = useState("vandaag");
  const knoppen = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!member) return;
    supabase.from("family_members").select("home_order").eq("id", member.id).maybeSingle()
      .then(({ data, error }) => {
        if (error) { setKanOpslaan(false); return; }
        setOrder((data?.home_order as string[] | null) ?? null);
      });
  }, [member]);

  const { lijst: alle, verborgen } = ordenen(order, groepen.filter((g) => g.tegels.length > 0));
  const lijst = alle.filter((g) => !verborgen.has(g.id));

  // De knop van de groep die nu in beeld is, licht op en schuift in de rij naar het midden.
  useEffect(() => {
    const kijk = new IntersectionObserver((items) => {
      const zicht = items.filter((i) => i.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (zicht) setActief(zicht.target.id.replace("groep-", ""));
    }, { rootMargin: "-120px 0px -60% 0px" });
    document.querySelectorAll(".ouder-groep").forEach((el) => kijk.observe(el));
    return () => kijk.disconnect();
  }, [lijst.map((g) => g.id).join()]);
  useEffect(() => {
    const rij = knoppen.current;
    const knop = rij?.querySelector<HTMLElement>(`[data-groep="${actief}"]`);
    if (rij && knop) rij.scrollTo({ left: knop.offsetLeft - rij.clientWidth / 2 + knop.clientWidth / 2, behavior: "smooth" });
  }, [actief]);

  const spring = (id: string) => {
    setActief(id);
    document.getElementById(`groep-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  async function bewaar(next: string[] | null) {
    if (!member) return;
    const vorige = order;
    setOrder(next); setErr("");
    const { error } = await supabase.from("family_members").update({ home_order: next }).eq("id", member.id);
    if (error) { setOrder(vorige); setErr(errText(error)); }
  }
  const alsLijst = (ids: string[], uit: Set<string>) => ids.map((id) => (uit.has(id) ? "-groep:" : "groep:") + id);
  const schuif = (i: number, stap: number) => {
    const ids = alle.map((g) => g.id);
    const j = i + stap;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    bewaar(alsLijst(ids, verborgen));
  };
  const wissel = (id: string) => {
    const uit = new Set(verborgen);
    if (uit.has(id)) uit.delete(id); else uit.add(id);
    bewaar(alsLijst(alle.map((g) => g.id), uit));
  };

  return (
    <>
      <nav className="groep-knoppen" ref={knoppen} aria-label={ui("ui.ouder.parenthome.groepen")}>
        {[{ id: "vandaag", icoon: "☀️", titel: ui("ui.ouder.parenthome.groep_vandaag") }, ...lijst].map((g) => (
          <button key={g.id} data-groep={g.id} className={actief === g.id ? "on" : ""} aria-current={actief === g.id} onClick={() => spring(g.id)}>
            <span aria-hidden="true">{g.icoon}</span>{g.titel}
          </button>
        ))}
      </nav>

      <section id="groep-vandaag" className="ouder-groep">{vandaag}</section>

      {lijst.map((g) => (
        <section key={g.id} id={`groep-${g.id}`} className="ouder-groep">
          <h2><span aria-hidden="true">{g.icoon}</span> {g.titel}</h2>
          <p className="muted groep-uitleg">{g.uitleg}</p>
          <div className="groep-tegels">
            {g.tegels.map((t) => {
              const inhoud = <><HomeIcoon id={t.id} emoji={t.icoon} /><span className="home-label">{t.label}</span>{t.extra}</>;
              if (!online && !t.offline) return (
                <div key={t.id} className="groep-tegel alleen-online" data-app={t.id} aria-disabled="true"
                  title={ui("ui.ouder.startscherm.werkt_alleen_met_internet")}>{inhoud}<span className="online-label">{ui("ui.ouder.startscherm.alleen_online")}</span></div>
              );
              return t.to
                ? <Link key={t.id} className="groep-tegel" data-app={t.id} to={t.to}>{inhoud}</Link>
                : <button key={t.id} className="groep-tegel" data-app={t.id} onClick={t.onClick}>{inhoud}</button>;
            })}
          </div>
        </section>
      ))}

      {!bewerk && online && <p className="indelen-knop">
        <button className="link" onClick={() => setBewerk(true)}>{ui("ui.ouder.startscherm.startscherm_indelen")}</button></p>}

      {bewerk && <div className="card indelen-kaart">
        <h2>{ui("ui.ouder.startscherm.startscherm_indelen")}</h2>
        {!kanOpslaan
          ? <p className="error">{ui("ui.ouder.startscherm.indelen_lukt_nu_even_niet")}</p>
          : <>
            <p className="muted">{ui("ui.ouder.parenthome.indelen_groepen_uitleg")}</p>
            <ul className="groep-indelen">
              {alle.map((g, i) => {
                const uit = verborgen.has(g.id);
                return (
                  <li key={g.id} className={uit ? "uit" : ""}>
                    <span className="groep-indelen-naam"><span aria-hidden="true">{g.icoon}</span> {g.titel}</span>
                    <button className={`snel-keuze${uit ? "" : " on"}`} aria-pressed={!uit} onClick={() => wissel(g.id)}>
                      {uit ? ui("ui.ouder.parenthome.groep_verborgen") : ui("ui.ouder.parenthome.groep_zichtbaar")}
                    </button>
                    <button className="secondary" aria-label={uiv("ui.ouder.startscherm.label_naar_voren", { label: g.titel })}
                      disabled={i === 0} onClick={() => schuif(i, -1)}>▲</button>
                    <button className="secondary" aria-label={uiv("ui.ouder.startscherm.label_naar_achteren", { label: g.titel })}
                      disabled={i === alle.length - 1} onClick={() => schuif(i, 1)}>▼</button>
                  </li>
                );
              })}
            </ul>
          </>}
        {err && <div className="error">{err}</div>}
        <div className="indelen-acties">
          <button onClick={() => setBewerk(false)}>{ui("ui.ouder.startscherm.klaar")}</button>
          {kanOpslaan && order && <button className="secondary" onClick={() => bewaar(null)}>{ui("ui.ouder.startscherm.terug_naar_standaard")}</button>}
        </div>
      </div>}
    </>
  );
}
