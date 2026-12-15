// Cloudflare serves the home page's HTML for addresses that have no page of their own (/login, /cards, shared cards...).
// Hide the static home text there, so it never flashes before the app loads. Pages that have their own static copy keep it.
(function () {
  var root = document.getElementById('root');
  var own = root && root.getAttribute('data-seo-path');
  if (!own) return;
  var here = location.pathname.replace(/\/+$/, '') || '/';
  if (here !== own) root.firstElementChild && (root.firstElementChild.style.display = 'none');
})();
