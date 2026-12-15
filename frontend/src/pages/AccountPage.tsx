import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, tokens } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useDocumentTitle } from '../lib/hooks';
import { Button, Field, Notice, inputClass } from '../components/ui';
import { NightPage, Paper, PageTitle } from '../components/Night';

type Msg = { tone: 'success' | 'error'; text: string } | null;

function ChangePassword() {
  const { user } = useAuth();
  if (user && !user.has_password) {
    return (
      <Paper className="p-6 sm:p-8" tilt={0}>
        <h2 className="font-display text-xl font-bold">Password</h2>
        <p className="text-ink-soft mt-2 max-w-xl">You sign in with Google, so there is no password to change. To also log in with an email and password, use "Forgot your password?" on the log in page and we will email you a link.</p>
      </Paper>
    );
  }
  return <ChangePasswordForm />;
}

function ChangePasswordForm() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (next !== again) { setMsg({ tone: 'error', text: "The two new passwords don't match." }); return; }
    setBusy(true); setMsg(null);
    try {
      // Other devices are signed out by the server; this one is handed fresh tokens so it stays signed in
      const res = await api<{ access: string; refresh: string }>('/auth/password/change/', { method: 'POST', body: { current_password: current, new_password: next } });
      tokens.set(res.access, res.refresh);
      setMsg({ tone: 'success', text: 'Your password has been changed.' });
      setCurrent(''); setNext(''); setAgain('');
    } catch (err) { setMsg({ tone: 'error', text: (err as Error).message }); } finally { setBusy(false); }
  };

  return (
    <Paper className="p-6 sm:p-8" tilt={0}>
      <h2 className="font-display text-xl font-bold">Change password</h2>
      <form onSubmit={submit} className="space-y-4 mt-4 max-w-md">
        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
        <Field label="Current password" htmlFor="cur"><input id="cur" type="password" autoComplete="current-password" required className={inputClass} value={current} onChange={(e) => setCurrent(e.target.value)} /></Field>
        <Field label="New password" htmlFor="new" help="At least 8 characters, not only numbers."><input id="new" type="password" autoComplete="new-password" minLength={8} required className={inputClass} value={next} onChange={(e) => setNext(e.target.value)} /></Field>
        <Field label="New password again" htmlFor="again"><input id="again" type="password" autoComplete="new-password" minLength={8} required className={inputClass} value={again} onChange={(e) => setAgain(e.target.value)} /></Field>
        <Button type="submit" busy={busy}>Change password</Button>
      </form>
    </Paper>
  );
}

function DeleteAccount() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');   // the password, or for Google-only accounts the email address
  const [sure, setSure] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      await api('/auth/account/delete/', { method: 'POST', body: user?.has_password === false ? { confirm_email: password } : { password } });
      logout();
      navigate('/', { replace: true });
    } catch (err) { setMsg({ tone: 'error', text: (err as Error).message }); setBusy(false); }
  };

  return (
    <Paper className="p-6 sm:p-8" tilt={0}>
      <h2 className="font-display text-xl font-bold">Delete your account</h2>
      <p className="text-ink-soft mt-2 max-w-xl">
        This removes your account for good: your cards (and their share links), photos, voice notes and tokens. It can't be undone.
        {user && user.token_balance > 0 ? ` You still have ${user.token_balance} unused token${user.token_balance === 1 ? '' : 's'}, and they will be lost.` : ''}
      </p>
      {!open ? (
        <Button variant="outline" className="mt-4" onClick={() => setOpen(true)}>Delete my account</Button>
      ) : (
        <form onSubmit={submit} className="space-y-4 mt-4 max-w-md">
          {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
          <Field label={user?.has_password === false ? 'Type your email address to confirm' : 'Enter your password to confirm'} htmlFor="del"><input id="del" type={user?.has_password === false ? 'email' : 'password'} autoComplete={user?.has_password === false ? 'off' : 'current-password'} required className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={sure} onChange={(e) => setSure(e.target.checked)} /> I understand my cards and tokens will be deleted permanently.</label>
          <div className="flex gap-3">
            <Button type="submit" busy={busy} disabled={!sure || !password}>Delete everything</Button>
            <Button type="button" variant="ghost" onClick={() => { setOpen(false); setPassword(''); setSure(false); setMsg(null); }}>Keep my account</Button>
          </div>
        </form>
      )}
    </Paper>
  );
}

export default function AccountPage() {
  useDocumentTitle('Account');
  const { user } = useAuth();
  return (
    <NightPage>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-14 pb-16 space-y-6">
        <PageTitle title="Account" note={user?.email ?? ''} />
        <div className="space-y-6 mt-8">
          <ChangePassword />
          <DeleteAccount />
        </div>
      </div>
    </NightPage>
  );
}
