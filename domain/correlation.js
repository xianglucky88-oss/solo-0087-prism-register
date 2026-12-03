export function correlation(left, right) {
  if (!left || !right) return -1;
  return left.reduce((sum, value, i) => sum + value * right[i], 0);
}
