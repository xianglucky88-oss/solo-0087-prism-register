export const patchSpan = 13;

// 校准块中心只在参照片（绿片）的有效区内布置，齿孔与黑框内不再取样。
export function patchGrid(roi, radius) {
  const margin = radius + Math.floor(patchSpan / 2);
  const spanX = roi.width - 1 - 2 * margin;
  const spanY = roi.height - 1 - 2 * margin;
  if (spanX < 4 || spanY < 4) {
    throw new Error('绿片有效区过小，容不下校准块；请放大有效区或调小搜索半径。');
  }
  return [.15, .50, .85].flatMap(v => [.15, .50, .85].map(u => ({
    x: Math.round(roi.x + margin + u * spanX),
    y: Math.round(roi.y + margin + v * spanY),
    size: patchSpan,
  })));
}
