import Versie from "../../components/Versie";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import TopBar from "../../components/TopBar";
import { startPreview, startSelfPlay, stopPreview, useSession } from "../../lib/session";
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
import { ui, uiv } from "../../lib/taalpakket";
import { FamilieGroet } from "../../huisstijl/Maatje";
import { PushUitnodiging } from "../../components/OuderPush";
import { zetAppGetal } from "../../lib/ouderPush";

// Startscherm voor ouders: eerst de kinderen van vandaag (speeltijd, verdiend met leren, extra minuten geven), dan de
// tegels in eigen volgorde (plus vastgezette snelkoppelingen): leren, spelletjes, filmpjes, en daarna de verhuishulp.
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
  // Getal op het app-icoon: zoveel tekeningen en klusjes wachten op een ouder.
  useEffect(() => {
    if (!family) return;
    supabase.from("tekeningen").select("id", { count: "exact", head: true }).eq("family_id", family.id).eq("status", "nieuw")
      .then(({ count }) => zetAppGetal((count ?? 0) + klusjesWacht));
  }, [family, klusjesWacht]);
  const hulpNieuw = useHulpGevraagd().filter((h) => h.nieuw > 0);
  const device = getDevice();
  const online = useOnline();
  // Snel 10 minuten extra speeltijd geven (zonder internet kan dat op de tablet zelf, met de ouderpincode).
  async function extra(id: string) {
    const { data, error } = await supabase.rpc("grant_bonus", { p_member_id: id, p_minutes: 10, p_reason: null });
    if (!error && data) setStatus((s) => ({ ...s, [id]: data as PlaytimeStatus }));
  }
  const self = (path: string) => () => { stopPreview(); startSelfPlay(); nav(path); };
  const aan = (id: string) => isOn(member?.home_sections, id);

  // De vaste tegels, in de standaardvolgorde: eerst leren met beloning en wat de kinderen doen, daarna de hulp
  // bij de verhuizing (verhuisgids, prikbord, bedrijvengids). De ouder kan de volgorde zelf aanpassen.
  const tegels: Tegel[] = [
    ...(aan("learn") ? [{ id: "leren", icoon: "📚", label: ui("ui.ouder.parenthome.leren"), onClick: self("/kind/leren"), offline: true }] : []),
    ...(aan("stickers") ? [{ id: "sticker", icoon: "⭐", label: ui("ui.ouder.parenthome.stickerboek"), onClick: self("/kind/stickers") }] : []),
    ...(aan("games") ? [{ id: "spel", icoon: "🎮", label: ui("ui.ouder.parenthome.spelletjes"), onClick: self("/kind/spelletjes"), offline: true }] : []),
    ...(aan("videos") ? [{ id: "film", icoon: "📺", label: ui("ui.ouder.parenthome.filmpjes"), onClick: self("/kind/filmpjes") }] : []),
    { id: "klusjes", icoon: "🧹", label: ui("ui.ouder.parenthome.klusjes_en_zakgeld"), to: "/klusjes",
      extra: klusjesWacht > 0 ? <span className="tile-bolletje" aria-label={`${klusjesWacht} te bekijken`}>{klusjesWacht}</span> : null },
    { id: "voorlezen", icoon: "🎙️", label: ui("ui.ouder.parenthome.voorlezen"), to: "/voorlezen" },
    { id: "teken", icoon: "📒", label: ui("ui.ouder.parenthome.tekenboek"), to: "/tekenboek" },
    { id: "samen", icoon: "🌍", label: ui("ui.ouder.parenthome.samen_spelen"), to: "/samenspelen" },
    { id: "opaoma", icoon: "👵", label: ui("ui.ouder.parenthome.familie_en_vrienden"), to: "/opa-oma" },
    { id: "zinnen", icoon: "🔊", label: ui("ui.ouder.parenthome.zinnen_voor_jou"), to: "/zinnen", offline: true },
    { id: "coach", icoon: "🗣️", label: ui("ui.ouder.parenthome.taalcoaches"), to: "/taalcoaches", extra: <TaalcoachesTegelTekst /> },
    { id: "gids", icoon: "🧳", label: ui("ui.ouder.parenthome.verhuisgids"), to: "/verhuisgids", offline: true, extra: <VerhuisgidsTegelTekst /> },
    { id: "verhaal", icoon: "📖", label: ui("ui.ouder.parenthome.verhuisverhaal"), to: "/verhuisverhaal", offline: true, extra: <VerhaalTegelTekst /> },
    { id: "prikbord", icoon: "📌", label: ui("ui.ouder.parenthome.prikbord"), to: "/prikbord",
      extra: prikbordNieuw > 0 ? <span className="tile-bolletje" aria-label={`${prikbordNieuw} nieuw`}>{prikbordNieuw}</span> : null },
    { id: "community", icoon: "💬", label: ui("ui.ouder.parenthome.community"), to: "/community",
      extra: aantalNieuw > 0 ? <span className="tile-bolletje" aria-label={`${aantalNieuw} nieuw`}>{aantalNieuw}</span> : null },
    { id: "bedrijven", icoon: "🤝", label: ui("ui.partners.tegel"), to: "/bedrijven" },
    ...(aan("kaart") ? [{ id: "kaart", icoon: "🎡", label: ui("ui.ouder.parenthome.uitjes"), to: "/uitjes" }] : []),
    { id: "kinderen", icoon: "➕", label: ui("ui.ouder.parenthome.kind_toevoegen"), to: "/kind-toevoegen" },
    { id: "beheer", icoon: "⚙️", label: ui("ui.ouder.parenthome.beheer"), to: "/beheer" },
  ];

  // Instellingen die je anders diep in Beheer moet zoeken. Een ouder kan ze als tegel op het startscherm zetten.
  const snelkoppelingen: Snelkoppeling[] = [
    ...kids.flatMap((k): Snelkoppeling[] => [
      { id: `snel:speeltijd:${k.id}`, groep: `${k.avatar} ${k.display_name}`, icoon: k.avatar, label: uiv("ui.ouder.parenthome.speeltijd_display_name", { display_name: k.display_name }),
        keuze: ui("ui.ouder.parenthome.speeltijd_en_regels"), to: `/beheer?kind=${k.id}&tab=speeltijd` },
      { id: `snel:leerstof:${k.id}`, groep: `${k.avatar} ${k.display_name}`, icoon: k.avatar, label: uiv("ui.ouder.parenthome.leerstof_display_name", { display_name: k.display_name }),
        keuze: ui("ui.ouder.parenthome.leerstof_en_vakken"), to: `/beheer?kind=${k.id}&tab=leerstof` },
      { id: `snel:kijk:${k.id}`, groep: `${k.avatar} ${k.display_name}`, icoon: k.avatar, label: uiv("ui.ouder.parenthome.bekijk_als_display_name", { display_name: k.display_name }),
        keuze: ui("ui.ouder.parenthome.bekijk_als_kind"), onClick: () => { startPreview(k.id); nav("/kind"); } },
    ]),
    { id: "snel:filmpjes", groep: ui("ui.ouder.parenthome.gezin_en_instellingen"), icoon: "📺", label: ui("ui.ouder.parenthome.kanalen_goedkeuren"), to: "/beheer?tab=filmpjes" },
    { id: "snel:tekeningen", groep: ui("ui.ouder.parenthome.gezin_en_instellingen"), icoon: "🖼️", label: ui("ui.ouder.parenthome.tekeningen_van_de_kinderen"), to: "/tekeningen" },
    { id: "snel:gezin", groep: ui("ui.ouder.parenthome.gezin_en_instellingen"), icoon: "👨‍👩‍👧", label: ui("ui.ouder.parenthome.gezin_en_uitnodigen"), to: "/beheer?tab=gezin" },
    { id: "snel:tablet", groep: ui("ui.ouder.parenthome.gezin_en_instellingen"), icoon: "📱", label: ui("ui.ouder.parenthome.tablet_instellen"), to: "/beheer?tab=tablet" },
    { id: "snel:coachlessen", groep: ui("ui.ouder.parenthome.gezin_en_instellingen"), icoon: "📅", label: ui("ui.ouder.parenthome.lessen_taalcoach"), to: "/taalcoaches/lessen" },
    { id: "snel:plekfotos", groep: ui("ui.ouder.parenthome.gezin_en_instellingen"), icoon: "📷", label: ui("ui.ouder.parenthome.mijn_plekfoto_s"), to: "/plekfotos" },
    { id: "snel:hulp", groep: ui("ui.ouder.parenthome.gezin_en_instellingen"), icoon: "💬", label: ui("ui.ouder.parenthome.hulp_en_contact"), to: "/beheer?tab=hulp" },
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
        <PushUitnodiging />
        {nieuweAntwoorden.length > 0 && <Link to={`/community?onderwerp=${nieuweAntwoorden[0].onderwerp}${nieuweAntwoorden[0].land ? `&land=${nieuweAntwoorden[0].land}` : ""}`} className="card cm-melding">
          <strong>{uiv("ui.ouder.parenthome.a_op_b", { a: aantalNieuw === 1 ? ui("ui.ouder.parenthome.er_is_een_antwoord") : uiv("ui.ouder.parenthome.er_zijn_aantalnieuw_antwoorden", { aantalNieuw }), b: nieuweAntwoorden.length === 1 ? ui("ui.ouder.parenthome.een_vraag_die_je_volgt") : uiv("ui.ouder.parenthome.n_vragen_die_je_volgt", { n: nieuweAntwoorden.length }) })}</strong>
          <p style={{ margin: ".25rem 0 0" }}>{uiv("ui.ouder.parenthome.a_bekijk_het_in_de", { a: nieuweAntwoorden[0].vraag.length > 90 ? nieuweAntwoorden[0].vraag.slice(0, 90) + "…" : nieuweAntwoorden[0].vraag })}</p>
        </Link>}
        {hulpNieuw.length > 0 && (() => {
          const h = hulpNieuw[0], l = landVan(h.land);
          return l ? <Link to={`/community?land=${h.land}&onderwerp=alle&open=1`} className="card cm-melding">
            <strong>{uiv("ui.ouder.parenthome.a_over_vlag_naam", { a: h.nieuw === 1 ? ui("ui.ouder.parenthome.een_nieuwe_vraag") : uiv("ui.ouder.parenthome.n_nieuwe_vragen", { n: h.nieuw }), vlag: l.vlag, naam: l.naam })}</strong>
            <p style={{ margin: ".25rem 0 0" }}>{uiv("ui.ouder.parenthome.jij_kent_naam_kun_jij", { naam: l.naam })}</p>
          </Link> : null;
        })()}
        {prikbordNieuw > 0 && <Link to="/prikbord" className="card cm-melding">
          <strong>{uiv("ui.ouder.parenthome.a_op_het_prikbord", { a: prikbordNieuw === 1 ? ui("ui.ouder.parenthome.er_is_een_nieuwe_reactie") : uiv("ui.ouder.parenthome.er_zijn_prikbordnieuw_nieuwe_reacties", { prikbordNieuw }) })}</strong>
          <p style={{ margin: ".25rem 0 0" }}>{ui("ui.ouder.parenthome.bekijk_het_op_het_prikbord")}</p>
        </Link>}
        <h1>{ui("ui.ouder.parenthome.hoi")}{" "}{member?.display_name}!</h1>
        <FamilieGroet tekst={ui(`ui.ouder.parenthome.familie_groet_${(Math.floor(Date.now() / 86_400_000) % 3) + 1}`)} />
        {kids.length > 0 && <>
          <h2>{ui("ui.ouder.parenthome.kinderen_vandaag")}</h2>
          <div className="grid" style={{ marginBottom: "1rem" }}>
            {kids.map((k) => {
              const st = status[k.id];
              return (
                <div key={k.id} className="card" style={{ margin: 0 }}>
                  <Link to={`/beheer?kind=${k.id}`} style={{ textDecoration: "none", color: "inherit" }}>
                    <div className="big-emoji">{k.avatar}</div>
                    <h3>{k.display_name}</h3>
                    {st ? <p className="muted">{uiv("ui.ouder.parenthome.speeltijd_a_van_total_minutes", { a: Math.round(st.used_seconds / 60), total_minutes: st.total_minutes })}<br />{uiv("ui.ouder.parenthome.verdiend_met_leren_earned_minutes", { earned_minutes: st.earned_minutes })}</p> : <p className="muted">…</p>}
                  </Link>
                  <button className="secondary" style={{ marginTop: ".25rem", marginRight: ".4rem" }} disabled={!online}
                    title={online ? undefined : ui("ui.ouder.parenthome.werkt_alleen_met_internet")}
                    onClick={() => extra(k.id)}>{ui("ui.ouder.childsettings.10_min_extra")}</button>
                  <button className="secondary" style={{ marginTop: ".25rem" }} disabled={!online}
                    title={online ? undefined : ui("ui.ouder.parenthome.werkt_alleen_met_internet")}
                    onClick={() => { startPreview(k.id); nav("/kind"); }}>{ui("ui.ouder.parenthome.bekijk_als_kind")}{!online && <span className="online-label">{ui("ui.ouder.parenthome.alleen_online")}</span>}</button>
                </div>
              );
            })}
          </div>
        </>}
        <Startscherm tegels={tegels} snelkoppelingen={snelkoppelingen} />


        {device && <p className="muted">{ui("ui.ouder.parenthome.dit_apparaat_is_ingesteld_voor")}{" "}<Link to="/kinderen">{ui("ui.ouder.parenthome.naar_het_kinderscherm")}</Link></p>}
        <Versie />
      </div>
    </>
  );
}
