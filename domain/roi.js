// 每片灰片的有效图像范围（矩形），用于剔除胶片齿孔与扫描黑框。
export function fullRoi(width, height) {
  return { x: 0, y: 0, width, height };
}

export function fullRois(plates) {
  return {
    red: fullRoi(plates.red.width, plates.red.height),
    green: fullRoi(plates.green.width, plates.green.height),
    blue: fullRoi(plates.blue.width, plates.blue.height),
  };
}

export function clampRoi(roi, width, height) {
  if (![roi.x, roi.y, roi.width, roi.height].every(Number.isFinite)) {
    throw new Error('有效区坐标须为有限数值。');
  }
  const x = Math.max(0, Math.min(Math.round(roi.x), width - 1));
  const y = Math.max(0, Math.min(Math.round(roi.y), height - 1));
  const right = Math.max(0, Math.min(Math.round(roi.x + roi.width), width));
  const bottom = Math.max(0, Math.min(Math.round(roi.y + roi.height), height));
  const next = { x, y, width: right - x, height: bottom - y };
  if (next.width < 4 || next.height < 4) throw new Error('有效区每边至少保留 4 个像素。');
  return next;
}

export function insideRoi(roi, x, y) {
  return x >= roi.x && x <= roi.x + roi.width - 1 && y >= roi.y && y <= roi.y + roi.height - 1;
}

export function isFullRoi(roi, width, height) {
  return roi.x === 0 && roi.y === 0 && roi.width === width && roi.height === height;
}
