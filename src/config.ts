// 調整パラメータの一元管理。チューニングはこのファイルだけを見ればよい状態を保つ。
export const CONFIG = {
  // --- 街生成 ---
  citySize: 512,          // ワールド一辺 [m]
  blockMin: 40,           // 道路間隔の最小 [m]
  blockMax: 70,           // 道路間隔の最大 [m]
  majorRoadWidth: 16,     // 大通り幅（歩道含む）[m]
  minorRoadWidth: 8,      // 生活道路幅（歩道含む）[m]
  sidewalkWidth: 2,       // 歩道幅（道路の両端）[m]
  lotMin: 12,             // ロット一辺の最小 [m]
  lotMax: 25,             // ロット一辺の最大 [m]
  plazaMinDim: 15,        // これ未満の短辺を持つ区画は広場化 [m]
  parkChance: 0.08,       // 建物区画を公園に変換する確率
  floorHeight: 3,         // 階高 [m]（建物高さはこの倍数に丸める）
  heightCenter: [25, 60] as const, // 中心部の高さレンジ [m]
  heightEdge: [6, 15] as const,    // 周縁部の高さレンジ [m]
  wallColorCount: 8,
  windowStyleCount: 4,

  // --- キャラクター ---
  walkSpeed: 2.0,         // [m/s]
  runSpeed: 5.5,          // [m/s]
  accelTau: 0.15,         // 加速の時定数 [s]
  decelTau: 0.1,          // 減速の時定数 [s]
  turnRate: 10,           // 回頭速度 [rad/s]（指数補間の係数）
  charRadius: 0.35,       // 衝突円半径 [m]
  charHeight: 1.7,        // 身長 [m]

  // --- カメラ ---
  camera: {
    fov: 55,
    near: 0.3,
    far: 600,
    distance: 4.5,
    minDistance: 2,
    maxDistance: 10,
    initElev: (15 * Math.PI) / 180,   // 仰角（正 = カメラが上 = 見下ろし）
    minElev: (-10 * Math.PI) / 180,
    maxElev: (70 * Math.PI) / 180,
    sensitivity: 0.005,   // [rad/px]
    rotTau: 0.08,         // 回転スムージング時定数 [s]
    pivotTau: 0.05,       // 注視点追従時定数 [s]
    distTau: 0.15,        // ズーム時定数 [s]
    occlRecoverTau: 0.3,  // 遮蔽復帰時定数 [s]（引き寄せは即時）
    pivotHeight: 1.5,     // 注視点の高さ（足元基準）[m]
    collisionPad: 0.3,    // 遮蔽ヒット位置からのマージン [m]
    minOccl: 0.6,         // 引き寄せの下限距離 [m]
  },

  // --- 環境 ---
  fogNear: 150,
  fogFar: 450,

  // --- ループ ---
  maxDt: 1 / 30,          // dt クランプ（タブ復帰ワープ防止）
} as const;
