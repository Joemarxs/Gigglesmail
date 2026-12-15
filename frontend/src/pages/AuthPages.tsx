import { useState } from 'react';
import { api } from '../lib/api';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Field, Notice, inputClass } from '../components/ui';
import { GoogleButton } from '../components/GoogleButton';
import { useAuth } from '../lib/auth';
import { useSite } from '../lib/site';
import { NightPage, Paper } from '../components/Night';
import { useDocumentTitle } from '../lib/hooks';

function safeNext(next: string | null) {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/cards';
}

function AuthCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <NightPage className="grid place-items-center">
      <img src="/landing/desk.webp" alt="" aria-hidden className="absolute inset-0 w-full h-full object-cover opacity-60" />
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(10,15,30,.35),rgba(10,15,30,.92))]" />
      <div className="relative w-full max-w-md px-4 py-14">
        <img src="/landing/key.webp" alt="" aria-hidden className="absolute -top-1 right-2 sm:-right-14 w-[190px] rotate-[24deg] z-10 pointer-events-none drop-shadow-[0_16px_14px_rgba(0,0,0,.6)]" />
        <Paper className="p-8 sm:p-10" tilt={-0.6}>
          <h1 className="font-serif-elegant italic font-semibold text-4xl sm:text-[44px] leading-none">{title}</h1>
          {children}
        </Paper>
      </div>
    </NightPage>
  );
}

export function LoginPage() {
  useDocumentTitle('Log in');
  const { login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);


  const google = async (credential: string) => {
    setError(null);
    try {
      await loginWithGoogle(credential);
      navigate(safeNext(params.get('next')), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in did not work. Please try again.');
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
      navigate(safeNext(params.get('next')), { replace: true });
    } catch (err) {
      setError(err instanceof Error && err.message !== 'Something went wrong.'
        ? err.message : 'That email and password don\'t match. Check them and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCard title="Log in">
      <GoogleButton onCredential={google} onError={setError} />
      <form onSubmit={submit} className="space-y-5 mt-6">
        {error && <Notice tone="error">{error}</Notice>}
        <Field label="Email" htmlFor="email">
          <input id="email" type="email" autoComplete="email" required className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password" htmlFor="password">
          <input id="password" type="password" autoComplete="current-password" required className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <p className="text-sm -mt-2"><Link to="/forgot-password" className="text-post font-semibold underline">Forgot your password?</Link></p>
        <Button type="submit" busy={busy} className="w-full">Log in</Button>
      </form>
      <p className="text-sm text-ink-soft mt-6">
        New to Giggles Mail? <Link to={`/register?${params.toString()}`} className="text-post font-semibold underline">Create an account</Link>
      </p>
    </AuthCard>
  );
}

export function RegisterPage() {
  useDocumentTitle('Create account');
  const { register, loginWithGoogle } = useAuth();
  const site = useSite();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);


  const google = async (credential: string) => {
    setError(null);
    try {
      await loginWithGoogle(credential);
      navigate(safeNext(params.get('next')), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in did not work. Please try again.');
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await register(email, password, name);
      navigate(safeNext(params.get('next')), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create your account.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCard title="Create your account">
      <p className="text-ink-soft mt-2">{site.free_cards_per_account > 0 ? 'Your first card is free. After that you pay per card, only when you send it.' : 'You pay per card, only when you send it.'}</p>
      <p className="text-xs text-ink-faint mt-2">By creating an account you agree to our <Link to="/terms" target="_blank" className="underline">Terms and Conditions</Link> and <Link to="/privacy" target="_blank" className="underline">Privacy Policy</Link>.</p>
      <GoogleButton onCredential={google} onError={setError} />
      <form onSubmit={submit} className="space-y-5 mt-6">
        {error && <Notice tone="error">{error}</Notice>}
        <Field label="Your name" htmlFor="name" help="Shown only to you.">
          <input id="name" autoComplete="name" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Email" htmlFor="email">
          <input id="email" type="email" autoComplete="email" required className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password" htmlFor="password" help="At least 8 characters, not only numbers.">
          <input id="password" type="password" autoComplete="new-password" minLength={8} required className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <Button type="submit" busy={busy} className="w-full">Create account</Button>
      </form>
      <p className="text-sm text-ink-soft mt-6">
        Already have an account? <Link to={`/login?${params.toString()}`} className="text-post font-semibold underline">Log in</Link>
      </p>
    </AuthCard>
  );
}

export function ForgotPasswordPage() {
  useDocumentTitle('Forgot password');
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      await api('/auth/password/forgot/', { method: 'POST', body: { email }, auth: false });
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send the email. Try again.');
    } finally { setBusy(false); }
  };

  return (
    <AuthCard title="Forgot your password?">
      {sent ? (
        <div className="space-y-4 mt-6">
          <Notice tone="success">If {email} has an account, we've sent a link to choose a new password. It works for one hour.</Notice>
          <p className="text-sm text-ink-soft">Nothing in your inbox? Check spam, or <button type="button" className="text-post font-semibold underline" onClick={() => setSent(false)}>try again</button>.</p>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-5 mt-6">
          <p className="text-ink-soft">Enter your email and we'll send you a link to choose a new password.</p>
          {error && <Notice tone="error">{error}</Notice>}
          <Field label="Email" htmlFor="email">
            <input id="email" type="email" autoComplete="email" required className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Button type="submit" busy={busy} className="w-full">Send reset link</Button>
        </form>
      )}
      <p className="text-sm text-ink-soft mt-6"><Link to="/login" className="text-post font-semibold underline">Back to log in</Link></p>
    </AuthCard>
  );
}

export function ResetPasswordPage() {
  useDocumentTitle('Choose a new password');
  const [params] = useSearchParams();
  const uid = params.get('uid') || '';
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== again) { setError("The two passwords don't match."); return; }
    setBusy(true); setError(null);
    try {
      await api('/auth/password/reset/', { method: 'POST', body: { uid, token, new_password: password }, auth: false });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change your password.');
    } finally { setBusy(false); }
  };

  if (!uid || !token) {
    return (
      <AuthCard title="Link not valid">
        <p className="text-ink-soft mt-4">This reset link is incomplete. <Link to="/forgot-password" className="text-post font-semibold underline">Ask for a new one</Link>.</p>
      </AuthCard>
    );
  }
  return (
    <AuthCard title={done ? 'Password changed' : 'Choose a new password'}>
      {done ? (
        <div className="space-y-5 mt-6">
          <Notice tone="success">Your password has been changed.</Notice>
          <Link to="/login" className="inline-flex w-full items-center justify-center rounded-md bg-stamp text-white font-semibold h-11 hover:bg-stamp-dark">Log in</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-5 mt-6">
          {error && <Notice tone="error">{error} {error.includes('expired') && <Link to="/forgot-password" className="underline font-semibold">Ask for a new link</Link>}</Notice>}
          <Field label="New password" htmlFor="new" help="At least 8 characters, not only numbers.">
            <input id="new" type="password" autoComplete="new-password" minLength={8} required className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Field label="New password again" htmlFor="again">
            <input id="again" type="password" autoComplete="new-password" minLength={8} required className={inputClass} value={again} onChange={(e) => setAgain(e.target.value)} />
          </Field>
          <Button type="submit" busy={busy} className="w-full">Change password</Button>
        </form>
      )}
    </AuthCard>
  );
}
