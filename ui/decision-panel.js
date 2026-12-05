import { node } from './dom.js';

const CHANNEL_LABEL = { red: '红片', blue: '蓝片' };
const REASON_SHORT = {
  'two-separated-decisive-regions': '两个以上彼此分开的决定性区域证据充分',
  'multiple-global-hypotheses': '多个全局位移都满足分区门槛',
  'all-regions-repetitive': '所有区域都是周期网点，无法分辨格内相位',
  'edge-evidence-insufficient': '窗边/片窗边缘残网证据不足',
  'insufficient-separated-regions': '决定性证据只集中在一个区域',
  'insufficient-texture': '缺少可用纹理',
};
const ROLE_LABEL = {
  applied: '已自动采用',
  'anchor-unconfirmed': '锚点候选（区域不足）',
  'reported-alias': '周期别名（已被其他区域排除）',
};

function candidateChip(channelName, candidate, onApply) {
  const chip = node('button', '');
  chip.type = 'button';
  chip.className = `candidate-chip role-${candidate.role}`;
  const shift = `(${candidate.dx.toFixed(2)}, ${candidate.dy.toFixed(2)})`;
  chip.append(node('span', shift, { className: 'chip-shift' }));
  chip.append(node('span', `${candidate.score.toFixed(2)} · ${candidate.supportedRegions.length} 区`, { className: 'chip-meta' }));
  chip.title = `${ROLE_LABEL[candidate.role] ?? candidate.role}｜来源：${candidate.supportedRegions.join('、') || '无'}` +
    (candidate.excludedBy.length ? `｜被 ${candidate.excludedBy.length} 个可分辨块回查排除` : '');
  if (candidate.role === 'applied') {
    chip.setAttribute('aria-current', 'true');
    chip.disabled = true;
  } else {
    chip.addEventListener('click', () => onApply?.(channelName, candidate));
  }
  return chip;
}

function sourceList(candidate) {
  const wrap = node('div', '');
  const list = node('ul', '', { className: 'source-list' });
  for (const source of candidate.sources.slice(0, 12)) {
    const li = node('li', '');
    li.textContent = `${source.zone ? source.zone + '·' : ''}块 ${source.patchId} @(${source.center.x},${source.center.y}) → ${source.dx.toFixed(2)},${source.dy.toFixed(2)}（${source.role === 'anchor' ? '决定性锚点' : '周期族支持'}，分 ${source.score?.toFixed(3) ?? '—'}${source.edge ? '，贴边' : ''}）`;
    list.append(li);
  }
  if (candidate.sources.length > 12) list.append(node('li', `…其余 ${candidate.sources.length - 12} 个块见 JSON 报告。`));
  wrap.append(list);
  if (candidate.excludedBy.length) {
    const ex = node('p', '', { className: 'excluded-note' });
    ex.textContent = `该位移被 ${candidate.excludedBy.length} 个可分辨块的相关峰回查排除，例如：` +
      candidate.excludedBy.slice(0, 3).map(item => `${item.zone ?? item.regionId}块 ${item.patchId} 在 (${item.at.dx},${item.at.dy}) 仅 ${item.score}（最佳 ${item.bestScore}，差 ${item.gap}）`).join('；') + '。';
    wrap.append(ex);
  }
  return wrap;
}

// 渲染自动/人工裁决横幅与候选位移来源。onApply(channel, candidate) 由 app 接入人工确认。
export function renderDecision(container, analysis, { onApplyCandidate } = {}) {
  container.replaceChildren();
  if (!analysis) return;
  const autoCount = ['red', 'blue'].filter(name => analysis[name]?.decision === 'auto').length;
  const headline = node('div', '', {
    className: `decision-head ${autoCount === 2 ? 'is-auto' : 'is-manual'}`,
  });
  headline.append(node('strong', autoCount === 2 ? '可自动合成' : '需人工确认位移', {}));
  headline.append(node('span', autoCount === 2
    ? '红蓝两通道都满足“至少两个彼此分开的区域有足够证据”，已应用估计；周期别名仍保留在候选与报告中。'
    : `仅 ${autoCount}/2 个通道达到自动门槛。请从下列仍说得通的位移中点选确认，或在右侧手动填写后应用。`,
    { className: 'decision-sub' }));
  container.append(headline);

  for (const name of ['red', 'blue']) {
    const channel = analysis[name];
    if (!channel) continue;
    const block = node('section', '', { className: `channel-decision decision-${channel.decision}` });
    const title = node('h3', '');
    title.append(node('span', CHANNEL_LABEL[name], { className: `channel-dot channel-${name}` }));
    title.append(document.createTextNode(` ${channel.decision === 'auto' ? '自动' : '人工'} · ${REASON_SHORT[channel.reason] ?? channel.reason}`));
    block.append(title);
    if (channel.estimate) {
      block.append(node('p',
        `应用位移：X ${channel.estimate.dx.toFixed(3)}，Y ${channel.estimate.dy.toFixed(3)}（区域证据 ${channel.counts.decisiveRegions} 个决定性区域 / 共 ${channel.counts.regions} 个区域，周期块 ${channel.counts.periodic} 个）。`,
        { className: 'estimate-line' }));
    } else {
      block.append(node('p', `未给出自动位移（${REASON_SHORT[channel.reason] ?? channel.reason}）。`, { className: 'estimate-line manual' }));
    }
    const chips = node('div', '', { className: 'candidate-chips' });
    for (const candidate of channel.candidates.slice(0, 10)) {
      chips.append(candidateChip(name, candidate, onApplyCandidate));
    }
    block.append(chips);
    const details = node('details', '');
    details.append(node('summary', `候选位移与来源（${channel.candidates.length}）`));
    for (const candidate of channel.candidates.slice(0, 12)) {
      const item = node('div', '', { className: 'candidate-source-item' });
      item.append(node('p', `${ROLE_LABEL[candidate.role] ?? candidate.role}：(${candidate.dx.toFixed(2)}, ${candidate.dy.toFixed(2)})，均分 ${candidate.score.toFixed(3)}，来源区域：${candidate.supportedRegions.join('、') || '—'}`, { className: 'candidate-source-title' }));
      item.append(sourceList(candidate));
      details.append(item);
    }
    block.append(details);
    container.append(block);
  }
}
