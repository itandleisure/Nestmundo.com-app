import { useState } from "react";
import { useSession } from "../lib/session";
import { errText, supabase } from "../lib/supabase";

// Tablet vastzetten op Nestmundo. Het is een keuze van het gezin: zonder vastzetten werkt alles ook.
// Een website kan zichzelf niet vastzetten; dat doet het toestel zelf (Android: App vastzetten,
// Samsung: Vensters vastmaken, iPad: Begeleide toegang). Wij geven ouders een stappenplan voor hun toestel.

type Toestel = "android" | "samsung" | "ipad";
const TOESTELLEN: { id: Toestel; label: string }[] = [
  { id: "android", label: "Android" },
  { id: "samsung", label: "Samsung" },
  { id: "ipad", label: "iPad / iPhone" },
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
    installeren: "Open app.nestmundo.com in Chrome op de tablet, tik op ⋮ (rechtsboven) en kies \"App installeren\" of \"Toevoegen aan startscherm\". Open Nestmundo daarna via het nieuwe icoon.",
    stappen: [
      "Open Instellingen en zoek op \"vastzetten\". Zet \"App vastzetten\" aan (soms heet het \"Scherm vastzetten\").",
      "Zet daaronder ook \"Pincode vragen voor losmaken\" aan. Heeft de tablet nog geen pincode, stel die dan eerst in.",
      "Open Nestmundo. Tik op de knop met alle open apps (het vierkantje), of veeg van onder naar boven en houd even vast.",
      "Tik bovenaan op het icoon van Nestmundo en kies \"Vastzetten\".",
    ],
    eruit: "Eruit: houd Terug en het vierkantje tegelijk ingedrukt (of veeg omhoog en houd vast) en vul je pincode in.",
  },
  samsung: {
    installeren: "Open app.nestmundo.com in Chrome op de tablet, tik op ⋮ (rechtsboven) en kies \"App installeren\" of \"Toevoegen aan startscherm\". Open Nestmundo daarna via het nieuwe icoon.",
    stappen: [
      "Open Instellingen, Beveiliging en privacy, Meer beveiligingsinstellingen. Zet \"Vensters vastmaken\" aan.",
      "Tik op \"Vensters vastmaken\" en zet \"PIN vragen voor losmaken\" aan.",
      "Open Nestmundo. Tik op de knop met recente apps (drie streepjes), of veeg omhoog en houd even vast.",
      "Tik bovenaan op het icoon van Nestmundo en kies \"Deze app vastmaken\".",
    ],
    eruit: "Eruit: houd de knoppen Recent en Terug tegelijk ingedrukt en vul je pincode in.",
  },
  ipad: {
    installeren: "Open app.nestmundo.com in Safari, tik op de deelknop (vierkantje met pijl) en kies \"Zet op beginscherm\". Open Nestmundo daarna via het nieuwe icoon.",
    stappen: [
      "Open Instellingen, Toegankelijkheid, Begeleide toegang en zet het aan.",
      "Tik op \"Toegangscodes\" en stel een code in die je kind niet kent.",
      "Open Nestmundo en druk drie keer snel op de bovenste knop (of op de thuisknop als je iPad die heeft).",
      "Tik rechtsboven op \"Start\". Je kind blijft nu in Nestmundo.",
    ],
    eruit: "Eruit: druk weer drie keer op de bovenste knop (of thuisknop) en vul je code in.",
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
      <p className="muted">Doe dit op de tablet van de kinderen. Het duurt een paar minuten en hoeft maar één keer.</p>
      <ol style={{ paddingLeft: "1.3rem", lineHeight: 1.5 }}>
        <li style={{ marginBottom: ".5rem" }}>
          <b>Zet Nestmundo als app op de tablet</b>, zodat er geen adresbalk is.{" "}
          {app ? <span className="ok" style={{ display: "inline-block", padding: ".1rem .5rem", margin: 0 }}>✓ Klaar op dit apparaat</span> : s.installeren}
        </li>
        {s.stappen.map((x, i) => <li key={i} style={{ marginBottom: ".5rem" }}>{x}</li>)}
      </ol>
      <p className="muted">{s.eruit}</p>
      <p className="muted">Het menu kan per merk en versie iets anders heten. Zoek in Instellingen dan op "vastzetten" of "vastmaken".</p>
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
      <h2>🔒 Tablet vastzetten</h2>
      <p>Zet de tablet vast op Nestmundo als je wilt. Je kind kan dan alleen Nestmundo gebruiken, en eruit kan alleen met
        jouw pincode. Zo geldt de speeltijd echt, en zit je kind niet stiekem in een andere app.</p>
      <p className="muted">Dit is een keuze. Zonder vastzetten werkt alles ook; de speeltijd geldt dan alleen binnen Nestmundo.</p>
      <label style={{ display: "flex", gap: ".6rem", alignItems: "center", margin: ".5rem 0", fontWeight: 600 }}>
        <input type="checkbox" checked={aan} disabled={!mag} onChange={(e) => zet(e.target.checked)} />
        Ja, ik wil de tablet vastzetten op Nestmundo
      </label>
      {err && <div className="error">{err}</div>}
      {aan && <VastzetStappen />}
    </div>
  );
}
