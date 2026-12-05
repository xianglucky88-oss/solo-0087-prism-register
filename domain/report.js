export function alignmentReport(analysis, rois, offsets, frame, mode) {
  return {
    mode,
    offsets,
    validAreas: {
      red: { ...rois.red },
      green: { ...rois.green },
      blue: { ...rois.blue },
    },
    frame: { x: frame.x, y: frame.y, width: frame.width, height: frame.height },
    common: frame.common,
    channels: analysis,
  };
}
