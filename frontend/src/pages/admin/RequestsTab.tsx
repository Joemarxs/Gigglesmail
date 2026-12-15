import { useState } from 'react';
import { api } from '../../lib/api';
import { Button, Notice } from '../../components/ui';
import { Heading, adminInput, panel, useAdminList } from './shared';

interface Row {
  id: number; owner_email: string; owner_name: string; occasion: string; recipient_name: string; brief: string;
  needed_by: string | null; budget: string; contact: string; status: string; quote_amount: number | null; admin_notes: string; created_at: string;
  [k: string]: unknown;
}

const STATUSES: [string, string][] = [['new', 'New'], ['quoted', 'Quote sent'], ['in_progress', 'Being designed'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled']];

/** A WhatsApp link when the contact looks like a phone number; Kenyan 07.. and 01.. numbers become +254. Usernames stay as text. */
function whatsappLink(contact: string): string | null {
  if (!/^[+\d\s()-]{7,}$/.test(contact)) return null;
  let d = contact.replace(/\D/g, '');
  if (/^0[17]\d{8}$/.test(d)) d = '254' + d.slice(1);
  return d.length >= 9 ? `https://wa.me/${d}` : null;
}

function RequestCard({ row, onSaved }: { row: Row; onSaved: () => void }) {
  const [status, setStatus] = useState(row.status);
  const [quote, setQuote] = useState(row.quote_amount == null ? '' : String(row.quote_amount));
  const [notes, setNotes] = useState(row.admin_notes);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = status !== row.status || quote !== (row.quote_amount == null ? '' : String(row.quote_amount)) || notes !== row.admin_notes;
  const wa = whatsappLink(row.contact);

  const save = async () => {
    setBusy(true); setError(null);
    try {
      await api(`/admin/requests/${row.id}/`, { method: 'PATCH', body: { status, quote_amount: quote === '' ? null : Number(quote), admin_notes: notes } });
      onSaved();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <li className={`${panel} p-5 ${row.status === 'new' ? 'border-[#F4C77E]/60' : ''}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-lg">{row.occasion}{row.recipient_name ? `, ${row.recipient_name}` : ''}</p>
          <p className="text-sm text-white/60">{row.owner_name || 'No name'} · {row.owner_email} · {new Date(row.created_at).toLocaleString()}</p>
        </div>
        <p className="text-right">
          <span className="block text-xs text-white/50">Reach them on</span>
          {wa ? <a href={wa} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#F4C77E] underline">{row.contact}</a> : <span className="font-semibold">{row.contact}</span>}
        </p>
      </div>
      <p className="mt-3 whitespace-pre-wrap text-[15px] text-white/85">{row.brief}</p>
      <p className="mt-2 text-sm text-white/60">
        {row.needed_by ? `Needed by ${row.needed_by}` : 'No date given'}{row.budget ? ` · Budget ${row.budget}` : ''}
      </p>
      <div className="mt-4 flex flex-wrap items-end gap-4">
        <label><span className="block text-xs text-white/60 mb-1">Status</span>
          <select className={`${adminInput} w-44`} value={status} onChange={(e) => setStatus(e.target.value)}>{STATUSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label><span className="block text-xs text-white/60 mb-1">Your quote</span>
          <input type="number" min={0} className={`${adminInput} w-36`} value={quote} onChange={(e) => setQuote(e.target.value)} /></label>
        <label className="grow min-w-[12rem]"><span className="block text-xs text-white/60 mb-1">Private notes</span>
          <input className={`${adminInput} w-full`} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
        <Button size="sm" onClick={save} busy={busy} disabled={!dirty}>Save</Button>
      </div>
      {error && <div className="mt-3"><Notice tone="error">{error}</Notice></div>}
    </li>
  );
}

export function RequestsTab() {
  const { items, error, reload } = useAdminList<Row>('/admin/requests/');
  return (
    <div>
      <Heading note="Custom design requests from customers, newest first. New ones also arrive by email at the support address in Settings. Tap the number to open WhatsApp. The status and quote are shown to the customer; your notes stay private.">Custom design requests</Heading>
      {error && <div className="mb-4"><Notice tone="error">{error}</Notice></div>}
      {items && items.length === 0 && <p className="text-white/60">No requests yet.</p>}
      <ul className="space-y-3 list-none p-0">{(items || []).map((r) => <RequestCard key={`${r.id}-${r.status}-${r.quote_amount}-${r.admin_notes}`} row={r} onSaved={reload} />)}</ul>
    </div>
  );
}
