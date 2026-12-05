import { VERDICT_LABEL } from '../domain/patch-evidence.js';

const VERDICT_COLOR = {
  discriminative: '#1f7a55',
  periodic: '#b06a00',
  weak: '#8a6d1f',
  flat: '#8a8f98',
};

// 计算 object-fit: contain 下，片图像素到 canvas 元素盒 CSS 像素的映射。
export function containTransform(canvasRect, plateWidth, plateHeight) {
  const scale = Math.min(canvasRect.width / plateWidth, canvasRect.height / plateHeight);
  const width = plateWidth * scale;
  const height = plateHeight * scale;
  return {
    scale,
    offsetX: (canvasRect.width - width) / 2,
    offsetY: (canvasRect.height - height) / 2,
    width, height,
  };
}

function plateToClient(t, x, y) {
  return { x: t.offsetX + x * t.scale, y: t.offsetY + y * t.scale };
}

// 在绿片上绘制当前通道的校准块标记；标记颜色对应点查判定。
export function drawMarkers(overlay, greenCanvas, plate, channel, selectedPatchId) {
  if (!overlay || !greenCanvas || !plate || !channel) return;
  const rect = greenCanvas.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  overlay.width = Math.round(rect.width * dpr);
  overlay.height = Math.round(rect.height * dpr);
  overlay.style.width = `${rect.width}px`;
  overlay.style.height = `${rect.height}px`;
  const ctx = overlay.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, rect.width, rect.height);
  const t = containTransform(rect, plate.width, plate.height);
  for (const ev of channel.patches) {
    const half = (ev.patch.size ?? 13) / 2;
    const a = plateToClient(t, ev.patch.x - half, ev.patch.y - half);
    const b = plateToClient(t, ev.patch.x + half, ev.patch.y + half);
    const color = VERDICT_COLOR[ev.verdict] ?? '#555';
    const selected = ev.id === selectedPatchId;
    ctx.lineWidth = selected ? 2.6 : 1.3;
    ctx.strokeStyle = color;
    ctx.globalAlpha = ev.verdict === 'flat' ? 0.55 : 0.95;
    ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
    const center = plateToClient(t, ev.patch.x, ev.patch.y);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(center.x, center.y, selected ? 3.4 : 2.2, 0, Math.PI * 2);
    ctx.fill();
    if (selected) {
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#20161c';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(center.x, center.y, 6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

// 把点击位置反算到片坐标，找最近的校准块。
export function pickMarker(event, greenCanvas, plate, channel) {
  const rect = greenCanvas.getBoundingClientRect();
  const t = containTransform(rect, plate.width, plate.height);
  const px = (event.clientX - rect.left - t.offsetX) / t.scale;
  const py = (event.clientY - rect.top - t.offsetY) / t.scale;
  let best = null;
  let bestDist = Infinity;
  for (const ev of channel.patches) {
    const d = Math.hypot(ev.patch.x - px, ev.patch.y - py);
    const reach = Math.max(9, (ev.patch.size ?? 13) * 0.75);
    if (d <= reach && d < bestDist) { best = ev; bestDist = d; }
  }
  return best ? { patchId: best.id, channel: channel.name, distance: bestDist, verdict: best.verdict } : null;
}

// 绑定覆盖层点击与尺寸变化重绘。state: { plate(), channelName(), selectedId() }
export function createMarkerLayer(overlay, greenCanvas, state, onPick) {
  const redraw = () => {
    const plate = state.plate();
    const analysis = state.analysis();
    const channelName = state.channelName();
    if (!plate || !analysis) return;
    drawMarkers(overlay, greenCanvas, plate, analysis[channelName], state.selectedId());
  };
  overlay.addEventListener('click', event => {
    event.preventDefault(); // 阻止 label 把点击转给文件选择框
    event.stopPropagation();
    const plate = state.plate();
    const analysis = state.analysis();
    const channelName = state.channelName();
    if (!plate || !analysis) return;
    const hit = pickMarker(event, greenCanvas, plate, analysis[channelName]);
    if (hit) onPick(hit.channel, hit.patchId);
  });
  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(() => redraw());
    observer.observe(greenCanvas);
  }
  window.addEventListener('resize', redraw);
  return { redraw };
}

export { VERDICT_LABEL };
