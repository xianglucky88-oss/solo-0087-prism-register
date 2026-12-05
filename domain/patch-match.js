import { windowValues } from './patch-read.js';
import { normalizedMasked } from './normalize.js';
import { correlation } from './correlation.js';
import { refine } from './subpixel.js';

// 一个 13×13 窗口里至少要保留的可比像素；少于它说明局部块大部分被遮住，退出投票。
const MIN_USABLE = 84;

export function findPatch(reference, moving, refRoi, movingRoi, patch, radius) {
  const refWindow = windowValues(reference, refRoi, patch);
  if (refWindow.usable < MIN_USABLE) {
    return { patch, status: 'occluded', usable: refWindow.usable, total: refWindow.total };
  }
  const ref = normalizedMasked(refWindow.values, refWindow.mask);
  if (!ref) return { patch, status: 'flat', usable: refWindow.usable, total: refWindow.total };

  const scores = new Map();
  const candidates = [];
  for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
    const win = windowValues(moving, movingRoi, patch, dx, dy);
    // 只在两片有效区的交集像素上比对：遮罩取两片的共同覆盖。
    const common = new Uint8Array(win.total);
    let usable = 0;
    for (let i = 0; i < win.total; i++) {
      common[i] = refWindow.mask[i] && win.mask[i] ? 1 : 0;
      usable += common[i];
    }
    if (usable < MIN_USABLE) {
      scores.set(`${dx},${dy}`, -1);
      continue;
    }
    const left = normalizedMasked(refWindow.values, common);
    const right = normalizedMasked(win.values, common);
    const score = left && right ? correlation(left, right) : -1;
    candidates.push({ dx, dy, score, usable });
    scores.set(`${dx},${dy}`, score);
  }

  if (!candidates.length) {
    return { patch, status: 'occluded', usable: 0, total: refWindow.total };
  }
  candidates.sort((a, b) => b.score - a.score || Math.hypot(a.dx, a.dy) - Math.hypot(b.dx, b.dy));
  const best = candidates[0];
  const rival = candidates.find(candidate => Math.max(Math.abs(candidate.dx - best.dx), Math.abs(candidate.dy - best.dy)) > 1);
  const margin = best.score - (rival?.score ?? -1);
  const usable = best.usable;
  if (best.score < .72 || margin < .025) {
    return { patch, ...best, margin, usable, status: 'ambiguous' };
  }
  return {
    patch,
    ...refine(best, (dx, dy) => scores.get(`${dx},${dy}`)),
    score: best.score,
    margin,
    usable,
    total: refWindow.total,
    status: 'matched',
  };
}
