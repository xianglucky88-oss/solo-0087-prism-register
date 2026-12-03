export function commonArea(width,height,offsets) {
  const {red,blue} = offsets;
  const x = Math.ceil(Math.max(0,-red.dx,-blue.dx));
  const y = Math.ceil(Math.max(0,-red.dy,-blue.dy));
  const right = Math.floor(Math.min(width-1,width-1-red.dx,width-1-blue.dx));
  const bottom = Math.floor(Math.min(height-1,height-1-red.dy,height-1-blue.dy));
  if (right<x || bottom<y) throw new Error('三张灰片没有公共画幅。');
  return { x,y,width:right-x+1,height:bottom-y+1 };
}
