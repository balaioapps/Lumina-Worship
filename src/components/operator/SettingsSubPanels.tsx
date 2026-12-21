import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  HardDrive,
  Heart,
  KeyRound,
  Keyboard,
  Maximize2,
  Minimize2,
  Monitor,
  Moon,
  PanelLeft,
  PanelRight,
  QrCode,
  RefreshCw,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import type { UiPreferences, UiZoomLevel } from '../../hooks/useUiPreferences';
import { formatBytes, type BackupInventorySummary } from '../../lib/backupArchive';
import {
  APP_VERSION,
  LUMINA_BRAND_SUPPORT,
  openSafeExternalUrl,
} from '../../lib/releaseInfo';
import {
  clearEmetReadCache,
  EMET_TRANSLATIONS,
  loadEmetPrefs,
  saveEmetPrefs,
  type EmetReaderPrefs,
  type EmetTranslationId,
} from '../../lib/emetDataLoader';
import { loadEmetStudioState } from '../../lib/emetStudioStore';
import type { DesktopUpdateState } from '../../types/desktop';
import type { EmetAuthorizedDevice, EmetPairRequest } from '../../types/worship';
import {
  EMET_PC_SHORTCUTS,
  NAVIGATION_SHORTCUTS,
  OUTPUT_SHORTCUTS,
} from './ShortcutsHelpModal';

// ============================================================================
// 1. Appearance Settings Panel
// ============================================================================

const ZOOM_OPTIONS: { value: UiZoomLevel; label: string; hint: string }[] = [
  { value: 85, label: '85%', hint: 'Compacto' },
  { value: 95, label: '95%', hint: 'Notebook' },
  { value: 100, label: '100%', hint: 'Padrão' },
  { value: 110, label: '110%', hint: 'Grande' },
];

interface AppearanceSettingsPanelProps {
  prefs: UiPreferences;
  isFullscreen: boolean;
  onUpdatePrefs: (patch: Partial<UiPreferences>) => void;
  onResetLayout: () => void;
  onToggleFullscreen: () => void;
}

export function AppearanceSettingsPanel({
  prefs,
  isFullscreen,
  onUpdatePrefs,
  onResetLayout,
  onToggleFullscreen,
}: AppearanceSettingsPanelProps) {
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-studio-border pb-4">
        <div>
          <h1 className="text-lg font-semibold text-studio-text">Aparência e espaço da tela</h1>
          <p className="mt-1 text-xs text-studio-muted">
            Ajuste tema, escala e visibilidade dos painéis neste computador. A tela do projetor permanece sempre escura.
          </p>
        </div>
        <button
          type="button"
          onClick={onResetLayout}
          className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-surface px-3 text-xs font-medium text-studio-body transition-colors hover:bg-studio-elevated hover:text-studio-text"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Restaurar padrão
        </button>
      </div>

      {/* Theme */}
      <section className="rounded-xl border border-studio-border bg-studio-surface p-5 space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-studio-text">Tema do painel</h2>
          <p className="mt-0.5 text-xs text-studio-muted">
            O tema selecionado vale tanto para o Lumina quanto para o Emet PC.
          </p>
        </div>
        <div className="grid max-w-md grid-cols-2 gap-2 rounded-lg bg-studio-elevated p-1">
          <button
            type="button"
            onClick={() => onUpdatePrefs({ theme: 'dark' })}
            className={`flex h-9 items-center justify-center gap-2 rounded-md text-xs font-semibold transition-colors ${
              prefs.theme === 'dark'
                ? 'bg-studio-surface text-studio-text shadow-sm'
                : 'text-studio-muted hover:text-studio-text'
            }`}
          >
            <Moon className="h-4 w-4 text-blue-400" />
            Modo escuro
          </button>
          <button
            type="button"
            onClick={() => onUpdatePrefs({ theme: 'light' })}
            className={`flex h-9 items-center justify-center gap-2 rounded-md text-xs font-semibold transition-colors ${
              prefs.theme === 'light'
                ? 'bg-studio-surface text-studio-text shadow-sm'
                : 'text-studio-muted hover:text-studio-text'
            }`}
          >
            <Sun className="h-4 w-4 text-amber-500" />
            Modo claro
          </button>
        </div>
      </section>

      {/* Zoom Scale */}
      <section className="rounded-xl border border-studio-border bg-studio-surface p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-studio-text">Zoom da interface</h2>
            <p className="mt-0.5 text-xs text-studio-muted">
              Ideal para adaptar o espaço em notebooks menores ou monitores Full HD/4K.
            </p>
          </div>
          <span className="font-mono text-sm font-semibold text-blue-600 tabular-nums dark:text-blue-400">
            {prefs.uiZoom}%
          </span>
        </div>
        <div className="grid max-w-lg grid-cols-2 gap-1.5 rounded-lg bg-studio-elevated p-1 sm:grid-cols-4">
          {ZOOM_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onUpdatePrefs({ uiZoom: opt.value })}
              className={`flex flex-col items-center justify-center rounded-md py-2 text-center transition-colors ${
                prefs.uiZoom === opt.value
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-studio-body hover:bg-studio-hover hover:text-studio-text'
              }`}
            >
              <span className="font-mono text-xs font-bold tabular-nums">{opt.label}</span>
              <span
                className={`text-[10px] ${
                  prefs.uiZoom === opt.value ? 'text-blue-100' : 'text-studio-muted'
                }`}
              >
                {opt.hint}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Panels & Fullscreen */}
      <section className="rounded-xl border border-studio-border bg-studio-surface divide-y divide-studio-border-subtle">
        <div className="px-5 py-4">
          <h2 className="text-sm font-semibold text-studio-text">Painéis e tela cheia</h2>
          <p className="mt-0.5 text-xs text-studio-muted">
            Você também pode arrastar as divisórias laterais para ajustar a largura livremente.
          </p>
        </div>

        <label className="flex cursor-pointer items-center justify-between gap-4 px-5 py-3.5 hover:bg-studio-panel">
          <span className="flex items-center gap-3 text-xs font-medium text-studio-text">
            <PanelLeft className="h-4 w-4 text-studio-muted" />
            <span>
              <span className="block font-semibold">Menu lateral esquerdo recolhido</span>
              <span className="block text-[11px] font-normal text-studio-muted">
                Mantém apenas os ícones para liberar mais área de edição.
              </span>
            </span>
          </span>
          <input
            type="checkbox"
            checked={prefs.leftCollapsed}
            onChange={(e) => onUpdatePrefs({ leftCollapsed: e.target.checked })}
            className="h-4 w-4 rounded accent-blue-600"
          />
        </label>

        <label className="flex cursor-pointer items-center justify-between gap-4 px-5 py-3.5 hover:bg-studio-panel">
          <span className="flex items-center gap-3 text-xs font-medium text-studio-text">
            <PanelRight className="h-4 w-4 text-studio-muted" />
            <span>
              <span className="block font-semibold">Ocultar monitor do projetor</span>
              <span className="block text-[11px] font-normal text-studio-muted">
                Esconde a coluna direita de prévia ao vivo quando precisar de espaço extra.
              </span>
            </span>
          </span>
          <input
            type="checkbox"
            checked={prefs.rightCollapsed}
            onChange={(e) => onUpdatePrefs({ rightCollapsed: e.target.checked })}
            className="h-4 w-4 rounded accent-blue-600"
          />
        </label>

        <label className="flex cursor-pointer items-center justify-between gap-4 px-5 py-3.5 hover:bg-studio-panel">
          <span className="flex items-center gap-3 text-xs font-medium text-studio-text">
            <Monitor className="h-4 w-4 text-studio-muted" />
            <span>
              <span className="block font-semibold">Prévia compacta (notebook)</span>
              <span className="block text-[11px] font-normal text-studio-muted">
                Reduz a altura do monitor lateral em telas com menor resolução vertical.
              </span>
            </span>
          </span>
          <input
            type="checkbox"
            checked={prefs.compactMonitor}
            onChange={(e) => onUpdatePrefs({ compactMonitor: e.target.checked })}
            className="h-4 w-4 rounded accent-blue-600"
          />
        </label>

        <div className="flex items-center justify-between gap-4 px-5 py-3.5">
          <span className="flex items-center gap-3 text-xs font-medium text-studio-text">
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4 text-blue-500" />
            ) : (
              <Maximize2 className="h-4 w-4 text-blue-500" />
            )}
            <span>
              <span className="block font-semibold">Janela em tela cheia</span>
              <span className="block text-[11px] font-normal text-studio-muted">
                Atalho rápido de teclado: <kbd className="font-mono">F11</kbd>
              </span>
            </span>
          </span>
          <button
            type="button"
            onClick={onToggleFullscreen}
            className="h-8 rounded-lg border border-studio-border bg-studio-bg px-3 text-xs font-medium text-studio-text hover:bg-studio-elevated"
          >
            {isFullscreen ? 'Sair' : 'Ativar'}
          </button>
        </div>
      </section>
    </>
  );
}

// ============================================================================
// 2. Emet PC & Bible Study Settings Panel
// ============================================================================

export function EmetSettingsPanel() {
  const [prefs, setPrefs] = useState<EmetReaderPrefs>(() => loadEmetPrefs());
  const [savedFlash, setSavedFlash] = useState(false);
  const [studioSummary] = useState(() => {
    const s = loadEmetStudioState();
    return {
      sermons: s.sermons.length,
      series: s.series.length,
      notes: s.notes.length,
      highlights: s.highlights.length,
      bookmarks: s.bookmarks.length,
      devotionals: s.readDevotionals.length,
    };
  });

  const patch = (next: Partial<EmetReaderPrefs>) => {
    setPrefs((prev) => {
      const updated = { ...prev, ...next };
      saveEmetPrefs(updated, { notifyExternal: true });
      return updated;
    });
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 1600);
  };

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-studio-border pb-4">
        <div>
          <h1 className="text-lg font-semibold text-studio-text">Emet PC e Bíblia de estudo</h1>
          <p className="mt-1 text-xs text-studio-muted">
            Preferências aplicadas imediatamente ao leitor bíblico offline e ao ambiente de preparação de esboços.
          </p>
        </div>
        {savedFlash && (
          <span className="flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <Check className="h-3.5 w-3.5" />
            Salvo automaticamente
          </span>
        )}
      </div>

      {/* Translation & Initial Mode */}
      <section className="rounded-xl border border-studio-border bg-studio-surface p-5 space-y-4">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          <h2 className="text-sm font-semibold text-studio-text">Leitura padrão</h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-studio-body">
              Tradução principal (10 bases offline)
            </label>
            <select
              value={prefs.translation}
              onChange={(e) => patch({ translation: e.target.value as EmetTranslationId })}
              className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
            >
              {EMET_TRANSLATIONS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-studio-body">
              Tradução secundária (comparação)
            </label>
            <select
              value={prefs.secondaryTranslation}
              onChange={(e) =>
                patch({ secondaryTranslation: e.target.value as EmetTranslationId })
              }
              className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
            >
              {EMET_TRANSLATIONS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-studio-body">
              Modo ao abrir o leitor
            </label>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-studio-elevated p-1">
              {(
                [
                  { id: 'reading', label: 'Leitura' },
                  { id: 'study', label: 'Estudo' },
                  { id: 'interlinear', label: 'Interlinear' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => patch({ mode: m.id })}
                  className={`h-7 rounded-md text-xs font-medium transition-colors ${
                    prefs.mode === m.id
                      ? 'bg-studio-surface text-studio-text shadow-sm font-semibold'
                      : 'text-studio-muted hover:text-studio-text'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-studio-body">
              Estilo da fonte bíblica
            </label>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-studio-elevated p-1">
              <button
                type="button"
                onClick={() => patch({ fontStyle: 'serif' })}
                className={`h-7 rounded-md font-serif text-xs font-medium transition-colors ${
                  prefs.fontStyle === 'serif'
                    ? 'bg-studio-surface text-studio-text shadow-sm font-semibold'
                    : 'text-studio-muted hover:text-studio-text'
                }`}
              >
                Serifada
              </button>
              <button
                type="button"
                onClick={() => patch({ fontStyle: 'sans' })}
                className={`h-7 rounded-md text-xs font-medium transition-colors ${
                  prefs.fontStyle === 'sans'
                    ? 'bg-studio-surface text-studio-text shadow-sm font-semibold'
                    : 'text-studio-muted hover:text-studio-text'
                }`}
              >
                Sem serifa
              </button>
            </div>
          </div>
        </div>

        <div className="pt-1">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-medium text-studio-body">Tamanho base da fonte</span>
            <span className="font-mono font-semibold text-blue-600 tabular-nums dark:text-blue-400">
              {prefs.fontSize} px
            </span>
          </div>
          <input
            type="range"
            min={14}
            max={28}
            step={1}
            value={prefs.fontSize}
            onChange={(e) => patch({ fontSize: Number(e.target.value) })}
            className="w-full accent-blue-600"
          />
        </div>
      </section>

      {/* Exegesis Options */}
      <section className="rounded-xl border border-studio-border bg-studio-surface divide-y divide-studio-border-subtle">
        <div className="px-5 py-4">
          <h2 className="text-sm font-semibold text-studio-text">Recursos de exegese (interlinear)</h2>
        </div>

        <label className="flex cursor-pointer items-center justify-between gap-4 px-5 py-3.5 hover:bg-studio-panel">
          <span className="text-xs">
            <span className="block font-semibold text-studio-text">Cores gramaticais</span>
            <span className="block text-[11px] text-studio-muted">
              Diferencia verbos, substantivos e termos principais no grego e hebraico.
            </span>
          </span>
          <input
            type="checkbox"
            checked={prefs.grammarColors}
            onChange={(e) => patch({ grammarColors: e.target.checked })}
            className="h-4 w-4 rounded accent-blue-600"
          />
        </label>

        <label className="flex cursor-pointer items-center justify-between gap-4 px-5 py-3.5 hover:bg-studio-panel">
          <span className="text-xs">
            <span className="block font-semibold text-studio-text">Destacar apenas termos-chave</span>
            <span className="block text-[11px] text-studio-muted">
              Suaviza artigos e partículas para focar nas palavras de maior peso teológico.
            </span>
          </span>
          <input
            type="checkbox"
            checked={prefs.keyTermsOnly}
            onChange={(e) => patch({ keyTermsOnly: e.target.checked })}
            className="h-4 w-4 rounded accent-blue-600"
          />
        </label>

        <label className="flex cursor-pointer items-center justify-between gap-4 px-5 py-3.5 hover:bg-studio-panel">
          <span className="text-xs">
            <span className="block font-semibold text-studio-text">Exibir códigos morfológicos</span>
            <span className="block text-[11px] text-studio-muted">
              Mostra o código gramatical abaixo de cada palavra no modo Interlinear.
            </span>
          </span>
          <input
            type="checkbox"
            checked={prefs.showMorph}
            onChange={(e) => patch({ showMorph: e.target.checked })}
            className="h-4 w-4 rounded accent-blue-600"
          />
        </label>
      </section>

      {/* Local Study Summary */}
      <section className="rounded-xl border border-studio-border bg-studio-surface p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-studio-text">Seu acervo no Emet PC</h2>
          <span className="text-[11px] text-studio-muted">
            Incluído automaticamente no backup completo do Lumina
          </span>
        </div>
        <div className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-3 lg:grid-cols-6">
          <div>
            <div className="text-studio-muted">Esboços</div>
            <div className="mt-0.5 font-mono text-base font-semibold text-studio-text tabular-nums">
              {studioSummary.sermons}
            </div>
          </div>
          <div>
            <div className="text-studio-muted">Séries</div>
            <div className="mt-0.5 font-mono text-base font-semibold text-studio-text tabular-nums">
              {studioSummary.series}
            </div>
          </div>
          <div>
            <div className="text-studio-muted">Notas</div>
            <div className="mt-0.5 font-mono text-base font-semibold text-studio-text tabular-nums">
              {studioSummary.notes}
            </div>
          </div>
          <div>
            <div className="text-studio-muted">Destaques</div>
            <div className="mt-0.5 font-mono text-base font-semibold text-studio-text tabular-nums">
              {studioSummary.highlights}
            </div>
          </div>
          <div>
            <div className="text-studio-muted">Marcadores</div>
            <div className="mt-0.5 font-mono text-base font-semibold text-studio-text tabular-nums">
              {studioSummary.bookmarks}
            </div>
          </div>
          <div>
            <div className="text-studio-muted">Spurgeon</div>
            <div className="mt-0.5 font-mono text-base font-semibold text-studio-text tabular-nums">
              {studioSummary.devotionals}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

// ============================================================================
// 3. Remote Devices & Security Panel
// ============================================================================

interface RemoteDevicesSettingsPanelProps {
  pendingRequests: EmetPairRequest[];
  authorizedClients: EmetAuthorizedDevice[];
  onAuthorize: (requestId: string, approved: boolean) => Promise<void>;
  onRevoke: (clientId: string) => Promise<void>;
  onOpenRemoteModal: () => void;
}

export function RemoteDevicesSettingsPanel({
  pendingRequests,
  authorizedClients,
  onAuthorize,
  onRevoke,
  onOpenRemoteModal,
}: RemoteDevicesSettingsPanelProps) {
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleAuth = async (requestId: string, approved: boolean) => {
    setBusyId(requestId);
    try {
      await onAuthorize(requestId, approved);
    } finally {
      setBusyId(null);
    }
  };

  const handleRevoke = async (clientId: string) => {
    setBusyId(clientId);
    try {
      await onRevoke(clientId);
      setConfirmRevokeId(null);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-studio-border pb-4">
        <div>
          <h1 className="text-lg font-semibold text-studio-text">Dispositivos remotos e segurança</h1>
          <p className="mt-1 text-xs text-studio-muted">
            Gerencie celulares do Emet autorizados a enviar esboços ou controlar a projeção na rede Wi-Fi da igreja.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenRemoteModal}
          className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
        >
          <QrCode className="h-3.5 w-3.5" />
          Abrir QR Code
        </button>
      </div>

      {/* Security Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-blue-500/30 bg-blue-500/[0.07] px-4 py-3 text-xs text-studio-body">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
        <p className="leading-relaxed">
          Toda nova tentativa de conexão pelo celular exige aprovação presencial nesta tela antes de acessar a projeção. Você pode revogar qualquer aparelho imediatamente abaixo.
        </p>
      </div>

      {/* Pending Requests */}
      {pendingRequests.length > 0 && (
        <section className="rounded-xl border border-amber-500/40 bg-studio-surface">
          <div className="border-b border-studio-border-subtle px-5 py-3.5">
            <h2 className="text-sm font-semibold text-studio-text">
              Solicitações pendentes ({pendingRequests.length})
            </h2>
          </div>
          <div className="divide-y divide-studio-border-subtle">
            {pendingRequests.map((req) => (
              <div
                key={req.requestId}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-studio-text">
                    {req.deviceName}
                  </div>
                  <div className="font-mono text-[11px] text-studio-muted">
                    IP: {req.ip} · ID: {req.clientId}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === req.requestId}
                    onClick={() => void handleAuth(req.requestId, false)}
                    className="h-8 rounded-lg border border-studio-border bg-studio-bg px-3 text-xs font-medium text-studio-body hover:border-rose-500/50 hover:text-rose-600 dark:hover:text-rose-400 disabled:opacity-50"
                  >
                    Recusar
                  </button>
                  <button
                    type="button"
                    disabled={busyId === req.requestId}
                    onClick={() => void handleAuth(req.requestId, true)}
                    className="h-8 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
                  >
                    Aprovar
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Authorized Devices */}
      <section className="rounded-xl border border-studio-border bg-studio-surface">
        <div className="border-b border-studio-border-subtle px-5 py-4">
          <h2 className="text-sm font-semibold text-studio-text">
            Aparelhos autorizados ({authorizedClients.length})
          </h2>
        </div>

        {authorizedClients.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
            <Smartphone className="h-7 w-7 text-studio-subtle" />
            <p className="mt-2.5 text-xs font-medium text-studio-text">
              Nenhum celular autorizado no momento
            </p>
            <p className="mt-1 max-w-sm text-[11px] text-studio-muted">
              Clique em <strong>Abrir QR Code</strong> acima para conectar um celular na mesma rede Wi-Fi.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-studio-border-subtle">
            {authorizedClients.map((dev) => (
              <div
                key={dev.clientId}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Smartphone className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-studio-text">
                      {dev.deviceName}
                    </div>
                    <div className="font-mono text-[11px] text-studio-muted">
                      ID: {dev.clientId}
                      {dev.ip ? ` · IP: ${dev.ip}` : ''}
                    </div>
                  </div>
                </div>

                {confirmRevokeId === dev.clientId ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busyId === dev.clientId}
                      onClick={() => void handleRevoke(dev.clientId)}
                      className="h-8 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                    >
                      Confirmar revogação
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRevokeId(null)}
                      className="h-8 rounded-lg border border-studio-border bg-studio-bg px-2.5 text-xs text-studio-muted hover:text-studio-text"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmRevokeId(dev.clientId)}
                    className="flex h-8 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-bg px-3 text-xs font-medium text-studio-body hover:border-rose-500/50 hover:text-rose-600 dark:hover:text-rose-400"
                  >
                    <X className="h-3.5 w-3.5" />
                    Revogar
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

// ============================================================================
// 4. Keyboard Shortcuts & Quick Guide Panel
// ============================================================================

function ShortcutRows({
  rows,
  accent = false,
}: {
  rows: Array<{ keys: string[]; label: string }>;
  accent?: boolean;
}) {
  return (
    <div className="divide-y divide-studio-border-subtle">
      {rows.map((row) => (
        <div key={row.label} className="flex items-center justify-between gap-4 px-5 py-2.5">
          <span className="text-xs text-studio-body">{row.label}</span>
          <div className="flex shrink-0 items-center gap-1">
            {row.keys.map((k, idx) =>
              k === '–' ? (
                <span key={idx} className="text-xs text-studio-subtle">
                  –
                </span>
              ) : (
                <kbd
                  key={k}
                  className={`rounded border border-studio-border bg-studio-bg px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                    accent ? 'text-blue-700 dark:text-blue-300' : 'text-studio-text'
                  }`}
                >
                  {k}
                </kbd>
              )
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

export function ShortcutsSettingsPanel() {
  return (
    <>
      <div className="border-b border-studio-border pb-4">
        <h1 className="text-lg font-semibold text-studio-text">Atalhos de teclado e guia rápido</h1>
        <p className="mt-1 text-xs text-studio-muted">
          Funcionam sempre que nenhum campo de texto estiver selecionado. Pressione <kbd className="font-mono">?</kbd> a qualquer momento para abrir o resumo rápido.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-studio-border bg-studio-surface">
          <div className="flex items-center gap-2 border-b border-studio-border-subtle px-5 py-3.5">
            <Keyboard className="h-4 w-4 text-studio-muted" />
            <h2 className="text-sm font-semibold text-studio-text">Navegação de slides</h2>
          </div>
          <ShortcutRows rows={NAVIGATION_SHORTCUTS} />
        </section>

        <section className="rounded-xl border border-studio-border bg-studio-surface">
          <div className="flex items-center gap-2 border-b border-studio-border-subtle px-5 py-3.5">
            <Monitor className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h2 className="text-sm font-semibold text-studio-text">Telão e busca rápida</h2>
          </div>
          <ShortcutRows rows={OUTPUT_SHORTCUTS} accent />
        </section>
      </div>

      <section className="rounded-xl border border-studio-border bg-studio-surface">
        <div className="flex items-center gap-2 border-b border-studio-border-subtle px-5 py-3.5">
          <BookOpen className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          <h2 className="text-sm font-semibold text-studio-text">Emet PC (Estudo e Modo Púlpito)</h2>
        </div>
        <ShortcutRows rows={EMET_PC_SHORTCUTS} />
      </section>
    </>
  );
}

// ============================================================================
// 5. System, Updates & Storage Cleanup Panel
// ============================================================================

interface SystemStorageSettingsPanelProps {
  summary: BackupInventorySummary | null;
  loadingSummary: boolean;
  onRefreshSummary: () => Promise<void>;
  desktopUpdateState: DesktopUpdateState | null;
  onDesktopUpdateState: (state: DesktopUpdateState) => void;
  onOpenWhatsNew?: () => void;
}

export function SystemStorageSettingsPanel({
  summary,
  loadingSummary,
  onRefreshSummary,
  desktopUpdateState,
  onDesktopUpdateState,
  onOpenWhatsNew,
}: SystemStorageSettingsPanelProps) {
  const desktop = typeof window !== 'undefined' ? window.luminaDesktop : undefined;
  const isDesktop = Boolean(desktop?.isDesktop);

  // Desktop updater form state
  const [repo, setRepo] = useState(desktopUpdateState?.repo || '');
  const [token, setToken] = useState('');
  const [savingRepo, setSavingRepo] = useState(false);
  const [showAdvancedRepo, setShowAdvancedRepo] = useState(false);
  const [repoFeedback, setRepoFeedback] = useState<string | null>(null);

  // Brand / support section state
  const [supportStatus, setSupportStatus] = useState<string | null>(null);
  const [pixCopied, setPixCopied] = useState(false);
  const [pixQrUrl, setPixQrUrl] = useState<string | null>(null);

  // Browser storage estimate + Emet cache cleanup
  const [browserStorage, setBrowserStorage] = useState<{ usage: number; quota: number } | null>(null);
  const [confirmClearCache, setConfirmClearCache] = useState(false);
  const [clearingCache, setClearingCache] = useState(false);
  const [cacheMessage, setCacheMessage] = useState<string | null>(null);

  useEffect(() => {
    if (desktopUpdateState?.repo) {
      setRepo((prev) => prev || desktopUpdateState.repo || '');
    }
  }, [desktopUpdateState?.repo]);

  useEffect(() => {
    const key = LUMINA_BRAND_SUPPORT.pixKey.trim();
    if (!key) {
      setPixQrUrl(null);
      return;
    }
    let cancelled = false;
    void QRCode.toDataURL(key, { width: 160, margin: 1 })
      .then((url) => {
        if (!cancelled) setPixQrUrl(url);
      })
      .catch(() => {
        if (!cancelled) setPixQrUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadStorageEstimate = async () => {
    try {
      if (navigator.storage && typeof navigator.storage.estimate === 'function') {
        const est = await navigator.storage.estimate();
        if (typeof est.usage === 'number' && typeof est.quota === 'number') {
          setBrowserStorage({ usage: est.usage, quota: est.quota });
        }
      }
    } catch {
      // ignore unsupported storage estimate
    }
  };

  useEffect(() => {
    void loadStorageEstimate();
  }, []);

  const handleCheckUpdates = async () => {
    if (!desktop) return;
    const next = await desktop.checkForUpdates();
    onDesktopUpdateState(next);
  };

  const handleDownloadUpdate = async () => {
    if (!desktop) return;
    const next = await desktop.downloadUpdate();
    onDesktopUpdateState(next);
  };

  const handleInstallUpdate = async () => {
    if (!desktop) return;
    await desktop.installUpdate();
  };

  const handleSaveRepo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!desktop) return;
    setSavingRepo(true);
    setRepoFeedback(null);
    try {
      const next = await desktop.saveUpdaterConfig({
        repo: repo.trim(),
        token: token.trim() || undefined,
      });
      onDesktopUpdateState(next);
      setToken('');
      if (next.status !== 'error') {
        setShowAdvancedRepo(false);
        setRepoFeedback('Repositório salvo. Verificando...');
        const checked = await desktop.checkForUpdates();
        onDesktopUpdateState(checked);
        setRepoFeedback(null);
      }
    } finally {
      setSavingRepo(false);
    }
  };

  const handleClearToken = async () => {
    if (!desktop) return;
    setSavingRepo(true);
    try {
      const next = await desktop.saveUpdaterConfig({ repo: repo.trim(), clearToken: true });
      onDesktopUpdateState(next);
      setToken('');
    } finally {
      setSavingRepo(false);
    }
  };

  const handleClearEmetCache = async () => {
    setClearingCache(true);
    setCacheMessage(null);
    try {
      await clearEmetReadCache();
      setConfirmClearCache(false);
      setCacheMessage(
        'Cache temporário do Emet PC limpo com sucesso. Seus esboços, notas, músicas e vídeos permanecem intactos.'
      );
      await loadStorageEstimate();
      await onRefreshSummary();
    } finally {
      setClearingCache(false);
    }
  };

  const updateStatusLabel = (state: DesktopUpdateState) => {
    switch (state.status) {
      case 'unconfigured':
        return 'Informe o repositório público do GitHub para ativar';
      case 'checking':
        return 'Verificando novas versões no GitHub...';
      case 'available':
        return `Nova versão v${state.availableVersion} pronta para baixar`;
      case 'downloading':
        return `Baixando atualização v${state.availableVersion ?? ''} (${state.downloadPercent ?? 0}%)`;
      case 'downloaded':
        return `Versão v${state.availableVersion} baixada — pronta para instalar`;
      case 'up-to-date':
        return 'Você já está na versão mais recente';
      case 'error':
        return 'Não foi possível concluir a verificação';
      default:
        return 'Pronto para verificar atualizações';
    }
  };

  const totalMediaBytes = summary
    ? summary.sizes.imagesAndDocsBytes + summary.sizes.videosBytes
    : 0;
  const totalDataBytes = summary
    ? summary.sizes.coreBytes +
      summary.sizes.escalasBytes +
      summary.sizes.dmxBytes +
      summary.sizes.favoritesBytes
    : 0;

  return (
    <>
      <div className="border-b border-studio-border pb-4">
        <h1 className="text-lg font-semibold text-studio-text">Sistema, atualizações e armazenamento</h1>
        <p className="mt-1 text-xs text-studio-muted">
          Acompanhe atualizações do aplicativo, consulte o espaço ocupado localmente e faça limpeza segura de cache.
        </p>
      </div>

      {/* Updates Card */}
      <section className="rounded-xl border border-studio-border bg-studio-surface p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-studio-text">Atualizações do Lumina Worship</h2>
            {isDesktop && desktopUpdateState ? (
              <p className="mt-0.5 text-xs text-studio-muted">
                Versão instalada:{' '}
                <span className="font-mono font-semibold text-blue-600 tabular-nums dark:text-blue-400">
                  v{desktopUpdateState.currentVersion}
                </span>
                {' · Canal estável'}
                {desktopUpdateState.isPortable ? ' · Modo Portátil' : ' · Instalador Windows'}
              </p>
            ) : (
              <p className="mt-0.5 text-xs text-studio-muted">
                Versão:{' '}
                <span className="font-mono font-semibold text-blue-600 tabular-nums dark:text-blue-400">
                  v{APP_VERSION}
                </span>
                {' · Canal estável'}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {onOpenWhatsNew && (
              <button
                type="button"
                onClick={onOpenWhatsNew}
                className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-bg px-3 text-xs font-medium text-studio-body transition-colors hover:bg-studio-elevated hover:text-studio-text"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Novidades da versão
              </button>
            )}
            {isDesktop && desktopUpdateState?.status === 'up-to-date' && (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-blue-500" />
            )}
          </div>
        </div>

        {isDesktop && desktopUpdateState && (
          <>
            <div className="rounded-lg border border-studio-border bg-studio-bg p-4 space-y-2.5">
              <div className="text-xs font-semibold text-studio-text">
                {updateStatusLabel(desktopUpdateState)}
              </div>
              {desktopUpdateState.repo && (
                <div className="font-mono text-[11px] text-studio-muted">
                  Origem: {desktopUpdateState.repo}
                </div>
              )}
              {desktopUpdateState.releaseNotes && (
                <p className="text-xs leading-relaxed text-studio-muted">
                  {desktopUpdateState.releaseNotes}
                </p>
              )}
              {desktopUpdateState.errorMessage && (
                <p className="text-xs text-rose-700 dark:text-rose-300">
                  {desktopUpdateState.errorMessage}
                </p>
              )}
              {repoFeedback && (
                <p className="text-xs text-blue-700 dark:text-blue-300">{repoFeedback}</p>
              )}

              {desktopUpdateState.status === 'downloading' && (
                <div className="h-2 w-full overflow-hidden rounded-full bg-studio-elevated">
                  <div
                    className="h-full bg-blue-600 transition-all duration-200"
                    style={{ width: `${desktopUpdateState.downloadPercent ?? 0}%` }}
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {desktopUpdateState.status === 'downloaded' ? (
                  <button
                    type="button"
                    onClick={() => void handleInstallUpdate()}
                    className="flex h-8 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white hover:bg-blue-500"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    Instalar v{desktopUpdateState.availableVersion} e reiniciar
                  </button>
                ) : desktopUpdateState.status === 'available' ? (
                  <button
                    type="button"
                    onClick={() => void handleDownloadUpdate()}
                    className="flex h-8 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white hover:bg-blue-500"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Baixar v{desktopUpdateState.availableVersion}
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={() => void handleCheckUpdates()}
                  disabled={
                    desktopUpdateState.status === 'checking' ||
                    desktopUpdateState.status === 'downloading' ||
                    !desktopUpdateState.repo
                  }
                  className="flex h-8 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-surface px-3 text-xs font-medium text-studio-text hover:bg-studio-elevated disabled:opacity-45"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${
                      desktopUpdateState.status === 'checking' ? 'animate-spin' : ''
                    }`}
                  />
                  Verificar atualizações
                </button>
              </div>
            </div>

            <div className="border-t border-studio-border-subtle pt-3">
              <button
                type="button"
                onClick={() => setShowAdvancedRepo((v) => !v)}
                className="flex w-full items-center justify-between text-xs font-medium text-studio-muted hover:text-studio-text"
              >
                <span>Opções avançadas de repositório (opcional)</span>
                {showAdvancedRepo ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>

              {showAdvancedRepo && (
                <form onSubmit={handleSaveRepo} className="mt-3 space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-studio-body">
                      Repositório GitHub (usuario/repositorio ou link)
                    </label>
                    <input
                      type="text"
                      value={repo}
                      onChange={(e) => setRepo(e.target.value)}
                      placeholder="ex: seuusuario/lumina-worship"
                      className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 font-mono text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="flex items-center gap-1.5 text-xs font-medium text-studio-body">
                        <KeyRound className="h-3.5 w-3.5 text-blue-400" />
                        Token (apenas se o repositório for privado)
                      </label>
                      {desktopUpdateState.hasToken && (
                        <button
                          type="button"
                          onClick={() => void handleClearToken()}
                          className="flex items-center gap-1 text-[11px] text-rose-500 hover:underline"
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
                      className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 font-mono text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingRepo || !repo.trim()}
                      className="h-8 rounded-lg border border-studio-border bg-studio-elevated px-3.5 text-xs font-semibold text-studio-text hover:bg-studio-hover disabled:opacity-45"
                    >
                      {savingRepo ? 'Salvando...' : 'Salvar e verificar'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </>
        )}
      </section>

      {/* Storage Diagnostics & Safe Cache Cleanup */}
      <section className="rounded-xl border border-studio-border bg-studio-surface p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <HardDrive className="h-4 w-4 text-studio-muted" />
            <h2 className="text-sm font-semibold text-studio-text">Armazenamento local</h2>
          </div>
          <button
            type="button"
            disabled={loadingSummary}
            onClick={() => {
              void onRefreshSummary();
              void loadStorageEstimate();
            }}
            className="flex h-8 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-bg px-3 text-xs font-medium text-studio-body hover:bg-studio-elevated disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingSummary ? 'animate-spin' : ''}`} />
            Recalcular
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-3">
          <div className="border-b border-studio-border-subtle pb-2.5 sm:border-b-0 sm:border-r sm:pb-0 sm:pr-4">
            <div className="text-studio-muted">Músicas, cultos, DMX e Emet PC</div>
            <div className="mt-1 font-mono text-base font-semibold text-studio-text tabular-nums">
              {loadingSummary ? '—' : formatBytes(totalDataBytes)}
            </div>
          </div>
          <div className="border-b border-studio-border-subtle pb-2.5 sm:border-b-0 sm:border-r sm:pb-0 sm:pr-4">
            <div className="text-studio-muted">Imagens, PDFs e vídeos</div>
            <div className="mt-1 font-mono text-base font-semibold text-studio-text tabular-nums">
              {loadingSummary ? '—' : formatBytes(totalMediaBytes)}
            </div>
          </div>
          <div>
            <div className="text-studio-muted">Uso total estimado no app</div>
            <div className="mt-1 font-mono text-base font-semibold text-studio-text tabular-nums">
              {browserStorage ? formatBytes(browserStorage.usage) : '—'}
            </div>
          </div>
        </div>

        {cacheMessage && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-900 dark:text-emerald-200">
            <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>{cacheMessage}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-studio-border-subtle pt-4">
          <div className="min-w-0 max-w-md text-xs">
            <div className="font-semibold text-studio-text">Limpar cache de leitura do Emet PC</div>
            <p className="mt-0.5 text-[11px] leading-relaxed text-studio-muted">
              Remove apenas os textos descompactados temporários da Bíblia/Strong (recriados automaticamente ao abrir). Não apaga esboços, notas, músicas nem vídeos.
            </p>
          </div>
          {confirmClearCache ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={clearingCache}
                onClick={() => void handleClearEmetCache()}
                className="h-8 rounded-lg bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
              >
                {clearingCache ? 'Limpando...' : 'Confirmar limpeza'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearCache(false)}
                className="h-8 rounded-lg border border-studio-border bg-studio-bg px-2.5 text-xs text-studio-muted hover:text-studio-text"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClearCache(true)}
              className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-bg px-3 text-xs font-medium text-studio-body hover:border-amber-500/50 hover:text-studio-text"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Limpar cache
            </button>
          )}
        </div>
      </section>

      {/* Free for Churches · Brand & Support / Donation */}
      <section className="rounded-xl border border-studio-border bg-studio-surface p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 max-w-xl">
            <div className="flex items-center gap-2 text-xs text-studio-muted">
              <span>{LUMINA_BRAND_SUPPORT.brandName}</span>
              <span aria-hidden="true">·</span>
              <span>{LUMINA_BRAND_SUPPORT.licenseLabel}</span>
            </div>
            <h2 className="mt-1 text-sm font-semibold text-studio-text">
              Apoie a continuidade gratuita do Lumina
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-studio-muted">
              {LUMINA_BRAND_SUPPORT.missionSummary} Se este software tem abençoado sua igreja,
              considere apoiar o desenvolvimento de novas atualizações.
            </p>
          </div>
          <Heart className="h-5 w-5 shrink-0 text-studio-subtle" />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              void openSafeExternalUrl(LUMINA_BRAND_SUPPORT.supportUrl).then((res) => {
                if (res === 'copied') {
                  setSupportStatus('Link de apoio copiado para a área de transferência.');
                  setTimeout(() => setSupportStatus(null), 3500);
                } else if (res === 'opened') {
                  setSupportStatus('Página de apoio aberta no navegador padrão.');
                  setTimeout(() => setSupportStatus(null), 3500);
                }
              });
            }}
            className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
          >
            <Heart className="h-3.5 w-3.5" />
            <span>{LUMINA_BRAND_SUPPORT.supportButtonLabel}</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </button>

          {LUMINA_BRAND_SUPPORT.pixKey.trim() && (
            <button
              type="button"
              onClick={() => {
                if (navigator.clipboard?.writeText) {
                  void navigator.clipboard.writeText(LUMINA_BRAND_SUPPORT.pixKey.trim()).then(() => {
                    setPixCopied(true);
                    setTimeout(() => setPixCopied(false), 2500);
                  });
                }
              }}
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-bg px-3.5 text-xs font-medium text-studio-text transition-colors hover:bg-studio-elevated"
            >
              {pixCopied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{pixCopied ? 'Chave PIX copiada' : 'Copiar chave PIX'}</span>
            </button>
          )}
        </div>

        {supportStatus && (
          <p className="text-xs font-medium text-blue-600 dark:text-blue-400">{supportStatus}</p>
        )}

        {LUMINA_BRAND_SUPPORT.pixKey.trim() && pixQrUrl && (
          <div className="flex flex-wrap items-center gap-4 border-t border-studio-border-subtle pt-4">
            <img
              src={pixQrUrl}
              alt="QR Code PIX de apoio ao Lumina Worship"
              referrerPolicy="no-referrer"
              className="h-24 w-24 rounded-lg border border-studio-border bg-white p-1.5"
            />
            <div className="min-w-0 text-xs">
              <div className="font-semibold text-studio-text">{LUMINA_BRAND_SUPPORT.pixRecipient}</div>
              <div className="mt-0.5 font-mono text-[11px] text-studio-body">
                {LUMINA_BRAND_SUPPORT.pixKey}
              </div>
              <p className="mt-1 text-[11px] text-studio-muted">
                {LUMINA_BRAND_SUPPORT.pixDescription}
              </p>
            </div>
          </div>
        )}
      </section>
    </>
  );
}
