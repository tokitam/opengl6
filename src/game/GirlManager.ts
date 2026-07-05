import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { CONFIG } from '../config';
import type { CollisionWorld } from '../collision/CollisionWorld';
import type { RNG } from '../citygen/rng';
import { fallDuration, judgeCatch } from './gameLogic';
import { findSpawnPoint, type SpawnCity } from './spawnPoint';
import { GirlActor } from './GirlActor';
import type { GirlSnapshot } from './types';

const G = CONFIG.game;

interface ActiveGirl {
  actor: GirlActor;
  x: number;
  z: number;
  y: number;
  fallSpeed: number;
}

// 滞空中の少女（最大 1 体）の管理: 出現待ち → 落下積分 → キャッチ/着地判定。
// 判定結果は戻り値で GameSession に返し、状態遷移はそちらに任せる。
export class GirlManager {
  private girl: ActiveGirl | null = null;
  private landedActor: GirlActor | null = null; // ゲームオーバー時に横たえたまま残す
  private pending: { delay: number; distMax: number } | null = null;
  private rng: RNG = () => 0; // beginAttempt で必ず差し替わる
  private gltf: GLTF | null = null;
  private time = 0;
  private infoCache: GirlSnapshot | null = null;
  private readonly marker: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly fx: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private fxT = Infinity; // キャッチエフェクトの経過時間（Infinity = 停止）

  constructor(
    private readonly scene: THREE.Scene,
    private readonly world: CollisionWorld,
    private readonly city: SpawnCity,
  ) {
    // 着地マーカー: 落下地点の地面リング。半径 = キャッチ判定域そのもの。
    this.marker = new THREE.Mesh(
      new THREE.RingGeometry(G.catchRadius - 0.35, G.catchRadius, 40),
      new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    );
    this.marker.rotation.x = -Math.PI / 2;
    this.marker.visible = false;
    scene.add(this.marker);

    // キャッチエフェクト: 白い拡大リング
    this.fx = new THREE.Mesh(
      new THREE.RingGeometry(G.catchRadius - 0.3, G.catchRadius, 40),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.fx.rotation.x = -Math.PI / 2;
    this.fx.visible = false;
    scene.add(this.fx);
  }

  setGltf(gltf: GLTF): void {
    this.gltf = gltf;
  }

  get hasAirborne(): boolean {
    return this.girl !== null;
  }

  get hasPending(): boolean {
    return this.pending !== null;
  }

  get info(): GirlSnapshot | null {
    return this.infoCache;
  }

  // start / retry 時の初期化。前試行の残骸を片付け、この試行の RNG を受け取る。
  beginAttempt(rng: RNG): void {
    this.rng = rng;
    this.pending = null;
    this.infoCache = null;
    this.fx.visible = false;
    this.fxT = Infinity;
    if (this.girl) {
      this.girl.actor.dispose();
      this.girl = null;
    }
    this.landedActor?.dispose();
    this.landedActor = null;
    this.marker.visible = false;
  }

  scheduleSpawn(delay: number, distMax: number): void {
    this.pending = { delay, distMax };
  }

  cancelPending(): void {
    this.pending = null;
  }

  // active = playing 中のみ true。false の間は演出だけ進めて落下・判定を止める。
  update(dt: number, playerPos: THREE.Vector3, active: boolean): 'caught' | 'landed' | null {
    this.time += dt;
    this.updateFx(dt);
    if (!active) return null;

    if (this.pending) {
      this.pending.delay -= dt;
      if (this.pending.delay <= 0) {
        this.spawn(playerPos, this.pending.distMax);
        this.pending = null;
      }
    }

    const g = this.girl;
    if (!g) return null;

    g.y -= g.fallSpeed * dt;
    g.actor.root.position.y = Math.max(g.y, 0);
    g.actor.update(dt);

    // マーカー: 落下進捗で 緑 → 黄 → 赤、不透明度はパルス
    const progress = 1 - Math.max(g.y, 0) / G.fallHeight;
    this.marker.material.color.setHSL(0.33 * (1 - progress), 0.9, 0.5);
    this.marker.material.opacity = 0.55 + 0.3 * Math.sin(this.time * Math.PI * 4);

    const dist = Math.hypot(g.x - playerPos.x, g.z - playerPos.z);
    this.infoCache = { x: g.x, z: g.z, y: g.y, dist, timeToLand: Math.max(g.y, 0) / g.fallSpeed };

    const result = judgeCatch(g.y, dist);
    if (result === 'caught') {
      this.playFx(g.x, g.z);
      g.actor.dispose();
      this.girl = null;
      this.infoCache = null;
      this.marker.visible = false;
      return 'caught';
    }
    if (result === 'landed') {
      g.actor.root.position.y = 0;
      g.actor.land();
      this.landedActor = g.actor;
      this.girl = null;
      this.infoCache = null;
      this.marker.visible = false;
      return 'landed';
    }
    return null;
  }

  private spawn(playerPos: THREE.Vector3, distMax: number): void {
    const pt = findSpawnPoint(
      this.world,
      this.city,
      { x: playerPos.x, z: playerPos.z },
      this.rng,
      {
        distMin: G.spawnDistMin,
        distMax,
        clearRadius: G.spawnClearRadius,
        edgeMargin: G.spawnEdgeMargin,
        maxAttempts: G.spawnMaxAttempts,
      },
    );
    const dist = Math.hypot(pt.x - playerPos.x, pt.z - playerPos.z);
    const actor = new GirlActor(this.gltf);
    actor.root.position.set(pt.x, G.fallHeight, pt.z);
    this.scene.add(actor.root);
    this.marker.position.set(pt.x, 0.05, pt.z); // 道路面（0.02〜0.03）より上に置く
    this.marker.visible = true;
    this.girl = { actor, x: pt.x, z: pt.z, y: G.fallHeight, fallSpeed: G.fallHeight / fallDuration(dist) };
  }

  private playFx(x: number, z: number): void {
    this.fx.position.set(x, 0.06, z);
    this.fx.visible = true;
    this.fxT = 0;
  }

  private updateFx(dt: number): void {
    if (!this.fx.visible) return;
    this.fxT += dt;
    const t = this.fxT / 0.4; // 0.4 秒で拡大しながらフェード
    if (t >= 1) {
      this.fx.visible = false;
      return;
    }
    const s = 1 + t * 1.5;
    this.fx.scale.set(s, s, 1);
    this.fx.material.opacity = 0.9 * (1 - t);
  }
}
