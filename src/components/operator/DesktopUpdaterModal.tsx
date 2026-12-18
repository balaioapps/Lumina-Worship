import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  KeyRound,
  RefreshCw,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react';
import type { DesktopUpdateState } from '../../types/desktop';

interface DesktopUpdaterModalProps {
  updateState: DesktopUpdateState;
  onUpdateState: (state: DesktopUpdateState) => void;
  onClose: () => void;
}

export function DesktopUpdaterModal({
  updateState,
  onUpdateState,
  onClose,
}: DesktopUpdaterModalProps) {
  const desktop = typeof window !== 'undefined' ? window.luminaDesktop : undefined;
  const [repo, setRepo] = useState(updateState.repo || '');
  const [token, setToken] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(!updateState.repo);

  useEffect(() => {
    if (updateState.repo) {
      setRepo((prev) => prev || updateState.repo || '');
    }
  }, [updateState.repo]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!desktop) return;
    setSaving(true);
    setFeedback(null);
    try {
      const next = await desktop.saveUpdaterConfig({
        repo: repo.trim(),
        token: token.trim() || undefined,
      });
      onUpdateState(next);
      setToken('');
      if (next.status !== 'error') {
        setShowAdvanced(false);
        setFeedback('Repositório salvo. Verificando atualizações...');
        const checked = await desktop.checkForUpdates();
        onUpdateState(checked);
        setFeedback(null);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleClearToken = async () => {
    if (!desktop) return;
    setSaving(true);
    try {
      const next = await desktop.saveUpdaterConfig({
        repo: repo.trim(),
        clearToken: true,
      });
      onUpdateState(next);
      setToken('');
    } finally {
      setSaving(false);
    }
  };

  const handleCheck = async () => {
    if (!desktop) return;
    const next = await desktop.checkForUpdates();
    onUpdateState(next);
  };

  const handleDownload = async () => {
    if (!desktop) return;
    const next = await desktop.downloadUpdate();
    onUpdateState(next);
  };

  const handleInstall = async () => {
    if (!desktop) return;
    await desktop.installUpdate();
  };

  const statusLabel = () => {
    switch (updateState.status) {
      case 'unconfigured':
        return 'Informe o repositório público do GitHub para ativar';
      case 'checking':
        return 'Verificando novas versões no GitHub...';
      case 'available':
        return `Nova versão v${updateState.availableVersion} pronta para baixar`;
      case 'downloading':
        return `Baixando atualização v${updateState.availableVersion ?? ''} (${updateState.downloadPercent ?? 0}%)`;
      case 'downloaded':
        return `Versão v${updateState.availableVersion} baixada — pronta para instalar`;
      case 'up-to-date':
        return 'Você já está na versão mais recente';
      case 'error':
        return 'Não foi possível concluir a verificação';
      default:
        return 'Pronto para atualizar com um clique';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="updater-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-studio-border bg-studio-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-studio-border px-6 py-4">
          <div>
            <h2 id="updater-modal-title" className="text-base font-semibold text-studio-text">
              Atualizações do Lumina Worship
            </h2>
            <p className="mt-0.5 text-xs text-studio-muted">
              Versão instalada:{' '}
              <span className="font-mono font-semibold text-blue-400 tabular-nums">
                v{updateState.currentVersion}
              </span>
              {updateState.isPortable ? ' · Modo Portátil' : ' · Instalador Windows'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar atualizações"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-studio-muted hover:bg-studio-elevated hover:text-studio-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-6">
          {/* Status & One-Click Update Card */}
          <div className="rounded-lg border border-studio-border bg-studio-bg p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-studio-text">{statusLabel()}</div>
                {updateState.repo && (
                  <p className="mt-1 font-mono text-[11px] text-studio-muted">
                    Origem: {updateState.repo}
                  </p>
                )}
                {updateState.releaseNotes && (
                  <p className="mt-1.5 text-xs leading-relaxed text-studio-muted">
                    {updateState.releaseNotes}
                  </p>
                )}
                {updateState.errorMessage && (
                  <p className="mt-1.5 text-xs leading-relaxed text-rose-700 dark:text-rose-300">
                    {updateState.errorMessage}
                  </p>
                )}
                {feedback && (
                  <p className="mt-1.5 text-xs text-blue-700 dark:text-blue-300">{feedback}</p>
                )}
              </div>

              {updateState.status === 'up-to-date' && (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-blue-400" />
              )}
            </div>

            {updateState.status === 'downloading' && (
              <div className="mt-3">
                <div className="h-2 w-full overflow-hidden rounded-full bg-studio-elevated">
                  <div
                    className="h-full bg-blue-500 transition-all duration-200"
                    style={{ width: `${updateState.downloadPercent ?? 0}%` }}
                  />
                </div>
                <div className="mt-1 text-right font-mono text-[11px] text-studio-muted tabular-nums">
                  {updateState.downloadPercent ?? 0}%
                </div>
              </div>
            )}

            {/* Operator Action Buttons (never interrupts live worship automatically) */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {updateState.status === 'downloaded' ? (
                <button
                  type="button"
                  onClick={() => void handleInstall()}
                  className="flex h-9 items-center gap-2 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  Instalar v{updateState.availableVersion} e Reiniciar
                </button>
              ) : updateState.status === 'available' ? (
                <button
                  type="button"
                  onClick={() => void handleDownload()}
                  className="flex h-9 items-center gap-2 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500"
                >
                  <Download className="h-3.5 w-3.5" />
                  Baixar Atualização (v{updateState.availableVersion})
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => void handleCheck()}
                disabled={
                  updateState.status === 'checking' ||
                  updateState.status === 'downloading' ||
                  !updateState.repo
                }
                className="flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-45"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${updateState.status === 'checking' ? 'animate-spin' : ''}`}
                />
                Verificar Atualizações
              </button>
            </div>
          </div>

          {/* Discreet Collapsible Advanced Settings (hidden by default once repo is built-in/configured) */}
          <div className="border-t border-studio-border-subtle pt-3">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="flex w-full items-center justify-between text-xs font-medium text-studio-muted transition-colors hover:text-studio-text"
            >
              <span>Opções avançadas de repositório (opcional)</span>
              {showAdvanced ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>

            {showAdvanced && (
              <form onSubmit={handleSave} className="mt-3 space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-studio-body">
                    Repositório GitHub (usuario/repositorio ou link)
                  </label>
                  <input
                    type="text"
                    value={repo}
                    onChange={(e) => setRepo(e.target.value)}
                    placeholder="ex: seuusuario/lumina-worship"
                    className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 font-mono text-xs text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="flex items-center gap-1.5 text-xs font-medium text-studio-body">
                      <KeyRound className="h-3.5 w-3.5 text-blue-400" />
                      Token (apenas se voltar a ser privado)
                    </label>
                    {updateState.hasToken && (
                      <button
                        type="button"
                        onClick={() => void handleClearToken()}
                        className="flex items-center gap-1 text-[11px] text-rose-400 hover:underline"
                      >
                        <Trash2 className="h-3 w-3" />
                        Remover token
                      </button>
                    )}
                  </div>
                  <input
                    type="password"
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    placeholder="Deixe vazio para repositório público"
                    autoComplete="off"
                    className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 font-mono text-xs text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving || !repo.trim()}
                    className="h-9 shrink-0 rounded-lg border border-studio-border bg-studio-elevated px-4 text-xs font-semibold text-studio-text hover:bg-studio-hover disabled:opacity-45"
                  >
                    {saving ? 'Salvando...' : 'Salvar e Verificar'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
