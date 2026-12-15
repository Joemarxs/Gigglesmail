import { useEffect, useRef, useState } from 'react';
import { Check, Loader2, X } from 'lucide-react';
import { api } from '../lib/api';
import { useSite } from '../lib/site';
import type { Payment } from '../lib/types';
import { Button } from './ui';

type Phase = 'checking' | 'success' | 'failed' | 'slow';

/** Shown over the page after the Paystack popup reports a payment. It asks our server to confirm it, then says what happened.
 *  onClose gets the card's slug when the payment worked (the card is live), or null otherwise. */
export function PaymentStatus({ reference, onClose }: { reference: string; onClose: (cardSlug: string | null) => void }) {
  const site = useSite();
  const [phase, setPhase] = useState<Phase>('checking');
  const [slug, setSlug] = useState<string | null>(null);
  const tries = useRef(0);

  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      tries.current += 1;
      try {
        const res = await api<{ payment: Payment; card_slug: string | null }>(`/wallet/payments/verify/${reference}/`);
        if (cancelled) return;
        if (res.payment.status === 'success') { setSlug(res.card_slug); setPhase('success'); return; }
        if (res.payment.status === 'failed' || res.payment.status === 'abandoned') { setPhase('failed'); return; }
      } catch { /* a network blip: look again below */ }
      if (tries.current >= 20) { setPhase('slow'); return; }
      window.setTimeout(check, 3000);
    };
    check();
    return () => { cancelled = true; };
  }, [reference]);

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
        {phase === 'success' && (
          <>
            <span className="inline-grid place-items-center w-12 h-12 rounded-full bg-emerald-100 text-emerald-700"><Check className="w-7 h-7" /></span>
            <h2 id="pay-status-title" className="font-display text-2xl font-bold mt-4">Paid. Your card is live.</h2>
            <p className="text-ink-soft mt-1">Next, share the link with them.</p>
            <Button className="mt-6 w-full" onClick={() => onClose(slug)}>Share your card</Button>
          </>
        )}
        {phase === 'failed' && (
          <>
            <span className="inline-grid place-items-center w-12 h-12 rounded-full bg-stamp-tint text-stamp"><X className="w-7 h-7" /></span>
            <h2 id="pay-status-title" className="font-display text-xl font-bold mt-4">That payment didn't go through</h2>
            <p className="text-ink-soft text-sm mt-2">You haven't been charged for it. Your card is saved, so you can try again.</p>
            <Button className="mt-6" onClick={() => onClose(null)}>Close</Button>
          </>
        )}
        {phase === 'slow' && (
          <>
            <h2 id="pay-status-title" className="font-display text-xl font-bold">Still waiting for confirmation</h2>
            <p className="text-ink-soft text-sm mt-2">
              If money left your account, your card goes live as soon as Paystack confirms it, usually within minutes.
              {site.support_email ? <> Questions: <a className="underline" href={`mailto:${site.support_email}`}>{site.support_email}</a>, quoting </> : <> Your </>}
              reference <strong className="break-all">{reference}</strong>.
            </p>
            <Button className="mt-5" variant="outline" onClick={() => onClose(null)}>Close</Button>
          </>
        )}
      </div>
    </div>
  );
}
