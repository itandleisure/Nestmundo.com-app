import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { metLimiet } from "../../lib/offline";
import { FOTO_LOGO, fotoLinks } from "./PlekFotos";
import { ui } from "../../lib/taalpakket";

const geenOpslaan = { draggable: false, onContextMenu: (e: React.MouseEvent) => e.preventDefault() };

// De uitgelichte foto van een plek (door Nestmundo gekozen), bovenaan de plekpagina en in het kaartje op de kaart.
// Is er geen uitgelichte foto, of geen internet, dan toont dit niets.
export default function UitgelichteFoto({ plekRef, klein = false, onClick }: { plekRef: string; klein?: boolean; onClick?: () => void }) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let weg = false;
    setUrl(null);
    if (!navigator.onLine) return;
    (async () => {
      const { data } = await metLimiet(supabase.rpc("uitgelichte_plek_foto", { p_plek_ref: plekRef }));
      const f = ((data as { bestand: string }[] | null) ?? [])[0];
      if (!f || weg) return;
      const links = await fotoLinks([f.bestand]);
      if (!weg) setUrl(links[f.bestand] ?? null);
    })();
    return () => { weg = true; };
  }, [plekRef]);

  if (!url) return null;
  return (
    <div className={`uitgelicht-foto${klein ? " klein" : ""}`} onClick={onClick} role={onClick ? "button" : undefined}>
      <img src={url} alt={ui("ui.comp.plekfoto.uitgelichtefoto.uitgelichte_foto_van_deze_plek")} {...geenOpslaan} />
      <img src={FOTO_LOGO} alt="" className="plekfoto-logo klein" {...geenOpslaan} />
    </div>
  );
}
