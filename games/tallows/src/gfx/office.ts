import * as THREE from 'three';
import type { Side } from '../game/sim';
import * as tex from './textures';
import { Dust, type Spot } from './rooms';
import {
  Flame, ball, box, candle, chair, curtain, cyl, framed, mapped, mats, mesh, plane, pleated, poster, std, tube,
} from './kit';

export type OfficeControl = 'doorL' | 'doorR' | 'hallL' | 'hallR' | 'lamp' | 'monitor' | 'phone' | 'doll' | 'news' | 'note';

const W = 6.2, D = 6, H = 3;
const DOOR_Z = -1.35, DOOR_W = 1.35, DOOR_H = 2.35;

/** The night office: desk, two iron-curtained doorways, a flue hatch overhead. */
export class Office {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(66, 16 / 9, 0.04, 40);
  readonly controls: THREE.Object3D[] = [];
  readonly charLight = new THREE.PointLight('#ff9a3d', 0, 7, 1.5);
  readonly spots: Record<'doorL' | 'doorR' | 'hatch', Spot> = {
    doorL: { at: [-W / 2 - 0.95, 0, DOOR_Z - 0.05], yaw: Math.PI / 2 - 0.25 },
    doorR: { at: [W / 2 + 0.95, 0, DOOR_Z - 0.05], yaw: -Math.PI / 2 + 0.25 },
    hatch: { at: [0, 3.35, -2.15], yaw: 0 },
  };
  readonly dustPuff: Dust;

  private readonly doors: Record<Side, THREE.Object3D>;
  private readonly doorY: Record<Side, number> = { L: 1, R: 1 };
  private readonly hall: Record<Side, THREE.SpotLight>;
  private readonly lampLight: THREE.SpotLight;
  private readonly lampFill: THREE.PointLight;
  private readonly lampBulb: THREE.MeshStandardMaterial;
  private readonly candleLight: THREE.PointLight;
  private readonly candleBody: THREE.Mesh;
  private readonly candleTop = new THREE.Group();
  private readonly flame: Flame;
  private readonly crtLight: THREE.PointLight;
  private readonly crtMat: THREE.MeshStandardMaterial;
  private readonly hemi: THREE.HemisphereLight;
  private readonly hatch: THREE.Group[] = [];
  private readonly buttons: Record<string, THREE.MeshStandardMaterial> = {};
  private readonly hands: THREE.Object3D[] = [];
  private readonly fan: THREE.Group;
  private readonly swapPoster: THREE.Mesh;
  private readonly phoneLed: THREE.MeshStandardMaterial;
  private readonly bulbs: Record<Side, THREE.MeshStandardMaterial>;
  private readonly doll: THREE.Group;
  private dollSquash = 0;
  private hatchOpen = 0;
  private readonly look = { yaw: 0, pitch: 0 };

  /** Inputs, eased toward each frame. */
  state = {
    doors: { L: false, R: false }, hall: { L: false, R: false }, lamp: true, power: 100, hatch: 0,
    candle: 1, yaw: 0, pitch: 0, lean: 0, hour: 0, minute: 0, phone: false, flicker: 0, alive: true, crt: 1,
  };
  shake = 0;

  constructor() {
    const s = this.scene;
    s.background = new THREE.Color('#020101');
    s.fog = new THREE.FogExp2('#040202', 0.05);
    this.camera.rotation.order = 'YXZ';
    this.hemi = new THREE.HemisphereLight('#4a5070', '#2a1206', 0.32);
    s.add(this.hemi, this.charLight, this.camera);

    const wall = mapped(tex.wallpaper('office', '#3d3222', '#463a28', '#7d6232'), 3, 1.5);
    const dark = mats.darkWood();
    const floor = plane(W, D, mapped(tex.planks('dark', [70, 42, 24]), 2.5, 2.5));
    floor.rotation.x = -Math.PI / 2;
    const ceil = plane(W, D, mapped(tex.plaster('officeceil', '#3a3020'), 2, 2), 0, H, 0);
    ceil.rotation.x = Math.PI / 2;
    s.add(floor, ceil, plane(W, H, wall, 0, H / 2, -D / 2));
    s.add(box(W, 0.95, 0.05, mapped(tex.planks('dark', [70, 42, 24]), 4, 0.8), 0, 0.475, -D / 2 + 0.03), box(W, 0.05, 0.1, dark, 0, 0.97, -D / 2 + 0.05));

    this.doors = { L: this.buildSide('L', wall), R: this.buildSide('R', wall) };
    this.hall = { L: this.buildHall('L'), R: this.buildHall('R') };
    this.bulbs = { L: this.hall.L.userData.bulb, R: this.hall.R.userData.bulb };

    // Desk.
    const top = mapped(tex.planks('desk', [92, 54, 30], 5), 2, 1, { roughness: 0.5 });
    s.add(box(3, 0.06, 0.95, top, 0, 0.82, -1.35), box(2.9, 0.75, 0.05, dark, 0, 0.42, -1.75));
    for (const x of [-1.2, 1.2]) s.add(box(0.5, 0.78, 0.85, dark, x, 0.4, -1.35));

    // Monitor.
    const crt = new THREE.Group();
    const shellMat = std({ color: '#3b3426', roughness: 0.55 });
    crt.add(box(0.64, 0.5, 0.1, shellMat, 0, 0.27, 0), box(0.5, 0.4, 0.34, shellMat, 0, 0.26, -0.2), box(0.42, 0.04, 0.3, shellMat, 0, 0.01, -0.12));
    this.crtMat = std({ color: '#060606', roughness: 0.2, emissive: '#c98f4a', emissiveMap: this.staticTexture(), emissiveIntensity: 0.6 });
    const screen = mesh(new THREE.SphereGeometry(0.9, 24, 16, Math.PI / 2 - 0.29, 0.58, Math.PI / 2 - 0.21, 0.42), this.crtMat, 0, 0.285, -0.798);
    screen.castShadow = false;
    crt.add(screen);
    for (let i = 0; i < 3; i++) crt.add(cyl(0.013, 0.013, 0.02, mats.brass(), 0.29, 0.12 + i * 0.05, 0.05, 10).rotateX(Math.PI / 2));
    crt.position.set(0, 0.85, -1.42);
    s.add(crt);
    this.control('monitor', crt);

    // The candle: burning height is the power gauge.
    const wx = std({ color: '#d8c48d', roughness: 0.4, emissive: '#7a3208', emissiveIntensity: 0.3 });
    const cg = new THREE.CylinderGeometry(0.036, 0.04, 1, 18);
    cg.translate(0, 0.5, 0);
    this.candleBody = mesh(cg, wx, -0.56, 0.875, -1.2);
    s.add(cyl(0.1, 0.075, 0.022, mats.brass(), -0.56, 0.862, -1.2, 24), this.candleBody);
    const loop = mesh(new THREE.TorusGeometry(0.03, 0.007, 6, 16), mats.brass(), -0.67, 0.872, -1.2);
    s.add(loop);
    const pool = mesh(new THREE.SphereGeometry(0.075, 18, 8, 0, 7, 0, 1.1), wx, -0.56, 0.838, -1.2);
    s.add(pool);
    this.candleTop.add(cyl(0.003, 0.003, 0.03, mats.soot(), 0, 0.012, 0, 5));
    for (let i = 0; i < 5; i++) this.candleTop.add(ball(0.013, wx, Math.cos(i * 1.4) * 0.034, -0.012 - (i % 3) * 0.012, Math.sin(i * 1.4) * 0.034, 8));
    this.flame = new Flame(0.1);
    this.flame.position.y = 0.025;
    this.candleTop.add(this.flame);
    this.candleTop.position.set(-0.56, 1.2, -1.2);
    s.add(this.candleTop);
    this.candleLight = new THREE.PointLight('#ff8a30', 1.6, 6, 1.7);
    s.add(this.candleLight);
    for (let i = 0; i < 5; i++) {
      const tick = box(0.02, 0.003, 0.004, mats.soot(), -0.478, 0.875 + ((i + 1) / 5) * 0.34, -1.2);
      s.add(tick);
    }
    s.add(cyl(0.003, 0.003, 0.36, mats.brass(), -0.474, 1.055, -1.2, 6));

    // Banker's lamp.
    const lamp = new THREE.Group();
    this.lampBulb = std({ color: '#2f5138', emissive: '#7fae5a', emissiveIntensity: 0.6, roughness: 0.25, side: THREE.DoubleSide });
    lamp.add(cyl(0.085, 0.1, 0.025, mats.brass(), 0, 0.012, 0, 24), cyl(0.011, 0.011, 0.34, mats.brass(), 0, 0.18, 0, 10));
    const shade = mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.36, 24, 1, true, Math.PI / 2, Math.PI), this.lampBulb, 0, 0.36, 0);
    shade.rotation.z = Math.PI / 2;
    shade.castShadow = false;
    lamp.add(shade);
    lamp.position.set(0.66, 0.85, -1.36);
    lamp.rotation.y = -0.35;
    s.add(lamp);
    this.control('lamp', lamp, 0.24, 0.2);
    this.lampLight = new THREE.SpotLight('#ffd49a', 0, 9, 1.18, 0.8, 1.15);
    this.lampLight.position.set(0.5, 2.55, -1.0);
    this.lampLight.target.position.set(0.05, 0.4, -1.9);
    this.lampLight.castShadow = true;
    this.lampLight.shadow.mapSize.set(1024, 1024);
    this.lampLight.shadow.normalBias = 0.03;
    this.lampFill = new THREE.PointLight('#ffc987', 0, 5, 1.6);
    this.lampFill.position.set(0.66, 1.12, -1.25);
    this.crtLight = new THREE.PointLight('#d79a55', 0.5, 3, 1.8);
    this.crtLight.position.set(0, 1.2, -1.05);
    s.add(this.lampLight, this.lampLight.target, this.lampFill, this.crtLight);

    // Answering machine.
    const phone = new THREE.Group();
    const bake = std({ color: '#1b1512', roughness: 0.35 });
    phone.add(box(0.26, 0.06, 0.2, bake, 0, 0.03, 0), box(0.09, 0.012, 0.05, std({ color: '#5a4a34' }), 0.05, 0.063, -0.03));
    const hs = mesh(new THREE.CapsuleGeometry(0.02, 0.17, 5, 10), bake, -0.065, 0.09, 0);
    hs.rotation.x = Math.PI / 2;
    phone.add(hs, ball(0.03, bake, -0.065, 0.082, 0.09, 10), ball(0.03, bake, -0.065, 0.082, -0.09, 10));
    this.phoneLed = std({ color: '#2a0503', emissive: '#ff2a10', emissiveIntensity: 0 });
    phone.add(ball(0.009, this.phoneLed, 0.09, 0.064, 0.05, 8));
    phone.position.set(-1.0, 0.85, -1.3);
    phone.rotation.y = 0.4;
    s.add(phone);
    this.control('phone', phone);

    // Bobble-headed Wick. Squeaks.
    this.doll = new THREE.Group();
    const red = std({ color: '#7d1c12', roughness: 0.5 });
    const skin = std({ color: '#c19a5c', roughness: 0.4 });
    const head = new THREE.Group();
    head.add(ball(0.05, red, 0, 0.012, -0.006, 18), ball(0.044, skin, 0, -0.006, 0.01, 18), ball(0.009, std({ color: '#a34a28' }), 0, -0.004, 0.055, 10));
    for (const x of [-0.018, 0.018]) head.add(ball(0.009, std({ color: '#e8dfc0', roughness: 0.2 }), x, 0.012, 0.046, 10), ball(0.004, mats.soot(), x, 0.012, 0.0545, 8));
    head.position.y = 0.13;
    this.doll.add(cyl(0.026, 0.034, 0.09, mapped(tex.stripes(), 1, 1), 0, 0.05, 0, 14), cyl(0.045, 0.05, 0.014, mats.darkWood(), 0, 0.007, 0, 18), head);
    this.doll.position.set(1.02, 0.85, -1.12);
    this.doll.rotation.y = -0.6;
    this.doll.userData.head = head;
    s.add(this.doll);
    this.control('doll', this.doll, 0.09, 0.09);

    // Desk clutter.
    s.add(cyl(0.035, 0.03, 0.09, std({ color: '#6b5d40', roughness: 0.4 }), 0.36, 0.895, -1.05, 18));
    const note = plane(0.17, 0.22, std({ map: tex.drawing(1), roughness: 0.9 }), -0.3, 0.8535, -1.03);
    note.rotation.set(-Math.PI / 2, 0, 0.25);
    s.add(note);
    this.control('note', note, 0.12, 0.05);
    const ledger = box(0.24, 0.035, 0.32, std({ color: '#4d1a14', roughness: 0.6 }), 1.25, 0.87, -1.4);
    ledger.rotation.y = 0.3;
    s.add(ledger);

    this.fan = new THREE.Group();
    const cage = mesh(new THREE.TorusGeometry(0.13, 0.006, 6, 30), mats.brass());
    const blades = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const b = box(0.05, 0.115, 0.003, mats.brass(), 0, 0.06, 0);
      b.rotation.y = 0.5;
      const g = new THREE.Group();
      g.rotation.z = (i * Math.PI) / 2;
      g.add(b);
      blades.add(g);
    }
    this.fan.add(cage, cage.clone(), blades, cyl(0.03, 0.03, 0.07, mats.iron(), 0, 0, -0.03, 14).rotateX(Math.PI / 2), cyl(0.01, 0.01, 0.2, mats.iron(), 0, -0.13, -0.03, 8), cyl(0.07, 0.08, 0.02, mats.iron(), 0, -0.23, -0.03, 20));
    this.fan.children[1]!.position.z = 0.03;
    this.fan.userData.blades = blades;
    this.fan.position.set(-1.32, 1.09, -1.55);
    this.fan.rotation.y = 0.5;
    s.add(this.fan);

    // Front wall.
    s.add(box(1.9, 1.15, 0.03, mapped(tex.fabric('cork', '#6d5230'), 2, 1), 0, 1.85, -D / 2 + 0.04));
    for (const [w, h, x, y] of [[1.98, 0.05, 0, 2.43], [1.98, 0.05, 0, 1.27], [0.05, 1.2, -0.97, 1.85], [0.05, 1.2, 0.97, 1.85]] as const) s.add(box(w, h, 0.05, dark, x, y, -D / 2 + 0.05));
    const pin = (map: THREE.Texture, w: number, h: number, x: number, y: number, rz: number) => {
      const p = poster(map, w, h);
      p.position.set(x, y, -D / 2 + 0.062);
      p.rotation.z = rz;
      s.add(p, ball(0.011, std({ color: '#8b1c12', roughness: 0.3 }), x, y + h / 2 - 0.03, -D / 2 + 0.068, 8));
      return p;
    };
    const news = pin(tex.newspaper(), 0.5, 0.62, -0.62, 1.86, 0.04);
    this.control('news', news, 0.3, 0.05);
    pin(tex.drawing(0), 0.36, 0.36, -0.12, 1.99, -0.06);
    pin(tex.drawing(2), 0.34, 0.34, 0.3, 1.66, 0.05);
    pin(tex.posters.rules(), 0.4, 0.56, 0.7, 1.96, 0.03);
    s.add(tube([[-0.62, 2.14, -2.93], [-0.12, 2.14, -2.92], [0.3, 1.8, -2.92], [0.7, 2.2, -2.93]], 0.0025, std({ color: '#8b1c12' }), 30));
    this.swapPoster = poster(tex.posters.tallow(), 0.7, 0.99);
    this.swapPoster.position.set(-1.75, 1.8, -D / 2 + 0.02);
    s.add(this.swapPoster);
    const right = framed(tex.posters.playbill(), 0.62, 0.88);
    right.position.set(1.75, 1.62, -D / 2 + 0.03);
    s.add(right);

    // A wall clock that keeps the real hour of the shift.
    const clock = new THREE.Group();
    const face = mesh(new THREE.CircleGeometry(0.17, 40), std({ map: tex.clockFace(), roughness: 0.6 }), 0, 0, 0.022);
    clock.add(cyl(0.2, 0.2, 0.04, dark, 0, 0, 0, 40).rotateX(Math.PI / 2), face);
    for (const [l, w] of [[0.085, 0.012], [0.13, 0.008]] as const) {
      const hand = new THREE.Group();
      hand.add(box(w, l, 0.004, mats.soot(), 0, l / 2 - 0.01, 0));
      hand.position.z = 0.028 + this.hands.length * 0.004;
      clock.add(hand);
      this.hands.push(hand);
    }
    clock.position.set(1.75, 2.42, -D / 2 + 0.02);
    s.add(clock);

    // Flue hatch in the ceiling, two iron leaves.
    const iron = mats.iron();
    const hx = 0, hz = -2.15, hw = 0.85;
    s.add(box(hw + 0.16, 0.06, 0.08, iron, hx, H - 0.02, hz - hw / 2 - 0.04), box(hw + 0.16, 0.06, 0.08, iron, hx, H - 0.02, hz + hw / 2 + 0.04), box(0.08, 0.06, hw, iron, hx - hw / 2 - 0.04, H - 0.02, hz), box(0.08, 0.06, hw, iron, hx + hw / 2 + 0.04, H - 0.02, hz));
    s.add(plane(hw, hw, new THREE.MeshBasicMaterial({ color: '#000000' }), hx, H - 0.004, hz).rotateX(Math.PI / 2));
    for (const m of [-1, 1]) {
      const leaf = new THREE.Group();
      leaf.position.set(hx + (m * hw) / 2, H - 0.012, hz);
      for (let i = 0; i < 6; i++) leaf.add(box(0.03, 0.02, hw, iron, -m * (0.03 + i * 0.072), 0, 0));
      leaf.add(box(hw / 2, 0.018, 0.04, iron, (-m * hw) / 4, 0, -hw / 2 + 0.05), box(hw / 2, 0.018, 0.04, iron, (-m * hw) / 4, 0, hw / 2 - 0.05));
      leaf.userData.side = m;
      s.add(leaf);
      this.hatch.push(leaf);
    }
    s.add(tube([[-3, 2.8, -2.8], [-1.4, 2.85, -2.8], [1.2, 2.82, -2.8], [3, 2.86, -2.8]], 0.05, iron));

    // Shelving, filing and an empty chair, for the edges of vision.
    s.add(box(0.5, 1.3, 0.55, mapped(tex.metal('cabinet', '#3c4034'), 1, 1, { metalness: 0.3 }), -2.6, 0.65, -2.65), box(0.5, 1.3, 0.55, mapped(tex.metal('cabinet', '#3c4034'), 1, 1, { metalness: 0.3 }), 2.6, 0.65, -2.65));
    for (let i = 0; i < 4; i++) {
      const c = candle(0.1 + (i % 3) * 0.05, 0.026, false, ['#c65b4a', '#d9b85e', '#6f8f7a', '#8a7db0'][i]);
      c.group.position.set(2.45 + (i % 2) * 0.2, 1.3, -2.72 + Math.floor(i / 2) * 0.16);
      s.add(c.group);
    }
    const c = chair(dark, 0.36);
    c.position.set(-2.55, 0, -0.35);
    c.rotation.y = 1.2;
    s.add(c);

    const dust = new Dust(110, [5, 2.8, 4], '#ffcf90', 0.28);
    dust.position.z = -1.5;
    s.add(dust);
    this.dustPuff = new Dust(70, [0.7, 2.1, 0.7], '#d8c09a', 0);
    this.dustPuff.position.set(hx, 0.85, hz + 0.2);
    s.add(this.dustPuff);
    this.scene.userData.dust = dust;
  }

  private staticTexture(): THREE.Texture {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d')!;
    const img = g.createImageData(64, 64);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.random() * 190;
      img.data.set([v, v, v, 255], i);
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 3);
    t.magFilter = THREE.NearestFilter;
    return t;
  }

  /** Registers something clickable, with an invisible, forgiving hit volume. */
  private control(id: OfficeControl, on: THREE.Object3D, r?: number, y = 0.1): void {
    if (r) {
      const hit = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.y = y;
      on.add(hit);
    }
    on.traverse((o) => (o.userData.control = id));
    this.controls.push(on);
  }

  private buildSide(side: Side, wall: THREE.Material): THREE.Object3D {
    const m = side === 'L' ? -1 : 1;
    const s = this.scene;
    const x = (m * W) / 2;
    const zA = DOOR_Z - DOOR_W / 2, zB = DOOR_Z + DOOR_W / 2;
    const slab = (z0: number, z1: number, y0: number, y1: number) => {
      const b = box(0.2, y1 - y0, z1 - z0, wall, x + m * 0.1, (y0 + y1) / 2, (z0 + z1) / 2);
      s.add(b);
    };
    slab(-D / 2, zA, 0, H);
    slab(zB, D / 2, 0, H);
    slab(zA, zB, DOOR_H, H);
    const dark = mats.darkWood();
    s.add(box(0.28, DOOR_H + 0.1, 0.1, dark, x + m * 0.08, DOOR_H / 2, zA - 0.03), box(0.28, DOOR_H + 0.1, 0.1, dark, x + m * 0.08, DOOR_H / 2, zB + 0.03), box(0.28, 0.12, DOOR_W + 0.2, dark, x + m * 0.08, DOOR_H + 0.05, DOOR_Z));
    s.add(poster(tex.sign(side === 'L' ? 'West' : 'East'), 0.6, 0.15).rotateY((-m * Math.PI) / 2).translateZ(0.01));
    const label = s.children[s.children.length - 1]!;
    label.position.set(x - m * 0.07, DOOR_H + 0.22, DOOR_Z);

    const door = box(0.1, DOOR_H, DOOR_W, mats.iron(), x + m * 0.12, DOOR_H / 2, DOOR_Z);
    const skin = std({ map: tex.ironDoor(), bumpMap: tex.ironDoor(), bumpScale: 2, metalness: 0.4, roughness: 0.6 });
    const front = plane(DOOR_W, DOOR_H, skin, -m * 0.052, 0, 0);
    front.rotation.y = (-m * Math.PI) / 2;
    door.add(front);
    s.add(door);

    // Switch plate beside the door.
    const panel = new THREE.Group();
    panel.add(box(0.04, 0.44, 0.24, mats.iron()));
    for (const [i, id, color] of [[0, 'door', '#a32013'], [1, 'hall', '#c98a2a']] as const) {
      const mat = std({ color, emissive: color, emissiveIntensity: 0.25, roughness: 0.35 });
      const btn = mesh(new THREE.CylinderGeometry(0.058, 0.064, 0.035, 24), mat, -m * 0.035, 0.1 - i * 0.2, 0);
      btn.rotation.z = Math.PI / 2;
      const hit = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.34), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.set(-m * 0.06, 0.1 - i * 0.21, 0);
      const g = new THREE.Group();
      g.add(btn, hit);
      panel.add(g);
      this.buttons[`${id}${side}`] = mat;
      this.control(`${id}${side}` as OfficeControl, g);
    }
    panel.position.set(x - m * 0.02, 1.3, zA - 0.3);
    s.add(panel);
    return door;
  }

  private buildHall(side: Side): THREE.SpotLight {
    const m = side === 'L' ? -1 : 1;
    const s = this.scene;
    const x0 = (m * W) / 2 + m * 0.2, len = 3.4, cx = x0 + (m * len) / 2, hw = 2.3;
    const wallMat = side === 'L' ? mapped(tex.wallpaper('red', '#4d1815', '#5a201b', '#8a6630'), 1.6, 1.5) : mapped(tex.brick(), 1.6, 1.4);
    const floor = plane(len, hw, side === 'L' ? mapped(tex.carpet(), 2, 1.5) : mapped(tex.checker(), 1.6, 1.1), cx, 0.002, DOOR_Z);
    floor.rotation.x = -Math.PI / 2;
    const ceil = plane(len, hw, mats.darkWood(), cx, 2.8, DOOR_Z);
    ceil.rotation.x = Math.PI / 2;
    const end = plane(hw, 2.8, wallMat, x0 + m * len, 1.4, DOOR_Z);
    end.rotation.y = (-m * Math.PI) / 2;
    const back = plane(len, 2.8, wallMat, cx, 1.4, DOOR_Z - hw / 2);
    const front = plane(len, 2.8, wallMat, cx, 1.4, DOOR_Z + hw / 2);
    front.rotation.y = Math.PI;
    s.add(floor, ceil, end, back, front);
    const pic = framed(side === 'L' ? tex.posters.wick() : tex.posters.tallow(), 0.66, 0.93);
    pic.position.set(x0 + m * (len - 0.03), 1.6, DOOR_Z - 0.35);
    pic.rotation.y = (-m * Math.PI) / 2;
    s.add(pic);
    if (side === 'L') {
      const drape = curtain(1, 2.6, 4, mapped(tex.fabric('velvet', '#6a1512'), 3, 3));
      drape.position.set(x0 + m * 1.9, 1.35, DOOR_Z - hw / 2 + 0.14);
      s.add(drape);
    } else {
      s.add(tube([[x0, 2.6, DOOR_Z - 1], [x0 + len, 2.6, DOOR_Z - 1]], 0.05, mats.iron()));
    }

    const bulb = std({ color: '#d8c79a', emissive: '#ffcf8a', emissiveIntensity: 0 });
    const b = ball(0.055, bulb, x0 + m * 0.55, 2.55, DOOR_Z, 14);
    b.castShadow = false;
    s.add(b, cyl(0.006, 0.006, 0.25, mats.soot(), x0 + m * 0.55, 2.7, DOOR_Z, 4));
    // The lamp hangs between door and visitor, so faces are lit from the front.
    const l = new THREE.SpotLight('#ffdca6', 0, 7, 1.15, 0.6, 1.2);
    l.position.set(x0 + m * 0.02, 2.5, DOOR_Z + 0.15);
    l.target.position.set(x0 + m * 1.5, 0.9, DOOR_Z);
    l.castShadow = true;
    l.shadow.mapSize.set(1024, 1024);
    l.shadow.normalBias = 0.03;
    l.shadow.camera.near = 0.1;
    l.userData.bulb = bulb;
    s.add(l, l.target);
    return l;
  }

  setPoster(which: 'tallow' | 'blank'): void {
    (this.swapPoster.material as THREE.MeshStandardMaterial).map = which === 'tallow' ? tex.posters.tallow() : tex.posters.blank();
  }

  squeak(): void {
    this.dollSquash = 1;
  }

  /** Puts the flue leaves and doors where they should be immediately. */
  snap(): void {
    for (const s of ['L', 'R'] as const) this.doorY[s] = this.state.doors[s] ? 0 : 1;
    this.hatchOpen = this.state.hatch;
    this.look.yaw = this.state.yaw;
    this.look.pitch = this.state.pitch;
  }

  get view(): { yaw: number; pitch: number } {
    return this.look;
  }

  update(t: number, dt: number): void {
    const st = this.state;
    const ease = (rate: number) => 1 - Math.exp(-dt * rate);

    for (const s of ['L', 'R'] as const) {
      const target = st.doors[s] ? 0 : 1;
      const v = this.doorY[s];
      this.doorY[s] = target < v ? Math.max(target, v - dt * 5.5) : Math.min(target, v + dt * 2.2);
      this.doors[s].position.y = DOOR_H / 2 + this.doorY[s] * (DOOR_H - 0.06);
      const buzz = 0.82 + 0.18 * +(Math.sin(t * 47) * Math.sin(t * 13) > -0.4);
      const on = st.hall[s] ? buzz : 0;
      this.hall[s].intensity = 17 * on;
      this.bulbs[s].emissiveIntensity = 3 * on;
      this.buttons[`door${s}`]!.emissiveIntensity = !st.alive ? 0 : st.doors[s] ? 1.7 : 0.3;
      this.buttons[`hall${s}`]!.emissiveIntensity = !st.alive ? 0 : st.hall[s] ? 1.7 : 0.3;
    }

    const brown = 1 - st.flicker * (0.35 + 0.65 * +(Math.sin(t * 38) * Math.sin(t * 9.7) > 0.1));
    const lamp = st.lamp ? brown : 0;
    this.lampLight.intensity = 34 * lamp;
    this.lampFill.intensity = 2.6 * lamp;
    this.lampBulb.emissiveIntensity = 0.75 * lamp;
    this.hemi.intensity = 0.16 + 0.45 * lamp;

    const h = 0.02 + 0.34 * (st.power / 100);
    this.candleBody.scale.y = h;
    this.candleTop.position.y = 0.875 + h;
    const flick = this.flame.update(t, st.candle);
    this.candleLight.position.set(-0.56 + Math.sin(t * 7) * 0.01, 0.875 + h + 0.1, -1.14);
    this.candleLight.intensity = 2.2 * flick;

    const crt = st.alive ? st.crt : 0;
    this.crtMat.emissiveMap!.offset.set(Math.random(), Math.random());
    this.crtMat.emissiveIntensity = 0.55 * crt;
    this.crtLight.intensity = (0.5 + Math.random() * 0.12) * crt;

    this.hatchOpen += (st.hatch - this.hatchOpen) * ease(2.6);
    const rattle = st.hatch > 0 && st.hatch < 0.3 ? Math.sin(t * 40) * 0.02 : 0;
    for (const leaf of this.hatch) leaf.rotation.z = -leaf.userData.side * -(this.hatchOpen * 1.5 + rattle);

    this.phoneLed.emissiveIntensity = st.phone ? 2.5 * +(Math.sin(t * 6) > 0) : 0;
    const total = st.hour + st.minute;
    this.hands[0]!.rotation.z = -((total % 12) / 12) * Math.PI * 2;
    this.hands[1]!.rotation.z = -(total % 1) * Math.PI * 2;
    if (st.alive) (this.fan.userData.blades as THREE.Group).rotation.z += dt * 19;
    this.fan.rotation.y = 0.5 + Math.sin(t * 0.5) * 0.35 * +st.alive;

    this.dollSquash = Math.max(0, this.dollSquash - dt * 3);
    this.doll.scale.set(1 + this.dollSquash * 0.2, 1 - this.dollSquash * 0.3, 1 + this.dollSquash * 0.2);
    (this.doll.userData.head as THREE.Group).rotation.z = Math.sin(t * 9) * 0.2 * this.dollSquash + Math.sin(t * 1.1) * 0.03;

    (this.scene.userData.dust as Dust).update(t, dt);
    const puff = this.dustPuff.material as THREE.PointsMaterial;
    puff.opacity += ((this.hatchOpen > 0.1 ? 0.55 : 0) - puff.opacity) * ease(3);
    this.dustPuff.visible = puff.opacity > 0.02;
    if (this.dustPuff.visible) this.dustPuff.update(t * 3, dt * 14);

    // Head movement: look, breathe, lean to the monitor, shake.
    this.look.yaw += (st.yaw - this.look.yaw) * ease(7);
    this.look.pitch += (st.pitch - this.look.pitch) * ease(7);
    const l = st.lean * st.lean * (3 - 2 * st.lean);
    const breathe = Math.sin(t * 1.25) * 0.006;
    this.shake = Math.max(0, this.shake - dt * 1.8);
    const sh = this.shake * this.shake;
    this.camera.position.set(
      (Math.random() - 0.5) * 0.09 * sh,
      1.28 + breathe - 0.13 * l + (Math.random() - 0.5) * 0.09 * sh,
      0.25 - 1.05 * l,
    );
    this.camera.rotation.set(
      this.look.pitch * (1 - l) - 0.03 * l + (Math.random() - 0.5) * 0.06 * sh,
      -this.look.yaw * (1 - l),
      Math.sin(t * 0.6) * 0.002 + (Math.random() - 0.5) * 0.09 * sh,
    );
  }
}

/** What stands in the dipping room until two o'clock. */
export function sheet(): THREE.Group {
  const g = new THREE.Group();
  const cloth = mapped(tex.fabric('dustsheet', '#77705e'), 3, 3, { side: THREE.DoubleSide });
  g.add(mesh(pleated([[0.52, 0.03], [0.42, 0.8], [0.36, 1.5], [0.33, 1.9], [0.12, 2.6], [0.01, 2.72]], 9, 0.2), cloth));
  return g;
}
