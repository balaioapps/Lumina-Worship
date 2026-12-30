import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import { isDynamicImportError } from '../lib/lazyWithRetry';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  isChunkError: boolean;
}

const HOOK_MISMATCH_RELOAD_KEY = 'lumina_hook_mismatch_reload_ts';
const HOOK_MISMATCH_COOLDOWN_MS = 15_000;

function isReactChunkMismatchError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error ?? '');
  return (
    /Cannot read properties of null \(reading 'use(State|Effect|Memo|Ref|Callback|Context|Id|Reducer|LayoutEffect)'\)/i.test(
      msg
    ) || /Invalid hook call/i.test(msg)
  );
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, isChunkError: false };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      isChunkError: isDynamicImportError(error) || isReactChunkMismatchError(error),
    };
  }

  componentDidCatch(error: Error, _info: ErrorInfo): void {
    // If a stale browser tab loads a lazily split Vite dependency chunk with a newer React hash,
    // reload once so all modules share the same React instance.
    if (typeof window !== 'undefined' && isReactChunkMismatchError(error)) {
      try {
        const lastReload = Number(window.sessionStorage.getItem(HOOK_MISMATCH_RELOAD_KEY) || '0');
        const now = Date.now();
        if (!Number.isFinite(lastReload) || now - lastReload > HOOK_MISMATCH_COOLDOWN_MS) {
          window.sessionStorage.setItem(HOOK_MISMATCH_RELOAD_KEY, String(now));
          window.location.reload();
        }
      } catch {
        // Ignore storage errors and show the fallback UI
      }
    }
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleRetry = () => {
    if (this.state.isChunkError) {
      window.location.reload();
      return;
    }
    this.setState({ hasError: false, isChunkError: false });
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-studio-bg p-6 text-studio-text">
        <div className="w-full max-w-md rounded-2xl border border-studio-border bg-studio-surface p-7 shadow-2xl">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-bold tracking-tight text-studio-text">
            Algo inesperado aconteceu
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-studio-muted">
            O Lumina Worship encontrou uma falha temporária na tela. Seus dados salvos localmente
            (músicas, roteiros, artes e configurações) permanecem protegidos.
          </p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={this.handleRetry}
              className="inline-flex items-center justify-center rounded-lg border border-studio-border bg-studio-elevated px-4 py-2 text-sm font-semibold text-studio-text transition hover:bg-studio-hover"
            >
              Tentar novamente
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-500"
            >
              <RefreshCw className="h-4 w-4" />
              Recarregar painel
            </button>
          </div>
        </div>
      </div>
    );
  }
}
