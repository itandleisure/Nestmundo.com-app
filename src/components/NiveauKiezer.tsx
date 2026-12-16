import { useEffect, useState } from "react";
import { kiesZelfBand, lastSelfBand, useSession } from "../lib/session";
import { AGE_BANDS } from "../lib/ageBands";
import { memberAgeLevel } from "../lib/ageLevel";
import { supabase } from "../lib/supabase";
import { ui, uiv } from "../lib/taalpakket";

type Kind = { naam: string; avatar: string; leeftijd: number | null; band: string };
const CACHE = "nestmundo.zelf.kinderen";

// Een ouder die zelf speelt kiest met één tik op welk niveau: "zoals Mila (4)" of een leeftijdsgroep.
// De kinderen van het gezin worden op dit toestel onthouden, zodat de keuze ook zonder internet werkt.
export default function NiveauKiezer({ onGekozen }: { onGekozen: () => void }) {
  const { family } = useSession();
  const [kinderen, setKinderen] = useState<Kind[]>(() => {
    try { return JSON.parse(localStorage.getItem(CACHE) ?? "[]") as Kind[]; } catch { return []; }
  });
  const vorige = lastSelfBand();

  useEffect(() => {
    if (!family?.id) return;
    supabase.from("family_members").select("display_name, avatar, birth_year, age_band")
      .eq("family_id", family.id).eq("role", "child").order("birth_year", { ascending: false })
      .then(({ data }) => {
        if (!data) return;
        const jaar = new Date().getFullYear();
        const lijst: Kind[] = data.map((k) => ({ naam: k.display_name, avatar: k.avatar ?? "🙂",
          leeftijd: k.birth_year ? jaar - k.birth_year : null, band: memberAgeLevel(k) }));
        setKinderen(lijst);
        try { localStorage.setItem(CACHE, JSON.stringify(lijst)); } catch { /* vol */ }
      });
  }, [family?.id]);

  const kies = (band: string) => { kiesZelfBand(band); onGekozen(); };
  return (
    <div className="card niveaukiezer">
      <h2 style={{ marginTop: 0 }}>{ui("ui.comp.niveaukiezer.op_welk_niveau")}</h2>
      {kinderen.length > 0 && <div className="niveaukiezer-rij">
        {kinderen.map((k) => (
          <button key={k.naam} className="secondary" onClick={() => kies(k.band)}>
            {k.avatar} {k.leeftijd !== null
              ? uiv("ui.comp.niveaukiezer.zoals_naam_leeftijd", { naam: k.naam, leeftijd: k.leeftijd })
              : uiv("ui.comp.niveaukiezer.zoals_naam", { naam: k.naam })}
          </button>
        ))}
      </div>}
      <div className="niveaukiezer-rij">
        {AGE_BANDS.map((b) => (
          <button key={b.key} className={b.key === vorige ? "" : "secondary"} onClick={() => kies(b.key)}>{b.emoji} {b.label}</button>
        ))}
      </div>
    </div>
  );
}
