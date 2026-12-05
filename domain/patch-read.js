import { pixel, inside } from './density.js';
import { insideRoi } from './roi.js';

// 读取以 patch 为中心、按 (dx,dy) 平移后的窗口；同时返回有效遮罩。
// 像素必须落在图像内，并且落在该片自己的有效区内（移动片坐标随位移一起偏移）。
export function windowValues(plate, roi, patch, dx = 0, dy = 0) {
  const half = Math.floor(patch.size / 2);
  const count = patch.size ** 2;
  const values = new Float64Array(count);
  const mask = new Uint8Array(count);
  let usable = 0;
  for (let i = 0; i < count; i++) {
    const px = patch.x - half + (i % patch.size) + dx;
    const py = patch.y - half + Math.floor(i / patch.size) + dy;
    if (inside(plate, px, py) && insideRoi(roi, px, py)) {
      values[i] = pixel(plate, px, py);
      mask[i] = 1;
      usable++;
    }
  }
  return { values, mask, usable, total: count };
}
