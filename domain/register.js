import { equalPlates } from './plate.js';
import { patchGrid } from './patch-grid.js';
import { findPatch } from './patch-match.js';
import { consensus, explainConsensus } from './consensus.js';

function validateRadius(width, height, radius) {
  if (!Number.isInteger(radius) || radius < 2 || radius > 12) {
    throw new Error('搜索半径须为 2–12 像素。');
  }
  if (Math.min(width, height) < 2 * radius + 13 + 4) {
    throw new Error('搜索半径过大，请为灰片保留足够的校准区域。');
  }
}

// 只对一个通道做配准：重圈某片范围时仅重算依赖该片的证据。
export function registerChannel(plates, rois, name, radius) {
  const { width, height } = equalPlates(plates);
  validateRadius(width, height, radius);
  const patches = patchGrid(rois.green, radius);
  const matches = patches.map(patch =>
    findPatch(plates.green, plates[name], rois.green, rois[name], patch, radius));
  return { matches, estimate: consensus(matches), explain: explainConsensus(matches) };
}

export function register(plates, rois, radius) {
  equalPlates(plates);
  return Object.fromEntries(['red', 'blue'].map(name => [name, registerChannel(plates, rois, name, radius)]));
}
