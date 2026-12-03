export function grayRgba(plate) {
  const rgba = new Uint8ClampedArray(plate.values.length * 4);
  for (let i = 0; i < plate.values.length; i++) {
    const byte = 255 * plate.values[i];
    rgba.set([byte,byte,byte,255],4*i);
  }
  return rgba;
}
