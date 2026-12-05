import { patchGrid, patchSpan } from './patch-grid.js';

// 校准块布局。所有布局都保证常规整数位移搜索窗口落在片内
// （patchGrid 的 margin = radius + floor(size/2)）。
// 场景专用布局用于复现“大面周期网点 + 角落加密 + 窗边残网”等取证情形。

function withIds(patches, prefix) {
  return patches.map((patch, index) => ({
    size: patchSpan, ...patch,
    id: patch.id ?? `${prefix}-${index + 1}`,
  }));
}

// 通用 3×3 分布格网（与既有 register 使用的布局一致）。
export function classicPatches(width, height, radius) {
  return withIds(patchGrid(width, height, radius).map(p => ({ ...p, zone: '格网' })), 'g');
}

// 网点角陷阱样例（176×132，见 halftone-target.js）：
//  - 左上大面周期网点，角内加密 12 块（朴素计数会让该角权重过大）；
//  - 右上、右下、左下各有一个非周期标志区，彼此分开，提供决定性证据；
//  - 3×3 格网补充覆盖面。
export function halftonePatches(width = 176, height = 132, radius = 11) {
  const grid = classicPatches(width, height, radius);
  const corner = [];
  const xs = [0.115, 0.205, 0.295].map(f => Math.round(f * width));
  const ys = [0.155, 0.265, 0.375, 0.46].map(f => Math.round(f * height));
  for (const y of ys) for (const x of xs) {
    corner.push({ x, y, zone: '网点角', tag: 'dot-corner' });
  }
  const landmarks = [
    { x: Math.round(0.682 * width), y: Math.round(0.720 * height), zone: '右下标志', tag: 'landmark-a1' }, // (120,95)
    { x: Math.round(0.789 * width), y: Math.round(0.818 * height), zone: '右下标志', tag: 'landmark-a2' }, // (139,108)
    { x: Math.round(0.716 * width), y: Math.round(0.273 * height), zone: '右上标志', tag: 'landmark-b1' }, // (126,36)
    { x: Math.round(0.250 * width), y: Math.round(0.788 * height), zone: '左下标志', tag: 'landmark-c1' }, // (44,104)
  ];
  return withIds([...grid, ...corner, ...landmarks], 'p');
}

// 全片周期网点样例（160×120）：所有区域都是同一套网点晶格，没有可分辨锚点。
export function dotOnlyPatches(width = 160, height = 120, radius = 9) {
  const grid = classicPatches(width, height, radius);
  const extra = [
    { x: Math.round(0.25 * width), y: Math.round(0.25 * height), zone: '全网点' },
    { x: Math.round(0.75 * width), y: Math.round(0.25 * height), zone: '全网点' },
    { x: Math.round(0.25 * width), y: Math.round(0.75 * height), zone: '全网点' },
    { x: Math.round(0.75 * width), y: Math.round(0.75 * height), zone: '全网点' },
  ];
  return withIds([...grid, ...extra], 'd');
}

// 窗边残网样例（160×120）：只有片窗上沿能看到被裁切的零星网点，
// 另加一条贴边块带；其余为平坦纸基。
export function edgeDotPatches(width = 160, height = 120, radius = 8) {
  const grid = classicPatches(width, height, radius).map(p => ({ ...p, zone: '平坦腹地' }));
  const edge = [
    { x: Math.round(0.20 * width), y: 7, zone: '窗边残网', edge: true },
    { x: Math.round(0.50 * width), y: 7, zone: '窗边残网', edge: true },
    { x: Math.round(0.80 * width), y: 7, zone: '窗边残网', edge: true },
  ];
  return withIds([...grid, ...edge], 'e');
}

export function layoutFor(sceneId, width, height, radius) {
  switch (sceneId) {
    case 'halftone': return halftonePatches(width, height, radius);
    case 'dots': return dotOnlyPatches(width, height, radius);
    case 'edge': return edgeDotPatches(width, height, radius);
    case 'classic':
    default: return classicPatches(width, height, radius);
  }
}

export const SCENE_RADIUS = { classic: 7, halftone: 11, dots: 9, edge: 8 };
