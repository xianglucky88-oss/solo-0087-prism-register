import { candidateSources } from './point-check.js';

export function alignmentReport(analysis, offsets, frame, mode) {
  return { mode, offsets, frame: { x:frame.x, y:frame.y, width:frame.width, height:frame.height }, common: frame.common, channels: analysis };
}

const DECISION_TEXT = {
  auto: '两个以上彼此分开的区域提供了决定性证据，已自动应用。',
  manual: '未达到自动合成门槛，以下位移仍说得通，需人工确认后应用。',
};

const REASON_TEXT = {
  'two-separated-decisive-regions': '存在唯一假设，且有至少两个彼此分开的决定性区域支持。',
  'multiple-global-hypotheses': '多个全局假设都满足分区证据门槛，需要人工裁决。',
  'all-regions-repetitive': '所有有效区域都是周期网点，块内存在整格歧义，没有可分辨锚点。',
  'edge-evidence-insufficient': '窗边/片窗边缘只看到被裁切的局部网点，证据不足。',
  'insufficient-separated-regions': '决定性证据只集中在一个区域，缺少第二个彼此分开的区域。',
  'insufficient-texture': '缺少可用纹理或显著相关峰。',
};

// 周期歧义版配准记录：保留每个块的判定/峰/候选、区域归属、全局候选与来源、
// 自动/人工裁决和实际应用位移。相关面网格只用于界面点查，不写入导出 JSON。
export function buildRegistrationRecord({ mode, offsets, frame, analysis, scenes }) {
  const channels = {};
  for (const name of ['red', 'blue']) {
    const channel = analysis?.[name];
    if (!channel) {
      channels[name] = { decision: 'none', reason: null, estimate: null, applied: offsets[name] ? { dx: offsets[name].dx, dy: offsets[name].dy } : null };
      continue;
    }
    channels[name] = {
      decision: channel.decision,
      reason: channel.reason,
      reasonText: REASON_TEXT[channel.reason] ?? channel.reason,
      decisionText: DECISION_TEXT[channel.decision],
      estimate: channel.estimate ? {
        dx: Math.round(channel.estimate.dx * 1000) / 1000,
        dy: Math.round(channel.estimate.dy * 1000) / 1000,
      } : null,
      applied: offsets[name] ? { dx: offsets[name].dx, dy: offsets[name].dy } : null,
      counts: channel.counts,
      regions: channel.regions.map(region => ({
        id: region.id, label: region.label, zone: region.zone, level: region.level,
        center: region.center, patchCount: region.patchCount, patchIds: region.patchIds,
      })),
      gate: channel.checks,
      candidates: candidateSources(channel),
      patches: channel.patches.map(ev => ({
        id: ev.id, center: ev.patch, zone: ev.zone, regionId: ev.regionId, edge: ev.edge,
        verdict: ev.verdict, status: ev.status, conclusion: ev.conclusion,
        best: ev.best ? {
          dx: ev.best.dx, dy: ev.best.dy, score: Math.round(ev.best.score * 1000) / 1000,
          refinedDx: Math.round(ev.best.refinedDx * 1000) / 1000,
          refinedDy: Math.round(ev.best.refinedDy * 1000) / 1000,
        } : null,
        margin: ev.margin,
        period: ev.period,
        peaks: ev.peaks.map(p => ({ dx: p.dx, dy: p.dy, score: Math.round(p.score * 1000) / 1000 })),
        aliases: ev.aliases.map(p => ({ dx: p.dx, dy: p.dy, score: Math.round(p.score * 1000) / 1000 })),
      })),
    };
  }
  return {
    schema: 'prism-periodic-registration/2',
    generatedAt: new Date().toISOString(),
    mode,
    scenes: scenes ?? null,
    offsets: {
      red: { dx: offsets.red.dx, dy: offsets.red.dy },
      blue: { dx: offsets.blue.dx, dy: offsets.blue.dy },
    },
    frame: { x: frame.x, y: frame.y, width: frame.width, height: frame.height },
    common: frame.common,
    autoComposable: analysis?.red?.decision === 'auto' && analysis?.blue?.decision === 'auto',
    channels,
  };
}
