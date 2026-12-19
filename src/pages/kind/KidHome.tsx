import { Link, useNavigate } from "react-router-dom";
import { stopPreview, useSession } from "../../lib/session";
import { supabase } from "../../lib/supabase";
import { useEffect, useMemo, useState } from "react";
import SlotMelding from "../../huisstijl/SlotMelding";
import { useOnline } from "../../lib/online";
import { fmtMin, usePlaytimeStatus } from "../../lib/playtime";
import { flushPending } from "../../lib/leerWachtrij";
import CoachlesBanner from "./CoachlesBanner";
import NieuweVersieKnop from "./NieuweVersieKnop";
import StoppenKnop from "../../components/StoppenKnop";
import Welkom from "../../huisstijl/Welkom";
import { dagMaatje } from "../../huisstijl/Maatje";
import VakTegel from "../../huisstijl/VakTegel";
import { nestThema } from "../../huisstijl/kleuren";
import { speak } from "../../lib/words";
import { useVerhaalKind } from "../../lib/verhuisverhaalData";
import { nieuwVandaag } from "./luisteren/VerhaalVanDeDag";
import { haalKlusjesVandaag, haalSpaarpot } from "../../lib/klusjes";
import { useOverzicht, type Wie } from "../../lib/opaOma";
import { OpaOmaOpStart } from "./bellen/Bellen";
import { bewaarKomendeVerhalen, verhaalOpToestel, verhaalVanDeDag } from "./luisteren/luisterverhalen";
import { huidigeLeesTaal, ui, uiv } from "../../lib/taalpakket";
import { getDevice } from "../../lib/device";
import { verversOuderpincodeKopie } from "../../lib/kindermodus";

export default function KidHome() {
  const { member, family, preview } = useSession();
  const nav = useNavigate();
  // Gratis speelvriend-account: alleen Spelletjes (met Samen spelen) werkt; de rest is te zien maar op slot.
  const gratis = family?.soort === "speelvriend";
  const [slotWat, setSlotWat] = useState<string | null>(null);
  const slot = (wat: string) => (gratis ? () => setSlotWat(wat) : undefined);
  const online = useOnline();
  // Luisterverhaal van vandaag (en morgen) alvast op het toestel zetten; offline kan het dan gewoon.
  const [verhaalKlaar, setVerhaalKlaar] = useState(false);
  useEffect(() => {
    if (online) bewaarKomendeVerhalen().catch(() => {}).finally(() => verhaalOpToestel(verhaalVanDeDag()).then(setVerhaalKlaar));
    else verhaalOpToestel(verhaalVanDeDag()).then(setVerhaalKlaar);
  }, [online]);
  const { status, refresh } = usePlaytimeStatus(member?.id);
  // De versleutelde ouderpincode op de tablet bijwerken, zodat een ouder ook zonder internet extra minuten kan geven.
  useEffect(() => { const d = getDevice(); if (online && d && !preview) verversOuderpincodeKopie(d.token); }, [online, preview]);
  // Het verhuisverhaal staat op het startscherm zodra de ouders een vertrekdatum hebben ingevuld.
  const verhaal = useVerhaalKind(member?.id, preview);
  // Sterren die zonder internet verdiend zijn doorsturen (die geven ook extra speeltijd).
  useEffect(() => {
    if (!member || preview) return;
    const go = () => { flushPending(member.id).then(() => refresh()); };
    go();
    window.addEventListener("online", go);
    return () => window.removeEventListener("online", go);
  }, [member, preview, refresh]);
  // Klusjes en spaarpot: tegel alleen als de ouders er iets voor hebben klaargezet.
  const [klusjes, setKlusjes] = useState<{ open: number; tonen: boolean } | null>(null);
  useEffect(() => {
    if (!member || member.role !== "child" || !online) return;
    Promise.all([haalKlusjesVandaag(member.id), haalSpaarpot(member.id)]).then(([l, p]) =>
      setKlusjes({ open: (l ?? []).filter((k) => k.status === null || k.status === "opnieuw").length, tonen: !!l?.length || (!!p?.actief && p.vorm !== "speeltijd") }));
  }, [member, online]);
  // Opa en oma: wie mag ik bellen, belt er iemand? (alleen als papa of mama dat heeft aangezet)
  const opaWie = useMemo<Wie | null>(() => (member && member.role === "child" && !preview && online ? { ik: member.id } : null), [member, preview, online]);
  const { data: opaOma } = useOverzicht(opaWie, 8000);
  const belContacten = (opaOma?.contacten ?? []).filter((c) => c.bellen);
  // Wie is er nu (opa/oma heeft de familiepagina open)? Dan krijgt de Bellen-tegel een groen bolletje.
  const erNu = belContacten.filter((c) => c.online?.status === "online");
  const sec = status?.sections;
  async function stoppen() {
    if (preview) { stopPreview(); nav("/"); return; }
    await supabase.auth.signOut();
    nav("/kinderen");
  }
  const off = (s: "learn" | "games" | "videos") => sec && (!sec[s]?.enabled || (s !== "learn" && (sec[s]?.remaining_seconds ?? 0) <= 0));

  return (
    <div className={nestThema(member?.age_band)}>
    <div className="wrap">
      <Welkom maatje={dagMaatje()} tekst={uiv("ui.kind.kidhome.hoi_naam", { naam: member?.display_name ?? "" })} stemming="zwaai"
        sub={status && status.earned_minutes < status.max_earn_minutes
          ? uiv(status.max_earn_minutes - status.earned_minutes === 1 ? "ui.kind.kidhome.leer_nog_1_minuut_te_verdienen" : "ui.kind.kidhome.leer_nog_n_minuten_te_verdienen",
            { n: status.max_earn_minutes - status.earned_minutes }) : undefined}
        voorlezen={() => speak(uiv("ui.kind.kidhome.hoi_naam_wat_gaan_we_doen", { naam: member?.display_name ?? "" }), huidigeLeesTaal())}
        rechts={<span style={{ display: "inline-flex", alignItems: "center", gap: ".5rem", flexWrap: "wrap", justifyContent: "flex-end" }}>
          <span className="clock" title={ui("ui.kind.kidhome.speeltijd_over_vandaag")}>⏰ {fmtMin(status?.remaining_seconds)}</span>
          {/* Klein bovenin en even vasthouden: zo logt een kind niet per ongeluk uit. Bekijken als ouder: gewoon tikken. */}
          <StoppenKnop meteen={preview} onStop={stoppen} />
        </span>} />
      {!preview && <CoachlesBanner />}
      {!preview && <OpaOmaOpStart data={opaOma} wie={opaWie} onSpeeltijd={refresh} />}
      <div className="vaktegels groot">
        <VakTegel nr={0} to="/kind/leren" icoon="leren" kleur="honing" titel={ui("ui.kind.kidhome.leren")} uit={!gratis && !!off("learn")} slot={slot(ui("ui.kind.kidhome.leren"))} />
        <VakTegel nr={1} to="/kind/spelletjes" icoon="spelletjes" kleur="lucht" titel={ui("ui.kind.kidhome.spelletjes")} uit={!!off("games")} />
        <VakTegel nr={2} to="/kind/filmpjes" icoon="filmpjes" kleur="terra" titel={ui("ui.kind.kidhome.filmpjes")} uit={!gratis && !!off("videos")} alleenOnline={!gratis && !online} slot={slot(ui("ui.kind.kidhome.filmpjes"))} />
        <VakTegel nr={3} to="/kind/verhaal" icoon="luisteren" kleur="navy" titel={ui("ui.kind.kidhome.verhaal_van_vandaag")} alleenOnline={!gratis && !online && !verhaalKlaar}
          nieuw={!gratis && nieuwVandaag(member?.id)} slot={slot(ui("ui.kind.kidhome.verhaal_van_vandaag"))} />
        <VakTegel nr={4} to="/kind/stickers" icoon="stickers" kleur="blad" titel={ui("ui.kind.kidhome.stickerboek")} alleenOnline={!gratis && !online} slot={slot(ui("ui.kind.kidhome.stickerboek"))} />
        {klusjes?.tonen && <VakTegel nr={5} to="/kind/klusjes" icoon="klusjes" kleur="honing" titel={ui("ui.kind.kidhome.klusjes")} bolletje={klusjes.open} />}
        {belContacten.length > 0 && <VakTegel nr={6} to="/kind/bellen" icoon="bellen" kleur="blad"
          titel={belContacten.length === 1 ? uiv("ui.kind.kidhome.bel_naam", { naam: belContacten[0].naam }) : ui("ui.kind.kidhome.bellen")} alleenOnline={!online}
          er={erNu.length ? uiv("ui.kind.bellen.bellen.naam_is_er", { naam: erNu.map((c) => c.naam).join(" & ") }) : undefined} />}
        {verhaal.gids?.vertrek && <VakTegel nr={7} to="/kind/verhuizen" icoon="verhuizen" kleur="perzik" titel={ui("ui.kind.kidhome.ons_verhuisavontuur")} />}
        {gratis && <VakTegel nr={5} icoon="klusjes" kleur="honing" titel={ui("ui.kind.kidhome.klusjes")} slot={slot(ui("ui.kind.kidhome.klusjes"))} />}
      </div>
      <NieuweVersieKnop />
      {slotWat && <SlotMelding wat={slotWat} onSluit={() => setSlotWat(null)} />}
    </div>
    </div>
  );
}
