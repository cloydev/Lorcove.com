// All plans in one dialog: what you have, what you tapped, and one next step. Planned prices only: nothing can charge.
import { h, icon } from './lib/dom.js';
import { api, track } from './lib/api.js';
import { openDialog, busy } from './lib/ui.js';

const RANK = { free: 0, premium: 1, studio: 2 };
const NAME = { free: 'Free', premium: 'Premium', studio: 'Studio' };

/** What the person tapped → headline and one sentence. Keys are the reasons the server sends back with a refusal. */
function say(reason, needed, free) {
  const steps = free && free.steps ? free.steps : 3;
  const known = {
    'field:recipient': ['Write who it is for', 'Premium adds “To”, so your greeting can open with their name. It is optional: leave it empty to greet everyone.'],
    unlock: ['Upload without ads', `On Free each photo or video unlocks after ${steps === 1 ? 'one short page' : steps + ' short pages'} with ads. Premium uploads straight away and keeps a library of your own.`],
    'uploads:photos': ['Upload without ads', `On Free each photo unlocks after ${steps === 1 ? 'one short page' : steps + ' short pages'} with ads. Premium uploads straight away and keeps a photo library.`],
    'uploads:video': ['Upload without ads', `On Free each video unlocks after ${steps === 1 ? 'one short page' : steps + ' short pages'} with ads. Premium uploads straight away.`],
    music: ['Choose the music', 'Premium lets you pick another track, set the volume or add your own song.'],
    volume: ['Choose the music', 'Premium lets you pick another track, set the volume or add your own song.'],
    library: ['Use the full library', 'Premium opens every photo, clip and track in the Lorcove library.'],
    drafts: ['Save it for later', 'Premium keeps drafts in My studio, on every device.'],
    colors: ['Choose the colors', 'Premium changes the colors of the page and of the paper itself.'],
    typography: ['Change the lettering', 'Premium opens more lettering styles.'],
    layout: ['Adjust the layout', 'Premium changes text size, position and the order of sections.'],
    timing: ['Change the opening speed', 'Premium sets how fast the opening plays.'],
    story: ['Change how it opens', 'Premium changes the 3D scene your video plays in, the paper, how every page opens, and what drifts and flies there.'],
    'sections:reel': ['Add the photo & video reel', 'Premium plays your photos and videos as a reel at the end of your Fun page.'],
    rsvp: ['Collect RSVPs', 'Premium asks your guests if they are coming. Only you see the answers.'],
    layers: ['Change the art', 'Premium shows or hides parts of the art.'],
    link: ['Choose your own link', 'On Free, your link is your name with a random ending. Premium lets you write it yourself.'],
    expired: ['Pick up where you left off', 'This draft uses features of a plan that ended. Your published link stays live.'],
  };
  const studioKnown = {
    variant: ['Wear a Studio look', 'Every look of every design is part of Studio.'],
    effects: ['Add a Studio effect', 'Candlelight, balloons, sparklers and the midnight finale are part of Studio.'],
    rsvp_export: ['Download your RSVPs', 'The guest list as a spreadsheet is part of Studio.'],
  };
  const base = String(reason || '');
  const kind = base.split(':')[0];
  if (/countdown$/i.test(base)) return ['Count down to your moment', 'Premium counts down to any date and time you choose.'];
  if (known[base]) return known[base];
  if (needed === 'studio') return studioKnown[kind] || studioKnown[base] || ['Unlock Studio', 'This is part of Studio.'];
  if (known[kind]) return known[kind];
  if (kind === 'field') return ['Make every word yours', 'Premium edits all the wording and sections, not only the names.'];
  if (['sections', 'decor', 'effects', 'variant', 'theme'].includes(kind)) return ['Change the design', 'On Free the design stays as you see it. Premium changes colors, art, sections and effects.'];
  if (kind === 'uploads') return ['Add more of your own', 'Premium gives you a library for photos, video and music.'];
  return ['All plans', 'Start free. Move up when you want more.'];
}

const money = (c) => '$' + (c / 100).toFixed(2);

function price(tier, plans) {
  if (tier === 'free') return h('div.pl-price', {}, h('b', { text: '$0' }), h('small', { text: 'for good' }));
  const week = plans.find((p) => p.tier === tier && p.interval === 'week');
  const month = plans.find((p) => p.tier === tier && p.interval === 'month');
  if (!week || week.price == null) return h('div.pl-price', {}, h('b', { text: 'Soon' }), h('small', { text: 'price to be announced' }));
  return h('div.pl-price', {}, h('b', { text: money(week.price) }), h('small', { text: 'a week' }),
    month && month.price != null ? h('span', { text: `or ${money(month.price)} a month${month.intro ? `, first month ${money(month.intro)}` : ''}` }) : null);
}

function cell(v) {
  if (v === true) return h('td.y', {}, icon('check', 18), h('span.sr-only', { text: 'Included' }));
  if (v === false) return h('td.n', {}, h('span', { 'aria-hidden': 'true', text: '–' }), h('span.sr-only', { text: 'Not included' }));
  return h('td.y', { text: v });
}

export function openPlans({ reason, needed = 'premium', access, plans, compare = [], urls, onAccess }) {
  track('upgrade_view', reason || '');
  const mine = access.tier || 'free';
  // The plan that has what was tapped; opened from "See all plans" (no reason), Studio is the one we recommend.
  const want = ['account', 'email'].includes(needed) ? 'free' : (needed === 'studio' || !reason ? 'studio' : 'premium');
  const next = encodeURIComponent(location.pathname + location.search);
  const err = h('p.err', { role: 'alert', hidden: true });
  const flag = reason ? 'Has what you picked' : 'Recommended';
  let d;

  const run = async (btn, label, fn) => { err.hidden = true; busy(btn, true, label); try { await fn(); } catch (e) { busy(btn, false); err.textContent = e.message; err.hidden = false; err.scrollIntoView({ block: 'nearest' }); } };
  const strong = (tier) => (tier === want ? '' : '.secondary'); // one strong button: the plan that has what was tapped
  const signUp = (tier, label) => [h('a.btn.block' + strong(tier), { href: urls.signup + '?next=' + next }, label), tier === want ? h('a.pl-link', { href: urls.signin + '?next=' + next, text: 'I already have an account' }) : null];
  const confirmEmail = (tier) => {
    const b = h('button.btn.block' + strong(tier), { type: 'button' }, 'Send the confirmation email');
    b.addEventListener('click', () => run(b, 'Sending…', async () => { await api('/verify/resend', { method: 'POST', body: {} }); busy(b, false); b.textContent = 'Email sent. Open it, then come back.'; b.disabled = true; }));
    return [b];
  };
  const ask = (tier) => {
    const b = h('button.btn.block' + strong(tier), { type: 'button' }, `Ask for ${NAME[tier]}`);
    b.addEventListener('click', () => run(b, 'Sending…', async () => {
      const r = await api('/api/access-requests', { method: 'POST', body: { planId: tier + '-monthly', message: '' } });
      busy(b, false); b.disabled = true; b.textContent = r.duplicate ? 'Already requested' : 'Request sent';
      b.after(h('p.pl-fine', { text: 'Our team will email you. Your work stays as it is.' }));
    }));
    return [b, h('p.pl-fine', { text: 'By request during the beta.' })];
  };

  /** The one sensible step for each plan, given who is asking. */
  const action = (tier) => {
    if (tier === mine && access.signedIn && needed !== 'email') return [h('p.pl-mine', {}, icon('check', 18), tier === 'free' ? 'You are on this plan' : `Active${access.endsAt ? ' until ' + new Date(access.endsAt).toLocaleDateString() : ''}`)];
    if (tier === 'free') {
      if (!access.signedIn) return signUp('free', 'Create a free account');
      if (needed === 'email') return confirmEmail('free');
      return [h('p.pl-mine', {}, icon('check', 18), 'Included')];
    }
    if (RANK[mine] > RANK[tier]) return [h('p.pl-mine', {}, icon('check', 18), 'Included in your plan')];
    if (!access.signedIn) return tier === want ? signUp(tier, 'Create a free account') : [h('p.pl-fine', { text: `Create a free account first, then ask for ${NAME[tier]}.` })];
    return ask(tier);
  };

  const card = (tier) => {
    const p = plans.find((x) => x.tier === tier) || { highlights: [] };
    return h('article.pl-card' + (tier === want ? '.want' : '') + (tier === mine ? '.mine' : ''), { 'data-tier': tier },
      tier === mine && access.signedIn ? h('span.pl-flag.soft', { text: 'Your plan' }) : (tier === want && want !== 'free' && flag ? h('span.pl-flag', { text: flag }) : null),
      h('h3', { text: NAME[tier] }), price(tier, plans),
      h('ul', {}, ...p.highlights.map((x) => h('li', {}, icon('check', 16), h('span', { text: x })))),
      h('div.pl-do', {}, ...action(tier)));
  };

  const [title, lead] = say(reason, needed, access.free);
  d = openDialog({
    title, xwide: true, className: 'plans-dlg',
    body: h('div', {},
      h('p.pl-lead', { text: lead }), err,
      h('div.pl-cards', {}, card('free'), card('premium'), card('studio')),
      h('p.pl-note', {}, icon('alert', 16), 'Planned prices. Paid plans open later; nothing in this beta charges you.'),
      compare.length ? h('details.pl-compare', { open: matchMedia('(min-width: 900px)').matches },
        h('summary', {}, 'Compare everything', icon('chevron', 18)),
        h('table.compare', {}, h('thead', {}, h('tr', {}, h('th', { scope: 'col', text: 'What you get' }), ...['Free', 'Premium', 'Studio'].map((n) => h('th', { scope: 'col', text: n })))),
          h('tbody', {}, ...compare.map(([label, ...v]) => h('tr', {}, h('th', { scope: 'row', text: label }), ...v.map(cell)))))) : null),
    footer: [h('button.btn.secondary', { type: 'button', onclick: () => d.close('later') }, mine === 'free' ? 'Keep going on Free' : 'Close')],
    initialFocus: '.pl-card.want .btn, .pl-card.want a, footer .btn',
  });
  return d;
}
