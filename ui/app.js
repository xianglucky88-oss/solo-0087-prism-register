import { byId } from './dom.js';
import { notice, reportFailure } from './notice.js';
import { sameSize } from '../domain/plate.js';
import { identify, confirmCandidate } from '../domain/identify.js';
import { targetRegion } from '../domain/target-relation.js';
import { offsets as validateOffsets } from '../domain/offsets.js';
import { compose } from '../domain/compose.js';
import { tracePoint } from '../domain/trace-point.js';
import { identificationReport } from '../domain/report.js';
import {
  anonymousScans, sceneRelations,
  ambiguousScans, ambiguousRelations,
} from '../domain/calibration-scene.js';
import { paint } from './paint.js';
import { showScans } from './plate-previews.js';
import { showMatches } from './patch-table.js';
import { showOffsets, readManual } from './manual-controls.js';
import { attachExports } from './exports.js';
import { importScans } from './import-plates.js';
import { targetEditor } from './target-editor.js';
import { showCandidates } from './candidates.js';

let scans;
let editor;
let result;
let confirmed;
let activeOffsets;
let mode = 'original';
let reportData = null;

function resetConfirmed(message, failed = false) {
  confirmed = null;
  activeOffsets = null;
  reportData = null;
  byId('save').disabled = true;
  byId('report').disabled = true;
  byId('trace').disabled = true;
  byId('trace-output').textContent = '';
  const preview = byId('preview');
  if (scans) {
    const first = scans[Object.keys(scans)[0]];
    preview.width = first.width;
    preview.height = first.height;
  }
  preview.getContext('2d').clearRect(0, 0, preview.width, preview.height);
  showMatches(byId('patches'), null);
  notice(message, failed);
}

function readRegions() {
  const first = scans[Object.keys(scans)[0]];
  return editor.read().map(region =>
    targetRegion(region.x, region.y, region.size, region.relations,
      { width: first.width, height: first.height }));
}

function runIdentify() {
  const regions = readRegions();
  result = identify(scans, regions, byId('radius').valueAsNumber);
  showCandidates(byId('candidates'), result, confirmed?.assignment, choose);
  resetConfirmed(result.outcome === 'none'
    ? '没有组合满足全部色阶，请核对靶区或改用手动判断。'
    : result.outcome === 'ambiguous'
      ? `发现 ${result.eligible.length} 个并列组合，必须由操作者确认后才会着色。`
      : '找到唯一可行组合，请确认后再合成。');
}

function choose(assignment) {
  reportFailure(() => {
    confirmed = confirmCandidate(result, assignment);
    activeOffsets = {
      red: { ...confirmed.offsets.red },
      blue: { ...confirmed.offsets.blue },
    };
    mode = 'auto';
    showCandidates(byId('candidates'), result, assignment, choose);
    showMatches(byId('patches'), confirmed ? currentRegistration() : null);
    recompose();
  });
}

function currentRegistration() {
  const candidate = result.candidates.find(item =>
    ['red', 'green', 'blue'].every(channel => item.assignment[channel] === confirmed.assignment[channel]));
  return candidate.registration;
}

function recompose() {
  if (!confirmed) return;
  const shift = validateOffsets(activeOffsets.red, activeOffsets.blue,
    confirmed.plates.green.width, confirmed.plates.green.height);
  activeOffsets = shift;
  const frame = compose(confirmed.plates, shift, byId('crop').checked);
  paint(byId('preview'), frame.width, frame.height, frame.rgba);
  showOffsets(activeOffsets);
  reportData = identificationReport(result, confirmed, frame, mode, shift);
  byId('save').disabled = false;
  byId('report').disabled = false;
  byId('trace').disabled = false;
  notice(`${mode === 'manual' ? '手动位移' : '自动位移'} · 来源 红←${confirmed.assignment.red} 绿←${confirmed.assignment.green} 蓝←${confirmed.assignment.blue} · 公共画幅 ${frame.common.width} × ${frame.common.height}`);
}

function load(nextScans, initialRegions) {
  sameSize(nextScans);
  scans = { a: nextScans.a, b: nextScans.b, c: nextScans.c };
  result = null;
  if (!editor) editor = targetEditor(initialRegions);
  else editor.reset(initialRegions);
  showScans(scans);
  resetConfirmed('三张匿名灰片已载入，圈定色靶并开始归色。');
}

const cancel = importScans(files => reportFailure(() => {
  sameSize(files);
  load(files, editor ? editor.read() : sceneRelations());
}));

byId('demo').onclick = () => reportFailure(() => {
  cancel();
  const bundle = anonymousScans();
  load({ a: bundle.a, b: bundle.b, c: bundle.c }, sceneRelations());
  runIdentify();
});
byId('demo-ambiguous').onclick = () => reportFailure(() => {
  cancel();
  const bundle = ambiguousScans();
  load({ a: bundle.a, b: bundle.b, c: bundle.c }, ambiguousRelations());
  runIdentify();
});
byId('identify').onclick = () => reportFailure(runIdentify);
byId('manual').onclick = () => reportFailure(() => {
  if (!confirmed) throw new Error('请先确认一个可行的三色版组合，再微调位移。');
  activeOffsets = readManual();
  mode = 'manual';
  recompose();
});
byId('crop').onchange = () => reportFailure(recompose);
byId('trace').onclick = () => reportFailure(() => {
  if (!confirmed) throw new Error('确认组合后才能回查来源。');
  const x = byId('trace-x').valueAsNumber;
  const y = byId('trace-y').valueAsNumber;
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('请输入要回查的画面坐标。');
  const point = tracePoint(confirmed, activeOffsets, x, y);
  const lines = [`画面 (${x}, ${y}) · ${point.valid ? '公共画幅内有效' : '越界，该点不参与着色'}`];
  for (const [name, channel] of Object.entries(point.channels)) {
    lines.push(`${channel.label}通道 ← 灰片 ${channel.scan}，取样坐标 (${channel.sampleX.toFixed(2)}, ${channel.sampleY.toFixed(2)})，灰值 ${channel.value === null ? '越界' : channel.value.toFixed(4)}`);
  }
  byId('trace-output').textContent = lines.join('\n');
});
attachExports(() => reportData);

// 初始载入唯一解样例，但仍要求显式确认，杜绝静默着色。
reportFailure(() => {
  const bundle = anonymousScans();
  load({ a: bundle.a, b: bundle.b, c: bundle.c }, sceneRelations());
});
