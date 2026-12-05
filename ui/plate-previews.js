import { grayRgba } from '../domain/preview-plate.js';
import { paint } from './paint.js';

export function showPlates(plates) {
  for (const name of ['red', 'green', 'blue']) {
    const plate = plates[name];
    paint(document.getElementById(name), plate.width, plate.height, grayRgba(plate));
  }
}
