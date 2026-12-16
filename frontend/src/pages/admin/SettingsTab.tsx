import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { setSiteCache, type SiteInfo } from '../../lib/site';
import { Button, Notice } from '../../components/ui';
import { Heading, adminInput, panel } from './shared';

type AdminSite = Omit<SiteInfo, 'google_client_id'> & { usd_kes_rate: string; card_fee_percent: string; sample_options: { key: string; name: string }[] };

export function SettingsTab() {
  const [saved, setSaved] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [rate, setRate] = useState('');
  const [fee, setFee] = useState('0');
  const [savedFee, setSavedFee] = useState<string | null>(null);
  const [savedRate, setSavedRate] = useState<string | null>(null);
  const [lifetime, setLifetime] = useState('365');
  const [free, setFree] = useState('1');
  const [savedPolicy, setSavedPolicy] = useState('');
  const [sample, setSample] = useState('');
  const [savedSample, setSavedSample] = useState<string | null>(null);
  const [options, setOptions] = useState<{ key: string; name: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    api<AdminSite>('/admin/site/').then((r) => { setSaved(r.support_email); setEmail(r.support_email); setSample(r.sample_card_key); setSavedSample(r.sample_card_key); setOptions(r.sample_options); setRate(r.usd_kes_rate); setFee(String(Number(r.card_fee_percent))); setSavedFee(String(Number(r.card_fee_percent))); setSavedRate(r.usd_kes_rate); setLifetime(String(r.card_lifetime_days)); setFree(String(r.free_cards_per_account)); setSavedPolicy(`${r.card_lifetime_days}/${r.free_cards_per_account}`); })
      .catch((e) => setMsg({ tone: 'error', text: e.message }));
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      const r = await api<AdminSite>('/admin/site/', { method: 'PATCH', body: { support_email: email, sample_card_key: sample, usd_kes_rate: rate, card_fee_percent: fee, card_lifetime_days: Number(lifetime), free_cards_per_account: Number(free) } });
      setSaved(r.support_email); setEmail(r.support_email); setSample(r.sample_card_key); setSavedSample(r.sample_card_key); setRate(r.usd_kes_rate); setFee(String(Number(r.card_fee_percent))); setSavedFee(String(Number(r.card_fee_percent))); setSavedRate(r.usd_kes_rate); setLifetime(String(r.card_lifetime_days)); setFree(String(r.free_cards_per_account)); setSavedPolicy(`${r.card_lifetime_days}/${r.free_cards_per_account}`);
      setSiteCache({ support_email: r.support_email, sample_card_key: r.sample_card_key, free_cards_per_account: r.free_cards_per_account, card_lifetime_days: r.card_lifetime_days });
      setMsg({ tone: 'success', text: 'Saved. The site now uses these settings.' });
    } catch (err) { setMsg({ tone: 'error', text: (err as Error).message }); } finally { setBusy(false); }
  };

  return (
    <div>
      <Heading note="Details shown to everyone who visits the site.">Settings</Heading>
      <form onSubmit={save} className={`${panel} p-5 max-w-xl`}>
        <label className="block">
          <span className="block text-sm font-semibold mb-1">Support email</span>
          <span className="block text-xs text-white/55 mb-2">Shown in the footer and on the payment help message. New custom design requests are also emailed here, so use an address you check. If it is empty, nothing is shown and no request emails are sent (requests still appear under Requests).</span>
          <input type="email" className={`${adminInput} w-full`} value={email} placeholder="help@yourdomain.com" onChange={(e) => setEmail(e.target.value)} disabled={saved === null && !msg} />
        </label>
        <label className="block mt-5">
          <span className="block text-sm font-semibold mb-1">US dollar rate</span>
          <span className="block text-xs text-white/55 mb-2">How many Kenyan shillings make one US dollar. Used to show a dollar price to people outside Kenya for any design where you have not typed a dollar price (set design prices in the Cards tab). They are still charged in KES.</span>
          <span className="flex items-center gap-2 text-sm text-white/70">1 USD = <input type="number" min={1} step="0.01" className={`${adminInput} w-32`} value={rate} onChange={(e) => setRate(e.target.value)} disabled={savedRate === null} /> KES</span>
        </label>
        <label className="block mt-5">
          <span className="block text-sm font-semibold mb-1">Card processing fee</span>
          <span className="block text-xs text-white/55 mb-2">How much higher the price is, in percent, when someone pays by card. It shows as its own line, "Card processing fee", and is added to the total. M-Pesa payments never get it. 0 means no extra.</span>
          <span className="flex items-center gap-2 text-sm text-white/70"><input type="number" min={0} max={30} step="0.01" className={`${adminInput} w-28`} value={fee} onChange={(e) => setFee(e.target.value)} disabled={savedFee === null} /> %</span>
        </label>
        <label className="block mt-5">
          <span className="block text-sm font-semibold mb-1">How long a card stays open when no lengths are set</span>
          <span className="block text-xs text-white/55 mb-2">Only used if you have not added lengths in the Durations tab. In days; 365 is one year, 0 keeps cards open for good.</span>
          <span className="flex items-center gap-2 text-sm text-white/70"><input type="number" min={0} max={3650} className={`${adminInput} w-28`} value={lifetime} onChange={(e) => setLifetime(e.target.value)} disabled={!savedPolicy} /> days</span>
        </label>
        <label className="block mt-5">
          <span className="block text-sm font-semibold mb-1">Free cards for each new account</span>
          <span className="block text-xs text-white/55 mb-2">How many cards a person can send without paying, on any design. 0 means everyone pays from the first card.</span>
          <input type="number" min={0} max={100} className={`${adminInput} w-28`} value={free} onChange={(e) => setFree(e.target.value)} disabled={!savedPolicy} />
        </label>
        <label className="block mt-5">
          <span className="block text-sm font-semibold mb-1">Landing page sample</span>
          <span className="block text-xs text-white/55 mb-2">The design that opens when someone presses "Open a sample" on the home page.</span>
          <select className={`${adminInput} w-full`} value={sample} onChange={(e) => setSample(e.target.value)} disabled={savedSample === null}>
            {options.map((o) => <option key={o.key} value={o.key}>{o.name}</option>)}
          </select>
        </label>
        <div className="mt-4 flex items-center gap-3">
          <Button size="sm" type="submit" busy={busy} disabled={saved === null || (email.trim().toLowerCase() === saved && sample === savedSample && rate === savedRate && fee === savedFee && `${lifetime}/${free}` === savedPolicy)}>Save</Button>
        </div>
        {msg && <div className="mt-3"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
      </form>
    </div>
  );
}
