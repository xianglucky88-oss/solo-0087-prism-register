import { byId } from './dom.js';
import { notice, reportFailure } from './notice.js';
import { example } from '../domain/target.js';
import { equalPlates } from '../domain/plate.js';
import { register } from '../domain/register.js';
import { offsets } from '../domain/offsets.js';
import { compose } from '../domain/compose.js';
import { alignmentReport } from '../domain/report.js';
import { paint } from './paint.js';
import { showPlates } from './plate-previews.js';
import { showMatches } from './patch-table.js';
import { readManual, showOffsets } from './manual-controls.js';
import { attachExports } from './exports.js';
import { importPlates } from './import-plates.js';

let plates, active, analysis, report, mode;

function refresh(proposed, kind) {
  const shift = offsets(proposed.red,proposed.blue,plates.green.width,plates.green.height);
  const frame = compose(plates,shift,byId('crop').checked);
  active = shift;
  mode = kind;
  report = alignmentReport(analysis,shift,frame,mode);
  paint(byId('preview'),frame.width,frame.height,frame.rgba);
  showOffsets(active);
  notice(`${kind==='manual'?'手动位移':kind==='auto'?'自动位移':'原始坐标'} · 公共画幅 ${frame.common.width} × ${frame.common.height}`);
}

function detect() {
  analysis = register(plates,byId('radius').valueAsNumber);
  showMatches(byId('patches'),analysis);
  report = { ...report, channels:analysis };
  if (!analysis.red.estimate || !analysis.blue.estimate) throw new Error('至少一个通道的校准块没有形成共识，可手动位移。');
  refresh({ red:analysis.red.estimate, blue:analysis.blue.estimate },'auto');
}

const zero = { dx:0,dy:0 };
function load(source) {
  equalPlates(source);
  plates = source;
  analysis = null;
  showMatches(byId('patches'),analysis);
  showPlates(plates);
  refresh({ red:zero,blue:zero },'original');
}
const cancel = importPlates(load);
byId('demo').onclick = () => reportFailure(() => { cancel(); load(example()); detect(); });
byId('auto').onclick = () => reportFailure(detect);
byId('manual').onclick = () => reportFailure(() => refresh(readManual(),'manual'));
byId('crop').onchange = () => reportFailure(() => refresh(active,mode));
attachExports(() => report);
load(example());
detect();
