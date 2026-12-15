/** Paystack's checkout popup. It is opened with the access code our server gets from Paystack, so no public key is needed here. */
interface PopupHandlers { onSuccess: (tx: { reference: string }) => void; onCancel: () => void; onError: (err: { message?: string }) => void }
interface PaystackPopCtor { new (): { resumeTransaction: (accessCode: string, handlers: PopupHandlers) => unknown } }

const SRC = 'https://js.paystack.co/v2/inline.js';
let loading: Promise<PaystackPopCtor> | null = null;

function load(): Promise<PaystackPopCtor> {
  const w = window as unknown as { PaystackPop?: PaystackPopCtor };
  if (w.PaystackPop) return Promise.resolve(w.PaystackPop);
  loading ??= new Promise<PaystackPopCtor>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SRC; s.async = true;
    s.onload = () => (w.PaystackPop ? resolve(w.PaystackPop) : reject(new Error('Paystack did not load')));
    s.onerror = () => { loading = null; s.remove(); reject(new Error('Could not load the payment window')); };
    document.head.appendChild(s);
  });
  return loading;
}

/** Start loading early (for example when the page opens) so the popup appears instantly on click. */
export function preloadPaystack() { load().catch(() => {}); }

/** Opens the popup over the page. Rejects if it cannot be loaded, so the caller can fall back to the full-page checkout. */
export async function openCheckout(accessCode: string, handlers: PopupHandlers) {
  const Pop = await load();
  new Pop().resumeTransaction(accessCode, handlers);
}
