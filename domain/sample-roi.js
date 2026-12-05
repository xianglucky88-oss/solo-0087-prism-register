import { sample } from './sample-density.js';
import { insideRoi } from './roi.js';

// 双线性插值需要的 2×2 协同像素必须全部落在该片有效区内，
// 否则该点对这一通道不可取样（点查同样遵守有效区）。
export function sampleRoi(plate, roi, x, y) {
  const col = Math.floor(x), row = Math.floor(y);
  const a = x - col, b = y - row;
  const x1 = col + (a > 0 ? 1 : 0);
  const y1 = row + (b > 0 ? 1 : 0);
  for (const px of [col, x1]) for (const py of [row, y1]) {
    if (!insideRoi(roi, px, py)) return null;
  }
  return sample(plate, x, y);
}
