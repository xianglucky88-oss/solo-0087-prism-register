export function plate(width, height, values) {
  if (![width,height].every(n => Number.isInteger(n) && n >= 32 && n <= 512) || values.length !== width * height) {
    throw new Error('灰片每边须为 32–512 像素。');
  }
  return { width, height, values };
}

export function equalPlates(plates) {
  const { width, height } = plates.green;
  if (['red','blue'].some(name => plates[name].width !== width || plates[name].height !== height)) throw new Error('三张灰片应使用相同像素尺寸。');
  return { width, height };
}

// 匿名灰片只校验尺寸一致性，不赋予任何红绿蓝角色。
export function sameSize(scans) {
  const ids = Object.keys(scans);
  const first = scans[ids[0]];
  if (ids.some(id => scans[id].width !== first.width || scans[id].height !== first.height)) {
    throw new Error('三张灰片应使用相同像素尺寸。');
  }
  return { width: first.width, height: first.height };
}
