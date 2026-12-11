// Older phones (iPhones that stopped at iOS 15, Android web views that were never updated) do not know container units
// (cqw, cqh) or the new screen-height units (svh, dvh): the browser drops every rule that uses them and a design falls apart.
// Lorcove's pages are sized in those units because they follow the card, not the window, and on a phone the card IS the
// screen. So here each stylesheet that uses them is read again, written with units this browser knows (12cqw → 12vw,
// 100svh → 100vh), and put in its place, in the same order, so every rule keeps its rank. Modern browsers skip all of this.
// Also: the few newer functions the page scripts call. Plain old JavaScript on purpose: it has to run on those browsers.
(function () {
  var S = window.CSS && CSS.supports ? function (p, v) { try { return CSS.supports(p, v); } catch (e) { return false; } } : function () { return false; };

  // scripts: structuredClone (renderer/story.js), Array.prototype.at, Object.hasOwn
  if (typeof window.structuredClone !== 'function') window.structuredClone = function (v) { return v === undefined ? v : JSON.parse(JSON.stringify(v)); };
  if (!Array.prototype.at) Object.defineProperty(Array.prototype, 'at', { configurable: true, writable: true, value: function (i) { i = Math.trunc(i) || 0; if (i < 0) i += this.length; return this[i]; } });
  if (!Object.hasOwn) Object.hasOwn = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };

  // ?compat=1 runs it on a modern browser too, to see a page the way an older phone gets it
  var force = /[?&]compat=1(&|$)/.test(location.search), mix = !force && S('color', 'color-mix(in srgb, red, blue)');
  if (!force && S('width', '1cqw') && S('height', '1svh') && mix) return;
  document.documentElement.className += ' compat';
  var UNITS = /(-?\d*\.?\d+)(cqw|cqi|cqh|cqb|cqmin|cqmax|svh|dvh|lvh|svw|dvw|lvw|svmin|dvmin|svmax|dvmax)(?![\w-])/g;
  var TO = { cqw: 'vw', cqi: 'vw', cqh: 'vh', cqb: 'vh', cqmin: 'vmin', cqmax: 'vmax', svh: 'vh', dvh: 'vh', lvh: 'vh', svw: 'vw', dvw: 'vw', lvw: 'vw', svmin: 'vmin', dvmin: 'vmin', svmax: 'vmax', dvmax: 'vmax' };
  var done = {};
  /** color-mix(in srgb, A 30%, B) where it is unknown: the colour that has the larger share (a soft tint becomes its base colour). */
  function noMix(css) {
    var out = '', at = 0, k;
    while ((k = css.indexOf('color-mix(', at)) >= 0) {
      var d = 0, j = k + 9, parts = [], from = j + 1;
      for (; j < css.length; j++) { var c = css.charAt(j); if (c === '(') d++; else if (c === ')') { d--; if (d === 0) break; } else if (c === ',' && d === 1) { parts.push(css.slice(from, j)); from = j + 1; } }
      parts.push(css.slice(from, j));
      var a = (parts[1] || '').trim(), b = (parts[2] || 'transparent').trim(), m = /^(.*?)\s+(\d+(?:\.\d+)?)%$/.exec(a), p = m ? parseFloat(m[2]) : 50;
      if (m) a = m[1]; b = b.replace(/\s+\d+(?:\.\d+)?%$/, '');
      out += css.slice(at, k) + (p >= 50 ? a : b); at = j + 1;
    }
    return out + css.slice(at);
  }
  function convert(link) {
    var href = link.href;
    if (!href || done[href] || link.rel !== 'stylesheet' || href.indexOf(location.protocol + '//' + location.host + '/') !== 0) return;
    done[href] = 1;
    var x = new XMLHttpRequest();
    x.open('GET', href, true);
    x.onload = function () {
      if (x.status !== 200) return;
      var css = x.responseText;
      UNITS.lastIndex = 0; if (!UNITS.test(css) && (mix || css.indexOf('color-mix(') < 0)) return; UNITS.lastIndex = 0;
      var base = href.replace(/[^/?#]*([?#].*)?$/, ''); // relative addresses inside it keep pointing where they did
      css = css.replace(/url\(\s*(['"]?)(?![a-z][a-z0-9+.-]*:|\/|#)([^'")]+)\1\s*\)/gi, function (m, q, u) { return 'url(' + q + base + u + q + ')'; });
      css = css.replace(UNITS, function (m, n, u) { return n + TO[u]; });
      if (!mix) css = noMix(css);
      var st = document.createElement('style'); st.setAttribute('data-compat', href); st.textContent = css;
      if (!link.parentNode) return;
      link.parentNode.insertBefore(st, link.nextSibling);
      link.disabled = true; // the copy takes its place, so nothing is counted twice
    };
    x.send();
  }
  function all() { var l = document.querySelectorAll('link[rel="stylesheet"]'); for (var i = 0; i < l.length; i++) convert(l[i]); }
  // stylesheets that come later (the pages of a greeting, a game's own look) are converted when they arrive
  if (window.MutationObserver) new MutationObserver(function (ms) { for (var i = 0; i < ms.length; i++) for (var j = 0; j < ms[i].addedNodes.length; j++) { var n = ms[i].addedNodes[j]; if (n.tagName === 'LINK') { if (n.sheet || n.rel !== 'stylesheet') convert(n); else n.addEventListener('load', function () { convert(this); }); } } }).observe(document.documentElement, { childList: true, subtree: true });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', all); else all();
})();
