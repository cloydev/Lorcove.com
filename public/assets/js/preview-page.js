// /templates/{slug}: the preview as a page of its own. Back returns to where the visitor came from.
import { readJson, at } from './lib/dom.js';
import { Preview } from './preview.js';

const data = readJson('lc-preview'), root = document.getElementById('preview-root');
if (data && root) {
  root.replaceChildren();
  new Preview({ id: data.template.id, page: true, title: data.template.name, onClose: () => { if (document.referrer && new URL(document.referrer).origin === location.origin && history.length > 1) history.back(); else location.href = at('/templates'); } }).mount(root);
}
