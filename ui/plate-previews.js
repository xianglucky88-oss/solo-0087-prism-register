import { byId } from './dom.js';
import { grayRgba } from '../domain/preview-plate.js';
import { paint } from './paint.js';

export function showPlates(plates) {
  for (const name of ['red','green','blue']) {
    const plate = plates[name];
    paint(byId(name),plate.width,plate.height,grayRgba(plate));
  }
}
