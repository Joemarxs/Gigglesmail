import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Loader2, X } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useSite } from '../lib/site';
import type { Payment } from '../lib/types';
import { Button, ButtonLink } from './ui';

type Phase = 'checking' | 'success' | 'failed' | 'slow';

/** Shown over the page after the Paystack popup reports a payment. It asks our server to confirm it, then says what happened. */
export function PaymentStatus({ reference, returnTo, onClose }: { reference: string; returnTo: string | null; onClose: (credited: boolean) => void }) {
  const { setBalance } = useAuth();
  const site = useSite();
  const [phase, setPhase] = useState<Phase>('checking');
  const [payment, setPayment] = useState<Payment | null>(null);
  const [balance, setBal] = useState<number | null>(null);
  const tries = useRef(0);

  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      tries.current += 1;
      try {
        const res = await api<{ payment: Payment; balance: number }>(`/wallet/payments/verify/${reference}/`);
        if (cancelled) return;
        setPayment(res.payment);
        if (res.payment.status === 'success') { setBal(res.balance); setBalance(res.balance); setPhase('success'); return; }
        if (res.payment.status === 'failed' || res.payment.status === 'abandoned') { setPhase('failed'); return; }
      } catch { /* a network blip: look again below */ }
      if (tries.current >= 20) { setPhase('slow'); return; }
      window.setTimeout(check, 3000);
    };
    check();
    return () => { cancelled = true; };
  }, [reference, setBalance]);

  return (
    <div className="fixed inset-0 z-[300] grid place-items-center bg-black/70 px-4" role="dialog" aria-modal="true" aria-labelledby="pay-status-title">
      <div className="w-full max-w-sm rounded-lg bg-white text-ink p-7 text-center shadow-2xl">
        {phase === 'checking' && (
          <>
            <Loader2 className="w-9 h-9 animate-spin mx-auto text-post" />
            <h2 id="pay-status-title" className="font-display text-xl font-bold mt-4">Confirming your payment</h2>
            <p className="text-ink-soft text-sm mt-2">This takes a few seconds. If you are paying with mobile money, approve the prompt on your phone.</p>
          </>
        )}
        {phase === 'success' && payment && (
          <>
            <span className="inline-grid place-items-center w-12 h-12 rounded-full bg-emerald-100 text-emerald-700"><Check className="w-7 h-7" /></span>
            <h2 id="pay-status-title" className="font-display text-2xl font-bold mt-4">{payment.tokens} tokens added</h2>
            <p className="text-ink-soft mt-1">You now have {balance} tokens.</p>
            <div className="flex flex-col gap-2 mt-6">
              {returnTo
                ? <ButtonLink to={returnTo} onClick={() => { sessionStorage.removeItem('dearly:returnTo'); onClose(true); }}>Back to your card</ButtonLink>
                : <ButtonLink to="/designs" onClick={() => onClose(true)}>Make a card</ButtonLink>}
              <Button variant="outline" onClick={() => onClose(true)}>Stay here</Button>
            </div>
          </>
        )}
        {phase === 'failed' && (
          <>
            <span className="inline-grid place-items-center w-12 h-12 rounded-full bg-stamp-tint text-stamp"><X className="w-7 h-7" /></span>
            <h2 id="pay-status-title" className="font-display text-xl font-bold mt-4">That payment didn't go through</h2>
            <p className="text-ink-soft text-sm mt-2">You haven't been charged tokens or money for it. You can try again.</p>
            <Button className="mt-6" onClick={() => onClose(false)}>Close</Button>
          </>
        )}
        {phase === 'slow' && (
          <>
            <h2 id="pay-status-title" className="font-display text-xl font-bold">Still waiting for confirmation</h2>
            <p className="text-ink-soft text-sm mt-2">
              If money left your account, the tokens are added as soon as Paystack confirms it, usually within minutes.
              {site.support_email ? <> Questions: <a className="underline" href={`mailto:${site.support_email}`}>{site.support_email}</a>, quoting </> : <> Your </>}
              reference <strong className="break-all">{reference}</strong>.
            </p>
            <Link to="/wallet" className="inline-block mt-4 text-post font-semibold underline" onClick={() => onClose(false)}>Check my balance</Link>
          </>
        )}
      </div>
    </div>
  );
}
