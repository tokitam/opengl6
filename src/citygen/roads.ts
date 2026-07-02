import { CONFIG } from '../config';
import { randInt, randRange, type RNG } from './rng';
import type { Road } from './types';

// -half から +half まで、不均一な間隔で道路線を引く。両端は必ず外周道路。
function lineOffsets(rng: RNG): number[] {
  const half = CONFIG.citySize / 2;
  const offsets = [-half];
  let cur = -half;
  for (;;) {
    cur += randRange(rng, CONFIG.blockMin, CONFIG.blockMax);
    if (cur > half - CONFIG.blockMin) {
      offsets.push(half);
      break;
    }
    offsets.push(cur);
  }
  return offsets;
}

// 3〜4 本に 1 本を大通りにする。外周（先頭・末尾）は対象外。
function chooseMajors(rng: RNG, count: number): Set<number> {
  const majors = new Set<number>();
  let i = randInt(rng, 1, 2);
  while (i < count - 1) {
    majors.add(i);
    i += randInt(rng, 3, 4);
  }
  return majors;
}

export function generateRoads(rng: RNG): Road[] {
  const roads: Road[] = [];
  for (const axis of ['x', 'z'] as const) {
    const offsets = lineOffsets(rng);
    const majors = chooseMajors(rng, offsets.length);
    offsets.forEach((offset, i) => {
      const major = majors.has(i);
      roads.push({
        axis,
        offset,
        width: major ? CONFIG.majorRoadWidth : CONFIG.minorRoadWidth,
        major,
      });
    });
  }
  return roads;
}
