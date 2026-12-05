import { plate } from './plate.js';

const WIDTH = 128;
const HEIGHT = 100;

// 四个当年色靶在公共画面中的位置与边长。
export const SCENE_REGIONS = [
  { x: 24, y: 22, size: 13 },
  { x: 100, y: 24, size: 13 },
  { x: 26, y: 76, size: 13 },
  { x: 98, y: 76, size: 13 },
];

// 每个靶区各通道的设计灰阶（亮→暗），差距足够大，不受增益偏置翻转。
const PATCH_LEVELS = [
  { red: .78, green: .46, blue: .2 },
  { red: .24, green: .72, blue: .42 },
  { red: .3, green: .22, blue: .7 },
  { red: .62, green: .34, blue: .5 },
];

function inRegion(x, y, region) {
  const half = Math.floor(region.size / 2);
  return Math.abs(x - region.x) <= half && Math.abs(y - region.y) <= half;
}

function texture(x, y) {
  return .1 * Math.sin(x * .41 + y * .18) * Math.cos(y * .37 - x * .31)
    + .07 * Math.sin(x * .12 - y * .22);
}

function scan(channel, dx, dy, gain, bias) {
  const values = new Float32Array(WIDTH * HEIGHT);
  for (let i = 0; i < values.length; i++) {
    const x = i % WIDTH;
    const y = Math.floor(i / WIDTH);
    // 坐标平移到该分色片的原始画面坐标，保证三片共享同一纹理与靶区布局。
    const sx = x - dx;
    const sy = y - dy;
    let level = .28 + texture(sx, sy);
    SCENE_REGIONS.forEach((region, index) => {
      if (inRegion(sx, sy, region)) level = PATCH_LEVELS[index][channel];
    });
    values[i] = Math.max(0, Math.min(1, level * gain + bias));
  }
  return plate(WIDTH, HEIGHT, values);
}

// 返回三张匿名灰片，键名刻意打乱（a/c/b），不暴露红绿蓝身份。
// 真相仅用于演示断言，领域计算不读取 truth。
export function anonymousScans() {
  const red = scan('red', 4, -3, 1.11, .045);
  const green = scan('green', 0, 0, 1, 0);
  const blue = scan('blue', -3, 2, .86, .07);
  return {
    a: green,
    b: red,
    c: blue,
    truth: { red: 'b', green: 'a', blue: 'c' },
  };
}

const orderOf = levels => Object.entries(levels)
  .sort((left, right) => right[1] - left[1])
  .map(([channel]) => channel);

// 由靶区设计灰阶推出操作者应录入的“更亮/更暗”关系（每靶两条即可定序）。
export function sceneRelations() {
  return SCENE_REGIONS.map((region, index) => {
    const [brightest, middle, darkest] = orderOf(PATCH_LEVELS[index]);
    return {
      x: region.x,
      y: region.y,
      size: region.size,
      relations: [
        { brighter: brightest, darker: middle },
        { brighter: middle, darker: darkest },
      ],
    };
  });
}

// 歧义场景：四个靶区都只证明“红通道最亮”，不区分绿蓝次序。
// 此时交换绿、蓝两张匿名灰片会同时满足全部关系，必须把两个候选都留给操作者确认。
const RED_DOMINANT_LEVELS = [
  { red: .82, green: .42, blue: .3 },
  { red: .74, green: .36, blue: .48 },
  { red: .68, green: .28, blue: .34 },
  { red: .79, green: .4, blue: .24 },
];

function ambiguousScan(channel, dx, dy, gain, bias) {
  const values = new Float32Array(WIDTH * HEIGHT);
  for (let i = 0; i < values.length; i++) {
    const x = i % WIDTH;
    const y = Math.floor(i / WIDTH);
    const sx = x - dx;
    const sy = y - dy;
    let level = .28 + texture(sx, sy);
    SCENE_REGIONS.forEach((region, index) => {
      if (inRegion(sx, sy, region)) level = RED_DOMINANT_LEVELS[index][channel];
    });
    values[i] = Math.max(0, Math.min(1, level * gain + bias));
  }
  return plate(WIDTH, HEIGHT, values);
}

export function ambiguousScans() {
  const red = ambiguousScan('red', 4, -3, 1.11, .045);
  const green = ambiguousScan('green', 0, 0, 1, 0);
  const blue = ambiguousScan('blue', -3, 2, .86, .07);
  return { a: green, b: red, c: blue, truth: { red: 'b', green: 'a', blue: 'c' } };
}

export function ambiguousRelations() {
  return SCENE_REGIONS.map(region => ({
    x: region.x,
    y: region.y,
    size: region.size,
    relations: [
      { brighter: 'red', darker: 'green' },
      { brighter: 'red', darker: 'blue' },
    ],
  }));
}
