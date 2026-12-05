import { sampleRoi } from './sample-roi.js';
import { insideRoi } from './roi.js';
import { pixel } from './density.js';

// 每个通道只在自己的有效区内取样；任一通道缺失，该彩色像素即为空。
export function colorAt(plates, rois, offsets, x, y) {
  if (!insideRoi(rois.green, x, y)) return [null, null, null];
  return [
    sampleRoi(plates.red, rois.red, x + offsets.red.dx, y + offsets.red.dy),
    pixel(plates.green, x, y),
    sampleRoi(plates.blue, rois.blue, x + offsets.blue.dx, y + offsets.blue.dy),
  ];
}
