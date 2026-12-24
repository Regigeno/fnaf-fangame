import * as THREE from 'three';
import { Sculpt, addMorph, noise3, type RGB } from './sdf';
import * as tex from './textures';
import { Flame, additive, ball, box, cyl, mapped, mats, mesh, plane, pleated, ruff, std, wax } from './kit';

const WAX: RGB = [0.78, 0.63, 0.36];
const WAX_PALE: RGB = [0.88, 0.76, 0.5];
const WAX_DARK: RGB = [0.5, 0.33, 0.15];
const BLUSH: RGB = [0.72, 0.25, 0.13];
const SOOT: RGB = [0.07, 0.035, 0.02];
const GUM: RGB = [0.25, 0.05, 0.035];
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export type Pose = Record<string, readonly [number, number, number]>;

/** A jointed puppet. Joints are named groups, poses are maps of joint name to Euler angles. */
export abstract class Character {
  readonly root = new THREE.Group();
  protected readonly joints: Record<string, THREE.Group> = {};
  private readonly rest: Record<string, THREE.Euler> = {};
  private readonly look = { yaw: 0, pitch: 0 };
  private target: THREE.Vector3 | null = null;
  private eyes: THREE.Object3D[] = [];
  protected readonly glints: THREE.Sprite[] = [];
  protected time = Math.random() * 100;
  /** Small continuous mechanical trembling, 0 for perfectly still. */
  tremble = 0;
  /** Extra eye pitch, for when a head is tipped further than eyes can follow. */
  eyeTilt = 0;

  protected joint(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Group {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    this.joints[name] = g;
    this.rest[name] = new THREE.Euler();
    return g;
  }

  protected eye(parent: THREE.Object3D, map: THREE.Texture, r: number, x: number, y: number, z: number, glint: string): THREE.Group {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.add(ball(r, std({ map, roughness: 0.12, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.05 }), 0, 0, 0, 24));
    const s = new THREE.Sprite(additive(tex.glowTexture(), glint, 0));
    s.position.z = r * 1.05;
    s.scale.setScalar(r * 2.4);
    g.add(s);
    parent.add(g);
    this.eyes.push(g);
    this.glints.push(s);
    return g;
  }

  /** Light in the eyes, 0..1. */
  setEyeGlow(v: number): void {
    for (const g of this.glints) {
      g.material.opacity = v;
      g.visible = v > 0.01;
    }
  }

  pose(p: Pose, amount = 1): void {
    for (const name in this.joints) {
      const r = this.rest[name]!;
      const [x, y, z] = p[name] ?? [0, 0, 0];
      r.x += (x - r.x) * amount;
      r.y += (y - r.y) * amount;
      r.z += (z - r.z) * amount;
    }
  }

  lookAt(target: THREE.Vector3 | null, snap = false): void {
    this.target = target;
    if (snap) this.updateLook(1);
  }

  private updateLook(amount: number): void {
    const head = this.joints.head;
    let yaw = 0, pitch = 0;
    if (head && this.target) {
      const v = head.parent!.worldToLocal(this.target.clone()).sub(head.position);
      yaw = THREE.MathUtils.clamp(Math.atan2(v.x, v.z), -1.15, 1.15);
      pitch = THREE.MathUtils.clamp(-Math.atan2(v.y, Math.hypot(v.x, v.z)), -0.6, 0.7);
    }
    this.look.yaw += (yaw - this.look.yaw) * amount;
    this.look.pitch += (pitch - this.look.pitch) * amount;
  }

  update(dt: number): void {
    this.time += dt;
    this.updateLook(1 - Math.exp(-dt * 1.4));
    const t = this.time;
    for (const name in this.joints) {
      const j = this.joints[name]!;
      const r = this.rest[name]!;
      j.rotation.set(r.x, r.y, r.z);
      if (this.tremble) {
        j.rotation.x += Math.sin(t * 61 + name.length * 3) * 0.02 * this.tremble;
        j.rotation.z += Math.sin(t * 73 + name.length * 7) * 0.025 * this.tremble;
      }
    }
    const head = this.joints.head;
    if (head) {
      head.rotation.y += this.look.yaw;
      head.rotation.x += this.look.pitch;
    }
    for (const e of this.eyes) e.rotation.set(this.look.pitch * 0.2 + this.eyeTilt, this.look.yaw * 0.25, 0);
  }

  /** Mechanical arm: shoulder and elbow joints with a hand at the end. */
  protected arm(name: string, parent: THREE.Object3D, side: number, at: readonly [number, number, number], upper: number, fore: number, r: number, skin: THREE.Material, sleeve: THREE.Material | null, hand: THREE.BufferGeometry): void {
    const s = this.joint(name, parent, at[0] * side, at[1], at[2]);
    s.add(ball(r * 1.5, sleeve ?? skin, 0, 0, 0, 12));
    s.add(cyl(r * 1.15, r * 0.9, upper, sleeve ?? skin, 0, -upper / 2, 0, 12));
    const e = this.joint(`${name}Fore`, s, 0, -upper, 0);
    e.add(ball(r * 1.05, mats.brass(), 0, 0, 0, 10));
    if (sleeve) e.add(mesh(pleated([[r * 2.5, -fore * 0.6], [r * 1.5, -fore * 0.25], [r * 1.15, 0]], 9, 0.18, 48), sleeve));
    e.add(cyl(r * 0.75, r * 0.55, fore, skin, 0, -fore / 2, 0, 10));
    const h = this.joint(`${name}Hand`, e, 0, -fore, 0);
    const m = mesh(hand, skin);
    m.scale.x = side;
    h.add(m);
  }
}

function waxHand(length: number, r: number, base: RGB, tip: RGB): THREE.BufferGeometry {
  const s = new Sculpt(base);
  s.ellipsoid([0, -0.05, 0], [0.042, 0.055, 0.018], 0.01);
  [-0.032, -0.011, 0.011, 0.032].forEach((x, i) => {
    const l = length * [0.85, 1, 0.95, 0.75][i]!;
    s.limb([x, -0.085, 0], [x * 1.5, -0.085 - l * 0.5, 0.012], r, r * 0.85, 0.01);
    s.limb([x * 1.5, -0.085 - l * 0.5, 0.012], [x * 1.7, -0.085 - l, 0.045], r * 0.85, r * 0.35, 0.004, tip);
  });
  s.limb([0.035, -0.035, 0.005], [0.075, -0.095, 0.035], r * 1.1, r * 0.5, 0.012);
  return s.mesh([-0.09, -0.13 - length, -0.04], [0.11, 0.03, 0.09], 0.0055);
}

// -----------------------------------------------------------------------------

export class MotherTallow extends Character {
  readonly crown: Flame[] = [];
  /** Where her crown's light should be placed, in world space. */
  readonly lightAnchor = new THREE.Object3D();
  readonly face: THREE.Mesh;
  private readonly lowerTeeth = new THREE.Group();
  private readonly droopEye: THREE.Object3D;
  private crownLevel = 1;
  private crownTarget = 1;

  constructor() {
    super();
    const gown = mapped(tex.fabric('gown', '#611a14'), 5, 3, { side: THREE.DoubleSide });
    const cream = mapped(tex.fabric('cream', '#a8946a'), 3, 2, { side: THREE.DoubleSide });
    const body = this.joint('body', this.root, 0, 0, 0);

    body.add(mesh(pleated([[0.6, 0.02], [0.52, 0.3], [0.4, 0.65], [0.26, 0.98], [0.155, 1.16]], 17, 0.13), gown));
    body.add(mesh(pleated([[0.61, 0.0], [0.6, 0.07], [0.585, 0.12]], 40, 0.05), cream));
    const apron = pleated([[0.545, 0.22], [0.42, 0.65], [0.275, 0.98], [0.165, 1.16]], 17, 0.13);
    const apronMesh = mesh(apron, cream);
    apronMesh.scale.set(0.62, 1, 1.035);
    apronMesh.position.z = 0.012;
    body.add(apronMesh);
    const chest = this.joint('chest', body, 0, 1.14, 0);
    chest.add(mesh(new THREE.LatheGeometry([[0.15, 0], [0.14, 0.08], [0.175, 0.24], [0.19, 0.34], [0.13, 0.44], [0.07, 0.49]].map(([r, y]) => new THREE.Vector2(r, y)), 40), gown));
    chest.add(cyl(0.158, 0.162, 0.06, cream, 0, 0.02, 0, 40));
    for (let i = 0; i < 4; i++) chest.add(ball(0.012, mats.brass(), 0, 0.12 + i * 0.07, 0.16 + (i === 2 ? 0.022 : i === 1 ? 0.015 : i === 3 ? 0.008 : 0), 10));
    for (const [r, y] of [[0.215, 0.462], [0.185, 0.49], [0.15, 0.512]] as const) chest.add(mesh(ruff(0.06, r, 19, 0.02), cream, 0, y, 0));

    const skin = wax();
    const hand = waxHand(0.17, 0.0125, WAX, WAX_DARK);
    this.arm('armP', chest, 1, [0.2, 0.36, 0], 0.34, 0.36, 0.036, skin, gown, hand);
    this.arm('armN', chest, -1, [0.2, 0.36, 0], 0.34, 0.36, 0.036, skin, gown, hand);

    const head = this.joint('head', chest, 0, 0.555, 0);
    this.face = mesh(MotherTallow.sculptHead(), wax({ side: THREE.DoubleSide }));
    head.add(this.face);

    const iris = tex.irisTexture('tallow', '#b77a1e', '#5a2c08', 0.26);
    this.eye(head, iris, 0.029, -0.063, 0.268, 0.113, '#ffb347');
    this.droopEye = this.eye(head, iris, 0.031, 0.063, 0.265, 0.111, '#ffb347');

    const stub = std({ color: '#cdb677', roughness: 0.5 });
    const upper = new THREE.Group();
    for (let i = -4; i <= 4; i++) {
      const x = i * 0.0165, z = 0.128 - x * x * 6;
      upper.add(cyl(0.0068, 0.0045, 0.021 - Math.abs(i % 2) * 0.004, stub, x, 0.139 + x * x * 4.5, z, 8));
      this.lowerTeeth.add(cyl(0.0045, 0.0065, 0.018, stub, x, 0.123 + x * x * 4.5, z - 0.006, 8));
    }
    head.add(upper, this.lowerTeeth);

    // Crown of candles, St Lucy style.
    const crown = new THREE.Group();
    crown.position.y = 0.42;
    crown.rotation.x = -0.12;
    const ring = mesh(new THREE.TorusGeometry(0.13, 0.013, 8, 40), mats.brass());
    ring.rotation.x = Math.PI / 2;
    crown.add(ring);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + Math.PI / 2;
      const h = 0.085 + ((i * 5) % 7) * 0.011;
      const c = cyl(0.0125, 0.015, h, stub, Math.cos(a) * 0.13, h / 2, Math.sin(a) * 0.13, 10);
      crown.add(c, cyl(0.022, 0.012, 0.014, mats.brass(), Math.cos(a) * 0.13, 0.01, Math.sin(a) * 0.13, 10));
      const f = new Flame(0.058, 0.25);
      f.position.set(Math.cos(a) * 0.13, h + 0.006, Math.sin(a) * 0.13);
      crown.add(f);
      this.crown.push(f);
    }
    this.lightAnchor.position.set(0, -0.1, 0.8);
    crown.add(this.lightAnchor);
    head.add(crown);
    this.setMelt(0);
  }

  private static sculptHead(): THREE.BufferGeometry {
    const s = new Sculpt(WAX);
    s.limb([0, 0.1, -0.015], [0, -0.2, -0.03], 0.056, 0.062, 0.03);
    s.ellipsoid([0, 0.275, -0.005], [0.138, 0.175, 0.145], 0.05);
    s.ellipsoid([0, 0.145, 0.022], [0.107, 0.1, 0.112], 0.07);
    s.ellipsoid([0, 0.062, 0.078], [0.042, 0.033, 0.038], 0.05);
    for (const m of [-1, 1]) {
      s.ellipsoid([m * 0.088, 0.196, 0.082], [0.04, 0.032, 0.036], 0.04, BLUSH);
      s.limb([m * 0.022, 0.318, 0.13], [m * 0.108, 0.322, 0.085], 0.017, 0.012, 0.035);
      s.ellipsoid([m * 0.142, 0.24, -0.01], [0.018, 0.038, 0.026], 0.015);
    }
    s.limb([0, 0.3, 0.128], [0, 0.205, 0.174], 0.013, 0.02, 0.028);
    for (const m of [-1, 1]) s.ellipsoid([m * 0.017, 0.2, 0.158], [0.013, 0.01, 0.014], 0.014);
    for (const m of [-1, 1]) {
      s.cutEllipsoid([m * 0.063, 0.267, 0.142], [0.041, 0.033, 0.05], 0.022, SOOT);
      s.limb([m * 0.026, 0.286, 0.137], [m * 0.1, 0.276, 0.106], 0.009, 0.007, 0.012, WAX_DARK);
      s.limb([m * 0.03, 0.242, 0.139], [m * 0.096, 0.244, 0.11], 0.007, 0.006, 0.014, WAX_DARK);
    }
    const lip: number[][] = [];
    for (let i = -5; i <= 5; i++) {
      const x = i * 0.0205;
      lip.push([x, 0.131 + x * x * 4.6, 0.142 - x * x * 6.4]);
    }
    s.cutEllipsoid([0, 0.137, 0.085], [0.082, 0.02, 0.06], 0.012, GUM);
    s.cutPath(lip, 0.0095, 0.008, GUM);

    // Hair: wax that ran down from the crown and set.
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const front = Math.max(0, Math.sin(a));
      const n = noise3(i * 3.7, 2, 9);
      const top: number[] = [Math.cos(a) * 0.102, 0.418, Math.sin(a) * 0.108 - 0.005];
      const len = front > 0.35 ? 0.05 + n * 0.07 : 0.16 + n * 0.2;
      const bot = [Math.cos(a) * (0.142 + (1 - front) * 0.012), 0.4 - len, Math.sin(a) * (front > 0.35 ? 0.145 : 0.155) - 0.005];
      const mid = [Math.cos(a) * 0.142, 0.36, Math.sin(a) * 0.145 - 0.005];
      s.limb(top, mid, 0.024, 0.019, 0.022, WAX_PALE);
      s.drip(mid, bot, 0.015 + n * 0.005, 0.014, WAX_PALE);
    }
    s.ellipsoid([0, 0.42, -0.02], [0.1, 0.05, 0.1], 0.04, WAX_PALE);
    s.ellipsoid([0, 0.37, -0.15], [0.075, 0.07, 0.06], 0.03, WAX_PALE);
    // Drips from the chin and one long tear.
    s.drip([-0.024, 0.05, 0.1], [-0.024, -0.012, 0.106], 0.0085, 0.014);
    s.drip([0.014, 0.046, 0.103], [0.016, -0.045, 0.11], 0.0095, 0.014);
    s.drip([0.05, 0.075, 0.088], [0.053, 0.012, 0.092], 0.007, 0.014);
    s.drip([0.07, 0.24, 0.134], [0.078, 0.135, 0.125], 0.0065, 0.01, WAX_PALE);

    const geo = s.mesh([-0.2, -0.24, -0.24], [0.2, 0.5, 0.22], 0.0062);

    // Morph 0: the jaw opening, far wider than a jaw should.
    addMorph(geo, (x, y, z) => {
      const line = 0.131 + x * x * 4.6;
      const below = smooth(0.006, -0.012, y - line);
      const front = smooth(-0.03, 0.05, z);
      const fall = smooth(-0.13, 0.02, y);
      const w = below * front * fall;
      return [-x * 0.18 * w, -0.15 * w, 0.03 * w];
    });
    // Morph 1: an evening's worth of melting, worse on one side.
    addMorph(geo, (x, y, z) => {
      const side = 0.35 + 0.65 * smooth(-0.05, 0.1, x);
      const front = smooth(-0.08, 0.08, z);
      const n = noise3(x * 26 + 5, y * 9, z * 26);
      const w = side * front * smooth(-0.08, 0.12, y) * smooth(0.46, 0.34, y);
      return [w * 0.012, -w * (0.018 + 0.075 * n), w * 0.012 * n];
    });
    return geo;
  }

  setJaw(v: number): void {
    this.face.morphTargetInfluences![0] = v;
    this.lowerTeeth.position.y = -0.14 * v;
    this.lowerTeeth.position.z = 0.03 * v;
  }

  setMelt(v: number): void {
    this.face.morphTargetInfluences![1] = v;
    this.droopEye.position.y = 0.265 - 0.034 * v;
    this.droopEye.position.z = 0.111 + 0.004 * v;
  }

  /** Stretches her neck out of the collar. */
  setNeck(v: number): void {
    this.joints.head!.position.set(0, 0.555 + 0.13 * v, 0.1 * v);
  }

  setCrown(on: number): void {
    this.crownTarget = on;
  }

  /** Brightness of the crown right now, for the light that follows her. */
  get crownLight(): number {
    return this.crownLevel;
  }

  override update(dt: number): void {
    super.update(dt);
    this.crownLevel += (this.crownTarget - this.crownLevel) * (1 - Math.exp(-dt * 6));
    for (const f of this.crown) f.update(this.time, this.crownLevel);
  }
}

// -----------------------------------------------------------------------------

export class Wick extends Character {
  readonly lightAnchor = new THREE.Object3D();
  private readonly fire: Flame[] = [];
  private burning = 0;

  constructor() {
    super();
    const wood = mats.paleWood();
    const shirt = mapped(tex.stripes(), 2, 2);
    const shorts = mapped(tex.fabric('shorts', '#2f3a34'), 1, 1);
    const hips = this.joint('hips', this.root, 0, 0.5, 0);
    for (const m of [-1, 1]) {
      const leg = this.joint(m > 0 ? 'legP' : 'legN', hips, 0.075 * m, 0, 0);
      leg.add(cyl(0.07, 0.085, 0.2, shorts, 0, -0.09, 0, 14));
      leg.add(box(0.045, 0.26, 0.045, wood, 0, -0.16, 0));
      const shin = this.joint(m > 0 ? 'shinP' : 'shinN', leg, 0, -0.27, 0);
      shin.add(ball(0.032, mats.brass(), 0, 0, 0, 10));
      shin.add(box(0.04, 0.22, 0.04, wood, 0, -0.11, 0));
      shin.add(box(0.065, 0.04, 0.13, std({ color: '#1c0f0a', roughness: 0.4 }), 0, -0.215, 0.03));
    }
    hips.add(cyl(0.11, 0.135, 0.12, shorts, 0, 0.02, 0, 18));
    const chest = this.joint('chest', hips, 0, 0.06, 0);
    chest.add(mesh(new THREE.LatheGeometry([[0.112, 0], [0.12, 0.1], [0.125, 0.22], [0.1, 0.3], [0.03, 0.33]].map(([r, y]) => new THREE.Vector2(r, y)), 24), shirt));
    for (const m of [-1, 1]) {
      const strap = box(0.022, 0.31, 0.008, shorts, 0.055 * m, 0.155, 0.12);
      strap.rotation.x = -0.02;
      chest.add(strap, ball(0.011, mats.brass(), 0.055 * m, 0.03, 0.125, 8));
    }
    const hand = waxHand(0.085, 0.0105, [0.62, 0.46, 0.25], SOOT);
    this.arm('armP', chest, 1, [0.145, 0.27, 0], 0.2, 0.22, 0.023, wood, null, hand);
    this.arm('armN', chest, -1, [0.145, 0.27, 0], 0.2, 0.22, 0.023, wood, null, hand);
    chest.add(cyl(0.03, 0.03, 0.09, wood, 0, 0.36, 0, 10));

    const head = this.joint('head', chest, 0, 0.38, 0);
    head.add(mesh(Wick.sculptHead(), wax({ roughness: 0.55 })));
    const iris = tex.irisTexture('wick', '#e6e0c8', '#8b8256', 0.42);
    this.eye(head, iris, 0.043, -0.063, 0.172, 0.108, '#ffd080');
    this.eye(head, iris, 0.043, 0.063, 0.172, 0.108, '#ffd080');
    const tooth = std({ color: '#d9c794', roughness: 0.35 });
    for (let i = -3; i <= 3; i++) {
      if (i === 1) continue;
      const x = i * 0.024;
      const t = box(0.02, 0.03 - Math.abs(i) * 0.002, 0.01, tooth, x, 0.076 + x * x * 3, 0.145 - x * x * 4.5);
      t.rotation.z = (i % 2) * 0.09;
      head.add(t);
      if (i % 2 === 0) head.add(box(0.017, 0.018, 0.009, tooth, x, 0.037 + x * x * 3.4, 0.138 - x * x * 4.5));
    }

    for (let i = 0; i < 11; i++) {
      const a = i * 2.4, r = 0.02 + (i % 4) * 0.033;
      const f = new Flame(0.17 + (i % 3) * 0.07, 0.6);
      f.position.set(Math.cos(a) * r, 0.29 - r * 0.7, Math.sin(a) * r * 0.9);
      head.add(f);
      this.fire.push(f);
    }
    this.lightAnchor.position.set(0, 0.42, 0.12);
    head.add(this.lightAnchor);
  }

  private static sculptHead(): THREE.BufferGeometry {
    const face: RGB = [0.82, 0.64, 0.38];
    const head: RGB = [0.42, 0.07, 0.035];
    const s = new Sculpt(face);
    s.ellipsoid([0, 0.11, 0.005], [0.138, 0.128, 0.13], 0.02);
    s.ellipsoid([0, 0.25, -0.028], [0.158, 0.152, 0.152], 0.02, head);
    s.ellipsoid([0, 0.17, -0.06], [0.15, 0.15, 0.115], 0.02, head);
    for (let i = 0; i < 7; i++) {
      const a = -1.2 + i * 0.4;
      s.limb([Math.sin(a) * 0.1, 0.28, 0.09 * Math.cos(a) + 0.02], [Math.sin(a) * 0.125, 0.225 - (i % 2) * 0.018, 0.118 * Math.cos(a) + 0.008], 0.03, 0.012, 0.018, head);
    }
    for (const m of [-1, 1]) {
      s.ellipsoid([m * 0.095, 0.093, 0.085], [0.037, 0.032, 0.03], 0.02, [0.72, 0.24, 0.13]);
      s.cutEllipsoid([m * 0.063, 0.172, 0.135], [0.049, 0.05, 0.04], 0.012, [0.2, 0.09, 0.05]);
    }
    s.ellipsoid([0, 0.125, 0.145], [0.017, 0.018, 0.03], 0.012, [0.74, 0.44, 0.24]);
    const grin: number[][] = [];
    for (let i = -4; i <= 4; i++) {
      const x = i * 0.0215;
      grin.push([x, 0.056 + x * x * 3.4, 0.142 - x * x * 4.2]);
    }
    s.cutPath(grin, 0.023, 0.006, SOOT);
    return s.mesh([-0.19, -0.06, -0.21], [0.19, 0.43, 0.2], 0.0068);
  }

  setFire(v: number): void {
    this.burning = v;
  }

  override update(dt: number): void {
    super.update(dt);
    for (const f of this.fire) f.update(this.time * 1.3, this.burning);
  }

  /** Running gait driven by distance covered. */
  run(phase: number): void {
    const s = Math.sin(phase), c = Math.cos(phase);
    this.pose({
      hips: [0.3, 0, s * 0.06],
      legP: [-s * 1.05, 0, 0], legN: [s * 1.05, 0, 0],
      shinP: [0.5 + c * 0.6, 0, 0], shinN: [0.5 - c * 0.6, 0, 0],
      armP: [-1.5 + s * 0.5, 0, 0.5], armN: [-1.5 - s * 0.5, 0, -0.5],
      armPFore: [-0.5, 0, 0], armNFore: [-0.5, 0, 0],
      head: [-0.25, 0, s * 0.18],
    });
  }
}

// -----------------------------------------------------------------------------

export class DameGossamer extends Character {
  private readonly wings: THREE.Group[] = [];
  /** 0 folded, 1 spread. */
  spread = 0.25;
  flutter = 0;

  constructor() {
    super();
    const body = this.joint('body', this.root, 0, 0, 0);
    const fur = std({ color: '#8d7750', roughness: 1 });
    const silk = mapped(tex.fabric('silk', '#5d4a35'), 3, 2, { side: THREE.DoubleSide });
    body.add(mesh(new THREE.LatheGeometry([[0, -0.95], [0.05, -0.86], [0.115, -0.68], [0.135, -0.5], [0.12, -0.32], [0.075, -0.2], [0.11, -0.05], [0.13, 0.06], [0.08, 0.17], [0, 0.2]].map(([r, y]) => new THREE.Vector2(r, y)), 28), silk));
    for (let i = 0; i < 6; i++) {
      const band = mesh(new THREE.TorusGeometry([0.075, 0.115, 0.134, 0.137, 0.127, 0.105][i]!, 0.01, 6, 28), std({ color: '#241509' }), 0, -0.84 + i * 0.1, 0);
      band.rotation.x = Math.PI / 2;
      body.add(band);
    }

    // Collar of fur: instanced spikes around the thorax.
    const spike = new THREE.ConeGeometry(0.012, 0.15, 5);
    spike.translate(0, 0.075, 0);
    const n = 340;
    const inst = new THREE.InstancedMesh(spike, fur, n);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996, v = i / n;
      const y = -0.02 + v * 0.2, r = 0.115 - v * 0.05;
      const dir = new THREE.Vector3(Math.cos(a), -0.35 + v * 1.1, Math.sin(a)).normalize();
      q.setFromUnitVectors(up, dir);
      const s = 0.7 + noise3(i, 1, 1) * 0.7;
      inst.setMatrixAt(i, m.compose(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), q, new THREE.Vector3(1, s, 1)));
      inst.setColorAt(i, c.setHSL(0.1, 0.25, 0.3 + noise3(i, 5, 2) * 0.4));
    }
    inst.castShadow = true;
    body.add(inst);

    const limbMat = std({ color: '#2a1a0f', roughness: 0.5 });
    const hand = waxHand(0.13, 0.0075, [0.16, 0.1, 0.06], SOOT);
    for (const [k, y] of [['', 0.08], ['Low', -0.12]] as const) {
      this.arm(`armP${k}`, body, 1, [0.1, y, 0.02], 0.32, 0.38, 0.014, limbMat, null, hand);
      this.arm(`armN${k}`, body, -1, [0.1, y, 0.02], 0.32, 0.38, 0.014, limbMat, null, hand);
    }

    const wingMat = std({ map: tex.wingTexture(), side: THREE.DoubleSide, alphaTest: 0.5, roughness: 0.95 });
    for (const side of [1, -1]) {
      for (const lower of [0, 1]) {
        const w = new THREE.Group();
        w.position.set(0.05 * side, 0.08 - lower * 0.12, -0.09 - lower * 0.02);
        const p = mesh(new THREE.PlaneGeometry(lower ? 0.85 : 1.15, lower ? 0.75 : 0.95), wingMat);
        p.position.set(side * (lower ? 0.41 : 0.56), lower ? -0.22 : 0.02, 0);
        p.scale.x = side;
        w.add(p);
        w.userData = { side, lower };
        body.add(w);
        this.wings.push(w);
      }
    }

    const head = this.joint('head', body, 0, 0.2, 0.01);
    head.add(mesh(DameGossamer.sculptHead(), wax({ roughness: 0.3 })));
    for (const side of [-1, 1]) {
      const compound = std({ color: '#2b0503', roughness: 0.18, metalness: 0.35, emissive: '#5a0a04', emissiveIntensity: 0.35, flatShading: true });
      const e = mesh(new THREE.IcosahedronGeometry(0.052, 4), compound, side * 0.066, 0.158, 0.068);
      e.scale.set(0.95, 1.25, 0.75);
      e.rotation.y = side * 0.5;
      head.add(e);
      const g = new THREE.Group();
      g.position.set(side * 0.07, 0.165, 0.105);
      head.add(g);
      const glint = new THREE.Sprite(additive(tex.glowTexture(), '#ff5a30', 0));
      glint.scale.setScalar(0.12);
      g.add(glint);
      this.glints.push(glint);
      const feather = plane(0.11, 0.34, std({ map: tex.featherTexture(), alphaTest: 0.35, side: THREE.DoubleSide }), side * 0.1, 0.38, 0.05);
      feather.rotation.set(0.35, side * 0.3, -side * 0.5);
      feather.castShadow = true;
      head.add(feather);
    }
    this.setEyeGlow(0);
  }

  private static sculptHead(): THREE.BufferGeometry {
    const porcelain: RGB = [0.82, 0.77, 0.66];
    const s = new Sculpt(porcelain);
    s.ellipsoid([0, 0.16, 0], [0.098, 0.118, 0.1], 0.02);
    s.ellipsoid([0, 0.065, 0.03], [0.05, 0.06, 0.055], 0.05);
    s.limb([0, 0.15, 0.092], [0, 0.105, 0.112], 0.007, 0.012, 0.02);
    for (const m of [-1, 1]) {
      s.ellipsoid([m * 0.055, 0.09, 0.072], [0.022, 0.016, 0.018], 0.018, [0.62, 0.2, 0.14]);
      s.cutEllipsoid([m * 0.066, 0.158, 0.09], [0.047, 0.062, 0.04], 0.01, SOOT);
    }
    // A small rosebud mouth over a vertical split that should not be there.
    s.ellipsoid([0, 0.07, 0.087], [0.016, 0.009, 0.01], 0.006, [0.45, 0.05, 0.04]);
    s.cutPath([[0, 0.078, 0.108], [0, 0.03, 0.094], [0, 0.0, 0.07]], 0.0045, 0.004, SOOT);
    return s.mesh([-0.13, -0.03, -0.13], [0.13, 0.3, 0.14], 0.0052);
  }

  override update(dt: number): void {
    super.update(dt);
    for (const w of this.wings) {
      const { side, lower } = w.userData as { side: number; lower: number };
      const beat = Math.sin(this.time * 34 + lower) * 0.4 * this.flutter + Math.sin(this.time * 1.3 + lower) * 0.05;
      const open = this.spread;
      w.rotation.y = side * (1.42 - open * 1.5 + beat);
      w.rotation.z = side * (-0.65 + open * (lower ? 0.35 : 0.95));
    }
  }
}

// -----------------------------------------------------------------------------

export class Snuffer extends Character {
  constructor() {
    super();
    const coat = mapped(tex.fabric('coat', '#1b1917'), 5, 4, { side: THREE.DoubleSide, roughness: 0.95 });
    const body = this.joint('body', this.root, 0, 0, 0);
    body.add(mesh(pleated([[0.36, 0.02], [0.3, 0.5], [0.22, 1.0], [0.19, 1.2]], 13, 0.12), coat));
    const chest = this.joint('chest', body, 0, 1.2, 0);
    chest.add(mesh(new THREE.LatheGeometry([[0.19, 0], [0.21, 0.2], [0.27, 0.46], [0.26, 0.56], [0.12, 0.65], [0.07, 0.7]].map(([r, y]) => new THREE.Vector2(r, y)), 36), coat));
    chest.scale.z = 0.8;
    for (let i = 0; i < 6; i++) chest.add(ball(0.015, mats.brass(), 0.05, 0.08 + i * 0.08, 0.215 + Math.min(i, 5) * 0.012, 10));
    const glove = wax({ roughness: 0.8 });
    const hand = waxHand(0.21, 0.014, [0.12, 0.1, 0.09], [0.05, 0.04, 0.035]);
    this.arm('armP', chest, 1, [0.29, 0.5, 0], 0.5, 0.52, 0.036, glove, coat, hand);
    this.arm('armN', chest, -1, [0.29, 0.5, 0], 0.5, 0.52, 0.036, glove, coat, hand);

    const head = this.joint('head', chest, 0, 0.68, 0);
    const brass = mapped(tex.metal('bell', '#7b5b26', 14), 2, 1, { metalness: 0.8, roughness: 0.38 });
    const inner = std({ color: '#3a2612', metalness: 0.4, roughness: 0.55, side: THREE.BackSide });
    const profile = ([[0.335, -0.02], [0.325, 0.03], [0.285, 0.12], [0.2, 0.38], [0.1, 0.7], [0.035, 0.9], [0.0, 0.93]] as const).map(([r, y]) => new THREE.Vector2(r, y));
    head.add(mesh(new THREE.LatheGeometry(profile, 56), brass));
    head.add(mesh(new THREE.LatheGeometry(profile.map((v) => new THREE.Vector2(Math.max(0, v.x - 0.012), v.y)), 40), inner));
    const rim = mesh(new THREE.TorusGeometry(0.335, 0.016, 10, 56), brass, 0, -0.02, 0);
    rim.rotation.x = Math.PI / 2;
    head.add(rim, ball(0.045, brass, 0, 0.95, 0, 16));
    for (const [r, y] of [[0.262, 0.2], [0.152, 0.53]] as const) {
      const band = mesh(new THREE.TorusGeometry(r, 0.01, 8, 48), mats.iron(), 0, y, 0);
      band.rotation.x = Math.PI / 2;
      head.add(band);
    }
    // Inside: a ring of every candle he has ever put out.
    const stub = std({ color: '#b39c63', roughness: 0.55 });
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2, l = 0.06 + noise3(i * 2.3, 0, 4) * 0.07;
      const c = cyl(0.016, 0.01, l, stub, Math.cos(a) * 0.255, 0.05 - l * 0.4, Math.sin(a) * 0.255, 8);
      c.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25);
      head.add(c);
      const w = cyl(0.002, 0.002, 0.02, mats.soot(), Math.cos(a) * 0.255, 0.04 - l * 0.9, Math.sin(a) * 0.255, 4);
      head.add(w);
    }
    const iris = tex.irisTexture('snuff', '#fff6d8', '#c8a04a', 0.3);
    this.eye(head, iris, 0.03, -0.075, 0.012, 0.15, '#fff0c0');
    this.eye(head, iris, 0.03, 0.075, 0.012, 0.15, '#fff0c0');
    head.add(cyl(0.075, 0.09, 0.2, mats.soot(), 0, -0.02, 0, 12));
  }
}

// -----------------------------------------------------------------------------

/** The unlit child: a wax figure with a wick and no face. Harmless. Probably. */
export class Taper extends Character {
  constructor() {
    super();
    const s = new Sculpt([0.7, 0.62, 0.46]);
    s.ellipsoid([0, 0.86, 0], [0.1, 0.125, 0.105], 0.02);
    s.limb([0, 0.76, 0], [0, 0.66, 0], 0.035, 0.045, 0.03);
    s.limb([0, 0.62, 0], [0, 0.3, 0.01], 0.085, 0.125, 0.05);
    for (const m of [-1, 1]) {
      s.limb([m * 0.1, 0.62, 0], [m * 0.15, 0.4, 0.04], 0.03, 0.022, 0.03);
      s.limb([m * 0.055, 0.3, 0], [m * 0.06, 0.03, 0], 0.045, 0.034, 0.03);
      s.cutEllipsoid([m * 0.036, 0.872, 0.1], [0.022, 0.016, 0.022], 0.018, [0.4, 0.32, 0.2]);
    }
    for (let i = 0; i < 14; i++) {
      const a = i * 0.449 + 0.2, n = noise3(i * 4.1, 7, 1);
      s.drip([Math.cos(a) * 0.075, 0.95, Math.sin(a) * 0.08], [Math.cos(a) * 0.105, 0.88 - n * 0.14, Math.sin(a) * 0.11], 0.011, 0.012);
      s.drip([Math.cos(a) * 0.115, 0.34, Math.sin(a) * 0.115], [Math.cos(a) * 0.115, 0.24 - n * 0.12, Math.sin(a) * 0.115], 0.014, 0.02);
    }
    s.ellipsoid([0, 0.02, 0.01], [0.17, 0.025, 0.15], 0.04);
    const head = this.joint('head', this.root, 0, 0, 0);
    head.add(mesh(s.mesh([-0.22, -0.02, -0.2], [0.22, 1.02, 0.2], 0.0095), wax({ roughness: 0.45 })));
    head.add(cyl(0.006, 0.007, 0.07, mats.soot(), 0, 1.0, 0, 6));
  }
}
