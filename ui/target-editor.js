import { byId, node } from './dom.js';
import { CHANNELS, CHANNEL_LABEL } from '../domain/target-relation.js';

const CHANNEL_OPTIONS = value => CHANNELS.map(channel => {
  const option = node('option', CHANNEL_LABEL[channel], { value: channel });
  if (channel === value) option.selected = true;
  return option;
});

function relationRow(relation, onRemove) {
  const row = node('div', '');
  row.className = 'relation-row';
  const brighter = node('select', '');
  brighter.append(...CHANNEL_OPTIONS(relation.brighter));
  const darker = node('select', '');
  darker.append(...CHANNEL_OPTIONS(relation.darker));
  const remove = node('button', '删除关系', { type: 'button' });
  remove.onclick = onRemove;
  row.append(brighter, node('span', '亮于'), darker, remove);
  return row;
}

function targetCard(region, index, onChange, onRemove) {
  const card = node('fieldset', '');
  card.className = 'target-card';
  const legend = node('legend', `靶区 ${index + 1}`);
  card.append(legend);

  const coords = node('div', '');
  coords.className = 'controls';
  const x = node('input', '', { type: 'number', value: region.x });
  const y = node('input', '', { type: 'number', value: region.y });
  const size = node('input', '', { type: 'number', value: region.size, min: 5, max: 64 });
  coords.append(node('label', 'X', { }), x, node('label', 'Y'), y, node('label', '边长'), size);
  card.append(coords);

  const relations = node('div', '');
  relations.className = 'relations';
  const sync = () => onChange({
    x: x.valueAsNumber, y: y.valueAsNumber, size: size.valueAsNumber,
    relations: [...relations.querySelectorAll('.relation-row')].map(row => ({
      brighter: row.querySelector('select').value,
      darker: row.querySelectorAll('select')[1].value,
    })),
  });
  const addRelation = initial => {
    const relation = initial ?? { brighter: 'red', darker: 'green' };
    relations.append(relationRow(relation, event => {
      event.target.closest('.relation-row').remove();
      sync();
    }));
  };
  region.relations.forEach(addRelation);
  card.append(relations);

  const actions = node('div', '');
  actions.className = 'controls';
  const addButton = node('button', '添加色阶关系', { type: 'button' });
  addButton.onclick = () => { addRelation(); sync(); };
  const removeButton = node('button', '删除靶区', { type: 'button' });
  removeButton.onclick = onRemove;
  actions.append(addButton, removeButton);
  card.append(actions);

  [x, y, size].forEach(input => input.onchange = sync);
  return card;
}

// 维护表单中的靶区定义；initial 来自内置样例，操作者可增删改。
export function targetEditor(initial) {
  const host = byId('targets');
  let regions = initial.map(region => ({
    x: region.x, y: region.y, size: region.size,
    relations: region.relations.map(relation => ({ ...relation })),
  }));

  function render() {
    host.replaceChildren();
    regions.forEach((region, index) => {
      host.append(targetCard(region, index,
        updated => { regions[index] = updated; },
        () => { regions.splice(index, 1); render(); }));
    });
  }
  byId('add-target').onclick = () => {
    regions.push({ x: 64, y: 50, size: 13, relations: [{ brighter: 'red', darker: 'green' }] });
    render();
  };
  render();
  return {
    read: () => regions.map(region => ({
      x: region.x, y: region.y, size: region.size,
      relations: region.relations.map(relation => ({ ...relation })),
    })),
    reset(next) {
      regions = next.map(region => ({
        x: region.x, y: region.y, size: region.size,
        relations: region.relations.map(relation => ({ ...relation })),
      }));
      render();
    },
  };
}
