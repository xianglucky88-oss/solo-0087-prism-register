function displacement(left, center, right) {
  if (left === undefined || right === undefined || left <= -1 || right <= -1) return 0;
  const denominator = left - 2 * center + right;
  if (denominator >= -.0001) return 0;
  return Math.min(.5,Math.max(-.5,(left-right) / (2*denominator)));
}

export function refine(best, scoreAt) {
  const { dx, dy, score } = best;
  return {
    dx: dx + displacement(scoreAt(dx-1,dy),score,scoreAt(dx+1,dy)),
    dy: dy + displacement(scoreAt(dx,dy-1),score,scoreAt(dx,dy+1)),
  };
}
