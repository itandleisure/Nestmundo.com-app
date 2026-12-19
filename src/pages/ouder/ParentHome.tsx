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
import { VerhaalMelding } from "./Verhuisverhaal";
import { useHulpGevraagd, useNieuweAntwoorden } from "../../components/CommunityVragen";
import { landVan } from "../../lib/community";
import { KlusjesMelding, useWachtendeKlusjes } from "./KlusjesOuder";
import { usePrikbordNieuw } from "./Prikbord";
import OuderGroepen, { type Groep } from "./OuderGroepen";
import { ui, uiv } from "../../lib/taalpakket";
import { FamilieGroet } from "../../huisstijl/Maatje";
import { PushUitnodiging } from "../../components/OuderPush";
import { zetAppGetal } from "../../lib/ouderPush";

// Startscherm voor ouders, in groepen met sprongknoppen bovenaan (zie OuderGroepen). Eerst "Vandaag": wat op de ouder
// wacht en de kinderen van vandaag (speeltijd, verdiend met leren, extra minuten geven). Daarna de groepen: Kinderen
// (regelen), Leren en spelen, Familie en vrienden, Verhuizen, Erop uit, Voor jou en Gezin en instellingen.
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

  const bolletje = (n: number) => n > 0 ? <span className="tile-bolletje" aria-label={`${n}`}>{n}</span> : null;
  const groepen: Groep[] = [
    { id: "kinderen", icoon: "🧒", titel: ui("ui.ouder.parenthome.groep_kinderen"), uitleg: ui("ui.ouder.parenthome.groep_kinderen_uitleg"), tegels: [
      { id: "inzicht", icoon: "📊", label: ui("ui.ouder.parenthome.wat_doen_de_kinderen"), to: "/inzicht" },
      { id: "klusjes", icoon: "🧹", label: ui("ui.ouder.parenthome.klusjes_en_zakgeld"), to: "/klusjes", extra: bolletje(klusjesWacht) },
      { id: "speeltijd", icoon: "⏱️", label: ui("ui.ouder.parenthome.speeltijd_regels"), to: "/beheer?tab=speeltijd" },
      { id: "kanalen", icoon: "📺", label: ui("ui.ouder.parenthome.kanalen_goedkeuren"), to: "/beheer?tab=filmpjes" },
      { id: "teken", icoon: "📒", label: ui("ui.ouder.parenthome.tekenboek"), to: "/tekenboek" },
      { id: "kinderen", icoon: "➕", label: ui("ui.ouder.parenthome.kind_toevoegen"), to: "/kind-toevoegen" },
    ] },
    { id: "leren", icoon: "🎒", titel: ui("ui.ouder.parenthome.groep_leren"), uitleg: ui("ui.ouder.parenthome.groep_leren_uitleg"), tegels: [
      ...(aan("learn") ? [{ id: "leren", icoon: "📚", label: ui("ui.ouder.parenthome.leren"), onClick: self("/kind/leren"), offline: true }] : []),
      ...(aan("games") ? [{ id: "spel", icoon: "🎮", label: ui("ui.ouder.parenthome.spelletjes"), onClick: self("/kind/spelletjes"), offline: true }] : []),
      ...(aan("videos") ? [{ id: "film", icoon: "📺", label: ui("ui.ouder.parenthome.filmpjes"), onClick: self("/kind/filmpjes") }] : []),
      ...(aan("stickers") ? [{ id: "sticker", icoon: "⭐", label: ui("ui.ouder.parenthome.stickerboek"), onClick: self("/kind/stickers") }] : []),
      { id: "voorlezen", icoon: "🎙️", label: ui("ui.ouder.parenthome.voorlezen"), to: "/voorlezen" },
    ] },
    { id: "familie", icoon: "👵", titel: ui("ui.ouder.parenthome.groep_familie"), uitleg: ui("ui.ouder.parenthome.groep_familie_uitleg"), tegels: [
      { id: "opaoma", icoon: "👵", label: ui("ui.ouder.parenthome.opa_en_oma"), to: "/opa-oma" },
      { id: "samen", icoon: "🌍", label: ui("ui.ouder.parenthome.samen_spelen"), to: "/samenspelen" },
      { id: "optv", icoon: "📺", label: ui("ui.ouder.parenthome.samen_op_tv"), to: "/samen-op-tv" },
      { id: "gezin", icoon: "👨‍👩‍👧", label: ui("ui.ouder.parenthome.gezin_en_uitnodigen"), to: "/beheer?tab=gezin" },
    ] },
    { id: "verhuizen", icoon: "🧳", titel: ui("ui.ouder.parenthome.groep_verhuizen"), uitleg: ui("ui.ouder.parenthome.groep_verhuizen_uitleg"), tegels: [
      { id: "gids", icoon: "🧳", label: ui("ui.ouder.parenthome.verhuisgids"), to: "/verhuisgids", offline: true, extra: <VerhuisgidsTegelTekst /> },
      { id: "verhaal", icoon: "📖", label: ui("ui.ouder.parenthome.verhuisverhaal"), to: "/verhuisverhaal", offline: true },
      { id: "community", icoon: "💬", label: ui("ui.ouder.parenthome.community"), to: "/community", extra: bolletje(aantalNieuw) },
      { id: "bedrijven", icoon: "🤝", label: ui("ui.partners.tegel"), to: "/bedrijven" },
    ] },
    { id: "eropuit", icoon: "🎡", titel: ui("ui.ouder.parenthome.groep_eropuit"), uitleg: ui("ui.ouder.parenthome.groep_eropuit_uitleg"), tegels: [
      ...(aan("kaart") ? [{ id: "kaart", icoon: "🎡", label: ui("ui.ouder.parenthome.uitjes"), to: "/uitjes" }] : []),
      { id: "prikbord", icoon: "📌", label: ui("ui.ouder.parenthome.prikbord"), to: "/prikbord", extra: bolletje(prikbordNieuw) },
    ] },
    { id: "voorjou", icoon: "🙋", titel: ui("ui.ouder.parenthome.groep_voorjou"), uitleg: ui("ui.ouder.parenthome.groep_voorjou_uitleg"), tegels: [
      { id: "zinnen", icoon: "🔊", label: ui("ui.ouder.parenthome.zinnen_voor_jou"), to: "/zinnen", offline: true },
      { id: "coach", icoon: "🗣️", label: ui("ui.ouder.parenthome.taalcoaches"), to: "/taalcoaches", extra: <TaalcoachesTegelTekst /> },
    ] },
    { id: "instellingen", icoon: "⚙️", titel: ui("ui.ouder.parenthome.gezin_en_instellingen"), uitleg: ui("ui.ouder.parenthome.groep_instellingen_uitleg"), tegels: [
      { id: "beheer", icoon: "⚙️", label: ui("ui.ouder.parenthome.beheer"), to: "/beheer" },
      { id: "tablet", icoon: "📱", label: ui("ui.ouder.parenthome.tablet_instellen"), to: "/beheer?tab=tablet" },
      { id: "hulp", icoon: "💬", label: ui("ui.ouder.parenthome.hulp_en_contact"), to: "/beheer?tab=hulp" },
    ] },
  ];

  return (
    <>
      <TopBar />
      <div className="wrap">
        <h1>{ui("ui.ouder.parenthome.hoi")}{" "}{member?.display_name}!</h1>
        <FamilieGroet tekst={ui(`ui.ouder.parenthome.familie_groet_${(Math.floor(Date.now() / 86_400_000) % 3) + 1}`)} />
        <OuderGroepen groepen={groepen} vandaag={<>
          {/* Alles wat op een ouder wacht in één blok. Het kopje staat er alleen als er iets in staat (zie .wacht-op-jou). */}
          <div className="wacht-op-jou" data-kop={ui("ui.ouder.parenthome.wacht_op_jou")}>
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
          </div>
          {kids.length > 0 && <h2><span aria-hidden="true">☀️</span> {ui("ui.ouder.parenthome.kinderen_vandaag")}</h2>}
          {kids.length > 0 && <p className="muted">{ui("ui.ouder.parenthome.extra_voor_beide")}</p>}
          <div className="kind-vandaag-lijst">
            {kids.map((k) => {
              const st = status[k.id];
              const deel = st && st.total_minutes ? Math.min(100, Math.round((st.used_seconds / 60 / st.total_minutes) * 100)) : 0;
              return (
                <div key={k.id} className="card kind-vandaag">
                  <Link to={`/beheer?kind=${k.id}`} className="kind-vandaag-info">
                    <span className="kind-vandaag-avatar" aria-hidden="true">{k.avatar}</span>
                    <span>
                      <strong>{k.display_name}</strong>
                      {st ? <span className="muted">{uiv("ui.ouder.parenthome.speeltijd_a_van_total_minutes", { a: Math.round(st.used_seconds / 60), total_minutes: st.total_minutes })} · {uiv("ui.ouder.parenthome.verdiend_met_leren_earned_minutes", { earned_minutes: st.earned_minutes })}</span> : <span className="muted">…</span>}
                      <span className="kind-vandaag-balk"><span style={{ width: `${deel}%` }} /></span>
                    </span>
                  </Link>
                  <div className="kind-vandaag-knoppen">
                    <button className="secondary" disabled={!online} title={online ? undefined : ui("ui.ouder.parenthome.werkt_alleen_met_internet")}
                      onClick={() => extra(k.id)}>{ui("ui.ouder.childsettings.10_min_extra")}</button>
                    <button className="secondary" disabled={!online} title={online ? undefined : ui("ui.ouder.parenthome.werkt_alleen_met_internet")}
                      onClick={() => { startPreview(k.id); nav("/kind"); }}>{ui("ui.ouder.parenthome.bekijk_als_kind")}</button>
                    <Link className="btn secondary" to={`/inzicht?kind=${k.id}`}>📊 {ui("ui.ouder.parenthome.wat_deed_kind")}</Link>
                  </div>
                </div>
              );
            })}
          </div>
        </>} />


        {device && <p className="muted">{ui("ui.ouder.parenthome.dit_apparaat_is_ingesteld_voor")}{" "}<Link to="/kinderen">{ui("ui.ouder.parenthome.naar_het_kinderscherm")}</Link></p>}
        <Versie />
      </div>
    </>
  );
}
