// 极简 DOM 桩：仅实现 ui/ 模块实际用到的浏览器 API，用于在 Node 下跑通编排逻辑。
class El {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.dataset = {};
    this.style = {};
    this._attributes = {};
    this.disabled = false;
    this.value = '';
    this.selected = false;
    this.files = [];
    this.checked = false;
    this.width = 0;
    this.height = 0;
    this.onclick = null;
    this.onchange = null;
    this.textContent = '';
  }
  get valueAsNumber() { return this.value === '' ? NaN : Number(this.value); }
  get selectedOptions() { return this.children.filter(o => o.selected); }
  append(...kids) {
    for (const kid of kids) {
      this.children.push(kid);
      if (this.tag === 'select' && kid.tag === 'option' && kid.selected) this.value = kid._attributes.value ?? kid.value;
    }
    return undefined;
  }
  replaceChildren(...kids) { this.children = [...kids]; }
  closest() { return this; }
  querySelector(sel) { return this._all(sel)[0]; }
  querySelectorAll(sel) { return this._all(sel); }
  _all() {
    const out = [];
    const walk = node => {
      for (const child of node.children) {
        if (child.tag === 'select' || child.tag === 'input') out.push(child);
        walk(child);
      }
    };
    walk(this);
    return out;
  }
  getContext() {
    return {
      clearRect() {}, putImageData() {}, drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(4) }),
    };
  }
  toBlob(cb) { cb({ arrayBuffer: async () => new ArrayBuffer(0) }); }
  setAttribute(k, v) { this._attributes[k] = v; }
  click() { this._clicked = true; }
}
const registry = new Map();
const known = ['scan-a','scan-b','scan-c','scan-a-file','scan-b-file','scan-c-file','import','demo','demo-ambiguous',
  'preview','notice','save','report','crop','trace-x','trace-y','trace','trace-output','radius','identify',
  'targets','add-target','candidates','patches','red-x','red-y','blue-x','blue-y','manual'];
for (const id of known) registry.set(id, new El(id.includes('file') ? 'input' : 'div'));
const inputs = ['radius','trace-x','trace-y','red-x','red-y','blue-x','blue-y'];
for (const id of inputs) registry.get(id).value = id === 'radius' ? '7' : '';
registry.get('crop').checked = true;
globalThis.document = {
  getElementById: id => {
    if (!registry.has(id)) registry.set(id, new El('div'));
    return registry.get(id);
  },
  createElement: tag => new El(tag),
};
globalThis.ImageData = class { constructor(data, w, h) { this.data = data; this.width = w; this.height = h; } };
globalThis.__pngExported = false;
globalThis.URL = {
  createObjectURL: () => { globalThis.__pngExported = true; return 'blob:stub'; },
  revokeObjectURL() {},
};
globalThis.Blob = class { constructor(parts, opts) { this.parts = parts; this.type = opts?.type; } };
globalThis.document.createElement = tag => new El(tag);

await import('../ui/app.js');

const fire = id => registry.get(id).onclick?.();
const notice = () => registry.get('notice').textContent;
const candidateRows = () => registry.get('candidates').children.filter(c => c.tag === 'div');
const findButton = card => card.children.find(c => c.tag === 'button');

console.log('1. 初始载入后 notice:', notice());
console.log('   save disabled =', registry.get('save').disabled, '(应为 true，未确认前禁止导出)');

fire('identify');
console.log('2. 归色(唯一解) notice:', notice());
let eligible = candidateRows().filter(c => c.className.includes('eligible'));
console.log('   候选卡片数 =', candidateRows().length, '合格 =', eligible.length);
console.log('   此时 save disabled =', registry.get('save').disabled, '(仍应 true)');

// 模拟操作者确认唯一候选
findButton(eligible[0]).onclick();
console.log('3. 确认后 notice:', notice());
console.log('   save disabled =', registry.get('save').disabled, '(应 false)');
console.log('   preview 尺寸 =', registry.get('preview').width, 'x', registry.get('preview').height);

// 回查
registry.get('trace-x').value = 40;
registry.get('trace-y').value = 40;
fire('trace');
console.log('4. 回查有效点:\n' + registry.get('trace-output').textContent);
registry.get('trace-x').value = 0;
registry.get('trace-y').value = 0;
fire('trace');
console.log('5. 回查边缘点:\n' + registry.get('trace-output').textContent.split('\n')[0]);

// 歧义样片
fire('demo-ambiguous');
fire('identify');
console.log('6. 歧义 notice:', notice());
eligible = candidateRows().filter(c => c.className.includes('eligible'));
console.log('   合格候选数 =', eligible.length, '(应为 2)');
console.log('   save disabled =', registry.get('save').disabled, '(应 true，多解未确认禁止着色)');
// 确认第二个候选
findButton(eligible[1]).onclick();
console.log('7. 确认歧义中第二个后 notice:', notice());
console.log('   save disabled =', registry.get('save').disabled, '(应 false)');

// 导出报告：确认内容指回实际三张灰片
fire('demo');
fire('identify');
findButton(candidateRows().filter(c => c.className.includes('eligible'))[0]).onclick();
let exported = null;
globalThis.Blob = class { constructor(parts, opts) { exported = { text: parts.join(''), type: opts?.type }; } };
fire('report');
const report = JSON.parse(exported.text);
console.log('8. 导出报告 kind =', report.kind, '候选数 =', report.candidates.length,
  'outcome =', report.outcome);
console.log('   confirmed.assignment =', JSON.stringify(report.confirmed.assignment));
console.log('   sources =', JSON.stringify(report.confirmed.sources));
console.log('   首靶 checks =', JSON.stringify(report.candidates.find(c => c.status === 'eligible').targets[0].checks));
// PNG 导出不报错
globalThis.__pngExported = false;
fire('save');
await new Promise(resolve => setTimeout(resolve, 10));
console.log('9. PNG 导出触发 =', globalThis.__pngExported);
// 手动位移在未确认时被拒
const fresh = (() => { fire('demo-ambiguous'); return registry.get('save').disabled; })();
console.log('10. 重新载入后未确认 save disabled =', fresh, '(应 true)');

// 手动微调位移：回查坐标与报告应反映新位移
fire('demo');
fire('identify');
findButton(candidateRows().filter(c => c.className.includes('eligible'))[0]).onclick();
registry.get('red-x').value = 4.5;
registry.get('red-y').value = -3;
registry.get('blue-x').value = -3;
registry.get('blue-y').value = 2;
fire('manual');
registry.get('trace-x').value = 40;
registry.get('trace-y').value = 40;
fire('trace');
const redLine = registry.get('trace-output').textContent.split('\n').find(l => l.startsWith('红'));
console.log('11. 手动位移后回查红通道:', redLine);
let manualReport = null;
globalThis.Blob = class { constructor(parts) { manualReport = parts.join(''); } };
fire('report');
const parsed = JSON.parse(manualReport);
console.log('    报告 applied offsets 红 dx =', parsed.confirmed.offsets.red.dx,
  '| auto dx =', parsed.confirmed.autoOffsets.red.dx, '| mode =', parsed.mode);
