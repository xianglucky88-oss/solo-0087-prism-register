import { patchGrid, patchSpan } from './patch-grid.js';
import { findPatch } from './patch-match.js';
import { consensus } from './consensus.js';

// 在不预设通道角色的前提下，估计 moving 相对 reference 的采样偏移。
// 与 register.js 的区别：两片都只是匿名灰片，reference 不再固定为绿片。
export function pairOffset(reference, moving, radius) {
  if (reference.width !== moving.width || reference.height !== moving.height) {
    throw new Error('配准的两张灰片应使用相同像素尺寸。');
  }
  const { width, height } = reference;
  if (!Number.isInteger(radius) || radius < 2 || radius > 12 ||
      Math.min(width, height) < 2 * radius + patchSpan + 4) {
    throw new Error('搜索半径须为 2–12 像素，并为灰片保留足够的校准区域。');
  }
  const patches = patchGrid(width, height, radius);
  const matches = patches.map(patch => findPatch(reference, moving, patch, radius));
  return { matches, estimate: consensus(matches) };
}
