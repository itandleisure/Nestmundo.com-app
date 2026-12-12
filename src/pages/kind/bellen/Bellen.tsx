// Kind: bellen met opa en oma (alleen als papa of mama dat heeft aangezet), "Oma belt!" op het startscherm,
// en groetjes van opa en oma (een duimpje, hartje, ster, knuffel of extra speeltijd).
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import BelScherm from "../../../components/BelScherm";
import { groetTeken, opaOma, useBelgeluid, useOverzicht, type Gesprek, type Groet, type Overzicht, type Wie } from "../../../lib/opaOma";
import { useSession } from "../../../lib/session";
import { supabase } from "../../../lib/supabase";
import { speak } from "../../../lib/words";
import "../../../components/belscherm.css";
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

  const contacten = (data?.contacten ?? []).filter((c) => c.bellen);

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
    <p style={{ textAlign: "center", fontSize: "1.2rem" }}>{ui("ui.kind.bellen.bellen.wie_wil_je_bellen_tik")}</p>
    {melding && <div className="error">{melding}</div>}
    {fout && !data && <div className="error">{ui("ui.kind.bellen.bellen.dat_lukte_niet_is_er")}</div>}
    {!data && !fout && <p className="muted">{ui("ui.kind.bellen.bellen.even_laden")}</p>}
    {data && !contacten.length && <div className="card"><p>{ui("ui.kind.bellen.bellen.papa_of_mama_kan_bellen")}</p></div>}
    <div className="bel-contacten">
      {contacten.map((c) => <button key={c.id} className="bel-contact" disabled={bezig}
        onClick={() => bel(c.id, c.naam)}>
        <span className="bel-groot-avatar">{c.avatar}</span>
        {c.naam}
        <small>{ui("ui.kind.bellen.bellen.bellen_2")}</small>
      </button>)}
    </div>
  </div>;
}

// Op het startscherm van het kind: "Oma belt!" over het hele scherm, en groetjes van opa en oma.
export function OpaOmaOpStart({ data, wie, onSpeeltijd }: { data: Overzicht | null; wie: Wie | null; onSpeeltijd: () => void }) {
  const nav = useNavigate();
  const { member } = useSession();
  const g = data?.gesprek;
  const inkomend = g && g.status === "belt" && !g.ik_belde ? g : null;
  const [weg, setWeg] = useState<string | null>(null);
  const toon = inkomend && weg !== inkomend.id ? inkomend : null;
  useBelgeluid(!!toon);
  const gezegd = useRef<string | null>(null);
  useEffect(() => {
    if (toon && gezegd.current !== toon.id) { gezegd.current = toon.id; speak(uiv("ui.comp.belscherm.naam_belt", { naam: toon.ander.naam }), huidigeLeesTaal()); }
  }, [toon]);

  // Groetjes
  const [groeten, setGroeten] = useState<{ id: string; soort: Groet; minuten: number | null; van: string; avatar: string }[]>([]);
  useEffect(() => {
    if (!member || member.role !== "child") return;
    const laad = () => supabase.rpc("kind_groeten", { p_member_id: member.id }).then(({ data: d }) => setGroeten((d as typeof groeten) ?? []));
    laad();
    return verversInBeeld(laad, 30_000);
  }, [member]);

  async function antwoord(ja: boolean) {
    if (!toon || !wie) return;
    setWeg(toon.id);
    try {
      await opaOma(wie, { actie: "antwoord", gesprek: toon.id, ja });
      if (ja) nav(`/kind/bellen?gesprek=${toon.id}`);
    } catch { /* het gesprek is al voorbij */ }
  }

  async function bekeken() {
    if (!member) return;
    const tekst = groeten.map((x) => x.soort === "speeltijd" ? uiv("ui.kind.bellen.bellen.van_geeft_je_min_minuten", { van: x.van, min: x.minuten }) : uiv("ui.kind.bellen.bellen.van_stuurt_je_een_ding", { van: x.van, ding: naamVan(x.soort) })).join(" ");
    speak(tekst, huidigeLeesTaal());
    if (groeten.some((x) => x.soort === "speeltijd" || x.soort === "sticker")) onSpeeltijd();
    setGroeten([]);
    await supabase.rpc("kind_groeten_gezien", { p_member_id: member.id });
  }

  return <>
    {toon && <div className="bel-inkomend" role="dialog" aria-label={`${toon.ander.naam} belt`}>
      <div>
        <div className="bel-groot-avatar bel-trilt">{toon.ander.avatar}</div>
        <h2>{uiv("ui.kind.bellen.bellen.naam_belt", { naam: toon.ander.naam })}</h2>
        <div className="row">
          <button className="bel-opnemen" onClick={() => antwoord(true)}>{ui("ui.kind.bellen.bellen.opnemen")}</button>
          <button className="bel-ophang" onClick={() => antwoord(false)}>{ui("ui.kind.bellen.bellen.nu_niet")}</button>
        </div>
      </div>
    </div>}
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
