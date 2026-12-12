import type { Scene as SceneSoort } from "./lessen";
import { ui } from "../../../lib/taalpakket";

// De tekening komt tot leven: een vis zwemt in de zee, een beer wandelt door het bos, een huis staat in een
// tuin met rook uit de schoorsteen, een vogel vliegt door de lucht, een landschap krijgt wolken en vogels.
// Alles met CSS-animaties, zonder internet.

function Visje({ kleur, y, duur, vertraging, klein }: { kleur: string; y: number; duur: number; vertraging: number; klein?: boolean }) {
  return (
    <div className="sc-visje" style={{ top: `${y}%`, animationDuration: `${duur}s`, animationDelay: `${vertraging}s` }}>
      <svg viewBox="0 0 60 36" width={klein ? 34 : 50}>
        <path d="M8 18 L0 6 L0 30 Z" fill={kleur} />
        <ellipse cx="30" cy="18" rx="24" ry="13" fill={kleur} />
        <circle cx="44" cy="15" r="3" fill="#fff" /><circle cx="45" cy="15" r="1.5" fill="#123" />
      </svg>
    </div>
  );
}

function Wolk({ y, duur, vertraging, schaal = 1 }: { y: number; duur: number; vertraging: number; schaal?: number }) {
  return (
    <div className="sc-wolk" style={{ top: `${y}%`, animationDuration: `${duur}s`, animationDelay: `${vertraging}s`, transform: `scale(${schaal})` }}>
      <svg viewBox="0 0 120 50" width={110 * schaal}>
        <path d="M20 45 q-18 0 -14 -16 q4 -12 20 -8 q6 -18 28 -14 q16 2 18 16 q20 -6 26 10 q4 12 -10 12 Z" fill="#fff" />
      </svg>
    </div>
  );
}

function Vogeltje({ y, duur, vertraging }: { y: number; duur: number; vertraging: number }) {
  return (
    <div className="sc-vogeltje" style={{ top: `${y}%`, animationDuration: `${duur}s`, animationDelay: `${vertraging}s` }}>
      <svg viewBox="0 0 40 16" width="46"><path className="sc-vleugels" d="M2 10 q9 -10 18 0 q9 -10 18 0" fill="none" stroke="#33415c" strokeWidth="2.5" strokeLinecap="round" /></svg>
    </div>
  );
}

function Boom({ x, h, kleur = "#2f8f4e" }: { x: number; h: number; kleur?: string }) {
  return (
    <svg className="sc-boom" viewBox="0 0 60 100" style={{ left: `${x}%`, height: `${h}%` }}>
      <rect x="25" y="60" width="10" height="40" fill="#7a5233" />
      <path d="M30 2 L56 50 L40 50 L58 75 L2 75 L20 50 L4 50 Z" fill={kleur} />
    </svg>
  );
}

function Bloem({ x, kleur, vertraging }: { x: number; kleur: string; vertraging: number }) {
  return (
    <svg className="sc-bloem" viewBox="0 0 30 50" style={{ left: `${x}%`, animationDelay: `${vertraging}s` }}>
      <path d="M15 50 V22" stroke="#2f8f4e" strokeWidth="3" />
      {[0, 72, 144, 216, 288].map((h) => <ellipse key={h} cx="15" cy="10" rx="5" ry="8" fill={kleur} transform={`rotate(${h} 15 18)`} />)}
      <circle cx="15" cy="18" r="5" fill="#f4c430" />
    </svg>
  );
}

function Zon() {
  return (
    <svg className="sc-zon" viewBox="0 0 100 100">
      <g className="sc-stralen">{Array.from({ length: 12 }, (_, i) => (
        <rect key={i} x="48" y="2" width="4" height="16" rx="2" fill="#f6b93b" transform={`rotate(${i * 30} 50 50)`} />))}</g>
      <circle cx="50" cy="50" r="26" fill="#f9d448" />
    </svg>
  );
}

export default function Scene({ soort, src, lesId }: { soort: SceneSoort; src: string; lesId?: string }) {
  if (soort === "ruimte") return (
    <div className="scene sc-ruimte">
      {Array.from({ length: 28 }, (_, i) => <span key={i} className="sc-ster" style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 100}%`, animationDelay: `${(i % 7) * 0.4}s` }} />)}
      <svg className="sc-planeet" viewBox="0 0 100 60"><ellipse cx="50" cy="30" rx="46" ry="9" fill="none" stroke="#f6c177" strokeWidth="4" /><circle cx="50" cy="30" r="20" fill="#e17055" /><path d="M8 32 Q50 46 92 32" fill="none" stroke="#f6c177" strokeWidth="4" /></svg>
      <svg className="sc-maan" viewBox="0 0 60 60"><circle cx="30" cy="30" r="26" fill="#dfe6e9" /><circle cx="22" cy="22" r="5" fill="#b2bec3" /><circle cx="38" cy="36" r="7" fill="#b2bec3" /></svg>
      <span className="sc-komeet" />
      <div className="sc-hoofd sc-raket"><img src={src} alt={ui("ui.kind.tekenen.scene.jouw_tekening")} className="sc-tril" /></div>
    </div>
  );

  if (soort === "weg") return (
    <div className="scene sc-weg">
      <Zon />
      <Wolk y={8} duur={18} vertraging={-4} />
      <Wolk y={20} duur={26} vertraging={-14} schaal={0.7} />
      <div className="sc-heuvels" />
      {[0, 1, 2].map((i) => <div key={i} className="sc-langs" style={{ animationDelay: `${-i * 2}s` }}><Boom x={0} h={100} kleur={["#2f8f4e", "#27ae60", "#1e8449"][i]} /></div>)}
      <div className="sc-asfalt"><div className="sc-strepen" /></div>
      <div className="sc-hoofd sc-rijd"><img src={src} alt={ui("ui.kind.tekenen.scene.jouw_tekening")} className="sc-hobbel-auto" /></div>
    </div>
  );

  if (soort === "winter") return (
    <div className="scene sc-winter">
      <Wolk y={4} duur={50} vertraging={-10} />
      <Boom x={4} h={50} kleur="#1e6f4a" /><Boom x={80} h={58} kleur="#1e6f4a" />
      <div className="sc-sneeuwgrond" />
      <div className="sc-huis"><img src={src} alt={ui("ui.kind.tekenen.scene.jouw_tekening")} className="sc-adem" /></div>
      {Array.from({ length: 30 }, (_, i) => <span key={i} className="sc-vlok" style={{ left: `${(i * 31) % 100}%`, animationDelay: `${-(i * 0.7) % 8}s`, animationDuration: `${6 + (i % 5)}s`, fontSize: `${0.6 + (i % 3) * 0.35}rem` }}>❄</span>)}
    </div>
  );

  if (soort === "zee") return (
    <div className="scene sc-zee">
      {[12, 30, 55, 70, 85].map((x, i) => <span key={x} className="sc-bel" style={{ left: `${x}%`, animationDelay: `${i * 1.3}s`, animationDuration: `${5 + (i % 3)}s` }} />)}
      <Visje kleur="#f39c12" y={14} duur={14} vertraging={-3} klein />
      <Visje kleur="#e84393" y={62} duur={18} vertraging={-9} klein />
      <Visje kleur="#00b894" y={40} duur={22} vertraging={-15} klein />
      <div className="sc-hoofd sc-zwem"><div className="sc-draai"><img src={src} alt={ui("ui.kind.tekenen.scene.jouw_tekening")} className="sc-wiebel" /></div></div>
      <div className="sc-zand" />
      {[6, 18, 78, 90].map((x, i) => (
        <svg key={x} className="sc-wier" viewBox="0 0 30 100" style={{ left: `${x}%`, animationDelay: `${i * 0.7}s` }}>
          <path d="M15 100 C0 80 30 60 15 40 C0 25 25 10 15 0" stroke="#1e8449" strokeWidth="6" fill="none" strokeLinecap="round" />
        </svg>))}
    </div>
  );

  if (soort === "bos") return (
    <div className="scene sc-bos">
      <Zon />
      <Wolk y={8} duur={40} vertraging={-10} />
      <Boom x={2} h={62} /><Boom x={20} h={48} kleur="#27ae60" /><Boom x={72} h={55} kleur="#1e8449" /><Boom x={86} h={66} />
      {[10, 50, 80].map((x, i) => <span key={x} className="sc-vlinder" style={{ left: `${x}%`, animationDelay: `${i * 1.7}s` }}>🦋</span>)}
      <div className="sc-gras" />
      <div className="sc-hoofd sc-loop"><div className="sc-draai"><img src={src} alt={ui("ui.kind.tekenen.scene.jouw_tekening")} className="sc-hobbel" /></div></div>
    </div>
  );

  if (soort === "tuin") return (
    <div className="scene sc-tuin">
      <Zon />
      <Wolk y={6} duur={35} vertraging={-5} />
      <Wolk y={18} duur={50} vertraging={-30} schaal={0.7} />
      <Vogeltje y={12} duur={16} vertraging={-4} />
      <Vogeltje y={20} duur={20} vertraging={-12} />
      <div className="sc-gras" />
      <div className="sc-huis">
        {lesId === "huis" && [0, 1.2, 2.4].map((d) => <span key={d} className="sc-rook" style={{ animationDelay: `${d}s` }} />)}
        <img src={src} alt={ui("ui.kind.tekenen.scene.jouw_tekening")} className="sc-adem" />
      </div>
      {[5, 14, 24, 74, 84, 93].map((x, i) => <Bloem key={x} x={x} kleur={["#e84393", "#e17055", "#6c5ce7"][i % 3]} vertraging={i * 0.4} />)}
    </div>
  );

  if (soort === "lucht") return (
    <div className="scene sc-lucht">
      <Zon />
      <Wolk y={10} duur={30} vertraging={-2} />
      <Wolk y={55} duur={45} vertraging={-20} schaal={1.3} />
      <Wolk y={75} duur={38} vertraging={-11} schaal={0.8} />
      <Vogeltje y={20} duur={18} vertraging={-6} />
      <Vogeltje y={70} duur={24} vertraging={-15} />
      <div className="sc-hoofd sc-vlieg"><div className="sc-draai"><img src={src} alt={ui("ui.kind.tekenen.scene.jouw_tekening")} className="sc-flap" /></div></div>
    </div>
  );

  return (
    <div className="scene sc-schilderij">
      <img src={src} alt={ui("ui.kind.tekenen.scene.jouw_tekening")} className="sc-doek" />
      <Wolk y={4} duur={28} vertraging={-6} schaal={0.8} />
      <Wolk y={14} duur={40} vertraging={-25} schaal={0.6} />
      <Vogeltje y={8} duur={14} vertraging={-3} />
      <Vogeltje y={22} duur={19} vertraging={-11} />
      {[20, 50, 75].map((x, i) => <span key={x} className="sc-glinster" style={{ left: `${x}%`, animationDelay: `${i * 1.1}s` }}>✨</span>)}
    </div>
  );
}
