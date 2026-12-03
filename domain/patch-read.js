import { pixel } from './density.js';

export function windowValues(plate, patch, dx=0, dy=0) {
  const half = Math.floor(patch.size/2);
  const output = new Float64Array(patch.size ** 2);
  for (let i = 0; i < output.length; i++) {
    output[i] = pixel(plate, patch.x - half + i % patch.size + dx, patch.y - half + Math.floor(i/patch.size) + dy);
  }
  return output;
}
