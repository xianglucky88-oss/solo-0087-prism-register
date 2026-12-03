import { plate } from './plate.js';

export function luma(width, height, rgba) {
  const values = new Float32Array(width * height);
  for (let i = 0; i < values.length; i++) {
    const pixel = 4 * i;
    if (rgba[pixel+3] !== 255) throw new Error('灰片需要不透明的像素。');
    values[i] = (.2126 * rgba[pixel] + .7152 * rgba[pixel+1] + .0722 * rgba[pixel+2]) / 255;
  }
  return plate(width, height, values);
}
