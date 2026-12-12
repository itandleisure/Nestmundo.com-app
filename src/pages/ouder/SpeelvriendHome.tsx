// Startscherm voor een gratis speelvriend-gezin: alleen Samen spelen, met de stappen om de tablet klaar te zetten.
import { useEffect, useState } from "react";
import VakTegel from "../../huisstijl/VakTegel";
import type { TegelKleur } from "../../huisstijl/kleuren";
import { Link } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { useSession } from "../../lib/session";
import { supabase, type Member } from "../../lib/supabase";
import { getDevice } from "../../lib/device";
import { SamenVerzoekMelding } from "./SamenSpelenOuder";
import { ui, uiv } from "../../lib/taalpakket";

// Wat er in heel Nestmundo zit: te zien, maar op slot voor een gratis account.
const OP_SLOT: { icoon: string; kleur: TegelKleur; titel: string; uitleg: string }[] = [
  { icoon: "leren", kleur: "honing", titel: ui("ui.ouder.speelvriendhome.leren"), uitleg: ui("ui.ouder.speelvriendhome.rekenen_lezen_taal_en_de") },
  { icoon: "spelletjes", kleur: "lucht", titel: ui("ui.ouder.speelvriendhome.alle_spelletjes"), uitleg: ui("ui.ouder.speelvriendhome.tientallen_spelletjes_zonder_reclame_ook") },
  { icoon: "filmpjes", kleur: "terra", titel: ui("ui.ouder.speelvriendhome.filmpjes"), uitleg: ui("ui.ouder.speelvriendhome.alleen_filmpjes_en_kanalen_die") },
  { icoon: "luisteren", kleur: "navy", titel: ui("ui.ouder.speelvriendhome.verhaal_van_vandaag"), uitleg: ui("ui.ouder.speelvriendhome.elke_dag_een_nieuw_voorleesverhaal") },
  { icoon: "klusjes", kleur: "honing", titel: ui("ui.ouder.speelvriendhome.klusjes_en_zakgeld"), uitleg: ui("ui.ouder.speelvriendhome.klusjes_met_plaatjes_een_spaarpot") },
  { icoon: "stickers", kleur: "blad", titel: ui("ui.ouder.speelvriendhome.stickerboek"), uitleg: ui("ui.ouder.speelvriendhome.stickers_sparen_met_alles_wat") },
];

export default function SpeelvriendHome() {
  const { family, member } = useSession();
  const [kids, setKids] = useState<Member[] | null>(null);
  useEffect(() => {
    if (!family) return;
    supabase.from("family_members").select("id, family_id, user_id, role, display_name, avatar, birth_year, age_band, last_seen_at")
      .eq("family_id", family.id).eq("role", "child").order("created_at").then(({ data }) => setKids((data as Member[]) ?? []));
  }, [family]);
  const tablet = !!getDevice();
  const [uitleg, setUitleg] = useState<(typeof OP_SLOT)[number] | null>(null);

  return <>
    <TopBar />
    <div className="wrap" style={{ maxWidth: 560 }}>
      <h1>{ui("ui.ouder.speelvriendhome.hoi")}{" "}{member?.display_name}!</h1>
      <SamenVerzoekMelding />
      <Link to="/samenspelen" className="card" style={{ display: "block", textDecoration: "none", color: "inherit" }}>
        <strong>{ui("ui.ouder.speelvriendhome.samen_spelen")}</strong>
        <p style={{ margin: ".25rem 0 0" }}>{ui("ui.ouder.speelvriendhome.vriendjes_speelnamen_en_met_wie")}</p>
      </Link>
      <div className="card">
        <strong>{ui("ui.ouder.speelvriendhome.zo_gaat_je_kind_spelen")}</strong>
        <ol style={{ margin: ".5rem 0 0", paddingLeft: "1.2rem" }}>
          <li>{kids && kids.length > 0 ? <>{uiv("ui.ouder.speelvriendhome.kind_toegevoegd_a", { a: kids.map((k) => `${k.avatar} ${k.display_name}`).join(", ") })}</> : <Link to="/kind-toevoegen">{ui("ui.ouder.speelvriendhome.voeg_je_kind_toe")}</Link>}</li>
          <li>{tablet ? ui("ui.ouder.speelvriendhome.deze_tablet_of_telefoon_is") : <><Link to="/tablet">{ui("ui.ouder.speelvriendhome.zet_de_tablet_of_telefoon")}</Link>{" "}{ui("ui.ouder.speelvriendhome.waarop_je_kind_speelt")}</>}</li>
          <li>{ui("ui.ouder.speelvriendhome.je_kind_logt_in_met")}{" "}<b>{ui("ui.ouder.speelvriendhome.samen_spelen_2")}</b>.</li>
        </ol>
      </div>
      <h2 style={{ marginTop: "1.5rem" }}>{ui("ui.ouder.speelvriendhome.dit_zit_er_ook_in")}</h2>
      <p className="muted" style={{ marginTop: 0 }}>{ui("ui.ouder.speelvriendhome.met_een_gratis_account_kan")}</p>
      <div className="vaktegels">
        {OP_SLOT.map((t, n) => <VakTegel key={t.titel} nr={n} icoon={t.icoon} kleur={t.kleur} titel={t.titel} slot={() => setUitleg(t)} />)}
      </div>
      {uitleg && <div className="card" style={{ marginTop: "1rem", borderColor: "var(--terra)" }}>
        <strong>🔒 {uitleg.titel}</strong>
        <p style={{ margin: ".25rem 0 .5rem" }}>{uiv("ui.ouder.speelvriendhome.uitleg_dit_zit_in_nestmundo", { uitleg: uitleg.uitleg })}</p>
        <a className="btn terra" href="https://www.nestmundo.com" target="_blank" rel="noopener">{ui("ui.ouder.speelvriendhome.bekijk_nestmundo")}</a>
      </div>}
      <div className="card" style={{ marginTop: "1rem" }}>
        <strong>{ui("ui.ouder.speelvriendhome.gratis_speelvriendje")}</strong>
        <p style={{ margin: ".25rem 0 0" }}>{ui("ui.ouder.speelvriendhome.jullie_kind_kan_gratis_online")}{" "}<a href="https://www.nestmundo.com" target="_blank" rel="noopener">nestmundo.com</a>.</p>
      </div>
      <div className="row">
        <Link className="btn secondary" to="/kind-toevoegen">{ui("ui.ouder.speelvriendhome.kind_toevoegen")}</Link>
        <Link className="btn secondary" to="/beheer">{ui("ui.ouder.speelvriendhome.beheer")}</Link>
      </div>
    </div>
  </>;
}
