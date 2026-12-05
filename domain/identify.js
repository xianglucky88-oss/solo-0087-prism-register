import { pairOffset } from './pair-register.js';
import { regionStats, evaluateRelations, CHANNELS } from './target-relation.js';

const permutationsOf = items => {
  if (items.length <= 1) return [items.slice()];
  const result = [];
  items.forEach((item, index) => {
    const rest = items.slice(0, index).concat(items.slice(index + 1));
    for (const tail of permutationsOf(rest)) result.push([item, ...tail]);
  });
  return result;
};

// 三张匿名灰片按 [红, 绿, 蓝] 的角色枚举全部 6 种排列，
// 每种排列独立配准并核对靶区色阶，不预设哪一张是绿片。
export function identify(scans, regions, radius) {
  const scanIds = Object.keys(scans);
  if (scanIds.length !== 3) throw new Error('归色需要恰好三张匿名灰片。');
  const base = scans[scanIds[0]];
  for (const id of scanIds) {
    if (scans[id].width !== base.width || scans[id].height !== base.height) {
      throw new Error('三张灰片应使用相同像素尺寸。');
    }
  }
  if (!Array.isArray(regions) || regions.length === 0) throw new Error('请至少圈定一个色靶区域。');

  const candidates = permutationsOf(scanIds).map(permutation => {
    const assignment = { red: permutation[0], green: permutation[1], blue: permutation[2] };
    const plates = {
      red: scans[assignment.red],
      green: scans[assignment.green],
      blue: scans[assignment.blue],
    };
    const registration = {
      red: pairOffset(plates.green, plates.red, radius),
      blue: pairOffset(plates.green, plates.blue, radius),
    };
    const registered = Boolean(registration.red.estimate && registration.blue.estimate);
    const offsets = registered
      ? { red: registration.red.estimate, blue: registration.blue.estimate }
      : null;
    const targets = offsets
      ? regions.map(region => {
          const stats = regionStats(plates, offsets, region);
          return { region, stats, ...evaluateRelations(stats, region) };
        })
      : regions.map(region => ({
          region,
          stats: { means: { red: null, green: null, blue: null }, valid: 0, total: region.size ** 2, sufficient: false, missing: [] },
          status: 'unregistered',
          checks: region.relations.map(relation => ({ ...relation, gap: null, holds: false })),
        }));
    const passCount = targets.filter(target => target.status === 'pass').length;
    const status = !registered ? 'unregistered'
      : targets.some(target => target.status === 'violated') ? 'violated'
      : passCount === regions.length ? 'eligible'
      : 'incomplete';
    return { assignment, registration, offsets, targets, passCount, score: passCount / regions.length, status };
  });

  const eligible = candidates.filter(candidate => candidate.status === 'eligible');
  // 多个候选并列时全部保留，交由操作者确认，调用方不得静默选一张着色。
  const outcome = eligible.length === 1 ? 'unique' : eligible.length > 1 ? 'ambiguous' : 'none';
  return { scans, scanIds, regions, radius, candidates, eligible, outcome };
}

// 操作者确认后，把选中的候选固化为下游合成所需的具名灰片、位移与来源记录。
export function confirmCandidate(result, assignment) {
  const chosen = result.candidates.find(candidate =>
    CHANNELS.every(channel => candidate.assignment[channel] === assignment[channel]));
  if (!chosen) throw new Error('确认的排列不在候选结果内。');
  if (chosen.status !== 'eligible') throw new Error('只有色阶全部成立的候选才能确认。');
  if (!chosen.offsets) throw new Error('该候选缺少配准位移，无法合成。');
  const plates = {
    red: result.scans[chosen.assignment.red],
    green: result.scans[chosen.assignment.green],
    blue: result.scans[chosen.assignment.blue],
  };
  return {
    assignment: { ...chosen.assignment },
    plates,
    offsets: chosen.offsets,
    // 任一点回查与导出都必须能指回实际使用的三张匿名灰片。
    provenance: {
      scanIds: result.scanIds,
      assignment: { ...chosen.assignment },
      offsets: { red: { ...chosen.offsets.red }, blue: { ...chosen.offsets.blue } },
      radius: result.radius,
    },
  };
}
