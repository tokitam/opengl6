# TODO — 実装進行管理

設計は [docs/](docs/00-overview.md) を参照。チェックは「実装 + 検証完了」時に付ける。

## M1: 足場
- [x] プロジェクト初期化（Vite + TypeScript + three.js、npm scripts）
- [x] index.html / main.ts / メインループ（dt クランプ）/ リサイズ対応
- [x] WebGL 非対応時のフォールバック表示

## M2: 街生成コア
- [x] シード付き PRNG（mulberry32 + ステージ別サブシード）
- [x] 道路網生成（不均一グリッド、大通り/生活道路）
- [x] 区画抽出（Block）+ 広場/公園の割り当て
- [x] ロット BSP 分割
- [x] 建物生成（中心ほど高いスカイライン、階高 3m 丸め、スタイル）
- [x] 小物配置（街灯・街路樹・ベンチ）
- [x] スポーン位置決定
- [x] Vitest: 決定性 / 建物非重複 / 道路非侵犯 / スポーン安全
- [x] `?seed=` 対応

## M3: 操作とカメラ
- [x] Input 抽象化（WASD/矢印/Shift/ドラッグ/ホイール）
- [x] CharacterController（カメラ相対移動、加減速、回頭）
- [x] ThirdPersonCamera（追従・回転・ズーム・スムージング）

## M4: 衝突
- [x] CollisionWorld（空間ハッシュ + 円 vs AABB/円 押し出し）
- [x] レイキャスト（カメラ遮蔽用 slab 法）
- [x] ワールド境界クランプ
- [x] カメラ遮蔽（引き寄せ即時 / 復帰補間）
- [x] Vitest: 押し出し / スライド / 内部脱出 / raycast

## M5: キャラクター
- [x] glTF ロード + カプセルフォールバック（Soldier.glb 取得済み）
- [x] AnimationController（Idle/Walk/Run、クロスフェード、ヒステリシス、timeScale 同期）
- [x] 移動方向への回頭・モデル正規化（身長 1.7m、前方 +Z）

## M6: 街のビジュアル
- [x] プロシージャル窓テクスチャ（Canvas 生成、4 スタイル）
- [x] スタイル別 InstancedMesh + instanceColor（壁色 8 色）
- [x] 屋根バリエーション（フラット/縁/塔屋）
- [x] 道路描画（車道・歩道・センターライン、交差点で分節）
- [x] 広場・公園・外周ヘッジ
- [x] Props 描画（街灯・街路樹・ベンチの InstancedMesh）
- [x] 空（グラデーション）・フォグ・追従シャドウ・ACES トーンマッピング

## M7: 仕上げ
- [x] HUD（操作説明オーバーレイ、シード表示 + URL コピー、FPS/ドローコール）
- [x] 型チェック + ビルド通過（`npm run build`）
- [x] 全テスト通過（21 件）
- [x] README

## 残タスク（要実機確認）
- [ ] 実ブラウザでの操作感チューニング（カメラ感度・加減速・シャドウのちらつき）
  - ヘッドレス Chrome では静止画のみ確認済み。`npm run dev` で要目視確認。
- [ ] 実機での FPS 計測（HUD 左下に表示される）

---

# ゲーム拡張「パズーキャッチ」

設計は [docs/10-game-overview.md](docs/10-game-overview.md) 〜 [docs/15-game-milestones.md](docs/15-game-milestones.md) を参照。

## G1: ゲーム基盤
- [x] CONFIG に `game` / `minimap` ブロック追加
- [x] Input: `run` → `slow` リネーム + `start`（Space/Enter/クリック）/ `retry`（R）エッジトリガ
- [x] 走りデフォルト化（Shift = 歩き）+ Hud ヘルプ文言更新
- [x] sessionReducer（純リデューサ）+ GameSession 骨格 + タイマー
- [x] タイトル / クリア / ゲームオーバーバナー
- [x] CharacterController.reset(spawn)
- [x] Vitest: sessionReducer / fallDuration 式

## G2: 出現と落下ロジック
- [x] spawnPoint.ts（resolveCircle 再利用の棄却サンプリング + ベンチチェック + 道路フォールバック）
- [x] gameLogic.ts（落下式・キャッチ判定・距離スケジュール）
- [x] GirlManager（出現待ち・落下積分・判定）
- [x] 着地マーカー（リング・進捗色 緑→黄→赤・パルス）
- [x] キャッチ / 着地 → 状態遷移の配線 + オーバータイム
- [x] 目標読み（距離・着地まで秒数）の HUD 表示
- [x] Vitest: spawnPoint / gameLogic

## G3: 少女ビジュアル
- [x] GirlActor（SkeletonUtils.clone、マテリアル複製 + ティント 0xffa8c8、1.5m 正規化）
- [x] 仰向け姿勢（rotation.x = −π/2）+ Idle 0.5 倍速 + スピン
- [x] キャッチエフェクト（白フラッシュ + 拡大リング）

## G4: エリアマップ
- [x] minimapMath.ts（worldToMap / clampToEdge）+ Vitest
- [x] オフスクリーン事前描画（CityModel → 1024×1024）
- [x] 毎フレーム合成（円形クリップ + キャラ yaw 回転 blit）
- [x] マーカー（プレイヤー三角・少女ドット + 落下進捗リング・圏外リムシェブロン）

## G5: HUD 仕上げとペース調整
- [x] GameHud 全要素（タイマー赤パルス・LAST 表示・バナー遷移）
- [x] ペース調整（60 秒で 2〜3 人想定。実プレイのフィードバックで 2 段階緩和済み）
- [x] タイトル画面のルール説明

## G6: 磨きと固め
- [x] ドキュメント同期・README 追記
- [x] 型チェック + ビルド + 全テスト通過（57 件）
- [x] ドローコール確認（71 calls、予算 100 以下）
- [ ] 実機での操作感確認（仰向けの目視・キャッチの手応え・60fps。`npm run dev` で要確認）

## 明示的にやらない / 保留（設計どおり）
- ゲームパッド対応（設計上オプション）
- シャドウのテクセルスナップ（ちらつきが目立つ場合のみ）
- 窓 UV のインスタンス別スケール（onBeforeCompile）— 固定 repeat で妥協
- タイル分割フラスタムカリング（性能問題が出た場合のみ）
- 【ゲーム】サウンド・BGM
- 【ゲーム】キャッチ時の抱きかかえアニメーション（エフェクトのみ）
- 【ゲーム】専用少女モデル girl.glb の調達（差し替えの継ぎ目のみ用意）
- 【ゲーム】スコア保存・ランキング・モバイル対応

## 進行ログ
- 2026-07-02: 実装開始
- 2026-07-02: M1–M2 完了。citygen 純データ層 + テスト（決定性・非重複・道路非侵犯）通過
- 2026-07-02: M3–M5 完了。衝突・カメラ・アニメーション実装、Soldier.glb 導入
- 2026-07-02: M6–M7 完了。ヘッドレス Chrome で描画確認（seed 12345 / 777 で別の街を確認、
  コンソールエラーなし）。ライティングを明るめに調整、three r185 の非推奨 API
  （Clock / PCFSoftShadowMap）を置換。ビルド + 全 21 テスト通過。
- 2026-07-05: ゲーム拡張「パズーキャッチ」の詳細設計完了（docs/10〜15）。実装は未着手。
  仕様確定事項: ミスは即ゲームオーバー / 少女モデルは character.glb 流用（ティント）/
  落下速度は距離連動（走れば間に合う保証）。マイルストーン G1–G6（目安 3〜4.5 日）。
- 2026-07-05: G1–G6 実装完了。新規 src/game/（types / sessionReducer / gameLogic /
  spawnPoint / minimapMath / GirlActor / GirlManager / GameSession）+ src/ui/（Minimap /
  GameHud）。ビルド + 全 57 テスト通過。ヘッドレス Chrome（SwiftShader）で
  タイトル → 開始 → プレイ中 HUD・エリアマップ表示を確認（71 draw calls、コンソール
  エラーなし）。ヘッドレスは低 FPS のためゲーム内時間が実時間より遅く進むが、
  dt クランプ（1/30）による想定内の挙動（実機 60fps では等速）。
- 2026-07-05: 実プレイのフィードバック「難しすぎる」を受け難易度を緩和。
  落下猶予: fallReaction 1.0→2.0s / fallDetour 1.5→2.0 / fallDurMax 22→28s。
  出現距離: spawnDistMax 70→65m / spawnDistGrow 12→10m / spawnDistCap 120→100m。
  キャッチ判定: catchRadius 1.5→2.2m / catchHeight 2.2→2.8m。
  最遠 100m でも走力の 65% で到達可能に（旧設定は 120m で全力走ちょうど）。
  想定人数は 60 秒で 2〜4 人に減少。docs/10・12・13・15 とテストを同期。
- 2026-07-05: 「まだ難しい」の再フィードバックで 2 段階目の緩和。
  落下猶予: fallReaction 2.0→3.0s / fallDetour 2.0→2.6 / fallDurMin 8→12s / fallDurMax 28→35s。
  出現距離: min 30→25m / max 65→55m / grow 10→8m / cap 100→80m。
  キャッチ判定: catchRadius 2.2→3.0m / catchHeight 2.8→3.5m。
  近距離は歩き（2.0m/s）でもほぼ間に合い、最遠 80m でも走力の 42% で到達可能。
  想定人数は 60 秒で 2〜3 人。docs/10・12・13・15 とテストを同期。
- 2026-07-05: エリアマップの左右反転バグを修正（ユーザー報告）。XZ 平面を +Y から
  見下ろす際の鏡映（追従カメラの画面右 = ワールド (−cos yaw, sin yaw)）が座標変換に
  入っておらず、前方=上は正しいが左右が鏡像になっていた。minimapMath.worldToMap と
  Minimap の blit 変換を修正し、「画面右の点がマップ右に出る」テストを追加（58 件）。
  docs/13 に原因と再発防止の注記を追記。
- 2026-07-07: README.md を全面更新（ルール・画面の見方・難易度ノブ・ディレクトリ構成・
  少女モデル差し替えの継ぎ目を反映）。
