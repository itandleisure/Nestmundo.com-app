// Hulpgesprek met NestMundo (vooral voor testgezinnen): een beheerder belt vanuit het beheer, de ouder ziet hier
// "... van NestMundo belt je" (met Nesto) en kiest zelf of die opneemt. De video draait bij Whereby (Europees, geen
// opnames). Het gesprek kan klein in de hoek, zodat de ouder gewoon door de app loopt en laat zien waar het misgaat.
// Tijdens het gesprek krijgt de beheerder alleen het adres van de pagina te zien (geen inhoud, geen invoer).
// Op een computer kan de ouder in het gesprek ook het scherm delen.
import { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import Figuurtje from "../huisstijl/Figuurtje";
import { useSession } from "../lib/session";
import { errText, isParent, supabase } from "../lib/supabase";
import { verversInBeeld } from "../lib/verversen";
import { useBelgeluid } from "../lib/opaOma";
import { APP_VERSIE } from "../version";
import { ui, uiv, huidigeLeesTaal } from "../lib/taalpakket";
import "./belscherm.css";
import "./hulpgesprek.css";

interface Hulp { id: string; status: "belt" | "bezig"; naam: string; kamer_url: string | null }

export default function HulpGesprek() {
  const { session, member } = useSession();
  const ouder = !!session && !!member && isParent(member.role);
  const [g, setG] = useState<Hulp | null>(null);
  const [groot, setGroot] = useState(true);
  const [fout, setFout] = useState("");
  const loc = useLocation();

  const kijk = useCallback(async () => {
    const { data, error } = await supabase.rpc("mijn_hulpgesprek");
    if (error) return; // geen internet of nog niet beschikbaar: volgende keer weer
    const nieuw = (data as Hulp | null) ?? null;
    setG((oud) => (nieuw && oud?.id === nieuw.id && oud.kamer_url && !nieuw.kamer_url ? { ...nieuw, kamer_url: oud.kamer_url } : nieuw));
  }, []);

  // Rustig vragen (alleen als de app in beeld is); tijdens een oproep of gesprek wat vaker.
  useEffect(() => {
    if (!ouder) { setG(null); return; }
    kijk();
    return verversInBeeld(kijk, g ? 8_000 : 20_000);
  }, [ouder, kijk, !!g]); // eslint-disable-line react-hooks/exhaustive-deps

  useBelgeluid(g?.status === "belt");

  // Tijdens het gesprek: op welke pagina ben ik (alleen het adres, de schermbreedte, app of browser en de versie).
  const bezig = g?.status === "bezig" ? g.id : null;
  useEffect(() => {
    if (!bezig) return;
    void supabase.rpc("hulp_waar", {
      p_id: bezig, p_pad: loc.pathname + loc.search,
      p_info: { breedte: window.innerWidth, hoogte: window.innerHeight, app: Capacitor.isNativePlatform() ? Capacitor.getPlatform() : "web", versie: APP_VERSIE, taal: huidigeLeesTaal() },
    });
  }, [bezig, loc.pathname, loc.search]);

  if (!ouder || !g) return null;

  async function opnemen() {
    setFout("");
    const { data, error } = await supabase.rpc("hulp_opnemen", { p_id: g!.id });
    if (error) { setFout(errText(error)); setG(null); return; }
    setGroot(true);
    setG(data as Hulp);
  }
  async function neerleggen() {
    const id = g!.id;
    setG(null);
    await supabase.rpc("hulp_neerleggen", { p_id: id });
  }

  if (g.status === "belt") return (
    <div className="hulp-oproep" role="dialog" aria-live="assertive">
      <Figuurtje naam="nesto" size={56} taal={huidigeLeesTaal()} />
      <h2>{uiv("ui.hulp.belt", { naam: g.naam })}</h2>
      <p>{ui("ui.hulp.belt_uitleg")}</p>
      {fout && <p className="error">{fout}</p>}
      <div className="hulp-knoppen">
        <button onClick={opnemen}>📞 {ui("ui.hulp.opnemen")}</button>
        <button className="secondary" onClick={neerleggen}>{ui("ui.hulp.nu_niet")}</button>
      </div>
    </div>
  );

  if (!g.kamer_url) return null;
  const src = `${g.kamer_url}${g.kamer_url.includes("?") ? "&" : "?"}displayName=${encodeURIComponent(member!.display_name)}&chat=off&people=off&leaveButton=off&background=off&lang=${encodeURIComponent(huidigeLeesTaal())}`;
  return (
    <div className={`hulp-gesprek ${groot ? "groot" : "klein"}`} role="region" aria-label={ui("ui.hulp.gesprek")}>
      <div className="hulp-balk">
        <strong>{uiv("ui.hulp.titel", { naam: g.naam })}</strong>
        <button className="secondary" onClick={() => setGroot(!groot)}>{groot ? ui("ui.hulp.kleiner") : ui("ui.hulp.groter")}</button>
        <button className="bel-ophang" onClick={neerleggen}>{ui("ui.hulp.ophangen")}</button>
      </div>
      <div className="hulp-uitleg">
        <Figuurtje naam="nesto" size={36} taal={huidigeLeesTaal()} />
        <p>{uiv("ui.hulp.meekijken", { naam: g.naam })} {ui("ui.hulp.scherm_delen")}</p>
      </div>
      <iframe src={src} title={ui("ui.hulp.gesprek")} allow="camera; microphone; fullscreen; speaker; display-capture; autoplay" />
    </div>
  );
}
