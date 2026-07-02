# アーキテクチャ

## 基本方針

- **生成と描画の分離**: 街のプロシージャル生成は three.js に依存しない純粋なデータ生成（`CityModel` を返す純関数群）として実装し、それを three.js のシーングラフへ変換する層（`CityBuilder`）を別に置く。生成ロジック単体でユニットテストでき、衝突判定も同じ `CityModel` を参照できる。
- **決定的生成**: すべての乱数はシード付き PRNG（mulberry32 等）から取る。同じシードなら常に同じ街になる。`Math.random()` は使用禁止。
- **1 ワールド固定サイズ**: 無限スクロールやチャンクストリーミングはせず、起動時に有限サイズ（例: 512m × 512m）の街を一括生成する。デモの規模ではこれで十分で、実装が大幅に単純になる。
- **物理エンジン不使用**: キャラクターは平面上を動き、障害物は軸平行の矩形（建物・小物のフットプリント）だけなので、2D AABB の押し出しで足りる。

## モジュール構成とデータフロー

```
                    ┌─────────────┐
   seed (URL param) │  citygen/    │  純粋データ生成（three.js 非依存）
        ──────────► │  CityModel   │
                    └──────┬──────┘
             ┌─────────────┼──────────────┐
             ▼             ▼              ▼
      ┌────────────┐ ┌────────────┐ ┌────────────┐
      │ CityBuilder │ │ Collision  │ │ Spawn 位置  │
      │ (Mesh 構築) │ │ World      │ │ 決定        │
      └──────┬─────┘ └─────▲──────┘ └────────────┘
             ▼             │
      ┌────────────────────┴──────────────────┐
      │              Game (メインループ)         │
      │  Input → CharacterController → Camera  │
      │       → AnimationMixer → Renderer      │
      └────────────────────────────────────────┘
```

### 更新順序（毎フレーム）

1. `Input.poll()` — キー / マウス / パッドの状態をスナップショット
2. `CharacterController.update(dt)` — 希望速度の算出 → 衝突解決 → 位置確定
3. `AnimationController.update(dt)` — 移動速度からステート決定、クロスフェード
4. `ThirdPersonCamera.update(dt)` — 追従・回転・遮蔽処理
5. `renderer.render(scene, camera)`

`dt` は `clock.getDelta()` をクランプ（最大 1/30 秒）して使用し、タブ復帰時のワープを防ぐ。

## ディレクトリ構成

```
opengl6/
├── docs/                    # 本設計書
├── index.html
├── vite.config.ts
├── public/
│   └── models/character.glb # キャラクターモデル（Idle/Walk/Run 内蔵）
└── src/
    ├── main.ts              # エントリ。初期化と requestAnimationFrame ループ
    ├── Game.ts              # 各サブシステムの生成と update 順序の管理
    ├── config.ts            # 定数（街サイズ、速度、カメラ距離など）を一元管理
    ├── citygen/             # ★ three.js に依存しない
    │   ├── rng.ts           # シード付き PRNG
    │   ├── types.ts         # CityModel / Road / Block / Lot / Building / Prop
    │   ├── roads.ts         # 道路網生成
    │   ├── blocks.ts        # 区画・ロット分割
    │   ├── buildings.ts     # 建物パラメータ生成
    │   ├── props.ts         # 街灯・街路樹の配置
    │   └── generateCity.ts  # 上記を束ねる generateCity(seed): CityModel
    ├── world/
    │   ├── CityBuilder.ts   # CityModel → three.js メッシュ群（InstancedMesh 中心）
    │   ├── materials.ts     # 共有マテリアル・プロシージャルテクスチャ
    │   └── Environment.ts   # ライト、空、フォグ、地面
    ├── player/
    │   ├── Input.ts         # キーボード・マウス・ゲームパッド抽象化
    │   ├── CharacterController.ts
    │   └── AnimationController.ts
    ├── camera/
    │   └── ThirdPersonCamera.ts
    ├── collision/
    │   └── CollisionWorld.ts # AABB グリッド + 円 vs AABB 押し出し
    └── ui/
        └── Hud.ts           # 操作説明、シード表示、FPS 表示
```

## 主要データ型（citygen/types.ts）

```ts
interface CityModel {
  seed: number;
  size: number;                 // 一辺の長さ [m]（正方形）
  roads: Road[];                // 中心線 + 幅。描画とナビの両方に使う
  blocks: Block[];              // 道路に囲まれた区画
  buildings: Building[];        // フットプリント矩形 + 高さ + スタイル
  props: Prop[];                // 種別 + 位置 + 回転
  spawn: { x: number; z: number; heading: number }; // 初期位置（道路上）
}

interface Building {
  x: number; z: number;         // フットプリント中心
  width: number; depth: number; // 軸平行（回転なし）
  height: number;
  style: BuildingStyle;         // 色 / 窓パターン / 屋根種別のインデックス
}
```

建物のフットプリントを**軸平行（回転なし）に限定**するのが本設計の要。衝突判定・インスタンシング・生成ロジックのすべてが単純化される。グリッド都市という題材なら見た目の妥当性も損なわない。

## 設定の一元管理（config.ts）

街サイズ、道路幅、建物高さレンジ、歩行/走行速度、カメラ距離・感度などの調整パラメータはすべて `config.ts` に定数として集約する。チューニングはこのファイルだけを見ればよい状態を保つ。

## エラーハンドリング / フォールバック

- WebGL 非対応環境では案内メッセージを表示して終了。
- character.glb のロード失敗時はカプセル（`CapsuleGeometry`）で代替し、アニメーションなしで操作は可能とする（開発初期はこのモードで進める）。
