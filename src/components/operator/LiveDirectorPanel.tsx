import { useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eraser,
  EyeOff,
  History,
  Keyboard,
  Layers,
  Maximize2,
  Megaphone,
  Minimize2,
  Monitor,
  MonitorOff,
  Music,
  PanelRightClose,
  Pause,
  Play,
  QrCode,
  Search,
  Send,
  SkipForward,
  Snowflake,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { DmxDriverRuntimeState } from '../../lib/dmxUsbDriver';
import { extractTokensAndMarkup } from '../../lib/typographyEngine';
import type {
  DmxLightingConfig,
  LiveOutputState,
  RecentHistoryItem,
  StageAlertTarget,
} from '../../types/worship';
import { ProjectionCanvas } from '../projector/ProjectionCanvas';
import { AutoListenControl, type AutoListenControlProps } from './AutoListenControl';
import { DmxMiniStageMonitor } from './DmxMiniStageMonitor';

interface LiveDirectorPanelProps {
  liveState: LiveOutputState;
  customMediaUrl: string | null;
  customMediaKind: 'image' | 'video' | null;
  canPrev: boolean;
  canNext: boolean;
  carouselActive?: boolean;
  recentHistory: RecentHistoryItem[];
  onRecallRecent: (item: RecentHistoryItem) => void;
  onClearRecentHistory: () => void;
  onStopCarousel?: () => void;
  onPrevSlide: () => void;
  onNextSlide: () => void;
  onToggleMediaPlay?: () => void;
  onToggleMediaMute?: () => void;
  onToggleBlackout: () => void;
  onToggleFreeze?: () => void;
  isFrozen?: boolean;
  frozenLiveState?: LiveOutputState;
  onToggleClearText: () => void;
  onToggleLogoMode: () => void;
  onToggleLowerThird: () => void;
  onToggleCountdown: () => void;
  onClearStageAlert: () => void;
  onOpenInlineFullscreen: () => void;
  onOpenQuickSearch?: () => void;
  onOpenQuickLowerThird?: () => void;
  onClearLowerThird?: () => void;
  onOpenShortcutsHelp?: () => void;
  nextServiceItemLabel?: string | null;
  onNextServiceItem?: () => void;
  onProjectPix?: () => void;
  pixConfigured?: boolean;
  onSendStageAlert?: (message: string | null, target?: StageAlertTarget) => void;
  dmxControl?: {
    config: DmxLightingConfig;
    runtime: DmxDriverRuntimeState;
    stageMonitorVisible: boolean;
    onToggleStageMonitor: () => void;
    selectedScope: string;
    onSelectScope: (scope: string) => void;
    onTriggerScene: (sceneId: string) => void;
    onToggleBlackout: () => void;
    onOpenConsole?: () => void;
  };
  localCameraStream?: MediaStream | null;
  cameraFeedReady?: boolean;
  cameraFeedSource?: 'remote' | 'local';
  onOpenCameraModal?: () => void;
  onQuickToggleCamera?: () => void;
  onSetCameraMode?: (mode: 'fullscreen' | 'background') => void;
  width?: number;
  compactMonitor?: boolean;
  onToggleCompactMonitor?: () => void;
  onCollapsePanel?: () => void;
  isBasicMode?: boolean;
  showQuickSearchAndShortcuts?: boolean;
  showLowerThirdAndAlerts?: boolean;
  showCountdownAndPix?: boolean;
  showCarouselControls?: boolean;
  autoListenControl?: AutoListenControlProps;
}

const QUICK_STAGE_PRESETS_BY_TARGET: Record<StageAlertTarget, string[]> = {
  all: ['Repetir refrão', 'Baixar dinâmica', 'Pastor subindo'],
  musicians: ['Repetir refrão', 'Baixar dinâmica', 'Última música'],
  pulpit: ['Faltam 5 min', 'Tempo encerrado', 'Bateria microfone'],
};

export function LiveDirectorPanel({
  liveState,
  customMediaUrl,
  customMediaKind,
  canPrev,
  canNext,
  carouselActive = false,
  recentHistory,
  onRecallRecent,
  onClearRecentHistory,
  onStopCarousel,
  onPrevSlide,
  onNextSlide,
  onToggleMediaPlay,
  onToggleMediaMute,
  onToggleBlackout,
  onToggleFreeze,
  isFrozen = false,
  frozenLiveState,
  onToggleClearText,
  onToggleLogoMode,
  onToggleLowerThird,
  onToggleCountdown,
  onClearStageAlert,
  onOpenInlineFullscreen,
  onOpenQuickSearch,
  onOpenQuickLowerThird,
  onClearLowerThird,
  onOpenShortcutsHelp,
  nextServiceItemLabel,
  onNextServiceItem,
  onProjectPix,
  pixConfigured = false,
  onSendStageAlert,
  dmxControl,
  localCameraStream = null,
  cameraFeedReady = false,
  cameraFeedSource = 'remote',
  onOpenCameraModal,
  onQuickToggleCamera,
  onSetCameraMode,
  width = 324,
  compactMonitor = false,
  onToggleCompactMonitor,
  onCollapsePanel,
  isBasicMode = false,
  showQuickSearchAndShortcuts,
  showLowerThirdAndAlerts,
  showCountdownAndPix,
  showCarouselControls,
  autoListenControl,
}: LiveDirectorPanelProps) {
  const canShowSearchAndShortcuts = showQuickSearchAndShortcuts ?? !isBasicMode;
  const canShowLowerThirdAndAlerts = showLowerThirdAndAlerts ?? !isBasicMode;
  const canShowCountdownAndPix = showCountdownAndPix ?? !isBasicMode;
  const canShowCarouselControls = showCarouselControls ?? !isBasicMode;
  const hasAnyExtraDirectorBlock =
    canShowSearchAndShortcuts ||
    canShowLowerThirdAndAlerts ||
    canShowCountdownAndPix;
  const [stageAlertOpen, setStageAlertOpen] = useState(false);
  const [quickStageDraft, setQuickStageDraft] = useState('');
  const [stageAlertTarget, setStageAlertTarget] = useState<StageAlertTarget>('all');

  const isLiveCameraOn = Boolean(liveState.liveCamera?.active);
  const outputStatusLabel = liveState.blackout
    ? 'Tela Preta'
    : isFrozen
      ? 'Telão Congelado'
      : liveState.clearText
      ? 'Texto Limpo'
      : liveState.countdown.active
        ? 'Contagem Regressiva'
        : liveState.logoMode
          ? 'Tela de Espera'
          : isLiveCameraOn
            ? liveState.liveCamera?.mode === 'background'
              ? 'Câmera + Letras'
              : 'Câmera ao Vivo'
            : carouselActive
              ? 'Carrossel Ativo'
              : liveState.content.kind === 'pix'
                ? 'Tela PIX'
                : liveState.content.kind === 'instagram'
                  ? 'Tela Instagram'
                  : liveState.content.kind === 'outline'
                  ? `Esboço ${liveState.content.blockIndex + 1}/${liveState.content.totalBlocks}`
                  : liveState.content.kind === 'bible' && liveState.content.emetContext
                    ? `Esboço ${liveState.content.emetContext.blockIndex + 1}/${liveState.content.emetContext.totalBlocks}`
                    : liveState.content.kind === 'sermon'
                      ? `Pregação ${liveState.content.slideIndex + 1}/${liveState.content.totalSlides}`
                      : liveState.content.kind === 'media'
                        ? 'Mídia Tela Cheia'
                        : 'Saída Ao Vivo';

  const nextSlidePreview =
    liveState.content.kind === 'song'
      ? liveState.content.nextSlide
        ? extractTokensAndMarkup(liveState.content.nextSlide.text).tokens.join(' ')
        : 'Fim da música'
      : liveState.content.kind === 'outline'
        ? liveState.content.nextPreview || 'Fim do esboço'
        : liveState.content.kind === 'bible'
          ? liveState.content.nextPreview || 'Fim do capítulo'
          : liveState.content.kind === 'sermon'
            ? liveState.content.slideIndex + 1 < liveState.content.totalSlides
              ? `${liveState.content.deckName} · Slide ${liveState.content.slideIndex + 2}/${liveState.content.totalSlides}`
              : 'Fim da apresentação'
            : liveState.content.kind === 'media'
              ? `${liveState.content.mediaKind === 'video' ? 'Vídeo' : 'Imagem'} · ${liveState.content.name}`
              : liveState.content.kind === 'pix'
                ? `Chave PIX · ${liveState.content.config.pixKey}`
                : liveState.content.kind === 'instagram'
                  ? `Instagram · ${liveState.content.config.handle ? `@${liveState.content.config.handle.replace(/^@+/, '')}` : 'Sem @'}`
                  : '—';

  const isLiveVideo =
    liveState.content.kind === 'media' &&
    liveState.content.mediaKind === 'video' &&
    !liveState.logoMode &&
    !liveState.countdown.active;

  return (
    <aside
      style={{ width }}
      className="flex min-h-0 shrink-0 flex-col overflow-hidden border-l border-studio-border bg-studio-panel"
    >
      {/* Live 16:9 Output Monitor */}
      <div className={`shrink-0 border-b border-studio-border ${compactMonitor ? 'p-3' : 'p-4'}`}>
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate text-xs font-semibold text-studio-text">
              Monitor do Telão
            </span>
            <span className="text-studio-border" aria-hidden="true">
              ·
            </span>
            <span
              className={`truncate text-[11px] font-semibold ${
                liveState.blackout || isLiveCameraOn
                  ? 'text-rose-600 dark:text-rose-400'
                  : isFrozen || liveState.clearText
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-blue-600 dark:text-blue-400'
              }`}
            >
              {outputStatusLabel}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            {onToggleCompactMonitor && (
              <button
                type="button"
                onClick={onToggleCompactMonitor}
                title={compactMonitor ? 'Aumentar prévia do monitor' : 'Reduzir prévia (mais espaço para botões)'}
                className="flex h-6 w-6 items-center justify-center rounded text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text"
              >
                {compactMonitor ? (
                  <Maximize2 className="h-3.5 w-3.5" />
                ) : (
                  <Minimize2 className="h-3.5 w-3.5" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenInlineFullscreen}
              title="Expandir prévia em tela cheia nesta janela"
              className="flex h-6 w-6 items-center justify-center rounded text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text"
            >
              <Monitor className="h-3.5 w-3.5" />
            </button>
            {onCollapsePanel && (
              <button
                type="button"
                onClick={onCollapsePanel}
                title="Ocultar painel do monitor para ganhar espaço"
                className="flex h-6 w-6 items-center justify-center rounded text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text"
              >
                <PanelRightClose className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div
          className={`relative mx-auto aspect-video overflow-hidden rounded-lg border border-studio-border bg-black shadow-sm ${
            compactMonitor ? 'max-h-[124px]' : 'w-full'
          }`}
        >
          <ProjectionCanvas
            state={isFrozen && frozenLiveState ? frozenLiveState : liveState}
            customMediaUrl={customMediaUrl}
            customMediaKind={customMediaKind}
            localCameraStream={localCameraStream}
            isPreview
          />
          {isFrozen && (
            <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-center gap-1.5 bg-amber-600/90 py-1 text-[10px] font-semibold text-white">
              <Snowflake className="h-3 w-3" />
              Telão congelado · preparando próximo
            </div>
          )}
        </div>
        {isFrozen && onToggleFreeze && (
          <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-amber-500/50 bg-amber-500/12 px-2.5 py-1.5 text-[11px] text-amber-800 dark:text-amber-200">
            <span className="truncate font-medium">Saída externa travada</span>
            <button
              type="button"
              onClick={onToggleFreeze}
              className="shrink-0 whitespace-nowrap rounded bg-amber-600 px-2 py-0.5 text-[10px] font-semibold text-white transition-colors hover:bg-amber-500"
            >
              Liberar ao Vivo
            </button>
          </div>
        )}

        {/* Quick Video Controls when a full-screen video is on air */}
        {isLiveVideo && liveState.content.kind === 'media' && (
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onToggleMediaPlay}
              className="flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-surface text-xs font-medium text-studio-text hover:bg-studio-elevated"
            >
              {liveState.content.playing ? (
                <>
                  <Pause className="h-3.5 w-3.5 text-amber-500" />
                  Pausar Vídeo
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 text-blue-500" />
                  Reproduzir
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onToggleMediaMute}
              className="flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-surface text-xs font-medium text-studio-text hover:bg-studio-elevated"
            >
              {liveState.content.muted ? (
                <>
                  <VolumeX className="h-3.5 w-3.5 text-rose-500" />
                  Sem Áudio
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-blue-500" />
                  Áudio Ativo
                </>
              )}
            </button>
          </div>
        )}

        {/* Active Carousel Quick Stop (Advanced Mode) */}
        {canShowCarouselControls && carouselActive && onStopCarousel && (
          <button
            type="button"
            onClick={onStopCarousel}
            className="mt-2.5 flex h-8 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-500/50 bg-amber-500/15 text-xs font-semibold text-amber-800 hover:bg-amber-500/25 dark:text-amber-200"
          >
            <Pause className="h-3.5 w-3.5" />
            Pausar Carrossel Pré-Culto
          </button>
        )}

        {/* Slide Stepping Controls */}
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!canPrev}
            onClick={onPrevSlide}
            className="flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-surface text-xs font-medium text-studio-text transition-colors hover:bg-studio-elevated disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            Anterior
          </button>
          <button
            type="button"
            disabled={!canNext}
            onClick={onNextSlide}
            className="flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 text-xs font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-40"
          >
            Próximo
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Offline Auto-Listen Control */}
        {autoListenControl && <AutoListenControl {...autoListenControl} />}

        {/* 1-Click Next Service Order Item */}
        {nextServiceItemLabel && onNextServiceItem && (
          <button
            type="button"
            onClick={onNextServiceItem}
            title={`Avançar para o próximo item do culto: ${nextServiceItemLabel}`}
            className="mt-2 flex h-8 w-full items-center justify-between gap-2 rounded-lg border border-studio-border bg-studio-surface px-2.5 text-left text-xs transition-colors hover:border-blue-500/50 hover:bg-studio-elevated"
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <SkipForward className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
              <span className="truncate font-medium text-studio-text">{nextServiceItemLabel}</span>
            </span>
            <span className="shrink-0 text-[10px] font-semibold text-blue-600 dark:text-blue-400">
              Próximo
            </span>
          </button>
        )}
      </div>

      {/* Scrollable Lower Stack: DMX Stage Monitor (2nd Monitor) + Next Cue + Output Controls */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {dmxControl && (
          <DmxMiniStageMonitor
            config={dmxControl.config}
            runtime={dmxControl.runtime}
            visible={dmxControl.stageMonitorVisible}
            onToggleVisible={dmxControl.onToggleStageMonitor}
            selectedScope={dmxControl.selectedScope}
            onSelectScope={dmxControl.onSelectScope}
            onTriggerScene={dmxControl.onTriggerScene}
            onToggleBlackout={dmxControl.onToggleBlackout}
            onOpenConsole={dmxControl.onOpenConsole}
          />
        )}

        {/* Next Slide Cue (compact single-line in compactMonitor mode) */}
        <div className={`border-b border-studio-border px-4 ${compactMonitor ? 'py-2' : 'py-2.5'}`}>
          <div className="text-[11px] font-medium text-studio-muted">
            {liveState.content.kind === 'media' ||
            liveState.content.kind === 'pix' ||
            liveState.content.kind === 'instagram'
              ? 'Em Exibição'
              : 'Próximo Slide'}
          </div>
          <p className={`mt-0.5 text-xs leading-relaxed text-studio-body ${compactMonitor ? 'truncate' : 'line-clamp-2'}`}>
            {nextSlidePreview}
          </p>
        </div>

        {/* Master Output Controls */}
        <div className="space-y-2 p-3.5">
          <div className="mb-1.5 text-[11px] font-medium text-studio-muted">Controles de Saída</div>

        {/* Clear 3-button essential row/stack */}
        <button
          type="button"
          onClick={onToggleClearText}
          className={`flex h-9 w-full items-center justify-between rounded-lg border px-3 text-xs font-semibold transition-colors ${
            liveState.clearText
              ? 'border-amber-500/70 bg-amber-500/18 text-amber-800 dark:text-amber-200'
              : 'border-studio-border bg-studio-surface text-studio-text hover:bg-studio-elevated'
          }`}
        >
          <span className="flex items-center gap-2">
            <Eraser className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            {liveState.clearText ? 'Restaurar Texto' : 'Limpar Texto (Só Fundo)'}
          </span>
          <span className="font-mono text-[11px] text-studio-muted">C</span>
        </button>

        <button
          type="button"
          onClick={onToggleBlackout}
          className={`flex h-9 w-full items-center justify-between rounded-lg border px-3 text-xs font-semibold transition-colors ${
            liveState.blackout
              ? 'border-rose-500 bg-rose-600 text-white'
              : 'border-studio-border bg-studio-surface text-studio-text hover:bg-studio-elevated'
          }`}
        >
          <span className="flex items-center gap-2">
            <EyeOff className={`h-4 w-4 ${liveState.blackout ? 'text-white' : 'text-rose-600 dark:text-rose-400'}`} />
            {liveState.blackout ? 'Sair da Tela Preta' : 'Tela Preta (Blackout)'}
          </span>
          <span className={`font-mono text-[11px] ${liveState.blackout ? 'text-rose-100' : 'text-studio-muted'}`}>
            B
          </span>
        </button>

        {onToggleFreeze && (
          <button
            type="button"
            onClick={onToggleFreeze}
            className={`flex h-9 w-full items-center justify-between rounded-lg border px-3 text-xs font-semibold transition-colors ${
              isFrozen
                ? 'border-amber-500 bg-amber-600 text-white hover:bg-amber-500'
                : 'border-studio-border bg-studio-surface text-studio-text hover:bg-studio-elevated'
            }`}
          >
            <span className="flex items-center gap-2 whitespace-nowrap">
              <Snowflake className={`h-4 w-4 ${isFrozen ? 'text-white' : 'text-amber-600 dark:text-amber-400'}`} />
              {isFrozen ? 'Liberar Telão ao Vivo' : 'Congelar Telão (Freeze)'}
            </span>
            <span className={`font-mono text-[11px] ${isFrozen ? 'text-amber-100' : 'text-studio-muted'}`}>
              F
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onToggleLogoMode}
          className={`flex h-9 w-full items-center justify-between rounded-lg border px-3 text-xs font-semibold transition-colors ${
            liveState.logoMode
              ? 'border-blue-500/70 bg-blue-600/18 text-blue-700 dark:text-blue-200'
              : 'border-studio-border bg-studio-surface text-studio-text hover:bg-studio-elevated'
          }`}
        >
          <span className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            {liveState.logoMode ? 'Sair da Espera' : 'Tela de Espera / Logo'}
          </span>
          <span className="font-mono text-[11px] text-studio-muted">L</span>
        </button>

        {/* Live Camera Projection Control — ALWAYS available in Basic AND Advanced Mode */}
        {onOpenCameraModal && (
          <div className="space-y-1.5 pt-0.5">
            <button
              type="button"
              onClick={onOpenCameraModal}
              className={`flex h-9 w-full items-center justify-between rounded-lg border px-3 text-xs font-semibold transition-colors ${
                isLiveCameraOn
                  ? 'border-rose-500 bg-rose-600 text-white hover:bg-rose-500'
                  : cameraFeedReady
                    ? 'border-emerald-600/60 bg-emerald-600/15 text-emerald-800 hover:bg-emerald-600/25 dark:text-emerald-200'
                    : 'border-studio-border bg-studio-surface text-studio-text hover:bg-studio-elevated'
              }`}
            >
              <span className="flex items-center gap-2">
                <Camera
                  className={`h-4 w-4 ${
                    isLiveCameraOn
                      ? 'text-white'
                      : cameraFeedReady
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-blue-600 dark:text-blue-400'
                  }`}
                />
                {isLiveCameraOn ? 'Câmera no Telão (NO AR)' : 'Câmera ao Vivo'}
              </span>
              {isLiveCameraOn ? (
                <span className="text-[10px] font-bold uppercase text-rose-100">NO AR</span>
              ) : cameraFeedReady ? (
                <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                  {cameraFeedSource === 'remote' ? 'Celular Pronto' : 'PC Pronto'}
                </span>
              ) : (
                <span className="text-[10px] font-medium text-studio-muted">Abrir</span>
              )}
            </button>

            {cameraFeedReady && !isLiveCameraOn && onQuickToggleCamera && (
              <button
                type="button"
                onClick={onQuickToggleCamera}
                className="flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 text-xs font-semibold text-white transition-colors hover:bg-emerald-500"
              >
                <Monitor className="h-3.5 w-3.5" />
                Projetar {cameraFeedSource === 'remote' ? 'Celular' : 'Câmera'} Agora
              </button>
            )}

            {isLiveCameraOn && onSetCameraMode && onQuickToggleCamera && (
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => onSetCameraMode('fullscreen')}
                  className={`flex h-8 items-center justify-center gap-1 rounded-lg border text-[11px] font-medium transition-colors ${
                    liveState.liveCamera?.mode === 'fullscreen'
                      ? 'border-blue-500/70 bg-blue-600/18 text-blue-700 dark:text-blue-200'
                      : 'border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
                  }`}
                >
                  <Monitor className="h-3 w-3" />
                  Tela Cheia
                </button>
                <button
                  type="button"
                  onClick={() => onSetCameraMode('background')}
                  className={`flex h-8 items-center justify-center gap-1 rounded-lg border text-[11px] font-medium transition-colors ${
                    liveState.liveCamera?.mode === 'background'
                      ? 'border-blue-500/70 bg-blue-600/18 text-blue-700 dark:text-blue-200'
                      : 'border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
                  }`}
                >
                  <Layers className="h-3 w-3" />
                  c/ Letras
                </button>
                <button
                  type="button"
                  onClick={onQuickToggleCamera}
                  className="flex h-8 items-center justify-center gap-1 rounded-lg border border-rose-500/50 bg-rose-600/15 text-[11px] font-semibold text-rose-700 transition-colors hover:bg-rose-600/25 dark:text-rose-200"
                >
                  <MonitorOff className="h-3 w-3" />
                  Parar
                </button>
              </div>
            )}
          </div>
        )}

        {hasAnyExtraDirectorBlock && (
          <div className="space-y-2 border-t border-studio-border-subtle pt-2.5">
            {canShowSearchAndShortcuts && (onOpenQuickSearch || onOpenShortcutsHelp) && (
              <div className="flex items-center gap-1.5">
                {onOpenQuickSearch && (
                  <button
                    type="button"
                    onClick={onOpenQuickSearch}
                    className="flex h-8 flex-1 items-center justify-between gap-2 whitespace-nowrap rounded-lg border border-blue-500/35 bg-blue-600/10 px-2.5 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-600/18 dark:text-blue-200"
                  >
                    <span className="flex items-center gap-1.5">
                      <Search className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                      Busca Rápida
                    </span>
                    <kbd className="font-mono text-[10px] text-blue-600/80 dark:text-blue-300/80">
                      Ctrl+K
                    </kbd>
                  </button>
                )}
                {onOpenShortcutsHelp && (
                  <button
                    type="button"
                    onClick={onOpenShortcutsHelp}
                    title="Ver atalhos de teclado (?)"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-studio-border bg-studio-surface text-studio-body transition-colors hover:bg-studio-elevated hover:text-studio-text"
                  >
                    <Keyboard className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}

            {(canShowLowerThirdAndAlerts || canShowCountdownAndPix) && (
              <div className="grid grid-cols-2 gap-1.5">
                {canShowLowerThirdAndAlerts && (
                  <button
                    type="button"
                    onClick={onOpenQuickLowerThird ?? onToggleLowerThird}
                    className={`flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-2 text-xs font-medium transition-colors ${
                      liveState.lowerThird.active
                        ? 'border-amber-500/70 bg-amber-500/18 text-amber-800 dark:text-amber-200'
                        : 'border-studio-border bg-studio-surface text-studio-body hover:bg-studio-elevated hover:text-studio-text'
                    }`}
                  >
                    <Megaphone className="h-3.5 w-3.5" />
                    Rodapé
                  </button>
                )}

                {canShowCountdownAndPix && (
                  <button
                    type="button"
                    onClick={onToggleCountdown}
                    className={`flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-2 text-xs font-medium transition-colors ${
                      liveState.countdown.active
                        ? 'border-blue-500/70 bg-blue-600/18 text-blue-700 dark:text-blue-200'
                        : 'border-studio-border bg-studio-surface text-studio-body hover:bg-studio-elevated hover:text-studio-text'
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    Contagem
                  </button>
                )}
              </div>
            )}

            {((canShowCountdownAndPix && onProjectPix) ||
              (canShowLowerThirdAndAlerts && onSendStageAlert)) && (
              <div className="grid grid-cols-2 gap-1.5">
                {canShowCountdownAndPix && onProjectPix && (
                  <button
                    type="button"
                    disabled={!pixConfigured}
                    onClick={onProjectPix}
                    title={
                      pixConfigured
                        ? 'Projetar tela de Ofertas / PIX (Atalho: P)'
                        : 'Configure sua chave PIX na aba Mídia & PIX'
                    }
                    className={`flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-2 text-xs font-medium transition-colors disabled:opacity-40 ${
                      liveState.content.kind === 'pix'
                        ? 'border-blue-500/70 bg-blue-600/18 text-blue-700 dark:text-blue-200'
                        : 'border-studio-border bg-studio-surface text-studio-body hover:bg-studio-elevated hover:text-studio-text'
                    }`}
                  >
                    <QrCode className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                    PIX (P)
                  </button>
                )}

                {canShowLowerThirdAndAlerts && onSendStageAlert && (
                  <button
                    type="button"
                    onClick={() => setStageAlertOpen((v) => !v)}
                    className={`flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-2 text-xs font-medium transition-colors ${
                      stageAlertOpen || liveState.stageAlert?.active
                        ? 'border-amber-500/60 bg-amber-500/15 text-amber-800 dark:text-amber-200'
                        : 'border-studio-border bg-studio-surface text-studio-body hover:bg-studio-elevated hover:text-studio-text'
                    }`}
                  >
                    <Bell className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                    Alerta Palco
                  </button>
                )}
              </div>
            )}

            {canShowLowerThirdAndAlerts && stageAlertOpen && onSendStageAlert && (
              <div className="space-y-2 rounded-lg border border-amber-500/35 bg-studio-surface p-2.5">
                <div className="grid grid-cols-3 gap-1 rounded-md border border-studio-border bg-studio-bg p-0.5">
                  {(
                    [
                      { id: 'all', label: 'Todas' },
                      { id: 'musicians', label: 'Músicos' },
                      { id: 'pulpit', label: 'Púlpito' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setStageAlertTarget(t.id)}
                      className={`h-6 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        stageAlertTarget === t.id
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_STAGE_PRESETS_BY_TARGET[stageAlertTarget].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        onSendStageAlert(preset, stageAlertTarget);
                        setStageAlertOpen(false);
                      }}
                      className="rounded-md border border-studio-border bg-studio-elevated px-2 py-1 text-[11px] font-medium text-studio-body transition-colors hover:border-amber-500/50 hover:text-studio-text"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = quickStageDraft.trim();
                    if (!trimmed) return;
                    onSendStageAlert(trimmed, stageAlertTarget);
                    setQuickStageDraft('');
                    setStageAlertOpen(false);
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    value={quickStageDraft}
                    onChange={(e) => setQuickStageDraft(e.target.value)}
                    placeholder={
                      stageAlertTarget === 'pulpit'
                        ? 'Recado rápido ao púlpito...'
                        : stageAlertTarget === 'musicians'
                          ? 'Recado rápido aos músicos...'
                          : 'Mensagem rápida ao palco...'
                    }
                    className="h-8 min-w-0 flex-1 rounded-md border border-studio-border bg-studio-bg px-2.5 text-xs text-studio-text placeholder-studio-muted focus:border-amber-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Enviar alerta ao palco"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-amber-500 text-slate-950 transition-colors hover:bg-amber-400"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {/* Active Lower-Third indicator with auto-hide timer (Advanced Mode) */}
        {canShowLowerThirdAndAlerts && liveState.lowerThird.active && (
          <div className="mt-2 rounded-lg border border-amber-500/45 bg-amber-500/12 p-2.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-amber-800 dark:text-amber-300">
              <span className="truncate">{liveState.lowerThird.title}</span>
              <div className="flex shrink-0 items-center gap-2">
                {liveState.lowerThird.expiresAt && (
                  <LowerThirdCountdownText expiresAt={liveState.lowerThird.expiresAt} />
                )}
                <button
                  type="button"
                  onClick={onClearLowerThird ?? onToggleLowerThird}
                  className="underline-offset-2 hover:underline"
                >
                  Encerrar
                </button>
              </div>
            </div>
            {liveState.lowerThird.body && (
              <p className="mt-1 line-clamp-2 text-xs text-amber-900/90 dark:text-amber-100/90">
                {liveState.lowerThird.body}
              </p>
            )}
          </div>
        )}

        {/* Active Stage Alert indicator (Advanced Mode) */}
        {canShowLowerThirdAndAlerts && liveState.stageAlert?.active && (
          <div className="mt-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-amber-800 dark:text-amber-300">
              <span className="flex items-center gap-1.5">
                <Bell className="h-3.5 w-3.5" />
                Alerta{' '}
                {liveState.stageAlert.target === 'pulpit'
                  ? '· Púlpito'
                  : liveState.stageAlert.target === 'musicians'
                    ? '· Músicos'
                    : '· Palco'}
              </span>
              <button
                type="button"
                onClick={onClearStageAlert}
                className="underline-offset-2 hover:underline"
              >
                Limpar
              </button>
            </div>
            <p className="mt-1 text-xs text-amber-900 dark:text-amber-100">
              {liveState.stageAlert.message}
            </p>
          </div>
        )}

        {/* Quick Recent History Recall */}
        <div className="border-t border-studio-border-subtle pt-2.5">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-studio-muted">
              <History className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              Recentes do Culto
            </span>
            {recentHistory.length > 0 && (
              <button
                type="button"
                onClick={onClearRecentHistory}
                className="text-[11px] text-studio-muted hover:text-studio-text"
              >
                Limpar
              </button>
            )}
          </div>

          {recentHistory.length === 0 ? (
            <p className="text-[11px] text-studio-muted">
              Músicas e versículos projetados aparecerão aqui para retorno em 1 clique.
            </p>
          ) : (
            <div className="space-y-1">
              {recentHistory.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onRecallRecent(item)}
                  className="flex w-full items-center gap-2 rounded-lg border border-studio-border-subtle bg-studio-surface px-2.5 py-1.5 text-left transition-colors hover:border-blue-500/50 hover:bg-studio-elevated"
                >
                  {item.kind === 'song' ? (
                    <Music className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                  ) : (
                    <BookOpen className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium text-studio-text">{item.label}</div>
                    <div className="truncate text-[10px] text-studio-muted">{item.subtitle}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
        </div>
      </div>

      {/* Bottom Clock */}
      <div className="flex shrink-0 items-center justify-between border-t border-studio-border px-4 py-2.5 text-xs">
        <span className="text-studio-muted">Horário do Culto</span>
        <LiveClockText />
      </div>
    </aside>
  );
}

function LiveClockText() {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const sync = () => {
      if (!document.hidden) setNowMs(Date.now());
    };
    const t = window.setInterval(sync, 1000);
    document.addEventListener('visibilitychange', sync);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  const clock = new Date(nowMs).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  return (
    <span className="font-mono text-sm font-semibold text-studio-text tabular-nums">{clock}</span>
  );
}

function LowerThirdCountdownText({ expiresAt }: { expiresAt: number }) {
  const [secondsLeft, setSecondsLeft] = useState(() =>
    Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000))
  );

  useEffect(() => {
    const update = () => {
      if (document.hidden) return;
      const next = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
      setSecondsLeft((prev) => (prev === next ? prev : next));
    };
    update();
    const t = window.setInterval(update, 1000);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', update);
    };
  }, [expiresAt]);

  return (
    <span className="font-mono text-[10px] tabular-nums text-amber-700 dark:text-amber-200">
      {secondsLeft}s
    </span>
  );
}
