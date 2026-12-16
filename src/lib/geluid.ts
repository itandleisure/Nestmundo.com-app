// Eén gedeelde geluidskaart (Web Audio) voor alle tonen die met code gemaakt worden:
// xylofoon, belletjes, piepjes in spelletjes. Werkt ook op iPhone en iPad:
// - iOS start geluid "op pauze" tot een echte tik (touchend/click). We zetten het bij de eerste tik aan.
// - De stille schakelaar (belmodus uit) dempt op iOS Web Audio. Met audioSession "playback" klinkt het
//   net als voorlezen gewoon door, zoals bij een muziekapp.
// - Na de achtergrond of een telefoontje staat het geluid op "interrupted": dan zetten we het weer aan.

type MetSessie = Navigator & { audioSession?: { type: string } };
type MetWebkit = Window & { webkitAudioContext?: typeof AudioContext };

let ctx: AudioContext | null = null;

function zetSessie() {
  try {
    const s = (navigator as MetSessie).audioSession;
    if (s && s.type !== "playback") s.type = "playback";
  } catch { /* oudere browser */ }
}

/** De gedeelde geluidskaart, aangezet. Gooit een fout als er geen Web Audio is (vang die op). */
export function geluid(): AudioContext {
  zetSessie();
  if (!ctx) {
    const AC = window.AudioContext ?? (window as MetWebkit).webkitAudioContext;
    if (!AC) throw new Error("geen Web Audio");
    ctx = new AC();
  }
  if (ctx.state !== "running") void ctx.resume().catch(() => { /* volgende tik */ });
  return ctx;
}

// Bij elke tik (zolang het geluid nog niet loopt) aanzetten met een piepklein stil geluidje:
// dat is wat iOS nodig heeft om het geluid vrij te geven.
function ontgrendel() {
  try {
    const c = geluid();
    const b = c.createBuffer(1, 1, 22050), s = c.createBufferSource();
    s.buffer = b; s.connect(c.destination); s.start(0);
    if (c.state === "running") for (const e of EVENTS) window.removeEventListener(e, ontgrendel, true);
  } catch { /* geen geluid */ }
}
const EVENTS = ["touchend", "click", "pointerup", "keydown"] as const;

export function startGeluid() {
  if (typeof window === "undefined") return;
  for (const e of EVENTS) window.addEventListener(e, ontgrendel, true);
  // Terug uit de achtergrond: iOS heeft het geluid dan vaak stilgezet.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && ctx && ctx.state !== "running") {
      for (const e of EVENTS) window.addEventListener(e, ontgrendel, true);
    }
  });
}
