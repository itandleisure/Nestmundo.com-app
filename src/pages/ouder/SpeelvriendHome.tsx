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

// Wat er in heel Nestmundo zit: te zien, maar op slot voor een gratis account.
const OP_SLOT: { icoon: string; kleur: TegelKleur; titel: string; uitleg: string }[] = [
  { icoon: "leren", kleur: "honing", titel: "Leren", uitleg: "Rekenen, lezen, taal en de klok, op het niveau van je kind. Met sterren en extra speeltijd." },
  { icoon: "spelletjes", kleur: "lucht", titel: "Alle spelletjes", uitleg: "Tientallen spelletjes zonder reclame, ook zonder internet." },
  { icoon: "filmpjes", kleur: "terra", titel: "Filmpjes", uitleg: "Alleen filmpjes en kanalen die jij goedkeurt." },
  { icoon: "luisteren", kleur: "navy", titel: "Verhaal van vandaag", uitleg: "Elke dag een nieuw voorleesverhaal." },
  { icoon: "klusjes", kleur: "honing", titel: "Klusjes en zakgeld", uitleg: "Klusjes met plaatjes, een spaarpot en leren omgaan met geld." },
  { icoon: "stickers", kleur: "blad", titel: "Stickerboek", uitleg: "Stickers sparen met alles wat je kind leert." },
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
      <h1>Hoi {member?.display_name}!</h1>
      <SamenVerzoekMelding />
      <Link to="/samenspelen" className="card" style={{ display: "block", textDecoration: "none", color: "inherit" }}>
        <strong>🌍 Samen spelen</strong>
        <p style={{ margin: ".25rem 0 0" }}>Vriendjes, speelnamen en met wie je kind speelde →</p>
      </Link>
      <div className="card">
        <strong>Zo gaat je kind spelen</strong>
        <ol style={{ margin: ".5rem 0 0", paddingLeft: "1.2rem" }}>
          <li>{kids && kids.length > 0 ? <>Kind toegevoegd: {kids.map((k) => `${k.avatar} ${k.display_name}`).join(", ")} ✅</> : <Link to="/kind-toevoegen">Voeg je kind toe</Link>}</li>
          <li>{tablet ? "Deze tablet of telefoon is klaargezet ✅" : <><Link to="/tablet">Zet de tablet of telefoon klaar</Link> waarop je kind speelt.</>}</li>
          <li>Je kind logt in met de plaatjescode en kiest <b>Samen spelen</b>.</li>
        </ol>
      </div>
      <h2 style={{ marginTop: "1.5rem" }}>Dit zit er ook in Nestmundo</h2>
      <p className="muted" style={{ marginTop: 0 }}>Met een gratis account kan je kind alleen samen spelen. Tik op een tegel om te zien wat het is.</p>
      <div className="vaktegels">
        {OP_SLOT.map((t, n) => <VakTegel key={t.titel} nr={n} icoon={t.icoon} kleur={t.kleur} titel={t.titel} slot={() => setUitleg(t)} />)}
      </div>
      {uitleg && <div className="card" style={{ marginTop: "1rem", borderColor: "var(--terra)" }}>
        <strong>🔒 {uitleg.titel}</strong>
        <p style={{ margin: ".25rem 0 .5rem" }}>{uitleg.uitleg} Dit zit in Nestmundo met een abonnement.</p>
        <a className="btn terra" href="https://www.nestmundo.com" target="_blank" rel="noopener">Bekijk Nestmundo</a>
      </div>}
      <div className="card" style={{ marginTop: "1rem" }}>
        <strong>💛 Gratis speelvriendje</strong>
        <p style={{ margin: ".25rem 0 0" }}>Jullie kind kan gratis online spelen met vriendjes: onbeperkt met kinderen van gezinnen met een
          abonnement, 3 potjes per dag met kinderen die ook een gratis account hebben. Geen chat, geen reclame, alleen vriendjes die jullie zelf goedkeuren.
          Wil je alles van Nestmundo? Kijk op <a href="https://www.nestmundo.com" target="_blank" rel="noopener">nestmundo.com</a>.</p>
      </div>
      <div className="row">
        <Link className="btn secondary" to="/kind-toevoegen">Kind toevoegen</Link>
        <Link className="btn secondary" to="/beheer">Beheer</Link>
      </div>
    </div>
  </>;
}
