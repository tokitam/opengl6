import type { CityModel } from '../citygen/types';
import type { CollisionWorld } from '../collision/CollisionWorld';
import type { RNG } from '../citygen/rng';

// 少女の出現（落下）地点の選定。three.js に依存しない（Vitest 対象）。
export interface SpawnPointOpts {
  distMin: number; // プレイヤーからの距離レンジ [m]
  distMax: number;
  clearRadius: number; // 着地点に必要な空き半径 [m]
  edgeMargin: number; // ワールド端からの余白 [m]
  maxAttempts: number;
}

export type SpawnCity = Pick<CityModel, 'size' | 'roads' | 'props'>;

const BENCH_CLEARANCE = 1.5; // ベンチは衝突半径 0 のため resolveCircle で検出できない [m]

// 棄却サンプリング。空き地判定は既存の CollisionWorld.resolveCircle を再利用する
// （解決後の位置が動かなければ、建物 AABB・街灯・街路樹・境界のすべてをクリア）。
export function findSpawnPoint(
  world: CollisionWorld,
  city: SpawnCity,
  player: { x: number; z: number },
  rng: RNG,
  opts: SpawnPointOpts,
): { x: number; z: number } {
  const half = city.size / 2;
  const lo = -half + opts.edgeMargin;
  const hi = half - opts.edgeMargin;
  const benches = city.props.filter((p) => p.kind === 'bench');

  const isClear = (x: number, z: number): boolean => {
    const s = world.resolveCircle(x, z, opts.clearRadius);
    return Math.abs(s.x - x) < 1e-6 && Math.abs(s.z - z) < 1e-6;
  };
  const nearBench = (x: number, z: number): boolean =>
    benches.some((b) => (b.x - x) ** 2 + (b.z - z) ** 2 < BENCH_CLEARANCE ** 2);

  for (let i = 0; i < opts.maxAttempts; i++) {
    const theta = rng() * Math.PI * 2;
    const d = opts.distMin + rng() * (opts.distMax - opts.distMin);
    const x = player.x + Math.sin(theta) * d;
    const z = player.z + Math.cos(theta) * d;
    if (x < lo || x > hi || z < lo || z > hi) continue;
    if (!isClear(x, z) || nearBench(x, z)) continue;
    return { x, z };
  }

  // フォールバック: 道路中心線上（建物非侵入は生成規則が保証、街灯・樹木は歩道側）。
  // 道路・広場は地図の 4〜5 割を占めるため、実質ここには到達しない。
  console.warn('findSpawnPoint: 棄却サンプリングが上限に達したため道路上へフォールバック');
  const road = city.roads[Math.floor(rng() * city.roads.length)];
  const along = lo + rng() * (hi - lo);
  return road.axis === 'x' ? { x: along, z: road.offset } : { x: road.offset, z: along };
}
