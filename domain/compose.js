import { equalPlates } from './plate.js';
import { commonArea } from './common-area.js';
import { colorAt } from './color-point.js';

export function compose(plates, offsets, crop) {
  const { width, height } = equalPlates(plates);
  const common = commonArea(width,height,offsets);
  const area = crop ? common : { x:0,y:0,width,height };
  const rgba = new Uint8ClampedArray(area.width * area.height * 4);
  for (let y=0; y<area.height; y++) for (let x=0; x<area.width; x++) {
    const rgb = colorAt(plates,offsets,x+area.x,y+area.y);
    if (rgb.includes(null)) continue;
    rgba.set([...rgb.map(value => value*255),255],(y*area.width+x)*4);
  }
  return { ...area, common, rgba };
}
