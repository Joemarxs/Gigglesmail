import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, chargeNote, formatMoney, shownPrice } from '../lib/api';
import { useAuth } from '../lib/auth';
import { RETURN_KEY, useDocumentTitle } from '../lib/hooks';
import type { LedgerEntry, Payment, TokenPackage } from '../lib/types';
import { Button, Notice, Spinner } from '../components/ui';
import { PaymentStatus } from '../components/PaymentStatus';
import { openCheckout, preloadPaystack } from '../lib/paystack';
import { Backdrop, NightPage, Paper, PageTitle } from '../components/Night';

interface WalletData { balance: number; expiry_days: number; expiring: { tokens: number; expires_at: string }[]; transactions: LedgerEntry[]; pricing: { voice_note: number; custom_music: number } }

const KIND: Record<LedgerEntry['kind'], string> = {
  purchase: 'Bought', spend: 'Spent', welcome: 'Welcome gift', refund: 'Refund', adjustment: 'Adjustment', expired: 'Expired',
};
const CHANNEL: Record<string, string> = { mobile_money: 'Mobile money', card: 'Card', bank: 'Bank', bank_transfer: 'Bank transfer', apple_pay: 'Apple Pay' };

function when(iso: string) {
  return new Date(iso).toLocaleString('en-KE', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

export default function WalletPage() {
  useDocumentTitle('Tokens');
  const { setBalance } = useAuth();
  const [params] = useSearchParams();
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [packages, setPackages] = useState<TokenPackage[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [buying, setBuying] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [paying, setPaying] = useState<string | null>(null);   // reference of a payment the popup just reported
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(preloadPaystack, []);
  useEffect(() => {
    const from = params.get('from');
    if (from && from.startsWith('/') && !from.startsWith('//')) sessionStorage.setItem(RETURN_KEY, from);
    Promise.all([
      api<WalletData>('/wallet/'),
      api<TokenPackage[]>('/wallet/packages/', { auth: false }),
      api<Payment[]>('/wallet/payments/'),
    ]).then(([w, p, h]) => { setWallet(w); setBalance(w.balance); setPackages(p); setPayments(h); })
      .catch((e) => setError(e.message));
  }, [params, setBalance, reloadKey]);

  const buy = async (pkg: TokenPackage) => {
    setBuying(pkg.id);
    setError(null);
    try {
      const res = await api<{ reference: string; authorization_url: string; access_code: string | null }>('/wallet/payments/initialize/', { method: 'POST', body: { package_id: pkg.id } });
      try {
        if (!res.access_code) throw new Error('no access code');
        await openCheckout(res.access_code, {
          onSuccess: (tx) => { setBuying(null); setPaying(tx.reference || res.reference); },
          onCancel: () => { setBuying(null); setReloadKey((k) => k + 1); },
          onError: (err) => { setBuying(null); setError(err.message || 'The payment window ran into a problem. Please try again.'); },
        });
        setBuying(null);   // the popup is open; the buttons come back to life behind it
      } catch {
        window.location.assign(res.authorization_url);   // the popup could not open (blocked script): use the full-page checkout
      }
    } catch (e) {
      setError((e as Error).message);
      setBuying(null);
    }
  };

  if (!wallet && !error) return <NightPage><Spinner /></NightPage>;
  const returnTo = sessionStorage.getItem(RETURN_KEY);

  return (
    <NightPage>
    <Backdrop src="/landing/bg-tokens.webp" pos="30% 45%" className="h-[380px] sm:h-[460px]" dim={0.45} />
    <div className="relative max-w-5xl mx-auto px-4 sm:px-6 pt-14 pb-12">
      <PageTitle title="Tokens" note="a brass heart for every card you send" />
      {wallet && (
        <p className="mt-4 text-lg text-white/80 flex items-center gap-3">
          <img src="/landing/token.webp" alt="" className="w-12 h-12 object-contain drop-shadow-[0_6px_8px_rgba(0,0,0,.6)]" />
          <span>You have <strong className="text-white font-display text-4xl align-middle mx-1">{wallet.balance}</strong> {wallet.balance === 1 ? 'token' : 'tokens'}.</span>
        </p>
      )}
      {wallet && (
        <p className="mt-2 text-sm text-white/65">
          {wallet.expiring.length > 0
            ? <>Unused tokens expire {wallet.expiry_days} days after you get them. {wallet.expiring.map((x, i) => (
                <span key={i}>{i > 0 ? ' Then ' : 'Next: '}{x.tokens} on {new Date(x.expires_at).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}.</span>))}</>
            : `Tokens expire ${wallet.expiry_days} days after you get them.`}
        </p>
      )}
      {error && <div className="mt-6"><Notice tone="error">{error}</Notice></div>}

      <section className="mt-24 sm:mt-32">
        <h2 className="font-serif-elegant italic font-semibold text-4xl">Buy tokens</h2>
        <p className="text-white/70 mt-2">
          {packages[0]?.display_currency && packages[0].display_currency !== packages[0].currency
            ? 'Prices are in US dollars. Your card is charged the same amount in Kenyan shillings (KES), the currency our payment provider uses, and your bank converts it. Tokens expire ' + (wallet?.expiry_days ?? 30) + ' days after you get them.'
            : 'Pay by card, mobile money or bank. Paystack shows every option at checkout. Tokens expire ' + (wallet?.expiry_days ?? 30) + ' days after you get them.'}
        </p>
        <div className="grid sm:grid-cols-3 gap-5 mt-6">
          {packages.map((p) => (
            <Paper key={p.id} className={`p-6 flex flex-col relative ${p.is_featured ? 'ring-2 ring-[#F4C77E]' : ''}`} tilt={p.is_featured ? 0 : (p.id % 2 ? -0.7 : 0.7)}>
              <img src="/landing/token.webp" alt="" aria-hidden className="absolute -top-5 -right-3 w-16 h-16 object-contain rotate-12 drop-shadow-[0_8px_8px_rgba(0,0,0,.45)]" />
              {p.is_featured && <span className="self-start rounded-full bg-seal text-ink text-[11px] font-bold px-2.5 py-0.5 mb-2">Most picked</span>}
              <h3 className="font-display text-xl font-bold">{p.name}</h3>
              <p className="text-sm text-ink-faint mt-0.5">{p.tagline}</p>
              <p className="font-display text-5xl font-extrabold mt-5 leading-none" style={{ fontVariationSettings: "'wdth' 80" }}>{p.tokens}</p>
              <p className="text-sm text-ink-soft">tokens, {formatMoney(Math.round(((p.display_price ?? p.price) / p.tokens) * (p.display_currency === 'USD' ? 100 : 10)) / (p.display_currency === 'USD' ? 100 : 10), p.display_currency ?? p.currency)} each</p>
              <Button className="mt-6 w-full" variant={p.is_featured ? 'primary' : 'ink'} busy={buying === p.id} disabled={buying !== null} onClick={() => buy(p)}>
                Pay {shownPrice(p)}
              </Button>
              {chargeNote(p) && <p className="text-xs text-ink-faint text-center mt-2">{chargeNote(p)} at checkout</p>}
            </Paper>
          ))}
        </div>
        <p className="text-sm text-white/55 mt-4">
          Designs cost 2 to 3 tokens. A voice note or your own song adds {wallet?.pricing.voice_note ?? 1} token each.
        </p>
      </section>

      <div className="grid lg:grid-cols-2 gap-10 mt-14">
        <section>
          <h2 className="font-serif-elegant italic font-semibold text-3xl">History</h2>
          {wallet && wallet.transactions.length === 0 && <p className="text-white/70 mt-3">Nothing here yet.</p>}
          <ul className="mt-3 paper-sheet divide-y divide-[#b9a27a]/50">
            {wallet?.transactions.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium truncate">{t.card_slug ? <Link className="hover:underline" to={`/cards/${t.card_slug}/edit`}>{t.description}</Link> : t.description}</p>
                  <p className="text-ink-faint">{KIND[t.kind]}, {when(t.created_at)}</p>
                </div>
                <span className={`font-display text-lg font-bold ${t.amount > 0 ? 'text-emerald-700' : 'text-ink'}`}>{t.amount > 0 ? `+${t.amount}` : t.amount}</span>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="font-serif-elegant italic font-semibold text-3xl">Payments</h2>
          {payments.length === 0 && <p className="text-white/70 mt-3">You haven't paid for tokens yet.</p>}
          <ul className="mt-3 paper-sheet divide-y divide-[#b9a27a]/50">
            {payments.map((p) => (
              <li key={p.reference} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium">{p.package_name}, {p.tokens} tokens</p>
                  <p className="text-ink-faint">{when(p.created_at)}{p.channel ? `, ${CHANNEL[p.channel] || p.channel}` : ''}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold">{p.shown_currency && p.shown_amount ? formatMoney(Number(p.shown_amount), p.shown_currency) : formatMoney(p.amount, p.currency)}</p>
                  {p.shown_currency && p.shown_amount && <p className="text-xs text-ink-faint">charged {formatMoney(p.amount, p.currency)}</p>}
                  <p className={`text-xs font-semibold ${p.status === 'success' ? 'text-emerald-700' : p.status === 'pending' ? 'text-ink-faint' : 'text-stamp'}`}>
                    {p.status === 'success' ? 'Paid' : p.status === 'pending' ? 'Not completed' : p.status === 'abandoned' ? 'Cancelled' : 'Failed'}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
    {paying && <PaymentStatus reference={paying} returnTo={returnTo} onClose={() => { setPaying(null); setReloadKey((k) => k + 1); }} />}
    </NightPage>
  );
}
