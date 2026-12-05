import { sample } from './sample-density.js';
import { CHANNELS, CHANNEL_LABEL } from './target-relation.js';

// 任一点回查：返回该画面坐标在实际使用的三张匿名灰片上的来源与取值。
// offsets 显式传入实际应用的位移（可能经手动微调），不依赖确认时冻结的自动值。
// 任一通道在对应坐标越界（公共画幅之外）时，整点评为无效，不做填充。
export function tracePoint(confirmed, offsets, x, y) {
  const { plates, assignment } = confirmed;
  const sources = {
    red: { x: x + offsets.red.dx, y: y + offsets.red.dy, scan: assignment.red },
    green: { x, y, scan: assignment.green },
    blue: { x: x + offsets.blue.dx, y: y + offsets.blue.dy, scan: assignment.blue },
  };
  const channels = {};
  let valid = true;
  for (const name of CHANNELS) {
    const source = sources[name];
    const value = sample(plates[name], source.x, source.y);
    if (value === null) valid = false;
    channels[name] = {
      label: CHANNEL_LABEL[name],
      scan: source.scan,
      sampleX: source.x,
      sampleY: source.y,
      value,
    };
  }
  return { x, y, valid, channels };
}
