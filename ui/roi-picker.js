import { paint } from './paint.js';
import { grayRgba } from '../domain/preview-plate.js';
import { clampRoi } from '../domain/roi.js';

const NAMES = ['red', 'green', 'blue'];

// 在每片预览画布上拖框圈选有效区；坐标换算回图像像素并夹取到画幅内。
export function attachRoiPickers(platesRef, roisRef, onChange) {
  const drag = new Map();

  function draw(name) {
    const plate = platesRef();
    if (!plate) return;
    const canvas = document.getElementById(name);
    paint(canvas, plate.width, plate.height, grayRgba(plate));
    const ctx = canvas.getContext('2d');
    const roi = roisRef()[name];
    ctx.save();
    ctx.fillStyle = 'rgba(8, 10, 16, .62)';
    ctx.fillRect(0, 0, plate.width, roi.y);
    ctx.fillRect(0, roi.y + roi.height, plate.width, plate.height - roi.y - roi.height);
    ctx.fillRect(0, roi.y, roi.x, roi.height);
    ctx.fillRect(roi.x + roi.width, roi.y, plate.width - roi.x - roi.width, roi.height);
    ctx.strokeStyle = name === 'red' ? '#ff8fa3' : name === 'green' ? '#8ff0bd' : '#8fc4ff';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(roi.x + .5, roi.y + .5, roi.width - 1, roi.height - 1);
    const active = drag.get(name);
    if (active) {
      ctx.strokeStyle = '#ffd166';
      ctx.setLineDash([3, 2]);
      ctx.strokeRect(active.x0 + .5, active.y0 + .5, active.x1 - active.x0, active.y1 - active.y0);
      ctx.setLineDash([]);
    }
    ctx.restore();
    const state = document.getElementById(`${name}-roi`);
    if (state) state.textContent = `有效区 x${roi.x} y${roi.y} · ${roi.width}×${roi.height}`;
  }

  function pointFromEvent(canvas, event, plate) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.round((event.clientX - rect.left) / rect.width * plate.width),
      y: Math.round((event.clientY - rect.top) / rect.height * plate.height),
    };
  }

  for (const name of NAMES) {
    const canvas = document.getElementById(name);
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', event => {
      const plate = platesRef();
      if (!plate) return;
      event.preventDefault();
      canvas.setPointerCapture(event.pointerId);
      const point = pointFromEvent(canvas, event, plate);
      drag.set(name, { x0: point.x, y0: point.y, x1: point.x, y1: point.y });
      draw(name);
    });
    canvas.addEventListener('pointermove', event => {
      const active = drag.get(name);
      const plate = platesRef();
      if (!active || !plate) return;
      const point = pointFromEvent(canvas, event, plate);
      active.x1 = point.x;
      active.y1 = point.y;
      draw(name);
    });
    const finish = event => {
      const active = drag.get(name);
      const plate = platesRef();
      if (!active || !plate) return;
      drag.delete(name);
      const x = Math.min(active.x0, active.x1);
      const y = Math.min(active.y0, active.y1);
      const width = Math.abs(active.x1 - active.x0) + 1;
      const height = Math.abs(active.y1 - active.y0) + 1;
      if (width >= 4 && height >= 4) {
        onChange(name, clampRoi({ x, y, width, height }, plate.width, plate.height));
      } else {
        draw(name);
      }
    };
    canvas.addEventListener('pointerup', finish);
    canvas.addEventListener('pointercancel', finish);
  }

  document.querySelectorAll('[data-reset]').forEach(button => {
    button.addEventListener('click', () => {
      const name = button.dataset.reset;
      const plate = platesRef();
      if (!plate) return;
      onChange(name, { x: 0, y: 0, width: plate.width, height: plate.height });
    });
  });

  return { draw: () => NAMES.forEach(draw), drawOne: draw };
}
