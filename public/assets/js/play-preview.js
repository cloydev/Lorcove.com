// /templates/{fun design}: the design plays in its frame with the sample couple. Nothing is sent anywhere.
import { readJson } from './lib/dom.js';
import { start } from './play/mount.js';

const data = readJson('lc-preview'), root = document.getElementById('play');
if (data && root) start(root, data, { mode: 'preview' });
