// エリアマップの座標変換。DOM / canvas に依存しない（Vitest 対象）。
// キャラの前方ベクトルはワールド XZ で (sin yaw, cos yaw)。
// XZ 平面を +Y から見下ろすため鏡映が 1 回入る点に注意:
// 追従カメラの「画面右」はワールドの (-cos yaw, sin yaw) であり、
// これをマップの +x（右）に写す。前方はマップの -y（上）。

// 戻り値はマップ中心からのオフセット [px]（呼び出し側が中心座標を足す）
export function worldToMap(
  rel: { x: number; z: number },
  yaw: number,
  scale: number,
): { x: number; y: number } {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const ux = rel.z * s - rel.x * c; // 画面右方向の成分
  const uz = rel.x * s + rel.z * c; // 前方成分 → マップ上
  return { x: ux * scale, y: -uz * scale };
}

// 円形マップの圏外なら円周上へ射影する（リム表示用）
export function clampToEdge(
  x: number,
  y: number,
  radiusPx: number,
): { x: number; y: number; clamped: boolean } {
  const d = Math.hypot(x, y);
  if (d <= radiusPx) return { x, y, clamped: false };
  const k = radiusPx / d;
  return { x: x * k, y: y * k, clamped: true };
}
