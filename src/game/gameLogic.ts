import { CONFIG } from '../config';

// 落下・キャッチ判定の数式。純関数のみ（Vitest 対象）。
const G = CONFIG.game;
const clamp = (v: number, lo: number, hi: number): number => Math.min(Math.max(v, lo), hi);

// 距離に応じた落下所要時間 [s]。
// fallDetour(1.5) がグリッド街路のマンハッタン迂回（√2）を上回るため
// 「出現を見て走り出せば必ず間に合う」。上限クランプが終盤の難易度上昇になる。
export function fallDuration(dist: number): number {
  return clamp(G.fallReaction + (dist / CONFIG.runSpeed) * G.fallDetour, G.fallDurMin, G.fallDurMax);
}

// 等速落下の速度 [m/s]。「遠いほどゆっくり落ちる」はこの式から自動的に導かれる。
export function fallSpeed(dist: number): number {
  return G.fallHeight / fallDuration(dist);
}

export type CatchResult = 'caught' | 'landed' | 'falling';

// 連続窓判定。毎フレーム呼ぶ。caught を landed より先に評価するので
// 同一フレームで両方成立した場合（tie）はキャッチが勝つ。
export function judgeCatch(girlY: number, dist2D: number): CatchResult {
  if (girlY <= G.catchHeight && dist2D <= G.catchRadius) return 'caught';
  if (girlY <= 0) return 'landed';
  return 'falling';
}

// キャッチ数に応じた出現距離の上限 [m]（難易度上昇）
export function spawnDistMax(catchCount: number): number {
  return Math.min(G.spawnDistMax + catchCount * G.spawnDistGrow, G.spawnDistCap);
}
