import { describe, expect, it } from 'vitest';
import { CollisionWorld, type CollisionSource } from '../src/collision/CollisionWorld';
import type { Building, Prop } from '../src/citygen/types';

const R = 0.35;

function makeWorld(buildings: Building[], props: Prop[] = []): CollisionWorld {
  const source: CollisionSource = { size: 128, buildings, props };
  return new CollisionWorld(source);
}

// 原点中心 10×10、高さ 30 の建物（AABB: -5..5）
const box: Building = {
  x: 0,
  z: 0,
  width: 10,
  depth: 10,
  height: 30,
  colorIndex: 0,
  windowStyle: 0,
  roof: 'flat',
};

describe('CollisionWorld.resolveCircle', () => {
  it('辺への貫通を法線方向へ押し出す', () => {
    const w = makeWorld([box]);
    const { x, z } = w.resolveCircle(5.2, 0, R);
    expect(x).toBeCloseTo(5.35, 5);
    expect(z).toBeCloseTo(0, 5);
  });

  it('角への貫通を対角方向へ押し出す', () => {
    const w = makeWorld([box]);
    const { x, z } = w.resolveCircle(5.2, 5.2, R);
    expect(Math.hypot(x - 5, z - 5)).toBeCloseTo(R, 5);
    expect(x).toBeGreaterThan(5);
    expect(z).toBeGreaterThan(5);
  });

  it('中心が AABB 内部なら最小貫通軸方向へ脱出する', () => {
    const w = makeWorld([box]);
    const { x, z } = w.resolveCircle(4.9, 0, R);
    expect(x).toBeCloseTo(5.35, 5);
    expect(z).toBeCloseTo(0, 5);
  });

  it('壁ずり: 接線方向の移動成分が保存される', () => {
    const w = makeWorld([box]);
    // 壁 (x=5) に向かって斜め移動した先を解決 → x は押し戻され z は保持
    const { x, z } = w.resolveCircle(5.1, 2.0, R);
    expect(x).toBeCloseTo(5.35, 5);
    expect(z).toBeCloseTo(2.0, 5);
  });

  it('衝突していなければ位置は変わらない', () => {
    const w = makeWorld([box]);
    const { x, z } = w.resolveCircle(20, 20, R);
    expect(x).toBe(20);
    expect(z).toBe(20);
  });

  it('ワールド境界内にクランプされる', () => {
    const w = makeWorld([]);
    const { x, z } = w.resolveCircle(200, -200, R);
    expect(x).toBeCloseTo(64 - R, 5);
    expect(z).toBeCloseTo(-(64 - R), 5);
  });

  it('円形障害物（樹木など）からも押し出される', () => {
    const tree: Prop = { kind: 'tree', x: 20, z: 20, rotation: 0, scale: 1 }; // r = 0.3
    const w = makeWorld([], [tree]);
    const { x, z } = w.resolveCircle(20.4, 20, R);
    expect(x).toBeCloseTo(20.65, 5);
    expect(z).toBeCloseTo(20, 5);
  });

  it('ベンチは衝突対象外', () => {
    const bench: Prop = { kind: 'bench', x: 20, z: 20, rotation: 0, scale: 1 };
    const w = makeWorld([], [bench]);
    const { x, z } = w.resolveCircle(20, 20, R);
    expect(x).toBe(20);
    expect(z).toBe(20);
  });
});

describe('CollisionWorld.raycast', () => {
  it('建物側面へのヒット距離を返す', () => {
    const w = makeWorld([box]);
    const t = w.raycast({ x: 10, y: 1.5, z: 0 }, { x: -1, y: 0, z: 0 }, 10);
    expect(t).toBeCloseTo(5, 5);
  });

  it('建物の高さより上を通るレイはヒットしない', () => {
    const w = makeWorld([box]);
    const t = w.raycast({ x: 10, y: 40, z: 0 }, { x: -1, y: 0, z: 0 }, 10);
    expect(t).toBeNull();
  });

  it('逆方向のレイはヒットしない', () => {
    const w = makeWorld([box]);
    const t = w.raycast({ x: 10, y: 1.5, z: 0 }, { x: 1, y: 0, z: 0 }, 10);
    expect(t).toBeNull();
  });

  it('斜めレイのヒット距離が正しい', () => {
    const w = makeWorld([box]);
    const inv = 1 / Math.sqrt(2);
    // (10, 10) から (-1,-1)/√2 方向 → x=5 の面に t = 5√2 で到達
    const t = w.raycast({ x: 10, y: 1.5, z: 10 }, { x: -inv, y: 0, z: -inv }, 20);
    expect(t).toBeCloseTo(5 * Math.SQRT2, 4);
  });
});
