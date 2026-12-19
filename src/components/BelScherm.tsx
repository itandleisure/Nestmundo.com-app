// Bellen met opa en oma: video (Whereby, Europees, geen opnames, geen chat) met een spelletje ernaast.
// Hetzelfde scherm voor het kind (tablet) en voor opa/oma (telefoon, tablet of computer).
// Het spelletje kies je met een plaatje; de server controleert elke zet (dezelfde spelregels als Samen spelen).
// Zijn de 5 uur video van deze maand op, dan gaat het gesprek door met alleen geluid.
import { useCallback, useEffect, useRef, useState } from "react";
import { opaOma, uren, type Gesprek, type SpelInfo, type Wie } from "../lib/opaOma";
import { SAMEN_INFO } from "../lib/samen";
import { speak } from "../lib/words";
import { VakIcoon } from "../huisstijl/Iconen";
import { Bord, Spelers } from "../pages/kind/games/samen/Samen";
import type { BelSpelId, SamenSpelId } from "../../supabase/functions/_shared/samen/index.ts";
import { DamBord, PaarBord, SchaakBord, TekenBord } from "./BelBorden";
import "../pages/kind/games/samen/samen.css";
import "./belscherm.css";
import { verversInBeeld } from "../lib/verversen";
import { ui, uiv, huidigeLeesTaal } from "../lib/taalpakket";
import { Capacitor } from "@capacitor/core";
import { MicrofoonHulp } from "./MicrofoonHulp";

const SPELLEN: { id: BelSpelId; icoon: string; vanaf6?: boolean }[] = [
  { id: "vier", icoon: "vierinhetnest" }, { id: "drie", icoon: "drieopeentak" },
  { id: "paar", icoon: "paartjes" }, { id: "teken", icoon: "tekenen" },
  { id: "zee", icoon: "zee" }, { id: "hokjes", icoon: "hokjes" },
  { id: "dam", icoon: "dammen" }, { id: "schaak", icoon: "koningsjacht", vanaf6: true },
];
const NAAM: Record<BelSpelId, string> = {
  ...Object.fromEntries(Object.entries(SAMEN_INFO).map(([k, v]) => [k, v.naam])) as Record<SamenSpelId, string>,
  paar: ui("ui.comp.belscherm.paartjes_samen"), dam: ui("ui.comp.belscherm.dam_in_het_nest"), schaak: ui("ui.comp.belscherm.koningsjacht"), teken: ui("ui.comp.belscherm.teken_en_raad"),
};
const UITLEG: Partial<Record<BelSpelId, string>> = {
  paar: ui("ui.comp.belscherm.draai_om_de_beurt_twee"),
  dam: ui("ui.comp.belscherm.schuif_je_eitje_schuin_vooruit"),
  schaak: ui("ui.comp.belscherm.tik_op_een_stuk_en"),
  teken: ui("ui.comp.belscherm.een_tekent_de_ander_raadt"),
};
// Nog geen zet gedaan? Dan staat de korte uitleg erbij.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const nogNietBegonnen = (spel: BelSpelId, st: any) =>
  spel === "paar" ? st.gezien.length === 0 : spel === "teken" ? st.ronde === 0 && st.lijnen.length === 0 : st.laatste == null;
const OUDE = ["vier", "drie", "zee", "hokjes"];

// Het juiste bord voor het spelletje.
function BelBord({ spel, staat, ik, magZetten, onZet, naamAnder, kleuter, bezig }: {
  spel: BelSpelId; staat: unknown; ik: 0 | 1; magZetten: boolean; onZet: (z: Record<string, unknown>) => void;
  naamAnder: string; kleuter: boolean; bezig: boolean;
}) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const s = staat as any;
  if (OUDE.includes(spel)) return <Bord spel={spel as SamenSpelId} staat={staat} ik={ik} magZetten={magZetten} onZet={onZet} />;
  if (spel === "paar") return <PaarBord s={s} magZetten={magZetten} onZet={onZet} />;
  if (spel === "dam") return <DamBord s={s} ik={ik} magZetten={magZetten} onZet={onZet} />;
  if (spel === "schaak") return <SchaakBord s={s} ik={ik} magZetten={magZetten} onZet={onZet} />;
  return <TekenBord s={s} ik={ik} naamAnder={naamAnder} kleuter={kleuter} bezig={bezig} onZet={onZet} />;
}

export default function BelScherm(props: Parameters<typeof Gesprekscherm>[0]) {
  return <div className="bel-vol"><Gesprekscherm {...props} /></div>;
}

function Gesprekscherm({ wie, gesprekId, mijnNaam, kind = false, onKlaar }: {
  wie: Wie; gesprekId: string; mijnNaam: string; kind?: boolean; onKlaar: () => void;
}) {
  const [g, setG] = useState<Gesprek | null>(null);
  const [spel, setSpel] = useState<SpelInfo | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [fout, setFout] = useState("");
  const [bezig, setBezig] = useState(false);
  const versie = useRef(-1);
  const opgehangen = useRef(false);

  const zetSpel = (s: SpelInfo | null | undefined) => {
    if (s === undefined) return;
    if (!s) { setSpel(null); return; }
    if (s.versie >= versie.current) { versie.current = s.versie; setSpel(s); }
  };

  const ping = useCallback(async () => {
    try {
      const r = await opaOma<Gesprek>(wie, { actie: "ping", gesprek: gesprekId });
      setG(r);
      if (r.spel_info === null || !r.spel) { versie.current = r.versie; setSpel(null); } else zetSpel(r.spel_info);
      setFout("");
    } catch (e) { setFout((e as Error).message); }
  }, [wie, gesprekId]);

  // Om de paar seconden: wie is er, hoeveel video is er nog, wat deed de ander in het spel?
  useEffect(() => {
    ping();
    return verversInBeeld(ping, 2000);
  }, [ping]);

  // Zodra het gesprek loopt: de link van de videokamer ophalen.
  const loopt = g?.status === "bezig";
  useEffect(() => {
    if (!loopt || url) return;
    opaOma<{ url: string }>(wie, { actie: "kamer", gesprek: gesprekId }).then((r) => setUrl(r.url)).catch((e) => setFout((e as Error).message));
  }, [loopt, url, wie, gesprekId]);

  // Weg van dit scherm = ophangen.
  const ophangen = useCallback(async () => {
    if (opgehangen.current) return;
    opgehangen.current = true;
    await opaOma(wie, { actie: "ophangen", gesprek: gesprekId }).catch(() => {});
  }, [wie, gesprekId]);
  useEffect(() => () => { ophangen(); }, [ophangen]);

  const voorbij = g && ["klaar", "gemist", "geweigerd"].includes(g.status);
  useEffect(() => {
    if (!g || !kind) return;
    if (g.status === "geweigerd" || g.status === "gemist") speak(uiv("ui.comp.belscherm.naam_kan_nu_even_niet_probeer", { naam: g.ander.naam }), huidigeLeesTaal());
  }, [g?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  async function doe(body: Record<string, unknown>) {
    setBezig(true);
    try {
      const r = await opaOma<{ spel_info: SpelInfo | null }>(wie, { ...body, gesprek: gesprekId });
      if (r.spel_info) { versie.current = r.spel_info.versie; setSpel(r.spel_info); } else { setSpel(null); }
    } catch (e) {
      if ((e as { status?: number }).status !== 409) setFout((e as Error).message);
      ping();
    } finally { setBezig(false); }
  }

  if (!g) return <div className="bel-scherm"><p className="muted">{fout || ui("ui.comp.belscherm.even_verbinden")}</p></div>;

  const ander = g.ander;
  const ik = g.ik;
  const namen: [string, string] = ik === 0 ? [ui("ui.comp.belscherm.jij"), ander.naam] : [ander.naam, ui("ui.comp.belscherm.jij")];
  const geluid = g.alleen_geluid;
  const src = url ? `${url}${url.includes("?") ? "&" : "?"}minimal&chat=off&people=off&screenshare=off&leaveButton=off&lang=${huidigeLeesTaal()}`
    + `&displayName=${encodeURIComponent(mijnNaam)}${geluid ? "&video=off" : ""}` : null;

  if (voorbij) return <div className="bel-scherm bel-klaar">
    <div className="bel-groot-avatar">{ander.avatar}</div>
    <h2>{g.status === "klaar" ? ui("ui.comp.belscherm.het_gesprek_is_klaar") : uiv("ui.comp.belscherm.naam_kan_nu_even_niet", { naam: ander.naam })}</h2>
    <p className="muted">{g.status === "klaar" ? ui("ui.comp.belscherm.tot_de_volgende_keer") : ui("ui.comp.belscherm.probeer_het_straks_nog_eens")}</p>
    <button className="nm-groot" onClick={onKlaar}>{kind ? ui("ui.comp.belscherm.terug_kind") : ui("ui.comp.belscherm.terug")}</button>
  </div>;

  if (g.status === "belt") return <div className="bel-scherm bel-klaar">
    <div className="bel-groot-avatar bel-trilt">{ander.avatar}</div>
    <h2>{g.ik_belde ? uiv("ui.comp.belscherm.naam_wordt_gebeld", { naam: ander.naam }) : uiv("ui.comp.belscherm.naam_belt", { naam: ander.naam })}</h2>
    {!g.ik_belde && <button className="nm-groot" onClick={async () => { const r = await opaOma<Gesprek>(wie, { actie: "antwoord", gesprek: gesprekId, ja: true }); setG(r); }}>{ui("ui.comp.belscherm.opnemen")}</button>}
    <button className="bel-ophang nm-groot" onClick={async () => { await ophangen(); onKlaar(); }}>{ui("ui.comp.belscherm.ophangen")}</button>
    {fout && <div className="error">{fout}</div>}
  </div>;

  const klaar = spel && spel.status !== "bezig";
  const teken = spel?.spel === "teken";
  const mijnBeurt = spel?.status === "bezig" && spel.beurt === ik;
  const kleuter = g.groep === "3-5";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const st = spel?.staat as any;
  let spelTekst = "";
  if (teken) spelTekst = spel?.status === "klaar" ? uiv("ui.comp.belscherm.samen_sterren_van_de_rondes", { sterren: st.sterren, rondes: st.rondes }) : "";
  else if (spel?.status === "bezig") {
    spelTekst = mijnBeurt ? ui("ui.comp.belscherm.jij_bent_aan_de_beurt") : uiv("ui.comp.belscherm.naam_is_aan_de_beurt", { naam: ander.naam });
    if (mijnBeurt && spel.spel === "dam" && st.verder >= 0) spelTekst = ui("ui.comp.belscherm.spring_nog_een_keer");
  } else if (spel?.status === "klaar") spelTekst = spel.winnaar === null ? ui("ui.comp.belscherm.gelijkspel") : spel.winnaar === ik ? ui("ui.comp.belscherm.jij_wint") : `${ander.naam} wint!`;
  const spellen = SPELLEN.filter((x) => !(x.vanaf6 && kleuter));

  // Een lijn tekenen gaat zonder te wachten (anders hapert het tekenen); de rest wacht op de server.
  const zet = (z: Record<string, unknown>) => {
    if (!spel) return;
    if (teken) {
      opaOma<{ spel_info: SpelInfo | null }>(wie, { actie: "zet", gesprek: gesprekId, zet: z })
        .then((r) => zetSpel(r.spel_info)).catch((e) => { if ((e as { status?: number }).status !== 409) setFout((e as Error).message); ping(); });
      return;
    }
    if (mijnBeurt) doe({ actie: "zet", zet: z, versie: spel.versie });
  };

  return <div className={`bel-scherm ${spel ? "met-spel" : ""}`}>
    <div className="bel-video">
      {src ? <iframe key={geluid ? "geluid" : "video"} src={src} title={uiv("ui.comp.belscherm.bellen_met_naam", { naam: ander.naam })}
        allow={geluid ? "microphone; autoplay; speaker" : "camera; microphone; autoplay; speaker; fullscreen"} />
        : <div className="bel-wacht"><span className="bel-groot-avatar">{ander.avatar}</span><p>{ui("ui.comp.belscherm.even_verbinden")}</p></div>}
      {!kind && !Capacitor.isNativePlatform() && <MicrofoonHulp video={!geluid} />}
      {geluid && <div className="bel-melding">{ui("ui.comp.belscherm.alleen_geluid_de_5_uur")}</div>}
      {!geluid && g.tegoed.over < 30 * 60 && <div className="bel-melding">{uiv("ui.comp.belscherm.nog_a_video_deze_maand", { a: uren(g.tegoed.over) })}</div>}
      <button className="bel-ophang" onClick={async () => { await ophangen(); onKlaar(); }}>{ui("ui.comp.belscherm.ophangen_2")}</button>
    </div>

    <div className="bel-spel">
      {fout && <div className="error">{fout}</div>}
      {!spel ? <>
        <h3 className="bel-kop">{ui("ui.comp.belscherm.samen_een_spelletje_doen")}</h3>
        <div className="bel-spellen">
          {spellen.map((x) => <button key={x.id} className="bel-spelknop" disabled={bezig} onClick={() => doe({ actie: "spel", spel: x.id })}
            aria-label={NAAM[x.id]}>
            <VakIcoon naam={x.icoon} size={56} />
            <span>{NAAM[x.id]}</span>
          </button>)}
        </div>
        <p className="muted bel-uitleg">{kind ? ui("ui.comp.belscherm.tik_op_een_plaatje_jullie") : ui("ui.comp.belscherm.kies_een_spelletje_jullie_zien")}</p>
      </> : <>
        <div className="bel-spelkop">
          <strong>{NAAM[spel.spel]}</strong>
          <button className="secondary" onClick={() => doe({ actie: "spel_stop" })}>{ui("ui.comp.belscherm.ander_spelletje")}</button>
        </div>
        {!teken && (OUDE.includes(spel.spel)
          ? <Spelers spel={spel.spel as SamenSpelId} namen={namen} beurt={spel.beurt} klaar={!!klaar} staat={spel.staat} />
          : <div className="bb-score">
            <span className={!klaar && spel.beurt === 0 ? "aan" : ""} style={{ borderColor: "#e3ae3f" }}>{namen[0]}{spel.spel === "paar" ? ` · ${st.score[0]}` : ""}</span>
            <span className={!klaar && spel.beurt === 1 ? "aan" : ""} style={{ borderColor: "#c8643b" }}>{namen[1]}{spel.spel === "paar" ? ` · ${st.score[1]}` : ""}</span>
          </div>)}
        {spelTekst && <p className={`bel-beurt ${mijnBeurt || klaar ? "aan" : ""}`}>{spelTekst}</p>}
        {!klaar && UITLEG[spel.spel] && nogNietBegonnen(spel.spel, st) && <p className="muted bel-uitleg" style={{ marginTop: 0 }}>{UITLEG[spel.spel]}</p>}
        <div className={bezig && !teken ? "sm-wacht" : ""}>
          <BelBord spel={spel.spel} staat={spel.staat} ik={ik} magZetten={!!mijnBeurt && !bezig} onZet={zet}
            naamAnder={ander.naam} kleuter={kleuter} bezig={bezig} />
        </div>
        {klaar && <div className="bel-knoppen">
          <button onClick={() => doe({ actie: "spel", spel: spel.spel })}>{ui("ui.comp.belscherm.nog_een_keer")}</button>
          <button className="secondary" onClick={() => doe({ actie: "spel_stop" })}>{ui("ui.comp.belscherm.ander_spelletje")}</button>
        </div>}
      </>}
    </div>
  </div>;
}
