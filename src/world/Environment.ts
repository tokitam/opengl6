import * as THREE from 'three';
import { CONFIG } from '../config';

const SKY_VERT = /* glsl */ `
varying vec3 vPos;
void main() {
  vPos = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SKY_FRAG = /* glsl */ `
uniform vec3 topColor;
uniform vec3 bottomColor;
uniform float offset;
uniform float exponent;
varying vec3 vPos;
void main() {
  float h = normalize(vPos + vec3(0.0, offset, 0.0)).y;
  vec3 col = mix(bottomColor, topColor, pow(max(h, 0.0), exponent));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

// 空・ライト・フォグ。太陽のシャドウカメラはキャラクター周辺 64m のみをカバーし、
// 毎フレーム update() で追従させる。
export class Environment {
  private readonly sun: THREE.DirectionalLight;
  private readonly sky: THREE.Mesh;
  private readonly sunOffset = new THREE.Vector3(70, 95, 45);

  constructor(scene: THREE.Scene) {
    const horizon = new THREE.Color(0xdbe3ea);
    scene.fog = new THREE.Fog(horizon, CONFIG.fogNear, CONFIG.fogFar);
    scene.background = horizon;

    scene.add(new THREE.HemisphereLight(0xcfe0f5, 0x8f8574, 1.25));

    const sun = new THREE.DirectionalLight(0xfff1da, 2.4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const cam = sun.shadow.camera;
    cam.left = -32;
    cam.right = 32;
    cam.top = 32;
    cam.bottom = -32;
    cam.near = 30;
    cam.far = 280;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    scene.add(sun);
    scene.add(sun.target);
    this.sun = sun;

    const skyMat = new THREE.ShaderMaterial({
      uniforms: {
        topColor: { value: new THREE.Color(0x7fb2e0) },
        bottomColor: { value: horizon },
        offset: { value: 40 },
        exponent: { value: 0.7 },
      },
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(560, 24, 12), skyMat);
    scene.add(this.sky);
  }

  update(target: THREE.Vector3): void {
    this.sun.position.copy(target).add(this.sunOffset);
    this.sun.target.position.copy(target);
    this.sun.target.updateMatrixWorld();
    this.sky.position.copy(target); // 空はプレイヤー中心に保つ
  }
}
