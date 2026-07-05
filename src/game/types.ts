// ゲーム状態の型定義。ロジックは sessionReducer / gameLogic に置く。
export type GamePhase = 'title' | 'playing' | 'clear' | 'gameover';

export interface SessionState {
  phase: GamePhase;
  remaining: number; // 残り時間 [s]（オーバータイム中は 0 のまま）
  catchCount: number; // キャッチ済み人数
  attempt: number; // 試行回数（リトライごとに +1、少女 RNG のサブシードに使用）
}

export type GameEvent = {
  type: 'start' | 'girlCaught' | 'girlLanded' | 'timeUp' | 'retry';
};

// 滞空中の少女の HUD / エリアマップ向けビュー
export interface GirlSnapshot {
  x: number;
  z: number;
  y: number;
  dist: number; // プレイヤーからの水平距離 [m]
  timeToLand: number; // 着地までの秒数 [s]
}

// DOM 層（GameHud / Minimap）が受け取る読み取り専用ビュー。
// 表示に必要な計算はすべてゲーム側で済ませ、DOM 層は文字列化と描画のみ行う。
export interface SessionSnapshot {
  phase: GamePhase;
  remaining: number;
  catchCount: number;
  overtime: boolean; // 残り 0 秒だが滞空中の少女がいて継続している状態
  girl: GirlSnapshot | null;
}
