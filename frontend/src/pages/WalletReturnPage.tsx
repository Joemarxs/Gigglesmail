import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, Loader2, X } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useSite } from '../lib/site';
import { RETURN_KEY, useDocumentTitle } from '../lib/hooks';
import type { Payment } from '../lib/types';
import { ButtonLink } from '../components/ui';
import { NightPage, Paper } from '../components/Night';

type Phase = 'checking' | 'success' | 'failed' | 'slow';

/** Paystack sends people back here. We confirm the payment with the server (it checks with Paystack itself). */
export default function WalletReturnPage() {
  useDocumentTitle('Confirming payment');
  const [params] = useSearchParams();
  const reference = params.get('reference') || params.get('trxref') || '';
  const { setBalance } = useAuth();
  const site = useSite();
  const [phase, setPhase] = useState<Phase>('checking');
  const [payment, setPayment] = useState<Payment | null>(null);
  const [balance, setBal] = useState<number | null>(null);
  const attempts = useRef(0);
  const returnTo = sessionStorage.getItem(RETURN_KEY);

  useEffect(() => {
    if (!reference) { setPhase('failed'); return; }
    let cancelled = false;
    const check = async () => {
      attempts.current += 1;
      try {
        const res = await api<{ payment: Payment; balance: number }>(`/wallet/payments/verify/${reference}/`);
        if (cancelled) return;
        setPayment(res.payment);
        if (res.payment.status === 'success') {
          setBal(res.balance);
          setBalance(res.balance);
          setPhase('success');
          return;
        }
        if (res.payment.status === 'failed' || res.payment.status === 'abandoned') { setPhase('failed'); return; }
      } catch { /* network blip: try again below */ }
      // M-Pesa can take a moment to confirm, so look again for about a minute
      if (attempts.current >= 20) { setPhase('slow'); return; }
      window.setTimeout(check, 3000);
    };
    check();
    return () => { cancelled = true; };
  }, [reference, setBalance]);

  return (
    <NightPage className="grid place-items-center">
    <Paper className="relative w-[min(92vw,28rem)] my-16 px-6 py-12 text-center" tilt={-0.6}>
    <div>
      {phase === 'checking' && (
        <>
          <Loader2 className="w-10 h-10 animate-spin mx-auto text-post" />
          <h1 className="font-display text-2xl font-bold mt-5">Confirming your payment</h1>
          <p className="text-ink-soft mt-2">If you're paying with mobile money, approve the prompt on your phone. This page updates by itself.</p>
        </>
      )}
      {phase === 'success' && payment && (
        <>
          <span className="inline-grid place-items-center w-14 h-14 rounded-full bg-emerald-100 text-emerald-700"><Check className="w-8 h-8" /></span>
          <h1 className="font-display text-3xl font-bold mt-5">{payment.tokens} tokens added</h1>
          <p className="text-ink-soft mt-2">You now have {balance} tokens.</p>
          <div className="flex flex-col gap-3 mt-8">
            {returnTo && <ButtonLink to={returnTo} onClick={() => sessionStorage.removeItem(RETURN_KEY)}>Back to your card</ButtonLink>}
            <ButtonLink to="/designs" variant={returnTo ? 'outline' : 'primary'}>Make a card</ButtonLink>
          </div>
        </>
      )}
      {phase === 'failed' && (
        <>
          <span className="inline-grid place-items-center w-14 h-14 rounded-full bg-stamp-tint text-stamp"><X className="w-8 h-8" /></span>
          <h1 className="font-display text-2xl font-bold mt-5">That payment didn't go through</h1>
          <p className="text-ink-soft mt-2">You haven't been charged tokens or money for it. You can try again.</p>
          <ButtonLink to="/wallet" className="mt-8">Back to tokens</ButtonLink>
        </>
      )}
      {phase === 'slow' && (
        <>
          <h1 className="font-display text-2xl font-bold">Still waiting for confirmation</h1>
          <p className="text-ink-soft mt-2">
            If money left your account, the tokens will be added as soon as Paystack confirms it, usually within minutes.
            Check your balance on the tokens page{site.support_email ? <>, or email <a className="underline" href={`mailto:${site.support_email}`}>{site.support_email}</a> with
            reference <strong className="break-all">{reference}</strong></> : <>. Your payment reference is <strong className="break-all">{reference}</strong></>}.
          </p>
          <Link to="/wallet" className="inline-block mt-6 text-post font-semibold underline">Check my balance</Link>
        </>
      )}
    </div>
    </Paper>
    </NightPage>
  );
}
