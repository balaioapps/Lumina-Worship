import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import { hydrateUserFonts } from './lib/userFontLibrary';
import './lib/studioFontImports';
import './index.css';

void hydrateUserFonts();

async function cleanupDesktopServiceWorkerIfNeeded(): Promise<void> {
  if (typeof window === 'undefined') return;
  const isDesktop = Boolean(
    (window as Window & { luminaDesktop?: { isDesktop?: boolean } }).luminaDesktop?.isDesktop
  );
  if (!isDesktop || !('serviceWorker' in navigator)) return;

  try {
    const hadController = Boolean(navigator.serviceWorker.controller);
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((registration) => registration.unregister()));
    if ('caches' in window) {
      const cacheKeys = await window.caches.keys();
      await Promise.all(cacheKeys.map((key) => window.caches.delete(key)));
    }
    const reloadFlag = 'lumina_desktop_sw_cleaned_v1';
    if (hadController && !window.sessionStorage.getItem(reloadFlag)) {
      window.sessionStorage.setItem(reloadFlag, '1');
      window.location.reload();
    }
  } catch {
    // Ignore cleanup failures in restricted contexts
  }
}

void cleanupDesktopServiceWorkerIfNeeded();

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
