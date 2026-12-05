function distance(a, b) { return Math.hypot(a.dx - b.dx, a.dy - b.dy); }

export function consensus(rows) {
  const eligible = rows.filter(row => row.status === 'matched');
  let cluster = [];
  for (const seed of eligible) {
    const nearby = eligible.filter(row => distance(seed, row) <= .85);
    if (nearby.length > cluster.length) cluster = nearby;
  }
  if (cluster.length < 3 || cluster.length <= eligible.length / 2) return null;
  const total = cluster.reduce((sum, row) => sum + row.score, 0);
  const mean = key => cluster.reduce((sum, row) => sum + row[key] * row.score, 0) / total;
  const offset = { dx: mean('dx'), dy: mean('dy') };
  return { ...offset, inliers: cluster.length, residual: Math.sqrt(cluster.reduce((sum, row) => sum + distance(row, offset) ** 2, 0) / cluster.length) };
}

// 共识门槛：至少 3 个相互独立、彼此一致的校准块；单块证据永远不能决定全片位移。
export const MIN_INLIERS = 3;

// 让操作者看清自动配准为什么失败，方便退回手动位移。
export function explainConsensus(rows) {
  const count = status => rows.filter(row => row.status === status).length;
  const matched = rows.filter(row => row.status === 'matched');
  const reasons = [];
  if (count('occluded')) reasons.push(`${count('occluded')} 个校准块落在齿孔/黑框或有效区外，可比像素不足已退出`);
  if (count('flat')) reasons.push(`${count('flat')} 个校准块纹理过于平坦，无法标准化`);
  if (count('ambiguous')) reasons.push(`${count('ambiguous')} 个校准块相关峰不唯一，存在歧义`);

  let cluster = [];
  for (const seed of matched) {
    const nearby = matched.filter(row => distance(seed, row) <= .85);
    if (nearby.length > cluster.length) cluster = nearby;
  }
  if (matched.length === 0) {
    reasons.push('有效区内没有任何可匹配的校准块');
  } else if (cluster.length < MIN_INLIERS) {
    reasons.push(`只有 ${cluster.length} 个块指向同一位移，达成全片共识至少需要 ${MIN_INLIERS} 个`);
  } else if (cluster.length <= matched.length / 2) {
    reasons.push(`仅 ${cluster.length}/${matched.length} 个块支持同一峰，局部证据互相矛盾`);
  }
  return {
    matched: matched.length,
    occluded: count('occluded'),
    flat: count('flat'),
    ambiguous: count('ambiguous'),
    cluster: cluster.length,
    reasons,
  };
}
