# 少女の出現と落下

## 方針

- 出現地点選定・落下式・キャッチ判定は**純データモジュール**（`spawnPoint.ts` / `gameLogic.ts`）に置き、Vitest でテストする。
- three.js 依存は `GirlActor`（見た目）と `GirlManager`（滞空 1 体の管理）に閉じ込める。
- 定数はすべて `CONFIG.game` に置く（[本書末尾](#config-追加game-ブロック)）。

## 出現地点の選定（spawnPoint.ts）

```ts
findSpawnPoint(
  world: CollisionWorld, benches: Prop[], player: { x: number; z: number },
  rng: RNG,
  opts: { distMin: number; distMax: number; clearRadius: number;
          edgeMargin: number; maxAttempts: number }
): { x: number; z: number }
```

棄却サンプリング（最大 `spawnMaxAttempts = 100` 回）:

1. 角度 `θ = rng()·2π`、距離 `d = distMin + rng()·(distMax − distMin)` をサンプル。
2. 候補 `x = px + d·sinθ`, `z = pz + d·cosθ`。
3. ワールド境界チェック: `|x|, |z| ≤ citySize/2 − spawnEdgeMargin (5m)` を外れたら棄却。
4. **空き地判定 — `CollisionWorld.resolveCircle(x, z, spawnClearRadius = 1.0)` を再利用**。解決後の位置が候補と一致（`|Δ| < 1e-6`）すれば空き地。この 1 呼び出しで建物 AABB・街灯・街路樹・境界のすべてをテスト済みの空間ハッシュで判定でき、新しい幾何コードが不要。
5. **ベンチチェック**: ベンチは衝突半径 0 のため resolveCircle では検出できない。`kind === 'bench'` の Prop から 1.5m 以内なら棄却（ベンチ一覧は構築時に一度だけフィルタしておく。数十個の線形走査で十分軽い）。

**フォールバック（停止性の保証）**: 100 回失敗した場合（病的に密集したシード）、ランダムな道路上の点を返す。道路は生成規則上、建物が侵入しない（citygen テストで保証済み）。実質的に到達しない経路だが、発火した場合は `console.warn` を出す。

道路・広場・公園はマップの約 4〜5 割を占めるため、実際の採択は数回以内に成功する見込み。

### 出現距離のスケジュール（難易度上昇）

キャッチ数 `i`（= 現在の catchCount）に応じて距離上限を伸ばす:

```
distMin   = 25                                  [m]
distMax_i = min(55 + i·8, 80)                   [m]  // i=0:55, i=2:71, i≥4:80
```

## 落下式（gameLogic.ts）

出現高度は **80m 固定**（最高層ビル 60m より上 → 常に空を背景に視認できる）。重力加速ではなく**等速落下**とする。所要時間で直接制御でき、決定的でテストが容易。

```
fallDuration = clamp(fallReaction + (dist / runSpeed) · fallDetour, fallDurMin, fallDurMax)
             = clamp(3.0 + (d / 5.5) · 2.6, 12, 35)                [s]
fallSpeed    = fallHeight / fallDuration                            [m/s]
girl.y      -= fallSpeed · dt                                        // 毎フレーム
```

| 距離 d | fallDuration | fallSpeed | 直線到達に必要な平均速度 |
|---|---|---|---|
| 25 m | 14.8 s | 5.4 m/s | 1.7 m/s |
| 30 m | 17.2 s | 4.7 m/s | 1.7 m/s |
| 40 m | 21.9 s | 3.7 m/s | 1.8 m/s |
| 55 m | 29.0 s | 2.8 m/s | 1.9 m/s |
| 80 m | 35 s（クランプ） | 2.3 m/s | 2.3 m/s ← 走力の 42% で到達 |

### 到達可能性の根拠

街はグリッド状なので、歩行可能な経路長はほぼマンハッタン距離以下 = ユークリッド距離の √2 ≈ 1.414 倍以下。係数 `fallDetour = 2.6 > √2` に固定加算 `fallReaction = 3.0s`（出現の認知 + カメラ確認の猶予）を足しており、近距離は**歩き（2.0 m/s）でもほぼ間に合う**。最遠の 80m でも走力の 42% で届くため、道を 1〜2 本間違えても取り返せる緩いバランス。きつくする場合は `fallDetour` / `fallReaction` を下げる（チューニングノブ。初版 1.5 / 1.0 → 2.0 / 2.0 → 現在と、実プレイのフィードバックで 2 段階緩和した）。

なお「遠いほどゆっくり落ちる」という要件は `fallSpeed = 80 / fallDuration` から自動的に導かれる。

## 出現ペース

一度に一人。タイムライン:

```
GO → spawnDelayFirst (2.0s) → 1 人目落下（≈ fallDuration 秒）
   → キャッチ → spawnDelayNext (1.2s) → 2 人目 → …
```

- 残り時間が `minSpawnLead = 6s` 未満なら新規出現しない（消化不能な滞空を作らない）。
- 60 秒での想定人数は **2〜3 人**（創発的。調整は `spawnDelayNext` / `fallDetour` で行う）。

## キャッチ判定（gameLogic.ts）

**連続窓判定**（一瞬のスナップショット判定ではない）。毎フレーム、以下の順で評価する:

```ts
judgeCatch(girlY: number, dist2D: number, cfg): 'caught' | 'landed' | 'falling'
// caught  : girlY <= catchHeight (2.2) && dist2D <= catchRadius (1.5)
// landed  : girlY <= 0   （caught の後に評価 — 同一フレームの tie はキャッチ優先）
// falling : それ以外
```

- `catchHeight 3.5m` = キャラ身長 1.7m の約 2 倍（かなり甘め）。`catchRadius 3.0m` は 2D 水平距離（意図的に甘め — 精密操作のテストではなく「駆けつけて受け止める」気持ちよさを狙う）。
- 判定窓の持続: 落下速度 2.3〜5.4 m/s に対し高さ 3.5m の窓は 0.65〜1.5 秒 = 60fps で 39〜91 フレーム。dt クランプ（1/30）でも 19 回以上判定されるため、フレーム落ちに頑健。
- 判定ロジック自体はタイマーを参照しない。残り 0 秒際のケースは状態機械のオーバータイム規定（[11-game-state.md](11-game-state.md)）で解決する。

### キャッチ時の演出

- 少女アクターを即時削除。着地マーカーが白くフラッシュして拡大リングとともにフェード（0.4 秒）。
- `catchCount++`、HUD の「SAVED × n」がパルス。次の出現を予約。
- 抱きかかえアニメーションはスコープ外（将来課題として明記）。

## 着地マーカー

三人称視点で 3D の落下地点を目測するのは難しいため、**地面のリングマーカーを必須要素**とする。

- `THREE.RingGeometry` の平面メッシュを `(x, 0.05, z)` に配置（道路面 y=0.02〜0.03 より上の z-fighting 回避層）。
- 半径 = `catchRadius`（判定域がそのまま見える）。不透明度をパルスさせる。
- 色は落下進捗 `1 − girl.y / fallHeight` で 緑 → 黄 → 赤 に補間（残り時間の直感表示）。
- シャドウカメラはプレイヤー追従のため遠くの少女には影が落ちない。マーカーはその代替の役割も持つ。

## 少女の描画（GirlActor.ts）

### glTF の複製

- `Game.loadCharacter()` がパース済み `gltf` を保持し、`GirlActor` に渡す（**glb の二重ロードをしない**）。
- シーンの複製は `three/addons/utils/SkeletonUtils.js` の **`SkeletonUtils.clone`** を使う。素の `.clone()` は SkinnedMesh の骨格バインディングが壊れる。
- `AnimationClip` は純データなので共有可。少女専用の `AnimationMixer` を別途作る。

### ティントとスケール

- SkeletonUtils.clone は**マテリアルを共有**する。そのまま着色するとプレイヤーの色も変わる事故になるため、traverse して各メッシュの `material = material.clone()` を**先に**行い、その後 `material.color` に `girlTint = 0xffa8c8` を乗算する（テクスチャの上に乗る）。
- スケールは `Game.loadCharacter` と同じ Box3 正規化パターンで身長 `girlHeight = 1.5m` に。
- `castShadow = true`、`frustumCulled = false`（スキニングでバウンディングが壊れる既知の注意点、プレイヤーと同様）。

### 仰向け姿勢

Mixamo モデルは −Z 前方のため、プレイヤーと同じくラッパーグループで `rotation.y = π`（+Z 前方化）した上で、外側の「横たわりグループ」に `rotation.x = −π/2` を与える。これでモデルの顔（+Z）が +Y（空）を向く = 仰向け。**回転符号の間違い（うつ伏せ）は起きやすいため G3 の目視検証項目とする。**

### 落下中のアニメーション

- **Idle クリップを timeScale 0.5 で再生**。ゆったりした浮遊感に読める。静止 T ポーズは「壊れて見える」ため不採用。新規クリップは不要。
- オプションの味付け: 外側グループを `girlSpin = 0.4 rad/s` でゆっくりヨー回転。

### 着地時（ゲームオーバー）

ミキサーを停止し、横たわりグループを地面（y = 0.15）にスナップして表示を残す。

### girl.glb への差し替えの継ぎ目

```ts
new GirlActor({ gltf, tint: number | null, height: number })
```

- 専用モデルを導入する日は、`girlModelUrl`（既定 `models/character.glb`）から二つ目の GLTF をロードし `tint: null` で渡すだけ。CONFIG のキーが継ぎ目の目印。

### 描画コスト

少女 +2〜4 ドローコール、マーカー +1。予算（100 以下）に対し無視できる。

## GirlManager.ts（three.js 層）

- 滞空中の少女は最大 1 体: `{ actor, marker, x, z, y, fallSpeed }`。
- `update(dt, playerPos)`: y を積分 → `judgeCatch` を呼び、`'caught' | 'landed' | null` を `GameSession` に報告。
- 出現待ちカウントダウンと `findSpawnPoint` の呼び出しもここが担う。
- HUD / ミニマップ向けに `info: { x, z, y, dist, timeToLand } | null` を公開。

## CONFIG 追加（game ブロック）

```ts
// --- ゲーム（パズーキャッチ） ---
game: {
  duration: 60,          // 制限時間 [s]
  spawnDelayFirst: 2.0,  // GO から初回出現まで [s]
  spawnDelayNext: 1.2,   // キャッチから次の出現まで [s]
  spawnDistMin: 25,      // 出現距離の下限 [m]
  spawnDistMax: 55,      // 出現距離の上限（初期値）[m]
  spawnDistGrow: 8,      // キャッチごとの上限の伸び [m]
  spawnDistCap: 80,      // 上限の頭打ち [m]
  spawnEdgeMargin: 5,    // ワールド端からの余白 [m]
  spawnClearRadius: 1.0, // 着地点に必要な空き半径 [m]
  spawnMaxAttempts: 100, // 棄却サンプリング上限（超過時は道路上へフォールバック）
  fallHeight: 80,        // 出現高度 [m]（最高層 60m より上）
  fallReaction: 3.0,     // 猶予の固定加算 [s]（出現の認知 + カメラ確認）
  fallDetour: 2.6,       // 距離→所要時間係数（マンハッタン迂回 √2 に大きく余裕を上乗せ）
  fallDurMin: 12,        // 落下時間の下限 [s]
  fallDurMax: 35,        // 落下時間の上限 [s]（終盤の難易度上昇はこのクランプで生まれる）
  catchRadius: 3.0,      // キャッチ判定の水平半径 [m]
  catchHeight: 3.5,      // この高さ以下で判定開始 [m]
  minSpawnLead: 6,       // 残り時間がこれ未満なら新規出現なし [s]
  girlHeight: 1.5,       // 少女の身長 [m]
  girlTint: 0xffa8c8,    // 識別用ティント
  girlSpin: 0.4,         // 落下中の回転 [rad/s]
},
```

## テスト

### tests/gameLogic.test.ts

- fallDuration: d=30 → 17.18s、d=50 → 26.64s、下限 12s / 上限 35s のクランプ
- fallSpeed = 80 / fallDuration
- judgeCatch: catchHeight より上 → falling / `y ≤ catchHeight && dist ≤ catchRadius` → caught / 境界は含む / `y ≤ 0` かつ圏外 → landed / **同一フレーム tie → caught**
- 出現距離上限のスケジュール（catchCount 0/2/4 で 55/71/80）

### tests/spawnPoint.test.ts

- `generateCity(12345)` + 実 CollisionWorld で 200 サンプル全件が (a) 全建物 AABB（clearRadius 拡張）外、(b) ベンチから 1.5m 以上、(c) プレイヤーから [distMin, distMax] 内、(d) 境界 − マージン内
- 決定性: 同一 subRng → 同一の点
- フォールバック: 充足不能な opts で道路上の点が返る
