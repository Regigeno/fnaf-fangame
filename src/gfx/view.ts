import * as THREE from 'three';
import { CAMS, type Cam, type Killer, type Sim } from '../game/sim';
import { DameGossamer, MotherTallow, Snuffer, Taper, Wick, type Character, type Pose } from './characters';
import { NameCandle, buildRooms, type Room, type Spot } from './rooms';
import { Office, sheet, type OfficeControl } from './office';
import { Post } from './post';

export type Mode = 'title' | 'office' | 'feed' | 'scare' | 'ending' | 'black';

const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const ramp = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

const TALLOW_POSE: Record<string, Pose> = {
  stage: { armP: [-0.55, 0, 0.12], armN: [-0.55, 0, -0.12], armPFore: [-1.15, 0, -0.75], armNFore: [-1.15, 0, 0.75], head: [0.06, 0, 0] },
  dining: { body: [0.16, 0, 0], armP: [-0.9, 0, 0.35], armN: [-0.75, 0, -0.3], armPFore: [-0.35, 0, 0], armNFore: [-0.5, 0, 0], head: [0, 0, 0.22] },
  vats: { armP: [0, 0, 0.08], armN: [-0.4, 0, -0.1], armNFore: [-1.6, 0, 0.3], head: [0, 0, -0.3] },
  wardrobe: { armP: [-1.1, 0, 0.2], armPFore: [-1.35, 0, -0.4], armN: [0, 0, -0.08], head: [0.05, 0, 0.42] },
  east: { armP: [0.05, 0, 0.1], armN: [0.05, 0, -0.1], head: [0.1, 0, -0.14] },
  doorR: { body: [0.1, 0, 0], armP: [-1.25, 0, 0.5], armPFore: [-0.5, 0, 0], armN: [0, 0, -0.1], head: [0, 0, 0.35] },
};
const SNUFF_IDLE: Pose = { armP: [0, 0, 0.1], armN: [0, 0, -0.1], armPFore: [-0.2, 0, 0], armNFore: [-0.2, 0, 0], head: [-0.12, 0, 0] };
const SNUFF_DOOR: Pose = { body: [0.12, 0, 0], armP: [-1.3, 0, 0.4], armPFore: [-0.3, 0, 0], armN: [0, 0, -0.1], head: [-0.2, 0, 0.1] };
const MOTH_CRAWL: Pose = {
  armP: [-2.2, 0, 0.8], armN: [-2.4, 0, -0.8], armPFore: [-0.9, 0, 0], armNFore: [-0.6, 0, 0],
  armPLow: [-0.7, 0, 1.2], armNLow: [-0.9, 0, -1.2], armPLowFore: [-0.9, 0, 0], armNLowFore: [-0.8, 0, 0], head: [-0.75, 0, 0],
};
const MOTH_HANG: Pose = {
  armP: [-1.1, 0, 0.9], armN: [-1.1, 0, -0.9], armPFore: [-1.2, 0, 0], armNFore: [-1.2, 0, 0],
  armPLow: [-0.4, 0, 0.8], armNLow: [-0.4, 0, -0.8], armPLowFore: [-1.6, 0, 0], armNLowFore: [-1.6, 0, 0],
};
const WICK_PEEK: Pose = { armP: [-1.7, 0, 0.35], armN: [-1.7, 0, -0.35], armPFore: [-0.9, 0, 0], armNFore: [-0.9, 0, 0], head: [0, 0, 0.12] };
const WICK_STAND: Pose = { armP: [0, 0, 0.12], armN: [-2.7, 0, -0.3], armNFore: [-0.3, 0, 0], head: [0, 0, -0.32] };

export class View {
  readonly gl: THREE.WebGLRenderer;
  readonly post: Post;
  office!: Office;
  rooms!: Record<Cam, Room>;
  tallow!: MotherTallow;
  wick!: Wick;
  moth!: DameGossamer;
  snuff!: Snuffer;
  taper!: Taper;
  private cast: Character[] = [];
  private dustSheet!: THREE.Group;

  mode: Mode = 'title';
  /** Extra picture trouble on the feed, decays on its own. */
  static = 0;
  tear = 0;
  fade = 0;
  flash = 0;
  /** Turns the scare's strobing and heavy shake down. */
  calm = false;
  /** Harmless visitor: a camera to sit in front of, or 'office'. */
  ghost: Cam | 'office' | null = null;
  scareTime = 0;
  scareWho: Killer = 'tallow';
  endingLit = 0;
  titleGlitch = 0;

  private readonly ray = new THREE.Raycaster();
  private readonly titleCam = new THREE.PerspectiveCamera(32, 16 / 9, 0.9, 40);
  private readonly endCam = new THREE.PerspectiveCamera(46, 16 / 9, 0.05, 40);
  private readonly endGroup = new THREE.Group();
  private readonly endFlames: NameCandle[] = [];
  private lastFeed: Cam | null = null;
  private scale = 1;
  private slow = 0;
  private fast = 0;
  private readonly tmp = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.gl.toneMapping = THREE.NoToneMapping;
    this.gl.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.post = new Post(this.gl);
    this.resize();
  }

  resize(): void {
    const w = window.innerWidth, h = window.innerHeight;
    this.gl.setPixelRatio(1);
    this.gl.setSize(w, h);
    const px = Math.min(window.devicePixelRatio || 1, 1.5) * this.scale;
    this.post.setSize(w * px, h * px);
    for (const c of [this.titleCam, this.endCam, this.office?.camera, ...CAMS.map((k) => this.rooms?.[k].camera)]) {
      if (!c) continue;
      c.aspect = w / h;
      c.updateProjectionMatrix();
    }
  }

  /** Trades resolution for frame rate on weak GPUs, and gives it back when there is headroom. */
  private adapt(dt: number): void {
    if (document.hidden) return;
    this.slow = dt > 1 / 42 ? this.slow + dt : Math.max(0, this.slow - dt * 2);
    this.fast = dt < 1 / 57 ? this.fast + dt : 0;
    if (this.slow > 1.2 && this.scale > 0.45) {
      this.scale = Math.max(0.45, this.scale * 0.8);
      this.slow = this.fast = 0;
      this.resize();
    } else if (this.fast > 12 && this.scale < 1) {
      this.scale = Math.min(1, this.scale * 1.15);
      this.fast = 0;
      this.resize();
    }
  }

  async load(progress: (p: number, label: string) => void): Promise<void> {
    const steps = 6 + CAMS.length * 2;
    let n = 0;
    const step = async (label: string) => {
      progress(++n / steps, label);
      await new Promise((r) => setTimeout(r, 0));
    };
    await step('Rendering tallow');
    this.tallow = new MotherTallow();
    await step('Striking matches');
    this.wick = new Wick();
    await step('Opening the flue');
    this.moth = new DameGossamer();
    await step('Hanging the bell');
    this.snuff = new Snuffer();
    this.taper = new Taper();
    this.cast = [this.tallow, this.wick, this.moth, this.snuff, this.taper];
    this.dustSheet = sheet();
    await step('Setting the tables');
    const gen = buildRooms(this.tallow.face.geometry);
    for (let r = gen.next(); ; r = gen.next()) {
      if (r.done) {
        this.rooms = r.value;
        break;
      }
      await step('Raising the curtain');
    }
    this.office = new Office();
    this.buildEnding();
    this.resize();
    this.post.setSize(160, 90);

    // Draw everything once so no shader or texture is first compiled mid-scare.
    await step('Lighting the house');
    for (const c of CAMS) {
      const room = this.rooms[c];
      for (const ch of this.cast) room.scene.add(ch.root);
      room.update(0, 0.016, false);
      this.post.render(room.scene, room.camera);
      await step('Lighting the house');
    }
    for (const ch of this.cast) this.office.scene.add(ch.root);
    this.office.update(0, 0.016);
    this.post.render(this.office.scene, this.office.camera);
    for (const ch of this.cast) ch.root.removeFromParent();
    this.resize();
  }

  private buildEnding(): void {
    const colors = ['#c65b4a', '#d9b85e', '#6f8f7a', '#8a7db0', '#b7694f'];
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group();
      const body = this.taper.root.clone(true);
      body.scale.setScalar(0.62);
      g.add(body);
      const f = new NameCandle(colors[i]!);
      f.position.set(0.02, 0.58, 0);
      f.scale.setScalar(0.45);
      this.endFlames.push(f);
      g.add(f);
      g.position.set(-1.2 + i * 0.6, 0.34, 0.82);
      g.rotation.y = i === 2 ? 0 : (2 - i) * 0.12;
      this.endGroup.add(g);
    }
    this.endGroup.position.set(0.9, 0, -1.2);
    this.endGroup.rotation.y = 0.12;
  }

  // ---- picking --------------------------------------------------------------

  pickOffice(x: number, y: number): OfficeControl | null {
    const p = this.post.undistort(new THREE.Vector2(x, y));
    this.ray.setFromCamera(p, this.office.camera);
    const hit = this.ray.intersectObjects(this.office.controls, true)[0];
    return (hit?.object.userData.control as OfficeControl) ?? null;
  }

  pickCandle(cam: Cam, x: number, y: number): boolean {
    const c = this.rooms[cam].nameCandle;
    if (!c) return false;
    const p = this.post.undistort(new THREE.Vector2(x, y));
    this.ray.setFromCamera(p, this.rooms[cam].camera);
    return this.ray.intersectObject(c.hit, false).length > 0;
  }

  // ---- staging --------------------------------------------------------------

  private put(ch: Character, scene: THREE.Object3D, spot: Spot, yaw = spot.yaw): void {
    if (ch.root.parent !== scene) scene.add(ch.root);
    ch.root.position.set(...spot.at);
    ch.root.rotation.set(0, yaw, 0);
    ch.root.visible = true;
  }

  private clearCast(): void {
    for (const c of this.cast) c.root.removeFromParent();
    this.dustSheet.removeFromParent();
  }

  private lightAt(light: THREE.PointLight, anchor: THREE.Object3D, power: number, color = '#ff9a3d'): void {
    anchor.updateWorldMatrix(true, false);
    light.position.setFromMatrixPosition(anchor.matrixWorld);
    light.color.set(color);
    light.intensity = power;
  }

  private stageRoom(cam: Cam, sim: Sim, dt: number): void {
    const room = this.rooms[cam];
    const fresh = this.lastFeed !== cam;
    this.lastFeed = cam;
    this.clearCast();
    room.charLight.intensity = 0;
    const eye = room.camera.getWorldPosition(this.tmp.clone());

    if (sim.tallow.node === cam && room.spots.tallow) {
      const t = this.tallow;
      const spot = room.spots.tallow;
      const near = cam === 'east' ? { at: [spot.at[0], 0, spot.at[2] + sim.hour * 0.32] as [number, number, number], yaw: spot.yaw } : spot;
      this.put(t, room.scene, near);
      t.pose(TALLOW_POSE[cam] ?? {});
      t.setJaw(cam === 'east' ? 0.12 + 0.05 * sim.hour : 0);
      t.setNeck(cam === 'east' ? sim.hour * 0.08 : 0);
      t.setMelt(clamp(sim.hour * 0.13 + sim.tallow.melt * 0.7, 0, 1.15));
      t.setCrown(1);
      t.setEyeGlow(0.25);
      // She is only ever seen already looking at you.
      t.lookAt(cam === 'stage' && sim.t < 12 ? null : eye, true);
      t.update(dt);
      this.lightAt(room.charLight, t.lightAnchor, 1.1 * t.crownLight);
    }

    const w = sim.wick;
    if (cam === 'nursery' && w.running < 0) {
      const spot = [room.spots.wick0, room.spots.wick1, room.spots.wick2, room.spots.wick2][w.stage]!;
      this.put(this.wick, room.scene, { at: [spot.at[0], [-0.72, -0.4, 0, 0][w.stage]!, spot.at[2]], yaw: spot.yaw });
      this.wick.pose(w.stage === 2 ? WICK_STAND : WICK_PEEK);
      const hot = this.rooms.nursery.flood.intensity > 1 || (sim.monitor && w.glance <= 0);
      this.wick.tremble = hot ? 1 : w.stage * 0.12;
      this.wick.setFire(clamp((w.heat - 82) / 18, 0, 1) * 0.35);
      this.wick.setEyeGlow(0.12 + 0.2 * w.stage);
      this.wick.lookAt(eye, fresh);
      this.wick.update(dt);
    } else if (cam === 'west' && w.running >= 0) {
      const p = 1 - w.running / w.runLength;
      const z = lerp(-6, 5.4, Math.pow(p, 1.15));
      this.put(this.wick, room.scene, { at: [Math.sin(p * 9) * 0.22, 0, z], yaw: 0 });
      this.wick.run(p * 42);
      this.wick.setFire(1);
      this.wick.setEyeGlow(0.9);
      this.wick.lookAt(eye, true);
      this.wick.update(dt);
      this.lightAt(room.charLight, this.wick.lightAnchor, 9, '#ff7a22');
    }

    if (sim.mothPresent(cam)) {
      const m = this.moth;
      if (cam === 'stage') {
        this.put(m, room.scene, room.spots.moth!);
        m.pose({ armP: [-0.3, 0, 0.9], armN: [-0.3, 0, -0.9], armPFore: [-0.7, 0, 0], armNFore: [-0.7, 0, 0], armPLow: [-0.2, 0, 0.6], armNLow: [-0.2, 0, -0.6] });
        m.spread = 0.85;
        m.flutter = 0;
        m.setEyeGlow(0.12);
        m.lookAt(null);
      } else {
        const l = sim.moth.light;
        const spot = l < 45 ? room.spots.moth! : l < 74 ? room.spots.moth1! : room.spots.moth2!;
        this.put(m, room.scene, spot);
        m.root.rotation.x = 1.0;
        m.pose(MOTH_CRAWL);
        m.spread = 0.05;
        m.flutter = l > 74 ? 0.35 : 0.08;
        m.setEyeGlow(0.55);
        m.lookAt(eye, fresh);
      }
      m.update(dt);
    }

    if (sim.snuff.node === cam && room.spots.snuff) {
      if (!sim.snuff.awake) {
        room.scene.add(this.dustSheet);
        this.dustSheet.position.set(...room.spots.snuff.at);
      } else {
        this.put(this.snuff, room.scene, room.spots.snuff);
        this.snuff.pose(SNUFF_IDLE);
        this.snuff.setEyeGlow(0.9);
        this.snuff.lookAt(eye, true);
        this.snuff.update(dt);
      }
    }

    if (this.ghost === cam && room.spots.taper) {
      this.put(this.taper, room.scene, room.spots.taper);
      this.taper.update(dt);
    }
    const dark = sim.snuff.awake && sim.snuff.node === cam;
    room.dim += ((dark ? 0.03 : 1) - room.dim) * (1 - Math.exp(-dt * 7));
  }

  private stageOffice(sim: Sim, dt: number): void {
    const o = this.office;
    this.lastFeed = null;
    this.clearCast();
    o.charLight.intensity = 0;
    const eye = o.camera.getWorldPosition(this.tmp.clone());

    if (sim.tallow.node === 'doorR') {
      const t = this.tallow;
      const black = sim.phase === 'blackout';
      this.put(t, o.scene, o.spots.doorR);
      if (black) t.root.position.x -= 0.28;
      t.pose(TALLOW_POSE.doorR!);
      t.setJaw(black ? 0.15 + 0.1 * Math.sin(sim.t * 2.4) : 0.1);
      t.setNeck(0.35);
      t.setMelt(clamp(0.2 + sim.hour * 0.16, 0, 1.1));
      t.setCrown(black && sim.blackout.stage === 1 ? 0.65 + 0.35 * Math.sin(sim.t * 2.4) ** 2 : 0);
      t.setEyeGlow(black && sim.blackout.stage >= 2 ? 0 : 0.5);
      t.lookAt(eye, true);
      t.update(dt);
      this.lightAt(o.charLight, t.lightAnchor, 1.6 * t.crownLight);
    }
    if (sim.snuffAtDoor) {
      const side = sim.snuff.node === 'doorL' ? 'doorL' : 'doorR';
      const spot = o.spots[side];
      const both = side === 'doorR' && sim.tallow.node === 'doorR';
      this.put(this.snuff, o.scene, { at: [spot.at[0] + (both ? 0.9 : 0), 0, spot.at[2] - (both ? 0.35 : 0)], yaw: spot.yaw });
      this.snuff.pose(SNUFF_DOOR);
      this.snuff.setEyeGlow(0.85);
      this.snuff.lookAt(eye, true);
      this.snuff.update(dt);
    }
    if (sim.wick.running >= 0 && sim.wick.running < 1) {
      const p = 1 - sim.wick.running;
      const spot = o.spots.doorL;
      this.put(this.wick, o.scene, { at: [spot.at[0] - 2.1 * (1 - p), 0, spot.at[2]], yaw: Math.PI / 2 });
      this.wick.run(p * 14);
      this.wick.setFire(1);
      this.wick.setEyeGlow(1);
      this.wick.lookAt(eye, true);
      this.wick.update(dt);
      this.lightAt(o.charLight, this.wick.lightAnchor, 8, '#ff7a22');
    }
    if (sim.moth.atHatch) {
      const m = this.moth;
      const near = clamp(1 - sim.moth.limit / 9, 0, 1);
      const curious = clamp(sim.moth.dark / 3, 0, 1);
      this.put(m, o.scene, o.spots.hatch);
      m.root.position.y = 3.42 - 0.42 * near - 0.35 * Math.sin(curious * Math.PI);
      m.root.rotation.z = Math.PI + Math.sin(sim.t * 0.8) * 0.05;
      m.pose(MOTH_HANG);
      m.spread = 0.12;
      m.flutter = 0.5;
      m.setEyeGlow(0.85);
      m.lookAt(null);
      m.update(dt);
    }
    if (this.ghost === 'office') {
      this.put(this.taper, o.scene, { at: [-2.5, 0.36, -0.42], yaw: 1.0 });
      this.taper.root.scale.setScalar(0.8);
      this.taper.update(dt);
    } else {
      this.taper.root.scale.setScalar(1);
    }
  }

  startScare(who: Killer): void {
    this.mode = 'scare';
    this.scareWho = who;
    this.scareTime = 0;
    this.fade = 0;
    this.clearCast();
  }

  /** Each scare is played out in camera space, right against the lens. */
  private stageScare(dt: number): void {
    const o = this.office, T = this.scareTime;
    this.clearCast();
    o.state.lean = 0;
    o.state.yaw *= 0.8;
    o.state.pitch *= 0.8;
    o.state.lamp = false;
    o.state.hall = { L: false, R: false };
    const cam = o.camera;
    const at = (ch: Character, x: number, y: number, z: number) => {
      cam.add(ch.root);
      ch.root.position.set(x, y, z);
      ch.root.rotation.set(0, 0, 0);
      ch.root.visible = true;
      ch.lookAt(null);
    };
    const light = (x: number, y: number, z: number, power: number, color: string) => {
      o.charLight.position.set(x, y, z).applyMatrix4(cam.matrixWorld);
      o.charLight.color.set(color);
      o.charLight.intensity = power;
    };
    const jolt = this.calm ? 0.35 : 1;
    const strobe = this.calm ? 1 : 0.55 + 0.45 * +(Math.sin(T * 74) > -0.2);

    if (this.scareWho === 'tallow') {
      const t = this.tallow;
      const rise = ramp(0, 0.22, T), lunge = ramp(0.16, 0.5, T);
      at(t, Math.sin(T * 50) * 0.012, -2.5 + rise * 0.42 + lunge * 0.03, -1.7 + lunge * 0.76);
      t.pose({ body: [0.12 * lunge, 0, 0], armP: [-1.75, 0, 0.55 - lunge * 0.4], armN: [-1.75, 0, -0.55 + lunge * 0.4], armPFore: [-0.35, 0, 0], armNFore: [-0.35, 0, 0], head: [-0.08, 0, 0.16 * Math.sin(T * 33) * jolt] });
      t.setJaw(ramp(0.12, 0.42, T) * 1.35);
      t.setNeck(1);
      t.setMelt(1.15);
      t.setCrown(1);
      t.setEyeGlow(0.7);
      t.tremble = 1.4 * jolt;
      t.update(dt);
      light(0.12, -0.3, -0.12, 1.5 * strobe, '#ffb060');
      o.shake = 0.9 * jolt;
    } else if (this.scareWho === 'wick') {
      const w = this.wick;
      const run = ramp(0, 0.34, T), leap = ramp(0.28, 0.52, T);
      at(w, -0.75 * (1 - run) + Math.sin(T * 45) * 0.014, -1.25 + leap * 0.17, -2.1 + run * 1.1 + leap * 0.5);
      w.run(T * 30);
      w.pose({ armP: [-2.0, 0, 0.35], armN: [-2.0, 0, -0.35], armPFore: [-0.3, 0, 0], armNFore: [-0.3, 0, 0], head: [-0.05, 0, Math.sin(T * 40) * 0.3 * jolt] }, leap);
      w.setFire(1.15);
      w.setEyeGlow(0.12);
      w.tremble = 2 * jolt;
      w.update(dt);
      light(0, -0.22, -0.25, 2.2 * strobe, '#ff8a35');
      o.shake = 0.95 * jolt;
    } else if (this.scareWho === 'moth') {
      const m = this.moth;
      const drop = ramp(0, 0.2, T), close = ramp(0.2, 0.55, T);
      at(m, Math.sin(T * 38) * 0.01, 1.5 - drop * 1.14, -1.0 + close * 0.48);
      m.root.rotation.z = Math.PI + Math.sin(T * 29) * 0.07 * jolt;
      m.pose({ armP: [-1.5, 0, 0.7 - close * 0.5], armN: [-1.5, 0, -0.7 + close * 0.5], armPFore: [-0.5, 0, 0], armNFore: [-0.5, 0, 0], armPLow: [-1.4, 0, 0.9], armNLow: [-1.4, 0, -0.9], armPLowFore: [-0.8, 0, 0], armNLowFore: [-0.8, 0, 0], head: [0.06 * Math.sin(T * 44), 0, 0] });
      m.spread = ramp(0.05, 0.3, T) * 1.05;
      m.flutter = 1.2 * jolt;
      m.setEyeGlow(0.6);
      m.update(dt);
      light(0.12, -0.2, -0.18, 1.8 * strobe, '#ffdcb0');
      o.shake = 0.8 * jolt;
    } else {
      // The Snuffer: two points in the dark, then the bell comes down over the camera.
      const s = this.snuff;
      const near = ramp(0.1, 0.75, T), over = ramp(0.75, 1.0, T);
      at(s, 0, lerp(-1.86, -1.93, over), lerp(-2.8, -1.3, near) + over * 0.92);
      s.pose({ head: [lerp(-0.1, -1.42, ramp(0.6, 0.92, T)), 0, over * Math.sin(T * 34) * 0.12 * jolt], armP: [-1.6 * near, 0, 0.3], armN: [-1.6 * near, 0, -0.3] });
      s.eyeTilt = 1.42 * ramp(0.6, 0.92, T);
      s.setEyeGlow(1 - over * 0.8);
      s.tremble = over * jolt;
      s.update(dt);
      light(0, -0.12, 0.12, ramp(0.55, 0.9, T) * 2.6 * strobe, '#ffcf80');
      o.state.candle = Math.max(0, 1 - T * 6);
      o.shake = over * 0.7 * jolt;
    }
    if (this.scareWho !== 'snuff') this.flash = this.calm ? 0 : Math.max(0, 0.35 - T * 2.2);
    const end = this.scareWho === 'snuff' ? 1.75 : 1.35;
    this.fade = T > end ? 1 : 0;
  }

  get scareDone(): boolean {
    return this.scareTime > 1.9;
  }

  // ---- frame ----------------------------------------------------------------

  render(t: number, dt: number, sim: Sim | null): void {
    this.adapt(dt);
    const u = this.post.u;
    u.uTime.value = t % 1000;
    this.static = Math.max(0, this.static - dt * 2.6);
    this.tear = Math.max(0, this.tear - dt * 1.5);
    u.uFeed.value = this.mode === 'feed' ? 1 : 0;
    u.uFade.value = this.fade;
    u.uFlash.value.setRGB(this.flash, this.flash * 0.72, this.flash * 0.4);
    this.flash = Math.max(0, this.flash - dt * 2);
    u.uVignette.value = 0.85;
    u.uAberr.value = this.mode === 'scare' ? 0.02 : 0;
    u.uBarrel.value = this.mode === 'feed' ? 0.2 : 0.08;
    u.uExposure.value = 1.2;

    if (this.mode === 'black') {
      u.uFade.value = 1;
      return void this.post.render(this.office.scene, this.office.camera);
    }

    if (this.mode === 'feed' && sim) {
      const room = this.rooms[sim.cam];
      room.update(t, dt, sim.flood);
      this.stageRoom(sim.cam, sim, dt);
      const dark = sim.snuff.awake && sim.snuff.node === sim.cam;
      u.uStatic.value = clamp(0.02 + this.static * 0.9 + (dark ? 0.1 : 0) + (sim.cam === 'flue' ? 0.05 : 0), 0, 0.95);
      u.uTear.value = this.tear + (dark ? 0.25 : 0);
      u.uExposure.value = 1.75;
      this.post.render(room.scene, room.camera);
      return;
    }

    if (this.mode === 'title') {
      this.stageTitle(t, dt);
      return;
    }
    if (this.mode === 'ending') {
      this.stageEnding(t, dt);
      return;
    }

    if (this.mode === 'scare') {
      this.scareTime += dt;
      this.office.update(t, dt);
      this.office.camera.updateMatrixWorld(true);
      this.stageScare(dt);
      u.uFade.value = this.fade;
    } else if (sim) {
      this.office.update(t, dt);
      this.stageOffice(sim, dt);
      u.uExposure.value = this.office.state.lamp ? 1.35 : 1.7;
    }
    this.post.render(this.office.scene, this.office.camera);
  }

  private stageTitle(t: number, dt: number): void {
    const room = this.rooms.stage;
    this.clearCast();
    this.lastFeed = null;
    room.dim = 0.2 + 0.03 * Math.sin(t * 3);
    room.update(t, dt, false);
    const w = innerWidth / innerHeight;
    // On narrow screens she stands centre; on wide ones, right of the menu.
    const side = w > 1.2 ? -0.62 : 0;
    this.titleCam.position.set(side * 0.55 + Math.sin(t * 0.13) * 0.06, 2.2 + Math.sin(t * 0.21) * 0.03, 0.25);
    this.titleCam.lookAt(side + 0.02, 2.36, -2.5);
    this.titleGlitch = Math.max(0, this.titleGlitch - dt);
    const g = this.titleGlitch > 0;
    const m = this.tallow;
    this.put(m, room.scene, { at: [0, 0.55, -2.3], yaw: side * 0.3 });
    m.pose({ ...TALLOW_POSE.stage, head: [0.05, 0, g ? 0.4 : 0.05 * Math.sin(t * 0.3)] });
    m.setJaw(g ? 1.1 : 0);
    m.setNeck(g ? 0.4 : 0);
    m.setMelt(g ? 1.2 : 0.25 + 0.2 * Math.sin(t * 0.09));
    m.setCrown(1);
    m.setEyeGlow(g ? 1 : 0.2);
    m.tremble = g ? 1.5 : 0;
    m.lookAt(this.titleCam.position, g);
    m.update(dt);
    this.lightAt(room.charLight, m.lightAnchor, 1.0 * m.crownLight);
    this.put(this.moth, room.scene, { at: [1.5, 2.5, -3.6], yaw: -0.2 });
    this.moth.spread = 0.8;
    this.moth.flutter = 0;
    this.moth.setEyeGlow(0.2);
    this.moth.pose(MOTH_HANG);
    this.moth.update(dt);
    this.post.u.uExposure.value = 1.05;
    this.post.u.uAberr.value = g ? 0.02 : 0;
    this.post.render(room.scene, this.titleCam);
  }

  private stageEnding(t: number, dt: number): void {
    const room = this.rooms.dining;
    this.clearCast();
    this.lastFeed = null;
    if (this.endGroup.parent !== room.scene) room.scene.add(this.endGroup);
    room.dim = this.endingLit ? 0.8 : 0.35;
    room.update(t, dt, false);
    this.endFlames.forEach((f, i) => {
      f.lit = this.endingLit > i;
      f.update(t);
    });
    for (const g of this.endGroup.children) g.visible = this.endingLit > 0;
    const m = this.tallow;
    if (this.endingLit) {
      this.put(m, room.scene, { at: [0.95, 0, -2.5], yaw: 0.05 });
      m.pose({ armP: [-0.3, 0, 0.6], armN: [-0.3, 0, -0.6], armPFore: [-0.5, 0, 0], armNFore: [-0.5, 0, 0], head: [0.42, 0, 0] });
      m.setJaw(0);
      m.setNeck(0);
      m.setMelt(0);
      m.setCrown(1);
      m.setEyeGlow(0);
      m.tremble = 0;
      m.lookAt(null);
      m.update(dt);
      this.lightAt(room.charLight, m.lightAnchor, 0.8 + this.endingLit * 0.12);
    } else {
      room.charLight.intensity = 0;
    }
    this.endCam.position.set(0.8 + Math.sin(t * 0.1) * 0.25, 1.75, 2.5);
    this.endCam.lookAt(0.9, 1.05, -1.2);
    this.post.u.uExposure.value = 1.15;
    this.post.render(room.scene, this.endCam);
  }

  /** Clears everything a finished night leaves behind. */
  reset(): void {
    this.clearCast();
    this.endGroup.removeFromParent();
    for (const ch of this.cast) ch.tremble = 0;
    this.wick.setFire(0);
    this.snuff.eyeTilt = 0;
    this.ghost = null;
    this.fade = this.flash = this.static = this.tear = 0;
    this.endingLit = 0;
    for (const c of CAMS) {
      this.rooms[c].dim = 1;
      const n = this.rooms[c].nameCandle;
      if (n) n.lit = false;
    }
    this.office.shake = 0;
    this.office.setPoster('tallow');
  }
}
