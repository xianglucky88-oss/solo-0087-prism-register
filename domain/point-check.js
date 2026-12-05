import { VERDICT_LABEL } from './patch-evidence.js';

// 点查一个校准块：返回该块的分辨力结论、周期信息、峰列表与候选位移。
// UI 的块表行和绿片标记都通过这里取同一份视图模型。
export function inspectPatch(channel, patchId) {
  const evidence = channel?.patches?.find(patch => patch.id === patchId);
  if (!evidence) throw new Error(`找不到校准块 ${patchId}。`);
  const region = channel.regions.find(r => r.id === evidence.regionId) ?? null;
  return {
    channel: channel.name,
    patchId: evidence.id,
    center: evidence.patch,
    zone: evidence.zone,
    regionId: evidence.regionId,
    regionLabel: region?.label ?? null,
    edge: evidence.edge,
    verdict: evidence.verdict,
    verdictLabel: VERDICT_LABEL[evidence.verdict] ?? evidence.verdict,
    conclusion: evidence.conclusion,
    best: evidence.best,
    margin: evidence.margin,
    period: evidence.period,
    peaks: evidence.peaks,
    aliases: evidence.aliases,
    candidates: evidence.candidates,
    rival: evidence.rival,
    scoreGrid: evidence.scoreGrid,
  };
}

// 该块在全局候选裁决中的关系：它为哪些位移提供了支持（锚点/周期相容），
// 又用自己的相关面排除了哪些候选。点查面板据此回答“排除了谁/对谁无分辨力”。
export function patchRelations(channel, patchId) {
  const supports = [];
  const excludes = [];
  for (const candidate of channel.candidates) {
    const asSource = candidate.sources.filter(source => source.patchId === patchId);
    if (asSource.length) {
      supports.push({
        candidateId: candidate.id,
        role: candidate.role,
        shift: { dx: Math.round(candidate.dx * 1000) / 1000, dy: Math.round(candidate.dy * 1000) / 1000 },
        sourceRoles: [...new Set(asSource.map(source => source.role))],
        applied: candidate.role === 'applied',
      });
    }
    const excluded = candidate.excludedBy.filter(item => item.patchId === patchId);
    for (const item of excluded) {
      excludes.push({
        candidateId: candidate.id,
        shift: item.at,
        score: item.score,
        bestScore: item.bestScore,
        gap: item.gap,
      });
    }
  }
  return { supports, excludes };
}

// 把某通道的候选位移整理成“位移 + 来源”的可读清单（报告与面板共用）。
export function candidateSources(channel) {
  return channel.candidates.map(candidate => ({
    id: candidate.id,
    role: candidate.role,
    backing: candidate.backing,
    dx: Math.round(candidate.dx * 1000) / 1000,
    dy: Math.round(candidate.dy * 1000) / 1000,
    score: Math.round(candidate.score * 1000) / 1000,
    regions: candidate.supportedRegions,
    sourceCount: candidate.sources.length,
    sources: candidate.sources.map(source => ({
      patchId: source.patchId,
      region: source.zone ? `${source.zone}区` : source.regionId,
      center: `(${source.center.x},${source.center.y})`,
      shift: `(${Number(source.dx).toFixed(2)},${Number(source.dy).toFixed(2)})`,
      score: Number(source.score ?? 0).toFixed(3),
      role: source.role,
      edge: source.edge,
    })),
    excludedBy: candidate.excludedBy,
  }));
}
