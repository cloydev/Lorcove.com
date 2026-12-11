// Pricing: access requests (no payment path exists, and no free trial).
import { $$, on } from './lib/dom.js';
import { api } from './lib/api.js';
import { toast, busy } from './lib/ui.js';

$$('[data-request-access]').forEach((req) => on(req, 'click', async () => {
  busy(req, true, 'Sending…');
  try { const r = await api('/api/access-requests', { method: 'POST', body: { planId: req.dataset.requestAccess || 'premium-monthly' } }); busy(req, false); req.textContent = r.duplicate ? 'Request already sent' : 'Request sent'; req.disabled = true; }
  catch (e) { busy(req, false); toast(e.message, { kind: 'err' }); }
}));
