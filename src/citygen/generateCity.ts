import { CONFIG } from '../config';
import { subRng } from './rng';
import { generateRoads } from './roads';
import { generateBlocks } from './blocks';
import { generateBuildings } from './buildings';
import { generateProps } from './props';
import type { CityModel, Road, Spawn } from './types';

// 中心に最も近い大通り交差点の路上を初期位置にする。
// 「開いた瞬間に街並みが見通せる」ことを保証する。
function chooseSpawn(roads: Road[]): Spawn {
  const nearest = (rs: Road[]): Road =>
    rs.reduce((a, b) => (Math.abs(b.offset) < Math.abs(a.offset) ? b : a));
  const pickAxis = (axis: 'x' | 'z'): Road => {
    const majors = roads.filter((r) => r.axis === axis && r.major);
    return nearest(majors.length ? majors : roads.filter((r) => r.axis === axis));
  };
  const rx = pickAxis('x'); // Z = offset の横道路
  const rz = pickAxis('z'); // X = offset の縦道路
  // 大通り（X 方向）に沿って +X を向く
  return { x: rz.offset, z: rx.offset, heading: Math.PI / 2 };
}

export function generateCity(seed: number): CityModel {
  const roads = generateRoads(subRng(seed, 1));
  const blocks = generateBlocks(roads, subRng(seed, 2));
  const buildings = generateBuildings(blocks, CONFIG.citySize, subRng(seed, 3));
  const props = generateProps(roads, blocks, CONFIG.citySize, subRng(seed, 4));
  const spawn = chooseSpawn(roads);
  return { seed, size: CONFIG.citySize, roads, blocks, buildings, props, spawn };
}
