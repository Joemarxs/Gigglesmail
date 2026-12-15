import { Fragment } from 'react';
import { parseBlocks, parseInline } from '../lib/markdownLite';

function Inline({ text }: { text: string }) {
  return (
    <>
      {parseInline(text).map((p, i) => {
        if (p.t === 'b') return <strong key={i}>{p.v}</strong>;
        if (p.t === 'i') return <em key={i}>{p.v}</em>;
        if (p.t === 'a') return <a key={i} href={p.href} className="underline underline-offset-2" {...(p.href!.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{p.v}</a>;
        return <Fragment key={i}>{p.v}</Fragment>;
      })}
    </>
  );
}

/** Shows admin-written text safely (no raw HTML). Used for the Terms page and the admin preview. */
export function Markdown({ text, className = '' }: { text: string; className?: string }) {
  return (
    <div className={className}>
      {parseBlocks(text).map((b, i) => {
        if (b.type === 'h1') return <h1 key={i} className="font-serif-elegant italic font-semibold text-[clamp(38px,6vw,60px)] leading-[1.02] mb-6">{<Inline text={b.text} />}</h1>;
        if (b.type === 'h2') return <h2 key={i} className="font-display text-xl sm:text-2xl font-bold mt-10 mb-3">{<Inline text={b.text} />}</h2>;
        if (b.type === 'h3') return <h3 key={i} className="font-display text-lg font-bold mt-6 mb-2">{<Inline text={b.text} />}</h3>;
        if (b.type === 'ul') return <ul key={i} className="list-disc pl-6 my-3 space-y-1.5">{b.items.map((t, j) => <li key={j}><Inline text={t} /></li>)}</ul>;
        if (b.type === 'ol') return <ol key={i} className="list-decimal pl-6 my-3 space-y-1.5">{b.items.map((t, j) => <li key={j}><Inline text={t} /></li>)}</ol>;
        return <p key={i} className="my-3 leading-relaxed"><Inline text={b.text} /></p>;
      })}
    </div>
  );
}
