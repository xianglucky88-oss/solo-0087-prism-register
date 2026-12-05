import { sample } from './sample-density.js';
import { inside } from './density.js';

export const CHANNELS = ['red', 'green', 'blue'];
export const CHANNEL_LABEL = { red: '红', green: '绿', blue: '蓝' };

// 一个靶区至少需要这么多可在三张灰片上共同取样的像素，否则证据不足。
const MIN_PIXEL_RATIO = 0.5;
const MIN_PIXEL_COUNT = 9;
// 通道间平均灰值差距低于该阈值视为色阶不成立，避免把噪声误判成排序。
const ORDER_MARGIN = 0.02;

export function targetRegion(x, y, size, relations, bounds) {
  if (![x, y, size].every(Number.isInteger) || size < 5 || size > 64) {
    throw new Error('靶区中心须为整数坐标，边长取 5–64 像素。');
  }
  if (bounds) {
    const half = Math.floor(size / 2);
    if (x - half < 0 || y - half < 0 || x + half > bounds.width - 1 || y + half > bounds.height - 1) {
      throw new Error('靶区整体须落在灰片画幅内，边缘取样不足请改小边长或移动中心。');
    }
  }
  const rules = (relations ?? []).map(relation => {
    if (!CHANNELS.includes(relation.brighter) || !CHANNELS.includes(relation.darker) ||
        relation.brighter === relation.darker) {
      throw new Error('色阶关系需要两个不同的通道，并指明哪一通道更亮。');
    }
    return { ...relation };
  });
  if (rules.length === 0) throw new Error('每个靶区至少需要一条色阶关系。');
  return { x, y, size, relations: rules };
}

// 只统计同一靶区内、在三张灰片的对应坐标上都能取样的像素；
// 扫描偏移把某些对应点推出画幅时，这些点被跳过而不是用边界值填充。
export function regionStats(plates, offsets, region) {
  const half = Math.floor(region.size / 2);
  const sums = { red: 0, green: 0, blue: 0 };
  let valid = 0;
  const missing = [];
  for (let yy = region.y - half; yy <= region.y + half; yy++) {
    for (let xx = region.x - half; xx <= region.x + half; xx++) {
      if (!inside(plates.green, xx, yy)) {
        missing.push({ x: xx, y: yy });
        continue;
      }
      const values = {
        red: sample(plates.red, xx + offsets.red.dx, yy + offsets.red.dy),
        green: sample(plates.green, xx, yy),
        blue: sample(plates.blue, xx + offsets.blue.dx, yy + offsets.blue.dy),
      };
      if (Object.values(values).some(value => value === null)) {
        missing.push({ x: xx, y: yy });
        continue;
      }
      for (const name of CHANNELS) sums[name] += values[name];
      valid++;
    }
  }
  const total = region.size * region.size;
  const means = Object.fromEntries(CHANNELS.map(name => [name, valid ? sums[name] / valid : null]));
  return {
    means,
    valid,
    total,
    sufficient: valid >= MIN_PIXEL_COUNT && valid / total >= MIN_PIXEL_RATIO,
    missing,
  };
}

// 逐条核对操作者给出的“某通道应更亮”关系，差距不足也算不成立。
export function evaluateRelations(stats, region) {
  if (!stats.sufficient) {
    return { status: 'insufficient', checks: region.relations.map(relation => ({ ...relation, gap: null, holds: false })) };
  }
  const checks = region.relations.map(relation => {
    const gap = stats.means[relation.brighter] - stats.means[relation.darker];
    return { ...relation, gap, holds: gap >= ORDER_MARGIN };
  });
  return { status: checks.every(check => check.holds) ? 'pass' : 'violated', checks };
}
