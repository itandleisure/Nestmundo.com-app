import * as THREE from "three";
import type { Blok, Modus, Punt, Wereld } from "./banen";
import { blokMesh, maakLucht, metSchaduw, muntMesh, versierGras, zacht, zetRenderer } from "./tekenen";
import { beweeg, klapper, maakLina, maakNesto, maakPop, maakSchaduw, ruimOp, type Figuur, type Pop, type Vogel } from "./figuren3d";

// De 3D-motor van Wolkenwereld: tekent de wereld met three.js en doet het lopen, springen en botsen zelf
// (eenvoudige blokken, geen zware natuurkunde), zodat het ook op een gewone tablet vlot loopt. Alles werkt offline.

export const LOOP = [5, 5.6, 6, 6.3];      // loopsnelheid per leeftijdsgroep (m/s)
export const SPRONG = [8.8, 8.6, 8.5, 8.5]; // springsnelheid omhoog
const ZWAARTE = 22, VEER = 14.5, BREED = 0.3, HOOG = 1.7, OPSTAP = 0.36;

export type Melding = "vlag" | "gevangen" | "lava" | "munt" | "alle-munten" | "finish" | "eruit" | "start" | "veer";
export interface Stand { munten: number; vlag: number; tijd: number; levens: number; vallen: number }
export interface Uitkomst { gewonnen: boolean; vallen: number; munten: number; tijd: number; levens: number }
export interface Invoer { x: number; y: number; spring: boolean; draai: number }

interface Levend { blok: Blok; mesh: THREE.Object3D; basis: THREE.Vector3; weg: number; stap: number; valt: number; terug: number; dx: number; dy: number; dz: number }

export class Motor {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
  private raf = 0;
  private klok = 0;
  private laatste = 0;
  private ro: ResizeObserver;
  private blokken: Levend[] = [];
  private pop: Figuur;
  private popSchaduw = maakSchaduw();
  private nesto: Vogel;
  private lina: Figuur | null = null;
  private linaSchaduw = maakSchaduw();
  private muntMeshes: (THREE.Object3D | null)[] = [];
  private wolken: THREE.Object3D[] = [];
  private zon!: THREE.DirectionalLight;
  private vlagDoeken: Map<number, THREE.Mesh> = new Map();
  private beker: THREE.Object3D | null = null;
  // speler
  private pos = new THREE.Vector3();
  private vel = new THREE.Vector3();
  private grond: Levend | null = null;
  private zweef = 0;       // zo lang mag je nog springen nadat je van een rand liep
  private sprongVraag = 0; // net te vroeg op springen gedrukt: telt nog even
  private terugPunt = new THREE.Vector3();
  private laatsteVeilig = new THREE.Vector3();
  private kijk = 0;        // draaiing van het poppetje
  private yaw = Math.PI;   // camera kijkt vooruit (+z)
  private klaar = false;
  private bevroren = 0;    // even stilstaan na vallen
  private nestoZegt = 0;
  // lina (wiebeltegels en munten)
  private lPos = new THREE.Vector3(); private lVel = new THREE.Vector3(); private lDoel = new THREE.Vector3(); private lDenk = 0; private lGrond: Levend | null = null;
  private stand: Stand;
  invoer: Invoer = { x: 0, y: 0, spring: false, draai: 0 };

  constructor(
    private doek: HTMLCanvasElement, private wereld: Wereld, private modus: Modus, private g: number, popStijl: Pop,
    private cb: { melding: (m: Melding, n?: number) => void; stand: (s: Stand) => void; einde: (u: Uitkomst) => void },
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas: doek, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(1.75, window.devicePixelRatio || 1));
    zetRenderer(this.renderer);
    this.stand = { munten: 0, vlag: 0, tijd: wereld.tijd, levens: wereld.levens, vallen: 0 };
    this.bouwLucht();
    this.bouwBlokken();
    this.bouwMunten();
    this.scene.add(versierGras(this.wereld.blokken));
    // echte schaduwen van de zon; het oude schaduwvlekje is niet meer nodig
    this.pop = maakPop(popStijl);
    metSchaduw(this.pop.groep);
    this.scene.add(this.pop.groep);
    this.nesto = maakNesto();
    metSchaduw(this.nesto.groep);
    this.nesto.groep.scale.setScalar(0.8);
    this.scene.add(this.nesto.groep);
    if (wereld.lina) {
      this.lina = maakLina();
      this.lPos.set(wereld.lina.x, wereld.lina.y, wereld.lina.z);
      this.lDoel.copy(this.lPos);
      metSchaduw(this.lina.groep);
      this.scene.add(this.lina.groep);
    }
    this.pos.set(wereld.start.x, wereld.start.y, wereld.start.z);
    this.terugPunt.copy(this.pos); this.laatsteVeilig.copy(this.pos);
    if (modus !== "baan" && modus !== "eigen") this.yaw = Math.PI * 1.25;
    this.ro = new ResizeObserver(() => this.pas());
    this.ro.observe(doek);
    this.pas();
    this.laatste = performance.now();
    this.raf = requestAnimationFrame(this.lus);
    cb.stand({ ...this.stand });
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    ruimOp(this.scene);
    (this.scene.background as THREE.Texture | null)?.dispose();
    this.renderer.dispose();
  }

  private pas() {
    const r = this.doek.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.renderer.setSize(r.width, r.height, false);
    this.camera.aspect = r.width / r.height;
    // staand scherm (telefoon): iets verder weg kijken
    this.camera.fov = r.width < r.height ? 72 : 58;
    this.camera.updateProjectionMatrix();
  }

  // ---------- bouwen ----------
  private bouwLucht() {
    const l = maakLucht(this.scene, this.wereld.bodem, Math.max(30, ...this.wereld.blokken.map((b) => b.z)) + 20);
    this.wolken = l.wolken; this.zon = l.zon;
  }

  private bouwBlokken() {
    for (const b of this.wereld.blokken) {
      const g = blokMesh(b);
      if (b.soort === "check") this.vlagDoeken.set(b.nr ?? 0, g.getObjectByName("vlagdoek") as THREE.Mesh);
      if (b.soort === "finish") this.beker = g.getObjectByName("beker") ?? null;
      this.scene.add(g);
      this.blokken.push({ blok: b, mesh: g, basis: new THREE.Vector3(b.x, b.y, b.z), weg: 0, stap: -1, valt: 0, terug: 0, dx: 0, dy: 0, dz: 0 });
    }
  }

  private bouwMunten() {
    for (const p of this.wereld.munten) {
      const g = muntMesh(); g.position.set(p.x, p.y, p.z);
      this.scene.add(g); this.muntMeshes.push(g);
    }
  }

  // ---------- spelen ----------
  private lus = (t: number) => {
    const dt = Math.min(0.05, Math.max(0, (t - this.laatste) / 1000));
    this.laatste = t;
    this.stap(dt);
    this.renderer.render(this.scene, this.camera);
    this.raf = requestAnimationFrame(this.lus);
  };

  private actief(l: Levend) { return l.weg === 0; }

  private stap(dt: number) {
    this.klok += dt;
    const t = this.klok;
    this.beweegBlokken(dt);
    // camera draaien met de vinger
    this.yaw += this.invoer.draai; this.invoer.draai = 0;
    if (!this.klaar) {
      if (this.bevroren > 0) this.bevroren -= dt;
      else this.speler(dt);
      this.tijd(dt);
    } else {
      this.vel.set(0, 0, 0);
    }
    if (this.lina) this.linaStap(dt);
    // figuren laten bewegen
    const v = Math.hypot(this.vel.x, this.vel.z);
    this.pop.groep.position.copy(this.pos);
    if (v > 0.3) this.kijk = draaiNaar(this.kijk, Math.atan2(this.vel.x, this.vel.z), dt * 12);
    this.pop.groep.rotation.y = this.kijk;
    beweeg(this.pop, t, this.klaar ? 0 : v, !this.grond && !this.klaar, this.klaar);
    this.schaduw(this.popSchaduw, this.pos);
    this.nestoStap(dt);
    for (const w of this.wolken) { w.position.x += dt * 0.4; if (w.position.x > 45) w.position.x = -45; }
    for (const m of this.muntMeshes) if (m) { m.rotation.y = t * 2.5; m.position.y += Math.sin(t * 3 + m.position.x) * 0.004; }
    if (this.beker) { this.beker.rotation.y = t * 1.5; }
    this.cameraStap(dt);
  }

  private beweegBlokken(dt: number) {
    const t = this.klok;
    for (const l of this.blokken) {
      const b = l.blok;
      const oud = l.mesh.position.clone();
      if (b.beweeg) {
        const s = Math.sin(t * b.beweeg.snel + b.beweeg.fase) * b.beweeg.amp;
        l.mesh.position.copy(l.basis); l.mesh.position[b.beweeg.as] += s;
      }
      // houten planken en wiebeltegels: wiebelen, vallen en (soms) weer terugkomen
      if ((b.soort === "val" || b.soort === "tegel") && l.stap >= 0 && l.weg === 0) {
        const wacht = b.soort === "val" ? this.wereld.valTijd + 0.2 : this.wereld.valTijd;
        const over = t - l.stap;
        l.mesh.position.copy(l.basis);
        l.mesh.position.x += Math.sin(t * 60) * 0.05 * Math.min(1, over / wacht);
        if (over > wacht) { l.weg = 1; l.valt = 0; l.terug = b.soort === "val" ? 3 : this.wereld.terugTijd; }
      }
      if (l.weg) {
        l.valt += dt;
        l.mesh.position.y = l.basis.y - l.valt * l.valt * 9;
        l.mesh.visible = l.valt < 2.5;
        if (l.terug > 0 && l.valt > l.terug) {
          l.weg = 0; l.stap = -1; l.mesh.visible = true; l.mesh.position.copy(l.basis);
        }
      }
      if (b.soort === "lava") { const m = (l.mesh as THREE.Group).getObjectByName("lava") as THREE.Mesh; (m.material as THREE.MeshLambertMaterial).emissiveIntensity = 0.7 + Math.sin(t * 5) * 0.3; }
      if (b.soort === "veer") { const k = (l.mesh as THREE.Group).getObjectByName("kussen")!; k.scale.y += (1 - k.scale.y) * Math.min(1, dt * 8); }
      l.dx = l.mesh.position.x - oud.x; l.dy = l.mesh.position.y - oud.y; l.dz = l.mesh.position.z - oud.z;
      b.x = l.mesh.position.x; b.y = l.mesh.position.y; b.z = l.mesh.position.z;
    }
  }

  private speler(dt: number) {
    const g = this.g;
    // meeschuiven met een bewegend blok
    if (this.grond && this.actief(this.grond)) { this.pos.x += this.grond.dx; this.pos.y += this.grond.dy; this.pos.z += this.grond.dz; }
    // lopen in de richting van de joystick, gezien vanuit de camera
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    let wx = fx * -this.invoer.y + -fz * this.invoer.x, wz = fz * -this.invoer.y + fx * this.invoer.x;
    const len = Math.hypot(wx, wz);
    if (len > 1) { wx /= len; wz /= len; }
    const snel = LOOP[g];
    const greep = this.grond ? 14 : g === 0 ? 8 : 5;
    this.vel.x += (wx * snel - this.vel.x) * Math.min(1, dt * greep);
    this.vel.z += (wz * snel - this.vel.z) * Math.min(1, dt * greep);
    // springen (een klein beetje te laat of te vroeg drukken mag)
    if (this.invoer.spring) { this.sprongVraag = 0.15; this.invoer.spring = false; }
    this.sprongVraag -= dt;
    this.zweef = this.grond ? (g === 0 ? 0.2 : 0.12) : this.zweef - dt;
    if (this.sprongVraag > 0 && this.zweef > 0) {
      this.vel.y = SPRONG[g]; this.grond = null; this.zweef = 0; this.sprongVraag = 0;
    }
    this.vel.y = Math.max(-28, this.vel.y - ZWAARTE * dt);
    // bewegen in kleine stapjes, per as botsen
    const stappen = Math.max(1, Math.ceil((Math.abs(this.vel.x) + Math.abs(this.vel.y) + Math.abs(this.vel.z)) * dt / 0.15));
    const h = dt / stappen;
    let geland: Levend | null = null;
    for (let i = 0; i < stappen; i++) {
      this.pos.x += this.vel.x * h; this.botsZij("x");
      this.pos.z += this.vel.z * h; this.botsZij("z");
      this.pos.y += this.vel.y * h;
      const r = this.botsY();
      if (r) geland = r;
    }
    const wasLucht = !this.grond;
    this.grond = geland ?? (this.vel.y <= 0 ? this.staatOp() : null);
    if (this.grond) this.opBlok(this.grond, wasLucht);
    if (this.pos.y < this.wereld.bodem) this.gevallen();
  }

  private overlapt(l: Levend, p = this.pos, b = BREED, hoog = HOOG) {
    const k = l.blok;
    return p.x + b > k.x - k.sx && p.x - b < k.x + k.sx && p.z + b > k.z - k.sz && p.z - b < k.z + k.sz
      && p.y + hoog > k.y - k.sy && p.y < k.y + k.sy;
  }

  private botsZij(as: "x" | "z") {
    for (const l of this.blokken) {
      if (!this.actief(l) || !this.overlapt(l)) continue;
      const k = l.blok, top = k.y + k.sy;
      // laag randje: gewoon opstappen (traptreden)
      if (top - this.pos.y <= OPSTAP && this.vel.y <= 0.5) { this.pos.y = top; continue; }
      const midden = as === "x" ? k.x : k.z, half = as === "x" ? k.sx : k.sz;
      if (this.pos[as] < midden) this.pos[as] = midden - half - BREED - 0.001; else this.pos[as] = midden + half + BREED + 0.001;
      this.vel[as] = 0;
    }
  }

  private botsY(): Levend | null {
    let geland: Levend | null = null;
    for (const l of this.blokken) {
      if (!this.actief(l) || !this.overlapt(l)) continue;
      const k = l.blok;
      if (this.vel.y <= 0) { this.pos.y = k.y + k.sy; this.vel.y = 0; geland = l; }
      else { this.pos.y = k.y - k.sy - HOOG - 0.001; this.vel.y = 0; }
    }
    return geland;
  }

  private staatOp(): Levend | null {
    const p = this.pos.clone(); p.y -= 0.06;
    for (const l of this.blokken) if (this.actief(l) && this.overlapt(l, p, BREED, 0.06)) return l;
    return null;
  }

  private opBlok(l: Levend, net: boolean) {
    const b = l.blok;
    if (b.soort === "lava") { this.stand.vallen++; this.cb.melding("lava"); this.terug(); return; }
    if (b.soort === "veer") {
      this.vel.y = VEER; this.grond = null;
      ((l.mesh as THREE.Group).getObjectByName("kussen")!).scale.y = 0.3;
      if (net) this.cb.melding("veer");
      return;
    }
    // wiebeltegels: de eerste anderhalve seconde blijft alles nog liggen, zodat je rustig kunt beginnen
    if ((b.soort === "val" || b.soort === "tegel") && l.stap < 0 && this.klok > 1.5) l.stap = this.klok;
    if (b.soort !== "val" && b.soort !== "tegel" && !b.beweeg) this.laatsteVeilig.set(this.pos.x, this.pos.y, this.pos.z);
    if (b.soort === "check" && (b.nr ?? 0) > this.stand.vlag) {
      this.stand.vlag = b.nr ?? 0;
      this.terugPunt.set(b.x, b.y + b.sy, b.z);
      this.vlagDoeken.get(b.nr ?? 0)?.material && ((this.vlagDoeken.get(b.nr ?? 0)!.material as THREE.MeshLambertMaterial).color.setHex(0x3aa66a));
      this.cb.melding("vlag", this.stand.vlag); this.nestoZegt = 2;
      this.cb.stand({ ...this.stand });
    }
    if (b.soort === "finish" && (this.modus === "baan" || this.modus === "eigen")) this.einde(true);
  }

  private gevallen() {
    this.stand.vallen++;
    if (this.wereld.levens > 0) {
      this.stand.levens--;
      this.cb.stand({ ...this.stand });
      if (this.stand.levens <= 0) { this.cb.melding("eruit"); this.einde(false); return; }
    }
    this.cb.melding("gevangen");
    this.terug();
  }

  // Terug naar een veilige plek: kleuters naar het laatste blok, anderen naar het laatste vlaggetje.
  private terug() {
    if (this.modus === "tegels") {
      const vrij = this.blokken.filter((l) => l.weg === 0 && l.stap < 0);
      const l = vrij.length ? vrij[Math.floor(Math.random() * vrij.length)] : this.blokken[0];
      this.pos.set(l.basis.x, l.basis.y + l.blok.sy + 0.4, l.basis.z);
    } else if (this.g === 0 || this.modus === "munten") this.pos.copy(this.laatsteVeilig).y += 0.3;
    else this.pos.copy(this.terugPunt).y += 0.3;
    this.vel.set(0, 0, 0); this.grond = null; this.bevroren = 0.5; this.nestoZegt = 1.5;
    this.cb.stand({ ...this.stand });
  }

  private tijd(dt: number) {
    // munten oppakken
    this.muntMeshes.forEach((m, i) => {
      if (!m) return;
      const p = this.wereld.munten[i];
      if (Math.hypot(this.pos.x - p.x, this.pos.y + 0.8 - p.y, this.pos.z - p.z) < 1.05) {
        this.scene.remove(m); ruimOp(m); this.muntMeshes[i] = null;
        this.stand.munten++;
        this.cb.stand({ ...this.stand });
        if (this.stand.munten >= this.wereld.munten.length && !(this.modus === "eigen" && this.wereld.finish)) { this.cb.melding("alle-munten"); this.einde(true); }
        else this.cb.melding("munt", this.stand.munten);
      }
    });
    if (this.modus === "baan" || this.modus === "eigen") { this.stand.tijd += dt; return; }
    if (this.wereld.tijd > 0) {
      const voor = Math.ceil(this.stand.tijd);
      this.stand.tijd = Math.max(0, this.stand.tijd - dt);
      if (Math.ceil(this.stand.tijd) !== voor) this.cb.stand({ ...this.stand });
      if (this.stand.tijd <= 0) this.einde(this.modus === "tegels");
    }
  }

  private einde(gewonnen: boolean) {
    if (this.klaar) return;
    this.klaar = true;
    if (gewonnen && this.modus !== "munten" && !(this.modus === "eigen" && !this.wereld.finish)) this.cb.melding("finish");
    this.cb.einde({ gewonnen, vallen: this.stand.vallen, munten: this.stand.munten, tijd: this.stand.tijd, levens: this.stand.levens });
  }

  // Nesto vliegt mee, net boven en naast het poppetje. Na een vlaggetje of een val komt hij even dichtbij.
  private nestoStap(dt: number) {
    const n = this.nesto.groep;
    this.nestoZegt = Math.max(0, this.nestoZegt - dt);
    const dicht = this.nestoZegt > 0 ? 1 : 0;
    // naast het kind en een stukje naar de camera toe, zodat hij de weg vooruit niet verstopt
    const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);   // rechts op het scherm
    const bx = Math.sin(this.yaw), bz = Math.cos(this.yaw);    // naar de camera
    const zij = 2.1 - dicht * 0.8, terug = 0.6 + dicht * 0.8;
    const doel = new THREE.Vector3(this.pos.x - rx * zij + bx * terug, this.pos.y + 2.1 - dicht * 0.5 + Math.sin(this.klok * 2) * 0.2, this.pos.z - rz * zij + bz * terug);
    n.position.lerp(doel, Math.min(1, dt * 3));
    n.rotation.y = this.yaw; // kijkt naar het kind
    klapper(this.nesto, this.klok, 1);
  }

  // Lina speelt mee: bij de hindernisbaan wacht ze bij de finish en zwaait, bij de andere spellen rent ze rond.
  private linaStap(dt: number) {
    const lina = this.lina!;
    if (this.modus === "baan") {
      lina.groep.position.copy(this.lPos);
      const naarJou = Math.atan2(this.pos.x - this.lPos.x, this.pos.z - this.lPos.z);
      lina.groep.rotation.y = naarJou;
      const dichtbij = this.pos.distanceTo(this.lPos) < 14;
      beweeg(lina, this.klok, 0, false, dichtbij);
      this.schaduw(this.linaSchaduw, this.lPos);
      return;
    }
    this.lDenk -= dt;
    if (this.lDenk <= 0 || this.lPos.distanceTo(this.lDoel) < 0.5) {
      this.lDenk = 1.5 + Math.random() * 2;
      // kies een plek: bij de tegels een tegel die nog stevig is
      const opties = this.blokken.filter((l) => l.weg === 0 && (this.modus !== "tegels" || l.stap < 0) && l.blok.soort !== "veer" && l.blok.soort !== "boom" && l.blok.soort !== "lava" && !l.blok.beweeg && l.blok.y + l.blok.sy < 1);
      const l = opties[Math.floor(Math.random() * opties.length)];
      if (l) {
        const b = l.blok;
        this.lDoel.set(b.x + (Math.random() - 0.5) * b.sx, b.y + b.sy, b.z + (Math.random() - 0.5) * b.sz);
      }
    }
    if (this.lGrond && this.actief(this.lGrond)) { this.lPos.x += this.lGrond.dx; this.lPos.z += this.lGrond.dz; }
    const dx = this.lDoel.x - this.lPos.x, dz = this.lDoel.z - this.lPos.z, d = Math.hypot(dx, dz) || 1;
    const s = 3.6;
    this.lVel.x = (dx / d) * s * Math.min(1, d); this.lVel.z = (dz / d) * s * Math.min(1, d);
    // springt over gaatjes
    if (this.lGrond && this.lVel.y <= 0 && Math.random() < dt * 0.8) this.lVel.y = 7.5;
    this.lVel.y -= ZWAARTE * dt;
    this.lPos.x += this.lVel.x * dt; this.lPos.z += this.lVel.z * dt; this.lPos.y += this.lVel.y * dt;
    this.lGrond = null;
    for (const l of this.blokken) {
      if (!this.actief(l) || !this.overlapt(l, this.lPos)) continue;
      const k = l.blok;
      if (this.lVel.y <= 0 && this.lPos.y > k.y) { this.lPos.y = k.y + k.sy; this.lVel.y = 0; this.lGrond = l; }
    }
    // nog net op een randje? houd haar op de tegel
    if (!this.lGrond && this.lVel.y <= 0) {
      const p = this.lPos.clone(); p.y -= 0.06;
      for (const l of this.blokken) if (this.actief(l) && this.overlapt(l, p, BREED, 0.06)) { this.lGrond = l; this.lPos.y = l.blok.y + l.blok.sy; this.lVel.y = 0; break; }
    }
    if (this.lGrond && this.lGrond.blok.soort === "tegel" && this.lGrond.stap < 0 && this.klok > 1.5) this.lGrond.stap = this.klok;
    if (this.lPos.y < this.wereld.bodem) {
      // Nesto vangt Lina op en zet haar terug op een stevige tegel
      const vrij = this.blokken.filter((l) => l.weg === 0 && l.stap < 0);
      const l = vrij[Math.floor(Math.random() * vrij.length)] ?? this.blokken[0];
      this.lPos.set(l.basis.x, l.basis.y + l.blok.sy + 0.3, l.basis.z); this.lVel.set(0, 0, 0); this.lDoel.copy(this.lPos);
    }
    lina.groep.position.copy(this.lPos);
    const v = Math.hypot(this.lVel.x, this.lVel.z);
    if (v > 0.3) lina.groep.rotation.y = Math.atan2(this.lVel.x, this.lVel.z);
    beweeg(lina, this.klok + 1, v, !this.lGrond, this.klaar);
    this.schaduw(this.linaSchaduw, this.lPos);
  }

  // Schaduw recht onder een figuur, op het hoogste blok eronder.
  private schaduw(s: THREE.Mesh, p: THREE.Vector3) {
    let y = -Infinity;
    for (const l of this.blokken) {
      if (!this.actief(l) || l.blok.soort === "boom") continue;
      const k = l.blok, top = k.y + k.sy;
      if (top <= p.y + 0.05 && top > y && Math.abs(p.x - k.x) < k.sx && Math.abs(p.z - k.z) < k.sz) y = top;
    }
    s.visible = y > -Infinity;
    if (s.visible) { s.position.set(p.x, y + 0.02, p.z); const d = Math.min(1, (p.y - y) / 6); s.scale.setScalar(1 - d * 0.5); (s.material as THREE.MeshBasicMaterial).opacity = 1 - d * 0.6; }
  }

  private cameraStap(dt: number) {
    const afstand = this.g === 0 ? 8 : 7, hoogte = 0.42;
    const doel = new THREE.Vector3(this.pos.x, this.pos.y + 1.3, this.pos.z);
    const cam = new THREE.Vector3(
      doel.x + Math.sin(this.yaw) * Math.cos(hoogte) * afstand,
      doel.y + Math.sin(hoogte) * afstand,
      doel.z + Math.cos(this.yaw) * Math.cos(hoogte) * afstand,
    );
    if (this.camera.position.lengthSq() === 0) this.camera.position.copy(cam);
    this.camera.position.lerp(cam, Math.min(1, dt * 6));
    this.camera.lookAt(doel);
    // de zon (en zijn schaduwen) reist mee met het kind
    this.zon.position.set(this.pos.x + 8, this.pos.y + 22, this.pos.z + 5);
    this.zon.target.position.set(this.pos.x, this.pos.y, this.pos.z);
  }

  /** Waar het doel is (voor een pijltje op het scherm): niet nodig voor het spel zelf. */
  finishPunt(): Punt | undefined { return this.wereld.finish; }
}

function draaiNaar(van: number, naar: number, max: number) {
  let d = naar - van;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return van + Math.max(-max, Math.min(max, d));
}

// Een draaiend voorbeeld van het poppetje voor het aankleedscherm.
export class Voorbeeld {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
  private pop: Figuur | null = null;
  private raf = 0;
  private ro: ResizeObserver;
  draai = 0.4;
  constructor(private doek: HTMLCanvasElement, pop: Pop) {
    this.renderer = new THREE.WebGLRenderer({ canvas: doek, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    zetRenderer(this.renderer);
    this.scene.add(new THREE.HemisphereLight(0xe4f2ff, 0x7aa36a, 1.6));
    const zon = new THREE.DirectionalLight(0xfff0d8, 2.2); zon.position.set(2, 6, 4); zon.castShadow = true;
    zon.shadow.mapSize.set(512, 512); zon.shadow.normalBias = 0.03; this.scene.add(zon);
    // een rond grasveldje met een randje aarde, net een klein eiland
    const voet = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.16, 40), zacht({ color: 0x86d16f, roughness: 0.95 }));
    const aarde = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.85, 0.35, 40), zacht({ color: 0x9c6b45 }));
    voet.position.y = -0.08; aarde.position.y = -0.32; voet.receiveShadow = true; this.scene.add(voet, aarde);
    this.camera.position.set(0, 1.4, 5.2); this.camera.lookAt(0, 0.95, 0);
    this.zet(pop);
    this.ro = new ResizeObserver(() => this.pas()); this.ro.observe(doek); this.pas();
    let t0 = performance.now();
    const lus = (t: number) => {
      const dt = (t - t0) / 1000; t0 = t;
      if (this.pop) { this.pop.groep.rotation.y += dt * this.draai; beweeg(this.pop, t / 1000, 0, false, Math.sin(t / 900) > 0.6); }
      this.renderer.render(this.scene, this.camera);
      this.raf = requestAnimationFrame(lus);
    };
    this.raf = requestAnimationFrame(lus);
  }
  zet(p: Pop) {
    const hoek = this.pop?.groep.rotation.y ?? 0;
    if (this.pop) { this.scene.remove(this.pop.groep); ruimOp(this.pop.groep); }
    this.pop = maakPop(p); metSchaduw(this.pop.groep); this.pop.groep.rotation.y = hoek; this.scene.add(this.pop.groep);
  }
  private pas() {
    const r = this.doek.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.renderer.setSize(r.width, r.height, false);
    this.camera.aspect = r.width / r.height; this.camera.updateProjectionMatrix();
  }
  stop() { cancelAnimationFrame(this.raf); this.ro.disconnect(); ruimOp(this.scene); this.renderer.dispose(); }
}
