import type { Figuur } from "../lib/verhuisverhaal";

// De vaste figuren van het verhuisverhaal. VOORLOPIG: dit zijn de schetsen uit het karaktervoorstel
// (nestmundo-app/karakters/voorstel-karakters.html). Zodra de definitieve figuren als componenten in
// src/huisstijl/ staan, vervang je alleen de inhoud van deze functie; de rest van de app gebruikt <Figuurtje naam=... />.
// De buur heet per land anders (Lucía, Giulia, Sanne) maar gebruikt dezelfde tekening.
const SCHETS: Record<Figuur, string> = {
  pip: `<ellipse cx="100" cy="178" rx="60" ry="8" fill="#1f4e7918"/>
<path d="M90 58c-3-16 6-28 18-28" stroke="#3aa66a" stroke-width="9" stroke-linecap="round" fill="none"/>
<ellipse cx="100" cy="104" rx="48" ry="44" fill="#3aa66a"/><ellipse cx="88" cy="118" rx="25" ry="18" fill="#5cbd86"/>
<path d="M132 104c22-6 34 6 31 22-16 3-28-3-31-22z" fill="#2b8253"/><path d="M140 88l22 8-22 8z" fill="#efc56b"/>
<circle cx="120" cy="86" r="13" fill="#fff"/><circle cx="123" cy="86" r="6.5" fill="#163a5b"/><circle cx="125" cy="84" r="2" fill="#fff"/>
<path d="M44 120h112c-3 34-25 56-56 56s-53-22-56-56z" fill="#c8643b"/><path d="M60 140c26 7 54 7 80 0" stroke="#eba07a" stroke-width="7" stroke-linecap="round" fill="none"/>`,
  bram: `<ellipse cx="100" cy="186" rx="44" ry="7" fill="#1f4e7918"/>
<path d="M72 186v-40a28 28 0 0 1 56 0v40z" fill="#efc56b"/><path d="M72 160h56" stroke="#d9a441" stroke-width="6"/>
<circle cx="100" cy="98" r="34" fill="#f1c9a5"/>
<path d="M66 92c0-26 18-36 34-36s34 10 34 36c-10-12-22-16-34-16S76 80 66 92z" fill="#8a5a3c"/>
<path d="M100 56c-2-10 6-14 10-10" stroke="#8a5a3c" stroke-width="6" stroke-linecap="round" fill="none"/>
<circle cx="88" cy="100" r="5" fill="#163a5b"/><circle cx="112" cy="100" r="5" fill="#163a5b"/>
<path d="M88 114c6 9 18 9 24 0z" fill="#163a5b"/><path d="M93 117c4 3 10 3 14 0" stroke="#eba07a" stroke-width="3" stroke-linecap="round"/>
<circle cx="78" cy="110" r="5" fill="#eba07a" opacity=".7"/><circle cx="122" cy="110" r="5" fill="#eba07a" opacity=".7"/>
<circle cx="146" cy="150" r="14" fill="#c8643b"/><path d="M134 146c8 3 16 3 24 0" stroke="#fff" stroke-width="3"/>`,
  lotte: `<ellipse cx="100" cy="186" rx="50" ry="7" fill="#1f4e7918"/>
<path d="M66 186v-50a34 34 0 0 1 68 0v50z" fill="#3d8fd1"/><path d="M80 150h40" stroke="#a9d0f0" stroke-width="6" stroke-linecap="round"/>
<circle cx="100" cy="82" r="38" fill="#c8643b"/>
<path d="M58 88c-8 22 2 40 14 46M142 88c8 22-2 40-14 46" stroke="#c8643b" stroke-width="16" stroke-linecap="round" fill="none"/>
<circle cx="100" cy="92" r="31" fill="#f6d2b8"/><path d="M70 80c10-22 50-26 62-2-18-6-44-6-62 2z" fill="#c8643b"/>
<circle cx="89" cy="94" r="4.5" fill="#163a5b"/><circle cx="112" cy="94" r="4.5" fill="#163a5b"/>
<path d="M92 108c5 5 11 5 16 0" stroke="#163a5b" stroke-width="3.5" stroke-linecap="round" fill="none"/>
<circle cx="82" cy="104" r="4" fill="#eba07a" opacity=".7"/><circle cx="119" cy="104" r="4" fill="#eba07a" opacity=".7"/>
<circle cx="104" cy="101" r="1.4" fill="#c8643b"/><circle cx="96" cy="102" r="1.4" fill="#c8643b"/>
<path d="M124 132l20-18" stroke="#efc56b" stroke-width="7" stroke-linecap="round"/>`,
  koekje: `<ellipse cx="100" cy="180" rx="62" ry="8" fill="#1f4e7918"/>
<ellipse cx="104" cy="148" rx="50" ry="30" fill="#eba07a"/><ellipse cx="120" cy="160" rx="20" ry="14" fill="#fbe3d7"/>
<path d="M150 138c16-6 22 6 16 14" stroke="#eba07a" stroke-width="10" stroke-linecap="round" fill="none"/>
<circle cx="72" cy="104" r="34" fill="#eba07a"/>
<path d="M46 86c-14 4-18 28-6 36 8-6 10-22 6-36zM98 86c14 4 18 28 6 36-8-6-10-22-6-36z" fill="#c8643b"/>
<ellipse cx="72" cy="118" rx="18" ry="13" fill="#fbe3d7"/><ellipse cx="72" cy="111" rx="7" ry="5" fill="#163a5b"/>
<circle cx="60" cy="98" r="4.5" fill="#163a5b"/><circle cx="85" cy="98" r="4.5" fill="#163a5b"/>
<path d="M66 124c4 4 8 4 12 0" stroke="#163a5b" stroke-width="3" stroke-linecap="round" fill="none"/>
<path d="M76 128c0 10 6 12 8 6" fill="#c8643b"/>
<path d="M52 134h40" stroke="#3d8fd1" stroke-width="7" stroke-linecap="round"/><circle cx="72" cy="142" r="5" fill="#efc56b"/>`,
  oma: `<ellipse cx="100" cy="186" rx="52" ry="7" fill="#1f4e7918"/>
<path d="M60 186v-46a40 40 0 0 1 80 0v46z" fill="#3aa66a"/><path d="M84 112l16 22 16-22" fill="#fff"/>
<circle cx="100" cy="84" r="32" fill="#f3d6c2"/>
<path d="M66 82c-2-26 16-38 34-38s36 12 34 38c-6-14-18-20-34-20s-28 6-34 20z" fill="#e7e3df"/>
<circle cx="100" cy="46" r="13" fill="#e7e3df"/>
<circle cx="87" cy="88" r="9" fill="none" stroke="#1f4e79" stroke-width="3"/><circle cx="113" cy="88" r="9" fill="none" stroke="#1f4e79" stroke-width="3"/><path d="M96 88h8" stroke="#1f4e79" stroke-width="3"/>
<circle cx="87" cy="88" r="3.5" fill="#163a5b"/><circle cx="113" cy="88" r="3.5" fill="#163a5b"/>
<path d="M90 104c6 6 14 6 20 0" stroke="#163a5b" stroke-width="3.5" stroke-linecap="round" fill="none"/>
<circle cx="78" cy="100" r="4" fill="#eba07a" opacity=".7"/><circle cx="122" cy="100" r="4" fill="#eba07a" opacity=".7"/>
<rect x="128" y="142" width="34" height="26" rx="5" fill="#1f4e79"/><rect x="132" y="146" width="26" height="16" rx="3" fill="#a9d0f0"/>`,
  buur: `<ellipse cx="100" cy="186" rx="50" ry="7" fill="#1f4e7918"/>
<path d="M64 186v-44a36 36 0 0 1 72 0v44z" fill="#efc56b"/><path d="M64 162h72" stroke="#c8643b" stroke-width="7"/>
<circle cx="100" cy="88" r="31" fill="#c98f62"/>
<path d="M66 90c-4-30 14-42 34-42s38 12 34 42c-4-10-8-14-10-16-16 4-32 2-48-6-4 6-8 14-10 22z" fill="#2a1d18"/>
<path d="M134 84c10 10 10 34 2 52" stroke="#2a1d18" stroke-width="14" stroke-linecap="round" fill="none"/>
<circle cx="132" cy="72" r="8" fill="#c8643b"/>
<circle cx="89" cy="92" r="4.5" fill="#163a5b"/><circle cx="111" cy="92" r="4.5" fill="#163a5b"/>
<path d="M90 106c6 6 14 6 20 0" stroke="#163a5b" stroke-width="3.5" stroke-linecap="round" fill="none"/>
<circle cx="80" cy="102" r="4" fill="#a85f3c" opacity=".6"/><circle cx="120" cy="102" r="4" fill="#a85f3c" opacity=".6"/>
<circle cx="56" cy="160" r="13" fill="#fff" stroke="#163a5b" stroke-width="3"/><path d="M50 152l12 16M62 152l-12 16" stroke="#163a5b" stroke-width="2"/>`,
};

export const FIGUUR_NAAM: Record<Figuur, string> = {
  pip: "Pip", bram: "Bram", lotte: "Lotte", koekje: "Koekje", oma: "Oma Riet", buur: "de buurvrouw",
};

export default function Figuurtje({ naam, size = 140, onClick }: { naam: Figuur; size?: number; onClick?: () => void }) {
  return <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label={FIGUUR_NAAM[naam]}
    className={`figuurtje figuur-${naam}`} onClick={onClick} style={onClick ? { cursor: "pointer" } : undefined}
    dangerouslySetInnerHTML={{ __html: SCHETS[naam] }} />;
}
