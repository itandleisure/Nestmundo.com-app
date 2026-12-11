// Bellen met opa en oma: video (Whereby, Europees, geen opnames, geen chat) met een spelletje ernaast.
// Hetzelfde scherm voor het kind (tablet) en voor opa/oma (telefoon, tablet of computer).
// Het spelletje kies je met een plaatje; de server controleert elke zet (dezelfde spelregels als Samen spelen).
// Zijn de 10 uur video van deze maand op, dan gaat het gesprek door met alleen geluid.
import { useCallback, useEffect, useRef, useState } from "react";
import { opaOma, uren, type Gesprek, type SpelInfo, type Wie } from "../lib/opaOma";
import { SAMEN_INFO } from "../lib/samen";
import { speak } from "../lib/words";
import { VakIcoon } from "../huisstijl/Iconen";
import { Bord, Spelers } from "../pages/kind/games/samen/Samen";
import type { SamenSpelId } from "../../supabase/functions/_shared/samen/index.ts";
import "../pages/kind/games/samen/samen.css";
import "./belscherm.css";

const SPELLEN: { id: SamenSpelId; icoon: string }[] = [
  { id: "vier", icoon: "vierinhetnest" }, { id: "drie", icoon: "drieopeentak" },
  { id: "zee", icoon: "zee" }, { id: "hokjes", icoon: "hokjes" },
];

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
    const t = window.setInterval(ping, 3000);
    return () => window.clearInterval(t);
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
  const mijnBeurt = spel?.status === "bezig" && spel.beurt === ik;
  let spelTekst = "";
  if (spel?.status === "bezig") spelTekst = mijnBeurt ? "Jij bent aan de beurt!" : `${ander.naam} is aan de beurt…`;
  else if (spel?.status === "klaar") spelTekst = spel.winnaar === null ? "Gelijkspel!" : spel.winnaar === ik ? "Jij wint! 🎉" : `${ander.naam} wint!`;

  return <div className="bel-scherm">
    <div className="bel-video">
      {src ? <iframe key={geluid ? "geluid" : "video"} src={src} title={`Bellen met ${ander.naam}`}
        allow={geluid ? "microphone; autoplay; speaker" : "camera; microphone; autoplay; speaker; fullscreen"} />
        : <div className="bel-wacht"><span className="bel-groot-avatar">{ander.avatar}</span><p>Even verbinden…</p></div>}
      {geluid && <div className="bel-melding">🔊 Jullie bellen nu met alleen geluid: de 10 uur video van deze maand zijn op. Volgende maand kan er weer video bij.</div>}
      {!geluid && g.tegoed.over < 30 * 60 && <div className="bel-melding">Nog {uren(g.tegoed.over)} video deze maand. Daarna kunnen jullie gewoon verder met geluid.</div>}
      <button className="bel-ophang" onClick={async () => { await ophangen(); onKlaar(); }}>📞 Ophangen</button>
    </div>

    <div className="bel-spel">
      {fout && <div className="error">{fout}</div>}
      {!spel ? <>
        <h3 className="bel-kop">Samen een spelletje doen?</h3>
        <div className="bel-spellen">
          {SPELLEN.map((s) => <button key={s.id} className="bel-spelknop" disabled={bezig} onClick={() => doe({ actie: "spel", spel: s.id })}
            aria-label={SAMEN_INFO[s.id].naam}>
            <VakIcoon naam={s.icoon} size={72} />
            <span>{SAMEN_INFO[s.id].naam}</span>
          </button>)}
        </div>
        <p className="muted bel-uitleg">{kind ? "Tik op een plaatje. Jullie spelen samen, ieder op je eigen scherm." : "Kies een spelletje: jullie zien het allebei en spelen om de beurt."}</p>
      </> : <>
        <div className="bel-spelkop">
          <strong>{SAMEN_INFO[spel.spel].naam}</strong>
          <button className="secondary" onClick={() => doe({ actie: "spel_stop" })}>Ander spelletje</button>
        </div>
        <Spelers spel={spel.spel} namen={namen} beurt={spel.beurt} klaar={!!klaar} staat={spel.staat} />
        {spelTekst && <p className={`bel-beurt ${mijnBeurt ? "aan" : ""}`}>{spelTekst}</p>}
        <div className={bezig ? "sm-wacht" : ""}>
          <Bord spel={spel.spel} staat={spel.staat} ik={ik} magZetten={!!mijnBeurt && !bezig}
            onZet={(z) => { if (mijnBeurt) doe({ actie: "zet", zet: z, versie: spel.versie }); }} />
        </div>
        {klaar && <div className="bel-knoppen">
          <button onClick={() => doe({ actie: "spel", spel: spel.spel })}>Nog een keer</button>
          <button className="secondary" onClick={() => doe({ actie: "spel_stop" })}>Ander spelletje</button>
        </div>}
      </>}
    </div>
  </div>;
}
