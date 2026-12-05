import { node } from './dom.js';

export function showMatches(table, registration) {
  table.replaceChildren();
  if (!registration) return;
  for (const [name, channel] of Object.entries(registration)) {
    for (const match of channel.matches) {
      const status = { flat: '低纹理', ambiguous: '歧义', matched: '已匹配' }[match.status];
      const row = node('tr', '');
      const values = [name === 'red' ? '红' : '蓝', `${match.patch.x}, ${match.patch.y}`, status,
        match.dx === undefined ? '—' : `${match.dx.toFixed(2)}, ${match.dy.toFixed(2)}`, match.score?.toFixed(3) ?? '—'];
      for (const value of values) row.append(node('td', value));
      table.append(row);
    }
  }
}
