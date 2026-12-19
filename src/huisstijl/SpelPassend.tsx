import { useEffect, useRef, useState, type ReactNode } from "react";

// Op een tablet moet een spelletje in één scherm passen: kop, uitleg, speelveld en knoppen, zonder te scrollen.
// Elk spel probeert dat zelf al (borden die meegroeien met de schermhoogte), maar tablets verschillen veel:
// een kleine Android-tablet liggend heeft soms maar 550 pixels hoogte over. Past het spel dan nog niet,
// dan maakt dit het hele spel net zo veel kleiner als nodig (CSS zoom), nooit kleiner dan MIN.
// Op een telefoon (smalle of lage schermen) doen we dit niet: daar mag het spel even anders zijn.
// uit: voor spellen die hun eigen maat al precies op het scherm afstemmen (Pixelnest, Wolkenwereld).
const MIN = 0.62;
const MARGE = 10;

function isTablet() {
  return Math.min(window.innerWidth, window.innerHeight) >= 500;
}

export default function SpelPassend({ children, uit = false }: { children: ReactNode; uit?: boolean }) {
  const buiten = useRef<HTMLDivElement>(null);
  const binnen = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  // Breedte van de ruimte zonder zoom. Het verkleinde spel krijgt precies die breedte, zodat het er hetzelfde uitziet,
  // alleen kleiner (anders wordt het in zijn eigen maat breder, valt het anders uit en wordt het juist hoger).
  const [breedte, setBreedte] = useState<number | null>(null);
  const zoomRef = useRef(1);

  useEffect(() => {
    const b = buiten.current;
    const el = binnen.current;
    if (!b || !el) return;
    let raf = 0;
    const meet = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        let z = 1;
        if (!uit && isTablet()) {
          const nu = zoomRef.current;
          // Hoogte zonder zoom: wat je nu ziet gedeeld door de huidige zoom.
          const hoogte = el.getBoundingClientRect().height / nu;
          const boven = b.getBoundingClientRect().top + window.scrollY;
          const ruimte = window.innerHeight - boven - MARGE;
          if (hoogte > 0 && ruimte > 0 && hoogte > ruimte) z = Math.max(MIN, Math.floor((ruimte / hoogte) * 100) / 100);
        }
        const ouder = b.parentElement;
        const st = ouder ? getComputedStyle(ouder) : null;
        const w = ouder && st ? ouder.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight) : null;
        setBreedte((oud) => (oud === w ? oud : w));
        if (Math.abs(z - zoomRef.current) >= 0.01) {
          zoomRef.current = z;
          setZoom(z);
        }
      });
    };
    meet();
    const ro = new ResizeObserver(meet);
    ro.observe(el);
    window.addEventListener("resize", meet);
    window.addEventListener("orientationchange", meet);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("resize", meet);
      window.removeEventListener("orientationchange", meet);
    };
  }, [uit]);

  return (
    <div ref={buiten} className="spel-passend" style={zoom < 1 && breedte ? { zoom, width: breedte, maxWidth: "none", marginInline: "auto" } : undefined}>
      <div ref={binnen}>{children}</div>
    </div>
  );
}
