import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { Logo } from './Logo';
import { TokenChip, buttonClass } from './ui';
import { useAuth } from '../lib/auth';
import { useSite } from '../lib/site';

const navLinkFor = (dark: boolean) => ({ isActive }: { isActive: boolean }) =>
  `px-3 py-2 rounded-md text-[15px] font-medium ${dark ? (isActive ? 'text-white bg-white/10' : 'text-white/70 hover:text-white') : (isActive ? 'text-ink bg-white' : 'text-ink-soft hover:text-ink')}`;

export function Shell() {
  const { user, logout } = useAuth();
  const site = useSite();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const dark = true;   // every page is the night desk now
  const navLink = navLinkFor(dark);

  const links = (
    <>
      <NavLink to="/designs" className={navLink} onClick={() => setOpen(false)}>Designs</NavLink>
      <NavLink to="/custom" className={navLink} onClick={() => setOpen(false)}>Custom design</NavLink>
      {user && <NavLink to="/cards" className={navLink} onClick={() => setOpen(false)}>My cards</NavLink>}
      {user?.is_staff && <NavLink to="/admin" className={navLink} onClick={() => setOpen(false)}>Admin</NavLink>}
    </>
  );

  return (
    <div className={`min-h-screen flex flex-col ${dark ? 'bg-[#0A0F1E]' : ''}`}>
      <header className={`sticky top-0 z-40 backdrop-blur border-b ${dark ? 'bg-[#070b16]/80 border-white/10 text-white' : 'bg-airmail-paper/90 border-airmail-line'}`}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Logo light={dark} />
          <nav className="hidden md:flex items-center gap-1" aria-label="Main">{links}</nav>
          <div className="hidden md:flex items-center gap-3">
            {user ? (
              <>
                <Link to="/wallet" aria-label="Your tokens"><TokenChip value={user.token_balance} /></Link>
                <Link to="/account" className={`text-sm ${dark ? 'text-white/70 hover:text-white' : 'text-ink-soft hover:text-ink'}`}>Account</Link>
                <button onClick={() => { logout(); navigate('/'); }} className={`text-sm ${dark ? 'text-white/70 hover:text-white' : 'text-ink-soft hover:text-ink'}`}>Log out</button>
              </>
            ) : (
              <>
                <Link to="/login" className={`text-[15px] font-medium ${dark ? 'text-white/70 hover:text-white' : 'text-ink-soft hover:text-ink'}`}>Log in</Link>
                <Link to="/register" className={buttonClass(dark ? 'primary' : 'ink', 'sm')}>Create account</Link>
              </>
            )}
          </div>
          <button className="md:hidden p-2 -mr-2" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Menu">
            {open ? <X /> : <Menu />}
          </button>
        </div>
        {open && (
          <div className={`md:hidden border-t px-4 py-3 flex flex-col gap-1 ${dark ? 'border-white/10 bg-[#070b16]' : 'border-airmail-line bg-airmail-paper'}`}>
            {links}
            {user ? (
              <>
                <NavLink to="/wallet" className={navLink} onClick={() => setOpen(false)}>Tokens: {user.token_balance}</NavLink>
                <NavLink to="/account" className={navLink} onClick={() => setOpen(false)}>Account</NavLink>
                <button onClick={() => { logout(); setOpen(false); navigate('/'); }} className={`text-left px-3 py-2 ${dark ? 'text-white/70' : 'text-ink-soft'}`}>Log out</button>
              </>
            ) : (
              <>
                <NavLink to="/login" className={navLink} onClick={() => setOpen(false)}>Log in</NavLink>
                <NavLink to="/register" className={navLink} onClick={() => setOpen(false)}>Create account</NavLink>
              </>
            )}
          </div>
        )}
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className={`border-t ${dark ? 'border-white/10 bg-[#070b16] text-white/60' : 'border-airmail-line mt-16'}`}>
        <div className={`max-w-6xl mx-auto px-4 sm:px-6 py-10 flex flex-col sm:flex-row gap-6 justify-between text-sm ${dark ? 'text-white/60' : 'text-ink-soft'}`}>
          <div className="space-y-2">
            <Logo light={dark} />
            <p className="max-w-xs">Digital cards that open like real envelopes.</p>
          </div>
          <div className="flex gap-8">
            <div className="flex flex-col gap-2">
              <Link to="/designs" className={dark ? 'hover:text-white' : 'hover:text-ink'}>Designs</Link>
              <Link to="/custom" className={dark ? 'hover:text-white' : 'hover:text-ink'}>Custom design</Link>
              <Link to="/wallet" className={dark ? 'hover:text-white' : 'hover:text-ink'}>Buy tokens</Link>
            </div>
            <div className="flex flex-col gap-2">
              <Link to="/cards" className={dark ? 'hover:text-white' : 'hover:text-ink'}>My cards</Link>
              <Link to="/terms" className={dark ? 'hover:text-white' : 'hover:text-ink'}>Terms and Conditions</Link>
              <Link to="/privacy" className={dark ? 'hover:text-white' : 'hover:text-ink'}>Privacy Policy</Link>
              {site.support_email && <a href={`mailto:${site.support_email}`} className={dark ? 'hover:text-white' : 'hover:text-ink'}>{site.support_email}</a>}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
