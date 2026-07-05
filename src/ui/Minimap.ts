import { CONFIG } from '../config';
import type { CityModel } from '../citygen/types';
import type { GamePhase, GirlSnapshot } from '../game/types';
import { clampToEdge, worldToMap } from '../game/minimapMath';

const M = CONFIG.minimap;

const STYLE = /* css */ `
#minimap {
  position: fixed; right: ${M.margin}px; bottom: ${M.margin}px;
  width: ${M.size}px; height: ${M.size}px;
  border-radius: 50%; box-shadow: 0 2px 14px rgba(0, 0, 0, .55);
  transition: opacity .4s; pointer-events: none;
}
#minimap.dimmed { opacity: .5; }
`;

interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

// 右下のエリアマップ。プレイヤー中心・キャラの向き（カメラではない）で回転する
// 前方上向きの局所マップ。街は静的なので CityModel からオフスクリーンへ一度だけ
// 事前描画し、毎フレームは回転付き 1 blit + マーカー描画のみ。
export class Minimap {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly off: HTMLCanvasElement;
  private readonly dpr = Math.min(window.devicePixelRatio || 1, 2);
  private readonly half: number;
  private time = 0;

  constructor(city: CityModel) {
    const style = document.createElement('style');
    style.textContent = STYLE;
    document.head.appendChild(style);

    this.canvas = document.createElement('canvas');
    this.canvas.id = 'minimap';
    this.canvas.width = M.size * this.dpr;
    this.canvas.height = M.size * this.dpr;
    this.canvas.style.display = 'none';
    document.body.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d')!;

    this.half = city.size / 2;
    this.off = this.prerender(city);
  }

  // 起動時 1 回: CityModel（純データ）→ フットプリント画像
  private prerender(city: CityModel): HTMLCanvasElement {
    const tS = M.texScale;
    const size = city.size * tS;
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const c = off.getContext('2d')!;
    const toTex = (v: number) => (v + this.half) * tS;

    c.fillStyle = '#2a2d31'; // 地色
    c.fillRect(0, 0, size, size);

    for (const b of city.blocks) {
      if (b.kind === 'buildings') continue;
      c.fillStyle = b.kind === 'park' ? '#3d5a3d' : '#3a3d41';
      c.fillRect(toTex(b.x0), toTex(b.z0), (b.x1 - b.x0) * tS, (b.z1 - b.z0) * tS);
    }
    c.fillStyle = '#55595e';
    for (const r of city.roads) {
      const lo = toTex(r.offset - r.width / 2);
      const w = r.width * tS;
      if (r.axis === 'x') c.fillRect(0, lo, size, w);
      else c.fillRect(lo, 0, w, size);
    }
    c.fillStyle = '#8a8f96';
    for (const b of city.buildings) {
      c.fillRect(toTex(b.x - b.width / 2), toTex(b.z - b.depth / 2), b.width * tS, b.depth * tS);
    }
    return off;
  }

  update(dt: number, playerPos: Vec3Like, yaw: number, girl: GirlSnapshot | null, phase: GamePhase): void {
    if (phase === 'title') {
      this.canvas.style.display = 'none';
      return;
    }
    this.canvas.style.display = 'block';
    this.canvas.classList.toggle('dimmed', phase !== 'playing');
    this.time += dt;

    const ctx = this.ctx;
    const dpr = this.dpr;
    const c = (M.size / 2) * dpr; // マップ中心（デバイスピクセル）
    const scale = (((M.size / 2) / M.range) * dpr); // [px/m]
    const tS = M.texScale;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, M.size * dpr, M.size * dpr);
    ctx.save();
    ctx.beginPath();
    ctx.arc(c, c, c, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = '#1c1f24'; // 圏外（ワールド外）の背景
    ctx.fillRect(0, 0, M.size * dpr, M.size * dpr);

    // 事前描画画像のピクセル q（= ワールド (q/tS - half)）を、キャラ yaw 回転 +
    // 見下ろしの鏡映込みでスクリーンへ写す一次変換（worldToMap と同じ写像。
    // 導出は docs/13-minimap.md）
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const k = scale / tS;
    const px = playerPos.x;
    const pz = playerPos.z;
    const e = c + scale * (cos * (this.half + px) - sin * (this.half + pz));
    const f = c + scale * (sin * (this.half + px) + cos * (this.half + pz));
    ctx.setTransform(-k * cos, -k * sin, k * sin, -k * cos, e, f);
    ctx.drawImage(this.off, 0, 0);

    ctx.setTransform(1, 0, 0, 1, 0, 0);

    // 少女マーカー（点滅ドット + 落下進捗リング。圏外はリム上のシェブロン）
    if (girl) {
      const m = worldToMap({ x: girl.x - px, z: girl.z - pz }, yaw, scale);
      const rim = clampToEdge(m.x, m.y, c - 10 * dpr);
      const blink = 0.55 + 0.45 * Math.sin(this.time * Math.PI * 4);
      ctx.fillStyle = ctx.strokeStyle = `rgba(255, 128, 176, ${blink})`;
      const gx = c + rim.x;
      const gy = c + rim.y;
      if (rim.clamped) {
        const ang = Math.atan2(rim.y, rim.x);
        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(6 * dpr, 0);
        ctx.lineTo(-4 * dpr, 5 * dpr);
        ctx.lineTo(-4 * dpr, -5 * dpr);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(gx, gy, 4 * dpr, 0, Math.PI * 2);
        ctx.fill();
        // 高度に比例して縮むリング =「着地までの残り」の直感表示
        const rr = (3 + 11 * (girl.y / CONFIG.game.fallHeight)) * dpr;
        ctx.lineWidth = 1.5 * dpr;
        ctx.beginPath();
        ctx.arc(gx, gy, rr, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // プレイヤーマーカー: 中央固定・常に上向きの三角（前方上向きマップ）
    ctx.fillStyle = '#ffd479';
    ctx.beginPath();
    ctx.moveTo(c, c - 7 * dpr);
    ctx.lineTo(c + 5 * dpr, c + 6 * dpr);
    ctx.lineTo(c - 5 * dpr, c + 6 * dpr);
    ctx.closePath();
    ctx.fill();

    // 縁取り
    ctx.strokeStyle = 'rgba(255, 255, 255, .35)';
    ctx.lineWidth = 1.5 * dpr;
    ctx.beginPath();
    ctx.arc(c, c, c - 1 * dpr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
