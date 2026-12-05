export function alignmentReport(analysis, offsets, frame, mode) {
  return { mode, offsets, frame: { x: frame.x, y: frame.y, width: frame.width, height: frame.height }, common: frame.common, channels: analysis };
}

// 归色报告：保留全部六个候选的证据，并明确操作者最终确认了哪三张匿名灰片。
export function identificationReport(result, confirmed, frame, mode, appliedOffsets) {
  const usedOffsets = appliedOffsets ?? confirmed.provenance.offsets;
  const candidates = result.candidates.map(candidate => ({
    assignment: candidate.assignment,
    status: candidate.status,
    passCount: candidate.passCount,
    score: candidate.score,
    offsets: candidate.offsets
      ? { red: { dx: candidate.offsets.red.dx, dy: candidate.offsets.red.dy },
          blue: { dx: candidate.offsets.blue.dx, dy: candidate.offsets.blue.dy } }
      : null,
    targets: candidate.targets.map(target => ({
      region: { x: target.region.x, y: target.region.y, size: target.region.size },
      status: target.status,
      validPixels: target.stats.valid,
      totalPixels: target.stats.total,
      means: target.stats.means,
      checks: target.checks.map(check => ({
        brighter: check.brighter,
        darker: check.darker,
        gap: check.gap === null ? null : Number(check.gap.toFixed(4)),
        holds: check.holds,
      })),
    })),
  }));
  return {
    kind: 'anonymous-identification',
    mode,
    outcome: result.outcome,
    scanIds: result.scanIds,
    radius: result.radius,
    candidates,
    confirmed: confirmed
      ? {
          assignment: confirmed.provenance.assignment,
          // 同时保留确认时的自动位移与实际应用（可能经手动微调）的位移。
          autoOffsets: confirmed.provenance.offsets,
          offsets: {
            red: { dx: usedOffsets.red.dx, dy: usedOffsets.red.dy },
            blue: { dx: usedOffsets.blue.dx, dy: usedOffsets.blue.dy },
          },
          frame: { x: frame.x, y: frame.y, width: frame.width, height: frame.height },
          common: frame.common,
          sources: confirmed.provenance.scanIds.map(id => ({
            scan: id,
            role: Object.keys(confirmed.assignment).find(role => confirmed.assignment[role] === id),
          })),
        }
      : null,
  };
}
