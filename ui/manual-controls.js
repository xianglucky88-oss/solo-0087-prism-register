import { byId } from './dom.js';

export function readManual() {
  const pair = name => ({ dx:byId(`${name}-x`).valueAsNumber, dy:byId(`${name}-y`).valueAsNumber });
  return { red:pair('red'),blue:pair('blue') };
}

export function showOffsets(offsets) {
  for (const name of ['red','blue']) {
    byId(`${name}-x`).value = Number(offsets[name].dx.toFixed(3));
    byId(`${name}-y`).value = Number(offsets[name].dy.toFixed(3));
  }
}
