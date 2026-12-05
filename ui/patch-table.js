import { node } from './dom.js';
import { VERDICT_LABEL } from '../domain/patch-evidence.js';

const CHANNEL_LABEL = { red: '红', blue: '蓝' };

function candidateSummary(evidence) {
  if (evidence.verdict === 'flat') return '无纹理';
  if (evidence.verdict === 'periodic') {
    const shifts = evidence.aliases
      .filter(a => Math.hypot(a.dx - evidence.best.dx, a.dy - evidence.best.dy) >= 1)
      .slice(0, 3)
      .map(a => `(${a.dx},${a.dy})`);
    return `${evidence.best ? `(${evidence.best.dx},${evidence.best.dy})` : '—'} 等 ${evidence.aliases.length} 个整格` +
      (shifts.length ? ` · ${shifts.join(' ')}` : '');
  }
  if (evidence.best) return `(${evidence.best.refinedDx.toFixed(2)}, ${evidence.best.refinedDy.toFixed(2)})`;
  return '—';
}

// 渲染校准块证据表。每行都是可点查的块；选中行高亮并回调打开点查面板。
export function renderPatchTable(table, analysis, { selected = null, onPick } = {}) {
  table.replaceChildren();
  if (!analysis) return;
  for (const [channelName, channel] of Object.entries(analysis)) {
    for (const match of channel.patches) {
      const isSelected = selected?.channel === channelName && selected?.patchId === match.id;
      const row = node('tr', '');
      row.className = `patch-row verdict-${match.verdict}${isSelected ? ' selected' : ''}`;
      row.tabIndex = 0;
      row.setAttribute('role', 'button');
      row.setAttribute('aria-label', `${CHANNEL_LABEL[channelName]}片块 ${match.id}，${VERDICT_LABEL[match.verdict]}，点击点查`);
      row.dataset.channel = channelName;
      row.dataset.patch = match.id;

      const channelCell = node('td', CHANNEL_LABEL[channelName] ?? channelName);
      channelCell.className = `channel-cell channel-${channelName}`;
      const centerCell = node('td', `${match.patch.x}, ${match.patch.y}`);
      centerCell.append(node('span', match.zone ? ` ${match.zone}${match.edge ? '·窗边' : ''}` : '', { className: 'cell-sub' }));
      const verdictCell = node('td', '');
      verdictCell.append(node('span', VERDICT_LABEL[match.verdict] ?? match.verdict, {
        className: `badge badge-${match.verdict}`,
        title: match.conclusion,
      }));
      const shiftCell = node('td', candidateSummary(match), { className: 'shift-cell', title: match.conclusion });
      const scoreCell = node('td', match.best?.score?.toFixed(3) ?? '—', { className: 'score-cell' });
      row.append(channelCell, centerCell, verdictCell, shiftCell, scoreCell);

      const activate = () => onPick?.(channelName, match.id);
      row.addEventListener('click', activate);
      row.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); activate(); }
      });
      table.append(row);
    }
  }
}
