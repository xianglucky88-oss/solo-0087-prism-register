import { equalPlates } from './plate.js';
import { commonArea } from './common-area.js';
import { colorAt } from './color-point.js';

export function compose(plates, rois, offsets, crop) {
  const { width, height } = equalPlates(plates);
  const common = commonArea(rois, offsets);
  // 不裁切时保留原画幅，有效区外的通道仍按各自 ROI 留空（透明）。
  const area = crop ? common : { x: 0, y: 0, width, height };
  const rgba = new Uint8ClampedArray(area.width * area.height * 4);
  for (let y = 0; y < area.height; y++) for (let x = 0; x < area.width; x++) {
    const rgb = colorAt(plates, rois, offsets, x + area.x, y + area.y);
    if (rgb.includes(null)) continue;
    rgba.set([...rgb.map(value => value * 255), 255], (y * area.width + x) * 4);
  }
  return { ...area, common, rgba };
}
