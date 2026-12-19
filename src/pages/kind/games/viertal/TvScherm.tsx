// Nestmundo op tv (/tv): het gezamenlijke speelveld op de grote tv, zoals bij een spelcomputer.
// De tv hoeft niet in te loggen en je hoeft er niets op in te tikken: hij toont een code van 6 cijfers. In de app tik je
// "Op tv zetten" en vul je die code in. Daarna laat de tv de wachtruimte zien (met een QR-code om mee te doen) en
// tijdens het spel alleen wat iedereen mag zien. Iedereen speelt met de eigen telefoon of tablet.
import { useEffect, useState } from "react";
import type { KaartZicht, PadZicht, TegelZicht } from "../../../../../supabase/functions/_shared/viertal/index.ts";
import { KARAKTERS } from "../../../../huisstijl/karakters";
import Figuurtje from "../../../../huisstijl/Figuurtje";
import Nesto from "../../../../huisstijl/Nesto";
import { huidigeLeesTaal, ui, uiv, zetLeesTaal } from "../../../../lib/taalpakket";
import { meedoenLink, spelerNaam, tvActie, type ViertalAntwoord } from "../../../../lib/viertal";
import { webOrigin } from "../../../../lib/webadres";
import QrCode from "../../../../components/QrCode";
import { Vogel } from "../feest/tekeningen";
import { SPELER_KLEUREN, TvKaart } from "./KaartBord";
import { TvPad } from "./PadBord";
import { TvTegel } from "./TegelBord";
import { VIERTAL_NAAM } from "./Viertal";
import "../feest/feest.css";
import "./viertal.css";

const OPSLAG = "nm.tv.sleutel";
type Beeld = ViertalAntwoord & { code?: string; deel_token?: string | null };

export default function TvScherm() {
  const [beeld, setBeeld] = useState<Beeld | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [fout, setFout] = useState(false);

  useEffect(() => { zetLeesTaal(navigator.language?.slice(0, 2)); }, []);

  useEffect(() => {
    let stop = false;
    let t = 0;
    const nieuw = async () => {
      const a = await tvActie({ actie: "tv_nieuw" });
      try { localStorage.setItem(OPSLAG, JSON.stringify({ token: (a as unknown as { token: string }).token, code: a.code })); } catch { /* vol */ }
      setCode(a.code ?? null);
    };
    const kijk = async () => {
      try {
        let opgeslagen: { token?: string; code?: string } = {};
        try { opgeslagen = JSON.parse(localStorage.getItem(OPSLAG) ?? "{}"); } catch { /* leeg */ }
        if (!opgeslagen.token) await nieuw();
        else {
          try {
            const a = await tvActie({ actie: "tv_kijk", token: opgeslagen.token });
            setCode(opgeslagen.code ?? a.code ?? null);
            setBeeld(a.kamer ? a : null);
          } catch (e) {
            if ((e as { status?: number }).status === 404) await nieuw(); else throw e;
          }
        }
        setFout(false);
      } catch { setFout(true); }
      if (!stop) t = window.setTimeout(kijk, 1500);
    };
    kijk();
    return () => { stop = true; window.clearTimeout(t); };
  }, []);

  const k = beeld?.kamer;
  const taal = huidigeLeesTaal();
  const namen = beeld?.deelnemers?.map((d) => {
    if (d.bot && !d.member) return KARAKTERS[d.bot].naam;
    const s = beeld.spelers.find((x) => x.member_id === d.member);
    return s ? spelerNaam(s, taal) : "?";
  }) ?? [];
  const bots = beeld?.deelnemers?.map((d) => (d.member ? null : d.bot)) ?? [];

  return <div className="vt-tv">
    {fout && <p className="vt-tv-fout">{ui("ui.kind.games.viertal.tv.geen_verbinding")}</p>}

    {(!k || k.status === "gestopt" || k.status === "verlopen") && <div className="vt-tv-start">
      <div className="vt-tv-figuren"><Nesto size={160} stemming="zwaai" /><Figuurtje naam="lina" size={150} taal={taal} /></div>
      <h1>{ui("ui.kind.games.viertal.tv.titel")}</h1>
      <p>{ui("ui.kind.games.viertal.tv.tik_in_de_app")}</p>
      <div className="vt-tv-code" aria-label={code ?? ""}>{(code ?? "······").split("").map((c, i) => <span key={i}>{c}</span>)}</div>
    </div>}

    {k?.status === "wachten" && beeld && <div className="vt-tv-wacht">
      <h1>{VIERTAL_NAAM[k.spel]?.()}</h1>
      <div className="vt-tv-rij">
        <div className="vt-tv-wie">
          {beeld.spelers.filter((s) => s.status === "binnen").map((s, i) => <div key={s.member_id} className="vt-tv-speler" style={{ borderColor: SPELER_KLEUREN[i % 4] }}>
            <Vogel kleur={SPELER_KLEUREN[i % 4]} size={70} /><b>{spelerNaam(s, taal)}</b>
          </div>)}
          {k.aanvullen && <p>{ui("ui.kind.games.viertal.aanvullen_uitleg")}</p>}
        </div>
        {meedoenLink({ id: k.id, deel_token: beeld.deel_token }, webOrigin) && <div className="vt-tv-qr">
          <QrCode tekst={meedoenLink({ id: k.id, deel_token: beeld.deel_token }, webOrigin)!} size={320} label={ui("ui.kind.games.viertal.tv.scan_om_mee_te_doen")} />
          <b>{ui("ui.kind.games.viertal.tv.scan_om_mee_te_doen")}</b>
          <small>{ui("ui.kind.games.viertal.tv.scan_uitleg")}</small>
        </div>}
      </div>
    </div>}

    {k?.status === "bezig" && beeld?.zicht != null && k.spel === "kaart" && <TvKaart zicht={beeld.zicht as KaartZicht} namen={namen} bots={bots} />}
    {k?.status === "bezig" && beeld?.zicht != null && k.spel === "pad" && <TvPad zicht={beeld.zicht as PadZicht} namen={namen} bots={bots} />}
    {k?.status === "bezig" && beeld?.zicht != null && k.spel === "tegel" && <TvTegel zicht={beeld.zicht as TegelZicht} namen={namen} bots={bots} />}

    {k?.status === "klaar" && beeld?.uitslag && <div className="vt-tv-wacht">
      <h1>{beeld.uitslag[0].length > 1
        ? uiv("ui.kind.games.feest.winnen", { naam: beeld.uitslag[0].map((i) => namen[i]).join(" & ") })
        : uiv("ui.kind.games.feest.wint", { naam: namen[beeld.uitslag[0][0]] ?? "" })}</h1>
      <div className="vt-tv-wie">{beeld.uitslag.flat().map((i, p) => <div key={i} className="vt-tv-speler" style={{ borderColor: SPELER_KLEUREN[i] }}>
        <i className={`fe-plek p${p}`}>{p + 1}</i>
        {bots[i] ? <Figuurtje naam={bots[i]!} size={70} taal={taal} /> : <Vogel kleur={SPELER_KLEUREN[i]} size={70} kroon={p === 0} />}
        <b>{namen[i]}</b>
      </div>)}</div>
      <p>{ui("ui.kind.games.viertal.tv.nog_een_keer")}</p>
      <div className="vt-tv-code klein">{(code ?? "").split("").map((c, i) => <span key={i}>{c}</span>)}</div>
    </div>}
  </div>;
}
