// シード付き PRNG。citygen 内では Math.random() 使用禁止（決定性の担保）。
export type RNG = () => number;

export function mulberry32(seed: number): RNG {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ステージごとに独立した PRNG を切り出す。
// あるステージの乱数消費量の変更が他ステージへ波及しないようにする。
export function subRng(seed: number, stage: number): RNG {
  return mulberry32((seed ^ Math.imul(stage + 1, 0x9e3779b9)) >>> 0);
}

export const randRange = (rng: RNG, min: number, max: number): number => min + rng() * (max - min);

export const randInt = (rng: RNG, min: number, max: number): number =>
  min + Math.floor(rng() * (max - min + 1));

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
