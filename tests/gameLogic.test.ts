import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { fallDuration, fallSpeed, judgeCatch, spawnDistMax } from '../src/game/gameLogic';

const G = CONFIG.game;

describe('fallDuration', () => {
  it('距離 30m → 約 17.2 秒', () => {
    expect(fallDuration(30)).toBeCloseTo(G.fallReaction + (30 / CONFIG.runSpeed) * G.fallDetour, 5);
    expect(fallDuration(30)).toBeCloseTo(17.182, 2);
  });

  it('距離 50m → 約 26.6 秒', () => {
    expect(fallDuration(50)).toBeCloseTo(26.636, 2);
  });

  it('近距離は下限 12 秒でクランプ', () => {
    expect(fallDuration(0)).toBe(G.fallDurMin);
    expect(fallDuration(10)).toBe(G.fallDurMin); // raw ≈ 7.73 → 12 に切り上げ
  });

  it('遠距離は上限 35 秒でクランプ', () => {
    expect(fallDuration(80)).toBe(G.fallDurMax);
    expect(fallDuration(300)).toBe(G.fallDurMax);
  });

  it('遠いほど所要時間が長い（クランプ域を除き単調増加）', () => {
    expect(fallDuration(70)).toBeGreaterThan(fallDuration(50));
    expect(fallDuration(50)).toBeGreaterThan(fallDuration(30));
  });
});

describe('fallSpeed', () => {
  it('fallHeight / fallDuration に一致（遠いほど遅い）', () => {
    expect(fallSpeed(30)).toBeCloseTo(G.fallHeight / fallDuration(30), 6);
    expect(fallSpeed(70)).toBeLessThan(fallSpeed(30));
  });
});

describe('judgeCatch', () => {
  it('catchHeight より上は距離ゼロでも falling', () => {
    expect(judgeCatch(G.catchHeight + 0.01, 0)).toBe('falling');
    expect(judgeCatch(50, 0)).toBe('falling');
  });

  it('窓内 + 半径内で caught（境界は含む）', () => {
    expect(judgeCatch(G.catchHeight, G.catchRadius)).toBe('caught');
    expect(judgeCatch(1.0, 0.5)).toBe('caught');
  });

  it('窓内でも半径外なら falling（まだ地上ではない）', () => {
    expect(judgeCatch(2.0, G.catchRadius + 0.1)).toBe('falling');
  });

  it('接地 + 半径外で landed', () => {
    expect(judgeCatch(0, 5)).toBe('landed');
    expect(judgeCatch(-0.1, 5)).toBe('landed');
  });

  it('同一フレームで接地とキャッチが両立したら caught が勝つ（tie 規則）', () => {
    expect(judgeCatch(-0.1, 1.0)).toBe('caught');
    expect(judgeCatch(0, G.catchRadius)).toBe('caught');
  });
});

describe('spawnDistMax', () => {
  it('キャッチごとに 8m 伸び、80m で頭打ち', () => {
    expect(spawnDistMax(0)).toBe(55);
    expect(spawnDistMax(2)).toBe(71);
    expect(spawnDistMax(4)).toBe(80);
    expect(spawnDistMax(10)).toBe(80);
  });
});
