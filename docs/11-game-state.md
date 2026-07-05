# 状態機械とセッション

## 方針

- ゲームの進行状態は**純リデューサ**（`sessionReducer.ts`、three.js 非依存）で管理し、遷移表をそのまま Vitest でテストする。既存の「citygen は純データ / CityBuilder が three.js 化」と同じ分離。
- 副作用（少女の生成・削除、HUD 更新、プレイヤーリセット）は `GameSession.ts` に集約し、`Game.ts` は配線のみ行う薄い層に保つ。

## 状態と遷移

```ts
export type GamePhase = 'title' | 'playing' | 'clear' | 'gameover';

export interface SessionState {
  phase: GamePhase;
  remaining: number;   // 残り時間 [s]（オーバータイム中は 0 のまま）
  catchCount: number;  // キャッチ済み人数
  attempt: number;     // 試行回数（リトライごとに +1、少女 RNG のサブシードに使用）
}

export type GameEvent =
  | { type: 'start' }        // タイトルで Space/Enter/クリック
  | { type: 'girlCaught' }
  | { type: 'girlLanded' }
  | { type: 'timeUp' }       // remaining が 0 に到達、かつ滞空中の少女なし
  | { type: 'retry' };       // clear/gameover で R
```

「READY…GO!」のカウントダウンは独立した状態にしない。`playing` 開始直後 1.5 秒の HUD バナー演出であり、その間もプレイヤーは移動できる（先に走り出せるほうが操作感が良く、初回出現は 2 秒後なので不利にならない）。

### 遷移表

| From | Event | To | 副作用 |
|---|---|---|---|
| title | start | playing | `remaining=60`, `catchCount=0`, `attempt++`, 少女 RNG を `subRng(seed, 200 + attempt)` で作成、初回出現を `spawnDelayFirst` 秒後に予約 |
| playing | girlCaught | playing | `catchCount++`, 次の出現を `spawnDelayNext` 秒後に予約（`remaining ≥ minSpawnLead` の場合のみ） |
| playing | girlLanded | gameover | 出現予約・タイマー停止。少女は地面に横たわったまま表示を残す |
| playing | timeUp | clear | — |
| clear / gameover | retry | playing | プレイヤーを `city.spawn` にリセット（街は再生成しない）、start と同じ初期化 |

### オーバータイム規定（残り 0 秒と滞空少女の競合解決）

タイマーが 0 に達しても**滞空中の少女がいる限り `playing` を継続**する（HUD には `0:00.0 LAST!` を表示）。新規出現の予約だけが止まる。

- 滞空中の少女をキャッチ → `girlCaught` の後、滞空なし & remaining 0 で `timeUp` → **clear**
- 滞空中の少女が着地 → `girlLanded` → **gameover**

すなわちクリア条件は「`remaining ≤ 0` かつ滞空中の少女がいない」。ミスは即ゲームオーバーなので、この時点で降ってきた全員をキャッチ済みであることが保証される。キャッチ判定と着地判定が同一フレームで成立した場合はキャッチを優先する（[12-falling-girl.md](12-falling-girl.md)）。

### リトライ仕様

- **街は同一**（`CityModel` を再生成しない）。高速で、地形を学習してリトライする面白さを残す。
- **少女の出現シーケンスは試行ごとに再抽選**。`subRng(seed, 200 + attempt)` により同一シード・同一試行回数なら再現可能（決定性の維持）。ステージ番号 200 番台は citygen（1〜4 番）と衝突しない。
- `CharacterController` に `reset(spawn: Spawn)` を追加する（位置・yaw を設定し、速度ベクトルと speed を 0 に）。

## フェーズ別の有効系統

| | 移動入力 | カメラ操作 | タイマー | 出現 | 少女落下 | アニメーション |
|---|---|---|---|---|---|---|
| title | ✗（ゼロ化） | ✓ | ✗ | ✗ | — | ✓（Idle） |
| playing | ✓ | ✓ | ✓ | ✓（remaining ≥ minSpawnLead） | ✓ | ✓ |
| clear | ✗ | ✓ | ✗ | ✗ | — | ✓ |
| gameover | ✗ | ✓ | ✗ | ✗ | 凍結（横たわり） | ✓ |

カメラは全フェーズで生かす（タイトルや結果画面で街を見回せるのは心地よく、コストもない）。移動のゲートは `Game.tick` 内で行い、`phase !== 'playing'` のときは `moveX/moveY` を 0 にした `InputState` のコピーを `CharacterController` に渡す。

## Game.ts の改訂 update 順序

```
1. input.poll()
2. session.update(dt, controller.position)    // タイマー・出現予約・start/retry イベント処理
3. controller.update(dt, gatedInput, cam.yaw) // playing 以外は移動ゼロ化した入力
4. anim.update(dt, controller.speed)
5. girlManager.update(dt, controller.position) // 落下積分 + キャッチ/着地判定
6. cam.update(dt, charPos, input, world)       // 既存のまま
7. env.update(charPos)                         // 既存のまま
8. minimap.update(controller.position, controller.yaw, girlManager.info)
9. renderer.render() → hud.tick() → gameHud.update(session.snapshot)
```

キャッチ判定（手順 5）は移動解決（手順 3）の**後**に行う。プレイヤーのそのフレームの最終位置で判定され、1 フレーム分の不利が生じない。

## Input の拡張

### 走りデフォルト化: `run` → `slow` リネーム

要件「基本を走りに」の実現は、**入力のセマンティクスを源流でリネーム**する方式を採る。

```ts
// Input.ts
slow: has('ShiftLeft') || has('ShiftRight'),   // Shift = 歩き

// CharacterController.ts
const maxSpeed = input.slow ? CONFIG.walkSpeed : CONFIG.runSpeed;
```

不採用にした代替案:

- **CONFIG の walkSpeed / runSpeed の値を入れ替える** — `AnimationController` の足滑り補正（`WALK_CLIP_SPEED 2.0` / `RUN_CLIP_SPEED 5.5`）とヒステリシス閾値が暗黙に壊れる。
- **CharacterController 内で反転し、フィールド名 `run` を残す** — API が嘘をつく。

`AnimationController` は**変更不要**。状態遷移は速度値ベース（Run ON 3.7 / OFF 3.3 m/s は walkSpeed 2.0 と runSpeed 5.5 の間にある）なので、どちらの速度がデフォルトかに依存しない。

### アクションキーの追加

`InputState` にエッジトリガ（そのフレームに押された瞬間のみ true）のフィールドを追加する。

| フィールド | キー | 用途 |
|---|---|---|
| `start` | Space / Enter / クリック | タイトルからの開始 |
| `retry` | R | クリア / ゲームオーバーからのリトライ |

実装は「このフレームで新規に押されたキー」の集合を `poll()` で切り出す方式（既存の lookDX/lookDY と同様、poll 時にクリア）。

### ヘルプ文言の更新

既存 `Hud` の操作説明を「移動 = 走り（デフォルト）／ Shift = 歩く」に改める。

## GameSession の責務

```ts
class GameSession {
  readonly snapshot: SessionSnapshot;  // HUD/Minimap 向けの読み取り専用ビュー
  update(dt: number, playerPos: Vector3): void;
  handleInput(input: InputState): void;  // start/retry エッジの処理
}

interface SessionSnapshot {
  phase: GamePhase;
  remaining: number;
  catchCount: number;
  overtime: boolean;
  girl: { x: number; z: number; y: number; dist: number; timeToLand: number } | null;
}
```

- `SessionState` の保持と `sessionReducer.applyEvent` の呼び出し
- タイマー進行（`tickTimer`）と出現予約カウントダウン
- `GirlManager` からの `'caught' | 'landed'` 報告をイベントに変換
- `CharacterController.reset` の呼び出し（retry 時）
- DOM 層（GameHud / Minimap）にはロジックを持たせず、`SessionSnapshot` のみを渡す

## テスト（tests/sessionReducer.test.ts）

- 遷移表の全行（title+start、playing+girlLanded、playing+timeUp、clear/gameover+retry）
- オーバータイム: remaining 0 で滞空中 → timeUp が発火しない、キャッチ後に clear、着地で gameover
- retry で remaining/catchCount がリセットされ attempt が増える
- `remaining < minSpawnLead` で新規出現が予約されない
