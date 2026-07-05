# ゲーム HUD

## 方針

- 既存 `Hud`（操作説明・シード・FPS）は温存し、ヘルプ文言の更新のみ行う。ゲーム用の表示は新規 `GameHud` に分離する。
- 実装パターンは `Hud` を踏襲: `<style>` を `<head>` に注入し、fixed 配置の div 群を更新する。canvas は使わない（エリアマップは [13-minimap.md](13-minimap.md) が担当）。
- **DOM 層にゲームロジックを持たせない**。`GameHud.update(snapshot)` は `SessionSnapshot`（[11-game-state.md](11-game-state.md)）を文字列化するだけ。

## 要素一覧

| 要素 | 位置 | 内容 | 表示フェーズ |
|---|---|---|---|
| タイマー | 上中央 | `m:ss.d` 等幅・大きめ。残り 10 秒未満で赤 + パルス。オーバータイム中は `0:00.0 LAST!` | playing |
| キャッチ数 | タイマー直下 | `SAVED × 3`（キャッチ時にパルス） | playing / clear / gameover |
| 目標読み | その下・小さめ | `落下地点まで 42m ／ 着地まで 8.2s`（滞空中のみ） | playing |
| タイトルバナー | 中央オーバーレイ | タイトルロゴ「パズーキャッチ」、ルール 3 行、`Space / クリック で開始` | title |
| GO バナー | 中央 | `READY… GO!`（playing 開始から 1.5 秒でフェード） | playing 冒頭 |
| クリアバナー | 中央 | `CLEAR!`、`SAVED × n`、`R でリトライ` | clear |
| ゲームオーバーバナー | 中央 | `GAME OVER`、`R でリトライ` | gameover |

目標読み（距離と着地までの秒数）は「どちらへ・どれだけ急ぐか」を即断させる要素で、UX 上の効果が大きい割に 1 フレーム 1 文字列更新で済む。

## レイアウト

```
┌──────────────────────────────────────┐
│               0:42.3                 │  ← タイマー（上中央）
│              SAVED × 2               │
│      落下地点まで 42m ／ 着地まで 8.2s   │
│                                      │
│                                      │
│            （中央バナー領域）           │
│                                      │
│                                      │
│                              ╭────╮  │
│ seed / FPS（既存 Hud）        │ MAP │  │
│ 操作説明（既存 Hud、下中央）    ╰────╯  │
└──────────────────────────────────────┘
```

既存 Hud の要素（左下 seed/FPS、下中央ヘルプ）と衝突しない配置。エリアマップは右下 16px マージン。

## タイマー書式

- `Math.max(0, remaining)` を `m:ss.d`（分:秒.十分の一）で表示。
- 更新は毎フレームで良い（textContent の書き換え 1 回。既存 Hud の 0.5 秒スロットリングは FPS 用であり、タイマーは滑らかさ優先）。
- 残り 10 秒未満: 赤 + CSS アニメーションのパルス。
- オーバータイム（remaining 0 かつ滞空中）: `0:00.0 LAST!` を赤で表示。

## バナー遷移

| フェーズ遷移 | 表示 |
|---|---|
| → title | タイトルバナー表示、他を隠す |
| title → playing | タイトルを隠し、GO バナーを 1.5 秒表示してフェード |
| playing → clear | クリアバナー（キャッチ数入り） |
| playing → gameover | ゲームオーバーバナー |
| clear/gameover → playing（retry） | バナーを隠し GO バナー再生 |

フェーズの変化検出は `GameHud` 内で前回 phase を覚えて差分を取る（snapshot 契約のまま実現できる）。

## SessionSnapshot 契約

```ts
interface SessionSnapshot {
  phase: GamePhase;
  remaining: number;
  catchCount: number;
  overtime: boolean;
  girl: { x: number; z: number; y: number; dist: number; timeToLand: number } | null;
}
```

- `GameHud.update(snapshot)` を毎フレーム呼ぶ（`Game.tick` の最後、[11-game-state.md](11-game-state.md) の手順 9）。
- `Minimap.update` も同じ snapshot の `girl` を参照する。計算は `GameSession` / `GirlManager` 側で済ませ、DOM 層は表示のみ。

## 既存 Hud の変更

- ヘルプ文言: 「WASD / 矢印: 移動（走り）」「Shift: 歩く」に変更。他（ドラッグ・ホイール）は据え置き。
- seed 表示・FPS・URL コピーは無変更。
