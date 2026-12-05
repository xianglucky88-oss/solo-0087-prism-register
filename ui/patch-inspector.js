import { node } from './dom.js';
import { inspectPatch, patchRelations } from '../domain/point-check.js';
import { VERDICT_LABEL } from '../domain/patch-evidence.js';

const VERDICT_COLOR = {
  discriminative: '#2f7d5b',
  periodic: '#b06a00',
  weak: '#8a6d1f',
  flat: '#8a8f98',
};

function heatColor(score) {
  if (!Number.isFinite(score)) return '#3a3f47';
  const t = Math.max(0, Math.min(1, (score + 0.2) / 1.2)); // -0.2..1 映射
  // 浅纸色 → 品红/深紫的连续色带
  const r = Math.round(247 - t * (247 - 120));
  const g = Math.round(242 - t * (242 - 52));
  const b = Math.round(234 - t * (234 - 88));
  return `rgb(${r},${g},${b})`;
}

// 在 canvas 上绘制位移相关面：每格一个 (dx,dy) 整数位移，标出峰与周期族。
export function drawPeakMap(canvas, view) {
  const grid = view.scoreGrid;
  if (!grid) {
    canvas.width = canvas.height = 220;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#efe9e2';
    ctx.fillRect(0, 0, 220, 220);
    ctx.fillStyle = '#6b6259';
    ctx.font = '13px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('平坦块没有相关面', 110, 110);
    return;
  }
  const R = grid.radius;
  const span = 2 * R + 1;
  const size = 264;
  const pad = 26;
  const cell = (size - 2 * pad) / span;
  canvas.width = size;
  canvas.height = size + 18;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fbf7f1';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let dy = -R; dy <= R; dy++) {
    for (let dx = -R; dx <= R; dx++) {
      const score = grid.values[(dy + R) * span + (dx + R)];
      const x = pad + (dx + R) * cell;
      const y = pad + (dy + R) * cell;
      ctx.fillStyle = heatColor(score);
      ctx.fillRect(x, y, cell + 0.5, cell + 0.5);
    }
  }
  // 原点十字
  const ox = pad + R * cell + cell / 2;
  const oy = pad + R * cell + cell / 2;
  ctx.strokeStyle = 'rgba(40,30,40,.55)';
  ctx.setLineDash([3, 3]);
  ctx.beginPath(); ctx.moveTo(pad, oy); ctx.lineTo(pad + span * cell, oy); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(ox, pad); ctx.lineTo(ox, pad + span * cell); ctx.stroke();
  ctx.setLineDash([]);

  const aliasKeys = new Set((view.aliases ?? []).map(a => `${a.dx},${a.dy}`));
  const bestKey = view.best ? `${view.best.dx},${view.best.dy}` : null;
  for (const peak of view.peaks ?? []) {
    const cx = pad + (peak.dx + R) * cell + cell / 2;
    const cy = pad + (peak.dy + R) * cell + cell / 2;
    const isBest = `${peak.dx},${peak.dy}` === bestKey;
    const isAlias = aliasKeys.has(`${peak.dx},${peak.dy}`);
    ctx.lineWidth = isBest ? 2.4 : 1.4;
    ctx.strokeStyle = isBest ? VERDICT_COLOR.discriminative : isAlias ? VERDICT_COLOR.periodic : 'rgba(60,50,60,.5)';
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(3, cell * 0.42), 0, Math.PI * 2);
    ctx.stroke();
    if (isBest) {
      ctx.fillStyle = VERDICT_COLOR.discriminative;
      ctx.beginPath(); ctx.arc(cx, cy, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#20161c';
      ctx.font = 'bold 10px system-ui';
      ctx.textAlign = 'left';
      ctx.fillText('B', cx + 5, cy - 4);
    }
  }
  // 坐标刻度
  ctx.fillStyle = '#5c534b';
  ctx.font = '11px system-ui';
  ctx.textAlign = 'center';
  for (const dx of [-R, 0, R]) {
    ctx.fillText(String(dx), pad + (dx + R) * cell + cell / 2, size + 4);
  }
  ctx.textAlign = 'right';
  for (const dy of [-R, 0, R]) {
    ctx.fillText(String(dy), pad - 5, pad + (dy + R) * cell + cell / 2 + 4);
  }
  ctx.textAlign = 'left';
  ctx.fillText('dx →', pad + span * cell - 34, size + 16);
  ctx.save();
  ctx.translate(11, pad + 8);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('dy →', 0, 0);
  ctx.restore();
}

function metaLine(label, value) {
  const p = node('p', '', { className: 'inspector-meta' });
  p.append(node('span', label, { className: 'meta-label' }));
  p.append(document.createTextNode(value));
  return p;
}

export function renderInspectorHint(container) {
  container.replaceChildren();
  container.append(node('p', '点查一个校准块：点击上表行，或点击绿片上的色块标记。这里会显示相关峰图、网点周期与等价位移，并说明该块排除了哪些位移、或对哪些整格位移没有分辨力。', { className: 'hint' }));
}

export function renderInspector(container, analysis, channelName, patchId) {
  const channel = analysis[channelName];
  const view = inspectPatch(channel, patchId);
  const relations = patchRelations(channel, patchId);
  container.replaceChildren();

  const head = node('div', '', { className: 'inspector-head' });
  head.append(node('span', `${channelName === 'red' ? '红片' : '蓝片'} · 块 ${view.patchId} @ (${view.center.x}, ${view.center.y})`, { className: 'inspector-title' }));
  const badge = node('span', VERDICT_LABEL[view.verdict], { className: `badge badge-${view.verdict}` });
  badge.style.color = VERDICT_COLOR[view.verdict];
  badge.style.borderColor = VERDICT_COLOR[view.verdict];
  head.append(badge);
  container.append(head);
  if (view.regionLabel) container.append(node('p', `所属区域：${view.regionLabel}（${view.regionId}）${view.edge ? '；贴窗边/片窗边缘，证据按不足处理' : ''}`, { className: 'inspector-region' }));
  container.append(node('p', view.conclusion, { className: 'inspector-conclusion' }));

  const mapWrap = node('div', '', { className: 'peak-map-wrap' });
  const canvas = node('canvas', '', { id: 'peak-map' });
  mapWrap.append(canvas);
  const legend = node('div', '', { className: 'map-legend' });
  legend.append(node('span', '○ 显著峰', { className: 'legend-dot legend-peak' }));
  legend.append(node('span', '○ 周期等价峰', { className: 'legend-dot legend-alias' }));
  legend.append(node('span', '● B 最佳峰', { className: 'legend-dot legend-best' }));
  mapWrap.append(legend);
  container.append(mapWrap);
  drawPeakMap(canvas, view);

  if (view.period) {
    container.append(metaLine('网点周期：', `向量 (${view.period.dx}, ${view.period.dy})，约 ${view.period.pitch} px/格；重复链 ${view.period.chains.map(c => `${c.members} 峰`).join('、')}。`));
  }
  if (view.best) {
    container.append(metaLine('最佳峰：', `整数 (${view.best.dx}, ${view.best.dy})，亚像素 (${view.best.refinedDx.toFixed(3)}, ${view.best.refinedDy.toFixed(3)})，相关分 ${view.best.score.toFixed(4)}；族外峰差 ${view.margin}。`));
  }
  if (view.aliases.length) {
    const list = node('ul', '', { className: 'alias-list' });
    for (const alias of view.aliases.slice(0, 12)) {
      const li = node('li', `(${alias.dx}, ${alias.dy}) — 相关分 ${alias.score.toFixed(3)}`);
      if (view.best && alias.dx === view.best.dx && alias.dy === view.best.dy) li.className = 'alias-best';
      list.append(li);
    }
    container.append(node('p', '该块保留的位移候选（周期等价峰）：', { className: 'inspector-section-title' }), list);
  }

  if (relations.supports.length || relations.excludes.length) {
    const rel = node('div', '', { className: 'patch-relations' });
    if (relations.supports.length) {
      rel.append(node('p', `全局裁决中支持 ${relations.supports.length} 个候选：`, { className: 'inspector-section-title' }));
      const ul = node('ul', '', { className: 'relation-list' });
      for (const s of relations.supports.slice(0, 8)) {
        ul.append(node('li', `${s.applied ? '✓ 已采用' : '· 候选'} (${s.shift.dx.toFixed(2)}, ${s.shift.dy.toFixed(2)})（${s.sourceRoles.join('/')}）`));
      }
      rel.append(ul);
    }
    if (relations.excludes.length) {
      rel.append(node('p', `该块的相关面回查排除了 ${relations.excludes.length} 个全局候选位移：`, { className: 'inspector-section-title' }));
      const ul = node('ul', '', { className: 'relation-list exclude' });
      for (const e of relations.excludes.slice(0, 8)) {
        ul.append(node('li', `候选 (${e.shift.dx}, ${e.shift.dy}) 处相关分仅 ${e.score}（最佳 ${e.bestScore}，差 ${e.gap}）`));
      }
      rel.append(ul);
    }
    container.append(rel);
  }
}
