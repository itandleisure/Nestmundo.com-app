import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Blok } from "./banen";

// Hoe de dingen in Wolkenwereld eruitzien: de lucht, de blokken, vlaggetjes, de ster en munten.
// Gedeeld door het spel (motor.ts) en de bouwplaats (bouw.ts), zodat een zelfgebouwde wereld er net zo uitziet.
// Eigen stijl: zachte, afgeronde blokken in pastelkleuren, zwevende eilanden met rotsen eronder,
// gras met bloemetjes, echte schaduwen en een warme lucht. Alles met code gemaakt: geen plaatjes, dus offline.

/** Een zacht, mat materiaal (zoals geverfd hout of klei). */
export const zacht = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0, ...p });

/** Mooie kleuren en zachte schaduwen voor de 3D-tekenaar. */
export function zetRenderer(r: THREE.WebGLRenderer) {
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.08;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap; // in three r18x al zacht gefilterd
}

/** Alles wat in de scène schaduw geeft en krijgt. */
export function metSchaduw(o: THREE.Object3D, geeft = true) {
  o.traverse((m) => { if ((m as THREE.Mesh).isMesh) { m.castShadow = geeft; m.receiveShadow = true; } });
  return o;
}

export interface Lucht { wolken: THREE.Object3D[]; zon: THREE.DirectionalLight }

/** Lucht met kleurverloop, zon (met schaduwen), licht en wolken. De wolken drijven langzaam. */
export function maakLucht(scene: THREE.Scene, bodem: number, zMax: number, { boven = true, schaduwMaat = 16 } = {}): Lucht {
  const c = document.createElement("canvas"); c.width = 4; c.height = 512;
  const ctx = c.getContext("2d")!;
  const gr = ctx.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, "#2f7fd0"); gr.addColorStop(0.42, "#86c0ee"); gr.addColorStop(0.72, "#cfe6f7"); gr.addColorStop(1, "#ffe1c8");
  ctx.fillStyle = gr; ctx.fillRect(0, 0, 4, 512);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  scene.background = tex;
  scene.fog = new THREE.Fog(0xd8eaf8, 50, 170);
  scene.add(new THREE.HemisphereLight(0xe4f2ff, 0x7aa36a, 1.35));
  const zon = new THREE.DirectionalLight(0xfff0d8, 2.3);
  zon.position.set(8, 22, 5);
  zon.castShadow = true;
  zon.shadow.mapSize.set(1024, 1024);
  const sc = zon.shadow.camera;
  sc.left = -schaduwMaat; sc.right = schaduwMaat; sc.top = schaduwMaat; sc.bottom = -schaduwMaat; sc.near = 1; sc.far = 80;
  zon.shadow.bias = -0.0006; zon.shadow.normalBias = 0.04;
  scene.add(zon, zon.target);
  // wolken: dikke, zachte bollen, onder en rond de wereld
  const wit = zacht({ color: 0xffffff, emissive: 0xe2ecf7, emissiveIntensity: 0.45, roughness: 1 });
  const bolG = new THREE.SphereGeometry(1, 16, 12);
  const wolken: THREE.Object3D[] = [];
  const wolk = (x: number, y: number, z: number, maat: number) => {
    const w = new THREE.Group();
    const n = 5 + Math.floor(Math.random() * 3);
    for (let j = 0; j < n; j++) {
      const m = new THREE.Mesh(bolG, wit);
      const s = (1.3 + Math.random() * 1.6) * (1 - Math.abs(j - n / 2) / n * 0.8);
      m.scale.set(s, s * 0.78, s);
      m.position.set((j - n / 2) * 1.6, Math.random() * 0.6, (Math.random() - 0.5) * 1.6);
      w.add(m);
    }
    w.scale.setScalar(maat);
    w.position.set(x, y, z);
    scene.add(w); wolken.push(w);
  };
  for (let i = 0; i < 28; i++) wolk((Math.random() - 0.5) * 90, bodem - 3 - Math.random() * 10, -30 + Math.random() * (zMax + 40), 1 + Math.random() * 0.8);
  if (boven) for (let i = 0; i < 12; i++) {
    const kant = Math.random() < 0.5 ? -1 : 1;
    wolk(kant * (25 + Math.random() * 30), 10 + Math.random() * 16, -20 + Math.random() * (zMax + 30), 1.2 + Math.random());
  }
  // een zee van wolken ver onder de wereld
  for (let i = 0; i < 14; i++) wolk((Math.random() - 0.5) * 140, bodem - 18 - Math.random() * 6, -40 + Math.random() * (zMax + 80), 3 + Math.random() * 2);
  return { wolken, zon };
}

const rond = (w: number, h: number, d: number, r: number) =>
  new RoundedBoxGeometry(w, h, d, 3, Math.max(0.01, Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01)));

const GRAS = 0x72c95c, AARDE = 0x9c6b45;
const isGras = (b: Blok) => b.soort === "gras" || b.soort === "check" || b.soort === "finish";

/** Een blok uit de wereld als 3D-groep, op zijn plek. Vlaggetje heet "vlagdoek", de ster "beker". */
export function blokMesh(b: Blok): THREE.Group {
  const g = new THREE.Group();
  const kleur = isGras(b) ? GRAS : b.soort === "lava" ? 0xff6a2a : b.soort === "wolk" ? 0xffffff : b.soort === "veer" ? 0xe0383e : b.kleur ?? 0x3d8fd1;
  if (b.soort === "boom") {
    const stam = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, b.sy * 2, 8), zacht({ color: 0x8a5a3a }));
    g.add(stam);
    const tint = [0x4cb46a, 0x3a9a58, 0x5cc272][Math.floor(Math.random() * 3)];
    const blad = zacht({ color: tint, flatShading: true });
    for (const [x, y, z, rr] of [[0, 1.15, 0, 0.95], [0.5, 0.8, 0.25, 0.62], [-0.45, 0.88, -0.2, 0.66], [0.05, 1.75, 0.05, 0.6]]) {
      const k = new THREE.Mesh(new THREE.IcosahedronGeometry(rr, 1), blad); k.position.set(x, y, z); k.rotation.set(Math.random(), Math.random(), 0); g.add(k);
    }
  } else if (b.soort === "veer") {
    const voet = new THREE.Mesh(new THREE.CylinderGeometry(b.sx, b.sx * 1.1, b.sy * 2, 24), zacht({ color: 0xf4f1ea }));
    const kussen = new THREE.Mesh(new THREE.CylinderGeometry(b.sx * 0.82, b.sx * 0.95, b.sy * 1.3, 24), zacht({ color: kleur, emissive: 0x501010, roughness: 0.5 }));
    kussen.position.y = b.sy * 0.85; kussen.name = "kussen";
    // witte stippen: zo zie je meteen dat het een springkussen is
    const stip = zacht({ color: 0xffffff, roughness: 0.5 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2, s = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 10), stip);
      s.position.set(Math.cos(a) * b.sx * 0.5, b.sy * 1.5 + 0.01, Math.sin(a) * b.sx * 0.5); kussen.add(s); s.position.y = b.sy * 0.66;
    }
    g.add(voet, kussen);
  } else if (b.soort === "lava") {
    const m = new THREE.Mesh(rond(b.sx * 2, b.sy * 2, b.sz * 2, 0.14), zacht({ color: kleur, emissive: 0xff4010, emissiveIntensity: 0.9, roughness: 0.4 }));
    m.name = "lava"; g.add(m);
    // gloeiende bubbels erop
    const bub = zacht({ color: 0xffc04a, emissive: 0xff8a20, emissiveIntensity: 1 });
    for (let i = 0; i < 4; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.1 + Math.random() * 0.08, 10, 8), bub);
      p.position.set((Math.random() - 0.5) * b.sx * 1.4, b.sy, (Math.random() - 0.5) * b.sz * 1.4); g.add(p);
    }
  } else if (b.soort === "wolk") {
    const wit = zacht({ color: 0xffffff, emissive: 0xe2ecf7, emissiveIntensity: 0.4, roughness: 1 });
    g.add(new THREE.Mesh(rond(b.sx * 2, b.sy * 2, b.sz * 2, 0.2), wit));
    for (let i = 0; i < 6; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), wit);
      p.position.set((i % 2 ? 1 : -1) * b.sx * (0.4 + Math.random() * 0.6), -b.sy * 0.3, (i / 5 - 0.5) * b.sz * 1.6); g.add(p);
    }
  } else {
    // bovenkant in een vrolijke kleur, de zijkant iets donkerder; alle hoeken zacht afgerond
    const dik = Math.min(0.14, b.sy * 0.45);
    const r = Math.min(0.22, Math.max(b.sx, b.sz) * 0.12);
    const top = new THREE.Mesh(rond(b.sx * 2 + 0.08, dik * 2, b.sz * 2 + 0.08, dik), zacht({ color: kleur, roughness: isGras(b) ? 0.95 : 0.7 }));
    top.position.y = b.sy - dik;
    const zijKleur = isGras(b) ? AARDE : new THREE.Color(kleur).multiplyScalar(0.78).getHex();
    const zij = new THREE.Mesh(rond(b.sx * 2, b.sy * 2 - dik * 0.8, b.sz * 2, r), zacht({ color: zijKleur }));
    zij.position.y = -dik * 0.4;
    g.add(top, zij);
    if (b.soort === "tegel") top.name = "top";
  }
  if (b.eiland) g.add(rotsen(b));
  if (b.soort === "check") bouwVlag(g, b);
  if (b.soort === "finish") bouwBeker(g, b);
  metSchaduw(g);
  g.position.set(b.x, b.y, b.z);
  return g;
}

// Onder een zwevend eiland: een puntige rots met losse stenen eromheen.
function rotsen(b: Blok): THREE.Group {
  const g = new THREE.Group();
  const r = Math.max(b.sx, b.sz);
  const steen = zacht({ color: 0x8a6a4e, flatShading: true });
  const donker = zacht({ color: 0x6d5240, flatShading: true });
  const kegel = new THREE.ConeGeometry(r * 0.92, r * 1.25, 10, 4);
  const p = kegel.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y < r * 0.6) { p.setX(i, p.getX(i) * (0.85 + Math.random() * 0.3)); p.setZ(i, p.getZ(i) * (0.85 + Math.random() * 0.3)); }
  }
  kegel.computeVertexNormals();
  const k = new THREE.Mesh(kegel, steen);
  k.rotation.x = Math.PI; k.position.y = -b.sy - r * 0.62; g.add(k);
  const n = Math.min(9, 3 + Math.floor(r / 2));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.5, d = r * (0.55 + Math.random() * 0.3);
    const s = new THREE.Mesh(new THREE.DodecahedronGeometry(r * (0.12 + Math.random() * 0.1), 0), i % 2 ? steen : donker);
    s.position.set(Math.cos(a) * d, -b.sy - r * (0.15 + Math.random() * 0.25), Math.sin(a) * d);
    s.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    g.add(s);
  }
  g.traverse((m) => { m.castShadow = false; });
  return g;
}

function bouwVlag(g: THREE.Group, b: Blok) {
  const paal = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 8), zacht({ color: 0xffffff }));
  paal.position.set(b.sx - 0.5, b.sy + 1.2, 0); g.add(paal);
  const knop = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), zacht({ color: 0xefc56b, metalness: 0.3, roughness: 0.4 }));
  knop.position.set(b.sx - 0.5, b.sy + 2.45, 0); g.add(knop);
  const vorm = new THREE.Shape(); vorm.moveTo(0, 0); vorm.lineTo(-1, -0.35); vorm.lineTo(0, -0.7); vorm.lineTo(0, 0);
  const doek = new THREE.Mesh(new THREE.ShapeGeometry(vorm), zacht({ color: 0xb8c0c8, side: THREE.DoubleSide }));
  doek.position.set(b.sx - 0.5, b.sy + 2.35, 0); doek.rotation.y = Math.PI / 2; g.add(doek);
  doek.name = "vlagdoek";
}

function bouwBeker(g: THREE.Group, b: Blok) {
  // een gouden ster boven een nestje: het doel
  const nest = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.33, 12, 24), zacht({ color: 0xa0714a, roughness: 1 }));
  nest.rotation.x = Math.PI / 2; nest.position.y = b.sy + 0.25; g.add(nest);
  const ster = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? 0.4 : 0.95;
    if (i === 0) ster.moveTo(Math.cos(a) * rr, -Math.sin(a) * rr); else ster.lineTo(Math.cos(a) * rr, -Math.sin(a) * rr);
  }
  const geo = new THREE.ExtrudeGeometry(ster, { depth: 0.25, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 3 });
  geo.center();
  const m = new THREE.Mesh(geo, zacht({ color: 0xf5c84c, emissive: 0x8a5a00, emissiveIntensity: 0.8, metalness: 0.35, roughness: 0.35 }));
  m.position.y = b.sy + 2; g.add(m);
  m.name = "beker";
  // een zacht schijnsel om de ster, zodat je hem van ver ziet
  const gloed = new THREE.Mesh(new THREE.SphereGeometry(1.4, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff1b0, transparent: true, opacity: 0.18, depthWrite: false }));
  gloed.position.y = b.sy + 2; g.add(gloed);
}

/** Een gouden munt (draait om de y-as van de groep). */
export function muntMesh(): THREE.Group {
  const goud = zacht({ color: 0xffd24a, emissive: 0xb07800, emissiveIntensity: 0.75, metalness: 0.2, roughness: 0.3 });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 28), goud);
  m.rotation.x = Math.PI / 2;
  // een dikke rand en een ringetje in het midden, zoals een echte munt
  const rand = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.06, 10, 28), goud);
  const licht = zacht({ color: 0xffe9a0, emissive: 0xb07800, emissiveIntensity: 0.6, roughness: 0.3 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 24), licht);
  const g = new THREE.Group(); g.add(m, rand, ring);
  return metSchaduw(g) as THREE.Group;
}

/** Grassprietjes en bloemetjes op de grasvelden (alleen versiering: je loopt er gewoon doorheen). */
export function versierGras(blokken: Blok[], vloerAlleen = false): THREE.Group {
  const g = new THREE.Group();
  const plekken: THREE.Vector3[] = [];
  const andere = blokken.filter((b) => !isGras(b) || b.soort !== "gras");
  for (const b of blokken) {
    if (b.soort !== "gras" || (vloerAlleen && !b.eiland)) continue;
    const opp = b.sx * b.sz * 4;
    const n = Math.min(420, Math.floor(opp * 0.5));
    for (let i = 0; i < n; i++) {
      const x = b.x + (Math.random() * 2 - 1) * (b.sx - 0.25), z = b.z + (Math.random() * 2 - 1) * (b.sz - 0.25), y = b.y + b.sy;
      // niet onder of in een ander blok
      if (andere.some((o) => o !== b && Math.abs(o.x - x) < o.sx + 0.2 && Math.abs(o.z - z) < o.sz + 0.2 && o.y - o.sy < y + 0.5 && o.y + o.sy > y - 0.1)) continue;
      plekken.push(new THREE.Vector3(x, y, z));
    }
  }
  if (!plekken.length) return g;
  const sprietG = new THREE.ConeGeometry(0.06, 0.24, 3); sprietG.translate(0, 0.12, 0);
  const sprieten = new THREE.InstancedMesh(sprietG, zacht({ color: 0xffffff }), plekken.length);
  const bloemG = new THREE.SphereGeometry(0.09, 8, 6); bloemG.translate(0, 0.2, 0);
  const aantalBloemen = Math.floor(plekken.length / 6);
  const bloemen = new THREE.InstancedMesh(bloemG, zacht({ color: 0xffffff, roughness: 0.6 }), Math.max(1, aantalBloemen));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), kl = new THREE.Color();
  const groen = [0x62bd52, 0x7bcc63, 0x58b04c, 0x8fd877];
  const bloemKleur = [0xffffff, 0xffd34d, 0xff8fb3, 0x9cc8ff, 0xf3a0ff];
  plekken.forEach((p, i) => {
    q.setFromEuler(new THREE.Euler((Math.random() - 0.5) * 0.5, Math.random() * 6, (Math.random() - 0.5) * 0.5));
    const h = 0.5 + Math.random() * 0.7; s.set(1, h, 1);
    m.compose(p, q, s); sprieten.setMatrixAt(i, m);
    sprieten.setColorAt(i, kl.setHex(groen[i % groen.length]));
    if (i < aantalBloemen) {
      const b = plekken[plekken.length - 1 - i];
      m.compose(b, new THREE.Quaternion(), s.set(1, 1, 1)); bloemen.setMatrixAt(i, m);
      bloemen.setColorAt(i, kl.setHex(bloemKleur[i % bloemKleur.length]));
    }
  });
  sprieten.receiveShadow = true; bloemen.receiveShadow = true;
  g.add(sprieten);
  if (aantalBloemen > 0) g.add(bloemen);
  return g;
}
