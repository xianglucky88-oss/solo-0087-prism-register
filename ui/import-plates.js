import { byId } from './dom.js';
import { reportFailure } from './notice.js';
import { grayFile } from './gray-file.js';

// 三个槽位只是匿名灰片，键名 a/b/c 不携带红绿蓝含义。
export const SCAN_IDS = ['a', 'b', 'c'];

export function importScans(receive) {
  let generation = 0;
  byId('import').onclick = () => reportFailure(async () => {
    const request = ++generation;
    const files = SCAN_IDS.map(id => byId(`scan-${id}-file`).files[0]);
    if (files.some(file => !file)) throw new Error('请为甲、乙、丙三个槽位分别选择一张灰片。');
    const scans = await Promise.all(files.map(grayFile));
    if (request === generation) receive(Object.fromEntries(SCAN_IDS.map((id, i) => [id, scans[i]])));
  });
  return () => { generation++; };
}
