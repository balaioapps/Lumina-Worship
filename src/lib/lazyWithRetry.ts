import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

const RELOAD_GUARD_KEY = 'lumina_chunk_reload_ts';
const RELOAD_COOLDOWN_MS = 15_000;

export function isDynamicImportError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return (
    /Failed to fetch dynamically imported module/i.test(msg) ||
    /Importing a module script failed/i.test(msg) ||
    /error loading dynamically imported module/i.test(msg) ||
    /ChunkLoadError/i.test(msg) ||
    /Loading chunk \d+ failed/i.test(msg)
  );
}

/**
 * Resilient wrapper around React.lazy that automatically retries transient dynamic-import
 * fetch errors (e.g., dev server restart or brief hiccup) and performs a single guarded
 * reload if a stale deployment chunk hash is requested.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>
): LazyExoticComponent<T> {
  return lazy(async () => {
    const delays = [350, 900];
    let lastErr: unknown;

    for (let attempt = 0; attempt <= delays.length; attempt++) {
      try {
        return await factory();
      } catch (err) {
        lastErr = err;
        if (!isDynamicImportError(err)) {
          throw err;
        }
        if (attempt < delays.length) {
          await new Promise((r) => window.setTimeout(r, delays[attempt]));
        }
      }
    }

    if (typeof window !== 'undefined' && isDynamicImportError(lastErr)) {
      try {
        const lastReload = Number(window.sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
        const now = Date.now();
        if (!Number.isFinite(lastReload) || now - lastReload > RELOAD_COOLDOWN_MS) {
          window.sessionStorage.setItem(RELOAD_GUARD_KEY, String(now));
          window.location.reload();
          // Keep Suspense fallback visible while the browser navigates
          return await new Promise<{ default: T }>(() => {});
        }
      } catch {
        // sessionStorage may be blocked; fall through and let ErrorBoundary handle it
      }
    }

    throw lastErr;
  });
}
