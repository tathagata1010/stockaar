/** Runs before the page is drawn: colours, the size of the words, and what this device is. lib/csp.js lets it run by its fingerprint. */
export const themeScript = `
(function() {
  try {
    var t = localStorage.getItem('theme');
    if (t !== 'dark') t = 'light';
    document.documentElement.setAttribute('data-theme', t);
    var m = document.createElement('meta');
    m.name = 'theme-color';
    m.content = t === 'dark' ? '#101216' : '#f9f8f5';
    document.head.appendChild(m);
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'light');
  }
  try {
    var s = localStorage.getItem('stockaar:text');
    if (s === 'large' || s === 'largest') document.documentElement.setAttribute('data-text', s);
  } catch (e) {}
  try {
    var u = JSON.parse(localStorage.getItem('stockaar:time:v1') || '{}');
    for (var k in u) if (u[k].s * Math.pow(0.5, (Date.now() - u[k].at) / 12096e5) >= 60) document.documentElement.setAttribute('data-known', '');
  } catch (e) {}
  try {
    var n = navigator;
    if (n.standalone === true || matchMedia('(display-mode: standalone)').matches) document.documentElement.setAttribute('data-app', /iphone|ipad|ipod/i.test(n.userAgent) || (/macintosh/i.test(n.userAgent) && n.maxTouchPoints > 1) ? 'ios' : 'other');
    addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); window.__install = e; });
  } catch (e) {}
})();
`.trim();
