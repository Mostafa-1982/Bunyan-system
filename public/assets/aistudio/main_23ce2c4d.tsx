import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

// Case A Demo Key Defense: detect Google Maps auth/quota errors and notify UI banner
if (typeof window !== 'undefined') {
  const dispatchQuota = (reason: string) => {
    window.dispatchEvent(new CustomEvent('gmp-quota-error', { detail: { reason } }));
  };

  (window as any).gm_authFailure = () => {
    dispatchQuota('gm_authFailure');
  };

  const origConsoleError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    const joined = args.map((a) => (typeof a === 'string' ? a : String(a ?? ''))).join(' ');
    if (
      joined.includes('OverQuotaMapError') ||
      joined.includes('ApiNotActivatedMapError') ||
      joined.includes('InvalidKeyMapError') ||
      joined.includes('RESOURCE_EXHAUSTED')
    ) {
      dispatchQuota(joined.slice(0, 140));
    }
    origConsoleError(...args);
  };
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
