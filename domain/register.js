import { equalPlates } from './plate.js';
import { patchGrid, patchSpan } from './patch-grid.js';
import { findPatch } from './patch-match.js';
import { consensus } from './consensus.js';

export function register(plates, radius) {
  const { width, height } = equalPlates(plates);
  if (!Number.isInteger(radius)|| radius<2 || radius>12 || Math.min(width,height)<2*radius+patchSpan+4) {
    throw new Error('搜索半径须为 2–12 像素，并为灰片保留足够的校准区域。');
  }
  const patches = patchGrid(width,height,radius);
  return Object.fromEntries(['red','blue'].map(name => {
    const matches = patches.map(patch => findPatch(plates.green,plates[name],patch,radius));
    return [name,{ matches, estimate: consensus(matches) }];
  }));
}
