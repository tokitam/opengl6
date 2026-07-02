import { describe, expect, it } from 'vitest';
import { generateCity } from '../src/citygen/generateCity';
import { CONFIG } from '../src/config';

const city = generateCity(12345);

describe('generateCity', () => {
  it('同一シードなら完全に同じ街になる（決定性）', () => {
    expect(generateCity(12345)).toEqual(city);
  });

  it('シードが違えば異なる街になる', () => {
    expect(JSON.stringify(generateCity(999))).not.toBe(JSON.stringify(city));
  });

  it('建物・道路・小物が生成されている', () => {
    expect(city.buildings.length).toBeGreaterThan(50);
    expect(city.roads.length).toBeGreaterThan(8);
    expect(city.props.length).toBeGreaterThan(20);
  });

  it('建物同士が重ならない', () => {
    const bs = city.buildings;
    for (let i = 0; i < bs.length; i++) {
      for (let j = i + 1; j < bs.length; j++) {
        const a = bs[i];
        const b = bs[j];
        const overlapX = Math.abs(a.x - b.x) < (a.width + b.width) / 2 - 1e-6;
        const overlapZ = Math.abs(a.z - b.z) < (a.depth + b.depth) / 2 - 1e-6;
        expect(overlapX && overlapZ).toBe(false);
      }
    }
  });

  it('建物が道路（歩道含む全幅）に重ならない', () => {
    for (const b of city.buildings) {
      for (const r of city.roads) {
        const [center, halfExtent] = r.axis === 'x' ? [b.z, b.depth / 2] : [b.x, b.width / 2];
        expect(Math.abs(center - r.offset) + 1e-6).toBeGreaterThanOrEqual(r.width / 2 + halfExtent);
      }
    }
  });

  it('建物が街の範囲内に収まる', () => {
    const half = city.size / 2;
    for (const b of city.buildings) {
      expect(Math.abs(b.x) + b.width / 2).toBeLessThanOrEqual(half);
      expect(Math.abs(b.z) + b.depth / 2).toBeLessThanOrEqual(half);
    }
  });

  it('建物の高さが階高の倍数', () => {
    for (const b of city.buildings) {
      expect(b.height % CONFIG.floorHeight).toBe(0);
      expect(b.height).toBeGreaterThanOrEqual(CONFIG.floorHeight * 2);
    }
  });

  it('スポーン地点がどの建物にも重ならない', () => {
    const r = CONFIG.charRadius;
    for (const b of city.buildings) {
      const clear =
        Math.abs(city.spawn.x - b.x) >= b.width / 2 + r ||
        Math.abs(city.spawn.z - b.z) >= b.depth / 2 + r;
      expect(clear).toBe(true);
    }
  });

  it('複数シードで生成が完走し不変条件を満たす', () => {
    for (const seed of [0, 1, 42, 777, 4294967295]) {
      const c = generateCity(seed);
      expect(c.buildings.length).toBeGreaterThan(0);
      for (const b of c.buildings) {
        expect(b.width).toBeGreaterThan(0);
        expect(b.depth).toBeGreaterThan(0);
      }
    }
  });
});
