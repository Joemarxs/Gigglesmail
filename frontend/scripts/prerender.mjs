// Runs after `vite build`. Writes a real HTML page for every public address, so search engines and link previews
// (WhatsApp, Facebook, X) see the content without running JavaScript: /, /designs, /designs/<key>, /terms.
// Also writes sitemap.xml and robots.txt. The React app still takes over in the browser.
//
// Needs, in frontend/.env or the build environment:
//   VITE_SITE_URL         the public address of the site, e.g. https://gigglesmail.com  (needed for sitemap + canonical links)
//   VITE_API_URL          the API address, used to read the designs and terms. Or set PRERENDER_API_URL.
//   VITE_ASSET_BASE       (optional) where thumbnails live, as in the rest of the build
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadEnv, root } from './env.mjs';
import { toHtml, plainText } from '../src/lib/markdownLite.js';

const env = loadEnv();
const SITE = (env.VITE_SITE_URL || '').replace(/\/+$/, '');
const API = (env.PRERENDER_API_URL || env.VITE_API_URL || '').replace(/\/+$/, '');
const ASSET = (env.VITE_ASSET_BASE || '').replace(/\/+$/, '');
const dist = join(root, 'dist');
const indexFile = join(dist, 'index.html');
if (!existsSync(indexFile)) { console.error('prerender: dist/index.html not found. Run vite build first.'); process.exit(1); }
const template = readFileSync(indexFile, 'utf8');
if (template.includes('data-seo-path')) { console.error('prerender: dist/index.html was already prerendered. Run vite build again first.'); process.exit(1); }

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const META_MAX = 158;
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);
const abs = (p) => (SITE ? SITE + p : p);
const media = (p) => (ASSET ? ASSET + p : SITE ? SITE + p : p);

async function getJson(path) {
  if (!API) return null;
  try {
    const res = await fetch(API + path, { signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (e) {
    console.warn(`prerender: could not read ${API}${path} (${e.message}).`);
    return null;
  }
}

const templates = (await getJson('/api/templates/')) || [];
const categoryList = (await getJson('/api/categories/')) || [];   // the admin's order
const terms = await getJson('/api/terms/');
const privacy = await getJson('/api/privacy/');
const site = (await getJson('/api/site/')) || {};
if (!API) console.warn('prerender: no VITE_API_URL / PRERENDER_API_URL, so design pages and Terms text are not included. Set it for the full result.');
if (!SITE) console.warn('prerender: no VITE_SITE_URL, so canonical links and sitemap.xml are skipped. Set it to your public address.');

const STYLE = `<style>.seo-static{min-height:100vh;background:#0A0F1E;color:#e6e9f2;font:16px/1.6 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding:24px 20px 64px}.seo-static a{color:#F4C77E}.seo-static main{max-width:860px;margin:0 auto}.seo-static h1{font-size:34px;line-height:1.15;margin:32px 0 12px}.seo-static h2{font-size:22px;margin:32px 0 8px}.seo-static h3{font-size:18px;margin:20px 0 6px}.seo-static nav a{margin-right:18px}.seo-static ul,.seo-static ol{padding-left:22px}.seo-static li{margin:6px 0}.seo-static img{border-radius:8px;vertical-align:middle;margin-right:10px;background:#141a2c}</style>`;

const NAV = `<nav aria-label="Main"><a href="/">Giggles Mail</a> <a href="/designs">Designs</a> <a href="/terms">Terms and Conditions</a> <a href="/privacy">Privacy Policy</a></nav>`;
const FOOT = `<footer style="max-width:860px;margin:48px auto 0;font-size:14px;opacity:.75"><nav aria-label="Footer"><a href="/designs">Designs</a> <a href="/terms">Terms and Conditions</a> <a href="/privacy">Privacy Policy</a>${site.support_email ? ` <a href="mailto:${esc(site.support_email)}">${esc(site.support_email)}</a>` : ''}</nav></footer>`;
const wrap = (inner) => `<div class="seo-static">${NAV}<main>${inner}</main>${FOOT}</div>`;

function page({ path, title, description, body, image, jsonLd = [], noindex = false }) {
  const full = title ? `${title} · Giggles Mail` : 'Giggles Mail · Cards they open, not just read';
  const url = SITE ? SITE + path : '';
  const img = image || (SITE ? `${SITE}/og-default.png` : '');
  let html = template
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(full)}</title>`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(description)}" />`);
  const head = [
    url && `<link rel="canonical" href="${esc(url)}" />`,
    noindex && `<meta name="robots" content="noindex, nofollow" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Giggles Mail" />`,
    `<meta property="og:title" content="${esc(full)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    url && `<meta property="og:url" content="${esc(url)}" />`,
    img && `<meta property="og:image" content="${esc(img)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(full)}" />`,
    `<meta name="twitter:description" content="${esc(description)}" />`,
    img && `<meta name="twitter:image" content="${esc(img)}" />`,
    ...jsonLd.map((j) => `<script type="application/ld+json" id="seo-jsonld">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).slice(0, 1),
    ...jsonLd.slice(1).map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`),
    STYLE,
  ].filter(Boolean).join('\n    ');
  html = html.replace('</head>', `    ${head}\n  </head>`).replace('<div id="root"></div>', `<div id="root" data-seo-path="${path}">${wrap(body)}</div>`);
  // Cloudflare Pages serves /designs from designs.html, and would redirect a folder's index.html to /designs/ (a trailing slash)
  const file = path === '/' ? join(dist, 'index.html') : join(dist, ...path.split('/').filter(Boolean)) + '.html';
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, html);
}

// ---------------------------------------------------------------- pages
const urls = [];
const byCat = {};
// Category names come from the admin (the API sends each design's category_name). Designs with no category are listed last.
const nameOf = Object.fromEntries(categoryList.map((c) => [c.slug, c.name]));
// a design sits under every category it belongs to; the ones with none go last
for (const t of templates) {
  const names = (t.categories || []).map((s) => nameOf[s]).filter(Boolean);
  for (const n of names.length ? names : [t.category_name || '']) (byCat[n] ||= []).push(t);
}
const cats = [...categoryList.map((c) => c.name).filter((n) => byCat[n]), ...Object.keys(byCat).filter((n) => n && !categoryList.some((c) => c.name === n))];
const thumb = (t) => media(`/thumbs/${t.key}.png`);

// Home
page({
  path: '/',
  title: '',
  description: 'Giggles Mail makes digital cards that open like real envelopes. Choose a design, add your photos, music and your own voice, then share it with a link or QR code.',
  jsonLd: [
    { '@context': 'https://schema.org', '@type': 'Organization', name: 'Giggles Mail', url: SITE || undefined, logo: abs('/apple-touch-icon.png') },
    { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Giggles Mail', url: SITE || undefined },
  ],
  body: `<h1>Giggles Mail: digital cards that open like real envelopes</h1>
<p>Make a card for a birthday, wedding, love note, celebration or any occasion. Choose a design, write your words, add photos, music and your own voice, then send it with a link or QR code.</p>
<h2>From idea to their phone in a few minutes</h2>
<ol>
<li><strong>Pick a design.</strong> Each one opens its own way: a wax seal, a music box, a tree that lights up, a front door you knock on.</li>
<li><strong>Make it yours.</strong> Write your words, add photos, pick a song from our library or upload your own, and record a voice note they hear when the card opens.</li>
<li><strong>Send the link.</strong> Share it on WhatsApp in one tap, or download the QR code for a printed invite, a gift tag or a programme.</li>
</ol>
<h2>Music, your voice, and a link or QR code</h2>
<ul>
<li><strong>Music</strong> starts the moment they open the card. Pick from our library, paste a YouTube link or upload your own song.</li>
<li><strong>Your voice</strong>: record a message in the browser. It plays over the music, a few seconds after opening.</li>
<li><strong>Link and QR code</strong>: a short link that previews nicely on WhatsApp, and a QR code in your card's colours.</li>
</ul>
${cats.length ? `<h2>Card designs for every occasion</h2>
<p>${cats.map((c) => esc(c)).join(', ')} and more. <a href="/designs">See all ${templates.length} designs</a>.</p>
<ul>${templates.slice(0, 12).map((t) => `<li><a href="/designs/${esc(t.key)}">${esc(t.name)}</a>: ${esc(t.tagline)}</li>`).join('')}</ul>` : `<p><a href="/designs">Browse all card designs</a>.</p>`}
<p><a href="/register">Create your free account</a> and send your first card free.</p>`,
});
urls.push({ loc: '/', priority: '1.0' });

// Designs list
page({
  path: '/designs',
  title: 'Digital card designs',
  description: clip(`Browse ${templates.length ? templates.length + ' ' : ''}digital card designs${cats.length ? ` for ${cats.slice(0, 6).map((c) => c.toLowerCase()).join(', ')} and more` : ''}. Pick one that opens like a real envelope, add your photos, music and voice, then share it by link or QR code.`, META_MAX),
  jsonLd: [
    { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Digital card designs', description: 'Digital greeting card designs that open like real envelopes.', url: abs('/designs') },
    ...(templates.length ? [{ '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: templates.slice(0, 100).map((t, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(`/designs/${t.key}`), name: t.name })) }] : []),
  ],
  body: `<h1>Digital card designs</h1>
<p>Every design is a digital card that opens like a real envelope. Choose one for a birthday, wedding, love note, celebration or any occasion, add your photos, music and a voice note, then share it with a link or QR code.</p>
${templates.length ? [...cats, ...(byCat[''] ? [''] : [])].map((c) => `<h2>${esc(c ? c + ' cards' : 'More cards')}</h2>
<ul>${byCat[c].map((t) => `<li><a href="/designs/${esc(t.key)}"><img src="${esc(thumb(t))}" alt="${esc(t.name)} digital card design" width="72" height="72" loading="lazy" />${esc(t.name)}</a>: ${esc(t.tagline)}</li>`).join('')}</ul>`).join('\n') : '<p>Our designs are loading.</p>'}`,
});
urls.push({ loc: '/designs', priority: '0.9' });

// Each design
for (const t of templates) {
  const label = t.category_name || '';
  page({
    path: `/designs/${t.key}`,
    title: `${t.name} digital card`,
    description: clip(`${t.name}: ${t.tagline.replace(/[.\s]+$/, '')}. ${t.description || ''}`.replace(/\s+/g, ' ').trim(), META_MAX),
    image: thumb(t),
    jsonLd: [
      { '@context': 'https://schema.org', '@type': 'WebPage', name: `${t.name} digital card`, description: t.tagline, url: abs(`/designs/${t.key}`), image: thumb(t) },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: abs('/') },
        { '@type': 'ListItem', position: 2, name: 'Designs', item: abs('/designs') },
        { '@type': 'ListItem', position: 3, name: t.name, item: abs(`/designs/${t.key}`) },
      ] },
    ],
    body: `<p><a href="/designs">All designs</a></p>
<h1>${esc(t.name)}</h1>
<p><img src="${esc(thumb(t))}" alt="${esc(t.name)} digital card design" width="160" height="160" /><em>${esc(t.tagline)}</em></p>
<p>${esc(t.description || '')}</p>
<p>${label ? esc(label) + " card" : "Digital card"}. Add your own words${t.supports_photos ? ', photos' : ''}, music and a voice note, then share it by link or QR code.</p>
<p><a href="/demo/${esc(t.key)}">See a sample</a> · <a href="/register">Make your own</a></p>`,
  });
  urls.push({ loc: `/designs/${t.key}`, priority: '0.7' });
}

// Terms
const termsText = terms?.text || '';
page({
  path: '/terms',
  title: 'Terms and Conditions',
  description: termsText ? clip(plainText(termsText).replace(/^Terms and Conditions\s*/, ''), 200) : 'The terms for using Giggles Mail: accounts, payments and your cards.',
  body: termsText ? `${toHtml(termsText)}${terms.updated_at ? `<p><small>Last updated ${esc(new Date(terms.updated_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }))}.</small></p>` : ''}` : '<h1>Terms and Conditions</h1>',
});
urls.push({ loc: '/terms', priority: '0.3' });

// Privacy policy (written in Admin -> Privacy)
const privacyText = privacy?.text || '';
page({
  path: '/privacy',
  title: 'Privacy Policy',
  description: privacyText ? clip(plainText(privacyText).replace(/^Privacy Policy\s*/, ''), 200) : 'How Giggles Mail collects, uses and protects your information.',
  body: privacyText ? `${toHtml(privacyText)}${privacy.updated_at ? `<p><small>Last updated ${esc(new Date(privacy.updated_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }))}.</small></p>` : ''}` : '<h1>Privacy Policy</h1>',
});
urls.push({ loc: '/privacy', priority: '0.3' });

// ---------------------------------------------------------------- sitemap + robots
const today = new Date().toISOString().slice(0, 10);
if (SITE) {
  writeFileSync(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(SITE + u.loc)}</loc><lastmod>${today}</lastmod><priority>${u.priority}</priority></url>`).join('\n')}\n</urlset>\n`);
}
writeFileSync(join(dist, 'robots.txt'), `User-agent: *
Allow: /
Disallow: /cards
Disallow: /pay
Disallow: /account
Disallow: /admin
Disallow: /login
Disallow: /register
Disallow: /forgot-password
Disallow: /reset-password
Disallow: /custom
Disallow: /c/
Disallow: /demo/
Disallow: /preview-frame
Disallow: /s/
${SITE ? `\nSitemap: ${SITE}/sitemap.xml\n` : ''}`);

// ---------------------------------------------------------------- security + caching headers (Cloudflare Pages _headers)
const origin = (u) => { try { return new URL(u).origin; } catch { return ''; } };
const self = ["'self'"];
const connect = [...self, origin(API), origin(ASSET), 'https://accounts.google.com', 'https://api.paystack.co', 'https://cloudflareinsights.com'].filter(Boolean);
const csp = [
  "default-src 'self'",
  "script-src 'self' https://js.paystack.co https://accounts.google.com/gsi/client https://static.cloudflareinsights.com",   // the last one is Cloudflare's own visitor counter, which Pages adds
  `connect-src ${[...new Set(connect)].join(' ')}`,
  // pictures and sound are only ever shown or played, never run, so any https source is allowed (uploads live on your R2 domain)
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "font-src 'self' data:",
  "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
  "frame-src 'self' https://checkout.paystack.com https://*.paystack.com https://accounts.google.com/gsi/ https://www.youtube-nocookie.com https://www.google.com https://maps.google.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",   // the editor previews cards in a frame of its own site, nobody else may frame it
  'upgrade-insecure-requests',
].join('; ');
writeFileSync(join(dist, '_headers'), `# Written by scripts/prerender.mjs
/*
  Content-Security-Policy: ${csp}
  X-Content-Type-Options: nosniff
  X-Frame-Options: SAMEORIGIN
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), geolocation=(), microphone=(self), interest-cohort=()
  Cross-Origin-Opener-Policy: same-origin-allow-popups
  Strict-Transport-Security: max-age=31536000

/index.html
  Cache-Control: no-cache

/
  Cache-Control: no-cache

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/seo-guard.js
  Cache-Control: public, max-age=86400
`);

console.log(`prerender: wrote ${urls.length} pages${SITE ? ' + sitemap.xml' : ''} + robots.txt${templates.length ? '' : ' (no designs were read)'}`);
