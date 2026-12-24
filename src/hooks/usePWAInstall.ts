import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __luminaDeferredInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

interface PWAState {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
  isIOS: boolean;
}

const listeners = new Set<() => void>();
let initialized = false;
let state: PWAState = {
  deferredPrompt: null,
  isInstalled: false,
  isIOS: false,
};

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const isDesktopElectron = Boolean(window.luminaDesktop?.isDesktop);
  return (
    isDesktopElectron ||
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function detectIOS(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent.toLowerCase();
  const isTouchMac =
    window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1;
  return /iphone|ipad|ipod/.test(ua) || isTouchMac;
}

function emit() {
  for (const listener of listeners) listener();
}

function ensureInitialized() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  state = {
    deferredPrompt: window.__luminaDeferredInstallPrompt ?? null,
    isInstalled: detectStandalone(),
    isIOS: detectIOS(),
  };

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    const promptEvent = e as BeforeInstallPromptEvent;
    window.__luminaDeferredInstallPrompt = promptEvent;
    state = { ...state, deferredPrompt: promptEvent };
    emit();
  });

  window.addEventListener('appinstalled', () => {
    window.__luminaDeferredInstallPrompt = null;
    state = { ...state, deferredPrompt: null, isInstalled: true };
    emit();
  });

  const mediaQuery = window.matchMedia?.('(display-mode: standalone)');
  if (mediaQuery) {
    const handleChange = () => {
      state = { ...state, isInstalled: detectStandalone() };
      emit();
    };
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
    } else if (typeof mediaQuery.addListener === 'function') {
      mediaQuery.addListener(handleChange);
    }
  }
}

export function usePWAInstall() {
  const [, setVersion] = useState(0);

  useEffect(() => {
    ensureInitialized();
    const listener = () => setVersion((v) => v + 1);
    listeners.add(listener);
    listener();
    return () => {
      listeners.delete(listener);
    };
  }, []);

  const install = async (): Promise<boolean> => {
    ensureInitialized();
    const prompt = state.deferredPrompt || window.__luminaDeferredInstallPrompt;
    if (!prompt) return false;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === 'accepted') {
      window.__luminaDeferredInstallPrompt = null;
      state = { ...state, deferredPrompt: null, isInstalled: true };
      emit();
      return true;
    }
    return false;
  };

  return {
    isInstallable: Boolean(state.deferredPrompt),
    isInstalled: state.isInstalled,
    isIOS: state.isIOS,
    install,
  };
}
