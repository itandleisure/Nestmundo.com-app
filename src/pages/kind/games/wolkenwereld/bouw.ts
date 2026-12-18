import * as THREE from "three";
import { maakPop, ruimOp, type Pop } from "./figuren3d";
import { blokMesh, maakLucht, metSchaduw, muntMesh, versierGras, zacht, zetRenderer } from "./tekenen";
import { bouwBlok, C, EEN, H, HOOGTE, MAX, RAND, VAST, VLOER, sleutel, vloerBlok, type BouwSoort, type Bouwsel } from "./eigen";

// De bouwplaats: een grasveld in de wolken waar een kind met één tik iets neerzet.
// Tik op het gras of op een blok: het gekozen ding komt erop of ernaast. Met de gum tik je iets weg.
// Eén vinger slepen draait rond, twee vingers knijpen zoomt en schuiven verplaatst. Werkt ook met een muis.

export type Gereedschap = { t: BouwSoort; k?: number } | "weg";
export type BouwMelding = "vol" | "hoog" | "rand" | "neer" | "weg";

export class Bouwplaats {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
  private raf = 0;
  private ro: ResizeObserver;
  private items: Bouwsel[];
  private meshes = new Map<string, THREE.Object3D>();
  private nieuw = new Map<THREE.Object3D, number>(); // even laten "ploppen"
  private munten = new Set<THREE.Object3D>();
  private vloer: THREE.Object3D;
  private raak = new THREE.Raycaster();
  private geschiedenis: Bouwsel[][] = [];
  private yaw = Math.PI * 1.15;
  private pitch = 0.8;
  private afstand = 30;
  private doel = new THREE.Vector3(0, 0, 0);
  private vingers = new Map<number, { x: number; y: number; sx: number; sy: number; t: number }>();
  private knijp = 0;
  private gesleept = false;
  private klok = 0;
  gereedschap: Gereedschap = { t: "blok", k: 0 };

  constructor(
    private doek: HTMLCanvasElement, items: Bouwsel[], private pop: Pop,
    private cb: { verander: (items: Bouwsel[], kanTerug: boolean) => void; melding: (m: BouwMelding) => void },
  ) {
    this.items = items.map((i) => ({ ...i }));
    this.renderer = new THREE.WebGLRenderer({ canvas: doek, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(1.75, window.devicePixelRatio || 1));
    zetRenderer(this.renderer);
    const { zon } = maakLucht(this.scene, -10, 20, { boven: false, schaduwMaat: (RAND + 1) * C });
    zon.position.set(10, 30, 8);
    this.vloer = blokMesh(vloerBlok());
    this.scene.add(this.vloer, versierGras([vloerBlok()]));
    // vakjes op het gras, zodat je ziet waar iets komt
    const n = VLOER * 2 + 1;
    const raster = new THREE.GridHelper(n * C, n, 0x4f8f45, 0x4f8f45);
    raster.position.y = 0.015;
    (raster.material as THREE.Material).transparent = true; (raster.material as THREE.Material).opacity = 0.35;
    this.scene.add(raster);
    for (const it of this.items) this.voegMeshToe(it, false);
    this.ro = new ResizeObserver(() => this.pas());
    this.ro.observe(doek);
    this.pas();
    doek.addEventListener("pointerdown", this.neer);
    doek.addEventListener("pointermove", this.schuif);
    doek.addEventListener("pointerup", this.los);
    doek.addEventListener("pointercancel", this.los);
    doek.addEventListener("wheel", this.wiel, { passive: false });
    let t0 = performance.now();
    const lus = (t: number) => {
      const dt = Math.min(0.05, (t - t0) / 1000); t0 = t;
      this.stap(dt);
      this.renderer.render(this.scene, this.camera);
      this.raf = requestAnimationFrame(lus);
    };
    this.raf = requestAnimationFrame(lus);
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.doek.removeEventListener("pointerdown", this.neer);
    this.doek.removeEventListener("pointermove", this.schuif);
    this.doek.removeEventListener("pointerup", this.los);
    this.doek.removeEventListener("pointercancel", this.los);
    this.doek.removeEventListener("wheel", this.wiel);
    ruimOp(this.scene);
    (this.scene.background as THREE.Texture | null)?.dispose();
    this.renderer.dispose();
  }

  lijst(): Bouwsel[] { return this.items.map((i) => ({ ...i })); }

  zoom(f: number) { this.afstand = Math.min(60, Math.max(8, this.afstand * f)); }

  terug() {
    const vorige = this.geschiedenis.pop();
    if (!vorige) return;
    this.zetAlles(vorige);
  }

  leeg() {
    this.bewaarStap();
    this.zetAlles([]);
  }

  /** Voor testen: tik op een vakje zoals een kind dat doet. */
  tikOp(x: number, y: number, z: number) { this.plaats(x, y, z); }

  // ---------- bouwen ----------
  private zetAlles(items: Bouwsel[]) {
    for (const m of this.meshes.values()) { this.scene.remove(m); ruimOp(m); }
    this.meshes.clear(); this.nieuw.clear(); this.munten.clear();
    this.items = items.map((i) => ({ ...i }));
    for (const it of this.items) this.voegMeshToe(it, false);
    this.cb.verander(this.lijst(), this.geschiedenis.length > 0);
  }

  private bewaarStap() {
    this.geschiedenis.push(this.lijst());
    if (this.geschiedenis.length > 60) this.geschiedenis.shift();
  }

  private maakMesh(it: Bouwsel): THREE.Object3D {
    let o: THREE.Object3D;
    if (it.t === "munt") { o = muntMesh(); o.position.set(it.x * C, it.y * H + 0.8, it.z * C); }
    else if (it.t === "start") {
      // je eigen poppetje staat waar je begint, op een wit rondje
      const g = new THREE.Group();
      const rond = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.06, 28), zacht({ color: 0xffffff }));
      rond.position.y = 0.03; g.add(rond, maakPop(this.pop).groep); metSchaduw(g);
      g.position.set(it.x * C, it.y * H, it.z * C);
      o = g;
    } else o = blokMesh(bouwBlok(it, 1)!);
    o.userData.sleutel = sleutel(it.x, it.y, it.z);
    return o;
  }

  private voegMeshToe(it: Bouwsel, plop: boolean) {
    const o = this.maakMesh(it);
    this.scene.add(o);
    this.meshes.set(sleutel(it.x, it.y, it.z), o);
    if (it.t === "munt") this.munten.add(o);
    if (plop) { o.scale.setScalar(0.4); this.nieuw.set(o, 0); }
  }

  private haalWeg(k: string) {
    const m = this.meshes.get(k);
    if (m) { this.scene.remove(m); ruimOp(m); this.meshes.delete(k); this.nieuw.delete(m); this.munten.delete(m); }
    this.items = this.items.filter((i) => sleutel(i.x, i.y, i.z) !== k);
  }

  private plaats(x: number, y: number, z: number) {
    const gr = this.gereedschap;
    if (gr === "weg") return;
    if (Math.abs(x) > RAND || Math.abs(z) > RAND) { this.cb.melding("rand"); return; }
    if (y < 0 || y >= HOOGTE) { this.cb.melding("hoog"); return; }
    const k = sleutel(x, y, z);
    if (this.items.some((i) => sleutel(i.x, i.y, i.z) === k)) return;
    if (this.items.length >= MAX) { this.cb.melding("vol"); return; }
    this.bewaarStap();
    if (EEN.includes(gr.t)) for (const i of this.items.filter((i) => i.t === gr.t)) this.haalWeg(sleutel(i.x, i.y, i.z));
    const it: Bouwsel = gr.t === "blok" ? { t: "blok", x, y, z, k: gr.k ?? 0 } : { t: gr.t, x, y, z };
    this.items.push(it);
    this.voegMeshToe(it, true);
    this.cb.melding("neer");
    this.cb.verander(this.lijst(), true);
  }

  private wegOp(k: string) {
    if (!this.items.some((i) => sleutel(i.x, i.y, i.z) === k)) return;
    this.bewaarStap();
    this.haalWeg(k);
    this.cb.melding("weg");
    this.cb.verander(this.lijst(), true);
  }

  // Waar tikte het kind? Op het gras, of op (de zijkant van) een blok.
  private tik(px: number, py: number) {
    const r = this.doek.getBoundingClientRect();
    const ndc = new THREE.Vector2(((px - r.left) / r.width) * 2 - 1, -((py - r.top) / r.height) * 2 + 1);
    this.raak.setFromCamera(ndc, this.camera);
    const weg = this.gereedschap === "weg";
    const doelen: THREE.Object3D[] = [this.vloer];
    for (const [k, m] of this.meshes) {
      const it = this.items.find((i) => sleutel(i.x, i.y, i.z) === k);
      if (it && (weg || VAST.includes(it.t))) doelen.push(m);
    }
    const hits = this.raak.intersectObjects(doelen, true);
    if (!hits.length) return;
    const h = hits[0];
    let o: THREE.Object3D | null = h.object;
    while (o && !o.userData.sleutel && o !== this.vloer) o = o.parent;
    if (!o || o === this.vloer) {
      if (weg) return;
      this.plaats(Math.round(h.point.x / C), 0, Math.round(h.point.z / C));
      return;
    }
    const k = o.userData.sleutel as string;
    if (weg) { this.wegOp(k); return; }
    const [x, y, z] = k.split(",").map(Number);
    // welke kant van het blok? Daar komt het nieuwe ding.
    const n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
    if (ay >= ax && ay >= az) this.plaats(x, y + Math.sign(n.y), z);
    else if (ax >= az) this.plaats(x + Math.sign(n.x), y, z);
    else this.plaats(x, y, z + Math.sign(n.z));
  }

  // ---------- vingers en muis ----------
  private neer = (e: PointerEvent) => {
    this.doek.setPointerCapture(e.pointerId);
    this.vingers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() });
    if (this.vingers.size === 1) this.gesleept = false;
    if (this.vingers.size === 2) { this.knijp = this.vingerAfstand(); this.gesleept = true; }
  };

  private schuif = (e: PointerEvent) => {
    const v = this.vingers.get(e.pointerId);
    if (!v) return;
    const dx = e.clientX - v.x, dy = e.clientY - v.y;
    if (Math.hypot(e.clientX - v.sx, e.clientY - v.sy) > 10) this.gesleept = true;
    if (this.vingers.size === 1 && this.gesleept) {
      this.yaw -= dx * 0.008;
      this.pitch = Math.min(1.35, Math.max(0.25, this.pitch + dy * 0.006));
    } else if (this.vingers.size === 2) {
      // twee vingers: knijpen = zoomen, samen schuiven = verplaatsen
      const oud = this.vingerAfstand();
      v.x = e.clientX; v.y = e.clientY;
      const nu = this.vingerAfstand();
      if (oud > 0 && nu > 0) this.zoom(oud / nu);
      const f = this.afstand / 900;
      const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw), vx = -Math.sin(this.yaw), vz = -Math.cos(this.yaw);
      this.doel.x -= (rx * dx - vx * dy) * f / 2; this.doel.z -= (rz * dx - vz * dy) * f / 2;
      const m = RAND * C;
      this.doel.x = Math.max(-m, Math.min(m, this.doel.x)); this.doel.z = Math.max(-m, Math.min(m, this.doel.z));
      return;
    }
    v.x = e.clientX; v.y = e.clientY;
  };

  private los = (e: PointerEvent) => {
    const v = this.vingers.get(e.pointerId);
    this.vingers.delete(e.pointerId);
    if (!v || e.type === "pointercancel") return;
    if (!this.gesleept && this.vingers.size === 0 && performance.now() - v.t < 600) this.tik(e.clientX, e.clientY);
  };

  private wiel = (e: WheelEvent) => { e.preventDefault(); this.zoom(e.deltaY > 0 ? 1.1 : 0.9); };

  private vingerAfstand() {
    const [a, b] = [...this.vingers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }

  // ---------- tekenen ----------
  private stap(dt: number) {
    this.klok += dt;
    for (const [o, t] of this.nieuw) {
      const nt = t + dt; const s = Math.min(1, 0.4 + nt * 5);
      o.scale.setScalar(s + Math.sin(Math.min(1, nt * 4) * Math.PI) * 0.12);
      if (nt > 0.3) { o.scale.setScalar(1); this.nieuw.delete(o); } else this.nieuw.set(o, nt);
    }
    for (const m of this.munten) m.rotation.y = this.klok * 2;
    const cam = new THREE.Vector3(
      this.doel.x + Math.sin(this.yaw) * Math.cos(this.pitch) * this.afstand,
      this.doel.y + Math.sin(this.pitch) * this.afstand,
      this.doel.z + Math.cos(this.yaw) * Math.cos(this.pitch) * this.afstand,
    );
    this.camera.position.copy(cam);
    this.camera.lookAt(this.doel);
  }

  private pas() {
    const r = this.doek.getBoundingClientRect();
    if (!r.width || !r.height) return;
    this.renderer.setSize(r.width, r.height, false);
    this.camera.aspect = r.width / r.height;
    this.camera.fov = r.width < r.height ? 62 : 50;
    this.camera.updateProjectionMatrix();
  }
}
