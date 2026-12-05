import { byId } from './dom.js';
import { grayRgba } from '../domain/preview-plate.js';
import { paint } from './paint.js';
import { SCAN_IDS } from './import-plates.js';

export function showScans(scans) {
  for (const id of SCAN_IDS) {
    paint(byId(`scan-${id}`), scans[id].width, scans[id].height, grayRgba(scans[id]));
  }
}
