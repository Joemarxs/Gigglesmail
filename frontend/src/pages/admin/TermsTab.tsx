import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { Markdown } from '../../components/Markdown';
import { Button, Notice } from '../../components/ui';
import { Heading, adminInput, panel } from './shared';

interface Page { text: string; is_starter: boolean; updated_at: string | null }

/** Editor for a legal page (Terms or Privacy): the text box, a live preview, and a way back to the starter text. */
function LegalTab({ endpoint, name, path }: { endpoint: string; name: string; path: string }) {
  const [saved, setSaved] = useState<Page | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    api<Page>(endpoint).then((t) => { setSaved(t); setText(t.text); }).catch((e) => setMsg({ tone: 'error', text: e.message }));
  }, []);

  const save = async (body: string, done: string) => {
    setBusy(true); setMsg(null);
    try {
      const t = await api<Page>(endpoint, { method: 'PUT', body: { text: body } });
      setSaved(t); setText(t.text); setMsg({ tone: 'success', text: done });
    } catch (e) { setMsg({ tone: 'error', text: (e as Error).message }); } finally { setBusy(false); }
  };
  const restore = () => {
    if (window.confirm(`Replace your text with the starter ${name}? Your own wording will be lost.`)) void save('', 'Back to the starter text.');
  };
  const dirty = saved !== null && text.trim() !== saved.text.trim();

  return (
    <div>
      <Heading note={`The page at ${path}. Write it here, check the preview, then save. Saving updates the 'Last updated' date shown to visitors.`}>{name}</Heading>
      {saved?.is_starter && (
        <div className="mb-4"><Notice tone="info">This is the starter text we wrote so the page isn't empty. Read it carefully, change what doesn't fit your business, and have a lawyer check it before relying on it. It is shown to visitors until you save your own version.</Notice></div>
      )}
      <div className="grid gap-5 lg:grid-cols-2 items-start">
        <div className={`${panel} p-4`}>
          <label htmlFor="legal-text" className="block text-sm font-semibold mb-2">Text</label>
          <textarea id="legal-text" className={`${adminInput} w-full h-[560px] py-3 font-mono text-[13px] leading-relaxed`} value={text} onChange={(e) => setText(e.target.value)} disabled={saved === null} spellCheck />
          <p className="text-xs text-white/50 mt-2 leading-relaxed">
            Use <code>#</code> or <code>##</code> for headings, <code>-</code> for bullet points and a blank line between paragraphs. <code>**bold**</code> and <code>[link text](https://example.com)</code> work too.
            Write <code>{'{{support_email}}'}</code> where the support email from Settings should appear.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button size="sm" onClick={() => save(text, `Saved. The ${name} page is updated.`)} busy={busy} disabled={!dirty || !text.trim()}>Save</Button>
            {!saved?.is_starter && <Button size="sm" variant="ghost" className="!text-white/70 hover:!bg-white/10" onClick={restore} disabled={busy}>Restore starter text</Button>}
            {saved?.updated_at && <span className="text-xs text-white/50 ml-auto">Last saved {new Date(saved.updated_at).toLocaleString()}</span>}
          </div>
          {msg && <div className="mt-3"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
        </div>
        <div className={`${panel} p-5 max-h-[680px] overflow-y-auto`}>
          <p className="text-xs text-white/50 mb-3">Preview</p>
          <Markdown text={text} className="text-white/85 text-[15px]" />
        </div>
      </div>
    </div>
  );
}

export const TermsTab = () => <LegalTab endpoint="/admin/terms/" name="Terms and Conditions" path="/terms" />;
export const PrivacyTab = () => <LegalTab endpoint="/admin/privacy/" name="Privacy Policy" path="/privacy" />;
