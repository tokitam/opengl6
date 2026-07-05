import * as THREE from 'three';
import { CONFIG } from '../config';
import type { CollisionWorld } from '../collision/CollisionWorld';
import type { Spawn } from '../citygen/types';
import type { InputState } from './Input';

const TWO_PI = Math.PI * 2;
const wrapAngle = (a: number): number => (((a + Math.PI) % TWO_PI) + TWO_PI) % TWO_PI - Math.PI;

// カメラ相対移動 + 指数補間の加減速 + 衝突解決。Y は常に 0（地面固定）。
// 見た目（カプセル / glTF モデル）は root にぶら下げる。中身は知らない。
export class CharacterController {
  readonly root = new THREE.Group();
  yaw: number;
  speed = 0;
  private velX = 0;
  private velZ = 0;

  constructor(
    private readonly world: CollisionWorld,
    spawn: Spawn,
  ) {
    this.root.position.set(spawn.x, 0, spawn.z);
    this.yaw = spawn.heading;
    this.root.rotation.y = this.yaw;
  }

  get position(): THREE.Vector3 {
    return this.root.position;
  }

  // リトライ時の初期位置復帰。街は再生成しないので位置と速度だけ戻す。
  reset(spawn: Spawn): void {
    this.root.position.set(spawn.x, 0, spawn.z);
    this.yaw = spawn.heading;
    this.root.rotation.y = this.yaw;
    this.velX = 0;
    this.velZ = 0;
    this.speed = 0;
  }

  update(dt: number, input: InputState, cameraYaw: number): void {
    // カメラの水平前方（カメラは pivot + (sin yaw, cos yaw) * dist に位置する）
    const fx = -Math.sin(cameraYaw);
    const fz = -Math.cos(cameraYaw);
    const rx = -fz;
    const rz = fx;
    const dirX = fx * input.moveY + rx * input.moveX;
    const dirZ = fz * input.moveY + rz * input.moveX;
    const len = Math.hypot(dirX, dirZ);

    let targetVX = 0;
    let targetVZ = 0;
    if (len > 1e-4) {
      const speed = (input.slow ? CONFIG.walkSpeed : CONFIG.runSpeed) * Math.min(len, 1);
      targetVX = (dirX / len) * speed;
      targetVZ = (dirZ / len) * speed;
    }

    const accelerating = Math.hypot(targetVX, targetVZ) > Math.hypot(this.velX, this.velZ);
    const k = 1 - Math.exp(-dt / (accelerating ? CONFIG.accelTau : CONFIG.decelTau));
    this.velX += (targetVX - this.velX) * k;
    this.velZ += (targetVZ - this.velZ) * k;

    const p = this.root.position;
    const solved = this.world.resolveCircle(
      p.x + this.velX * dt,
      p.z + this.velZ * dt,
      CONFIG.charRadius,
    );
    // 実際に動けた分を速度として採用する。
    // 壁に正面から当たったときにアニメーションが空回りしない。
    if (dt > 0) {
      this.velX = (solved.x - p.x) / dt;
      this.velZ = (solved.z - p.z) / dt;
    }
    p.set(solved.x, 0, solved.z);
    this.speed = Math.hypot(this.velX, this.velZ);

    // 移動方向へ最短回転で回頭（カメラ方向へのストレイフはしない）
    if (this.speed > 0.1) {
      const targetYaw = Math.atan2(this.velX, this.velZ);
      this.yaw += wrapAngle(targetYaw - this.yaw) * (1 - Math.exp(-CONFIG.turnRate * dt));
      this.root.rotation.y = this.yaw;
    }
  }
}
