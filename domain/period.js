// 周期网点分析：在位移相关面上提取峰，并识别相隔一个网点周期的重复峰族。
// 纯计算模块，不依赖浏览器或第三方库。

export const PEAK_FLOOR = 0.55;        // 进入候选视野的最低相关分
export const STRONG_GAP = 0.12;         // 与最高峰的分差不超过此值才算强峰
export const EQUIV_GAP = 0.05;          // 分差在此范围内视为“无法分辨”的等价位移
export const MIN_PERIOD = 2.5;         // 小于该距离的重复向量不视为网点周期
export const CLUSTER_TOL = 0.9;         // 位移聚类容差（像素）

export function scoreAtFactory(scores, radius) {
  const span = 2 * radius + 1;
  return (dx, dy) => {
    if (!Number.isInteger(dx) || !Number.isInteger(dy)) return undefined;
    if (dx < -radius || dx > radius || dy < -radius || dy > radius) return undefined;
    return scores[(dy + radius) * span + (dx + radius)];
  };
}

// 8 邻域局部极大值；分数相同时按离原点更近、再按坐标确定性排序。
export function localPeaks(scoreAt, radius, { floor = PEAK_FLOOR } = {}) {
  const peaks = [];
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const score = scoreAt(dx, dy);
      if (!Number.isFinite(score) || score < floor) continue;
      let isPeak = true;
      for (let yy = dy - 1; yy <= dy + 1 && isPeak; yy++) {
        for (let xx = dx - 1; xx <= dx + 1; xx++) {
          if (xx === dx && yy === dy) continue;
          const neighbor = scoreAt(xx, yy);
          if (Number.isFinite(neighbor) && neighbor > score) { isPeak = false; break; }
        }
      }
      if (isPeak) peaks.push({ dx, dy, score });
    }
  }
  peaks.sort((a, b) =>
    b.score - a.score ||
    Math.hypot(a.dx, a.dy) - Math.hypot(b.dx, b.dy) ||
    a.dy - b.dy || a.dx - b.dx);
  return peaks;
}

export function shiftKey(dx, dy) { return `${dx},${dy}`; }

function collinearChain(anchor, vx, vy, peakMap, radius) {
  const chain = [];
  for (let k = -4; k <= 4; k++) {
    const dx = anchor.dx + k * vx;
    const dy = anchor.dy + k * vy;
    if (dx < -radius || dx > radius || dy < -radius || dy > radius) continue;
    const peak = peakMap.get(shiftKey(dx, dy));
    if (peak) chain.push({ k, dx, dy, score: peak.score });
  }
  return chain;
}

// 找出以 best 为基准的重复周期向量。每个向量对应一条至少含 3 个强峰的链，
// 或含 2 个近同分峰且链上还有第三个（可稍弱）峰。
export function detectPeriodVectors(peaks, best, radius, options = {}) {
  const scoreGap = options.strongGap ?? STRONG_GAP;
  const floor = options.floor ?? PEAK_FLOOR;
  const strong = peaks.filter(p => p.score >= best.score - scoreGap && p.score >= floor);
  const peakMap = new Map(strong.map(p => [shiftKey(p.dx, p.dy), p]));
  const vectors = [];
  const seen = new Set();
  for (const q of strong) {
    const vx = q.dx - best.dx;
    const vy = q.dy - best.dy;
    const length = Math.hypot(vx, vy);
    if (length < (options.minPeriod ?? MIN_PERIOD)) continue;
    const id = shiftKey(vx, vy);
    if (seen.has(id) || seen.has(shiftKey(-vx, -vy))) continue;
    seen.add(id);
    const chain = collinearChain(best, vx, vy, peakMap, radius);
    const nearTies = chain.filter(p => p.score >= best.score - EQUIV_GAP).length;
    if (chain.length >= 3 || (chain.length >= 2 && nearTies >= 2)) {
      vectors.push({
        dx: vx, dy: vy, length,
        chain,
        members: chain.length,
        nearTies,
        meanScore: chain.reduce((s, p) => s + p.score, 0) / chain.length,
      });
    }
  }
  vectors.sort((a, b) => b.members - a.members || b.nearTies - a.nearTies || a.length - b.length);
  return vectors;
}

// 依据检测到的周期基向量，枚举 best 周围的整族重复峰（整数位移）。
export function aliasFamily(best, vectors, peaks, radius) {
  const peakMap = new Map(peaks.map(p => [shiftKey(p.dx, p.dy), p]));
  const basis = vectors.slice(0, 2);
  const family = new Map();
  const add = (dx, dy, via) => {
    const peak = peakMap.get(shiftKey(dx, dy));
    if (!peak) return;
    const existing = family.get(shiftKey(dx, dy));
    if (!existing || peak.score > existing.score) family.set(shiftKey(dx, dy), { ...peak, via });
  };
  add(best.dx, best.dy, 'best');
  if (basis.length === 0) return [...family.values()].sort((a, b) => b.score - a.score);
  const [v1, v2] = basis;
  for (let k = -4; k <= 4; k++) {
    add(best.dx + k * v1.dx, best.dy + k * v1.dy, `周期向量(${v1.dx},${v1.dy})`);
  }
  if (v2) {
    for (let l = -4; l <= 4; l++) {
      add(best.dx + l * v2.dx, best.dy + l * v2.dy, `周期向量(${v2.dx},${v2.dy})`);
      for (let k = -3; k <= 3; k++) {
        add(best.dx + k * v1.dx + l * v2.dx, best.dy + k * v1.dy + l * v2.dy, '二维网点晶格');
      }
    }
  }
  return [...family.values()].sort((a, b) => b.score - a.score);
}

export function shiftsClose(a, b, tol = CLUSTER_TOL) {
  return Number.isFinite(a.dx) && Number.isFinite(b.dx) && Math.hypot(a.dx - b.dx, a.dy - b.dy) <= tol;
}

// 带权重的位移聚类：按权重降序处理，归入均值最近的簇（容差内），否则新建簇。
export function clusterShifts(votes, tol = CLUSTER_TOL) {
  const ordered = [...votes].sort((a, b) => (b.weight ?? b.score ?? 1) - (a.weight ?? a.score ?? 1));
  const clusters = [];
  for (const vote of ordered) {
    let target = null;
    let bestDist = Infinity;
    for (const cluster of clusters) {
      const d = Math.hypot(vote.dx - cluster.dx, vote.dy - cluster.dy);
      if (d <= tol && d < bestDist) { target = cluster; bestDist = d; }
    }
    if (!target) {
      clusters.push({ dx: vote.dx, dy: vote.dy, weightSum: vote.weight ?? vote.score ?? 1, members: [vote] });
    } else {
      const w = vote.weight ?? vote.score ?? 1;
      target.dx = (target.dx * target.weightSum + vote.dx * w) / (target.weightSum + w);
      target.dy = (target.dy * target.weightSum + vote.dy * w) / (target.weightSum + w);
      target.weightSum += w;
      target.members.push(vote);
    }
  }
  return clusters.map((cluster, index) => ({
    id: `H${index + 1}`,
    dx: cluster.dx, dy: cluster.dy,
    weight: cluster.weightSum,
    members: cluster.members,
  }));
}
