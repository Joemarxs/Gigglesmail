import { useEffect, useRef, useState } from 'react';
import { useSite } from '../lib/site';

interface GoogleId {
  initialize: (o: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: string; auto_select?: boolean }) => void;
  renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
}
declare global { interface Window { google?: { accounts: { id: GoogleId } } } }

const SRC = 'https://accounts.google.com/gsi/client';
let loading: Promise<void> | null = null;

function loadGoogle(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SRC; s.async = true; s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => { loading = null; s.remove(); reject(new Error('Could not load Google')); };
    document.head.appendChild(s);
  });
  return loading;
}

/** Google's own "Continue with Google" button. It shows nothing until the admin has set GOOGLE_CLIENT_ID on the server. */
export function GoogleButton({ onCredential, onError }: { onCredential: (credential: string) => void; onError?: (message: string) => void }) {
  const { google_client_id: clientId } = useSite();
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const handler = useRef(onCredential);
  handler.current = onCredential;

  useEffect(() => {
    if (!clientId) return;
    let cancelled = false;
    loadGoogle().then(() => {
      if (cancelled || !box.current || !window.google) return;
      window.google.accounts.id.initialize({ client_id: clientId, callback: (r) => handler.current(r.credential) });
      const width = Math.min(box.current.parentElement?.clientWidth ?? 320, 400);
      window.google.accounts.id.renderButton(box.current, { type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular', width, logo_alignment: 'center' });
      setReady(true);
    }).catch(() => onError?.('Google sign-in could not load. Check your connection, or use your email and password.'));
    return () => { cancelled = true; };
  }, [clientId, onError]);

  if (!clientId) return null;
  return (
    <div className="mt-6">
      <div ref={box} className="flex justify-center min-h-[44px]" aria-label="Continue with Google" />
      {ready && (
        <div className="flex items-center gap-3 mt-5 text-xs text-ink-faint" aria-hidden>
          <span className="flex-1 h-px bg-ink/15" /> or use your email <span className="flex-1 h-px bg-ink/15" />
        </div>
      )}
    </div>
  );
}
