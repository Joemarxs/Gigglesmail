import { Component, type ReactNode } from 'react';

const CHUNK_ERROR = /dynamically imported module|Importing a module script failed|Failed to fetch dynamically|error loading dynamically/i;

/** Catches a page that crashes while drawing, so people see a way forward instead of a blank screen.
 *  A page file that went missing after a new deploy is fixed by reloading once. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  componentDidCatch(error: unknown) {
    if (!CHUNK_ERROR.test(String((error as Error)?.message || error))) return;
    try {
      const last = Number(sessionStorage.getItem('gm-chunk-reload') || 0);
      if (Date.now() - last < 30000) return;
      sessionStorage.setItem('gm-chunk-reload', String(Date.now()));
    } catch { /* storage unavailable: show the message below */ return; }
    window.location.reload();
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: '#0b1020', color: '#fff', textAlign: 'center', fontFamily: 'system-ui, sans-serif' }}>
        <div style={{ maxWidth: 360 }}>
          <h1 style={{ fontSize: 24, fontWeight: 700, margin: '0 0 8px' }}>Something went wrong</h1>
          <p style={{ opacity: 0.75, margin: '0 0 20px', lineHeight: 1.5 }}>This page could not open. Reloading usually fixes it.</p>
          <button type="button" onClick={() => window.location.reload()}
            style={{ height: 44, padding: '0 24px', borderRadius: 8, border: 0, background: '#C8102E', color: '#fff', fontWeight: 600, fontSize: 16, cursor: 'pointer' }}>
            Reload the page
          </button>
          <p style={{ margin: '16px 0 0' }}><a href="/" style={{ color: '#F4C77E' }}>Go to the home page</a></p>
        </div>
      </div>
    );
  }
}
