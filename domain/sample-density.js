import { inside, pixel } from './density.js';

export function sample(plate,x,y) {
  if (!inside(plate,x,y)) return null;
  const col = Math.floor(x), row = Math.floor(y);
  const right = Math.min(plate.width-1,col+1), bottom = Math.min(plate.height-1,row+1);
  const a = x-col, b = y-row;
  return (pixel(plate,col,row) * (1-a) + pixel(plate,right,row) * a) * (1-b) +
    (pixel(plate,col,bottom) * (1-a) + pixel(plate,right,bottom) * a) * b;
}
