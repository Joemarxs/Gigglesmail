// A tiny, safe formatter for pages the admin writes (Terms). No raw HTML is ever allowed through.
// Supported: "# ", "## ", "### " headings, "- " bullets, "1. " numbered lists, blank line = new paragraph,
// **bold**, *italic*, and [text](https://link) or [text](mailto:you@site.com).
// Plain JS on purpose so the build-time prerender script (Node) and the React app share it.

export function parseBlocks(source) {
  const lines = String(source || '').replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let para = [];
  let list = null;
  const flushPara = () => { if (para.length) { blocks.push({ type: 'p', text: para.join(' ') }); para = []; } };
  const flushList = () => { if (list) { blocks.push(list); list = null; } };
  for (const raw of lines) {
    const line = raw.trimEnd();
    let m;
    if (!line.trim()) { flushPara(); flushList(); continue; }
    if ((m = /^(#{1,3})\s+(.*)$/.exec(line))) { flushPara(); flushList(); blocks.push({ type: `h${m[1].length}`, text: m[2].trim() }); continue; }
    if ((m = /^\s*[-*]\s+(.*)$/.exec(line))) {
      flushPara();
      if (!list || list.type !== 'ul') { flushList(); list = { type: 'ul', items: [] }; }
      list.items.push(m[1].trim()); continue;
    }
    if ((m = /^\s*\d+[.)]\s+(.*)$/.exec(line))) {
      flushPara();
      if (!list || list.type !== 'ol') { flushList(); list = { type: 'ol', items: [] }; }
      list.items.push(m[1].trim()); continue;
    }
    flushList();
    para.push(line.trim());
  }
  flushPara(); flushList();
  return blocks;
}

const SAFE_HREF = /^(https?:\/\/|mailto:)/i;

// "text" -> [{ t: 'text'|'b'|'i'|'a', v, href? }]
export function parseInline(text) {
  const out = [];
  const re = /\*\*(.+?)\*\*|\*(.+?)\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m;
  const s = String(text || '');
  while ((m = re.exec(s))) {
    if (m.index > last) out.push({ t: 'text', v: s.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ t: 'b', v: m[1] });
    else if (m[2] !== undefined) out.push({ t: 'i', v: m[2] });
    else if (SAFE_HREF.test(m[4])) out.push({ t: 'a', v: m[3], href: m[4] });
    else out.push({ t: 'text', v: m[3] });
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push({ t: 'text', v: s.slice(last) });
  return out;
}

const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function inlineHtml(text) {
  return parseInline(text).map((p) => {
    if (p.t === 'b') return `<strong>${esc(p.v)}</strong>`;
    if (p.t === 'i') return `<em>${esc(p.v)}</em>`;
    if (p.t === 'a') return `<a href="${esc(p.href)}">${esc(p.v)}</a>`;
    return esc(p.v);
  }).join('');
}

export function toHtml(source) {
  return parseBlocks(source).map((b) => {
    if (b.type === 'ul' || b.type === 'ol') return `<${b.type}>${b.items.map((i) => `<li>${inlineHtml(i)}</li>`).join('')}</${b.type}>`;
    return `<${b.type}>${inlineHtml(b.text)}</${b.type}>`;
  }).join('\n');
}

export function plainText(source) {
  return parseBlocks(source).map((b) => (b.items ? b.items.join(' ') : b.text)).join(' ').replace(/\*\*|\*|\[([^\]]+)\]\([^)]+\)/g, '$1');
}
