import { useCallback, useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  Monitor,
  Music2,
  QrCode,
  RefreshCw,
  Wifi,
  X,
} from 'lucide-react';
import type { StageProfile } from '../../types/worship';

interface StageQrModalProps {
  open: boolean;
  onClose: () => void;
  connectedStageScreens: number;
  onOpenLocalProfile?: (profile: StageProfile) => void;
}

interface NetworkInfo {
  port: number;
  lanUrls: string[];
  connectedStageScreens: number;
}

export function StageQrModal({
  open,
  onClose,
  connectedStageScreens,
  onOpenLocalProfile,
}: StageQrModalProps) {
  const [info, setInfo] = useState<NetworkInfo | null>(null);
  const [selectedBaseUrl, setSelectedBaseUrl] = useState<string>('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadInfo = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch('/api/remote/info');
      if (!resp.ok) throw new Error('Falha ao consultar endereço da rede local.');
      const data = (await resp.json()) as Partial<NetworkInfo>;
      const lanUrls = Array.isArray(data.lanUrls) ? data.lanUrls : [];
      const parsed: NetworkInfo = {
        port: Number(data.port) || 3000,
        lanUrls,
        connectedStageScreens: Number(data.connectedStageScreens) || 0,
      };
      setInfo(parsed);
      setSelectedBaseUrl((prev) => {
        if (prev && lanUrls.includes(prev)) return prev;
        return lanUrls[0] || window.location.origin;
      });
    } catch {
      setSelectedBaseUrl(window.location.origin);
      setError('Não foi possível detectar o IP da rede local. Usando endereço atual.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    void loadInfo();
  }, [open, loadInfo]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const stageQrUrl = useMemo(() => {
    const base = (selectedBaseUrl || window.location.origin).replace(/\/+$/, '');
    return `${base}/?mode=stage`;
  }, [selectedBaseUrl]);

  useEffect(() => {
    if (!open || !stageQrUrl) return;
    let cancelled = false;
    QRCode.toDataURL(stageQrUrl, {
      width: 320,
      margin: 2,
      color: {
        dark: '#0A0D12',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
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
  }, [open, stageQrUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(stageQrUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  if (!open) return null;

  const liveCount = Math.max(connectedStageScreens, info?.connectedStageScreens ?? 0);
  const availableBases = info?.lanUrls?.length ? info.lanUrls : [window.location.origin];
  const isLocalhostOnly =
    !info?.lanUrls?.length &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stage-qr-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-studio-border bg-studio-surface text-studio-text shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-studio-border px-6 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-500/35 bg-blue-500/12 text-blue-600 dark:text-blue-400">
              <QrCode className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 id="stage-qr-title" className="truncate text-base font-bold text-studio-text">
                QR Code Único — Telas de Retorno de Palco
              </h2>
              <p className="truncate text-xs text-studio-muted">
                Músicos, Púlpito e Retorno Geral no mesmo QR Code via Wi-Fi local
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar QR Code das telas de retorno"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-studio-border bg-studio-elevated text-studio-muted hover:bg-studio-hover hover:text-studio-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-6 overflow-y-auto p-6 md:grid-cols-12">
          {/* Left: Unified QR Code */}
          <div className="flex flex-col items-center justify-center rounded-xl border border-studio-border bg-studio-bg p-5 md:col-span-5">
            <div className="rounded-xl border border-studio-border-subtle bg-white p-3 shadow-sm">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="QR Code único para Telas de Retorno de Palco"
                  className="h-48 w-48 object-contain sm:h-52 sm:w-52"
                />
              ) : (
                <div className="flex h-48 w-48 items-center justify-center text-xs text-slate-500 sm:h-52 sm:w-52">
                  Gerando QR Code...
                </div>
              )}
            </div>

            <div className="mt-3 flex items-center gap-2 text-xs font-semibold">
              <Wifi
                className={`h-3.5 w-3.5 ${
                  liveCount > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-studio-muted'
                }`}
              />
              <span
                className={
                  liveCount > 0 ? 'text-emerald-700 dark:text-emerald-300' : 'text-studio-muted'
                }
              >
                {liveCount === 0
                  ? 'Nenhuma tela externa conectada'
                  : liveCount === 1
                    ? '1 tela externa conectada agora'
                    : `${liveCount} telas externas conectadas agora`}
              </span>
            </div>
          </div>

          {/* Right: Instructions + IP Picker + Copy + Local Preview Links */}
          <div className="flex flex-col justify-between gap-4 md:col-span-7">
            <div className="space-y-3">
              <div className="text-xs font-bold uppercase tracking-[0.16em] text-blue-600 dark:text-blue-400">
                Como funciona
              </div>
              <ol className="space-y-2 text-xs leading-relaxed text-studio-body">
                <li>
                  <span className="font-bold text-studio-text">1.</span> Conecte o tablet, celular ou TV
                  no mesmo Wi-Fi deste computador.
                </li>
                <li>
                  <span className="font-bold text-studio-text">2.</span> Aponte a câmera para este único
                  QR Code (não precisa de PIN — modo somente leitura).
                </li>
                <li>
                  <span className="font-bold text-studio-text">3.</span> Na própria tela, cada pessoa
                  escolhe <span className="font-semibold text-amber-700 dark:text-amber-300">Músicos</span>,{' '}
                  <span className="font-semibold text-sky-700 dark:text-sky-300">Púlpito</span> ou{' '}
                  <span className="font-semibold text-emerald-700 dark:text-emerald-300">Retorno Geral</span>. As
                  preferências ficam salvas apenas naquele aparelho.
                </li>
              </ol>

              {/* Network Interface Selector */}
              {availableBases.length > 1 && (
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                    Rede Wi-Fi / Interface LAN
                  </label>
                  <select
                    value={selectedBaseUrl}
                    onChange={(e) => setSelectedBaseUrl(e.target.value)}
                    className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 font-mono text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                  >
                    {availableBases.map((base) => (
                      <option key={base} value={base}>
                        {base}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* URL Copy Bar */}
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                    Endereço único das telas
                  </span>
                  <button
                    type="button"
                    onClick={() => void loadInfo()}
                    disabled={loading}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:text-blue-500 dark:text-blue-400 dark:hover:text-blue-300"
                  >
                    <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
                    Atualizar IP
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    readOnly
                    value={stageQrUrl}
                    className="h-9 min-w-0 flex-1 rounded-lg border border-studio-border bg-studio-bg px-3 font-mono text-xs text-studio-body focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-elevated px-3 text-xs font-semibold text-studio-text hover:bg-studio-hover"
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copied ? 'Copiado' : 'Copiar'}
                  </button>
                </div>
              </div>

              {(error || isLocalhostOnly) && (
                <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-200">
                  {error ||
                    'Nenhum IP de rede local foi encontrado. Verifique se o Wi-Fi deste computador está conectado para que tablets externos consigam abrir o link.'}
                </div>
              )}
            </div>

            {/* Quick Local Open / Preview Links on This Computer */}
            <div className="border-t border-studio-border pt-3">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-studio-muted">
                Abrir direto neste computador (HDMI / Monitor auxiliar)
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {onOpenLocalProfile ? (
                  <>
                    <button
                      type="button"
                      onClick={() => onOpenLocalProfile('musicians')}
                      className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 text-xs font-semibold text-amber-800 hover:bg-amber-500/20 dark:text-amber-200"
                    >
                      <Music2 className="h-3.5 w-3.5" />
                      Músicos
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenLocalProfile('pulpit')}
                      className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-sky-500/35 bg-sky-500/10 px-2.5 text-xs font-semibold text-sky-800 hover:bg-sky-500/20 dark:text-sky-200"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Púlpito
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenLocalProfile('general')}
                      className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-500/20 dark:text-emerald-200"
                    >
                      <Monitor className="h-3.5 w-3.5" />
                      Geral
                    </button>
                  </>
                ) : (
                  <>
                    <a
                      href={`${window.location.origin}${window.location.pathname}?mode=stage&profile=musicians`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 text-xs font-semibold text-amber-800 hover:bg-amber-500/20 dark:text-amber-200"
                    >
                      <Music2 className="h-3.5 w-3.5" />
                      Músicos
                      <ExternalLink className="h-3 w-3 opacity-70" />
                    </a>
                    <a
                      href={`${window.location.origin}${window.location.pathname}?mode=stage&profile=pulpit`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-sky-500/35 bg-sky-500/10 px-2.5 text-xs font-semibold text-sky-800 hover:bg-sky-500/20 dark:text-sky-200"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Púlpito
                      <ExternalLink className="h-3 w-3 opacity-70" />
                    </a>
                    <a
                      href={`${window.location.origin}${window.location.pathname}?mode=stage&profile=general`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-500/20 dark:text-emerald-200"
                    >
                      <Monitor className="h-3.5 w-3.5" />
                      Geral
                      <ExternalLink className="h-3 w-3 opacity-70" />
                    </a>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
