import type { CityModel, Prop } from '../citygen/types';

// 空間ハッシュグリッド + 円 vs AABB / 円 vs 円 の押し出し。
// 障害物はすべて静的なので構築後の更新はない。three.js には依存しない。
const CELL = 16;
const KEY_STRIDE = 4096;

interface Box {
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
  height: number;
}

interface Circle {
  x: number;
  z: number;
  r: number;
}

interface Cell {
  boxes: Box[];
  circles: Circle[];
}

interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export type CollisionSource = Pick<CityModel, 'size' | 'buildings' | 'props'>;

const clamp = (v: number, lo: number, hi: number): number => Math.min(Math.max(v, lo), hi);

function propRadius(p: Prop): number {
  if (p.kind === 'lamp') return 0.25;
  if (p.kind === 'tree') return 0.3;
  return 0; // ベンチは衝突対象外（設計どおり）
}

// slab 法。box は y ∈ [0, height]。ヒットした距離 t を返す。
function rayBoxT(o: Vec3Like, d: Vec3Like, b: Box, maxDist: number): number | null {
  let tmin = 0;
  let tmax = maxDist;
  const axes: Array<[number, number, number, number]> = [
    [o.x, d.x, b.minX, b.maxX],
    [o.y, d.y, 0, b.height],
    [o.z, d.z, b.minZ, b.maxZ],
  ];
  for (const [ov, dv, lo, hi] of axes) {
    if (Math.abs(dv) < 1e-9) {
      if (ov < lo || ov > hi) return null;
      continue;
    }
    let t1 = (lo - ov) / dv;
    let t2 = (hi - ov) / dv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }
  return tmin > 1e-6 ? tmin : null;
}

export class CollisionWorld {
  private readonly cells = new Map<number, Cell>();
  private readonly half: number;

  constructor(city: CollisionSource) {
    this.half = city.size / 2;
    for (const b of city.buildings) {
      this.addBox({
        minX: b.x - b.width / 2,
        maxX: b.x + b.width / 2,
        minZ: b.z - b.depth / 2,
        maxZ: b.z + b.depth / 2,
        height: b.height,
      });
    }
    for (const p of city.props) {
      const r = propRadius(p);
      if (r > 0) this.addCircle({ x: p.x, z: p.z, r: r * p.scale });
    }
  }

  private cellIndex(v: number): number {
    return Math.floor((v + this.half) / CELL);
  }

  private cellAt(ix: number, iz: number, create: boolean): Cell | undefined {
    const key = ix * KEY_STRIDE + iz;
    let cell = this.cells.get(key);
    if (!cell && create) {
      cell = { boxes: [], circles: [] };
      this.cells.set(key, cell);
    }
    return cell;
  }

  private addBox(box: Box): void {
    for (let ix = this.cellIndex(box.minX); ix <= this.cellIndex(box.maxX); ix++) {
      for (let iz = this.cellIndex(box.minZ); iz <= this.cellIndex(box.maxZ); iz++) {
        this.cellAt(ix, iz, true)!.boxes.push(box);
      }
    }
  }

  private addCircle(c: Circle): void {
    for (let ix = this.cellIndex(c.x - c.r); ix <= this.cellIndex(c.x + c.r); ix++) {
      for (let iz = this.cellIndex(c.z - c.r); iz <= this.cellIndex(c.z + c.r); iz++) {
        this.cellAt(ix, iz, true)!.circles.push(c);
      }
    }
  }

  private cellsIn(minX: number, minZ: number, maxX: number, maxZ: number): Cell[] {
    const out: Cell[] = [];
    for (let ix = this.cellIndex(minX); ix <= this.cellIndex(maxX); ix++) {
      for (let iz = this.cellIndex(minZ); iz <= this.cellIndex(maxZ); iz++) {
        const cell = this.cellAt(ix, iz, false);
        if (cell) out.push(cell);
      }
    }
    return out;
  }

  // 円 (x, z, r) の貫通をすべて解決した位置を返す。
  // 押し出しは本質的に「壁ずり」になる（法線成分のみ打ち消される）。
  // 複数同時衝突（角・密集部）のため最大 3 回反復する。
  resolveCircle(x: number, z: number, r: number): { x: number; z: number } {
    x = clamp(x, -this.half + r, this.half - r);
    z = clamp(z, -this.half + r, this.half - r);

    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      for (const cell of this.cellsIn(x - r, z - r, x + r, z + r)) {
        for (const b of cell.boxes) {
          const px = clamp(x, b.minX, b.maxX);
          const pz = clamp(z, b.minZ, b.maxZ);
          const dx = x - px;
          const dz = z - pz;
          const d2 = dx * dx + dz * dz;
          if (d2 > 1e-12) {
            if (d2 < r * r) {
              const d = Math.sqrt(d2);
              const push = (r - d) / d;
              x += dx * push;
              z += dz * push;
              moved = true;
            }
          } else {
            // 中心が AABB 内部: 最小貫通軸方向へ脱出
            const left = x - b.minX;
            const right = b.maxX - x;
            const near = z - b.minZ;
            const far = b.maxZ - z;
            const m = Math.min(left, right, near, far);
            if (m === left) x = b.minX - r;
            else if (m === right) x = b.maxX + r;
            else if (m === near) z = b.minZ - r;
            else z = b.maxZ + r;
            moved = true;
          }
        }
        for (const c of cell.circles) {
          const dx = x - c.x;
          const dz = z - c.z;
          const rr = r + c.r;
          const d2 = dx * dx + dz * dz;
          if (d2 < rr * rr) {
            const d = Math.sqrt(d2);
            if (d < 1e-6) {
              x += rr;
            } else {
              const push = (rr - d) / d;
              x += dx * push;
              z += dz * push;
            }
            moved = true;
          }
        }
      }
      x = clamp(x, -this.half + r, this.half - r);
      z = clamp(z, -this.half + r, this.half - r);
      if (!moved) break;
    }
    return { x, z };
  }

  // カメラ遮蔽用。origin から dir（正規化済み）方向にレイを飛ばし、
  // 最初に建物へヒットする距離を返す。ヒットなしなら null。
  raycast(origin: Vec3Like, dir: Vec3Like, maxDist: number): number | null {
    const ex = origin.x + dir.x * maxDist;
    const ez = origin.z + dir.z * maxDist;
    let best: number | null = null;
    const seen = new Set<Box>();
    const cells = this.cellsIn(
      Math.min(origin.x, ex),
      Math.min(origin.z, ez),
      Math.max(origin.x, ex),
      Math.max(origin.z, ez),
    );
    for (const cell of cells) {
      for (const b of cell.boxes) {
        if (seen.has(b)) continue;
        seen.add(b);
        const t = rayBoxT(origin, dir, b, maxDist);
        if (t !== null && (best === null || t < best)) best = t;
      }
    }
    return best;
  }
}
