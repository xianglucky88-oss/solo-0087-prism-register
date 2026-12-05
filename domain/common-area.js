// 公共画幅 = 三片有效区映射到绿片坐标后的交集；位移把移动片有效区反向搬回绿片坐标。
export function commonArea(rois, offsets) {
  const g = rois.green;
  const r = rois.red;
  const b = rois.blue;
  const x = Math.ceil(Math.max(g.x, r.x - offsets.red.dx, b.x - offsets.blue.dx));
  const y = Math.ceil(Math.max(g.y, r.y - offsets.red.dy, b.y - offsets.blue.dy));
  const right = Math.floor(Math.min(
    g.x + g.width - 1,
    r.x + r.width - 1 - offsets.red.dx,
    b.x + b.width - 1 - offsets.blue.dx,
  ));
  const bottom = Math.floor(Math.min(
    g.y + g.height - 1,
    r.y + r.height - 1 - offsets.red.dy,
    b.y + b.height - 1 - offsets.blue.dy,
  ));
  if (right < x || bottom < y) throw new Error('三片有效区在该位移下没有公共画幅，可放大有效区或改用手动位移。');
  return { x, y, width: right - x + 1, height: bottom - y + 1 };
}
