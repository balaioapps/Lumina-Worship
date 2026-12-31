import { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Download,
  Loader2,
  Mic,
  MicOff,
  Play,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import type { AudioInputOption } from '../../hooks/useAutoListen';
import { AUTO_LISTEN_MODEL_SPECS } from '../../lib/autoListenModelStore';
import type {
  AutoListenModelProfile,
  AutoListenPreferences,
  AutoListenState,
  SuggestedVerse,
} from '../../types/worship';

export interface AutoListenControlProps {
  state: AutoListenState;
  prefs: AutoListenPreferences;
  devices: AudioInputOption[];
  cachedSizeMb: number;
  onToggle: () => void;
  onUpdatePrefs: (patch: Partial<AutoListenPreferences>) => void;
  onRefreshDevices: () => void;
  onDownloadModel: (profile?: AutoListenModelProfile) => void;
  onCancelDownload: () => void;
  onRemoveModels: () => void;
  onPreviewSuggestedVerse?: (verse: SuggestedVerse) => void;
  onProjectSuggestedVerse?: (verse: SuggestedVerse) => void;
  onDismissSuggestedVerse?: (id?: string) => void;
}

function getButtonLabel(state: AutoListenState): string {
  if (state.status === 'downloading') {
    const pct = Math.round(state.downloadProgress * 100);
    return `Baixando ${pct}%`;
  }
  if (state.status === 'loading') return state.downloadLabel || 'Iniciando...';
  if (state.enabled) {
    if (state.status === 'paused-manual') return 'Pausa manual';
    if (state.status === 'listening-bible' || state.status === 'waiting-song') {
      return 'Ouvindo · Bíblia';
    }
    return 'Ouvindo · Louvor';
  }
  return 'Ouvir e trocar';
}

export function AutoListenControl({
  state,
  prefs,
  devices,
  cachedSizeMb,
  onToggle,
  onUpdatePrefs,
  onRefreshDevices,
  onDownloadModel,
  onCancelDownload,
  onRemoveModels,
  onPreviewSuggestedVerse,
  onProjectSuggestedVerse,
  onDismissSuggestedVerse,
}: AutoListenControlProps) {
  const [open, setOpen] = useState(false);

  const isListeningSong = state.enabled && state.status === 'listening';
  const isListeningBible =
    state.enabled && (state.status === 'listening-bible' || state.status === 'waiting-song');
  const isListening = isListeningSong || isListeningBible;
  const isPausedManual = state.enabled && state.status === 'paused-manual';
  const isDownloading = state.status === 'downloading';
  const isLoading = state.status === 'loading';
  const hasError = state.status === 'error' || Boolean(state.errorMessage);
  const vuPct = Math.round(Math.max(0, Math.min(1, state.audioLevel)) * 100);
  const confPct = Math.round(Math.max(0, Math.min(1, state.lastMatchConfidence)) * 100);
  const suggested = state.suggestedVerse ?? null;
  const recentSuggested = state.recentSuggestedVerses ?? [];
  const verseDetectionOn = prefs.verseDetectionEnabled !== false;

  const handleMainClick = () => {
    if (isDownloading) {
      setOpen(true);
      return;
    }
    if (!state.enabled && !state.modelReady) {
      setOpen(true);
      return;
    }
    onToggle();
  };

  return (
    <div className="mt-2 rounded-lg border border-studio-border bg-studio-surface/70">
      <div className="flex items-center gap-1 p-1">
        <button
          type="button"
          onClick={handleMainClick}
          title={isLoading ? 'Clique para cancelar a inicialização' : undefined}
          className={`flex h-8 min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-xs font-semibold transition-colors ${
            isListeningSong
              ? 'bg-emerald-600 text-white hover:bg-emerald-500'
              : isListeningBible
                ? 'bg-sky-600 text-white hover:bg-sky-500'
                : isPausedManual
                  ? 'bg-amber-600/90 text-white hover:bg-amber-500'
                  : isDownloading || isLoading
                    ? 'bg-blue-600/20 text-blue-700 hover:bg-blue-600/30 dark:text-blue-200'
                    : 'text-studio-text hover:bg-studio-elevated'
          }`}
        >
          {isLoading || isDownloading ? (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
          ) : state.enabled ? (
            <Mic className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <MicOff className="h-3.5 w-3.5 shrink-0 text-studio-muted" />
          )}
          <span className="truncate">{getButtonLabel(state)}</span>
          {isListening && (
            <span className="ml-0.5 font-mono text-[10px] font-medium tabular-nums opacity-90">
              {vuPct}%
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            if (!open) onRefreshDevices();
            setOpen((prev) => !prev);
          }}
          title="Configurar entrada de áudio e modelo offline"
          aria-label="Configurar escuta automática"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text"
        >
          {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* Real-time signal meter bar when capturing audio */}
      {state.enabled && (
        <div className="h-1 w-full overflow-hidden rounded-b-lg bg-studio-border/50">
          <div
            className={`h-full transition-[width] duration-75 ${
              isListeningSong
                ? 'bg-emerald-500'
                : isListeningBible
                  ? 'bg-sky-500'
                  : isPausedManual
                    ? 'bg-amber-500'
                    : 'bg-blue-500'
            }`}
            style={{ width: `${vuPct}%` }}
          />
        </div>
      )}

      {/* Recognized Bible verse / passage suggestion card */}
      {suggested && (
        <div className="border-t border-amber-500/35 bg-amber-500/10 px-2.5 py-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-300" />
                <span className="text-[11px] font-bold text-studio-text">
                  {suggested.referenceLabel}
                </span>
                <span className="rounded bg-amber-500/20 px-1 py-0.5 font-mono text-[9px] font-bold text-amber-800 dark:text-amber-200">
                  {suggested.sourceTranslation}
                </span>
                <span className="text-[9px] font-medium text-studio-muted">
                  {suggested.matchedBy === 'reference' ? 'Ref. falada' : 'Trecho citado'}
                </span>
                <span className="font-mono text-[9px] tabular-nums text-studio-muted">
                  {Math.round(suggested.confidence * 100)}%
                </span>
              </div>
              <p className="mt-1 line-clamp-2 text-[10px] leading-snug text-studio-body">
                {suggested.text}
              </p>
            </div>
            {onDismissSuggestedVerse && (
              <button
                type="button"
                onClick={() => onDismissSuggestedVerse(suggested.id)}
                title="Dispensar sugestão"
                aria-label="Dispensar sugestão de versículo"
                className="shrink-0 rounded p-0.5 text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <div className="mt-2 flex items-center gap-1.5">
            {onPreviewSuggestedVerse && (
              <button
                type="button"
                onClick={() => onPreviewSuggestedVerse(suggested)}
                className="flex h-7 flex-1 items-center justify-center gap-1 rounded-md border border-studio-border bg-studio-panel px-2 text-[10px] font-semibold text-studio-text transition-colors hover:bg-studio-elevated"
              >
                <BookOpen className="h-3 w-3" />
                Prévia
              </button>
            )}
            {onProjectSuggestedVerse && (
              <button
                type="button"
                onClick={() => onProjectSuggestedVerse(suggested)}
                className="flex h-7 flex-1 items-center justify-center gap-1 rounded-md bg-blue-600 px-2 text-[10px] font-semibold text-white transition-colors hover:bg-blue-500"
              >
                <Play className="h-3 w-3" />
                Projetar
              </button>
            )}
          </div>
          {recentSuggested.length > 0 && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1 border-t border-amber-500/20 pt-1.5">
              {recentSuggested.map((alt) => (
                <button
                  key={alt.id}
                  type="button"
                  onClick={() => onPreviewSuggestedVerse?.(alt)}
                  title={`${alt.referenceLabel} (${alt.sourceTranslation}) — clique para abrir na prévia`}
                  className="rounded border border-studio-border/80 bg-studio-panel/80 px-1.5 py-0.5 text-[9px] font-medium text-studio-body transition-colors hover:border-amber-500/50 hover:text-studio-text"
                >
                  {alt.referenceLabel} · {alt.sourceTranslation}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Discrete last heard readout when listening */}
      {state.enabled && !open && state.lastHeardText && (
        <div className="flex items-center justify-between gap-2 border-t border-studio-border/60 px-2.5 py-1 text-[10px] text-studio-muted">
          <span className="truncate italic">“{state.lastHeardText}”</span>
          {confPct > 0 && (
            <span className="shrink-0 font-mono font-semibold tabular-nums text-studio-body">
              {confPct}%
            </span>
          )}
        </div>
      )}

      {/* Compact inline error when drawer is collapsed */}
      {hasError && !open && state.errorMessage && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex w-full items-center gap-1.5 border-t border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-left text-[10px] font-medium text-rose-700 dark:text-rose-300"
        >
          <AlertCircle className="h-3 w-3 shrink-0" />
          <span className="truncate">{state.errorMessage}</span>
        </button>
      )}

      {/* Expanded settings drawer */}
      {open && (
        <div className="space-y-3 border-t border-studio-border p-2.5 text-[11px]">
          {state.errorMessage && (
            <div className="flex items-start gap-2 rounded-md border border-rose-500/35 bg-rose-500/10 p-2 text-[11px] text-rose-700 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span className="leading-snug">{state.errorMessage}</span>
            </div>
          )}

          {/* Offline model status & download */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-studio-text">Modelo offline</span>
              <span
                className={`font-mono text-[10px] font-semibold tabular-nums ${
                  state.modelReady
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {state.modelReady
                  ? cachedSizeMb > 0
                    ? `Pronto · ${cachedSizeMb} MB`
                    : 'Pronto offline'
                  : 'Não baixado'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {(['fast', 'balanced'] as AutoListenModelProfile[]).map((profile) => {
                const spec = AUTO_LISTEN_MODEL_SPECS[profile];
                const selected = prefs.modelProfile === profile;
                return (
                  <button
                    key={profile}
                    type="button"
                    disabled={isDownloading}
                    onClick={() => onUpdatePrefs({ modelProfile: profile })}
                    className={`rounded-md border px-2 py-1.5 text-left transition-colors ${
                      selected
                        ? 'border-blue-500 bg-blue-600/12 text-studio-text'
                        : 'border-studio-border bg-studio-panel text-studio-muted hover:text-studio-text'
                    }`}
                  >
                    <div className="truncate text-[11px] font-semibold">
                      {profile === 'fast' ? 'Rápido' : 'Equilibrado'}
                    </div>
                    <div className="font-mono text-[10px] tabular-nums opacity-80">
                      ~{spec.approxMb} MB
                    </div>
                  </button>
                );
              })}
            </div>

            {isDownloading ? (
              <div className="space-y-1.5 rounded-md border border-blue-500/35 bg-blue-500/10 p-2">
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="truncate text-blue-700 dark:text-blue-200">
                    {state.downloadLabel || 'Baixando...'}
                  </span>
                  <button
                    type="button"
                    onClick={onCancelDownload}
                    className="shrink-0 text-blue-700 hover:underline dark:text-blue-200"
                    title="Cancelar download"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded bg-blue-500/20">
                  <div
                    className="h-full bg-blue-500 transition-[width] duration-150"
                    style={{ width: `${Math.round(state.downloadProgress * 100)}%` }}
                  />
                </div>
              </div>
            ) : !state.modelReady ? (
              <button
                type="button"
                onClick={() => onDownloadModel(prefs.modelProfile)}
                className="flex h-8 w-full items-center justify-center gap-1.5 rounded-md bg-blue-600 px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-blue-500"
              >
                <Download className="h-3.5 w-3.5" />
                Baixar modelo offline (~{AUTO_LISTEN_MODEL_SPECS[prefs.modelProfile].approxMb} MB)
              </button>
            ) : (
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="text-[10px] text-studio-muted">
                  Funciona 100% sem internet neste PC.
                </span>
                <button
                  type="button"
                  onClick={onRemoveModels}
                  title="Remover modelo do cache local"
                  className="inline-flex shrink-0 items-center gap-1 text-[10px] text-studio-muted transition-colors hover:text-rose-500"
                >
                  <Trash2 className="h-3 w-3" />
                  Limpar
                </button>
              </div>
            )}
          </div>

          {/* Audio input selector */}
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="auto-listen-device" className="font-semibold text-studio-text">
                Entrada de áudio
              </label>
              <button
                type="button"
                onClick={onRefreshDevices}
                title="Atualizar lista de microfones e mesas USB"
                className="inline-flex items-center gap-1 text-[10px] text-studio-muted hover:text-studio-text"
              >
                <RefreshCw className="h-3 w-3" />
                Atualizar
              </button>
            </div>
            <select
              id="auto-listen-device"
              value={prefs.preferredDeviceId}
              onChange={(e) => onUpdatePrefs({ preferredDeviceId: e.target.value })}
              className="h-8 w-full rounded-md border border-studio-border bg-studio-panel px-2 text-[11px] text-studio-text outline-none focus:border-blue-500"
            >
              <option value="">Entrada padrão do sistema</option>
              {devices.map((dev) => (
                <option key={dev.deviceId} value={dev.deviceId}>
                  {dev.label}
                </option>
              ))}
            </select>
            {state.enabled && (
              <div className="space-y-1 pt-0.5">
                <div className="flex items-center justify-between text-[10px] text-studio-muted">
                  <span className="truncate">{state.deviceLabel || 'Captando áudio'}</span>
                  <span className="font-mono tabular-nums text-studio-text">{vuPct}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded bg-studio-border/60">
                  <div
                    className={`h-full transition-[width] duration-75 ${
                      vuPct > 85 ? 'bg-amber-500' : 'bg-emerald-500'
                    }`}
                    style={{ width: `${vuPct}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Calibration controls */}
          <div className="space-y-2 border-t border-studio-border/70 pt-2">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-medium text-studio-text">Limiar de silêncio</span>
                <span className="font-mono tabular-nums text-studio-muted">
                  {Math.round(prefs.sensitivity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.01}
                max={0.2}
                step={0.005}
                value={prefs.sensitivity}
                onChange={(e) => onUpdatePrefs({ sensitivity: Number(e.target.value) })}
                className="h-1.5 w-full cursor-pointer accent-blue-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="block text-[10px] font-medium text-studio-text">
                  Sensibilidade
                </span>
                <select
                  value={
                    prefs.confidenceThreshold <= 0.45
                      ? '0.44'
                      : prefs.confidenceThreshold >= 0.62
                        ? '0.64'
                        : '0.52'
                  }
                  onChange={(e) =>
                    onUpdatePrefs({ confidenceThreshold: Number(e.target.value) })
                  }
                  className="h-7 w-full rounded-md border border-studio-border bg-studio-panel px-1.5 text-[10px] text-studio-text outline-none focus:border-blue-500"
                >
                  <option value="0.44">Ágil</option>
                  <option value="0.52">Equilibrada</option>
                  <option value="0.64">Conservadora</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="block text-[10px] font-medium text-studio-text">
                  Pausa manual
                </span>
                <select
                  value={String(prefs.manualHoldSeconds)}
                  onChange={(e) =>
                    onUpdatePrefs({ manualHoldSeconds: Number(e.target.value) })
                  }
                  className="h-7 w-full rounded-md border border-studio-border bg-studio-panel px-1.5 font-mono text-[10px] tabular-nums text-studio-text outline-none focus:border-blue-500"
                >
                  <option value="4">4s</option>
                  <option value="6">6s</option>
                  <option value="10">10s</option>
                  <option value="15">15s</option>
                </select>
              </label>
            </div>

            {/* Bible recognition toggle & 10-translation index progress */}
            <div className="space-y-1 border-t border-studio-border/60 pt-2">
              <label className="flex cursor-pointer items-center justify-between gap-2 text-[10px]">
                <span className="font-medium text-studio-text">
                  Reconhecer versículos (10 traduções)
                </span>
                <input
                  type="checkbox"
                  checked={verseDetectionOn}
                  onChange={(e) =>
                    onUpdatePrefs({ verseDetectionEnabled: e.target.checked })
                  }
                  className="h-3.5 w-3.5 accent-amber-500"
                />
              </label>
              {verseDetectionOn && state.bibleIndexStatus && state.bibleIndexStatus !== 'idle' && (
                <div className="flex items-center justify-between text-[9px] text-studio-muted">
                  <span>
                    {state.bibleIndexStatus === 'indexing'
                      ? 'Preparando índice offline...'
                      : state.bibleIndexStatus === 'ready'
                        ? 'Busca offline ativa nas traduções'
                        : 'Falha ao indexar traduções'}
                  </span>
                  <span className="font-mono tabular-nums">
                    {state.bibleIndexedCount ?? 0}/{state.bibleIndexTotal ?? 10}
                  </span>
                </div>
              )}
            </div>
          </div>

          {state.lastHeardText && (
            <div className="rounded-md border border-studio-border/80 bg-studio-panel px-2 py-1.5 text-[10px]">
              <div className="flex items-center justify-between text-studio-muted">
                <span>Último trecho ouvido</span>
                {confPct > 0 && (
                  <span className="font-mono font-semibold tabular-nums text-studio-text">
                    {confPct}%
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-studio-body">“{state.lastHeardText}”</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
