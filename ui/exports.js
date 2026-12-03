import { byId } from './dom.js';
import { download } from './download.js';

export function attachExports(report) {
  byId('save').onclick = () => byId('preview').toBlob(async blob => {
    if (blob) download('prism-restored.png',await blob.arrayBuffer(),'image/png');
  });
  byId('report').onclick = () => download('prism-registration.json',JSON.stringify(report(),null,2),'application/json');
}
