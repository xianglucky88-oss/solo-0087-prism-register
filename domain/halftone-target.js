import { plate } from './plate.js';

// 内置的周期网点取证样例。所有场景都用连续坐标渲染（像素中心采样），
// 因此同一网点晶格在平移整周期后严格对齐，用来复现“相隔一格的多个位置”。
//
// 三个场景：
//  halftone()  左上大面周期网点 + 角内加密块；另有三个彼此分开的非周期标志区
//              锚定真实平移。网点角的任何单峰别名都不能把全片带错一格。
//  dotsOnly()  全片只有同一套周期网点，所有区域都无法分辨格内相位 → 必须人工确认。
//  edgeDots()  只有片窗上沿露出被裁切的残网，其余平坦 → 窗边证据不足 → 人工确认。

export const HALFTONE_WIDTH = 176;
export const HALFTONE_HEIGHT = 132;
export const DOTS_WIDTH = 160;
export const DOTS_HEIGHT = 120;

function clamp01(value) { return Math.max(0, Math.min(1, value)); }

// 方网点晶格：中心位于 (originX + k*pitchX, originY + l*pitchY)。
// radiusMod 给出随位置缓慢变化的网点半径（模拟网点增大/扫描不均），
// 它不改变晶格位置，只让同族峰的分数有轻微高低。
function dotField(x, y, { pitchX = 7, pitchY = 7, originX = 3.5, originY = 3.5, radius = 2.2, radiusMod = 0.12 } = {}) {
  const k = Math.round((x - originX) / pitchX);
  const l = Math.round((y - originY) / pitchY);
  const dx = x - (originX + k * pitchX);
  const dy = y - (originY + l * pitchY);
  const r = radius + radiusMod * Math.sin(x * 0.11 + 1.3) * Math.cos(y * 0.09);
  return dx * dx + dy * dy <= r * r ? 1 : 0;
}

function ringMark(x, y, cx, cy, radius, width, strength) {
  const d = Math.hypot(x - cx, y - cy);
  return Math.abs(d - radius) < width ? strength : 0;
}

// 三个非周期标志区：形状独特、相关峰唯一。坐标与 patch-layout 的 halftone 布局对齐。
function landmarkScene(x, y) {
  let mark = 0;
  // 右下标志 A：圆环 + 横条 + 小圆
  mark = Math.max(mark, ringMark(x, y, 120, 95, 10, 1.8, 0.92));
  if (x > 131 && x < 147 && y > 103 && y < 113) mark = Math.max(mark, 0.78);
  if (Math.hypot(x - 112, y - 104) < 4.2) mark = Math.max(mark, 0.82);
  // 右上标志 B：十字 + 两个散斑
  if (Math.abs(x - 126) < 2.2 && y > 23 && y < 49) mark = Math.max(mark, 0.88);
  if (Math.abs(y - 36) < 2.2 && x > 113 && x < 139) mark = Math.max(mark, 0.88);
  if (Math.hypot(x - 112, y - 26) < 5) mark = Math.max(mark, 0.72);
  if (Math.hypot(x - 140, y - 46) < 4.5) mark = Math.max(mark, 0.74);
  // 左下标志 C：三角 + 散斑
  if (x > 27 && x < 61 && y > 95 && y < 117) {
    const t = (y - 95) / 22;
    if (Math.abs(x - (44 + (t - 0.5) * 18)) < 3 + 3 * t) mark = Math.max(mark, 0.82);
  }
  if (Math.hypot(x - 58, y - 112) < 5) mark = Math.max(mark, 0.7);
  return mark;
}

function halftoneMaster(x, y) {
  let gray = 0.62 + 0.02 * Math.sin(x * 0.03) * Math.cos(y * 0.02); // 纸基与轻微不均
  if (x < 86 && y < 82) {
    const dots = dotField(x, y, { radius: 2.25, radiusMod: 0.14 });
    gray = gray * (1 - 0.58 * dots) + 0.04 * dots;
  }
  const marks = landmarkScene(x, y);
  return clamp01(Math.max(gray, marks));
}

function scanPlate(width, height, master, shift, { gain = 1, bias = 0, shade = 0 } = {}) {
  const values = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const content = master(x - shift.dx, y - shift.dy);
      // 片基坐标上的扫描照度梯度（不随内容平移），模拟真实扫描不均。
      const shading = shade * ((x / width) - 0.5) - shade * 0.6 * ((y / height) - 0.5);
      values[y * width + x] = clamp01(content * gain + bias + shading);
    }
  }
  return plate(width, height, values);
}

export function halftoneExample() {
  const green = scanPlate(HALFTONE_WIDTH, HALFTONE_HEIGHT, halftoneMaster, { dx: 0, dy: 0 });
  const red = scanPlate(HALFTONE_WIDTH, HALFTONE_HEIGHT, halftoneMaster, { dx: 4, dy: -3 },
    { gain: 1.11, bias: 0.045, shade: 0.018 });
  const blue = scanPlate(HALFTONE_WIDTH, HALFTONE_HEIGHT, halftoneMaster, { dx: -3, dy: 2 },
    { gain: 0.86, bias: 0.07, shade: 0.012 });
  return { red, green, blue };
}

function dotsOnlyMaster(width, height, pitch = 6) {
  return (x, y) => {
    const gray = 0.66 + 0.015 * Math.sin(x * 0.05) * Math.cos(y * 0.04);
    const dots = dotField(x, y, { pitchX: pitch, pitchY: pitch, originX: pitch / 2, originY: pitch / 2, radius: 1.9, radiusMod: 0.08 });
    return clamp01(gray * (1 - 0.6 * dots) + 0.05 * dots);
  };
}

export function dotOnlyExample({ redShift = { dx: 3, dy: -2 }, blueShift = { dx: -2, dy: 3 } } = {}) {
  const master = dotsOnlyMaster(DOTS_WIDTH, DOTS_HEIGHT, 6);
  return {
    green: scanPlate(DOTS_WIDTH, DOTS_HEIGHT, master, { dx: 0, dy: 0 }),
    red: scanPlate(DOTS_WIDTH, DOTS_HEIGHT, master, redShift, { gain: 1.08, bias: 0.03 }),
    blue: scanPlate(DOTS_WIDTH, DOTS_HEIGHT, master, blueShift, { gain: 0.92, bias: 0.06 }),
  };
}

function edgeDotsMaster(width, height) {
  const band = (x, y) => {
    // 片窗上沿外还有两行网点，扫描画面只截到它们的下弧和一条完整些的网点行。
    let dots = 0;
    for (const rowY of [-2.5, 4.5, 11.5]) {
      const k = Math.round((x - 3.5) / 7);
      const cx = 3.5 + k * 7;
      const d = Math.hypot(x - cx, y - rowY);
      if (d <= 2.5) dots = 1;
    }
    return dots;
  };
  return (x, y) => {
    const gray = 0.6 + 0.01 * Math.sin(x * 0.02) * Math.cos(y * 0.03);
    const dots = band(x, y);
    return clamp01(gray * (1 - 0.55 * dots) + 0.05 * dots);
  };
}

export function edgeDotExample({ redShift = { dx: 2, dy: -1 }, blueShift = { dx: -2, dy: 1 } } = {}) {
  const master = edgeDotsMaster(DOTS_WIDTH, DOTS_HEIGHT);
  return {
    green: scanPlate(DOTS_WIDTH, DOTS_HEIGHT, master, { dx: 0, dy: 0 }),
    red: scanPlate(DOTS_WIDTH, DOTS_HEIGHT, master, redShift, { gain: 1.05, bias: 0.04 }),
    blue: scanPlate(DOTS_WIDTH, DOTS_HEIGHT, master, blueShift, { gain: 0.95, bias: 0.05 }),
  };
}
