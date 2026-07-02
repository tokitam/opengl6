import * as THREE from 'three';
import { CONFIG } from '../config';
import type { CollisionWorld } from '../collision/CollisionWorld';
import type { InputState } from '../player/Input';

const C = CONFIG.camera;
const clamp = THREE.MathUtils.clamp;

// 球面座標オフセットの追従カメラ。
// 遮蔽は CollisionWorld へのレイキャストで検出し、引き寄せは即時・復帰は補間。
export class ThirdPersonCamera {
  readonly camera: THREE.PerspectiveCamera;
  yaw: number;

  private tYaw: number;
  private elev = C.initElev;
  private tElev = C.initElev;
  private dist: number = C.distance;
  private tDist: number = C.distance;
  private occl: number = C.distance;
  private readonly pivot = new THREE.Vector3();
  private pivotInit = false;
  private readonly dir = new THREE.Vector3();
  private readonly desiredPivot = new THREE.Vector3();

  constructor(aspect: number, heading: number) {
    this.camera = new THREE.PerspectiveCamera(C.fov, aspect, C.near, C.far);
    this.yaw = this.tYaw = heading + Math.PI; // キャラクターの背後から
  }

  update(dt: number, targetPos: THREE.Vector3, input: InputState, world: CollisionWorld): void {
    this.tYaw -= input.lookDX * C.sensitivity;
    this.tElev = clamp(this.tElev - input.lookDY * C.sensitivity, C.minElev, C.maxElev);
    this.tDist = clamp(this.tDist * Math.exp(input.zoom * 0.0012), C.minDistance, C.maxDistance);

    const kRot = 1 - Math.exp(-dt / C.rotTau);
    this.yaw += (this.tYaw - this.yaw) * kRot;
    this.elev += (this.tElev - this.elev) * kRot;
    this.dist += (this.tDist - this.dist) * (1 - Math.exp(-dt / C.distTau));

    this.desiredPivot.set(targetPos.x, targetPos.y + C.pivotHeight, targetPos.z);
    if (!this.pivotInit) {
      this.pivot.copy(this.desiredPivot);
      this.pivotInit = true;
    } else {
      this.pivot.lerp(this.desiredPivot, 1 - Math.exp(-dt / C.pivotTau));
    }

    const cosE = Math.cos(this.elev);
    this.dir.set(Math.sin(this.yaw) * cosE, Math.sin(this.elev), Math.cos(this.yaw) * cosE);

    // 遮蔽: pivot → カメラ理想位置のレイ。引き寄せは即時、復帰は補間（壁際の暴れ防止）
    const hit = world.raycast(this.pivot, this.dir, this.dist);
    const target = hit !== null ? Math.max(C.minOccl, hit - C.collisionPad) : this.dist;
    if (target < this.occl) this.occl = target;
    else this.occl += (target - this.occl) * (1 - Math.exp(-dt / C.occlRecoverTau));
    this.occl = Math.min(this.occl, this.dist);

    this.camera.position.copy(this.pivot).addScaledVector(this.dir, this.occl);
    this.camera.lookAt(this.pivot);
  }
}
