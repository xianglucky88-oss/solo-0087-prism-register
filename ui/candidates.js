import { node } from './dom.js';
import { CHANNEL_LABEL } from '../domain/target-relation.js';

const STATUS_TEXT = {
  eligible: '色阶全部成立',
  violated: '存在色阶冲突',
  incomplete: '靶区证据不足',
  unregistered: '无法配准',
};

function assignmentText(assignment) {
  return `红←${assignment.red} · 绿←${assignment.green} · 蓝←${assignment.blue}`;
}

// 列出全部候选；只有 eligible 可点选。多解时并列展示，等待操作者显式确认。
export function showCandidates(host, result, current, onConfirm) {
  host.replaceChildren();
  const heading = node('h3', result.outcome === 'unique' ? '唯一可行组合'
    : result.outcome === 'ambiguous' ? `发现 ${result.eligible.length} 个并列组合，请确认`
    : '没有组合满足全部色阶');
  host.append(heading);

  for (const candidate of result.candidates) {
    const row = node('div', '');
    row.className = `candidate ${candidate.status}`;
    const title = node('div', assignmentText(candidate.assignment));
    title.className = 'candidate-title';
    const detail = node('div',
      `${STATUS_TEXT[candidate.status]} · 通过靶区 ${candidate.passCount}/${result.regions.length}`
      + (candidate.offsets ? ` · 红位移 (${candidate.offsets.red.dx.toFixed(2)}, ${candidate.offsets.red.dy.toFixed(2)}) 蓝位移 (${candidate.offsets.blue.dx.toFixed(2)}, ${candidate.offsets.blue.dy.toFixed(2)})` : ''));
    detail.className = 'candidate-detail';
    row.append(title, detail);

    if (candidate.status === 'eligible') {
      const button = node('button', current && JSON.stringify(current) === JSON.stringify(candidate.assignment)
        ? '已确认此组合' : '确认并合成', { type: 'button' });
      if (current && JSON.stringify(current) === JSON.stringify(candidate.assignment)) {
        button.disabled = true;
        button.setAttribute('aria-current', 'true');
      }
      button.onclick = () => onConfirm(candidate.assignment);
      row.append(button);
    } else {
      const tag = node('span', '不可选用', { className: 'blocked' });
      row.append(tag);
    }
    host.append(row);
  }
}
