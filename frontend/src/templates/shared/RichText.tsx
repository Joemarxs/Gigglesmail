import React, { Fragment } from 'react';

/**
 * Renders the tiny markup people can type in the editor:
 *   **bold**   *italic*   ***bold italic***
 * Everything else is plain text (React escapes it, so no HTML injection).
 */
interface RichTextProps {
  text: string;
  strongClassName?: string;
  emClassName?: string;
}

const TOKEN = /(\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g;

export function RichText({ text, strongClassName = 'font-semibold', emClassName = 'italic' }: RichTextProps) {
  const parts = (text || '').split(TOKEN);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('***') && part.endsWith('***') && part.length > 6) {
          return <span key={i} className={`${strongClassName} ${emClassName}`}>{part.slice(3, -3)}</span>;
        }
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          return <span key={i} className={strongClassName}>{part.slice(2, -2)}</span>;
        }
        if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
          return <span key={i} className={emClassName}>{part.slice(1, -1)}</span>;
        }
        return <Fragment key={i}>{part}</Fragment>;
      })}
    </>
  );
}

/** Same text with the markup removed, for places that animate word by word. */
export function plainText(text: string) {
  return (text || '').replace(/\*{1,3}([^*]+)\*{1,3}/g, '$1');
}

export function isSafeUrl(url?: string | null) {
  return !!url && /^(https?:\/\/|\/media\/|\/pack\/|blob:|data:image\/)/.test(url);
}
