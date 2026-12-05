import { byId } from './dom.js';
import { download } from './download.js';

export function attachExports(report) {
  byId('save').onclick = () => {
    if (byId('save').disabled) return;
    byId('preview').toBlob(async blob => {
      if (blob) download('prism-restored.png', await blob.arrayBuffer(), 'image/png');
    });
  };
  byId('report').onclick = () => {
    if (byId('report').disabled) return;
    download('prism-identification.json', JSON.stringify(report(), null, 2), 'application/json');
  };
}
