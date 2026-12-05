import { byId } from './dom.js';
import { notice, reportFailure } from './notice.js';
import { example, borderedExample } from '../domain/target.js';
import { equalPlates } from '../domain/plate.js';
import { register, registerChannel } from '../domain/register.js';
import { offsets } from '../domain/offsets.js';
import { compose } from '../domain/compose.js';
import { alignmentReport } from '../domain/report.js';
import { fullRois } from '../domain/roi.js';
import { paint } from './paint.js';
import { showMatches } from './patch-table.js';
import { readManual, showOffsets } from './manual-controls.js';
import { attachExports } from './exports.js';
import { importPlates } from './import-plates.js';
import { attachRoiPickers } from './roi-picker.js';

let plates, rois, active, analysis, report, mode;

function refresh(proposed, kind) {
  const shift = offsets(proposed.red, proposed.blue, plates.green.width, plates.green.height);
  let frame;
  try {
    frame = compose(plates, rois, shift, byId('crop').checked);
  } catch (error) {
    // 三片有效区在当前位移下没有交集：保留位移设置，提示操作者重圈或改手动位移。
    report = alignmentReport(analysis, rois, shift, {
      x: 0, y: 0, width: plates.green.width, height: plates.green.height,
      common: { x: 0, y: 0, width: 0, height: 0 }, rgba: new Uint8ClampedArray(0),
    }, kind);
    active = shift;
    mode = kind;
    showOffsets(active);
    throw error;
  }
  active = shift;
  mode = kind;
  report = alignmentReport(analysis, rois, shift, frame, kind);
  paint(byId('preview'), frame.width, frame.height, frame.rgba);
  showOffsets(active);
  notice(`${kind === 'manual' ? '手动位移' : kind === 'auto' ? '自动位移' : '原始坐标'} · 公共画幅 ${frame.common.width} × ${frame.common.height}`);
}

function failureText(name, entry) {
  const label = name === 'red' ? '红片' : '蓝片';
  const explain = entry.explain;
  const detail = explain.reasons.length ? explain.reasons.join('；') : '有效区内的校准块未形成共识';
  return `${label}自动配准失败：${detail}。可重新圈选该片有效区，或改用手动位移。`;
}

function detect() {
  const radius = byId('radius').valueAsNumber;
  analysis = register(plates, rois, radius);
  showMatches(byId('patches'), analysis);
  const failed = ['red', 'blue'].filter(name => !analysis[name].estimate);
  if (failed.length) throw new Error(failed.map(name => failureText(name, analysis[name])).join(' '));
  refresh({ red: analysis.red.estimate, blue: analysis.blue.estimate }, 'auto');
}

// 只重算受影响的通道：重圈绿片会改变所有块布局，重圈红/蓝片只动对应通道。
function applyRoi(name, next) {
  rois[name] = next;
  if (!plates) return;
  const radius = byId('radius').valueAsNumber;
  try {
    if (name === 'green' || !analysis) {
      analysis = register(plates, rois, radius);
    } else {
      analysis[name] = registerChannel(plates, rois, name, radius);
    }
    showMatches(byId('patches'), analysis);
    const proposed = { red: active?.red ?? { dx: 0, dy: 0 }, blue: active?.blue ?? { dx: 0, dy: 0 } };
    for (const channel of ['red', 'blue']) {
      if (analysis[channel].estimate) {
        proposed[channel] = analysis[channel].estimate;
      }
    }
    const failed = ['red', 'blue'].filter(channel => !analysis[channel].estimate);
    refresh(proposed, failed.length ? 'manual' : 'auto');
    if (failed.length) {
      notice(failed.map(channel => failureText(channel, analysis[channel])).join(' '), true);
    }
  } catch (error) {
    notice(error.message, true);
  }
}

const zero = { dx: 0, dy: 0 };
function load(source) {
  equalPlates(source);
  plates = source;
  rois = fullRois(plates);
  analysis = null;
  picker.draw();
  showMatches(byId('patches'), analysis);
  refresh({ red: zero, blue: zero }, 'original');
}

const picker = attachRoiPickers(() => plates, () => rois, (name, next) => reportFailure(() => applyRoi(name, next)));
const cancel = importPlates(load);
byId('demo').onclick = () => reportFailure(() => { cancel(); load(example()); detect(); });
byId('demo-framed').onclick = () => reportFailure(() => { cancel(); load(borderedExample()); detect(); });
byId('auto').onclick = () => reportFailure(detect);
byId('manual').onclick = () => reportFailure(() => refresh(readManual(), 'manual'));
byId('crop').onchange = () => reportFailure(() => refresh(active, mode));
attachExports(() => report);
load(example());
detect();
