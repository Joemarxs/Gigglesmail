import { lazy, Suspense, useEffect, useRef } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider } from './lib/auth';
import { FavoritesProvider } from './lib/favorites';
import { Shell } from './components/Shell';
import { RequireAuth, RequireStaff } from './components/RequireAuth';
import { Spinner } from './components/ui';
import HomePage from './pages/HomePage';
import DesignsPage from './pages/DesignsPage';
import DesignDetailPage from './pages/DesignDetailPage';
// The card editor is part of the main bundle on purpose: no separate file to go missing after a deploy
import NewCardPage from './pages/NewCardPage';
import EditorPage from './pages/EditorPage';
import { ForgotPasswordPage, LoginPage, RegisterPage, ResetPasswordPage } from './pages/AuthPages';

// Heavier pages load on demand so the home page stays quick on mobile data
const ArtPage = lazy(() => import('./pages/ArtPage'));
const PublicCardPage = lazy(() => import('./pages/PublicCardPage'));
const DemoCardPage = lazy(() => import('./pages/DemoCardPage'));
const PreviewFramePage = lazy(() => import('./pages/PreviewFramePage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const SharePage = lazy(() => import('./pages/SharePage'));
const PayReturnPage = lazy(() => import('./pages/PayReturnPage'));
const CustomDesignPage = lazy(() => import('./pages/CustomDesignPage'));
const TermsPage = lazy(() => import('./pages/TermsPage'));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'));
const AccountPage = lazy(() => import('./pages/AccountPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));

const guard = (el: React.ReactNode) => <RequireAuth>{el}</RequireAuth>;

/** Only the home page, designs and terms are for search engines. Everything else (accounts, wallet, shared cards) asks not to be indexed. */
function RouteMeta() {
  const { pathname } = useLocation();
  useEffect(() => {
    const isPublic = pathname === '/' || pathname === '/designs' || pathname.startsWith('/designs/') || pathname === '/terms' || pathname === '/privacy';
    let el = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (!isPublic) {
      if (!el) { el = document.createElement('meta'); el.name = 'robots'; document.head.appendChild(el); }
      el.content = 'noindex, nofollow';
    }
  }, [pathname]);
  return null;
}

/** A new page opens at its top (or at its #anchor); going back leaves the scroll to the browser. */
function ScrollManager() {
  const { pathname, search, hash } = useLocation();
  const type = useNavigationType();
  const lastPath = useRef(pathname);
  useEffect(() => {
    const samePage = lastPath.current === pathname;
    lastPath.current = pathname;
    if (type === 'POP' || (samePage && !hash)) return;   // a filter changing inside the same page keeps its scroll position
    if (hash) {
      const target = document.getElementById(decodeURIComponent(hash.slice(1)));
      if (target) { target.scrollIntoView(); return; }
    }
    window.scrollTo(0, 0);
  }, [pathname, search, hash, type]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <RouteMeta />
      <ScrollManager />
      <AuthProvider>
      <FavoritesProvider>
        <ErrorBoundary>
        <Suspense fallback={<Spinner />}>
          <Routes>
            {/* Full-screen, no platform chrome */}
            <Route path="/c/:slug" element={<PublicCardPage />} />
            <Route path="/demo/:key" element={<DemoCardPage />} />
            <Route path="/__art/:key" element={<ArtPage />} />
            <Route path="/preview-frame" element={<PreviewFramePage />} />

            <Route element={<Shell />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/designs" element={<DesignsPage />} />
              <Route path="/designs/:key" element={<DesignDetailPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/account" element={guard(<AccountPage />)} />
              <Route path="/custom" element={guard(<CustomDesignPage />)} />
              <Route path="/cards" element={guard(<DashboardPage />)} />
              <Route path="/cards/new" element={guard(<NewCardPage />)} />
              <Route path="/cards/:slug/edit" element={guard(<EditorPage />)} />
              <Route path="/cards/:slug/share" element={guard(<SharePage />)} />
              <Route path="/admin" element={<RequireStaff><AdminPage /></RequireStaff>} />
              <Route path="/pay/return" element={guard(<PayReturnPage />)} />
              <Route path="/wallet/*" element={<Navigate to="/cards" replace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </Suspense>
        </ErrorBoundary>
      </FavoritesProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
