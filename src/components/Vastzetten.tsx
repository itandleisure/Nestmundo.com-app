import { useState } from "react";
import { useSession } from "../lib/session";
import { errText, supabase } from "../lib/supabase";
import { ui } from "../lib/taalpakket";

// Tablet vastzetten op Nestmundo. Het is een keuze van het gezin: zonder vastzetten werkt alles ook.
// Een website kan zichzelf niet vastzetten; dat doet het toestel zelf (Android: App vastzetten,
// Samsung: Vensters vastmaken, iPad: Begeleide toegang). Wij geven ouders een stappenplan voor hun toestel.

type Toestel = "android" | "samsung" | "ipad";
const TOESTELLEN: { id: Toestel; label: string }[] = [
  { id: "android", label: "Android" },
  { id: "samsung", label: "Samsung" },
  { id: "ipad", label: ui("ui.comp.vastzetten.ipad_iphone") },
];

function raadToestel(): Toestel {
  const ua = navigator.userAgent;
  if (/iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ipad";
  if (/Samsung|SM-[A-Z0-9]/i.test(ua)) return "samsung";
  return "android";
}

// Draait Nestmundo als app (zonder adresbalk)? Dan is stap 1 al klaar.
function alsApp(): boolean {
  return window.matchMedia?.("(display-mode: standalone)").matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

const STAPPEN: Record<Toestel, { installeren: string; stappen: string[]; eruit: string }> = {
  android: {
    installeren: ui("ui.comp.vastzetten.open_app_nestmundo_com_in"),
    stappen: [
      ui("ui.comp.vastzetten.open_instellingen_en_zoek_op"),
      ui("ui.comp.vastzetten.zet_daaronder_ook_pincode_vragen"),
      ui("ui.comp.vastzetten.open_nestmundo_tik_op_de"),
      ui("ui.comp.vastzetten.tik_bovenaan_op_het_icoon"),
    ],
    eruit: ui("ui.comp.vastzetten.eruit_houd_terug_en_het"),
  },
  samsung: {
    installeren: ui("ui.comp.vastzetten.open_app_nestmundo_com_in"),
    stappen: [
      ui("ui.comp.vastzetten.open_instellingen_beveiliging_en_privacy"),
      ui("ui.comp.vastzetten.tik_op_vensters_vastmaken_en"),
      ui("ui.comp.vastzetten.open_nestmundo_tik_op_de_2"),
      ui("ui.comp.vastzetten.tik_bovenaan_op_het_icoon_2"),
    ],
    eruit: ui("ui.comp.vastzetten.eruit_houd_de_knoppen_recent"),
  },
  ipad: {
    installeren: ui("ui.comp.vastzetten.open_app_nestmundo_com_in_2"),
    stappen: [
      ui("ui.comp.vastzetten.open_instellingen_toegankelijkheid_begel"),
      ui("ui.comp.vastzetten.tik_op_toegangscodes_en_stel"),
      ui("ui.comp.vastzetten.open_nestmundo_en_druk_drie"),
      ui("ui.comp.vastzetten.tik_rechtsboven_op_start_je"),
    ],
    eruit: ui("ui.comp.vastzetten.eruit_druk_weer_drie_keer"),
  },
};

// Het stappenplan, met het toestel van nu alvast gekozen.
export function VastzetStappen() {
  const [toestel, setToestel] = useState<Toestel>(raadToestel);
  const app = alsApp();
  const s = STAPPEN[toestel];
  return (
    <div>
      <div className="people" style={{ marginTop: ".5rem" }}>
        {TOESTELLEN.map((t) => (
          <button key={t.id} className={`chip ${t.id === toestel ? "on" : ""}`} onClick={() => setToestel(t.id)}>{t.label}</button>
        ))}
      </div>
      <p className="muted">{ui("ui.comp.vastzetten.doe_dit_op_de_tablet")}</p>
      <ol style={{ paddingLeft: "1.3rem", lineHeight: 1.5 }}>
        <li style={{ marginBottom: ".5rem" }}>
          <b>{ui("ui.comp.vastzetten.zet_nestmundo_als_app_op")}</b>{ui("ui.comp.vastzetten.zodat_er_geen_adresbalk_is")}{" "}{app ? <span className="ok" style={{ display: "inline-block", padding: ".1rem .5rem", margin: 0 }}>{ui("ui.comp.vastzetten.klaar_op_dit_apparaat")}</span> : s.installeren}
        </li>
        {s.stappen.map((x, i) => <li key={i} style={{ marginBottom: ".5rem" }}>{x}</li>)}
      </ol>
      <p className="muted">{s.eruit}</p>
      <p className="muted">{ui("ui.comp.vastzetten.het_menu_kan_per_merk")}</p>
    </div>
  );
}

// Kaart in Beheer → Tablet: vastzetten aan of uit, en het stappenplan als het aan staat.
export default function TabletVastzetten() {
  const { family, member, reload } = useSession();
  const [aan, setAan] = useState<boolean>(!!family?.tablet_vastzetten);
  const [err, setErr] = useState("");
  const mag = member?.role === "owner" || member?.role === "parent";

  async function zet(v: boolean) {
    if (!family) return;
    setErr(""); setAan(v);
    const { error } = await supabase.from("families").update({ tablet_vastzetten: v }).eq("id", family.id);
    if (error) { setAan(!v); return setErr(errText(error)); }
    reload();
  }

  return (
    <div className="card">
      <h2>{ui("ui.comp.vastzetten.tablet_vastzetten")}</h2>
      <p>{ui("ui.comp.vastzetten.zet_de_tablet_vast_op")}</p>
      <p className="muted">{ui("ui.comp.vastzetten.dit_is_een_keuze_zonder")}</p>
      <label style={{ display: "flex", gap: ".6rem", alignItems: "center", margin: ".5rem 0", fontWeight: 600 }}>
        <input type="checkbox" checked={aan} disabled={!mag} onChange={(e) => zet(e.target.checked)} />{ui("ui.comp.vastzetten.ja_ik_wil_de_tablet")}</label>
      {err && <div className="error">{err}</div>}
      {aan && <VastzetStappen />}
    </div>
  );
}
