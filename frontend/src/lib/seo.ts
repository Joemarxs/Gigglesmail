import { useEffect } from 'react';

/** The public address of the site, for canonical links. Set VITE_SITE_URL in production; falls back to the current address. */
export function siteUrl(): string {
  const env = (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/+$/, '');
  return env || window.location.origin;
}

const SITE = 'Giggles Mail';

function setMeta(attr: 'name' | 'property', key: string, content: string | null) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (content === null || content === '') { el?.remove(); return; }
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el); }
  el.setAttribute('content', content);
}

function setLink(rel: string, href: string | null) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!href) { el?.remove(); return; }
  if (!el) { el = document.createElement('link'); el.setAttribute('rel', rel); document.head.appendChild(el); }
  el.setAttribute('href', href);
}

export interface SeoOptions {
  /** Page name. Shown as "Name · Giggles Mail". Empty means the home page title. */
  title: string;
  description?: string;
  /** Path of this page, such as /designs. Used for the canonical link and sharing. */
  path?: string;
  image?: string;
  /** Structured data (schema.org) for search engines. */
  jsonLd?: object | object[];
  noindex?: boolean;
}

/** Sets the page title, description, canonical link, sharing preview (Open Graph / Twitter) and structured data. */
export function useSeo({ title, description: rawDescription, path, image, jsonLd, noindex }: SeoOptions) {
  // search engines show about 155 characters, so keep the description to what they will actually display
  const description = rawDescription && rawDescription.length > 158 ? `${rawDescription.slice(0, 157).trimEnd()}…` : rawDescription;
  const ld = jsonLd ? JSON.stringify(jsonLd) : '';
  useEffect(() => {
    const full = title ? `${title} · ${SITE}` : `${SITE} · Cards they open, not just read`;
    const prev = document.title;
    document.title = full;
    const url = path !== undefined ? siteUrl() + path : null;
    const abs = image ? (image.startsWith('http') ? image : siteUrl() + image) : `${siteUrl()}/og-default.png`;
    if (description) setMeta('name', 'description', description);
    setLink('canonical', url);
    setMeta('property', 'og:title', full);
    setMeta('property', 'og:description', description || null);
    setMeta('property', 'og:url', url);
    setMeta('property', 'og:image', abs);
    setMeta('name', 'twitter:title', full);
    setMeta('name', 'twitter:description', description || null);
    setMeta('name', 'twitter:image', abs);
    setMeta('name', 'robots', noindex ? 'noindex, nofollow' : null);

    let script = document.getElementById('seo-jsonld');
    if (ld) {
      if (!script) { script = document.createElement('script'); script.id = 'seo-jsonld'; script.setAttribute('type', 'application/ld+json'); document.head.appendChild(script); }
      script.textContent = ld;
    } else script?.remove();
    return () => { document.title = prev; };
  }, [title, description, path, image, ld, noindex]);
}
