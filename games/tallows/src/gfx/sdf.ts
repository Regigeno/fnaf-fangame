import * as THREE from 'three';

/**
 * A tiny signed-distance-field sculpting kit. Shapes are blended with smooth
 * unions and carved with smooth subtractions, then meshed with surface nets.
 * It is how the wax characters get soft, melted, organic forms with no
 * external model files.
 */

export type RGB = readonly [number, number, number];

interface Part {
  dist: (x: number, y: number, z: number) => number;
  k: number;
  cut: boolean;
  color: RGB | null;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

function hash3(x: number, y: number, z: number): number {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Value noise in [0, 1]. */
export function noise3(x: number, y: number, z: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const sm = (t: number) => t * t * (3 - 2 * t);
  const u = sm(x - xi), v = sm(y - yi), w = sm(z - zi);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(
    l(l(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), u), l(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), u), v),
    l(l(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), u), l(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), u), v),
    w,
  );
}

export class Sculpt {
  private parts: Part[] = [];

  constructor(private readonly base: RGB) {}

  private push(dist: Part['dist'], k: number, color: RGB | null, cut: boolean): this {
    this.parts.push({ dist, k: Math.max(k, 1e-5), color, cut });
    return this;
  }

  ellipsoid(c: readonly number[], r: readonly number[], k = 0, color: RGB | null = null, cut = false): this {
    const [cx, cy, cz] = c as [number, number, number];
    const [rx, ry, rz] = r as [number, number, number];
    const small = Math.min(rx, ry, rz);
    return this.push((x, y, z) => {
      const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz;
      const k0 = Math.sqrt(px * px + py * py + pz * pz);
      if (k0 < 1e-4) return -small;
      const qx = px / rx, qy = py / ry, qz = pz / rz;
      return (k0 * (k0 - 1)) / Math.sqrt(qx * qx + qy * qy + qz * qz);
    }, k, color, cut);
  }

  /** A capsule whose radius goes from ra at a to rb at b. */
  limb(a: readonly number[], b: readonly number[], ra: number, rb: number, k = 0, color: RGB | null = null, cut = false): this {
    const [ax, ay, az] = a as [number, number, number];
    const dx = b[0]! - ax, dy = b[1]! - ay, dz = b[2]! - az;
    const inv = 1 / Math.max(1e-9, dx * dx + dy * dy + dz * dz);
    return this.push((x, y, z) => {
      const px = x - ax, py = y - ay, pz = z - az;
      const t = clamp01((px * dx + py * dy + pz * dz) * inv);
      const ex = px - dx * t, ey = py - dy * t, ez = pz - dz * t;
      return Math.sqrt(ex * ex + ey * ey + ez * ez) - (ra + (rb - ra) * t);
    }, k, color, cut);
  }

  /** A run of wax: a thin trail ending in a heavier bead. */
  drip(a: readonly number[], b: readonly number[], r: number, k = 0.012, color: RGB | null = null): this {
    this.limb(a, b, r, r * 0.55, k, color);
    return this.ellipsoid(b, [r * 0.95, r * 1.35, r * 0.95], k * 0.6, color);
  }

  cutEllipsoid(c: readonly number[], r: readonly number[], k: number, color: RGB): this {
    return this.ellipsoid(c, r, k, color, true);
  }

  cutPath(points: readonly (readonly number[])[], r: number, k: number, color: RGB): this {
    for (let i = 1; i < points.length; i++) this.limb(points[i - 1]!, points[i]!, r, r, k, color, true);
    return this;
  }

  private at(x: number, y: number, z: number): number {
    let d = 1e3;
    for (const p of this.parts) {
      const b = p.dist(x, y, z);
      if (p.cut) {
        const h = clamp01(0.5 - (0.5 * (d + b)) / p.k);
        d = d + (-b - d) * h + p.k * h * (1 - h);
      } else {
        const h = clamp01(0.5 + (0.5 * (b - d)) / p.k);
        d = b + (d - b) * h - p.k * h * (1 - h);
      }
    }
    return d;
  }

  private colorAt(x: number, y: number, z: number, out: number[]): void {
    let d = 1e3;
    let [r, g, bl] = this.base;
    for (const p of this.parts) {
      const b = p.dist(x, y, z);
      const c = p.color ?? (p.cut ? null : this.base);
      let mix: number;
      if (p.cut) {
        const h = clamp01(0.5 - (0.5 * (d + b)) / p.k);
        d = d + (-b - d) * h + p.k * h * (1 - h);
        mix = h;
      } else {
        const h = clamp01(0.5 + (0.5 * (b - d)) / p.k);
        d = b + (d - b) * h - p.k * h * (1 - h);
        mix = 1 - h;
      }
      if (c && mix > 0) {
        r += (c[0] - r) * mix;
        g += (c[1] - g) * mix;
        bl += (c[2] - bl) * mix;
      }
    }
    const mottled = 0.86 + 0.2 * noise3(x * 22, y * 16, z * 22) + 0.06 * noise3(x * 90, y * 90, z * 90);
    // Palette values are authored in sRGB; vertex colours are read as linear.
    out.push((r * mottled) ** 2.2, (g * mottled) ** 2.2, (bl * mottled) ** 2.2);
  }

  mesh(min: readonly number[], max: readonly number[], cell: number): THREE.BufferGeometry {
    const [x0, y0, z0] = min as [number, number, number];
    const nx = Math.ceil((max[0]! - x0) / cell) + 1;
    const ny = Math.ceil((max[1]! - y0) / cell) + 1;
    const nz = Math.ceil((max[2]! - z0) / cell) + 1;
    const grid = new Float32Array(nx * ny * nz);
    const idx = (i: number, j: number, k: number) => i + nx * (j + ny * k);

    // Sample block by block, skipping blocks the surface cannot reach.
    const B = 4;
    const reach = cell * B * 1.25;
    for (let bk = 0; bk < nz; bk += B)
      for (let bj = 0; bj < ny; bj += B)
        for (let bi = 0; bi < nx; bi += B) {
          const d = this.at(x0 + (bi + 1.5) * cell, y0 + (bj + 1.5) * cell, z0 + (bk + 1.5) * cell);
          const far = Math.abs(d) > reach;
          for (let k = bk; k < Math.min(nz, bk + B); k++)
            for (let j = bj; j < Math.min(ny, bj + B); j++)
              for (let i = bi; i < Math.min(nx, bi + B); i++)
                grid[idx(i, j, k)] = far ? d : this.at(x0 + i * cell, y0 + j * cell, z0 + k * cell);
        }

    const verts: number[] = [];
    const normals: number[] = [];
    const colors: number[] = [];
    const index: number[] = [];
    const cellVert = new Int32Array(nx * ny * nz).fill(-1);
    const corner = [0, 0, 0, 0, 0, 0, 0, 0];
    const edges = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];

    for (let k = 0; k < nz - 1; k++)
      for (let j = 0; j < ny - 1; j++)
        for (let i = 0; i < nx - 1; i++) {
          let mask = 0;
          for (let c = 0; c < 8; c++) {
            const v = grid[idx(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]!;
            corner[c] = v;
            if (v < 0) mask |= 1 << c;
          }
          if (mask === 0 || mask === 255) continue;
          let sx = 0, sy = 0, sz = 0, n = 0;
          for (let e = 0; e < 24; e += 2) {
            const a = edges[e]!, b = edges[e + 1]!;
            const va = corner[a]!, vb = corner[b]!;
            if (va < 0 === vb < 0) continue;
            const t = va / (va - vb);
            sx += (a & 1) + ((b & 1) - (a & 1)) * t;
            sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
            sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
            n++;
          }
          const x = x0 + (i + sx / n) * cell;
          const y = y0 + (j + sy / n) * cell;
          const z = z0 + (k + sz / n) * cell;
          cellVert[idx(i, j, k)] = verts.length / 3;
          verts.push(x, y, z);
          const e = cell * 0.7;
          const gx = this.at(x + e, y, z) - this.at(x - e, y, z);
          const gy = this.at(x, y + e, z) - this.at(x, y - e, z);
          const gz = this.at(x, y, z + e) - this.at(x, y, z - e);
          const l = Math.hypot(gx, gy, gz) || 1;
          normals.push(gx / l, gy / l, gz / l);
          this.colorAt(x, y, z, colors);
        }

    const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
      if (a < 0 || b < 0 || c < 0 || d < 0) return;
      if (flip) index.push(a, c, b, a, d, c);
      else index.push(a, b, c, a, c, d);
    };
    for (let k = 1; k < nz - 1; k++)
      for (let j = 1; j < ny - 1; j++)
        for (let i = 1; i < nx - 1; i++) {
          const inside = grid[idx(i, j, k)]! < 0;
          if (inside !== grid[idx(i + 1, j, k)]! < 0)
            quad(cellVert[idx(i, j - 1, k - 1)]!, cellVert[idx(i, j, k - 1)]!, cellVert[idx(i, j, k)]!, cellVert[idx(i, j - 1, k)]!, !inside);
          if (inside !== grid[idx(i, j + 1, k)]! < 0)
            quad(cellVert[idx(i - 1, j, k - 1)]!, cellVert[idx(i - 1, j, k)]!, cellVert[idx(i, j, k)]!, cellVert[idx(i, j, k - 1)]!, !inside);
          if (inside !== grid[idx(i, j, k + 1)]! < 0)
            quad(cellVert[idx(i - 1, j - 1, k)]!, cellVert[idx(i, j - 1, k)]!, cellVert[idx(i, j, k)]!, cellVert[idx(i - 1, j, k)]!, !inside);
        }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(index);
    return geo;
  }
}

/** Adds a morph target built from a per-vertex displacement. */
export function addMorph(geo: THREE.BufferGeometry, offset: (x: number, y: number, z: number) => readonly [number, number, number]): void {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const out = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const [dx, dy, dz] = offset(pos.getX(i), pos.getY(i), pos.getZ(i));
    out[i * 3] = dx;
    out[i * 3 + 1] = dy;
    out[i * 3 + 2] = dz;
  }
  geo.morphTargetsRelative = true;
  (geo.morphAttributes.position ??= []).push(new THREE.BufferAttribute(out, 3));
}
