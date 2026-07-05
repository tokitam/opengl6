import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { CONFIG } from '../config';

// 落下する少女の見た目。位置は GirlManager が root を動かす。
// モデルはプレイヤーと同じ glTF の複製（専用 girl.glb 導入時はここが継ぎ目）。
// ロード前・失敗時はカプセルで代用する。
export class GirlActor {
  readonly root = new THREE.Group(); // 位置 + 落下中のゆっくりスピン
  private readonly lie = new THREE.Group(); // 仰向け: 顔(+Z)が空(+Y)を向く
  private mixer: THREE.AnimationMixer | null = null;
  private spinning = true;
  private readonly owned: Array<{ dispose(): void }> = [];

  constructor(gltf: GLTF | null) {
    this.lie.rotation.x = -Math.PI / 2;
    this.root.add(this.lie);
    if (gltf) this.attachModel(gltf);
    else this.attachFallback();
  }

  private attachModel(gltf: GLTF): void {
    // 素の clone() は SkinnedMesh の骨格バインディングが壊れるため SkeletonUtils を使う
    const model = cloneSkeleton(gltf.scene);

    const box = new THREE.Box3().setFromObject(model);
    const height = box.max.y - box.min.y;
    const wrapper = new THREE.Group();
    wrapper.rotation.y = Math.PI; // Mixamo は -Z 前方
    wrapper.scale.setScalar(height > 0.01 ? CONFIG.game.girlHeight / height : 1);
    wrapper.add(model);

    const tint = new THREE.Color(CONFIG.game.girlTint);
    model.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.frustumCulled = false; // スキニングでバウンディングが不正確になるため
      // SkeletonUtils.clone はマテリアルを共有する。
      // プレイヤー側を汚さないよう複製してから着色する。
      const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map((m) => {
        const cloned = m.clone() as THREE.Material & { color?: THREE.Color };
        cloned.color?.multiply(tint);
        this.owned.push(cloned);
        return cloned;
      });
      mesh.material = Array.isArray(mesh.material) ? mats : mats[0];
    });
    this.lie.add(wrapper);

    const idle = gltf.animations.find((c) => /idle/i.test(c.name));
    if (idle) {
      this.mixer = new THREE.AnimationMixer(model);
      const action = this.mixer.clipAction(idle);
      action.timeScale = 0.5; // ゆったりした浮遊感（T ポーズ静止は壊れて見える）
      action.play();
    }
  }

  private attachFallback(): void {
    const h = CONFIG.game.girlHeight;
    const geom = new THREE.CapsuleGeometry(0.3, h - 0.6, 4, 12);
    const mat = new THREE.MeshStandardMaterial({ color: CONFIG.game.girlTint, roughness: 0.6 });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.castShadow = true;
    mesh.position.y = h / 2; // lie の回転で glTF と同じ向きに横たわる
    this.owned.push(geom, mat);
    this.lie.add(mesh);
  }

  update(dt: number): void {
    this.mixer?.update(dt);
    if (this.spinning) this.root.rotation.y += CONFIG.game.girlSpin * dt;
  }

  // 着地（ゲームオーバー）: ポーズを凍結して地面に横たえる
  land(): void {
    this.spinning = false;
    this.mixer = null;
    this.lie.position.y = 0.15;
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const r of this.owned) r.dispose();
  }
}
