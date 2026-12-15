import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './fonts';
import App from './App';
import './index.css';

// After a new deploy, a tab that is still running the old build asks for chunk files that no longer exist
// (the server answers with the HTML page instead). Reload once to pick up the new build.
const reloadForNewBuild = () => {
  try {
    const last = Number(sessionStorage.getItem('gm-chunk-reload') || 0);
    if (Date.now() - last < 30000) return;
    sessionStorage.setItem('gm-chunk-reload', String(Date.now()));
  } catch { /* storage unavailable: reload anyway, once per page load */ }
  window.location.reload();
};
window.addEventListener('vite:preloadError', (e) => { e.preventDefault(); reloadForNewBuild(); });
window.addEventListener('unhandledrejection', (e) => {
  if (/dynamically imported module|Importing a module script failed|Failed to fetch dynamically/i.test(String(e.reason?.message || e.reason))) reloadForNewBuild();
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
