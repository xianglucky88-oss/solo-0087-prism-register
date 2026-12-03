import { luma } from '../domain/luma.js';

export async function grayFile(file) {
  if (!['image/png','image/jpeg'].includes(file.type) || file.size>4_000_000) throw new Error('请选用 4 MB 以内的 PNG 或 JPEG。');
  const image = await createImageBitmap(file);
  try {
    if (![image.width,image.height].every(value => value>=32 && value<=512)) throw new Error('灰片每边须为 32–512 像素。');
    const canvas = Object.assign(document.createElement('canvas'),{width:image.width,height:image.height});
    const ctx=canvas.getContext('2d');
    ctx.drawImage(image,0,0);
    return luma(image.width,image.height,ctx.getImageData(0,0,image.width,image.height).data);
  } finally { image.close(); }
}
