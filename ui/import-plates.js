import { byId } from './dom.js';
import { reportFailure } from './notice.js';
import { grayFile } from './gray-file.js';

export function importPlates(receive) {
  let generation = 0;
  byId('import').onclick = () => reportFailure(async () => {
    const request = ++generation;
    const names = ['red','green','blue'];
    const files = names.map(name => byId(`${name}-file`).files[0]);
    if (files.some(file => !file)) throw new Error('请分别选择红、绿、蓝三张灰片。');
    const scans = await Promise.all(files.map(grayFile));
    if (request === generation) receive(Object.fromEntries(names.map((name,i) => [name,scans[i]])));
  });
  return () => { generation++; };
}
