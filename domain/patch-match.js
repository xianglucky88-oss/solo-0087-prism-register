import { windowValues } from './patch-read.js';
import { normalized } from './normalize.js';
import { correlation } from './correlation.js';
import { refine } from './subpixel.js';

export function findPatch(reference, moving, patch, radius) {
  const ref = normalized(windowValues(reference, patch));
  if (!ref) return { patch, status: 'flat' };
  const scores = new Map();
  const candidates = [];
  for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
    const score = correlation(ref, normalized(windowValues(moving,patch,dx,dy)));
    candidates.push({ dx, dy, score });
    scores.set(`${dx},${dy}`, score);
  }
  candidates.sort((a,b) => b.score-a.score || Math.hypot(a.dx,a.dy)-Math.hypot(b.dx,b.dy));
  const best = candidates[0];
  const rival = candidates.find(candidate => Math.max(Math.abs(candidate.dx-best.dx),Math.abs(candidate.dy-best.dy)) > 1);
  const margin = best.score - (rival?.score ?? -1);
  if (best.score < .72 || margin < .025) return { patch, ...best, margin, status: 'ambiguous' };
  return { patch, ...refine(best,(dx,dy) => scores.get(`${dx},${dy}`)), score: best.score, margin, status:'matched' };
}
