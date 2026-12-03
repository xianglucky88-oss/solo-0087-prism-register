import { plate } from './plate.js';

function target(x,y) {
  const left = Math.hypot(x-35,y-48), right = Math.hypot(x-93,y-60);
  const texture = .12 * Math.sin(x * .41 + y *.18) * Math.cos(y * .37 - x * .31) + .08*Math.sin(x*.12-y*.22);
  return Math.max(.05,Math.min(.88,.3 + texture + .28 * (left < 19) + .21 * (right < 22) + .16 * (y > 75 && x > 23 && x < 102)));
}

function scan(dx,dy,gain,bias) {
  const width=128, height=100;
  const values = Float32Array.from({ length: width*height },(_,i) => Math.max(0, Math.min(1, target(i%width-dx,Math.floor(i/width)-dy)*gain+bias)));
  return plate(width,height,values);
}

export function example() {
  return { red: scan(4,-3,1.11,.045), green: scan(0,0,1,0), blue: scan(-3,2,.86,.07) };
}
