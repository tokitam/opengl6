import * as THREE from 'three';

type State = 'idle' | 'walk' | 'run';

// 閾値に ±0.2 m/s のヒステリシスを設け、境界速度でのばたつきを防ぐ。
const WALK_ON = 0.15;
const WALK_OFF = 0.05;
const RUN_ON = 3.7;
const RUN_OFF = 3.3;
const FADE = 0.25;

// クリップ基準速度（timeScale = 1 のときの移動速度）。足滑り軽減に使う。
const WALK_CLIP_SPEED = 2.0;
const RUN_CLIP_SPEED = 5.5;

export class AnimationController {
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions: Record<State, THREE.AnimationAction>;
  private state: State = 'idle';

  private constructor(root: THREE.Object3D, clips: Record<State, THREE.AnimationClip>) {
    this.mixer = new THREE.AnimationMixer(root);
    this.actions = {
      idle: this.mixer.clipAction(clips.idle),
      walk: this.mixer.clipAction(clips.walk),
      run: this.mixer.clipAction(clips.run),
    };
    for (const s of ['idle', 'walk', 'run'] as const) {
      const a = this.actions[s];
      a.enabled = true;
      a.setEffectiveWeight(s === 'idle' ? 1 : 0);
      a.play();
    }
  }

  static create(root: THREE.Object3D, clips: THREE.AnimationClip[]): AnimationController | null {
    const find = (re: RegExp) => clips.find((c) => re.test(c.name)) ?? null;
    const idle = find(/idle/i);
    const walk = find(/walk/i);
    const run = find(/run/i);
    if (!idle || !walk || !run) return null;
    return new AnimationController(root, { idle, walk, run });
  }

  update(dt: number, speed: number): void {
    let next: State = this.state;
    if (this.state === 'idle') {
      if (speed > WALK_ON) next = 'walk';
    } else if (this.state === 'walk') {
      if (speed < WALK_OFF) next = 'idle';
      else if (speed > RUN_ON) next = 'run';
    } else {
      if (speed < RUN_OFF) next = 'walk';
    }

    if (next !== this.state) {
      const from = this.actions[this.state];
      const to = this.actions[next];
      to.enabled = true;
      to.setEffectiveTimeScale(1);
      to.setEffectiveWeight(1);
      to.time = 0;
      from.crossFadeTo(to, FADE, false);
      this.state = next;
    }

    if (this.state === 'walk') {
      this.actions.walk.setEffectiveTimeScale(THREE.MathUtils.clamp(speed / WALK_CLIP_SPEED, 0.6, 1.8));
    } else if (this.state === 'run') {
      this.actions.run.setEffectiveTimeScale(THREE.MathUtils.clamp(speed / RUN_CLIP_SPEED, 0.7, 1.4));
    }

    this.mixer.update(dt);
  }
}
