import { CONFIG } from '../config';
import type { GameEvent, SessionState } from './types';

// 状態遷移の純リデューサ。three.js / DOM に依存しない（Vitest 対象）。
// 副作用（少女の生成・プレイヤーリセット等）は GameSession が担う。

export function initialSession(): SessionState {
  return { phase: 'title', remaining: CONFIG.game.duration, catchCount: 0, attempt: 0 };
}

// start / retry 共通のプレイ開始初期化。街は変えず、試行回数だけ進める。
function begin(s: SessionState): SessionState {
  return {
    phase: 'playing',
    remaining: CONFIG.game.duration,
    catchCount: 0,
    attempt: s.attempt + 1,
  };
}

export function applyEvent(s: SessionState, e: GameEvent): SessionState {
  switch (e.type) {
    case 'start':
      return s.phase === 'title' ? begin(s) : s;
    case 'retry':
      return s.phase === 'clear' || s.phase === 'gameover' ? begin(s) : s;
    case 'girlCaught':
      return s.phase === 'playing' ? { ...s, catchCount: s.catchCount + 1 } : s;
    case 'girlLanded':
      return s.phase === 'playing' ? { ...s, phase: 'gameover' } : s;
    case 'timeUp':
      // 発火条件（滞空中の少女がいない）は呼び出し側が保証する（オーバータイム規定）
      return s.phase === 'playing' ? { ...s, phase: 'clear' } : s;
  }
}

export function tickTimer(s: SessionState, dt: number): SessionState {
  if (s.phase !== 'playing' || s.remaining <= 0) return s;
  return { ...s, remaining: Math.max(0, s.remaining - dt) };
}
