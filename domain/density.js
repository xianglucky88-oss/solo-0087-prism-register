export function pixel(plate, x, y) {
  return plate.values[y * plate.width + x];
}

export function inside(plate, x, y) {
  return x >= 0 && x <= plate.width - 1 && y >= 0 && y <= plate.height - 1;
}
