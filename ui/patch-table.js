import { node } from './dom.js';

const STATUS = {
  flat: '低纹理',
  ambiguous: '歧义',
  matched: '已匹配',
  occluded: '遮挡退出',
};

export function showMatches(table, analysis) {
  table.replaceChildren();
  if (!analysis) return;
  for (const [name, channel] of Object.entries(analysis)) {
    for (const match of channel.matches) {
      const row = node('tr', '');
      const coverage = match.usable === undefined ? '—' : `${match.usable}/${match.total}`;
      const values = [
        name === 'red' ? '红' : '蓝',
        `${match.patch.x}, ${match.patch.y}`,
        STATUS[match.status],
        coverage,
        match.dx === undefined ? '—' : `${match.dx.toFixed(2)}, ${match.dy.toFixed(2)}`,
        match.score?.toFixed(3) ?? '—',
      ];
      for (const value of values) row.append(node('td', value));
      table.append(row);
    }
  }
}
