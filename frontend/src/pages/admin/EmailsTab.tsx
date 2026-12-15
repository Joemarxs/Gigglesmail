import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { Button, Notice } from '../../components/ui';
import { Heading, adminInput, panel } from './shared';

interface Person { id: number; email: string; display_name: string; is_active: boolean }
interface Sent { id: number; audience: string; subject: string; recipient_count: number; sent_count: number; failed_count: number; finished: boolean; sent_by: string | null; created_at: string; last_error: string }
interface Found { count: number; results: Person[]; stats: { total: number } }

const label = (p: Person) => (p.display_name ? `${p.display_name} (${p.email})` : p.email);
const AUDIENCE: Record<string, string> = { all: 'Everyone', selected: 'Chosen people', test: 'Test to the sender' };

export function EmailsTab() {
  const [audience, setAudience] = useState<'all' | 'selected'>('selected');
  const [chosen, setChosen] = useState<Person[]>([]);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<Person[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState<'send' | 'test' | null>(null);
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [history, setHistory] = useState<Sent[]>([]);

  const loadHistory = useCallback(() => api<Sent[]>('/admin/emails/').then(setHistory).catch(() => {}), []);
  useEffect(() => { loadHistory(); api<Found>('/admin/users/').then((r) => setTotal(r.stats.total)).catch(() => {}); }, [loadHistory]);
  // While a send is still going, refresh the progress every few seconds.
  useEffect(() => {
    if (!history.some((h) => !h.finished && Date.now() - new Date(h.created_at).getTime() < 3600_000)) return;
    const t = setInterval(loadHistory, 4000);
    return () => clearInterval(t);
  }, [history, loadHistory]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) { setFound([]); return; }
    const t = setTimeout(() => api<Found>(`/admin/users/?q=${encodeURIComponent(q)}`).then((r) => setFound(r.results)).catch(() => {}), 250);
    return () => clearTimeout(t);
  }, [query]);

  const add = (p: Person) => { setChosen((c) => (c.some((x) => x.id === p.id) ? c : [...c, p])); setQuery(''); setFound([]); };
  const ready = subject.trim() && message.trim() && (audience === 'all' || chosen.length > 0);

  const send = async (kind: 'send' | 'test') => {
    const who = kind === 'test' ? 'yourself' : audience === 'all' ? `everyone (${total ?? 'all'} people)` : `${chosen.length} chosen ${chosen.length === 1 ? 'person' : 'people'}`;
    if (kind === 'send' && !window.confirm(`Send "${subject.trim()}" to ${who}? This cannot be taken back.`)) return;
    setBusy(kind); setMsg(null);
    try {
      const body = kind === 'test' ? { audience: 'test', subject, message } : { audience, subject, message, user_ids: chosen.map((c) => c.id) };
      const r = await api<Sent>('/admin/emails/', { method: 'POST', body });
      setMsg({ tone: 'success', text: kind === 'test' ? 'Test email on its way to you.' : `Sending to ${r.recipient_count} ${r.recipient_count === 1 ? 'person' : 'people'}. Progress is listed below.` });
      if (kind === 'send') { setSubject(''); setMessage(''); setChosen([]); }
      loadHistory();
    } catch (e) { setMsg({ tone: 'error', text: (e as Error).message }); } finally { setBusy(null); }
  };

  return (
    <div>
      <Heading note="Write to everyone or to specific people. Each person gets their own copy and cannot see anyone else's address. Replies go to your support email. Put {name} in the subject or message to use their first name (it becomes 'there' when they have no name). Suspended accounts are skipped.">Send an email</Heading>
      <div className={`${panel} p-5 space-y-5`}>
        <fieldset>
          <legend className="text-sm font-semibold mb-2">Who gets it?</legend>
          <div className="flex flex-wrap gap-5 text-[15px]">
            <label className="flex items-center gap-2"><input type="radio" name="aud" checked={audience === 'selected'} onChange={() => setAudience('selected')} /> Chosen people</label>
            <label className="flex items-center gap-2"><input type="radio" name="aud" checked={audience === 'all'} onChange={() => setAudience('all')} /> Everyone{total != null ? ` (${total})` : ''}</label>
          </div>
        </fieldset>

        {audience === 'selected' && (
          <div>
            <label className="block text-sm font-semibold mb-1" htmlFor="find">Find people</label>
            <input id="find" className={`${adminInput} w-full`} placeholder="Type a name, email or phone" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />
            {found.length > 0 && (
              <ul className="mt-2 max-h-56 overflow-auto rounded-md border border-white/10 divide-y divide-white/10 list-none p-0">
                {found.map((p) => (
                  <li key={p.id}><button type="button" disabled={!p.is_active} onClick={() => add(p)} className="w-full text-left px-3 py-2 text-sm hover:bg-white/10 disabled:opacity-40">
                    {label(p)}{!p.is_active ? ' (suspended)' : ''}</button></li>
                ))}
              </ul>
            )}
            {chosen.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-2 list-none p-0">
                {chosen.map((p) => (
                  <li key={p.id} className="flex items-center gap-2 rounded-full bg-white/10 pl-3 pr-1 py-1 text-sm">
                    {label(p)}
                    <button type="button" aria-label={`Remove ${p.email}`} onClick={() => setChosen((c) => c.filter((x) => x.id !== p.id))} className="h-6 w-6 rounded-full hover:bg-white/20">×</button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div>
          <label className="block text-sm font-semibold mb-1" htmlFor="subj">Subject</label>
          <input id="subj" className={`${adminInput} w-full`} maxLength={150} value={subject} onChange={(e) => setSubject(e.target.value)} />
        </div>
        <div>
          <label className="block text-sm font-semibold mb-1" htmlFor="body">Message</label>
          <textarea id="body" rows={9} maxLength={10000} className={`${adminInput} w-full !h-auto py-2 leading-relaxed`} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={'Hi {name},\n\n...'} />
          <p className="text-xs text-white/50 mt-1">Plain text. Blank lines make new paragraphs and web links become clickable.</p>
        </div>
        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => send('send')} busy={busy === 'send'} disabled={!ready || busy !== null}>{audience === 'all' ? 'Send to everyone' : `Send to ${chosen.length || ''} ${chosen.length === 1 ? 'person' : 'people'}`.replace('  ', ' ')}</Button>
          <Button variant="ghost" className="!text-white hover:!bg-white/10" onClick={() => send('test')} busy={busy === 'test'} disabled={!subject.trim() || !message.trim() || busy !== null}>Send a test to me</Button>
        </div>
      </div>

      <h3 className="font-serif-elegant italic font-semibold text-2xl mt-10 mb-3">Sent</h3>
      {history.length === 0 && <p className="text-white/60 text-sm">Nothing sent yet.</p>}
      <ul className="space-y-2 list-none p-0">
        {history.map((h) => {
          const stuck = !h.finished && Date.now() - new Date(h.created_at).getTime() > 3600_000;
          return (
            <li key={h.id} className={`${panel} px-4 py-3 flex flex-wrap items-center justify-between gap-2`}>
              <div>
                <p className="font-semibold">{h.subject}</p>
                <p className="text-xs text-white/55">{AUDIENCE[h.audience] || h.audience} · {new Date(h.created_at).toLocaleString()}{h.sent_by ? ` · sent by ${h.sent_by}` : ''}</p>
              </div>
              <p className="text-sm tabular-nums">
                {h.sent_count} of {h.recipient_count} sent{h.failed_count > 0 ? `, ${h.failed_count} failed` : ''}
                <span className="text-white/50"> · {h.finished ? 'done' : stuck ? 'stopped early' : 'sending…'}</span>
              </p>
              {h.failed_count > 0 && h.last_error && <p className="basis-full text-sm text-[#FF9DA7]">Why it failed: {h.last_error}</p>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
