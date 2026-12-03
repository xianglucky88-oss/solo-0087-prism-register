export function normalized(values) {
  const mean = values.reduce((sum,x) => sum + x,0) / values.length;
  const centered = values.map(value => value - mean);
  const norm = Math.sqrt(centered.reduce((sum,x) => sum + x*x,0));
  if (norm / Math.sqrt(values.length) < .016) return null;
  return centered.map(value => value / norm);
}
