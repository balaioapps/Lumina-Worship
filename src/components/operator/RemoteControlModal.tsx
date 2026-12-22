import { useCallback, useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Camera,
  Check,
  Copy,
  ExternalLink,
  Lock,
  RefreshCw,
  Smartphone,
  Wifi,
  X,
} from 'lucide-react';

interface RemoteInfoPayload {
  pin: string;
  port: number;
  lanUrls: string[];
  httpsPort?: number | null;
  httpsLanUrls?: string[];
  connectedRemotes: number;
}

interface RemoteControlModalProps {
  connectedRemotes: number;
  defaultHttps?: boolean;
  onClose: () => void;
}

export function RemoteControlModal({
  connectedRemotes,
  defaultHttps = false,
  onClose,
}: RemoteControlModalProps) {
  const [info, setInfo] = useState<RemoteInfoPayload | null>(null);
  const [useHttps, setUseHttps] = useState(defaultHttps);
  const [selectedBaseUrl, setSelectedBaseUrl] = useState<string>('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [rotating, setRotating] = useState(false);
  const mountedRef = useRef(true);
  const infoAbortRef = useRef<AbortController | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      infoAbortRef.current?.abort();
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const loadInfo = useCallback(async () => {
    infoAbortRef.current?.abort();
    const controller = new AbortController();
    infoAbortRef.current = controller;
    try {
      const resp = await fetch('/api/remote/info', { signal: controller.signal });
      if (!resp.ok || !mountedRef.current) return;
      const data = (await resp.json()) as RemoteInfoPayload;
      if (!mountedRef.current) return;
      setInfo(data);

      const isLocalHost =
        window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
      const wantHttps = defaultHttps && Array.isArray(data.httpsLanUrls) && data.httpsLanUrls.length > 0;
      if (wantHttps) {
        setUseHttps(true);
      }
      const defaultBase = wantHttps
        ? data.httpsLanUrls![0]
        : isLocalHost && data.lanUrls.length > 0
          ? data.lanUrls[0]
          : window.location.origin;

      setSelectedBaseUrl((prev) => prev || defaultBase);
    } catch {
      // ignore aborted or transient errors
    }
  }, [defaultHttps]);

  useEffect(() => {
    void loadInfo();
  }, [loadInfo]);

  const hasHttpsLan = Boolean(info?.httpsLanUrls && info.httpsLanUrls.length > 0);

  const handleToggleHttps = () => {
    if (!info || !hasHttpsLan) return;
    const nextHttps = !useHttps;
    setUseHttps(nextHttps);

    // Try to preserve the same LAN IP when switching between http:// and https://
    let currentHost = '';
    try {
      currentHost = new URL(selectedBaseUrl).hostname;
    } catch {
      currentHost = '';
    }

    const targetList = nextHttps ? info.httpsLanUrls || [] : info.lanUrls;
    const matching = currentHost
      ? targetList.find((u) => {
          try {
            return new URL(u).hostname === currentHost;
          } catch {
            return false;
          }
        })
      : undefined;

    setSelectedBaseUrl(matching || targetList[0] || window.location.origin);
  };

  const urlOptions = info
    ? useHttps && hasHttpsLan
      ? Array.from(new Set(info.httpsLanUrls || []))
      : Array.from(new Set([...info.lanUrls, window.location.origin]))
    : [window.location.origin];

  const effectiveBaseUrl = urlOptions.includes(selectedBaseUrl)
    ? selectedBaseUrl
    : urlOptions[0] || window.location.origin;

  const fullRemoteUrl = info
    ? `${effectiveBaseUrl}/?mode=remote&pin=${encodeURIComponent(info.pin)}`
    : '';

  useEffect(() => {
    if (!fullRemoteUrl) return;
    let cancelled = false;
    void QRCode.toDataURL(fullRemoteUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#090C10', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [fullRemoteUrl]);

  const handleRotatePin = async () => {
    setRotating(true);
    try {
      const resp = await fetch('/api/remote/pin/rotate', { method: 'POST' });
      if (resp.ok && mountedRef.current) {
        await loadInfo();
      }
    } catch {
      // ignore
    } finally {
      if (mountedRef.current) setRotating(false);
    }
  };

  const handleCopy = async () => {
    if (!fullRemoteUrl || !navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(fullRemoteUrl);
      if (!mountedRef.current) return;
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        if (mountedRef.current) setCopied(false);
      }, 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="remote-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-studio-border bg-studio-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-studio-border px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-5 w-5 text-blue-400" />
            <div>
              <h2 id="remote-modal-title" className="text-base font-semibold text-studio-text">
                Controle Remoto pelo Celular
              </h2>
              <p className="text-xs text-studio-muted">
                Escaneie o QR Code com o celular conectado na mesma rede Wi-Fi.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar controle remoto"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-studio-muted hover:bg-studio-elevated hover:text-studio-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="min-h-0 flex-1 overflow-y-auto p-6">
          <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
            {/* Offline-generated QR Code */}
            <div className="flex h-[204px] w-[204px] shrink-0 items-center justify-center rounded-xl bg-white p-2.5 shadow-inner">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="QR Code do Controle Remoto"
                  className="h-full w-full rounded"
                />
              ) : (
                <span className="text-xs text-slate-500">Gerando QR...</span>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-4">
              {/* Connection counter + PIN */}
              <div className="flex items-center justify-between rounded-lg border border-studio-border bg-studio-bg px-3.5 py-2.5">
                <div>
                  <div className="text-[11px] text-studio-muted">PIN de Acesso</div>
                  <div className="font-mono text-xl font-bold tracking-[0.22em] text-blue-400 tabular-nums">
                    {info?.pin || '----'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleRotatePin()}
                  disabled={rotating}
                  className="flex h-8 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-surface px-2.5 text-xs text-studio-body hover:bg-studio-elevated hover:text-studio-text"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${rotating ? 'animate-spin' : ''}`} />
                  Novo PIN
                </button>
              </div>

              <div className="flex items-center justify-between text-xs text-studio-body">
                <span className="flex items-center gap-2 text-studio-muted">
                  <Wifi className="h-3.5 w-3.5 text-blue-400" />
                  Celulares conectados
                </span>
                <span className="font-mono font-semibold text-studio-text tabular-nums">
                  {connectedRemotes}
                </span>
              </div>

              {/* HTTPS Mode Toggle for Mobile Camera */}
              {hasHttpsLan && (
                <button
                  type="button"
                  onClick={handleToggleHttps}
                  aria-pressed={useHttps}
                  className={`flex w-full items-center justify-between gap-2.5 rounded-lg border px-3 py-2 text-left transition-colors ${
                    useHttps
                      ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-900 dark:text-emerald-100'
                      : 'border-studio-border bg-studio-bg text-studio-body hover:border-studio-border'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    {useHttps ? (
                      <Lock className="h-4 w-4 shrink-0 text-emerald-400" />
                    ) : (
                      <Camera className="h-4 w-4 shrink-0 text-studio-muted" />
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold">
                        Modo HTTPS (Câmera no Celular)
                      </div>
                      <div className="truncate text-[10px] text-studio-muted">
                        {useHttps
                          ? 'Ativo — QR Code aponta para HTTPS local'
                          : 'Ative para usar a câmera no Android/iPhone'}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                      useHttps ? 'bg-emerald-500' : 'bg-studio-elevated'
                    }`}
                  >
                    <span
                      className={`h-4 w-4 rounded-full bg-white shadow transition-transform ${
                        useHttps ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>
              )}

              {/* Network Interface Picker */}
              {urlOptions.length > 1 && (
                <div>
                  <label className="mb-1 block text-[11px] text-studio-muted">
                    Endereço de rede para o QR Code
                  </label>
                  <select
                    value={effectiveBaseUrl}
                    onChange={(e) => setSelectedBaseUrl(e.target.value)}
                    className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-2.5 font-mono text-xs text-studio-body focus:border-blue-500 focus:outline-none"
                  >
                    {urlOptions.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-elevated px-3 text-xs font-medium text-studio-text hover:bg-studio-hover"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-blue-400" />
                      Link Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copiar Link
                    </>
                  )}
                </button>
                {fullRemoteUrl && (
                  <a
                    href={
                      useHttps
                        ? fullRemoteUrl
                        : `/?mode=remote&pin=${encodeURIComponent(info?.pin || '')}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white hover:bg-blue-500"
                  >
                    Testar
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </div>
          </div>

          {useHttps && hasHttpsLan && (
            <div className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-[11px] leading-relaxed text-emerald-900 dark:text-emerald-100">
              <strong className="font-semibold text-emerald-700 dark:text-emerald-300">
                Aviso de certificado local (apenas na 1ª vez):
              </strong>{' '}
              ao abrir o link HTTPS no celular, o navegador avisa que o certificado é local da rede da igreja. Toque em{' '}
              <strong className="text-studio-text">Avançado → Continuar</strong> (Chrome/Android) ou{' '}
              <strong className="text-studio-text">Mostrar Detalhes → Visitar este site</strong> (Safari/iPhone) para liberar a câmera.
            </div>
          )}

          <p className="mt-5 border-t border-studio-border-subtle pt-3.5 text-[11px] leading-relaxed text-studio-muted">
            No computador da igreja (Windows .exe ou servidor local), certifique-se de que o computador e o celular estejam na mesma rede Wi-Fi. Pelo celular você controla cultos, louvores, Bíblia, esboços, avisos, cronômetro do palco, mídia, PIX, câmera ao vivo e temas em tempo real.
          </p>
        </div>
      </div>
    </div>
  );
}

