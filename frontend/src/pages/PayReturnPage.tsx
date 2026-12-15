import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, Loader2, X } from 'lucide-react';
import { api } from '../lib/api';
import { useSite } from '../lib/site';
import { useDocumentTitle } from '../lib/hooks';
import type { Payment } from '../lib/types';
import { ButtonLink } from '../components/ui';
import { NightPage, Paper } from '../components/Night';

type Phase = 'checking' | 'success' | 'failed' | 'slow';

/** Paystack's full-page checkout sends people back here. We confirm the payment with the server (it checks with Paystack itself). */
export default function PayReturnPage() {
  useDocumentTitle('Confirming payment');
  const [params] = useSearchParams();
  const reference = params.get('reference') || params.get('trxref') || '';
  const site = useSite();
  const [phase, setPhase] = useState<Phase>('checking');
  const [slug, setSlug] = useState<string | null>(null);
  const attempts = useRef(0);

  useEffect(() => {
    if (!reference) { setPhase('failed'); return; }
    let cancelled = false;
    const check = async () => {
      attempts.current += 1;
      try {
        const res = await api<{ payment: Payment; card_slug: string | null }>(`/wallet/payments/verify/${reference}/`);
        if (cancelled) return;
        if (res.payment.status === 'success') { setSlug(res.card_slug); setPhase('success'); return; }
        if (res.payment.status === 'failed' || res.payment.status === 'abandoned') { setPhase('failed'); return; }
      } catch { /* network blip: try again below */ }
      if (attempts.current >= 20) { setPhase('slow'); return; }   // M-Pesa can take a moment, so look again for about a minute
      window.setTimeout(check, 3000);
    };
    check();
    return () => { cancelled = true; };
  }, [reference]);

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
      {phase === 'success' && (
        <>
          <span className="inline-grid place-items-center w-14 h-14 rounded-full bg-emerald-100 text-emerald-700"><Check className="w-8 h-8" /></span>
          <h1 className="font-display text-3xl font-bold mt-5">Paid. Your card is live.</h1>
          <p className="text-ink-soft mt-2">Next, share the link with them.</p>
          <div className="flex flex-col gap-3 mt-8">
            {slug ? <ButtonLink to={`/cards/${slug}/share?new=1`}>Share your card</ButtonLink> : <ButtonLink to="/cards">My cards</ButtonLink>}
          </div>
        </>
      )}
      {phase === 'failed' && (
        <>
          <span className="inline-grid place-items-center w-14 h-14 rounded-full bg-stamp-tint text-stamp"><X className="w-8 h-8" /></span>
          <h1 className="font-display text-2xl font-bold mt-5">That payment didn't go through</h1>
          <p className="text-ink-soft mt-2">You haven't been charged for it. Your card is saved, so you can try again.</p>
          <ButtonLink to="/cards" className="mt-8">Back to my cards</ButtonLink>
        </>
      )}
      {phase === 'slow' && (
        <>
          <h1 className="font-display text-2xl font-bold">Still waiting for confirmation</h1>
          <p className="text-ink-soft mt-2">
            If money left your account, your card goes live as soon as Paystack confirms it, usually within minutes.
            {site.support_email ? <> Or email <a className="underline" href={`mailto:${site.support_email}`}>{site.support_email}</a> with
            reference <strong className="break-all">{reference}</strong></> : <> Your payment reference is <strong className="break-all">{reference}</strong></>}.
          </p>
          <Link to="/cards" className="inline-block mt-6 text-post font-semibold underline">Back to my cards</Link>
        </>
      )}
    </div>
    </Paper>
    </NightPage>
  );
}
