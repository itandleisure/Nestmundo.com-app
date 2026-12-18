import * as THREE from "three";

// De figuren van Wolkenwereld, met code gebouwd uit eenvoudige vormen (geen plaatjes, dus klein en offline).
// Eigen Nestmundo-stijl: een rond hoofd, een boontjeslijf en korte armpjes en beentjes.

// Het poppetje dat het kind zelf aankleedt. Wordt alleen op dit toestel bewaard (localStorage), nergens anders.
export interface Pop {
  huid: number; haar: HaarStijl; haarKleur: number; shirt: number; broek: number; hoed: HoedStijl; schoen: number;
}
export type HaarStijl = "geen" | "kort" | "staart" | "krullen" | "lang" | "knotjes";
export type HoedStijl = "geen" | "pet" | "kroon" | "bloem" | "koptelefoon" | "helm";

export const HUID = [0xf6d3b8, 0xe9b993, 0xc98f62, 0xa86b45, 0x7a4a2d, 0x5a3520];
export const HAARKLEUR = [0x2a1d18, 0x5b3a22, 0xa5672f, 0xe2b65a, 0xc8643b, 0x3d8fd1, 0xd96aa6];
export const KLEDING = [0xc8643b, 0x3d8fd1, 0x3aa66a, 0xefc56b, 0x1f4e79, 0xeba07a, 0x8e5bd6, 0xe0383e, 0xffffff, 0x2b2b2b];
export const HAAR_STIJLEN: HaarStijl[] = ["kort", "staart", "krullen", "lang", "knotjes", "geen"];
export const HOED_STIJLEN: HoedStijl[] = ["geen", "pet", "kroon", "bloem", "koptelefoon", "helm"];

export const STANDAARD_POP: Pop = { huid: 1, haar: "kort", haarKleur: 1, shirt: 1, broek: 4, hoed: "pet", schoen: 0 };

const SLEUTEL = (id?: string) => `nm.wolkenwereld.pop.${id ?? "gast"}`;
export function laadPop(id?: string): Pop {
  try {
    const p = JSON.parse(localStorage.getItem(SLEUTEL(id)) ?? "null");
    if (p && typeof p === "object") return { ...STANDAARD_POP, ...p };
  } catch { /* niets bewaard */ }
  return { ...STANDAARD_POP };
}
export function bewaarPop(id: string | undefined, p: Pop) {
  try { localStorage.setItem(SLEUTEL(id), JSON.stringify(p)); } catch { /* vol: dan alleen deze keer */ }
}

const mat = (kleur: number) => new THREE.MeshStandardMaterial({ color: kleur, roughness: 0.6, metalness: 0 });
const bol = (r: number, kleur: number, seg = 18) => new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)), mat(kleur));
const capsule = (r: number, l: number, kleur: number) => new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 6, 14), mat(kleur));

// Een figuur met een hoofd, lijf, armen en benen die kunnen bewegen (lopen, springen, zwaaien).
export interface Figuur {
  groep: THREE.Group;
  hoofd: THREE.Group;
  armL: THREE.Group; armR: THREE.Group; beenL: THREE.Group; beenR: THREE.Group;
}

// Lopen: armen en benen zwaaien. lucht: armen omhoog tijdens een sprong. zwaai: rechterarm zwaait (blij).
export function beweeg(f: Figuur, t: number, snelheid: number, lucht: boolean, zwaai = false) {
  const s = Math.min(1, snelheid / 5);
  const a = Math.sin(t * 11) * 0.9 * s;
  f.beenL.rotation.x = lucht ? -0.5 : a;
  f.beenR.rotation.x = lucht ? 0.3 : -a;
  f.armL.rotation.x = lucht ? -2.6 : -a * 0.8;
  f.armR.rotation.x = zwaai ? -2.8 + Math.sin(t * 9) * 0.35 : lucht ? -2.6 : a * 0.8;
  f.armL.rotation.z = lucht ? 0.25 : 0.12;
  f.armR.rotation.z = zwaai ? -0.5 : lucht ? -0.25 : -0.12;
  f.hoofd.position.y = 1.32 + Math.abs(Math.sin(t * 11)) * 0.04 * s;
}

function lijfMet(huid: number, shirt: number, broek: number, schoen: number): Figuur {
  const groep = new THREE.Group();
  // benen (draaien vanuit de heup)
  const been = (x: number) => {
    const g = new THREE.Group(); g.position.set(x, 0.52, 0);
    const b = capsule(0.11, 0.26, broek); b.position.y = -0.22; g.add(b);
    const voet = bol(0.14, schoen === 0 ? 0xffffff : KLEDING[schoen % KLEDING.length]); voet.scale.set(1, 0.6, 1.35); voet.position.set(0, -0.44, 0.05); g.add(voet);
    groep.add(g); return g;
  };
  const beenL = been(-0.14), beenR = been(0.14);
  // lijf: een boontje, boven shirt en onder broek
  const lijf = capsule(0.3, 0.32, shirt); lijf.position.y = 0.82; lijf.scale.set(1, 1, 0.82); groep.add(lijf);
  const heup = bol(0.3, broek); heup.scale.set(1, 0.55, 0.82); heup.position.y = 0.6; groep.add(heup);
  // armen (draaien vanuit de schouder)
  const arm = (x: number) => {
    const g = new THREE.Group(); g.position.set(x, 1.0, 0);
    const a = capsule(0.085, 0.3, shirt); a.position.y = -0.2; g.add(a);
    const hand = bol(0.1, huid); hand.position.y = -0.42; g.add(hand);
    groep.add(g); return g;
  };
  const armL = arm(-0.38), armR = arm(0.38);
  const hoofd = new THREE.Group(); hoofd.position.y = 1.32; groep.add(hoofd);
  return { groep, hoofd, armL, armR, beenL, beenR };
}

function gezicht(hoofd: THREE.Group, huid: number, r = 0.4) {
  const kop = bol(r, huid, 24); hoofd.add(kop);
  for (const x of [-0.14, 0.14]) {
    const oog = bol(0.06, 0x163a5b, 10); oog.position.set(x, 0.04, r * 0.92); oog.scale.z = 0.5; hoofd.add(oog);
    const glim = bol(0.02, 0xffffff, 6); glim.position.set(x + 0.02, 0.07, r * 0.96); hoofd.add(glim);
    const wang = bol(0.06, 0xeba07a, 10); wang.position.set(x * 1.75, -0.09, r * 0.84); wang.scale.z = 0.3; hoofd.add(wang);
  }
  const lach = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.022, 6, 16, Math.PI), mat(0x163a5b));
  lach.rotation.z = Math.PI; lach.position.set(0, -0.1, r * 0.93); hoofd.add(lach);
}

function haar(hoofd: THREE.Group, stijl: HaarStijl, kleur: number) {
  if (stijl === "geen") return;
  const kap = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(kleur));
  kap.rotation.x = -0.35; kap.position.set(0, 0.03, -0.03); hoofd.add(kap);
  if (stijl === "staart") {
    const s = capsule(0.1, 0.32, kleur); s.position.set(0, 0.02, -0.46); s.rotation.x = 0.5; hoofd.add(s);
    const speld = bol(0.07, 0xc8643b, 10); speld.position.set(0.22, 0.3, 0.2); hoofd.add(speld);
  }
  if (stijl === "lang") {
    const lap = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.7, 0.2), mat(kleur)); lap.position.set(0, -0.2, -0.3); hoofd.add(lap);
  }
  if (stijl === "krullen") {
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2;
      const k = bol(0.13, kleur, 10); k.position.set(Math.cos(a) * 0.36, 0.2 + Math.sin(i * 2.3) * 0.05, Math.sin(a) * 0.3 - 0.05); hoofd.add(k);
    }
  }
  if (stijl === "knotjes") {
    for (const x of [-0.3, 0.3]) { const k = bol(0.14, kleur, 12); k.position.set(x, 0.36, -0.05); hoofd.add(k); }
  }
}

function hoed(hoofd: THREE.Group, stijl: HoedStijl, kleur: number) {
  if (stijl === "pet") {
    const kap = new THREE.Mesh(new THREE.SphereGeometry(0.43, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), mat(kleur));
    kap.position.y = 0.06; hoofd.add(kap);
    const klep = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 20, 1, false, -Math.PI / 2, Math.PI), mat(kleur));
    klep.position.set(0, 0.22, 0.3); klep.scale.z = 1.3; hoofd.add(klep);
  }
  if (stijl === "kroon") {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.16, 18, 1, true), new THREE.MeshStandardMaterial({ color: 0xefc56b, side: THREE.DoubleSide, roughness: 0.4, metalness: 0.3 }));
    ring.position.y = 0.42; hoofd.add(ring);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const punt = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 6), mat(0xefc56b)); punt.position.set(Math.cos(a) * 0.28, 0.57, Math.sin(a) * 0.28); hoofd.add(punt);
      const steen = bol(0.035, [0xe0383e, 0x3d8fd1, 0x3aa66a][i % 3], 8); steen.position.set(Math.cos(a) * 0.31, 0.42, Math.sin(a) * 0.31); hoofd.add(steen);
    }
  }
  if (stijl === "bloem") {
    const midden = bol(0.07, 0xefc56b, 10); midden.position.set(0.26, 0.34, 0.18); hoofd.add(midden);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const blad = bol(0.07, kleur === 0xefc56b ? 0xeba07a : kleur, 10);
      blad.position.set(0.26 + Math.cos(a) * 0.1, 0.34 + Math.sin(a) * 0.1, 0.16); hoofd.add(blad);
    }
  }
  if (stijl === "koptelefoon") {
    const beugel = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.04, 8, 24, Math.PI), mat(0x2b2b2b)); beugel.position.y = 0.02; hoofd.add(beugel);
    for (const x of [-0.42, 0.42]) { const dop = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 16), mat(kleur)); dop.rotation.z = Math.PI / 2; dop.position.set(x, 0, 0); hoofd.add(dop); }
  }
  if (stijl === "helm") {
    const kap = new THREE.Mesh(new THREE.SphereGeometry(0.46, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(kleur)); kap.position.y = 0.02; hoofd.add(kap);
    const streep = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.9), mat(0xffffff)); streep.position.y = 0.47; hoofd.add(streep);
  }
}

// Het poppetje van het kind.
export function maakPop(p: Pop): Figuur {
  const huid = HUID[p.huid % HUID.length];
  const f = lijfMet(huid, KLEDING[p.shirt % KLEDING.length], KLEDING[p.broek % KLEDING.length], p.schoen);
  gezicht(f.hoofd, huid);
  if (!(p.hoed === "helm" || p.hoed === "pet") || p.haar !== "kort") haar(f.hoofd, p.haar, HAARKLEUR[p.haarKleur % HAARKLEUR.length]);
  hoed(f.hoofd, p.hoed, KLEDING[(p.shirt + 3) % KLEDING.length]);
  return f;
}

// Lina: bruine huid, donkere paardenstaart met rood speldje, honinggeel shirt (zoals in de rest van de app).
export function maakLina(): Figuur {
  return maakPop({ huid: 2, haar: "staart", haarKleur: 0, shirt: 3, broek: 4, hoed: "geen", schoen: 0 });
}

// Nesto: de groene nestvogel met een gele snavel. Hij vliegt rond en klappert met zijn vleugels.
export interface Vogel { groep: THREE.Group; vleugelL: THREE.Object3D; vleugelR: THREE.Object3D }
export function maakNesto(): Vogel {
  const groep = new THREE.Group();
  const lijf = bol(0.5, 0x3aa66a, 22); lijf.scale.set(1, 0.95, 1.05); groep.add(lijf);
  const buik = bol(0.34, 0x5cbd86, 16); buik.position.set(0, -0.12, 0.24); buik.scale.z = 0.6; groep.add(buik);
  const snavel = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 10), mat(0xefc56b)); snavel.rotation.x = Math.PI / 2; snavel.position.set(0, 0.06, 0.55); groep.add(snavel);
  for (const x of [-0.18, 0.18]) {
    const oog = bol(0.12, 0xffffff, 12); oog.position.set(x, 0.2, 0.38); groep.add(oog);
    const pupil = bol(0.06, 0x163a5b, 10); pupil.position.set(x, 0.21, 0.48); groep.add(pupil);
  }
  const kuif = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 6, 12, Math.PI * 1.2), mat(0x2b8253)); kuif.position.set(0, 0.5, 0); kuif.rotation.y = Math.PI / 2; groep.add(kuif);
  const vleugel = (x: number) => {
    const g = new THREE.Group(); g.position.set(x, 0.05, -0.05);
    const v = bol(0.3, 0x2b8253, 12); v.scale.set(0.3, 0.7, 1); v.position.x = Math.sign(x) * 0.12; g.add(v);
    groep.add(g); return g;
  };
  const vleugelL = vleugel(-0.45), vleugelR = vleugel(0.45);
  return { groep, vleugelL, vleugelR };
}
export function klapper(v: Vogel, t: number, snel = 1) {
  const a = Math.sin(t * 14 * snel) * 0.7;
  v.vleugelL.rotation.z = a; v.vleugelR.rotation.z = -a;
}

// Een zachte ronde schaduw onder een figuur, zodat een kind ziet waar het gaat landen.
export function maakSchaduw(r = 0.45): THREE.Mesh {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, "rgba(0,0,0,0.45)"); g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2.4, r * 2.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

// Alles wat in een groep zit netjes opruimen (geheugen op de tablet).
export function ruimOp(o: THREE.Object3D) {
  o.traverse((x) => {
    const m = x as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mt = m.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mt)) mt.forEach((y) => y.dispose()); else if (mt) {
      const tex = (mt as THREE.MeshBasicMaterial).map; if (tex) tex.dispose();
      mt.dispose();
    }
  });
}
