import { plate } from './plate.js';

function target(x,y) {
  const left = Math.hypot(x-35,y-48), right = Math.hypot(x-93,y-60);
  const texture = .12 * Math.sin(x * .41 + y *.18) * Math.cos(y * .37 - x * .31) + .08*Math.sin(x*.12-y*.22);
  return Math.max(.05,Math.min(.88,.3 + texture + .28 * (left < 19) + .21 * (right < 22) + .16 * (y > 75 && x > 23 && x < 102)));
}

function scan(dx,dy,gain,bias) {
  const width=128, height=100;
  const values = Float32Array.from({ length: width*height },(_,i) => Math.max(0, Math.min(1, target(i%width-dx,Math.floor(i/width)-dy)*gain+bias)));
  return plate(width,height,values);
}

export function example() {
  return { red: scan(4, -3, 1.11, .045), green: scan(0, 0, 1, 0), blue: scan(-3, 2, .86, .07) };
}

// 模拟真实扫描：图像内容仍按通道位移，但黑框和齿孔画在每片自己的扫描坐标里，
// 各片宽窄不一，不随内容平移。若不圈出有效区，这些高对比黑边会主导相关峰。
function framedScan(dx, dy, gain, bias, frame, holeWidth, seed) {
  const width = 128, height = 100;
  const values = Float32Array.from({ length: width * height }, (_, i) => {
    const x = i % width, y = Math.floor(i / width);
    const luma = Math.max(0, Math.min(1, target(x - dx, y - dy) * gain + bias));
    const inHole = x < holeWidth && ((y + seed) % 14 < 7);
    const inFrame = x < frame || y < frame || x >= width - frame || y >= height - frame;
    return inFrame || inHole ? 0.012 : luma;
  });
  return plate(width, height, values);
}

export function borderedExample() {
  return {
    red: framedScan(4, -3, 1.11, .045, 10, 7, 1),
    green: framedScan(0, 0, 1, 0, 8, 6, 3),
    blue: framedScan(-3, 2, .86, .07, 12, 8, 5),
  };
}
