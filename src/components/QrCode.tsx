// QR-code als SVG, gemaakt op het toestel zelf (geen externe dienst, dus de link gaat nergens heen).
import { useMemo } from "react";
import qrcode from "qrcode-generator";

export default function QrCode({ tekst, size = 220, label }: { tekst: string; size?: number; label?: string }) {
  const pad = useMemo(() => {
    const q = qrcode(0, "M");
    q.addData(tekst);
    q.make();
    const n = q.getModuleCount();
    let d = "";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
    return { d, n: n + 8 };
  }, [tekst]);
  return <svg viewBox={`0 0 ${pad.n} ${pad.n}`} width={size} height={size} role="img" aria-label={label} shapeRendering="crispEdges"
    style={{ background: "#fff", borderRadius: 12 }}>
    <path d={pad.d} fill="#163a5b" />
  </svg>;
}
