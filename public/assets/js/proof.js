// A private proof: the same page guests would get, inside a frame, before anything is published.
import { $, readJson, h, icon } from './lib/dom.js';
import { Scene } from './renderer/scene.js';
import { renderBlocks, applyTheme } from './renderer/content.js';
import { startCountdowns } from './renderer/countdown.js';

const data = readJson('lc-proof');
if (data) {
  const root = $('[data-proof-root]'), stage = $('[data-proof-stage]'); applyTheme(root, data.template, data.draft);
  const scene = new Scene(stage, { template: data.template, draft: data.draft, media: data.media, mode: 'proof' }), cta = h('div.stage-cta', {}, h('button.btn-open', { type: 'button', onclick: () => { cta.remove(); scene.open(); } }, h('i', {}, icon('play', 22)), h('span', { text: 'Play it' }))); stage.append(cta); scene.prepare();
  $('[data-proof-blocks]').replaceChildren(...renderBlocks(data.template, data.draft, data.media, { interactive: false })); startCountdowns(root);
}
