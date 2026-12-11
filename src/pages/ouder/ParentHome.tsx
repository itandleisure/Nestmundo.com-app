import Versie from "../../components/Versie";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { startPreview, startSelfPlay, useSession } from "../../lib/session";
import { supabase, type Member, type PlaytimeStatus } from "../../lib/supabase";
import { useOnline } from "../../lib/online";
import { getDevice } from "../../lib/device";
import { GemeldeFotosMelding } from "./MijnPlekFotos";
import { isOn } from "../../lib/sections";
import { NieuweTekeningenMelding } from "./Tekeningen";
import { SamenVerzoekMelding } from "./SamenSpelenOuder";
import { TaalcoachesTegelTekst } from "./TaalcoachesBinnenkort";
import { VerhuisgidsTegelTekst } from "./Verhuisgids";
import { VerhaalMelding, VerhaalTegelTekst } from "./Verhuisverhaal";
import { useHulpGevraagd, useNieuweAntwoorden } from "../../components/CommunityVragen";
import { landVan } from "../../lib/community";
import { KlusjesMelding, useWachtendeKlusjes } from "./KlusjesOuder";
import { usePrikbordNieuw } from "./Prikbord";
import Startscherm, { type Snelkoppeling, type Tegel } from "./Startscherm";

// Startscherm voor ouders (tegels in eigen volgorde, plus vastgezette snelkoppelingen): de verhuisgids (emigratie-checklist), zelf spelen, leren en filmpjes kijken, de kinderen van vandaag, en Beheer.
export default function ParentHome() {
  const { family, member } = useSession();
  const nav = useNavigate();
  const [kids, setKids] = useState<Member[]>([]);
  const [status, setStatus] = useState<Record<string, PlaytimeStatus>>({});

  useEffect(() => {
    if (!family) return;
    (async () => {
      const { data } = await supabase.from("family_members")
        .select("id, family_id, user_id, role, display_name, avatar, birth_year, age_band, last_seen_at, home_sections, learn_subjects, games, language, learn_language")
        .eq("family_id", family.id).eq("role", "child").order("created_at");
      const list = (data as Member[]) ?? [];
      setKids(list);
      const entries = await Promise.all(list.map(async (k) => {
        const { data: st } = await supabase.rpc("playtime_status", { p_member_id: k.id });
        return [k.id, st as PlaytimeStatus] as const;
      }));
      setStatus(Object.fromEntries(entries));
    })();
  }, [family]);

  const nieuweAntwoorden = useNieuweAntwoorden();
  const aantalNieuw = nieuweAntwoorden.reduce((a, b) => a + b.aantal, 0);
  const klusjesWacht = useWachtendeKlusjes();
  const prikbordNieuw = usePrikbordNieuw();
  const hulpNieuw = useHulpGevraagd().filter((h) => h.nieuw > 0);
  const device = getDevice();
  const online = useOnline();
  const self = (path: string) => () => { startSelfPlay(); nav(path); };
  const aan = (id: string) => isOn(member?.home_sections, id);

  // De vaste tegels, in de standaardvolgorde. De ouder kan de volgorde zelf aanpassen.
  const tegels: Tegel[] = [
    ...(aan("games") ? [{ id: "spel", icoon: "🎮", label: "Spelletjes", onClick: self("/kind/spelletjes"), offline: true }] : []),
    ...(aan("learn") ? [{ id: "leren", icoon: "📚", label: "Leren", onClick: self("/kind/leren"), offline: true }] : []),
    ...(aan("videos") ? [{ id: "film", icoon: "📺", label: "Filmpjes", onClick: self("/kind/filmpjes") }] : []),
    ...(aan("stickers") ? [{ id: "sticker", icoon: "⭐", label: "Stickerboek", onClick: self("/kind/stickers") }] : []),
    ...(aan("kaart") ? [{ id: "kaart", icoon: "🎡", label: "Uitjes", to: "/uitjes" }] : []),
    { id: "gids", icoon: "🧳", label: "Verhuisgids", to: "/verhuisgids", offline: true, extra: <VerhuisgidsTegelTekst /> },
    { id: "verhaal", icoon: "📖", label: "Verhuisverhaal", to: "/verhuisverhaal", offline: true, extra: <VerhaalTegelTekst /> },
    { id: "zinnen", icoon: "🇪🇸", label: "Spaans voor jou", to: "/zinnen", offline: true },
    { id: "coach", icoon: "🗣️", label: "Taalcoaches", to: "/taalcoaches", extra: <TaalcoachesTegelTekst /> },
    { id: "community", icoon: "💬", label: "Community", to: "/community",
      extra: aantalNieuw > 0 ? <span className="tile-bolletje" aria-label={`${aantalNieuw} nieuw`}>{aantalNieuw}</span> : null },
    { id: "bedrijven", icoon: "🤝", label: "Aanbevolen bedrijven", to: "/bedrijven" },
    { id: "prikbord", icoon: "📌", label: "Prikbord", to: "/prikbord",
      extra: prikbordNieuw > 0 ? <span className="tile-bolletje" aria-label={`${prikbordNieuw} nieuw`}>{prikbordNieuw}</span> : null },
    { id: "klusjes", icoon: "🧹", label: "Klusjes en zakgeld", to: "/klusjes",
      extra: klusjesWacht > 0 ? <span className="tile-bolletje" aria-label={`${klusjesWacht} te bekijken`}>{klusjesWacht}</span> : null },
    { id: "samen", icoon: "🌍", label: "Samen spelen", to: "/samenspelen" },
    { id: "teken", icoon: "📒", label: "Tekenboek", to: "/tekenboek" },
    { id: "voorlezen", icoon: "🎙️", label: "Voorlezen", to: "/voorlezen" },
    { id: "opaoma", icoon: "👵", label: "Familie en vrienden", to: "/opa-oma" },
    { id: "kinderen", icoon: "➕", label: "Kind toevoegen", to: "/kind-toevoegen" },
    { id: "beheer", icoon: "⚙️", label: "Beheer", to: "/beheer" },
  ];

  // Instellingen die je anders diep in Beheer moet zoeken. Een ouder kan ze als tegel op het startscherm zetten.
  const snelkoppelingen: Snelkoppeling[] = [
    ...kids.flatMap((k): Snelkoppeling[] => [
      { id: `snel:speeltijd:${k.id}`, groep: `${k.avatar} ${k.display_name}`, icoon: k.avatar, label: `Speeltijd ${k.display_name}`,
        keuze: "⏱️ Speeltijd en regels", to: `/beheer?kind=${k.id}&tab=speeltijd` },
      { id: `snel:leerstof:${k.id}`, groep: `${k.avatar} ${k.display_name}`, icoon: k.avatar, label: `Leerstof ${k.display_name}`,
        keuze: "📚 Leerstof en vakken", to: `/beheer?kind=${k.id}&tab=leerstof` },
      { id: `snel:kijk:${k.id}`, groep: `${k.avatar} ${k.display_name}`, icoon: k.avatar, label: `Bekijk als ${k.display_name}`,
        keuze: "👀 Bekijk als kind", onClick: () => { startPreview(k.id); nav("/kind"); } },
    ]),
    { id: "snel:filmpjes", groep: "Gezin en instellingen", icoon: "📺", label: "Kanalen goedkeuren", to: "/beheer?tab=filmpjes" },
    { id: "snel:tekeningen", groep: "Gezin en instellingen", icoon: "🖼️", label: "Tekeningen van de kinderen", to: "/tekeningen" },
    { id: "snel:gezin", groep: "Gezin en instellingen", icoon: "👨‍👩‍👧", label: "Gezin en uitnodigen", to: "/beheer?tab=gezin" },
    { id: "snel:tablet", groep: "Gezin en instellingen", icoon: "📱", label: "Tablet instellen", to: "/beheer?tab=tablet" },
    { id: "snel:coachlessen", groep: "Gezin en instellingen", icoon: "📅", label: "Lessen taalcoach", to: "/taalcoaches/lessen" },
    { id: "snel:plekfotos", groep: "Gezin en instellingen", icoon: "📷", label: "Mijn plekfoto's", to: "/plekfotos" },
    { id: "snel:hulp", groep: "Gezin en instellingen", icoon: "💬", label: "Hulp en contact", to: "/beheer?tab=hulp" },
  ];

  return (
    <>
      <TopBar />
      <div className="wrap">
        <GemeldeFotosMelding />
        <KlusjesMelding />
        <NieuweTekeningenMelding />
        <SamenVerzoekMelding />
        <VerhaalMelding />
        {nieuweAntwoorden.length > 0 && <Link to={`/community?onderwerp=${nieuweAntwoorden[0].onderwerp}${nieuweAntwoorden[0].land ? `&land=${nieuweAntwoorden[0].land}` : ""}`} className="card cm-melding">
          <strong>💬 {aantalNieuw === 1 ? "Er is een antwoord" : `Er zijn ${aantalNieuw} antwoorden`} op {nieuweAntwoorden.length === 1 ? "een vraag die je volgt" : `${nieuweAntwoorden.length} vragen die je volgt`}</strong>
          <p style={{ margin: ".25rem 0 0" }}>"{nieuweAntwoorden[0].vraag.length > 90 ? nieuweAntwoorden[0].vraag.slice(0, 90) + "…" : nieuweAntwoorden[0].vraag}" Bekijk het in de Community →</p>
        </Link>}
        {hulpNieuw.length > 0 && (() => {
          const h = hulpNieuw[0], l = landVan(h.land);
          return l ? <Link to={`/community?land=${h.land}&onderwerp=alle&open=1`} className="card cm-melding">
            <strong>🙋 {h.nieuw === 1 ? "Een nieuwe vraag" : `${h.nieuw} nieuwe vragen`} over {l.vlag} {l.naam}</strong>
            <p style={{ margin: ".25rem 0 0" }}>Jij kent {l.naam}. Kun jij helpen? Bekijk het in de Community →</p>
          </Link> : null;
        })()}
        {prikbordNieuw > 0 && <Link to="/prikbord" className="card cm-melding">
          <strong>📌 {prikbordNieuw === 1 ? "Er is een nieuwe reactie" : `Er zijn ${prikbordNieuw} nieuwe reacties`} op het prikbord</strong>
          <p style={{ margin: ".25rem 0 0" }}>Bekijk het op het prikbord →</p>
        </Link>}
        <h1>Hoi {member?.display_name}!</h1>
        <Startscherm tegels={tegels} snelkoppelingen={snelkoppelingen} />

        {kids.length > 0 && <>
          <h2>Kinderen vandaag</h2>
          <div className="grid" style={{ marginBottom: "1rem" }}>
            {kids.map((k) => {
              const st = status[k.id];
              return (
                <div key={k.id} className="card" style={{ margin: 0 }}>
                  <Link to={`/beheer?kind=${k.id}`} style={{ textDecoration: "none", color: "inherit" }}>
                    <div className="big-emoji">{k.avatar}</div>
                    <h3>{k.display_name}</h3>
                    {st ? <p className="muted">
                      Speeltijd: {Math.round(st.used_seconds / 60)} van {st.total_minutes} min<br />
                      Verdiend met leren: {st.earned_minutes} min
                    </p> : <p className="muted">…</p>}
                  </Link>
                  <button className="secondary" style={{ marginTop: ".25rem" }} disabled={!online}
                    title={online ? undefined : "Werkt alleen met internet"}
                    onClick={() => { startPreview(k.id); nav("/kind"); }}>👀 Bekijk als kind{!online && <span className="online-label">Alleen online</span>}</button>
                </div>
              );
            })}
          </div>
        </>}

        {device && <p className="muted">
          Dit apparaat is ingesteld voor de kinderen. <Link to="/kinderen">Naar het kinderscherm</Link></p>}
        <Versie />
      </div>
    </>
  );
}
