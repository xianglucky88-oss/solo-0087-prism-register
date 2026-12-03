import { sample } from './sample-density.js';
import { pixel } from './density.js';

export function colorAt(plates, offsets, x, y) {
  return [sample(plates.red,x+offsets.red.dx,y+offsets.red.dy),pixel(plates.green,x,y),sample(plates.blue,x+offsets.blue.dx,y+offsets.blue.dy)];
}
