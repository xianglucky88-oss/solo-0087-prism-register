function distance(a,b) { return Math.hypot(a.dx-b.dx,a.dy-b.dy); }

export function consensus(rows) {
  const eligible = rows.filter(row => row.status === 'matched');
  let cluster = [];
  for (const seed of eligible) {
    const nearby = eligible.filter(row => distance(seed,row) <= .85);
    if (nearby.length > cluster.length) cluster = nearby;
  }
  if (cluster.length < 3 || cluster.length <= eligible.length / 2) return null;
  const total = cluster.reduce((sum,row) => sum + row.score,0);
  const mean = key => cluster.reduce((sum,row) => sum + row[key] * row.score,0) / total;
  const offset = { dx: mean('dx'), dy: mean('dy') };
  return { ...offset, inliers: cluster.length, residual: Math.sqrt(cluster.reduce((sum,row) => sum + distance(row,offset)**2,0) / cluster.length) };
}
