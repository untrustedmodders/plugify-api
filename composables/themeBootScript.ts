// The pages are prerendered, so their HTML always carries the default theme colour; the
// colour the visitor chose lives in a cookie and was only applied once the app had
// started, so every load showed the default colour first. This script runs at the very
// start of <body>, before anything is painted, and applies the saved colour and radius
// right away. Keep this file identical in both repositories (see useSharedCookie.ts).
export function themeBootScript(cookies: string[], themeNames: string[]) {
  return `(function () {
  try {
    var cookies = ${JSON.stringify(cookies)};
    var known = ${JSON.stringify(themeNames)};
    var saved = null;
    for (var i = 0; i < cookies.length && !saved; i++) {
      var m = document.cookie.match(new RegExp('(?:^|; )' + cookies[i] + '=([^;]*)'));
      if (m) saved = JSON.parse(decodeURIComponent(m[1]));
    }
    if (!saved || typeof saved !== 'object') return;
    var body = document.body;
    if (known.indexOf(saved.theme) !== -1) {
      for (var j = 0; j < known.length; j++) body.classList.remove('theme-' + known[j]);
      body.classList.add('theme-' + saved.theme);
    }
    if (typeof saved.radius === 'number') body.style.setProperty('--radius', saved.radius + 'rem');
  } catch (e) {}
})();`;
}
