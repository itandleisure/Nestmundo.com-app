import { useState } from "react";
import { useSession } from "../../lib/session";
import { bedrag, koppelen, mijnKoppeling, ontkoppelen, type KoppelFout, type Koppeling } from "../../lib/aanbrengen";
import { huidigeLeesTaal, ui, uiv } from "../../lib/taalpakket";

// Op het abonnementsscherm: een code van een ander gezin of een partner invullen (aanbrengen).
// Met een code krijgt het gezin korting op het eerste jaar van het jaarabonnement.
// kortingHier = false: in de Android-app staat de aanbieding in Google Play (nog) niet klaar; dan noemen we geen korting.
export default function AanbrengCode({ koppeling, onChange, kortingHier }: {
  koppeling: Koppeling; onChange: (k: Koppeling) => void; kortingHier: boolean;
}) {
  const { family } = useSession();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState("");
  const korting = bedrag(koppeling.korting_centen, huidigeLeesTaal());
  const FOUT: Record<KoppelFout, string> = {
    onbekend: ui("ui.ouder.aanbrengen.fout_onbekend"),
    eigen_code: ui("ui.ouder.aanbrengen.fout_eigen_code"),
    al_klant: ui("ui.ouder.aanbrengen.fout_al_klant"),
    al_gekoppeld: ui("ui.ouder.aanbrengen.fout_al_gekoppeld"),
  };

  async function toepassen(e: React.FormEvent) {
    e.preventDefault();
    if (!family || code.trim().length < 4) return;
    setBezig(true); setFout("");
    try {
      const r = await koppelen(family.id, code);
      if (!r.ok) setFout(FOUT[r.fout ?? "onbekend"]);
      else { onChange(await mijnKoppeling(family.id)); setOpen(false); setCode(""); }
    } catch { setFout(ui("ui.ouder.aanbrengen.fout")); }
    setBezig(false);
  }
  async function anders() {
    if (!family) return;
    setBezig(true);
    try { await ontkoppelen(family.id); onChange(await mijnKoppeling(family.id)); setOpen(true); } catch { setFout(ui("ui.ouder.aanbrengen.fout")); }
    setBezig(false);
  }

  if (koppeling.gekoppeld) {
    return (
      <div className="ok" style={{ marginTop: "1rem" }}>
        {koppeling.korting && kortingHier
          ? uiv("ui.ouder.aanbrengen.code_gekoppeld_korting", { code: koppeling.code ?? "", korting })
          : uiv("ui.ouder.aanbrengen.code_gekoppeld", { code: koppeling.code ?? "" })}
        {koppeling.kan_wijzigen && <div><button type="button" className="link" disabled={bezig} onClick={anders}>{ui("ui.ouder.aanbrengen.andere_code")}</button></div>}
        {fout && <div className="error">{fout}</div>}
      </div>
    );
  }
  if (!koppeling.kan_koppelen) return null;
  if (!open) {
    return <p style={{ marginTop: "1rem" }}><button type="button" className="link" onClick={() => setOpen(true)}>{ui("ui.ouder.aanbrengen.code_vraag")}</button></p>;
  }
  return (
    <form onSubmit={toepassen} style={{ marginTop: "1rem" }}>
      <label htmlFor="aanbrengcode">{ui("ui.ouder.aanbrengen.code_invullen")}</label>
      <input id="aanbrengcode" type="text" autoCapitalize="characters" autoComplete="off" maxLength={24}
        value={code} onChange={(e) => setCode(e.target.value)} placeholder="ABC1234" />
      {kortingHier && <p className="muted">{uiv("ui.ouder.aanbrengen.code_uitleg", { korting })}</p>}
      <button disabled={bezig || code.trim().length < 4} style={{ marginTop: ".6rem" }}>{ui("ui.ouder.aanbrengen.toepassen")}</button>
      {fout && <div className="error">{fout}</div>}
    </form>
  );
}
