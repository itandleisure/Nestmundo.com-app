import { Link, useNavigate } from "react-router-dom";
import { stopPreview, useSession } from "../../lib/session";
import { supabase } from "../../lib/supabase";
import { useEffect, useState } from "react";
import { useOnline } from "../../lib/online";
import { fmtMin, usePlaytimeStatus } from "../../lib/playtime";
import { flushPending } from "../../lib/leerWachtrij";
import CoachlesBanner from "./CoachlesBanner";
import Welkom from "../../huisstijl/Welkom";
import VakTegel from "../../huisstijl/VakTegel";
import { nestThema } from "../../huisstijl/kleuren";
import { speak } from "../../lib/words";
import { useVerhaalKind } from "../../lib/verhuisverhaalData";
import { nieuwVandaag } from "./luisteren/VerhaalVanDeDag";
import { bewaarKomendeVerhalen, verhaalOpToestel, verhaalVanDeDag } from "./luisteren/luisterverhalen";

export default function KidHome() {
  const { member, preview } = useSession();
  const nav = useNavigate();
  const online = useOnline();
  // Luisterverhaal van vandaag (en morgen) alvast op het toestel zetten; offline kan het dan gewoon.
  const [verhaalKlaar, setVerhaalKlaar] = useState(false);
  useEffect(() => {
    if (online) bewaarKomendeVerhalen().catch(() => {}).finally(() => verhaalOpToestel(verhaalVanDeDag()).then(setVerhaalKlaar));
    else verhaalOpToestel(verhaalVanDeDag()).then(setVerhaalKlaar);
  }, [online]);
  const { status, refresh } = usePlaytimeStatus(member?.id);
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
  const sec = status?.sections;
  const off = (s: "learn" | "games" | "videos") => sec && (!sec[s]?.enabled || (s !== "learn" && (sec[s]?.remaining_seconds ?? 0) <= 0));

  return (
    <div className={nestThema(member?.age_band)}>
    <div className="wrap">
      <Welkom tekst={`Hoi ${member?.display_name ?? ""}!`} stemming="zwaai"
        sub={status && status.earned_minutes < status.max_earn_minutes
          ? `Leer iets en verdien extra speeltijd! Nog ${status.max_earn_minutes - status.earned_minutes} minuten te verdienen vandaag.` : undefined}
        voorlezen={() => speak(`Hoi ${member?.display_name ?? ""}! Wat gaan we doen?`, "nl")}
        rechts={<span className="clock" title="Speeltijd over vandaag">⏰ {fmtMin(status?.remaining_seconds)}</span>} />
      {!preview && <CoachlesBanner />}
      <div className="vaktegels groot">
        <VakTegel nr={0} to="/kind/leren" icoon="leren" kleur="honing" titel="Leren" uit={!!off("learn")} />
        <VakTegel nr={1} to="/kind/spelletjes" icoon="spelletjes" kleur="lucht" titel="Spelletjes" uit={!!off("games")} />
        <VakTegel nr={2} to="/kind/filmpjes" icoon="filmpjes" kleur="terra" titel="Filmpjes" uit={!!off("videos")} alleenOnline={!online} />
        <VakTegel nr={3} to="/kind/verhaal" icoon="luisteren" kleur="navy" titel="Verhaal van vandaag" alleenOnline={!online && !verhaalKlaar}
          nieuw={nieuwVandaag(member?.id)} />
        <VakTegel nr={4} to="/kind/stickers" icoon="stickers" kleur="blad" titel="Stickerboek" alleenOnline={!online} />
        {verhaal.gids?.vertrek && <VakTegel nr={5} to="/kind/verhuizen" icoon="verhuizen" kleur="perzik" titel="Ons verhuisavontuur" />}
      </div>
      <p style={{ textAlign: "center", marginTop: "2rem" }}>
        <button className="secondary" onClick={async () => { if (preview) { stopPreview(); nav("/"); return; } await supabase.auth.signOut(); nav("/kinderen"); }}>👋 Stoppen</button>
      </p>
    </div>
    </div>
  );
}
