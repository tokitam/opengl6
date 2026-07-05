import { describe, expect, it, vi } from 'vitest';
import { generateCity } from '../src/citygen/generateCity';
import { CollisionWorld } from '../src/collision/CollisionWorld';
import { subRng } from '../src/citygen/rng';
import { findSpawnPoint, type SpawnPointOpts } from '../src/game/spawnPoint';

const city = generateCity(12345);
const world = new CollisionWorld(city);
const player = { x: city.spawn.x, z: city.spawn.z };
const opts: SpawnPointOpts = {
  distMin: 30,
  distMax: 120,
  clearRadius: 1.0,
  edgeMargin: 5,
  maxAttempts: 100,
};

// 建物 AABB から点までの距離（外側のみ正）
const distToBuilding = (x: number, z: number, b: (typeof city.buildings)[number]): number => {
  const dx = Math.max(b.x - b.width / 2 - x, 0, x - (b.x + b.width / 2));
  const dz = Math.max(b.z - b.depth / 2 - z, 0, z - (b.z + b.depth / 2));
  return Math.hypot(dx, dz);
};

describe('findSpawnPoint', () => {
  it('200 サンプル全件が空き地・距離レンジ・境界の条件を満たす', () => {
    const rng = subRng(12345, 999);
    const half = city.size / 2;
    for (let i = 0; i < 200; i++) {
      const p = findSpawnPoint(world, city, player, rng, opts);

      // (d) ワールド境界 − マージン内
      expect(Math.abs(p.x)).toBeLessThanOrEqual(half - opts.edgeMargin);
      expect(Math.abs(p.z)).toBeLessThanOrEqual(half - opts.edgeMargin);

      // (c) プレイヤーからの距離レンジ内
      const d = Math.hypot(p.x - player.x, p.z - player.z);
      expect(d).toBeGreaterThanOrEqual(opts.distMin - 1e-9);
      expect(d).toBeLessThanOrEqual(opts.distMax + 1e-9);

      // (a) 全建物のフットプリントから clearRadius 以上離れている（独立検算）
      for (const b of city.buildings) {
        expect(distToBuilding(p.x, p.z, b)).toBeGreaterThanOrEqual(opts.clearRadius - 1e-6);
      }

      // (b) ベンチから 1.5m 以上
      for (const prop of city.props) {
        if (prop.kind !== 'bench') continue;
        expect(Math.hypot(prop.x - p.x, prop.z - p.z)).toBeGreaterThanOrEqual(1.5 - 1e-9);
      }
    }
  });

  it('街灯・街路樹の衝突円とも重ならない', () => {
    const rng = subRng(777, 999);
    for (let i = 0; i < 50; i++) {
      const p = findSpawnPoint(world, city, player, rng, opts);
      for (const prop of city.props) {
        if (prop.kind === 'bench') continue;
        const r = (prop.kind === 'tree' ? 0.3 : 0.25) * prop.scale;
        expect(Math.hypot(prop.x - p.x, prop.z - p.z)).toBeGreaterThanOrEqual(
          r + opts.clearRadius - 1e-6,
        );
      }
    }
  });

  it('決定性: 同一サブシードなら同一の点', () => {
    const a = findSpawnPoint(world, city, player, subRng(1, 5), opts);
    const b = findSpawnPoint(world, city, player, subRng(1, 5), opts);
    expect(a).toEqual(b);
  });

  it('充足不能な条件では道路中心線上へフォールバックする', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    // clearRadius 200m はどこにも空きがなく、全候補が棄却される
    const p = findSpawnPoint(world, city, player, subRng(1, 6), { ...opts, clearRadius: 200 });
    expect(warn).toHaveBeenCalled();
    const onRoad = city.roads.some((r) =>
      r.axis === 'x' ? Math.abs(p.z - r.offset) < 1e-9 : Math.abs(p.x - r.offset) < 1e-9,
    );
    expect(onRoad).toBe(true);
    warn.mockRestore();
  });
});
