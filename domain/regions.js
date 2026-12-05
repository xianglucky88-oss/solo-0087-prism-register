// 把分布在画面上的校准块按空间邻近关系归并为“区域”。
// 业务规则要求自动合成至少有两个彼此分开的区域提供足够证据，
// 因此同一角落即使密集布置很多网点块，也只算一个区域、只有一次区域级发言权。

export const DEFAULT_REGION_GAP = 26;   // 块中心距离 <= 该值视为同一区域
export const MIN_REGION_SEPARATION = 28; // 两个可采信区域的中心至少相距这么多像素

export function distance2D(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function clusterRegions(patches, { gap = DEFAULT_REGION_GAP } = {}) {
  const parent = patches.map((_, i) => i);
  const find = i => {
    while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; }
    return i;
  };
  const union = (a, b) => {
    const ra = find(a), rb = find(b);
    if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb);
  };
  for (let i = 0; i < patches.length; i++) {
    for (let j = i + 1; j < patches.length; j++) {
      if (distance2D(patches[i], patches[j]) <= gap) union(i, j);
    }
  }
  const groups = new Map();
  patches.forEach((patch, index) => {
    const root = find(index);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(index);
  });
  const regions = [...groups.values()].map((indices, order) => {
    const members = indices.map(i => patches[i]);
    const center = {
      x: members.reduce((sum, p) => sum + p.x, 0) / members.length,
      y: members.reduce((sum, p) => sum + p.y, 0) / members.length,
    };
    const xs = members.map(p => p.x), ys = members.map(p => p.y);
    const edgeMembers = members.filter(p => p.edge);
    const zones = members.map(p => p.zone).filter(Boolean);
    const edgeZones = edgeMembers.map(p => p.zone).filter(Boolean);
    const isEdgeRegion = edgeMembers.length > 0 &&
      (edgeMembers.length === members.length || members.length <= 2 || edgeMembers.length / members.length >= 0.5);
    const zone = isEdgeRegion
      ? (dominantZone(edgeZones) ?? dominantZone(zones))
      : dominantZone(zones);
    return {
      id: `R${order + 1}`,
      order,
      center: { x: Math.round(center.x * 10) / 10, y: Math.round(center.y * 10) / 10 },
      bounds: {
        x0: Math.min(...xs) - (members[0].size ?? 13) / 2,
        y0: Math.min(...ys) - (members[0].size ?? 13) / 2,
        x1: Math.max(...xs) + (members[0].size ?? 13) / 2,
        y1: Math.max(...ys) + (members[0].size ?? 13) / 2,
      },
      patchIndices: indices,
      patchIds: members.map(p => p.id),
      patchCount: members.length,
      edgeCount: edgeMembers.length,
      zone,
      label: zone ? `${zone}区` : `区域${order + 1}`,
      edge: isEdgeRegion,
    };
  });
  regions.sort((a, b) => a.center.y - b.center.y || a.center.x - b.center.x);
  regions.forEach((region, index) => { region.id = `R${index + 1}`; region.order = index; });
  return regions;
}

function dominantZone(zones) {
  if (!zones.length) return null;
  const counts = new Map();
  for (const zone of zones) counts.set(zone, (counts.get(zone) ?? 0) + 1);
  const generic = new Set(['格网', '平坦腹地']);
  const entries = [...counts.entries()];
  const specific = entries.filter(([zone]) => !generic.has(zone)).sort((a, b) => b[1] - a[1]);
  if (specific.length) return specific[0][0];
  return entries.sort((a, b) => b[1] - a[1])[0][0];
}

// 一组区域中是否存在至少一对彼此分开（中心距 >= minSeparation）。
export function hasSeparatedPair(regions, minSeparation = MIN_REGION_SEPARATION) {
  for (let i = 0; i < regions.length; i++) {
    for (let j = i + 1; j < regions.length; j++) {
      if (distance2D(regions[i].center, regions[j].center) >= minSeparation) return true;
    }
  }
  return false;
}

export function regionPairDistances(regions) {
  const pairs = [];
  for (let i = 0; i < regions.length; i++) {
    for (let j = i + 1; j < regions.length; j++) {
      pairs.push({ a: regions[i].id, b: regions[j].id, distance: Math.round(distance2D(regions[i].center, regions[j].center) * 10) / 10 });
    }
  }
  return pairs.sort((a, b) => b.distance - a.distance);
}
