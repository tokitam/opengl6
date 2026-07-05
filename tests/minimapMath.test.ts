import { describe, expect, it } from 'vitest';
import { clampToEdge, worldToMap } from '../src/game/minimapMath';

describe('worldToMap', () => {
  it('yaw=0（北向き）: 真北の点はマップ真上（y 負）', () => {
    const m = worldToMap({ x: 0, z: 40 }, 0, 0.75);
    expect(m.x).toBeCloseTo(0, 6);
    expect(m.y).toBeCloseTo(-30, 6);
  });

  it('yaw=π/2（東向き）: 真東の点はマップ真上', () => {
    const m = worldToMap({ x: 40, z: 0 }, Math.PI / 2, 0.75);
    expect(m.x).toBeCloseTo(0, 6);
    expect(m.y).toBeCloseTo(-30, 6);
  });

  it('画面右の点はマップ右（鏡映の向き）', () => {
    // 追従カメラ（cy = yaw + π）の画面右はワールドの (-cos yaw, sin yaw)。
    // three.js の lookAt: right = up × (eye - target) から導かれる。
    for (const yaw of [0, 0.7, Math.PI / 2, 2.4]) {
      const right = { x: -Math.cos(yaw) * 40, z: Math.sin(yaw) * 40 };
      const m = worldToMap(right, yaw, 1);
      expect(m.x).toBeCloseTo(40, 6); // マップ右
      expect(m.y).toBeCloseTo(0, 6);
    }
  });

  it('yaw=0（北向き）: +X の点は画面左に見えるためマップ左（x 負）', () => {
    const m = worldToMap({ x: 40, z: 0 }, 0, 1);
    expect(m.x).toBeCloseTo(-40, 6);
    expect(m.y).toBeCloseTo(0, 6);
  });

  it('回転で距離が保存される', () => {
    const rel = { x: 33, z: -47 };
    const d = Math.hypot(rel.x, rel.z);
    for (const yaw of [0, 0.7, Math.PI / 2, 2.4, -1.1]) {
      const m = worldToMap(rel, yaw, 1);
      expect(Math.hypot(m.x, m.y)).toBeCloseTo(d, 6);
    }
  });
});

describe('clampToEdge', () => {
  it('圏内の点はそのまま', () => {
    expect(clampToEdge(10, -20, 80)).toEqual({ x: 10, y: -20, clamped: false });
  });

  it('境界ちょうども圏内扱い', () => {
    expect(clampToEdge(80, 0, 80).clamped).toBe(false);
  });

  it('圏外は円周上へ射影され clamped=true', () => {
    const r = clampToEdge(300, 400, 80); // 距離 500 → 80 へ
    expect(r.clamped).toBe(true);
    expect(Math.hypot(r.x, r.y)).toBeCloseTo(80, 6);
    // 方向は保存される
    expect(r.x / r.y).toBeCloseTo(300 / 400, 6);
  });
});
