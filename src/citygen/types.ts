// axis 'x': X 方向に伸びる道路（Z = offset の線上）
// axis 'z': Z 方向に伸びる道路（X = offset の線上)
export interface Road {
  axis: 'x' | 'z';
  offset: number;
  width: number; // 歩道込みの全幅
  major: boolean;
}

export interface Rect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

export type BlockKind = 'buildings' | 'plaza' | 'park';

export interface Block extends Rect {
  kind: BlockKind;
}

export type RoofType = 'flat' | 'ledge' | 'tower';

// フットプリントは軸平行（回転なし）に限定する。
// 衝突判定・インスタンシング・生成ロジックすべてがこれで単純化される。
export interface Building {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;      // floorHeight の倍数
  colorIndex: number;  // 壁色パレットのインデックス
  windowStyle: number; // 窓テクスチャスタイル
  roof: RoofType;
}

export type PropKind = 'lamp' | 'tree' | 'bench';

export interface Prop {
  kind: PropKind;
  x: number;
  z: number;
  rotation: number;
  scale: number;
}

export interface Spawn {
  x: number;
  z: number;
  heading: number;
}

export interface CityModel {
  seed: number;
  size: number;
  roads: Road[];
  blocks: Block[];
  buildings: Building[];
  props: Prop[];
  spawn: Spawn;
}
