import * as THREE from 'three';
import * as tex from './textures';

/** Shared materials, geometry helpers and small props. */

type StdOpts = THREE.MeshStandardMaterialParameters;

export function std(opts: StdOpts): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...opts });
}

/** Material from one of the painted textures; the same image doubles as a bump map. */
export function mapped(map: THREE.Texture, rx = 1, ry = 1, opts: StdOpts = {}): THREE.MeshStandardMaterial {
  const t = map.clone();
  t.repeat.set(rx, ry);
  t.needsUpdate = true;
  return std({ map: t, bumpMap: t, bumpScale: 1.6, ...opts });
}

export const wax = (opts: StdOpts = {}) => std({ color: '#ffffff', vertexColors: true, roughness: 0.4, ...opts });

export const mats = {
  brass: () => mapped(tex.metal('brass', '#8c6a2e', 8), 1, 1, { metalness: 0.75, roughness: 0.42 }),
  iron: () => mapped(tex.metal('iron', '#3b3935'), 1, 1, { metalness: 0.55, roughness: 0.6 }),
  soot: () => std({ color: '#0b0908', roughness: 0.95 }),
  darkWood: () => mapped(tex.planks('dark', [70, 42, 24]), 1, 1),
  paleWood: () => mapped(tex.planks('pale', [176, 140, 88], 4), 1, 1),
};

export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}

export const box = (w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0) =>
  mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);

export const cyl = (rTop: number, rBottom: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, seg = 20) =>
  mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg), mat, x, y, z);

export const ball = (r: number, mat: THREE.Material, x = 0, y = 0, z = 0, seg = 20) =>
  mesh(new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)), mat, x, y, z);

export function plane(w: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = mesh(new THREE.PlaneGeometry(w, h), mat, x, y, z);
  m.castShadow = false;
  return m;
}

/** A tube through points: pipes, cables, picture wire. */
export function tube(points: [number, number, number][], r: number, mat: THREE.Material, seg = 40): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return mesh(new THREE.TubeGeometry(curve, seg, r, 8), mat);
}

/** A lathe with fabric-like folds that deepen toward the start of the profile (the hem). */
export function pleated(profile: [number, number][], folds: number, depth: number, seg = 128): THREE.BufferGeometry {
  const geo = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const y0 = profile[0]![1];
  const y1 = profile[profile.length - 1]![1];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const a = Math.atan2(z, x);
    const t = 1 - (y - y0) / (y1 - y0);
    const f = 1 + (Math.sin(a * folds) * 0.7 + Math.sin(a * (folds * 0.5 + 1) + y * 5) * 0.3) * depth * t;
    pos.setXYZ(i, x * f, y, z * f);
  }
  geo.computeVertexNormals();
  return geo;
}

/** An Elizabethan ruff: a ring folded up and down into figure-eights. */
export function ruff(inner: number, outer: number, folds: number, height: number): THREE.BufferGeometry {
  const geo = new THREE.RingGeometry(inner, outer, folds * 10, 3);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const t = (Math.hypot(x, z) - inner) / (outer - inner);
    pos.setY(i, Math.sin(Math.atan2(z, x) * folds) * height * t - t * t * height * 0.8);
  }
  geo.computeVertexNormals();
  return geo;
}

/** A hanging curtain: a plane rippled into folds. */
export function curtain(w: number, h: number, folds: number, mat: THREE.Material, depth = 0.09): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(w, h, folds * 8, 10);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) / w, v = pos.getY(i) / h;
    pos.setZ(i, Math.sin(u * folds * Math.PI * 2) * depth + Math.sin(u * folds * 4.1 + v * 3) * depth * 0.4);
  }
  geo.computeVertexNormals();
  const m = mesh(geo, mat);
  mat.side = THREE.DoubleSide;
  return m;
}

export function additive(map: THREE.Texture, color: THREE.ColorRepresentation, opacity = 1): THREE.SpriteMaterial {
  return new THREE.SpriteMaterial({ map, color, opacity, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false });
}

/** A flickering candle flame made of two additive sprites. */
export class Flame extends THREE.Group {
  private readonly core: THREE.Sprite;
  private readonly halo: THREE.Sprite;
  private readonly seed = Math.random() * 100;
  private level = 1;

  constructor(private readonly size = 0.1, private readonly glow = 1) {
    super();
    this.core = new THREE.Sprite(additive(tex.flameTexture(), '#ffd9a0'));
    this.core.center.set(0.5, 0.08);
    this.halo = new THREE.Sprite(additive(tex.glowTexture(), '#ff8a2a', 0.35 * glow));
    this.halo.position.y = size * 0.4;
    this.add(this.core, this.halo);
  }

  /** `on` is 0..1; returns the current brightness so lights can follow it. */
  update(t: number, on = 1): number {
    this.level = on;
    this.visible = on > 0.01;
    if (!this.visible) return 0;
    const s = this.seed;
    const f = 0.86 + 0.09 * Math.sin(t * 9 + s) + 0.07 * Math.sin(t * 23.7 + s * 2) + 0.05 * Math.sin(t * 41 + s * 3);
    this.core.scale.set(this.size * 0.62 * (0.94 + 0.08 * Math.sin(t * 17 + s)) * on, this.size * 1.5 * f * on, 1);
    this.core.position.x = Math.sin(t * 5.3 + s) * this.size * 0.03;
    this.halo.scale.setScalar(this.size * 5.5 * f * on);
    this.halo.material.opacity = 0.3 * this.glow * f;
    return f * this.level;
  }
}

/** Candle with drips; `flame` is null when unlit. */
export function candle(h: number, r: number, lit: boolean, color = '#d8c48d'): { group: THREE.Group; flame: Flame | null } {
  const group = new THREE.Group();
  const mat = std({ color, roughness: 0.45, emissive: lit ? '#7a3208' : '#000000', emissiveIntensity: 0.35 });
  group.add(cyl(r, r * 1.05, h, mat, 0, h / 2, 0, 14));
  for (let i = 0; i < 5; i++) {
    const a = i * 1.9, l = h * (0.25 + ((i * 37) % 10) / 22);
    group.add(cyl(r * 0.2, r * 0.28, l, mat, Math.cos(a) * r * 0.95, h - l / 2, Math.sin(a) * r * 0.95, 6));
  }
  group.add(cyl(r * 1.9, r * 2.3, r * 0.5, mat, 0, r * 0.25, 0, 14));
  group.add(cyl(r * 0.1, r * 0.1, r * 1.1, mats.soot(), 0, h + r * 0.5, 0, 5));
  let flame: Flame | null = null;
  if (lit) {
    flame = new Flame(Math.max(0.05, r * 3.4));
    flame.position.y = h + r * 0.7;
    group.add(flame);
  }
  return { group, flame };
}

export function framed(map: THREE.Texture, w: number, h: number, frame = '#24150c'): THREE.Group {
  const g = new THREE.Group();
  g.add(box(w + 0.09, h + 0.09, 0.035, std({ color: frame, roughness: 0.6 })));
  g.add(plane(w, h, std({ map, roughness: 0.7 }), 0, 0, 0.019));
  return g;
}

export function poster(map: THREE.Texture, w: number, h: number): THREE.Mesh {
  return plane(w, h, std({ map, roughness: 0.92, transparent: true }));
}

export function chair(mat: THREE.Material, h = 0.46): THREE.Group {
  const g = new THREE.Group();
  g.add(box(0.42, 0.05, 0.42, mat, 0, h, 0));
  for (const x of [-0.18, 0.18])
    for (const z of [-0.18, 0.18]) g.add(cyl(0.022, 0.018, z < 0 ? h * 2.1 : h, mat, x, (z < 0 ? h * 2.1 : h) / 2, z, 8));
  g.add(box(0.36, 0.12, 0.025, mat, 0, h * 1.9, -0.18));
  g.add(box(0.36, 0.06, 0.025, mat, 0, h * 1.5, -0.18));
  return g;
}

export function roundTable(r: number, h: number, cloth: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(pleated([[r * 1.12, h * 0.25], [r * 1.05, h * 0.6], [r * 1.01, h * 0.97], [r, h]], 14, 0.1), cloth));
  g.add(cyl(r, r, 0.02, cloth, 0, h, 0, 40));
  return g;
}

export function chain(length: number, mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const link = new THREE.TorusGeometry(0.028, 0.007, 6, 12);
  const n = Math.floor(length / 0.045);
  const inst = new THREE.InstancedMesh(link, mat, n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    q.setFromAxisAngle(up, (i % 2) * Math.PI * 0.5);
    inst.setMatrixAt(i, m.compose(new THREE.Vector3(0, -i * 0.045, 0), q, new THREE.Vector3(0.8, 1.15, 0.8)));
  }
  inst.castShadow = true;
  g.add(inst);
  return g;
}
