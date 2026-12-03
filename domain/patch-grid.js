export const patchSpan = 13;
export function patchGrid(width, height, radius) {
  const margin = radius + Math.floor(patchSpan / 2);
  return [.15,.50,.85].flatMap(v => [.15,.50,.85].map(u => ({
    x: Math.round(margin + u * (width - 1 - 2 * margin)),
    y: Math.round(margin + v * (height - 1 - 2 * margin)),
    size: patchSpan,
  })));
}
