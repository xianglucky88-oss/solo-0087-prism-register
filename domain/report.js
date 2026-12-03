export function alignmentReport(analysis, offsets, frame, mode) {
  return { mode, offsets, frame: { x:frame.x, y:frame.y, width:frame.width, height:frame.height }, common: frame.common, channels: analysis };
}
