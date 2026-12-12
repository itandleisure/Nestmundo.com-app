import { useState } from "react";
import { useSession } from "../lib/session";
import { pakket, taalnaam, tekst, zetLeesTaal } from "../lib/taalpakket";

// Melding na het kiezen van een andere taal (hier of op een ander toestel), met een knop om de app opnieuw te starten.
// De melding staat al in de nieuwe taal, zodat je meteen ziet wat er gaat gebeuren.
export default function TaalHerstart() {
  const { nieuweTaal } = useSession();
  const [later, setLater] = useState<string | null>(null);
  if (!nieuweTaal || later === nieuweTaal) return null;
  const t = (k: string) => tekst(nieuweTaal, k);
  const naam = taalnaam(nieuweTaal, nieuweTaal) ?? nieuweTaal;
  function herstart() {
    if (zetLeesTaal(nieuweTaal)) window.location.reload();
    else setLater(nieuweTaal ?? null);
  }
  return (
    <div className="taal-herstart" role="alertdialog" aria-live="polite" lang={nieuweTaal}>
      <p><span aria-hidden>{pakket(nieuweTaal)?.vlag ?? "🌍"}</span> {t("ui.comp.taalherstart.uitleg").replace("{taal}", naam)}</p>
      <div className="row">
        <button onClick={herstart}>{t("ui.comp.taalherstart.knop")}</button>
        <button className="secondary" onClick={() => setLater(nieuweTaal ?? null)}>{t("ui.comp.taalherstart.later")}</button>
      </div>
    </div>
  );
}
