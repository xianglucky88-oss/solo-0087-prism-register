import { byId } from './dom.js';
import { notice, reportFailure } from './notice.js';
import { example } from '../domain/target.js';
import { equalPlates } from '../domain/plate.js';
import { registerEvidence } from '../domain/global-register.js';
import { layoutFor, SCENE_RADIUS } from '../domain/patch-layout.js';
import { halftoneExample, dotOnlyExample, edgeDotExample } from '../domain/halftone-target.js';
import { offsets } from '../domain/offsets.js';
import { compose } from '../domain/compose.js';
import { buildRegistrationRecord } from '../domain/report.js';
import { paint } from './paint.js';
import { showPlates } from './plate-previews.js';
import { renderPatchTable } from './patch-table.js';
import { renderDecision } from './decision-panel.js';
import { renderInspector, renderInspectorHint } from './patch-inspector.js';
import { createMarkerLayer } from './markers.js';
import { readManual, showOffsets } from './manual-controls.js';
import { attachExports } from './exports.js';
import { importPlates } from './import-plates.js';

const ZERO = { dx: 0, dy: 0 };
const SCENE_BUILDERS = {
  classic: () => example(),
  halftone: () => halftoneExample(),
  dots: () => dotOnlyExample(),
  edge: () => edgeDotExample(),
};

let plates = null;
let active = { red: { ...ZERO }, blue: { ...ZERO } };
let analysis = null;
let record = null;
let mode = 'original';
let sceneId = 'halftone';
let selected = null;          // { channel, patchId }
let markerChannel = 'red';
let markerLayer = null;

function radiusValue() {
  const value = byId('radius').valueAsNumber;
  return Number.isInteger(value) && value >= 2 && value <= 12 ? value : 7;
}

// 用给定位移合成并刷新预览、手动输入与导出记录。
function refresh(proposed, kind) {
  const shift = offsets(proposed.red, proposed.blue, plates.green.width, plates.green.height);
  const frame = compose(plates, shift, byId('crop').checked);
  active = shift;
  mode = kind;
  record = buildRegistrationRecord({ mode, offsets: shift, frame, analysis, scenes: sceneId });
  paint(byId('preview'), frame.width, frame.height, frame.rgba);
  showOffsets(active);
  notice(`${kind === 'manual' ? '手动位移' : kind === 'auto' ? '自动位移' : '原始坐标'} · 公共画幅 ${frame.common.width} × ${frame.common.height}`);
  return frame;
}

function syncMarkerChannelButtons() {
  for (const button of document.querySelectorAll('[data-marker-channel]')) {
    button.setAttribute('aria-current', String(button.dataset.markerChannel === markerChannel));
  }
}

function selectPatch(channelName, patchId) {
  selected = { channel: channelName, patchId };
  markerChannel = channelName;
  syncMarkerChannelButtons();
  renderPatchTable(byId('patches'), analysis, { selected, onPick: selectPatch });
  renderInspector(byId('inspector'), analysis, channelName, patchId);
  markerLayer?.redraw();
}

function renderEvidenceViews() {
  renderPatchTable(byId('patches'), analysis, { selected, onPick: selectPatch });
  renderDecision(byId('decision'), analysis, { onApplyCandidate: applyCandidate });
  const stillExists = selected && analysis?.[selected.channel]?.patches.some(patch => patch.id === selected.patchId);
  if (stillExists) {
    renderInspector(byId('inspector'), analysis, selected.channel, selected.patchId);
  } else {
    selected = null;
    renderInspectorHint(byId('inspector'));
  }
  markerLayer?.redraw();
}

function detect() {
  const radius = radiusValue();
  const layoutScene = sceneId === 'custom' ? 'classic' : sceneId;
  const layout = layoutFor(layoutScene, plates.green.width, plates.green.height, radius);
  analysis = registerEvidence(plates, { radius, layout });
  selected = null;
  markerChannel = 'red';
  syncMarkerChannelButtons();
  renderEvidenceViews();

  const redEstimate = analysis.red.decision === 'auto' ? analysis.red.estimate : null;
  const blueEstimate = analysis.blue.decision === 'auto' ? analysis.blue.estimate : null;
  if (redEstimate && blueEstimate) {
    refresh({ red: redEstimate, blue: blueEstimate }, 'auto');
    notice(`自动配准已应用：红片 (${redEstimate.dx.toFixed(2)}, ${redEstimate.dy.toFixed(2)})、蓝片 (${blueEstimate.dx.toFixed(2)}, ${blueEstimate.dy.toFixed(2)})；两通道均有 ≥2 个彼此分开的决定性区域。周期网点的整格别名已保留在候选列表与 JSON 报告中，未被角落网点数量带偏。`);
  } else {
    // 门槛未满足：不套用猜测位移；用当前画面位移重建带证据的导出记录，
    // 并把合成留给用户点选候选或手动输入确认。
    refresh(active, mode === 'auto' ? 'manual' : mode);
    const waiting = ['red', 'blue']
      .filter(name => analysis[name].decision !== 'auto')
      .map(name => name === 'red' ? '红片' : '蓝片');
    notice(`未达到自动合成门槛（${waiting.join('、')}）：请在下方候选位移中点选“应用”，或填写手动位移后点击“应用手动位移”。报告已列出仍说得通的位移及其来源。`);
  }
}

// 人工确认某个候选位移（点选候选芯片）。只改对应通道，另一通道保持当前值。
function applyCandidate(channelName, candidate) {
  const proposed = {
    red: { dx: active.red.dx, dy: active.red.dy },
    blue: { dx: active.blue.dx, dy: active.blue.dy },
  };
  proposed[channelName] = { dx: candidate.dx, dy: candidate.dy };
  refresh(proposed, 'manual');
  notice(`已人工确认${channelName === 'red' ? '红片' : '蓝片'}候选 (${candidate.dx.toFixed(3)}, ${candidate.dy.toFixed(3)})；请确认另一通道位移后再下载合成 PNG 与记录。`);
  const full = analysis[channelName].candidates.find(c => c.id === candidate.id) ?? candidate;
  const firstPatch = full.sources?.[0]?.patchId;
  if (firstPatch) selectPatch(channelName, firstPatch);
}

function loadPlates(source, id = 'custom') {
  equalPlates(source);
  plates = source;
  sceneId = id;
  analysis = null;
  selected = null;
  active = { red: { ...ZERO }, blue: { ...ZERO } };
  renderPatchTable(byId('patches'), null);
  renderDecision(byId('decision'), null);
  renderInspectorHint(byId('inspector'));
  showPlates(plates);
  markerLayer?.redraw();
  refresh({ red: ZERO, blue: ZERO }, 'original');
}

const cancelImport = importPlates(loadPlates);

function loadScene(id) {
  const builder = SCENE_BUILDERS[id];
  if (!builder) throw new Error('未知内置场景。');
  cancelImport();
  byId('radius').value = SCENE_RADIUS[id] ?? 7;
  loadPlates(builder(), id);
  detect();
}

byId('demo').onclick = () => reportFailure(() => {
  byId('scene-select').value = 'classic';
  loadScene('classic');
});
byId('load-scene').onclick = () => reportFailure(() => loadScene(byId('scene-select').value));
byId('auto').onclick = () => reportFailure(detect);
byId('manual').onclick = () => reportFailure(() => refresh(readManual(), 'manual'));
byId('crop').onchange = () => reportFailure(() => refresh(active, mode));

for (const button of document.querySelectorAll('[data-marker-channel]')) {
  button.addEventListener('click', () => {
    markerChannel = button.dataset.markerChannel;
    syncMarkerChannelButtons();
    markerLayer?.redraw();
  });
}

markerLayer = createMarkerLayer(
  byId('green-marks'),
  byId('green'),
  {
    plate: () => plates?.green ?? null,
    analysis: () => analysis,
    channelName: () => markerChannel,
    selectedId: () => (selected?.channel === markerChannel ? selected.patchId : null),
  },
  (channelName, patchId) => selectPatch(channelName, patchId),
);

attachExports(() => record);

// 启动即载入下拉框默认场景（网点角陷阱）并完成一次取证。
reportFailure(() => loadScene(byId('scene-select').value || 'halftone'));
