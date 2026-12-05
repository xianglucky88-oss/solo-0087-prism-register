import { equalPlates } from './plate.js';
import { pairOffset } from './pair-register.js';

export function register(plates, radius) {
  equalPlates(plates);
  return Object.fromEntries(['red', 'blue'].map(name => {
    const { matches, estimate } = pairOffset(plates.green, plates[name], radius);
    return [name, { matches, estimate }];
  }));
}
