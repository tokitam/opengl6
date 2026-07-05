import * as THREE from 'three';
import { CONFIG } from '../config';
import { subRng } from '../citygen/rng';
import type { Spawn } from '../citygen/types';
import type { InputState } from '../player/Input';
import type { CharacterController } from '../player/CharacterController';
import { applyEvent, initialSession, tickTimer } from './sessionReducer';
import { spawnDistMax } from './gameLogic';
import type { GirlManager } from './GirlManager';
import type { GamePhase, SessionSnapshot, SessionState } from './types';

// セッションの統括（副作用層）。状態そのものは sessionReducer が持つ純データ。
// タイマー・出現予約・start/retry の入力エッジ・GirlManager の判定結果を
// GameEvent に変換して流し込む。
export class GameSession {
  private state: SessionState = initialSession();

  constructor(
    private readonly seed: number,
    private readonly girls: GirlManager,
    private readonly controller: CharacterController,
    private readonly spawn: Spawn,
  ) {}

  get phase(): GamePhase {
    return this.state.phase;
  }

  handleInput(input: InputState): void {
    if (this.state.phase === 'title' && input.start) {
      this.begin('start');
    } else if ((this.state.phase === 'clear' || this.state.phase === 'gameover') && input.retry) {
      this.controller.reset(this.spawn); // 街は同一のまま初期位置へ
      this.begin('retry');
    }
  }

  private begin(type: 'start' | 'retry'): void {
    this.state = applyEvent(this.state, { type });
    // 少女シーケンスは試行ごとに再抽選。同一シード + 同一試行回数なら再現可能。
    // ステージ番号 200 番台は citygen（1〜4, 100）と衝突しない。
    this.girls.beginAttempt(subRng(this.seed, 200 + this.state.attempt));
    this.girls.scheduleSpawn(CONFIG.game.spawnDelayFirst, spawnDistMax(0));
  }

  // Game.tick で CharacterController.update の後に呼ぶ。
  // キャッチ判定がプレイヤーの最終位置で行われ、1 フレームの不利が生じない。
  update(dt: number, playerPos: THREE.Vector3): void {
    const playing = this.state.phase === 'playing';
    if (playing) this.state = tickTimer(this.state, dt);

    const outcome = this.girls.update(dt, playerPos, playing);
    if (!playing) return;

    if (outcome === 'caught') {
      this.state = applyEvent(this.state, { type: 'girlCaught' });
      if (this.state.remaining >= CONFIG.game.minSpawnLead) {
        this.girls.scheduleSpawn(
          CONFIG.game.spawnDelayNext,
          spawnDistMax(this.state.catchCount),
        );
      }
    } else if (outcome === 'landed') {
      this.state = applyEvent(this.state, { type: 'girlLanded' });
    }

    // オーバータイム規定: 残り 0 でも滞空中の少女がいる限り継続する。
    // 出現予約は minSpawnLead により残り 0 まで持ち越されないが、念のため破棄する。
    if (this.state.phase === 'playing' && this.state.remaining <= 0) {
      this.girls.cancelPending();
      if (!this.girls.hasAirborne) {
        this.state = applyEvent(this.state, { type: 'timeUp' });
      }
    }
  }

  snapshot(): SessionSnapshot {
    return {
      phase: this.state.phase,
      remaining: this.state.remaining,
      catchCount: this.state.catchCount,
      overtime: this.state.phase === 'playing' && this.state.remaining <= 0,
      girl: this.girls.info,
    };
  }
}
