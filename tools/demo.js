import assert from 'node:assert/strict';
import { example, borderedExample } from '../domain/target.js';
import { plate, equalPlates } from '../domain/plate.js';
import { luma } from '../domain/luma.js';
import { register, registerChannel } from '../domain/register.js';
import { findPatch } from '../domain/patch-match.js';
import { normalized } from '../domain/normalize.js';
import { sample } from '../domain/sample-density.js';
import { sampleRoi } from '../domain/sample-roi.js';
import { compose } from '../domain/compose.js';
import { offsets } from '../domain/offsets.js';
import { alignmentReport } from '../domain/report.js';
import { fullRois, clampRoi } from '../domain/roi.js';

const plates = example();
const rois = fullRois(plates);
const shift = { red: { dx: 4, dy: -3 }, blue: { dx: -3, dy: 2 } };
const cases = {
  plates() { assert.deepEqual(equalPlates(plates), { width: 128, height: 100 }); assert.throws(() => equalPlates({ ...plates, blue: plate(32, 32, new Float32Array(1024)) })); return plates.green.width; },
  luma() { const rgba = new Uint8ClampedArray(32 * 32 * 4).fill(255); assert.equal(luma(32, 32, rgba).values[0], 1); rgba[3] = 0; assert.throws(() => luma(32, 32, rgba)); return '透明片已拒绝'; },
  texture() { assert.equal(normalized(new Float64Array(169).fill(.5)), null); return normalized(Float64Array.from([.1, .2, .5, .8])).length; },
  red() { const entry = register(plates, rois, 7).red; assert(entry.estimate.inliers >= 3); assert(Math.abs(entry.estimate.dx - 4) < .3); assert(Math.abs(entry.estimate.dy + 3) < .3); return entry.estimate; },
  blue() { const entry = register(plates, rois, 7).blue; assert(entry.estimate.inliers >= 3); assert(Math.abs(entry.estimate.dx + 3) < .3); assert(Math.abs(entry.estimate.dy - 2) < .3); return entry.estimate; },
  noConsensus() { const flat = plate(128, 100, new Float32Array(12800).fill(.4)); const set = { red: flat, green: flat, blue: flat }; const result = register(set, fullRois(set), 7); assert.equal(result.red.estimate, null); return result.red.matches[0].status; },
  subpixel() { const value = sample(plates.green, 33.5, 44); assert(Math.abs(value - (sample(plates.green, 33, 44) + sample(plates.green, 34, 44)) / 2) < 1e-10); assert.equal(sample(plates.green, -.1, 0), null); return value; },
  crop() { const frame = compose(plates, rois, shift, true); assert.deepEqual(frame.common, { x: 3, y: 3, width: 121, height: 95 }); assert(frame.rgba.every((v, i) => i % 4 !== 3 || v === 255)); return frame.common; },
  transparency() { const frame = compose(plates, rois, shift, false); assert.equal(frame.rgba[3], 0); assert.equal(frame.rgba[4 * (3 + 3 * 128) + 3], 255); return [frame.width, frame.height]; },
  report() { const analysis = register(plates, rois, 7), frame = compose(plates, rois, shift, true); assert.throws(() => offsets({ dx: 25, dy: 0 }, shift.blue, 128, 100)); const report = alignmentReport(analysis, rois, shift, frame, 'manual'); assert.equal(report.channels.red.matches.length, 9); assert.deepEqual(report.validAreas.green, { x: 0, y: 0, width: 128, height: 100 }); return report.frame; },

  // 带黑框/齿孔的扫描：框带内的校准块被高对比黑边误导；圈出三片内部有效区后恢复正确位移。
  framed() {
    const framed = borderedExample();
    const full = fullRois(framed);
    // 窗口压到红片黑框/齿孔带（红框 x<10）：黑边主导相关峰，块不可参与共识。
    const bandPatch = { x: 12, y: 50, size: 13 };
    const band = findPatch(framed.green, framed.red, full.green, full.red, bandPatch, 7);
    assert.notEqual(band.status, 'matched');
    const inner = {
      red: clampRoi({ x: 18, y: 16, width: 96, height: 72 }, 128, 100),
      green: clampRoi({ x: 16, y: 14, width: 98, height: 74 }, 128, 100),
      blue: clampRoi({ x: 20, y: 18, width: 92, height: 68 }, 128, 100),
    };
    const clean = register(framed, inner, 7);
    assert(Math.abs(clean.red.estimate.dx - 4) < .35 && Math.abs(clean.red.estimate.dy + 3) < .35);
    assert(Math.abs(clean.blue.estimate.dx + 3) < .35 && Math.abs(clean.blue.estimate.dy - 2) < .35);
    assert(clean.red.matches.every(match => match.status === 'matched'));
    return { band: band.status, red: clean.red.estimate, blue: clean.blue.estimate };
  },

  // 只剩少量可比纹理的局部块退出投票，且单块永远无法独自形成全片共识。
  occluded() {
    const entry = registerChannel(plates, rois, 'red', 7);
    assert.equal(entry.matches.length, 9);
    const patch = { x: 20, y: 20, size: 13 };
    const tinyRed = clampRoi({ x: 20, y: 20, width: 5, height: 5 }, 128, 100);
    const result = findPatch(plates.green, plates.red, rois.green, tinyRed, patch, 7);
    assert.equal(result.status, 'occluded');
    assert(result.usable < 84);
    const single = entry.explain;
    assert(single.cluster <= 9);
    return { status: result.status, usable: result.usable, required: 3 };
  },

  // 有效区过小、容不下校准块时给出原因；点查严格遵守各自有效区。
  roiBlank() {
    const small = { ...rois, green: clampRoi({ x: 10, y: 10, width: 12, height: 12 }, 128, 100) };
    assert.throws(() => register(plates, small, 7), /有效区/);
    const tight = clampRoi({ x: 10, y: 10, width: 20, height: 20 }, 128, 100);
    assert.equal(sampleRoi(plates.green, tight, 29.5, 20), null);
    assert.notEqual(sampleRoi(plates.green, tight, 15.2, 15.2), null);
    assert.deepEqual(clampRoi({ x: -9, y: -9, width: 400, height: 400 }, 128, 100), { x: 0, y: 0, width: 128, height: 100 });
    return '小有效区被拒绝，越界点查返回空';
  },

  // 合成空白遵守三片各自的有效区：移动片有效区之外不产生彩色像素。
  roiCompose() {
    const restricted = {
      red: clampRoi({ x: 30, y: 25, width: 40, height: 30 }, 128, 100),
      green: rois.green,
      blue: clampRoi({ x: 30, y: 25, width: 40, height: 30 }, 128, 100),
    };
    const frame = compose(plates, restricted, { red: zero, blue: zero }, false);
    const indexAt = (x, y) => (y * frame.width + x) * 4 + 3;
    assert.equal(frame.rgba[indexAt(5, 5)], 0);
    assert.equal(frame.rgba[indexAt(45, 40)], 255);
    const cropped = compose(plates, restricted, { red: zero, blue: zero }, true);
    assert.deepEqual(cropped.common, { x: 30, y: 25, width: 40, height: 30 });
    return { full: [frame.width, frame.height], common: cropped.common };
  },
};

const zero = { dx: 0, dy: 0 };
const id = process.argv[2];
if (id && !(id in cases)) throw new Error('未知演示场景。');
console.log(JSON.stringify(Object.fromEntries((id ? [id] : Object.keys(cases)).map(key => [key, cases[key]()]))));
