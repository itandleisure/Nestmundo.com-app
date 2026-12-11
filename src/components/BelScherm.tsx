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

const SPELLEN: { id: BelSpelId; icoon: string; vanaf6?: boolean }[] = [
  { id: "vier", icoon: "vierinhetnest" }, { id: "drie", icoon: "drieopeentak" },
  { id: "paar", icoon: "paartjes" }, { id: "teken", icoon: "tekenen" },
  { id: "zee", icoon: "zee" }, { id: "hokjes", icoon: "hokjes" },
  { id: "dam", icoon: "dammen" }, { id: "schaak", icoon: "koningsjacht", vanaf6: true },
];
const NAAM: Record<BelSpelId, string> = {
  ...Object.fromEntries(Object.entries(SAMEN_INFO).map(([k, v]) => [k, v.naam])) as Record<SamenSpelId, string>,
  paar: "Paartjes Samen", dam: "Dam in het Nest", schaak: "Koningsjacht", teken: "Teken en Raad",
};
const UITLEG: Partial<Record<BelSpelId, string>> = {
  paar: "Draai om de beurt twee kaartjes om. Een paartje? Dan mag je nog een keer.",
  dam: "Schuif je eitje schuin vooruit. Spring over een eitje van de ander om het te pakken.",
  schaak: "Tik op een stuk en dan op waar het heen mag. Pak de koning van de ander om te winnen!",
  teken: "Eén tekent, de ander raadt door op het goede plaatje te tikken. Samen sterren verdienen!",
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
    if (g.status === "geweigerd" || g.status === "gemist") speak(`${g.ander.naam} kan nu even niet. Probeer het straks nog eens!`, "nl");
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

  if (!g) return <div className="bel-scherm"><p className="muted">{fout || "Even verbinden…"}</p></div>;

  const ander = g.ander;
  const ik = g.ik;
  const namen: [string, string] = ik === 0 ? ["Jij", ander.naam] : [ander.naam, "Jij"];
  const geluid = g.alleen_geluid;
  const src = url ? `${url}${url.includes("?") ? "&" : "?"}minimal&chat=off&people=off&screenshare=off&leaveButton=off&lang=nl`
    + `&displayName=${encodeURIComponent(mijnNaam)}${geluid ? "&video=off" : ""}` : null;

  if (voorbij) return <div className="bel-scherm bel-klaar">
    <div className="bel-groot-avatar">{ander.avatar}</div>
    <h2>{g.status === "klaar" ? "Het gesprek is klaar" : `${ander.naam} kan nu even niet`}</h2>
    <p className="muted">{g.status === "klaar" ? "Tot de volgende keer!" : "Probeer het straks nog eens."}</p>
    <button className="nm-groot" onClick={onKlaar}>{kind ? "👋 Terug" : "Terug"}</button>
  </div>;

  if (g.status === "belt") return <div className="bel-scherm bel-klaar">
    <div className="bel-groot-avatar bel-trilt">{ander.avatar}</div>
    <h2>{g.ik_belde ? `${ander.naam} wordt gebeld…` : `${ander.naam} belt!`}</h2>
    {!g.ik_belde && <button className="nm-groot" onClick={async () => { const r = await opaOma<Gesprek>(wie, { actie: "antwoord", gesprek: gesprekId, ja: true }); setG(r); }}>📞 Opnemen</button>}
    <button className="bel-ophang nm-groot" onClick={async () => { await ophangen(); onKlaar(); }}>Ophangen</button>
    {fout && <div className="error">{fout}</div>}
  </div>;

  const klaar = spel && spel.status !== "bezig";
  const teken = spel?.spel === "teken";
  const mijnBeurt = spel?.status === "bezig" && spel.beurt === ik;
  const kleuter = g.groep === "3-5";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const st = spel?.staat as any;
  let spelTekst = "";
  if (teken) spelTekst = spel?.status === "klaar" ? `Samen ${st.sterren} van de ${st.rondes} geraden! ⭐` : "";
  else if (spel?.status === "bezig") {
    spelTekst = mijnBeurt ? "Jij bent aan de beurt!" : `${ander.naam} is aan de beurt…`;
    if (mijnBeurt && spel.spel === "dam" && st.verder >= 0) spelTekst = "Spring nog een keer!";
  } else if (spel?.status === "klaar") spelTekst = spel.winnaar === null ? "Gelijkspel!" : spel.winnaar === ik ? "Jij wint! 🎉" : `${ander.naam} wint!`;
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
      {src ? <iframe key={geluid ? "geluid" : "video"} src={src} title={`Bellen met ${ander.naam}`}
        allow={geluid ? "microphone; autoplay; speaker" : "camera; microphone; autoplay; speaker; fullscreen"} />
        : <div className="bel-wacht"><span className="bel-groot-avatar">{ander.avatar}</span><p>Even verbinden…</p></div>}
      {geluid && <div className="bel-melding">🔊 Alleen geluid: de 5 uur video van deze maand zijn op.</div>}
      {!geluid && g.tegoed.over < 30 * 60 && <div className="bel-melding">Nog {uren(g.tegoed.over)} video deze maand, daarna alleen geluid.</div>}
      <button className="bel-ophang" onClick={async () => { await ophangen(); onKlaar(); }}>📞 Ophangen</button>
    </div>

    <div className="bel-spel">
      {fout && <div className="error">{fout}</div>}
      {!spel ? <>
        <h3 className="bel-kop">Samen een spelletje doen?</h3>
        <div className="bel-spellen">
          {spellen.map((x) => <button key={x.id} className="bel-spelknop" disabled={bezig} onClick={() => doe({ actie: "spel", spel: x.id })}
            aria-label={NAAM[x.id]}>
            <VakIcoon naam={x.icoon} size={56} />
            <span>{NAAM[x.id]}</span>
          </button>)}
        </div>
        <p className="muted bel-uitleg">{kind ? "Tik op een plaatje. Jullie spelen samen, ieder op je eigen scherm." : "Kies een spelletje: jullie zien het allebei en spelen om de beurt."}</p>
      </> : <>
        <div className="bel-spelkop">
          <strong>{NAAM[spel.spel]}</strong>
          <button className="secondary" onClick={() => doe({ actie: "spel_stop" })}>Ander spelletje</button>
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
          <button onClick={() => doe({ actie: "spel", spel: spel.spel })}>Nog een keer</button>
          <button className="secondary" onClick={() => doe({ actie: "spel_stop" })}>Ander spelletje</button>
        </div>}
      </>}
    </div>
  </div>;
}
