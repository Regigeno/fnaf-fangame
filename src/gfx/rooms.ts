import * as THREE from 'three';
import type { Cam } from '../game/sim';
import { CAMS } from '../game/sim';
import * as tex from './textures';
import {
  Flame, additive, ball, box, candle, chain, chair, curtain, cyl, framed, mapped, mats, mesh, plane,
  pleated, poster, roundTable, std, tube,
} from './kit';

/** Where a character stands in a room: position and heading (radians, 0 faces +Z). */
export interface Spot {
  at: [number, number, number];
  yaw: number;
}

interface Practical {
  light: THREE.SpotLight | THREE.PointLight;
  base: number;
  flicker: number;
}

/** Drifting dust, lit additively so it only reads against darkness. */
export class Dust extends THREE.Points {
  constructor(n: number, private readonly size: [number, number, number], color = '#ffcf90', opacity = 0.35) {
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = (Math.random() - (k === 1 ? 0 : 0.5)) * size[k]!;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    super(geo, new THREE.PointsMaterial({ map: tex.glowTexture(), size: 0.022, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    this.frustumCulled = false;
  }

  update(t: number, dt: number): void {
    const p = this.geometry.getAttribute('position') as THREE.BufferAttribute;
    const [w, h, d] = this.size;
    for (let i = 0; i < p.count; i++) {
      let y = p.getY(i) - dt * (0.02 + (i % 7) * 0.004);
      if (y < 0) y = h;
      p.setXYZ(i, THREE.MathUtils.clamp(p.getX(i) + Math.sin(t * 0.4 + i) * dt * 0.05, -w / 2, w / 2), y, THREE.MathUtils.clamp(p.getZ(i) + Math.cos(t * 0.31 + i * 2) * dt * 0.05, -d / 2, d / 2));
    }
    p.needsUpdate = true;
  }
}

/** One of the little name candles hidden around the theatre. */
export class NameCandle extends THREE.Group {
  readonly hit: THREE.Mesh;
  private readonly flame: Flame;
  private readonly halo: THREE.Sprite;
  lit = false;

  constructor(color: string) {
    super();
    const c = candle(0.15, 0.021, false, color);
    this.add(c.group);
    this.flame = new Flame(0.11);
    this.flame.position.y = 0.165;
    this.halo = new THREE.Sprite(additive(tex.glowTexture(), '#ffb45a', 0.5));
    this.halo.scale.setScalar(1.3);
    this.halo.position.y = 0.2;
    this.halo.visible = false;
    this.add(this.flame, this.halo);
    this.hit = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
    this.hit.position.y = 0.1;
    this.add(this.hit);
    this.flame.update(0, 0);
  }

  update(t: number): void {
    this.flame.update(t, this.lit ? 1 : 0);
    this.halo.visible = this.lit;
  }
}

export class Room {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(54, 16 / 9, 0.05, 40);
  readonly flood: THREE.SpotLight;
  readonly charLight = new THREE.PointLight('#ff9a3d', 0, 7, 1.6);
  readonly spots: Partial<Record<'tallow' | 'wick0' | 'wick1' | 'wick2' | 'moth' | 'moth1' | 'moth2' | 'snuff' | 'taper', Spot>> = {};
  nameCandle: NameCandle | null = null;
  /** Rooms the Snuffer stands in go dark. 1 is normal. */
  dim = 1;
  private readonly practicals: Practical[] = [];
  private readonly flames: Flame[] = [];
  private readonly movers: ((t: number, dt: number) => void)[] = [];
  private readonly aim = new THREE.Vector3();
  private readonly eye = new THREE.Vector3();
  private floodLevel = 0;
  private hemi: THREE.HemisphereLight;

  constructor(eye: [number, number, number], aim: [number, number, number], private readonly pan = 0.22, private readonly ambient = 0.75) {
    this.eye.set(...eye);
    this.aim.set(...aim);
    this.scene.background = new THREE.Color('#030202');
    this.scene.fog = new THREE.FogExp2('#050302', 0.03);
    this.hemi = new THREE.HemisphereLight('#5a5f78', '#2a1408', ambient);
    this.scene.add(this.hemi, this.charLight, this.camera);
    this.flood = new THREE.SpotLight('#fff2d6', 0, 18, 0.62, 0.55, 1.1);
    this.flood.castShadow = true;
    this.flood.shadow.mapSize.set(1024, 1024);
    this.flood.shadow.normalBias = 0.03;
    this.flood.shadow.camera.near = 0.3;
    this.flood.position.set(0.12, 0.15, 0);
    this.flood.target.position.set(0, -0.1, -4);
    this.camera.add(this.flood, this.flood.target);
  }

  /** Every room carries exactly one shadowed key and two fills, so shaders are shared between rooms. */
  lights(key: { at: [number, number, number]; to: [number, number, number]; color: string; power: number; angle?: number; flicker?: number }, fills: { at: [number, number, number]; color: string; power: number; flicker?: number }[]): void {
    const k = new THREE.SpotLight(key.color, 0, 16, key.angle ?? 0.9, 0.7, 1.3);
    k.position.set(...key.at);
    k.target.position.set(...key.to);
    k.castShadow = true;
    k.shadow.mapSize.set(1024, 1024);
    k.shadow.normalBias = 0.03;
    k.shadow.camera.near = 0.2;
    this.scene.add(k, k.target);
    this.practicals.push({ light: k, base: key.power, flicker: key.flicker ?? 0 });
    for (let i = 0; i < 2; i++) {
      const f = fills[i];
      const p = new THREE.PointLight(f?.color ?? '#000000', 0, 8, 1.6);
      if (f) p.position.set(...f.at);
      this.scene.add(p);
      this.practicals.push({ light: p, base: f?.power ?? 0, flicker: f?.flicker ?? 0 });
    }
  }

  add(...o: THREE.Object3D[]): void {
    this.scene.add(...o);
  }

  place<T extends THREE.Object3D>(o: T, x: number, y: number, z: number, ry = 0): T {
    o.position.set(x, y, z);
    o.rotation.y = ry;
    this.scene.add(o);
    return o;
  }

  flame(f: Flame | null): void {
    if (f) this.flames.push(f);
  }

  onUpdate(fn: (t: number, dt: number) => void): void {
    this.movers.push(fn);
  }

  update(t: number, dt: number, floodOn: boolean): void {
    this.floodLevel += ((floodOn ? 1 : 0) - this.floodLevel) * (1 - Math.exp(-dt * 22));
    const stutter = this.dim < 0.5 ? 0.35 + 0.65 * +(Math.sin(t * 31) * Math.sin(t * 17.3) > -0.25) : 1;
    this.flood.intensity = 62 * this.floodLevel * stutter;
    for (const p of this.practicals) {
      const f = p.flicker ? 1 - p.flicker * (0.5 + 0.5 * Math.sin(t * 13 + p.base) * Math.sin(t * 7.1)) * (Math.sin(t * 1.7 + p.base) > 0.2 ? 1 : 0.25) : 1;
      p.light.intensity = p.base * 2.6 * f * this.dim;
    }
    this.hemi.intensity = this.ambient * (0.2 + 0.8 * this.dim);
    for (const f of this.flames) f.update(t, this.dim);
    this.nameCandle?.update(t);
    for (const m of this.movers) m(t, dt);

    const a = Math.sin(t * 0.17) * this.pan;
    const dx = this.aim.x - this.eye.x, dz = this.aim.z - this.eye.z;
    this.camera.position.copy(this.eye);
    this.camera.lookAt(this.eye.x + dx * Math.cos(a) - dz * Math.sin(a), this.aim.y, this.eye.z + dx * Math.sin(a) + dz * Math.cos(a));
  }

  shell(w: number, d: number, h: number, floor: THREE.Material, wall: THREE.Material, ceiling: THREE.Material): void {
    const f = plane(w, d, floor);
    f.rotation.x = -Math.PI / 2;
    const c = plane(w, d, ceiling, 0, h, 0);
    c.rotation.x = Math.PI / 2;
    this.add(f, c);
    for (const [ry, x, z, len] of [[0, 0, -d / 2, w], [Math.PI, 0, d / 2, w], [Math.PI / 2, -w / 2, 0, d], [-Math.PI / 2, w / 2, 0, d]] as const) {
      const p = plane(len, h, wall, x, h / 2, z);
      p.rotation.y = ry;
      this.add(p);
    }
  }

  /** Wooden panelling around the bottom of the walls. */
  wainscot(w: number, d: number, h: number, mat: THREE.Material): void {
    const t = 0.05;
    this.add(
      box(w, h, t, mat, 0, h / 2, -d / 2 + t / 2), box(w, h, t, mat, 0, h / 2, d / 2 - t / 2),
      box(t, h, d, mat, -w / 2 + t / 2, h / 2, 0), box(t, h, d, mat, w / 2 - t / 2, h / 2, 0),
      box(w, 0.05, 0.1, mat, 0, h, -d / 2 + 0.05), box(0.1, 0.05, d, mat, -w / 2 + 0.05, h, 0), box(0.1, 0.05, d, mat, w / 2 - 0.05, h, 0),
    );
  }
}

const wallPaper = {
  red: () => tex.wallpaper('red', '#4d1815', '#5a201b', '#8a6630'),
  green: () => tex.wallpaper('green', '#28342a', '#304033', '#8d7a42'),
  blue: () => tex.wallpaper('blue', '#2d3444', '#363e50', '#a08c5a'),
};

function stage(): Room {
  const r = new Room([0.4, 2.35, 4.3], [0, 1.35, -2], 0.13);
  r.shell(11, 10, 5.4, mapped(tex.carpet(), 5, 5), mapped(wallPaper.red(), 5, 3), mapped(tex.plaster('dark', '#231913'), 3, 3));
  const wood = mapped(tex.planks('stage', [110, 70, 38]), 4, 2);
  r.add(box(8.4, 0.55, 4.4, wood, 0, 0.275, -2.8));
  r.add(box(8.5, 0.08, 0.12, mats.darkWood(), 0, 0.56, -0.62));

  // Backdrop: painted night with a paper moon.
  r.add(plane(8.4, 4.9, mapped(tex.wallpaper('night', '#141a2b', '#171e31', '#6a5f3c'), 2, 1.4), 0, 2.9, -4.75));
  r.add(mesh(new THREE.CircleGeometry(0.85, 40), std({ color: '#a4905a', emissive: '#57431a', emissiveIntensity: 0.35 }), 1.7, 3.55, -4.68));
  for (let i = 0; i < 9; i++) {
    const s = mesh(new THREE.CircleGeometry(0.05 + (i % 3) * 0.025, 5), std({ color: '#c9b06a', emissive: '#6b5522', emissiveIntensity: 0.5 }), -3.4 + i * 0.83, 2.9 + ((i * 7) % 5) * 0.36, -4.66);
    r.add(s);
  }
  const hills = cyl(2.4, 2.4, 0.06, std({ color: '#1a231c' }), -2, 0.2, -4.6, 40);
  hills.rotation.x = Math.PI / 2;
  const hill2 = hills.clone();
  hill2.position.set(2.2, -0.2, -4.5);
  r.add(hills, hill2);

  const velvet = mapped(tex.fabric('velvet', '#6a1512'), 6, 4);
  for (const m of [-1, 1]) {
    r.place(curtain(2, 4.5, 5, velvet, 0.12), m * 3.55, 2.85, -1);
    r.place(curtain(1.2, 4.5, 3, velvet, 0.12), m * 3.2, 2.85, -3, m * 0.4);
    r.add(box(0.5, 5.3, 0.4, mats.darkWood(), m * 4.6, 2.65, -0.8));
    r.add(cyl(0.1, 0.1, 4.7, mats.brass(), m * 4.35, 2.6, -0.62, 16));
  }
  const valance = curtain(8.6, 0.95, 16, velvet, 0.1);
  r.place(valance, 0, 4.75, -0.75);
  const title = poster(tex.sign('Mother Tallow\u2019s'), 2.6, 0.62);
  r.place(title, 0, 5.02, -0.55);

  const tin = mats.brass();
  for (let i = 0; i < 9; i++) {
    const x = -3.2 + i * 0.8;
    const shade = mesh(new THREE.SphereGeometry(0.12, 14, 8, 0, Math.PI), tin, x, 0.6, -0.68);
    shade.rotation.x = 0.35;
    r.add(shade);
    if (i === 6) continue;
    const c = candle(0.07, 0.022, true);
    r.place(c.group, x, 0.56, -0.8);
    r.flame(c.flame);
  }
  for (let i = 0; i < 4; i++) {
    const wire = cyl(0.004, 0.004, 3, mats.soot(), -2.55 + i * 0.22, 4.4, -2.7, 4);
    r.add(wire);
  }
  const stool = roundTable(0.2, 0.42, mats.darkWood());
  r.place(stool, 2, 0.55, -2.4);
  r.place(chair(mats.darkWood(), 0.4), -3.6, 0, 2.2, 2.4);
  r.place(chair(mats.darkWood(), 0.4), 3.4, 0, 1.6, -2.7).rotation.z = 1.4;

  r.nameCandle = new NameCandle('#c65b4a');
  r.place(r.nameCandle, 1.6, 0.56, -0.86);

  r.lights(
    { at: [0, 4.9, 1.2], to: [0, 1, -2.7], color: '#ffb968', power: 26, angle: 0.55, flicker: 0.15 },
    [{ at: [-1.6, 0.9, -0.5], color: '#ff8a35', power: 3, flicker: 0.35 }, { at: [1.8, 0.9, -0.5], color: '#ff8a35', power: 3, flicker: 0.35 }],
  );
  r.spots.tallow = { at: [0, 0.55, -2.5], yaw: 0 };
  r.spots.moth = { at: [-2.2, 2.35, -2.7], yaw: 0.35 };
  r.spots.snuff = { at: [2.6, 0.55, -3.4], yaw: -0.3 };
  r.spots.taper = { at: [2, 0.98, -2.4], yaw: -0.2 };
  const dust = new Dust(140, [8, 5, 7]);
  r.add(dust);
  r.onUpdate((t, dt) => dust.update(t, dt));
  return r;
}

function dining(): Room {
  const r = new Room([-4.1, 2.75, 3.9], [0.7, 0.7, -0.9], 0.2);
  r.shell(10, 9, 3.6, mapped(tex.checker(), 5, 4.5), mapped(wallPaper.green(), 5, 2), mapped(tex.plaster('cream', '#4b3d2a'), 3, 3));
  r.wainscot(10, 9, 1, mapped(tex.planks('dark', [70, 42, 24]), 6, 1));
  const linen = mapped(tex.fabric('linen', '#95856a'), 4, 2, { side: THREE.DoubleSide });
  const wood = mats.darkWood();

  // The birthday table: one cake, five small chairs.
  const table = new THREE.Group();
  table.add(box(3, 0.04, 1, linen, 0, 0.66, 0));
  const skirt = curtain(3.02, 0.42, 14, linen, 0.03);
  skirt.position.set(0, 0.46, 0.5);
  table.add(skirt);
  for (const x of [-1.35, 1.35]) for (const z of [-0.38, 0.38]) table.add(box(0.07, 0.65, 0.07, wood, x, 0.325, z));
  const icing = std({ color: '#b9a583', roughness: 0.6 });
  table.add(cyl(0.24, 0.25, 0.15, icing, 0, 0.755, 0, 28), cyl(0.16, 0.17, 0.12, icing, 0, 0.885, 0, 28));
  for (let i = 0; i < 14; i++) table.add(ball(0.022, std({ color: '#7c241a', roughness: 0.5 }), Math.cos(i * 0.449) * 0.235, 0.835, Math.sin(i * 0.449) * 0.235, 8));
  const hat = [std({ color: '#7b2a1d' }), std({ color: '#3f5141' }), std({ color: '#8f7432' }), std({ color: '#39435c' }), std({ color: '#5c3550' })];
  for (let i = 0; i < 5; i++) {
    const x = -1.2 + i * 0.6;
    const plate = cyl(0.11, 0.08, 0.015, std({ color: '#b3a88c', roughness: 0.25 }), x, 0.69, 0.3, 20);
    const h = mesh(new THREE.ConeGeometry(0.06, 0.17, 16), hat[i]!, x + 0.12, 0.76, 0.14);
    if (i === 3) {
      h.rotation.z = 1.7;
      h.position.y = 0.72;
    }
    table.add(plate, h);
    const seat = chair(hat[i]!, 0.34);
    seat.scale.setScalar(0.85);
    seat.position.set(x, 0, 0.86);
    seat.rotation.y = Math.PI + (i === 3 ? 0.5 : 0);
    table.add(seat);
  }
  r.place(table, 0.9, 0, -1.2, 0.12);
  const flag = plane(4.6, 0.72, std({ map: tex.banner(), transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }), 0.6, 2.85, -4.3);
  r.add(flag);

  for (const [x, z, s] of [[-2.9, -2.4, 0.7], [-2.6, 1.1, 0.62], [3.4, 1.9, 0.7]] as const) {
    r.place(roundTable(s, 0.74, linen), x, 0, z);
    const c = candle(0.12, 0.03, true);
    r.place(c.group, x, 0.76, z);
    r.flame(c.flame);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + x;
      r.place(chair(wood), x + Math.cos(a) * (s + 0.3), 0, z + Math.sin(a) * (s + 0.3), -a - Math.PI / 2);
    }
  }
  r.place(framed(tex.posters.tallow(), 0.72, 1.02), -2.2, 2.05, -4.45);
  r.place(framed(tex.posters.wick(), 0.72, 1.02), 3.5, 2.05, -4.45);
  r.place(framed(tex.posters.rules(), 0.62, 0.88), 4.93, 1.95, -1.6, -Math.PI / 2);
  r.add(box(1.2, 2.3, 0.08, mats.soot(), 4.95, 1.15, 0.6));
  r.scene.children[r.scene.children.length - 1]!.rotation.y = Math.PI / 2;
  const chand = new THREE.Group();
  const ring = mesh(new THREE.TorusGeometry(0.55, 0.025, 8, 40), mats.iron());
  ring.rotation.x = Math.PI / 2;
  chand.add(ring, chain(0.9, mats.iron()));
  chand.children[1]!.position.y = 0.9;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const c = candle(0.1, 0.02, i % 3 !== 0);
    c.group.position.set(Math.cos(a) * 0.55, 0.02, Math.sin(a) * 0.55);
    chand.add(c.group);
    r.flame(c.flame);
  }
  r.place(chand, 0.7, 2.65, -0.6);
  r.onUpdate((t) => (chand.rotation.y = Math.sin(t * 0.3) * 0.16));

  r.nameCandle = new NameCandle('#d9b85e');
  r.place(r.nameCandle, 0.9, 0.945, -1.2);
  r.lights(
    { at: [0.7, 3.3, -0.4], to: [0.7, 0, -0.9], color: '#ffae5a', power: 15, angle: 1.15, flicker: 0.18 },
    [{ at: [-2.8, 1.3, -2.2], color: '#ff8c38', power: 2.2, flicker: 0.4 }, { at: [3.3, 1.2, 1.8], color: '#ff8c38', power: 2, flicker: 0.4 }],
  );
  r.spots.tallow = { at: [0.6, 0, -2.45], yaw: -0.55 };
  r.spots.snuff = { at: [3.3, 0, -2.9], yaw: -0.75 };
  r.spots.taper = { at: [1.5, 0.1, -0.42], yaw: 2.9 };
  return r;
}

function nursery(): Room {
  const r = new Room([3.4, 2.5, 3.2], [-0.5, 0.75, -1], 0.18);
  r.shell(8, 7.4, 3.1, mapped(tex.planks('nursery', [104, 74, 46]), 3, 3), mapped(wallPaper.blue(), 4, 1.6), mapped(tex.plaster('cream', '#4b3d2a'), 2, 2));
  r.wainscot(8, 7.4, 0.8, mapped(tex.plaster('nurserywood', '#5a5a4c'), 5, 0.6));
  const rug = mesh(new THREE.CircleGeometry(1.7, 48), mapped(tex.carpet(), 2, 2), -0.6, 0.012, -0.2);
  rug.rotation.x = -Math.PI / 2;
  r.add(rug);

  // Wick's bed is a matchbox.
  const card = mapped(tex.plaster('card', '#7b2a1d'), 1, 1);
  const bed = new THREE.Group();
  bed.add(box(1.3, 0.05, 2.1, card, 0, 0.03, 0), box(1.3, 0.05, 1.25, card, 0, 0.6, -0.45));
  for (const m of [-1, 1]) {
    bed.add(box(0.05, 0.6, 2.1, mapped(tex.metal('striker', '#2c2220', 2), 1, 1), m * 0.65, 0.32, 0));
    bed.add(box(0.04, 0.42, 2.1, mats.paleWood(), m * 0.58, 0.27, 0.14));
  }
  bed.add(box(1.2, 0.42, 0.04, mats.paleWood(), 0, 0.27, 1.18));
  bed.add(box(1.12, 0.14, 1.9, mapped(tex.fabric('quilt', '#6e6a4e'), 2, 3), 0, 0.17, 0.1));
  const label = poster(tex.sign('Wick', '#b99a4e', '#4d1512'), 1.1, 0.5);
  label.rotation.x = -Math.PI / 2;
  label.position.set(0, 0.632, -0.35);
  bed.add(label);
  r.place(bed, -1.5, 0, -1.5, 0.5);

  const blocks = ['#7b2a1d', '#3f5141', '#8f7432', '#39435c'];
  for (let i = 0; i < 11; i++) {
    const b = box(0.19, 0.19, 0.19, std({ color: blocks[i % 4] }), 1.2 + (i % 4) * 0.27 - (i > 7 ? 0.1 : 0), 0.095 + (i > 7 ? 0.38 : i > 3 ? 0.19 * +(i < 7) : 0), -2.2 + (i % 3) * 0.13);
    b.rotation.y = i * 0.7;
    r.add(b);
  }
  // Rocking horse, still moving when nobody has touched it.
  const horse = new THREE.Group();
  const hw = mats.paleWood();
  horse.add(mesh(new THREE.CapsuleGeometry(0.15, 0.42, 6, 14), hw, 0, 0.62, 0));
  horse.children[0]!.rotation.x = Math.PI / 2;
  const neck = cyl(0.07, 0.12, 0.42, hw, 0, 0.85, 0.32);
  neck.rotation.x = 0.55;
  const hd = mesh(new THREE.CapsuleGeometry(0.075, 0.18, 6, 12), hw, 0, 1.03, 0.5);
  hd.rotation.x = 1.9;
  horse.add(neck, hd, box(0.03, 0.34, 0.12, std({ color: '#2a140c' }), 0, 0.95, 0.24));
  for (const x of [-0.12, 0.12]) {
    for (const z of [-0.24, 0.24]) horse.add(cyl(0.03, 0.026, 0.5, hw, x, 0.32, z, 8));
    const rocker = mesh(new THREE.TorusGeometry(0.95, 0.025, 6, 30, 1.2), std({ color: '#5a1a14' }), x, 1.0, 0);
    rocker.rotation.set(0, Math.PI / 2, 0);
    rocker.rotation.z = -Math.PI / 2 - 0.6;
    horse.add(rocker);
    horse.add(ball(0.013, mats.soot(), x * 0.55, 1.07, 0.52, 8));
  }
  r.place(horse, 1.9, 0, 0.1, -1.9);
  r.onUpdate((t) => (horse.rotation.x = Math.sin(t * 1.5) * 0.06 * (0.5 + 0.5 * Math.sin(t * 0.21))));

  const mobile = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    mobile.add(cyl(0.003, 0.003, 0.5, mats.soot(), Math.cos(a) * 0.45, -0.25, Math.sin(a) * 0.45, 4));
    mobile.add(mesh(new THREE.ConeGeometry(0.07, 0.17, 12), mats.brass(), Math.cos(a) * 0.45, -0.55, Math.sin(a) * 0.45));
  }
  const hoop = mesh(new THREE.TorusGeometry(0.45, 0.012, 6, 30), mats.paleWood());
  hoop.rotation.x = Math.PI / 2;
  mobile.add(hoop);
  r.place(mobile, -0.6, 2.75, -0.4);
  r.onUpdate((t) => (mobile.rotation.y = t * 0.12));

  [0, 1, 2].forEach((n) => r.place(poster(tex.drawing(n), 0.5, 0.5), -0.1 + n * 0.72, 1.7 + (n % 2) * 0.12, -3.68).rotateZ((n - 1) * 0.07));
  r.place(framed(tex.posters.moth(), 0.6, 0.85), -3.92, 1.9, 0.4, Math.PI / 2);
  r.add(box(1.5, 0.05, 0.28, mats.darkWood(), 2.7, 1.35, -3.5));
  for (let i = 0; i < 3; i++) {
    const doll = new THREE.Group();
    doll.add(mesh(pleated([[0.09, 0], [0.03, 0.17]], 8, 0.1, 48), std({ color: blocks[i] })), ball(0.05, std({ color: '#b59b6c', roughness: 0.4 }), 0, 0.21, 0, 14));
    r.place(doll, 2.2 + i * 0.26, 1.375, -3.5, 0.3);
  }
  const lamp = new THREE.Group();
  lamp.add(cyl(0.02, 0.07, 0.3, mats.brass(), 0, 0.15, 0), mesh(new THREE.ConeGeometry(0.16, 0.18, 20, 1, true), std({ color: '#8f6a34', emissive: '#d07a2a', emissiveIntensity: 1.1, side: THREE.DoubleSide }), 0, 0.36, 0));
  r.place(roundTable(0.27, 0.5, mats.darkWood()), -3.2, 0, -2.6);
  r.place(lamp, -3.2, 0.51, -2.6);

  r.nameCandle = new NameCandle('#6f8f7a');
  r.place(r.nameCandle, 3.15, 1.375, -3.46);
  r.lights(
    { at: [-0.4, 2.95, 0.8], to: [-0.9, 0, -1.2], color: '#ffc27a', power: 11, angle: 0.95, flicker: 0.12 },
    [{ at: [-3.1, 1.15, -2.4], color: '#ff9a48', power: 3.2 }, { at: [2.4, 2, -2.4], color: '#5a6a92', power: 1.3 }],
  );
  // Lying in the box, sitting up in it, standing in front of it.
  r.spots.wick0 = { at: [-1.28, 0.02, -1.1], yaw: 0.5 };
  r.spots.wick1 = { at: [-1.3, 0.22, -1.08], yaw: 0.75 };
  r.spots.wick2 = { at: [0.55, 0, 0.5], yaw: 0.85 };
  r.spots.snuff = { at: [0.4, 0, -2.9], yaw: 0.4 };
  r.spots.taper = { at: [2.2, 0, -1.6], yaw: 0.2 };
  return r;
}

function vats(): Room {
  const r = new Room([-3.9, 3.0, 3.5], [0.6, 0.9, -1.1], 0.2);
  r.shell(9.5, 8.4, 4, mapped(tex.plaster('floor', '#3a3129'), 3, 3), mapped(tex.brick(), 4, 2), mapped(tex.planks('dark', [70, 42, 24]), 3, 3));
  const copper = mapped(tex.metal('copper', '#6e3f22', 10), 3, 1, { metalness: 0.7, roughness: 0.45 });
  const liquid = std({ color: '#a27a36', roughness: 0.18, emissive: '#6b2f08', emissiveIntensity: 0.55 });
  for (const [x, z] of [[-0.6, -1.9], [2.4, -1.5]] as const) {
    r.add(cyl(0.95, 0.85, 1.15, copper, x, 0.66, z, 40), cyl(0.87, 0.87, 0.02, liquid, x, 1.19, z, 40));
    const rim = mesh(new THREE.TorusGeometry(0.95, 0.04, 8, 48), copper, x, 1.23, z);
    rim.rotation.x = Math.PI / 2;
    r.add(rim);
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7, l = 0.3 + ((i * 13) % 7) * 0.09;
      r.add(cyl(0.035, 0.02, l, std({ color: '#b39250', roughness: 0.4 }), x + Math.cos(a) * 0.96, 1.22 - l / 2, z + Math.sin(a) * 0.96, 8));
    }
    r.add(box(0.9, 0.16, 0.9, mats.soot(), x, 0.05, z));
  }
  // Racks of dipped candles hanging in rows. One row is not candles.
  const tallow = std({ color: '#b89d61', roughness: 0.45 });
  const cg = new THREE.CylinderGeometry(0.018, 0.028, 0.55, 8);
  const rack = new THREE.InstancedMesh(cg, tallow, 160);
  const m = new THREE.Matrix4();
  let n = 0;
  for (let j = 0; j < 5; j++)
    for (let i = 0; i < 32; i++) m.makeTranslation(-3.4 + i * 0.21, 2.95 - ((i * 7 + j * 3) % 5) * 0.03, -3.4 + j * 0.42), rack.setMatrixAt(n++, m);
  rack.castShadow = true;
  r.add(rack);
  for (let j = 0; j < 5; j++) r.add(box(7, 0.04, 0.05, mats.darkWood(), -0.1, 3.27, -3.4 + j * 0.42));
  for (const x of [-3.4, 3.2]) r.add(box(0.06, 0.06, 2, mats.darkWood(), x, 3.33, -2.55));

  // Face moulds on the far wall.
  const mould = std({ color: '#7d6844', roughness: 0.7 });
  for (let i = 0; i < 10; i++) {
    const g = new THREE.Group();
    const f = ball(0.13, mould, 0, 0, 0, 18);
    f.scale.set(0.85, 1.15, 0.5);
    g.add(f);
    for (const e of [-0.042, 0.042]) {
      const h = ball(0.027, mats.soot(), e, 0.02, 0.055, 10);
      h.scale.z = 0.5;
      g.add(h);
    }
    const mo = ball(0.03, mats.soot(), 0, -0.07, 0.048, 10);
    mo.scale.set(1.3, i % 3 === 0 ? 1.4 : 0.4, 0.5);
    g.add(mo);
    r.place(g, 4.7, 1.45 + Math.floor(i / 5) * 0.55, -2.6 + (i % 5) * 0.55, -Math.PI / 2);
  }
  for (const [x, z, l] of [[0.95, -2.9, 1.5], [3.4, -2.8, 2], [-2.6, -0.6, 1.2]] as const) r.place(chain(l, mats.iron()), x, 4, z);
  r.add(tube([[-4.6, 3.4, -3.9], [-2, 3.5, -4], [1.4, 3.4, -4], [1.6, 2, -4], [1.6, 0, -4]], 0.08, copper));
  const crate = mapped(tex.planks('crate', [120, 88, 52], 4), 1, 1);
  r.place(box(0.75, 0.6, 0.6, crate), -3.3, 0.3, -2.4, 0.3);
  r.place(box(0.55, 0.5, 0.5, crate), -3.2, 0.85, -2.45, -0.2);
  r.place(box(0.8, 0.55, 0.6, crate), 3.7, 0.28, 0.9, 0.5);
  r.place(poster(tex.sign('Hands off the wax'), 1.3, 0.33), -2.6, 2.1, -4.18);

  const steam: THREE.Sprite[] = [];
  for (let i = 0; i < 14; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glowTexture(), color: '#8a6a45', transparent: true, opacity: 0.1, depthWrite: false }));
    steam.push(s);
    r.add(s);
  }
  r.onUpdate((t) => steam.forEach((s, i) => {
    const k = (t * 0.13 + i / 14) % 1;
    s.position.set((i % 2 ? 2.4 : -0.6) + Math.sin(i * 5 + t * 0.4) * 0.4, 1.25 + k * 2, (i % 2 ? -1.5 : -1.9) + Math.cos(i * 3) * 0.4);
    s.scale.setScalar(0.5 + k * 1.5);
    s.material.opacity = 0.13 * Math.sin(k * Math.PI);
  }));

  r.nameCandle = new NameCandle('#8a7db0');
  r.place(r.nameCandle, -3.15, 1.1, -2.4);
  r.lights(
    { at: [0.8, 3.8, 0.4], to: [0.9, 0, -2], color: '#ffa24e', power: 17, angle: 1, flicker: 0.25 },
    [{ at: [-0.6, 1.7, -1.8], color: '#ff7a22', power: 3 }, { at: [2.4, 1.7, -1.4], color: '#ff7a22', power: 2.6 }],
  );
  r.spots.tallow = { at: [0.85, 0, -0.5], yaw: -0.6 };
  r.spots.snuff = { at: [0.95, 0, -2.9], yaw: -0.5 };
  r.spots.taper = { at: [3.7, 0.55, 0.9], yaw: -0.8 };
  return r;
}

function west(): Room {
  const r = new Room([0.75, 2.5, 5.1], [-0.12, 1.0, -1.5], 0.07);
  r.shell(2.7, 13, 3, mapped(tex.planks('dark', [70, 42, 24]), 1.4, 6), mapped(wallPaper.red(), 6, 1.5), mapped(tex.plaster('dark', '#231913'), 1, 5));
  r.wainscot(2.7, 13, 0.85, mapped(tex.planks('dark', [70, 42, 24]), 8, 0.6));
  const runner = plane(1.3, 12.6, mapped(tex.carpet(), 1.3, 12), 0, 0.012, 0);
  runner.rotation.x = -Math.PI / 2;
  r.add(runner);
  const prints = [tex.posters.tallow(), tex.posters.playbill(), tex.posters.moth(), tex.posters.wick(), tex.posters.blank()];
  prints.forEach((p, i) => {
    r.place(framed(p, 0.6, 0.85), -1.32, 1.75, 3 - i * 1.75, Math.PI / 2).rotateZ(i === 3 ? 0.12 : 0);
    r.place(framed(prints[(i + 2) % 5]!, 0.6, 0.85), 1.32, 1.75, 2.2 - i * 1.75, -Math.PI / 2);
  });
  for (let i = 0; i < 4; i++) {
    const x = i % 2 ? 1.24 : -1.24, z = 3.9 - i * 2.6;
    const c = candle(0.12, 0.022, i !== 2);
    r.place(c.group, x, 1.62, z);
    r.add(cyl(0.05, 0.02, 0.05, mats.brass(), x, 1.6, z));
    r.flame(c.flame);
  }
  r.add(box(1.1, 2.3, 0.1, mats.soot(), 0, 1.15, -6.46));
  r.place(poster(tex.sign('Nursery'), 0.9, 0.24), 0, 2.5, -6.44);
  r.place(chair(mats.darkWood(), 0.4), -0.95, 0, -3.2, 1.4);
  r.lights(
    { at: [0, 2.9, -1.5], to: [0, 0, -2.2], color: '#ffae5e', power: 12, angle: 1.05, flicker: 0.3 },
    [{ at: [-0.9, 1.9, 3.7], color: '#ff8a35', power: 1.6, flicker: 0.4 }, { at: [0.8, 1.9, -4.2], color: '#ff8a35', power: 2.2, flicker: 0.4 }],
  );
  r.spots.tallow = { at: [0, 0, -2], yaw: 0 };
  r.spots.snuff = { at: [-0.1, 0, -1.6], yaw: 0.1 };
  r.spots.taper = { at: [-0.9, 0.4, -3.2], yaw: 0.4 };
  return r;
}

function east(): Room {
  const r = new Room([-0.8, 2.55, 4.9], [0.12, 1.05, -1.5], 0.07);
  r.shell(2.9, 12.6, 3, mapped(tex.checker(), 1.5, 6.5), mapped(tex.brick(), 5, 1.3), mapped(tex.plaster('dark', '#231913'), 1, 5));
  const pipe = mats.iron();
  r.add(tube([[1.2, 2.8, 6], [1.2, 2.8, 2], [1.2, 2.75, -2], [1.2, 2.8, -6.2]], 0.07, pipe), tube([[1.32, 2.55, 6], [1.32, 2.55, -1], [1.32, 1.5, -1.2], [1.32, 0, -1.2]], 0.045, pipe), tube([[-1.35, 2.7, 6], [-1.35, 2.7, -6]], 0.05, pipe));
  for (let i = 0; i < 6; i++) {
    const hook = cyl(0.012, 0.012, 0.12, mats.brass(), -1.38, 1.75, 1.8 - i * 0.42, 6);
    hook.rotation.z = 1.2;
    r.add(hook);
    if (i === 2) continue;
    // Five small coats that nobody came back for.
    const coat = mesh(pleated([[0.17, -0.62], [0.13, -0.3], [0.09, 0]], 7, 0.18, 56), std({ color: ['#5a2018', '#2f3f33', '', '#6c5829', '#2f3850', '#4c2c43'][i], side: THREE.DoubleSide }), -1.24, 1.72, 1.8 - i * 0.42);
    coat.scale.x = 0.65;
    r.add(coat);
  }
  const bulbs: THREE.Mesh[] = [];
  for (const z of [2.6, -1, -4.4]) {
    r.add(cyl(0.006, 0.006, 0.5, mats.soot(), 0, 2.75, z, 4));
    const b = ball(0.055, std({ color: '#fff0cc', emissive: '#ffb45a', emissiveIntensity: 1.6 }), 0, 2.46, z, 14);
    b.castShadow = false;
    bulbs.push(b);
    r.add(b);
  }
  r.onUpdate(() => bulbs.forEach((b) => ((b.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.6 * r.dim)));
  const crate = mapped(tex.planks('crate', [120, 88, 52], 4), 1, 1);
  r.place(box(0.6, 0.55, 0.6, crate), 1.05, 0.28, 1.3, 0.2);
  r.place(box(0.5, 0.45, 0.45, crate), 1.1, 0.78, 1.3, -0.2);
  r.place(box(0.6, 0.55, 0.7, crate), 1.05, 0.28, -3.6, -0.1);
  r.add(cyl(0.16, 0.13, 0.32, pipe, -1.05, 0.16, -2.6, 16));
  const mop = cyl(0.014, 0.014, 1.5, mats.paleWood(), -1.17, 0.78, -2.6, 6);
  mop.rotation.z = 0.16;
  r.add(mop);
  r.place(poster(tex.posters.rules(), 0.6, 0.85), 1.44, 1.7, 0.1, -Math.PI / 2);
  r.add(box(1.1, 2.3, 0.1, mats.soot(), 0, 1.15, -6.26));
  r.place(poster(tex.sign('Dipping Room'), 1.2, 0.3), 0, 2.52, -6.24);
  r.lights(
    { at: [0, 2.42, -1], to: [0, 0, -1.4], color: '#ffc684', power: 13, angle: 1.2, flicker: 0.45 },
    [{ at: [0, 2.3, 2.6], color: '#ffb668', power: 2, flicker: 0.2 }, { at: [0, 2.3, -4.4], color: '#ffb668', power: 2.4, flicker: 0.6 }],
  );
  r.spots.tallow = { at: [0.1, 0, 0.7], yaw: -0.15 };
  r.spots.snuff = { at: [-0.2, 0, -2.2], yaw: -0.1 };
  r.spots.taper = { at: [1.05, 0.56, -3.6], yaw: -0.2 };
  return r;
}

function wardrobe(headGeo: THREE.BufferGeometry): Room {
  const r = new Room([3.2, 2.55, 3.2], [-0.6, 1.05, -1.1], 0.2);
  r.shell(8, 7.4, 3.2, mapped(tex.planks('dark', [70, 42, 24]), 3, 3), mapped(tex.plaster('ochre', '#5a4a30'), 3, 1.3), mapped(tex.plaster('dark', '#231913'), 2, 2));
  // Shelf of spare faces.
  const spare = std({ color: '#ffffff', vertexColors: true, roughness: 0.42, side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const h = mesh(headGeo, spare, -2.9 + i * 0.62, 1.79 - (i % 2) * 0.02, -3.32);
    h.morphTargetInfluences = [i === 4 ? 0.75 : 0, [0.1, 0.7, 0.3, 1, 0.5, 0.2][i]!];
    h.rotation.y = 0.5 - i * 0.05 + (i === 2 ? -0.5 : 0);
    r.add(h);
    if (i === 2) r.onUpdate((t) => (h.rotation.y = 0.35 + Math.sin(t * 0.17) * 0.35));
  }
  r.add(box(4, 0.05, 0.42, mats.darkWood(), -1.35, 1.55, -3.4), box(4, 0.05, 0.42, mats.darkWood(), -1.35, 2.5, -3.4));

  // Costume rail.
  const rail = cyl(0.02, 0.02, 2.8, mats.brass(), -3.3, 1.9, -0.6, 10);
  rail.rotation.x = Math.PI / 2;
  r.add(rail);
  const cloth = ['#5e1a14', '#2f3f33', '#7a6638', '#2b2f42', '#4a3426', '#6d1c17', '#26221f'];
  cloth.forEach((c, i) => {
    const g = mesh(pleated([[0.27, -1.3], [0.2, -0.6], [0.14, 0]], 9, 0.16, 72), mapped(tex.fabric(`rail${i}`, c), 2, 2, { side: THREE.DoubleSide }), -3.3, 1.8, -1.85 + i * 0.41);
    g.scale.z = 0.55;
    r.add(g);
    r.onUpdate((t) => (g.rotation.x = Math.sin(t * 0.9 + i) * 0.012));
  });

  // Vanity with a dead mirror.
  r.add(box(1.5, 0.06, 0.55, mats.darkWood(), 2.4, 0.78, -3.35), box(0.45, 0.75, 0.5, mats.darkWood(), 1.9, 0.38, -3.36), box(0.45, 0.75, 0.5, mats.darkWood(), 2.9, 0.38, -3.36));
  r.add(box(1.25, 1.1, 0.05, mats.darkWood(), 2.4, 1.42, -3.62), plane(1.05, 0.92, std({ color: '#2a2a2c', metalness: 0.9, roughness: 0.25 }), 2.4, 1.42, -3.59));
  for (let i = 0; i < 8; i++) {
    const lit = i !== 2 && i !== 5;
    const b = ball(0.035, std({ color: '#d8c79a', emissive: lit ? '#ffb45a' : '#000000', emissiveIntensity: 1.5 }), i < 4 ? 1.82 : 2.98, 1.05 + (i % 4) * 0.26, -3.58, 10);
    r.add(b);
    r.onUpdate(() => ((b.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.5 * r.dim));
  }
  // Dressmaker's dummies.
  for (const [x, z, ry] of [[1.35, -1.9, 0.5], [-1.6, -2.1, 0.2]] as const) {
    const d = new THREE.Group();
    d.add(mesh(new THREE.LatheGeometry([[0.13, 0.85], [0.17, 1.0], [0.125, 1.15], [0.175, 1.38], [0.1, 1.5], [0.045, 1.55], [0.045, 1.64], [0, 1.66]].map(([a, b]) => new THREE.Vector2(a, b)), 28), mapped(tex.fabric('dummy', '#80704c'), 2, 2)));
    d.add(cyl(0.02, 0.02, 0.9, mats.darkWood(), 0, 0.45, 0, 8), cyl(0.2, 0.22, 0.03, mats.darkWood(), 0, 0.015, 0, 20));
    r.place(d, x, 0, z, ry);
  }
  const trunk = mapped(tex.planks('crate', [120, 88, 52], 4), 1, 1);
  r.place(box(1.1, 0.55, 0.6, trunk), 0.2, 0.28, -2.95, -0.1);
  r.place(poster(tex.posters.playbill(), 0.6, 0.85), 3.98, 1.8, -1.6, -Math.PI / 2);

  r.nameCandle = new NameCandle('#b7694f');
  r.place(r.nameCandle, 2.9, 0.81, -3.25);
  r.lights(
    { at: [0.4, 3.05, 0.4], to: [-0.6, 0.6, -2.4], color: '#ffc07a', power: 11, angle: 1.05, flicker: 0.2 },
    [{ at: [2.4, 1.5, -2.9], color: '#ffb05a', power: 3.4, flicker: 0.12 }, { at: [-3.1, 2.3, 1.4], color: '#5b6a90', power: 1.2 }],
  );
  r.spots.tallow = { at: [-0.35, 0, -1.4], yaw: 0.7 };
  r.spots.snuff = { at: [0.4, 0, -2.2], yaw: 0.6 };
  r.spots.taper = { at: [0.2, 0.55, -2.95], yaw: 0.6 };
  return r;
}

function flue(): Room {
  const r = new Room([0, 1.1, 5.2], [0, 0.72, -3], 0.05, 0.5);
  const iron = mapped(tex.metal('duct', '#4a443c', 22), 1, 7, { metalness: 0.45, roughness: 0.6 });
  r.shell(1.9, 14, 1.6, iron, mapped(tex.metal('duct', '#4a443c', 22), 7, 1, { metalness: 0.45, roughness: 0.6 }), iron);
  for (let i = 0; i < 9; i++) {
    const z = 4.4 - i * 1.4;
    for (const [w, h, x, y] of [[1.9, 0.07, 0, 0.03], [1.9, 0.07, 0, 1.57], [0.07, 1.6, -0.92, 0.8], [0.07, 1.6, 0.92, 0.8]] as const) r.add(box(w, h, 0.08, mats.iron(), x, y, z));
  }
  const slats = new THREE.Group();
  for (let i = 0; i < 7; i++) slats.add(box(1, 0.02, 0.06, mats.iron(), 0, 0, -0.5 + i * 0.17));
  r.place(slats, 0, 0.03, 1.9);
  const back = plane(1.9, 1.6, std({ color: '#5a3716', emissive: '#7a3f12', emissiveIntensity: 0.55 }), 0, 0.8, -6.95);
  r.add(back);
  r.onUpdate(() => ((back.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.55 * r.dim));
  const web = std({ map: tex.glowTexture(), color: '#8a7f6a', transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false });
  for (let i = 0; i < 6; i++) r.add(plane(0.9, 0.7, web, i % 2 ? 0.6 : -0.6, 1.3, 3 - i * 1.5));
  // Cocoons. Small ones.
  for (let i = 0; i < 5; i++) {
    const c = mesh(new THREE.CapsuleGeometry(0.075, 0.26, 6, 12), mapped(tex.fabric('cocoon', '#8d7f62'), 1, 1), (i % 2 ? 0.72 : -0.7), 1.27, 1.2 - i * 1.25);
    r.add(c);
    r.onUpdate((t) => (c.rotation.z = Math.sin(t * 1.1 + i * 2) * 0.05));
  }
  r.lights(
    { at: [0, 1.45, -5.6], to: [0, 0.5, 1], color: '#ffa552', power: 14, angle: 0.8, flicker: 0.2 },
    [{ at: [0, 0.25, 1.9], color: '#ffb668', power: 1.1 }, { at: [0, 1.2, -4.5], color: '#ff8a35', power: 1.8, flicker: 0.4 }],
  );
  r.spots.moth = { at: [0, 0.75, -4.6], yaw: 0 };
  r.spots.moth1 = { at: [0.12, 0.78, -0.2], yaw: 0 };
  r.spots.moth2 = { at: [-0.05, 0.8, 2.6], yaw: 0 };
  const dust = new Dust(90, [1.8, 1.5, 11], '#ffc080', 0.5);
  r.add(dust);
  r.onUpdate((t, dt) => dust.update(t, dt));
  return r;
}

export function* buildRooms(headGeo: THREE.BufferGeometry): Generator<Cam, Record<Cam, Room>> {
  const make: Record<Cam, () => Room> = { stage, dining, nursery, vats, west, east, wardrobe: () => wardrobe(headGeo), flue };
  const out = {} as Record<Cam, Room>;
  for (const c of CAMS) {
    out[c] = make[c]();
    yield c;
  }
  return out;
}
