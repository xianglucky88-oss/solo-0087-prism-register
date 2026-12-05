// 完整窗口的标准化（保留给无遮罩场景与演示）。
export function normalized(values) {
  const mean = values.reduce((sum, x) => sum + x, 0) / values.length;
  const centered = values.map(value => value - mean);
  const norm = Math.sqrt(centered.reduce((sum, x) => sum + x * x, 0));
  if (norm / Math.sqrt(values.length) < .016) return null;
  return centered.map(value => value / norm);
}

// 只在遮罩标出的可比像素上做零均值、单位方差标准化；
// 被齿孔/黑框遮住的像素既不参与均值，也不参与相关。
export function normalizedMasked(values, mask) {
  let count = 0;
  for (const flag of mask) count += flag;
  if (count === 0) return null;
  let sum = 0;
  for (let i = 0; i < values.length; i++) if (mask[i]) sum += values[i];
  const mean = sum / count;
  let energy = 0;
  const centered = new Float64Array(values.length);
  for (let i = 0; i < values.length; i++) {
    if (!mask[i]) continue;
    centered[i] = values[i] - mean;
    energy += centered[i] ** 2;
  }
  const norm = Math.sqrt(energy);
  if (norm / Math.sqrt(count) < .016) return null;
  const out = new Float64Array(values.length);
  for (let i = 0; i < values.length; i++) if (mask[i]) out[i] = centered[i] / norm;
  return out;
}
