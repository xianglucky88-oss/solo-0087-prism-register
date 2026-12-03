export function offsets(red,blue,width,height) {
  const fit = ({dx,dy}) => Number.isFinite(dx) && Number.isFinite(dy) && Math.abs(dx) <= Math.min(24,width-1) && Math.abs(dy) <= Math.min(24,height-1);
  if (!fit(red) || !fit(blue)) throw new Error('手动通道偏移须在 ±24 像素范围内。');
  return { red, blue };
}
