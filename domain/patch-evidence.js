import { windowValues } from './patch-read.js';
import { normalized } from './normalize.js';
import { correlation } from './correlation.js';
import { refine } from './subpixel.js';
import {
  scoreAtFactory, localPeaks, detectPeriodVectors, aliasFamily,
  EQUIV_GAP,
} from './period.js';

const DISCRIM_MARGIN = 0.03;
const DISCRIM_SCORE = 0.72;

// 单个校准块的完整取证结果：
//  - peaks：相关面上的全部显著峰（点查时可画峰图）
//  - family / aliases：相隔一个网点周期、得分相近、该块无法分辨的位移族
//  - verdict：discriminative（排除其他位移）| periodic（周期多解）| weak（证据弱）| flat（无纹理）
//  - 非有限相关分（窗口越界等）按缺失处理，不参与峰提取。

export const VERDICT_LABEL = {
  discriminative: '可分辨 · 唯一峰',
  periodic: '周期网点 · 多解',
  weak: '证据不足',
  flat: '平坦 · 无纹理',
};

export function analyzePatch(reference, moving, patch, radius, options = {}) {
  const size = patch.size;
  const refVector = normalized(windowValues(reference, patch));
  const base = {
    id: patch.id ?? `${patch.x},${patch.y}`,
    patch: { x: patch.x, y: patch.y, size },
    zone: patch.zone ?? null,
    edge: Boolean(patch.edge),
    radius,
  };
  if (!refVector) {
    return {
      ...base,
      status: 'flat', verdict: 'flat',
      best: null, peaks: [], candidates: [], aliases: [], period: null,
      margin: -1, scoreGrid: null,
      conclusion: '该块是常量/平坦区域，标准化后没有纹理，不能提供位移证据，已排除在共识之外。',
    };
  }

  const span = 2 * radius + 1;
  const scores = new Array(span * span).fill(Number.NaN);
  const scoreAt = scoreAtFactory(scores, radius);
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const movingVector = normalized(windowValues(moving, patch, dx, dy));
      if (!movingVector) continue;
      const score = correlation(refVector, movingVector);
      if (Number.isFinite(score)) scores[(dy + radius) * span + (dx + radius)] = score;
    }
  }

  const peaks = localPeaks(scoreAt, radius, { floor: options.peakFloor ?? 0.55 });
  if (peaks.length === 0) {
    return {
      ...base, status: 'weak', verdict: 'weak',
      best: null, peaks: [], candidates: [], aliases: [], period: null,
      margin: -1, scoreGrid: { radius, values: scores },
      conclusion: '该块在搜索范围内没有达到显著阈值的相关峰，证据不足，不参与自动位移表决。',
    };
  }

  const bestPeak = peaks[0];
  const refined = refine(bestPeak, scoreAt);
  const best = {
    dx: bestPeak.dx, dy: bestPeak.dy, score: bestPeak.score,
    refinedDx: Number.isFinite(refined.dx) ? refined.dx : bestPeak.dx,
    refinedDy: Number.isFinite(refined.dy) ? refined.dy : bestPeak.dy,
  };

  const vectors = detectPeriodVectors(peaks, bestPeak, radius, options);
  const family = vectors.length ? aliasFamily(bestPeak, vectors, peaks, radius) : [bestPeak];
  const familyKeys = new Set(family.map(p => `${p.dx},${p.dy}`));
  const equivalent = family.filter(p => p.score >= bestPeak.score - (options.equivGap ?? EQUIV_GAP));
  const period = vectors[0]
    ? { dx: vectors[0].dx, dy: vectors[0].dy, pitch: Math.round(vectors[0].length * 100) / 100, strength: vectors[0].meanScore, chains: vectors.map(v => ({ dx: v.dx, dy: v.dy, members: v.members })) }
    : null;

  // 与最佳峰不在同一周期族内的最强对手峰，用于衡量“能否排除其他位移”。
  const rival = peaks.find(p =>
    Math.max(Math.abs(p.dx - bestPeak.dx), Math.abs(p.dy - bestPeak.dy)) > 1 &&
    !familyKeys.has(`${p.dx},${p.dy}`));
  const margin = bestPeak.score - (rival?.score ?? -1);

  const nearTiedFamily = equivalent.filter(p =>
    Math.hypot(p.dx - bestPeak.dx, p.dy - bestPeak.dy) >= (options.minPeriod ?? 2.5));
  const isPeriodic = Boolean(period) && nearTiedFamily.length >= 1 &&
    equivalent.some(p => p !== equivalent[0] && p.score >= bestPeak.score - (options.equivGap ?? EQUIV_GAP));

  let verdict;
  let status;
  let conclusion;
  if (isPeriodic) {
    verdict = 'periodic';
    status = 'periodic';
    const shifts = equivalent
      .filter(p => Math.hypot(p.dx - bestPeak.dx, p.dy - bestPeak.dy) >= 1)
      .map(p => `(${p.dx},${p.dy})·${p.score.toFixed(3)}`);
    const pitchText = period ? `相隔一个网点周期约 ${period.pitch} px（向量 (${period.dx},${period.dy})）` : '';
    conclusion = `周期网点块：${pitchText}。最佳峰 (${best.dx},${best.dy}) 与 ${shifts.join('、') || '同族峰'} 的得分差不超过 ${(options.equivGap ?? EQUIV_GAP).toFixed(2)}，` +
      '该块对这些相差一格的位移没有分辨力；这些候选被整体保留，只接受其他有效区域的相容性裁决。';
  } else if (best.score >= (options.discrimScore ?? DISCRIM_SCORE) && margin >= (options.discrimMargin ?? DISCRIM_MARGIN)) {
    verdict = 'discriminative';
    status = 'matched';
    conclusion = `可分辨块：唯一显著峰在 (${best.refinedDx.toFixed(2)},${best.refinedDy.toFixed(2)})，相关分 ${best.score.toFixed(3)}；` +
      (rival ? `族外最强对手 (${rival.dx},${rival.dy}) 仅 ${rival.score.toFixed(3)}，峰差 ${margin.toFixed(3)}，足以排除其余位移。`
             : '搜索范围内没有同族外的竞争峰，该块排除了其他位移。');
  } else {
    verdict = 'weak';
    status = 'ambiguous';
    conclusion = `证据偏弱：最佳峰 (${best.dx},${best.dy}) 得分 ${best.score.toFixed(3)}，` +
      (rival ? `族外对手 (${rival.dx},${rival.dy}) 得分 ${rival.score.toFixed(3)}、峰差仅 ${margin.toFixed(3)}` : '缺少可靠竞争峰对比') +
      `，未达到可分辨门槛（分≥${(options.discrimScore ?? DISCRIM_SCORE)} 且峰差≥${(options.discrimMargin ?? DISCRIM_MARGIN)}），不单独支撑自动位移。`;
  }

  // 候选位移：周期块给出整族整数峰；可分辨块给出亚像素最佳偏移。
  const candidates = verdict === 'periodic'
    ? equivalent.map(p => ({ dx: p.dx, dy: p.dy, score: p.score, kind: 'alias' }))
    : [{ dx: best.refinedDx, dy: best.refinedDy, score: best.score, kind: 'best' }];

  return {
    ...base,
    status, verdict,
    best,
    peaks: peaks.slice(0, 12),
    allPeakCount: peaks.length,
    candidates,
    aliases: equivalent.map(p => ({ dx: p.dx, dy: p.dy, score: p.score })),
    family: family.map(p => ({ dx: p.dx, dy: p.dy, score: p.score, via: p.via })),
    period,
    margin: Number(margin.toFixed(4)),
    rival: rival ? { dx: rival.dx, dy: rival.dy, score: rival.score } : null,
    scoreGrid: { radius, values: scores },
    conclusion,
  };
}
