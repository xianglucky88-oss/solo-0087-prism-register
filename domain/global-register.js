import { equalPlates } from './plate.js';
import { patchSpan } from './patch-grid.js';
import { classicPatches } from './patch-layout.js';
import { analyzePatch } from './patch-evidence.js';
import { clusterRegions, hasSeparatedPair, MIN_REGION_SEPARATION } from './regions.js';
import { clusterShifts, shiftsClose } from './period.js';

// 周期歧义感知的全片平移估计。
//
// 关键约束（对应产品要求）：
//  1. 周期块不投单一峰票，而是保留整族相隔一个网点周期的候选位移；
//  2. 只有“可分辨”块的唯一峰能建立全局假设；周期族仅在与某假设相容时提供支持；
//  3. 块先按空间归并为区域，同一角落的大量网点块只算一个区域，不能靠数量把全片错移一格；
//  4. 自动合成要求恰好一个假设拥有 >=2 个彼此分开的决定性区域；
//  5. 不满足门槛（窗边证据不足、所有区域都重复、区域不够分开、多假设并列）时
//     estimate=null，返回仍说得通的候选位移及其来源，交人工确认。

export function registerEvidence(plates, options = {}) {
  const { width, height } = equalPlates(plates);
  const radius = options.radius ?? 7;
  if (!Number.isInteger(radius) || radius < 2 || radius > 12 ||
      Math.min(width, height) < 2 * radius + patchSpan + 4) {
    throw new Error('搜索半径须为 2–12 像素，并为灰片保留足够的校准区域。');
  }
  const layout = options.layout ?? classicPatches(width, height, radius);
  for (const patch of layout) {
    if (!Number.isFinite(patch.x) || !Number.isFinite(patch.y) || patch.size !== patchSpan) {
      throw new Error('校准块布局无效。');
    }
  }
  return Object.fromEntries(['red', 'blue'].map(name => [
    name, registerChannel(name, plates.green, plates[name], layout, { ...options, radius }),
  ]));
}

function regionLevel(region, evidences) {
  const decisive = evidences.filter(ev => ev.verdict === 'discriminative' && !ev.edge);
  if (decisive.length) return 'decisive';
  if (evidences.some(ev => ev.verdict === 'periodic' && !ev.edge)) return 'periodic';
  if (evidences.some(ev => ev.edge)) return 'edge';
  if (evidences.some(ev => ev.verdict === 'periodic')) return 'periodic';
  return 'weak';
}

function sourceEntry(ev, role, shift) {
  return {
    patchId: ev.id,
    regionId: ev.regionId,
    zone: ev.zone,
    center: ev.patch,
    verdict: ev.verdict,
    role,
    dx: shift?.dx ?? ev.best?.refinedDx,
    dy: shift?.dy ?? ev.best?.refinedDy,
    score: shift?.score ?? ev.best?.score,
    edge: ev.edge,
  };
}

// 用某个候选位移回查各可分辨块的相关面，给出“该块排除此位移”的证据。
export function exclusionEvidence(candidate, evidences) {
  const excludedBy = [];
  for (const ev of evidences) {
    if (ev.verdict !== 'discriminative' || ev.edge || !ev.scoreGrid) continue;
    const grid = ev.scoreGrid;
    const span = grid.radius * 2 + 1;
    const gx = Math.round(candidate.dx);
    const gy = Math.round(candidate.dy);
    if (gx < -grid.radius || gx > grid.radius || gy < -grid.radius || gy > grid.radius) continue;
    const at = grid.values[(gy + grid.radius) * span + (gx + grid.radius)];
    if (!Number.isFinite(at)) continue;
    const gap = ev.best.score - at;
    if (gap >= 0.15 || at < 0.6) {
      excludedBy.push({
        patchId: ev.id, regionId: ev.regionId, zone: ev.zone,
        at: { dx: gx, dy: gy }, score: round3(at), bestScore: round3(ev.best.score), gap: round3(gap),
      });
    }
  }
  return excludedBy;
}

function round3(value) { return Math.round(value * 1000) / 1000; }

export function registerChannel(name, reference, moving, patches, options = {}) {
  const radius = options.radius ?? 7;
  const evidences = patches.map(patch => analyzePatch(reference, moving, patch, radius, options.patchMatch ?? {}));
  const regions = clusterRegions(patches, { gap: options.regionGap ?? 26 });
  const regionById = new Map(regions.map(region => [region.id, region]));
  for (const region of regions) {
    region.evidences = region.patchIndices.map(i => evidences[i]);
    for (const ev of region.evidences) ev.regionId = region.id;
    region.level = regionLevel(region, region.evidences);
  }

  // 1) 决定性锚点：仅取非贴边的可分辨块的亚像素最佳峰。
  const anchorVotes = evidences
    .filter(ev => ev.verdict === 'discriminative' && !ev.edge && ev.best)
    .map(ev => ({
      dx: ev.best.refinedDx, dy: ev.best.refinedDy,
      weight: ev.best.score, score: ev.best.score,
      patchId: ev.id, regionId: ev.regionId,
    }));
  const anchorClusters = clusterShifts(anchorVotes, options.clusterTol ?? 0.9);

  const hypotheses = anchorClusters.map((cluster, index) => {
    const members = cluster.members.map(vote => {
      const ev = evidences.find(item => item.id === vote.patchId);
      return { vote, ev };
    });
    const regionIds = [...new Set(members.map(({ vote }) => vote.regionId))];
    const totalWeight = members.reduce((sum, { vote }) => sum + vote.weight, 0);
    return {
      id: `anchor-${index + 1}`,
      kind: 'anchor',
      dx: cluster.dx, dy: cluster.dy,
      score: totalWeight / members.length,
      anchorPatchIds: members.map(({ vote }) => vote.patchId),
      regionIds,
      decisiveRegionIds: regionIds.filter(id => regionById.get(id)?.level === 'decisive'),
      sources: members.map(({ ev, vote }) => sourceEntry(ev, 'anchor', { dx: vote.dx, dy: vote.dy, score: vote.score })),
      compatible: [],
    };
  });

  // 2) 周期族候选点：周期块的全部等价峰；先与锚点假设做相容性归并。
  const familyVotes = [];
  for (const ev of evidences) {
    if (ev.verdict !== 'periodic') continue;
    for (const alias of ev.aliases) {
      familyVotes.push({
        dx: alias.dx, dy: alias.dy, weight: alias.score, score: alias.score,
        patchId: ev.id, regionId: ev.regionId,
      });
    }
  }
  const familyClusters = clusterShifts(familyVotes, options.clusterTol ?? 0.9);
  const standaloneCandidates = [];
  for (const cluster of familyClusters) {
    const members = cluster.members.map(vote => ({ vote, ev: evidences.find(item => item.id === vote.patchId) }));
    const match = hypotheses.find(h => shiftsClose(h, cluster, options.clusterTol ?? 0.9));
    if (match) {
      for (const { ev, vote } of members) {
        match.compatible.push(sourceEntry(ev, 'periodic-support', { dx: vote.dx, dy: vote.dy, score: vote.score }));
      }
    } else {
      const regionIds = [...new Set(members.map(({ vote }) => vote.regionId))];
      standaloneCandidates.push({
        id: `periodic-${standaloneCandidates.length + 1}`,
        kind: 'periodic',
        dx: cluster.dx, dy: cluster.dy,
        score: members.reduce((sum, { vote }) => sum + vote.score, 0) / members.length,
        patchIds: members.map(({ vote }) => vote.patchId),
        regionIds,
        sources: members.map(({ ev, vote }) => sourceEntry(ev, 'alias', { dx: vote.dx, dy: vote.dy, score: vote.score })),
      });
    }
  }

  // 3) 门槛裁决：恰好一个假设拥有 >=2 个彼此分开的决定性区域才允许自动合成。
  const checks = hypotheses.map(h => {
    const decisiveRegions = h.decisiveRegionIds.map(id => regionById.get(id)).filter(Boolean);
    const separated = hasSeparatedPair(decisiveRegions, options.minRegionSeparation ?? MIN_REGION_SEPARATION);
    const pass = decisiveRegions.length >= 2 && separated;
    return {
      hypothesisId: h.id,
      offset: { dx: round3(h.dx), dy: round3(h.dy) },
      decisiveRegionCount: decisiveRegions.length,
      separated,
      decisiveRegions: decisiveRegions.map(r => ({ id: r.id, label: r.label, center: r.center, patchCount: r.patchCount })),
      pass,
    };
  });
  const passing = checks.filter(check => check.pass);

  let decision;
  let reason;
  let winner = null;
  if (passing.length === 1) {
    winner = hypotheses.find(h => h.id === passing[0].hypothesisId);
    decision = 'auto';
    reason = 'two-separated-decisive-regions';
  } else if (passing.length > 1) {
    decision = 'manual';
    reason = 'multiple-global-hypotheses';
  } else {
    decision = 'manual';
    if (hypotheses.length === 0) {
      const nonEdgePeriodic = evidences.some(ev => ev.verdict === 'periodic' && !ev.edge);
      const edgeOnly = evidences.some(ev => ev.edge && ev.verdict !== 'discriminative');
      if (nonEdgePeriodic && regions.every(r => r.level !== 'decisive')) reason = 'all-regions-repetitive';
      else if (edgeOnly) reason = 'edge-evidence-insufficient';
      else reason = 'insufficient-texture';
    } else {
      reason = 'insufficient-separated-regions';
    }
  }

  // 4) 汇总对外报告的候选位移及来源，并为未中选候选附上“被哪些有效块排除”。
  const candidates = [];
  if (winner) {
    candidates.push({
      id: winner.id, role: 'applied', backing: 'decisive',
      dx: winner.dx, dy: winner.dy, score: winner.score,
      regionIds: winner.regionIds,
      sources: [...winner.sources, ...winner.compatible],
      supportedRegions: winner.regionIds.map(id => regionById.get(id)?.label ?? id),
      excludedBy: [],
    });
  }
  for (const h of hypotheses) {
    if (winner && h.id === winner.id) continue;
    candidates.push({
      id: h.id, role: 'anchor-unconfirmed', backing: 'decisive-single-group',
      dx: h.dx, dy: h.dy, score: h.score,
      regionIds: h.regionIds,
      sources: h.sources,
      supportedRegions: h.regionIds.map(id => regionById.get(id)?.label ?? id),
      excludedBy: exclusionEvidence(h, evidences),
    });
  }
  for (const c of standaloneCandidates) {
    candidates.push({
      ...c,
      role: 'reported-alias', backing: 'periodic-only',
      supportedRegions: c.regionIds.map(id => regionById.get(id)?.label ?? id),
      excludedBy: exclusionEvidence(c, evidences),
    });
  }
  candidates.sort((a, b) => {
    const roleRank = { applied: 0, 'anchor-unconfirmed': 1, 'reported-alias': 2 };
    return (roleRank[a.role] ?? 3) - (roleRank[b.role] ?? 3) || b.score - a.score;
  });

  const counts = {
    patches: evidences.length,
    flat: evidences.filter(ev => ev.verdict === 'flat').length,
    weak: evidences.filter(ev => ev.verdict === 'weak').length,
    periodic: evidences.filter(ev => ev.verdict === 'periodic').length,
    discriminative: evidences.filter(ev => ev.verdict === 'discriminative').length,
    regions: regions.length,
    decisiveRegions: regions.filter(r => r.level === 'decisive').length,
    periodicRegions: regions.filter(r => r.level === 'periodic').length,
    edgeRegions: regions.filter(r => r.level === 'edge').length,
  };

  return {
    name, radius,
    patches: evidences,
    regions,
    hypotheses,
    checks,
    candidates,
    decision,
    reason,
    estimate: winner ? { dx: winner.dx, dy: winner.dy } : null,
    winnerId: winner?.id ?? null,
    counts,
  };
}
