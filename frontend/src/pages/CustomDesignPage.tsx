import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { api, formatMoney } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useDocumentTitle } from '../lib/hooks';
import type { DesignRequest } from '../lib/types';
import { Button, Field, Notice, inputClass } from '../components/ui';
import { Backdrop, NightPage, Paper, PageTitle } from '../components/Night';

const STATUS: Record<string, string> = {
  new: 'Received', quoted: 'Quote sent', in_progress: 'Being designed', delivered: 'Delivered', cancelled: 'Cancelled',
};
const OCCASIONS = ['Wedding invitation', 'Engagement or traditional ceremony', 'Graduation', 'Birthday', 'Baby shower', 'Memorial or funeral programme', 'Fundraiser or charity event', 'Company greeting', 'Something else'];

export default function CustomDesignPage() {
  useDocumentTitle('Custom design');
  const { user } = useAuth();
  const [past, setPast] = useState<DesignRequest[]>([]);
  const [form, setForm] = useState({ occasion: OCCASIONS[0], recipient_name: '', brief: '', needed_by: '', budget: '', contact: user?.phone || '' });
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { if (user) api<DesignRequest[]>('/design-requests/').then(setPast).catch(() => {}); }, [user]);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const created = await api<DesignRequest>('/design-requests/', { method: 'POST', body: { ...form, needed_by: form.needed_by || null } });
      setPast((p) => [created, ...p]);
      setSent(true);
      setForm((f) => ({ ...f, recipient_name: '', brief: '', needed_by: '', budget: '' }));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <NightPage>
    <Backdrop src="/landing/bg-sketch.webp" pos="center 40%" className="h-[380px] sm:h-[460px]" dim={0.55} />
    <div className="relative max-w-5xl mx-auto px-4 sm:px-6 pt-14 pb-14 grid lg:grid-cols-[1.1fr_0.9fr] gap-10">
      <div className="lg:col-span-2">
        <PageTitle title="Custom design" note="drawn by hand, just for them" />
        <p className="text-white/80 mt-4 max-w-lg leading-relaxed">
          Tell us about the occasion and who it's for. We design it, you approve it, and it opens like any Giggles Mail card with your music, voice note, link and QR code.
          We reply with a price within a day.
        </p>

      </div>
      <Paper className="p-6 sm:p-8" tilt={-0.4}>
        {sent && <div className="mb-6"><Notice tone="success"><span className="inline-flex items-center gap-2"><Check className="w-4 h-4" /> Request received. We'll message you on WhatsApp ({form.contact}) to confirm details.</span></Notice></div>}

        <form onSubmit={submit} className="space-y-5">
          {error && <Notice tone="error">{error}</Notice>}
          <Field label="What's the occasion?" htmlFor="occasion">
            <select id="occasion" className={inputClass} value={form.occasion} onChange={set('occasion')}>
              {OCCASIONS.map((o) => <option key={o}>{o}</option>)}
            </select>
          </Field>
          <Field label="Who is it for?" htmlFor="recipient" help="A name, or a couple's names.">
            <input id="recipient" className={inputClass} maxLength={80} value={form.recipient_name} onChange={set('recipient_name')} />
          </Field>
          <Field label="Tell us what you imagine" htmlFor="brief" help="Colours, mood, wording, anything you've seen and liked. Include dates and venues for events.">
            <textarea id="brief" required rows={6} className={inputClass} value={form.brief} onChange={set('brief')} />
          </Field>
          <div className="grid sm:grid-cols-2 gap-5">
            <Field label="Needed by" htmlFor="needed">
              <input id="needed" type="date" className={inputClass} value={form.needed_by} onChange={set('needed_by')} min={new Date().toISOString().slice(0, 10)} />
            </Field>
            <Field label="Budget (optional)" htmlFor="budget">
              <input id="budget" className={inputClass} maxLength={60} placeholder="e.g. $50" value={form.budget} onChange={set('budget')} />
            </Field>
          </div>
          <Field label="WhatsApp number or username" htmlFor="contact" help="Share the number or WhatsApp username you want us to reach you on. We'll message you to confirm details.">
            <input id="contact" required autoComplete="tel" className={inputClass} maxLength={80} minLength={3} placeholder="07XX XXX XXX or @username" value={form.contact} onChange={set('contact')} />
          </Field>
          <Button type="submit" size="lg" busy={busy}>Send request</Button>
        </form>
      </Paper>

      <aside>
        <h2 className="font-serif-elegant italic font-semibold text-3xl">Your requests</h2>
        {past.length === 0 && <p className="text-white/70 mt-3 text-sm">Nothing yet.</p>}
        <ul className="mt-3 space-y-3">
          {past.map((r) => (
            <li key={r.id} className="paper-sheet p-4">
              <div className="flex items-start justify-between gap-3">
                <p className="font-semibold">{r.occasion}{r.recipient_name ? `, ${r.recipient_name}` : ''}</p>
                <span className="text-xs font-bold text-post whitespace-nowrap">{STATUS[r.status] || r.status}</span>
              </div>
              <p className="text-sm text-ink-soft mt-1 line-clamp-2">{r.brief}</p>
              {r.quote_amount != null && <p className="text-sm font-semibold mt-2">Quote: {formatMoney(r.quote_amount)}</p>}
            </li>
          ))}
        </ul>
      </aside>
    </div>
    </NightPage>
  );
}
