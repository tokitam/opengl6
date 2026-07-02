import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CONFIG } from './config';
import { generateCity } from './citygen/generateCity';
import { subRng } from './citygen/rng';
import { buildCity } from './world/CityBuilder';
import { Environment } from './world/Environment';
import { CollisionWorld } from './collision/CollisionWorld';
import { Input } from './player/Input';
import { CharacterController } from './player/CharacterController';
import { AnimationController } from './player/AnimationController';
import { ThirdPersonCamera } from './camera/ThirdPersonCamera';
import { Hud } from './ui/Hud';

// 各サブシステムの生成と毎フレームの update 順序:
// Input → CharacterController → Animation → Camera → 環境（シャドウ追従） → render
export class Game {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly env: Environment;
  private readonly world: CollisionWorld;
  private readonly input: Input;
  private readonly controller: CharacterController;
  private readonly cam: ThirdPersonCamera;
  private readonly hud: Hud;
  private lastTime: number | null = null;
  private anim: AnimationController | null = null;
  private placeholder: THREE.Mesh | null = null;

  constructor(container: HTMLElement, seed: number) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(this.renderer.domElement);

    this.env = new Environment(this.scene);

    const city = generateCity(seed);
    this.scene.add(buildCity(city, subRng(seed, 100)));
    this.world = new CollisionWorld(city);

    this.input = new Input(this.renderer.domElement);
    this.controller = new CharacterController(this.world, city.spawn);
    this.scene.add(this.controller.root);
    this.attachPlaceholder();
    void this.loadCharacter();

    this.cam = new ThirdPersonCamera(window.innerWidth / window.innerHeight, city.spawn.heading);
    this.hud = new Hud(seed);
    this.input.onFirstInput = () => this.hud.hideHelp();

    window.addEventListener('resize', () => {
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.cam.camera.aspect = window.innerWidth / window.innerHeight;
      this.cam.camera.updateProjectionMatrix();
    });
  }

  start(): void {
    this.renderer.setAnimationLoop((time) => this.tick(time));
  }

  private tick(time: number): void {
    const dt = Math.min(this.lastTime === null ? 0 : (time - this.lastTime) / 1000, CONFIG.maxDt);
    this.lastTime = time;
    const input = this.input.poll();
    this.controller.update(dt, input, this.cam.yaw);
    this.anim?.update(dt, this.controller.speed);
    this.cam.update(dt, this.controller.position, input, this.world);
    this.env.update(this.controller.position);
    this.renderer.render(this.scene, this.cam.camera);
    this.hud.tick(dt, this.renderer.info.render.calls);
  }

  // glTF ロード完了までの代替表示（ロード失敗時はこのまま操作可能）
  private attachPlaceholder(): void {
    const geom = new THREE.CapsuleGeometry(
      CONFIG.charRadius,
      CONFIG.charHeight - CONFIG.charRadius * 2,
      4,
      12,
    );
    const mesh = new THREE.Mesh(
      geom,
      new THREE.MeshStandardMaterial({ color: 0x4a6cc3, roughness: 0.6 }),
    );
    mesh.position.y = CONFIG.charHeight / 2;
    mesh.castShadow = true;
    this.placeholder = mesh;
    this.controller.root.add(mesh);
  }

  private async loadCharacter(): Promise<void> {
    try {
      const gltf = await new GLTFLoader().loadAsync(
        `${import.meta.env.BASE_URL}models/character.glb`,
      );
      const model = gltf.scene;

      // 身長 1.7m に正規化し、前方を +Z に揃える（Mixamo/Soldier 系は -Z 向き）
      const box = new THREE.Box3().setFromObject(model);
      const height = box.max.y - box.min.y;
      const wrapper = new THREE.Group();
      wrapper.rotation.y = Math.PI;
      wrapper.scale.setScalar(height > 0.01 ? CONFIG.charHeight / height : 1);
      wrapper.add(model);

      model.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.castShadow = true;
          o.frustumCulled = false; // スキニングでバウンディングが不正確になるため
        }
      });

      if (this.placeholder) {
        this.controller.root.remove(this.placeholder);
        this.placeholder = null;
      }
      this.controller.root.add(wrapper);
      this.anim = AnimationController.create(model, gltf.animations);
    } catch (err) {
      console.warn('character.glb のロードに失敗。カプセル表示で続行します。', err);
    }
  }
}
