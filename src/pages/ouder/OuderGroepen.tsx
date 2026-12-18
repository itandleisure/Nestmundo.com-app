import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import HomeIcoon from "../../huisstijl/HomeIcoon";
import { useOnline } from "../../lib/online";
import { ui } from "../../lib/taalpakket";

export interface GroepTegel {
  id: string; icoon: string; label: string; extra?: ReactNode;
  to?: string; onClick?: () => void; offline?: boolean;
}
export interface Groep { id: string; icoon: string; titel: string; uitleg: string; tegels: GroepTegel[] }

// Het startscherm van een ouder in groepen: bovenaan een rij knoppen die naar een groep springen,
// daaronder per groep een kopje, een korte uitleg en kleine tegels. Lege groepen vallen weg.
export default function OuderGroepen({ groepen, vandaag }: { groepen: Groep[]; vandaag: ReactNode }) {
  const online = useOnline();
  const lijst = groepen.filter((g) => g.tegels.length > 0);
  const [actief, setActief] = useState("vandaag");

  // De knop van de groep die nu in beeld is, licht op.
  useEffect(() => {
    const kijk = new IntersectionObserver((items) => {
      const zicht = items.filter((i) => i.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (zicht) setActief(zicht.target.id.replace("groep-", ""));
    }, { rootMargin: "-120px 0px -60% 0px" });
    document.querySelectorAll(".ouder-groep").forEach((el) => kijk.observe(el));
    return () => kijk.disconnect();
  }, [lijst.length]);

  const spring = (id: string) => {
    setActief(id);
    document.getElementById(`groep-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <>
      <nav className="groep-knoppen" aria-label={ui("ui.ouder.parenthome.groepen")}>
        {[{ id: "vandaag", icoon: "☀️", titel: ui("ui.ouder.parenthome.groep_vandaag") }, ...lijst].map((g) => (
          <button key={g.id} className={actief === g.id ? "on" : ""} aria-current={actief === g.id} onClick={() => spring(g.id)}>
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
                  title={ui("ui.ouder.startscherm.werkt_alleen_met_internet")}>{inhoud}</div>
              );
              return t.to
                ? <Link key={t.id} className="groep-tegel" data-app={t.id} to={t.to}>{inhoud}</Link>
                : <button key={t.id} className="groep-tegel" data-app={t.id} onClick={t.onClick}>{inhoud}</button>;
            })}
          </div>
        </section>
      ))}
    </>
  );
}
