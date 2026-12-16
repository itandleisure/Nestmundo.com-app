import { StrictMode } from "react";
import OfflineBalk from "./components/OfflineBalk";
import TaalHerstart from "./components/TaalHerstart";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { SessionProvider } from "./lib/session";
import App from "./App";
import "./styles.css";
import { startUpdateControle } from "./lib/updates";
import { startOffline } from "./lib/offline";
import { laadTaalpakketten } from "./lib/taalpakket";
import { startAppUpdates } from "./lib/appUpdate";
import { refUitAdres, refUitWinkel } from "./lib/aanbrengen";
import { startGeluid } from "./lib/geluid";

startUpdateControle();
startOffline();
startGeluid(); // geluid van spelletjes aanzetten bij de eerste tik (nodig op iPhone/iPad)
void laadTaalpakketten();
void startAppUpdates();
refUitAdres(); // aanbrengen: code uit een ?ref-link onthouden
void refUitWinkel(); // en in de Android-app: code uit de Google Play-link

// Foto's en afbeeldingen in de app: geen rechtermuisknop-menu (opslaan, openen in nieuw venster, kopiëren)
// en niet wegslepen naar het bureaublad. Een screenshot houdt dit niet tegen; daarvoor staat het logo op de foto's.
const isBeeld = (t: EventTarget | null) => t instanceof Element && !!t.closest("img, canvas, picture, .plekfoto, .fotogroot");
document.addEventListener("contextmenu", (e) => { if (isBeeld(e.target)) e.preventDefault(); });
document.addEventListener("dragstart", (e) => { if (isBeeld(e.target)) e.preventDefault(); });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <SessionProvider>
        <OfflineBalk />
        <App />
        <TaalHerstart />
      </SessionProvider>
    </BrowserRouter>
  </StrictMode>,
);
