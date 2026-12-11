// Native share from a tap, with copy-link fallback. Never claims delivery.
import { toast, copyText } from './ui.js';
import { track } from './api.js';

export async function shareLink({ url, title, text, input }) {
  if (navigator.share) {
    try {
      await navigator.share({ url, title, text });
      track('share_native');
      return 'shared';
    } catch (e) {
      if (e && e.name === 'AbortError') return 'cancelled';
    }
  }
  const ok = await copyText(url, input);
  track('share_copy');
  toast(ok ? 'Link copied' : 'Select the link to copy it', { kind: ok ? 'ok' : 'err' });
  return ok ? 'copied' : 'manual';
}
