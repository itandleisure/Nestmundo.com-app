import "./klusjes.css";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSession } from "../../../lib/session";
import { errText, supabase } from "../../../lib/supabase";
import { useOnline } from "../../../lib/online";
import { spreek } from "../../../lib/stem";
import Welkom from "../../../huisstijl/Welkom";
import { Confetti } from "../../../huisstijl/Feest";
import { VakIcoon } from "../../../huisstijl/Iconen";
import { KlusPicto, Munt } from "../../../huisstijl/KlusPicto";
import {
  geldVoorKind, haalKlusjesVandaag, weergave, haalSpaarpot, nieuwGoedgekeurd, type Band, type KlusVandaag, type Spaarpot,
} from "../../../lib/klusjes";
import { verversInBeeld } from "../../../lib/verversen";
import { meldOuders } from "../../../lib/ouderPush";
import { ui, uiv, huidigeLeesTaal } from "../../../lib/taalpakket";

// Wat je krijgt, in woorden om voor te lezen.
function beloningZin(cent: number, min: number, band: Band | null | undefined, st = 0) {
  const delen = [cent > 0 ? geldVoorKind(cent, band) : "", min > 0 ? uiv("ui.kind.klusjes.klusjes.n_minuten_extra_spelen", { n: min }) : "",
    st > 0 ? (st === 1 ? ui("ui.kind.klusjes.klusjes.een_sticker_voor_je_stickerboek") : uiv("ui.kind.klusjes.klusjes.n_stickers_voor_je_stickerboek", { n: st })) : ""].filter(Boolean);
  return delen.join(` ${ui("ui.algemeen.en")} `);
}

// De beloning als plaatjes: muntjes en een klokje. Kleuters zien alleen plaatjes, daarna ook het bedrag.
export function Beloning({ cent, min, band, st = 0 }: { cent: number; min: number; band: Band | null | undefined; st?: number }) {
  if (!cent && !min && !st) return null;
  const klein = band === "3-5";
  const euros = Math.floor(cent / 100);
  const centen = cent % 100;
  return <span className="kl-beloning">
    {cent > 0 && <span className="kl-geld">
      {klein || band === "6-7"
        ? <>{Array.from({ length: Math.min(euros, 5) }, (_, i) => <Munt key={i} size={30} label={klein ? undefined : "1"} />)}
            {centen > 0 && <Munt size={26} cent label={klein ? undefined : String(centen)} />}
            {!klein && <b>{geldVoorKind(cent, band)}</b>}</>
        : <><Munt size={28} /><b>{geldVoorKind(cent, band)}</b></>}
    </span>}
    {min > 0 && <span className="kl-tijd"><VakIcoon naam="klok" size={30} /><b>+{min}{klein ? "" : " min"}</b></span>}
    {st > 0 && <span className="kl-tijd"><VakIcoon naam="stickers" size={30} /><b>{klein ? "⭐".repeat(st) : `+${st}`}</b></span>}
  </span>;
}

// Kinderscherm: mijn klusjes van vandaag. Tik op het plaatje om het te horen, tik op "Klaar!" als je het gedaan hebt.
// Papa of mama keurt het goed op de telefoon; dan komt de beloning erbij.
export default function Klusjes() {
  const { member, preview } = useSession();
  const online = useOnline();
  const [lijst, setLijst] = useState<KlusVandaag[] | null>(null);
  const [pot, setPot] = useState<Spaarpot | null>(null);
  // Ouders kiezen per kind de vorm (muntjes, euro's of alleen speeltijd); anders volgens leeftijd.
  const band = weergave(member?.age_band, pot?.vorm);
  const tijd = pot?.vorm === "speeltijd";
  const kleuter = member?.age_band === "3-5";
  const [feest, setFeest] = useState(false);
  const [fout, setFout] = useState("");

  const laad = useCallback(async () => {
    if (!member) return;
    const [l, p] = await Promise.all([haalKlusjesVandaag(member.id), haalSpaarpot(member.id)]);
    setLijst(l ?? []);
    setPot(p);
    const b = weergave(member.age_band, p?.vorm);
    if (l && !preview) {
      const nieuw = nieuwGoedgekeurd(member.id, l);
      if (nieuw.length) {
        setFeest(true);
        const k = nieuw[0];
        const zin = beloningZin(k.kreeg_cent ?? 0, k.kreeg_minuten ?? 0, b, k.kreeg_stickers ?? 0);
        void spreek(uiv("ui.kind.klusjes.klusjes.papa_of_mama_vindt_het", { a: zin ? " " + uiv("ui.kind.klusjes.klusjes.je_krijgt_zin", { zin }) : "" }), huidigeLeesTaal(), { wacht: true });
      }
    }
  }, [member, preview]);

  useEffect(() => { if (online) laad(); }, [laad, online]);
  // Elke halve minuut kijken of papa of mama al heeft gekeken.
  useEffect(() => {
    if (!online || !lijst?.some((k) => k.status === "wacht")) return;
    return verversInBeeld(laad, 60_000);
  }, [online, lijst, laad]);

  function lees(k: KlusVandaag) {
    const zin = beloningZin(tijd ? 0 : k.bedrag_cent, k.minuten, band, k.stickers ?? 0);
    const uitleg = k.status === "wacht" ? ui("ui.kind.klusjes.klusjes.papa_of_mama_komt_kijken")
      : k.status === "goed" ? ui("ui.kind.klusjes.klusjes.dit_klusje_is_klaar_goed")
      : zin ? uiv("ui.kind.klusjes.klusjes.dan_krijg_je_zin_druk", { zin }) : ui("ui.kind.klusjes.klusjes.druk_op_het_groene_vinkje");
    // Een eigen naam van het klusje leest het toestel voor; die gaat niet naar de gedeelde stem.
    void spreek(`${k.titel}.`, huidigeLeesTaal(), { toestel: k.eigen_titel });
    void spreek(uitleg, huidigeLeesTaal(), { wacht: true });
  }

  async function klaar(k: KlusVandaag) {
    if (!member || preview) return;
    setFout("");
    const { error } = await supabase.rpc("klus_klaar", { p_klus_id: k.id, p_member_id: member.id });
    if (error) { setFout(errText(error)); return; }
    meldOuders();
    void spreek(ui("ui.kind.klusjes.klusjes.goed_zo_papa_of_mama"), huidigeLeesTaal());
    setLijst((l) => l?.map((x) => (x.id === k.id ? { ...x, status: "wacht", bericht: null } : x)) ?? l);
  }

  const open = lijst?.filter((k) => k.status !== "goed" && k.status !== "wacht").length ?? 0;
  const kop = !lijst ? ui("ui.kind.klusjes.klusjes.mijn_klusjes") : !lijst.length ? ui("ui.kind.klusjes.klusjes.vandaag_geen_klusjes") : open ? (open === 1 ? ui("ui.kind.klusjes.klusjes.nog_1_klusje") : uiv("ui.kind.klusjes.klusjes.nog_n_klusjes", { n: open })) : ui("ui.kind.klusjes.klusjes.alles_gedaan");
  const sub = !lijst?.length ? ui("ui.kind.klusjes.klusjes.papa_of_mama_zet_klusjes") : ui("ui.kind.klusjes.klusjes.tik_op_een_plaatje_om");

  return (
      <div className="wrap">
        <p style={{ marginTop: ".5rem" }}><Link className="nest-terug" to="/kind">{ui("ui.kind.klusjes.klusjes.terug")}</Link></p>
        <Welkom maatje="oma" tekst={kop} sub={sub} stemming={lijst?.length && !open ? "blij" : "zwaai"}
          voorlezen={() => spreek(`${kop}. ${sub}`, huidigeLeesTaal())} rechts={<VakIcoon naam="klusjes" size={64} />} />
        {feest && <Confetti geluid />}
        {!online && <div className="card"><p>{ui("ui.kind.klusjes.klusjes.klusjes_werken_alleen_met_internet")}</p></div>}
        {preview && <p className="muted" style={{ textAlign: "center" }}>{ui("ui.kind.klusjes.klusjes.je_kijkt_mee_als_ouder")}</p>}
        {fout && <div className="error">{fout}</div>}

        {pot?.actief && !tijd && <Link to="/kind/spaarpot" className="kl-spaarbalk">
          <VakIcoon naam="spaarpot" size={56} />
          <span><strong>{ui("ui.kind.klusjes.klusjes.mijn_spaarpot")}</strong>
            <span>{band === "3-5" ? ui("ui.kind.klusjes.klusjes.kijk_hoeveel_muntjes_erin_zitten") : geldVoorKind(pot.totaal, band)}</span></span>
          <span className="kl-pijl">→</span>
        </Link>}

        <div className={`kl-lijst${kleuter ? " klein" : ""}`}>
          {lijst?.map((k) => (
            <div key={k.id} className={`kl-kaart kl-s-${k.status ?? "open"}`}>
              <button className="kl-plaatje" onClick={() => lees(k)} aria-label={`${k.titel}, voorlezen`}>
                <KlusPicto naam={k.picto} size={kleuter ? 110 : 88} />
                <span className="kl-luister" aria-hidden="true">🔊</span>
              </button>
              <div className="kl-midden">
                <strong className="kl-titel">{k.titel}</strong>
                {k.status === "goed"
                  ? <Beloning cent={k.kreeg_cent ?? 0} min={k.kreeg_minuten ?? 0} st={k.kreeg_stickers ?? 0} band={band} />
                  : <Beloning cent={tijd ? 0 : k.bedrag_cent} min={k.minuten} st={k.stickers ?? 0} band={band} />}
                {k.bericht && <span className="kl-bericht">💬 {k.bericht}</span>}
                {k.status === "opnieuw" && !k.bericht && <span className="kl-bericht">{ui("ui.kind.klusjes.klusjes.nog_een_keer_proberen")}</span>}
              </div>
              <div className="kl-knop">
                {k.status === "goed" && <span className="kl-klaar" aria-label={ui("ui.kind.klusjes.klusjes.goedgekeurd")}>🎉</span>}
                {k.status === "wacht" && <span className="kl-wacht" aria-label={ui("ui.kind.klusjes.klusjes.papa_of_mama_kijkt")}>⏳</span>}
                {(k.status === null || k.status === "opnieuw") &&
                  <button className="kl-vink" disabled={!online || !!preview} onClick={() => klaar(k)} aria-label={ui("ui.kind.klusjes.klusjes.klaar")}>
                    <svg viewBox="0 0 40 40" width="44" height="44" aria-hidden="true"><path d="M9 21l8 8 15-17" stroke="#fff" strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    {!kleuter && <span>{ui("ui.kind.klusjes.klusjes.klaar")}</span>}
                  </button>}
              </div>
            </div>
          ))}
        </div>
      </div>
  );
}
