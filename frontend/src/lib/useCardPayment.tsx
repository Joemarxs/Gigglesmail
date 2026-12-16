import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { openCheckout, preloadPaystack } from './paystack';
import { PaymentStatus } from '../components/PaymentStatus';

interface Init { reference: string; authorization_url: string; access_code: string | null }

/** Pays for one card: opens Paystack, then shows the confirmation. `pay(slug)` starts it; render `status` somewhere on the page. */
export function useCardPayment(onPaid: (cardSlug: string) => void, onClosed?: () => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState<string | null>(null);   // reference of a payment the popup just reported

  useEffect(preloadPaystack, []);

  const pay = useCallback(async (slug: string, duration?: number | null, method?: string) => {
    setBusy(true); setError(null);
    try {
      const res = await api<Init>('/wallet/payments/initialize/', { method: 'POST', body: { card: slug, duration: duration ?? undefined, method } });
      try {
        if (!res.access_code) throw new Error('no access code');
        await openCheckout(res.access_code, {
          onSuccess: (tx) => { setBusy(false); setChecking(tx.reference || res.reference); },
          onCancel: () => { setBusy(false); },
          onError: (err) => { setBusy(false); setError(err.message || 'The payment window ran into a problem. Please try again.'); },
        });
        setBusy(false);   // the popup is open behind which the button comes back to life
      } catch {
        window.location.assign(res.authorization_url);   // popup blocked: use the full-page checkout
      }
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }, []);

  const status = checking ? (
    <PaymentStatus reference={checking} onClose={(slug) => { setChecking(null); if (slug) onPaid(slug); else onClosed?.(); }} />
  ) : null;

  return { pay, busy, error, setError, status };
}
