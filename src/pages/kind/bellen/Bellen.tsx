// Kind: bellen met opa en oma (alleen als papa of mama dat heeft aangezet), "Oma belt!" op het startscherm,
// en groetjes van opa en oma (een duimpje, hartje, ster, knuffel of extra speeltijd).
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import BelScherm from "../../../components/BelScherm";
import { groetTeken, opaOma, useBelgeluid, useOverzicht, type Gesprek, type Groet, type Overzicht, type Wie } from "../../../lib/opaOma";
import { useSession } from "../../../lib/session";
import { supabase } from "../../../lib/supabase";
import { speak } from "../../../lib/words";
import "../../../components/belscherm.css";
import Welkom from "../../../huisstijl/Welkom";
import { useOnline } from "../../../lib/online";
import { verversInBeeld } from "../../../lib/verversen";
import { ui, uiv, huidigeLeesTaal } from "../../../lib/taalpakket";

export default function KindBellen() {
  const { member, preview } = useSession();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const wie = useMemo<Wie | null>(() => (member && !preview ? { ik: member.id } : null), [member, preview]);
  const { data, fout } = useOverzicht(wie, 6000);
  const [gesprek, setGesprek] = useState<string | null>(params.get("gesprek"));
  const [bezig, setBezig] = useState(false);
  const [melding, setMelding] = useState("");

  if (preview) return <div className="wrap"><div className="card"><p>{ui("ui.kind.bellen.bellen.bellen_kan_alleen_als_het")}</p>
    <button onClick={() => nav("/kind")}>{ui("ui.kind.bellen.bellen.terug")}</button></div></div>;

  if (gesprek && wie && member) return <BelScherm wie={wie} gesprekId={gesprek} mijnNaam={member.display_name} kind
    onKlaar={() => { setGesprek(null); setParams({}); }} />;

  // Wie er nu is (opa/oma heeft de familiepagina open) staat vooraan, met een groen bolletje.
  const volgorde = { online: 0, bezet: 1, weg: 2 } as const;
  const contacten = (data?.contacten ?? []).filter((c) => c.bellen)
    .sort((a, b) => (a.online ? volgorde[a.online.status] : 1) - (b.online ? volgorde[b.online.status] : 1));
  const erNu = contacten.filter((c) => c.online?.status === "online");
  // Nesto vertelt wie er is (en leest het voor als je op hem tikt).
  const nestoZegt = !contacten.length ? ui("ui.kind.bellen.bellen.wie_wil_je_bellen_tik")
    : erNu.length ? uiv("ui.kind.bellen.bellen.naam_is_er_tik_om_te_bellen", { naam: erNu.map((c) => c.naam).join(" & ") })
    : contacten.some((c) => c.online) ? ui("ui.kind.bellen.bellen.niemand_is_er_nu")
    : ui("ui.kind.bellen.bellen.wie_wil_je_bellen_tik");

  async function bel(id: string, naam: string) {
    if (!wie) return;
    setBezig(true); setMelding("");
    try {
      const g = await opaOma<Gesprek>(wie, { actie: "bel", ander: id });
      setGesprek(g.id);
    } catch (e) {
      const m = (e as Error).message === "bezet" ? uiv("ui.kind.bellen.bellen.naam_is_al_aan_het_bellen", { naam }) : (e as Error).message;
      setMelding(m); speak(m, huidigeLeesTaal());
    } finally { setBezig(false); }
  }

  return <div className="wrap">
    <div className="row" style={{ justifyContent: "space-between" }}>
      <button className="nest-terug" onClick={() => nav("/kind")} aria-label={ui("ui.kind.bellen.bellen.terug_2")}>←</button>
      <h1 style={{ margin: 0 }}>{ui("ui.kind.bellen.bellen.bellen")}</h1>
      <span />
    </div>
    <Welkom tekst={nestoZegt} stemming={erNu.length ? "blij" : "zwaai"} voorlezen={() => speak(nestoZegt, huidigeLeesTaal())} />
    {melding && <div className="error">{melding}</div>}
    {fout && !data && <div className="error">{ui("ui.kind.bellen.bellen.dat_lukte_niet_is_er")}</div>}
    {!data && !fout && <p className="muted">{ui("ui.kind.bellen.bellen.even_laden")}</p>}
    {data && !contacten.length && <div className="card"><p>{ui("ui.kind.bellen.bellen.papa_of_mama_kan_bellen")}</p></div>}
    <div className="bel-contacten">
      {contacten.map((c) => {
        const st = c.online?.status;
        return <button key={c.id} className={`bel-contact ${st === "weg" ? "weg" : ""}`} disabled={bezig || st === "bezet"}
          onClick={() => bel(c.id, c.naam)}>
          {st === "online" && <span className="bel-stip" aria-hidden="true" />}
          {st === "bezet" && <span className="bel-stip bezet" aria-hidden="true" />}
          <span className="bel-groot-avatar">{c.avatar}</span>
          {c.naam}
          <small>{st === "online" ? uiv("ui.kind.bellen.bellen.naam_is_er", { naam: c.naam })
            : st === "bezet" ? ui("ui.kind.bellen.bellen.is_aan_het_bellen")
            : st === "weg" ? ui("ui.kind.bellen.bellen.is_er_nu_niet")
            : ui("ui.kind.bellen.bellen.bellen_2")}</small>
        </button>;
      })}
    </div>
  </div>;
}

// Een oproep van opa of oma: "Oma belt!" over het hele scherm, met opnemen of nu niet.
function InkomendeOproep({ data, wie }: { data: Overzicht | null; wie: Wie | null }) {
  const nav = useNavigate();
  const g = data?.gesprek;
  const inkomend = g && g.status === "belt" && !g.ik_belde ? g : null;
  const [weg, setWeg] = useState<string | null>(null);
  const toon = inkomend && weg !== inkomend.id ? inkomend : null;
  useBelgeluid(!!toon);
  const gezegd = useRef<string | null>(null);
  useEffect(() => {
    if (toon && gezegd.current !== toon.id) { gezegd.current = toon.id; speak(uiv("ui.comp.belscherm.naam_belt", { naam: toon.ander.naam }), huidigeLeesTaal()); }
  }, [toon]);

  async function antwoord(ja: boolean) {
    if (!toon || !wie) return;
    setWeg(toon.id);
    try {
      await opaOma(wie, { actie: "antwoord", gesprek: toon.id, ja });
      if (ja) nav(`/kind/bellen?gesprek=${toon.id}`);
    } catch { /* het gesprek is al voorbij */ }
  }

  if (!toon) return null;
  return <div className="bel-inkomend" role="dialog" aria-label={`${toon.ander.naam} belt`}>
    <div>
      <div className="bel-groot-avatar bel-trilt">{toon.ander.avatar}</div>
      <h2>{uiv("ui.kind.bellen.bellen.naam_belt", { naam: toon.ander.naam })}</h2>
      <div className="row">
        <button className="bel-opnemen" onClick={() => antwoord(true)}>{ui("ui.kind.bellen.bellen.opnemen")}</button>
        <button className="bel-ophang" onClick={() => antwoord(false)}>{ui("ui.kind.bellen.bellen.nu_niet")}</button>
      </div>
    </div>
  </div>;
}

// Overal in de kinderapp (tijdens leren, spelletjes of filmpjes): kijken of opa of oma belt. Zo is het kind
// "online" voor opa en oma zolang de app open is, en komt hun oproep ook echt binnen. Het startscherm en de
// belpagina doen dit zelf al.
export function BelOveral() {
  const { member, preview } = useSession();
  const { pathname } = useLocation();
  const online = useOnline();
  const zelf = pathname === "/kind" || pathname.startsWith("/kind/bellen");
  const wie = useMemo<Wie | null>(() => (member && member.role === "child" && !preview && online && !zelf ? { ik: member.id } : null),
    [member, preview, online, zelf]);
  const { data } = useOverzicht(wie, 8000);
  if (!wie) return null;
  return <InkomendeOproep data={data} wie={wie} />;
}

// Op het startscherm van het kind: "Oma belt!" over het hele scherm, en groetjes van opa en oma.
export function OpaOmaOpStart({ data, wie, onSpeeltijd }: { data: Overzicht | null; wie: Wie | null; onSpeeltijd: () => void }) {
  const { member } = useSession();

  // Groetjes
  const [groeten, setGroeten] = useState<{ id: string; soort: Groet; minuten: number | null; van: string; avatar: string }[]>([]);
  useEffect(() => {
    if (!member || member.role !== "child") return;
    const laad = () => supabase.rpc("kind_groeten", { p_member_id: member.id }).then(({ data: d }) => setGroeten((d as typeof groeten) ?? []));
    laad();
    return verversInBeeld(laad, 30_000);
  }, [member]);

  async function bekeken() {
    if (!member) return;
    const tekst = groeten.map((x) => x.soort === "speeltijd" ? uiv("ui.kind.bellen.bellen.van_geeft_je_min_minuten", { van: x.van, min: x.minuten }) : uiv("ui.kind.bellen.bellen.van_stuurt_je_een_ding", { van: x.van, ding: naamVan(x.soort) })).join(" ");
    speak(tekst, huidigeLeesTaal());
    if (groeten.some((x) => x.soort === "speeltijd" || x.soort === "sticker")) onSpeeltijd();
    setGroeten([]);
    await supabase.rpc("kind_groeten_gezien", { p_member_id: member.id });
  }

  return <>
    <InkomendeOproep data={data} wie={wie} />
    {groeten.length > 0 && <button className="groet-kaart" onClick={bekeken}>
      <span className="groet-tekens">{[...new Set(groeten.map((x) => groetTeken(x.soort)))].slice(0, 3).join("")}</span>
      <span>{groetZin(groeten)}</span>
    </button>}
  </>;
}

const naamVan = (s: Groet) => ({ duim: ui("ui.kind.bellen.bellen.groet_duim"), hart: ui("ui.kind.bellen.bellen.groet_hart"), ster: ui("ui.kind.bellen.bellen.groet_ster"), knuffel: ui("ui.kind.bellen.bellen.groet_knuffel"), speeltijd: ui("ui.kind.bellen.bellen.extra_speeltijd"),
  sticker: ui("ui.kind.bellen.bellen.sticker_voor_je_stickerboek") }[s]);

function groetZin(lijst: { soort: Groet; minuten: number | null; van: string }[]) {
  const van = [...new Set(lijst.map((x) => x.van))].join(" en ");
  const min = lijst.filter((x) => x.soort === "speeltijd").reduce((a, x) => a + (x.minuten ?? 0), 0);
  const rest = lijst.filter((x) => x.soort !== "speeltijd");
  if (min && !rest.length) return uiv("ui.kind.bellen.bellen.van_geeft_je_min_minuten", { van, min });
  if (min) return uiv("ui.kind.bellen.bellen.van_stuurt_groetjes_en_min", { van, min });
  if (rest.length === 1) return uiv("ui.kind.bellen.bellen.van_stuurt_je_een_ding", { van, ding: naamVan(rest[0].soort) });
  return uiv("ui.kind.bellen.bellen.van_stuurt_je_groetjes", { van });
}
