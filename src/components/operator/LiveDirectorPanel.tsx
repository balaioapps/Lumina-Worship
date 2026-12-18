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
  Lightbulb,
  Maximize2,
  Megaphone,
  Monitor,
  MonitorOff,
  Music,
  Pause,
  Play,
  QrCode,
  Search,
  Send,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { extractTokensAndMarkup } from '../../lib/typographyEngine';
import type { LiveOutputState, RecentHistoryItem } from '../../types/worship';
import { ProjectionCanvas } from '../projector/ProjectionCanvas';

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
  onSendStageAlert?: (message: string | null) => void;
  dmxControl?: {
    blackout: boolean;
    activeSceneId: string | null;
    scenes: Array<{ id: string; name: string; accentHex: string }>;
    onTriggerScene: (sceneId: string) => void;
    onToggleBlackout: () => void;
    onOpenConsole?: () => void;
  };
  cameraFeedReady?: boolean;
  cameraFeedSource?: 'remote' | 'local';
  onOpenCameraModal?: () => void;
  onQuickToggleCamera?: () => void;
  onSetCameraMode?: (mode: 'fullscreen' | 'background') => void;
  isBasicMode?: boolean;
}

const QUICK_STAGE_PRESETS = ['Repetir refrão', 'Baixar dinâmica', 'Pastor subindo'];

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
  cameraFeedReady = false,
  cameraFeedSource = 'remote',
  onOpenCameraModal,
  onQuickToggleCamera,
  onSetCameraMode,
  isBasicMode = false,
}: LiveDirectorPanelProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [stageAlertOpen, setStageAlertOpen] = useState(false);
  const [quickStageDraft, setQuickStageDraft] = useState('');
  const clock = new Date(nowMs).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  useEffect(() => {
    const t = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(t);
  }, []);

  const isLiveCameraOn = Boolean(liveState.liveCamera?.active);
  const outputStatusLabel = liveState.blackout
    ? 'Tela Preta'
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
                : '—';

  const isLiveVideo =
    liveState.content.kind === 'media' &&
    liveState.content.mediaKind === 'video' &&
    !liveState.logoMode &&
    !liveState.countdown.active;

  return (
    <aside className="flex min-h-0 w-[332px] shrink-0 flex-col overflow-hidden border-l border-[#222B36] bg-[#0D1117]">
      {/* Live 16:9 Output Monitor */}
      <div className="shrink-0 border-b border-[#222B36] p-4">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="text-xs font-semibold text-[#F3F6FA]">Monitor do Projetor</div>
          <div className="flex items-center gap-2">
            <span
              className={`text-[11px] font-semibold ${
                liveState.blackout
                  ? 'text-rose-400'
                  : liveState.clearText
                    ? 'text-amber-400'
                    : 'text-blue-400'
              }`}
            >
              {outputStatusLabel}
            </span>
            <button
              type="button"
              onClick={onOpenInlineFullscreen}
              title="Expandir prévia em tela cheia nesta janela"
              className="flex h-6 w-6 items-center justify-center rounded text-[#8A96A6] transition-colors hover:bg-[#171E27] hover:text-white"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-[#222B36] bg-black shadow-lg">
          <ProjectionCanvas
            state={liveState}
            customMediaUrl={customMediaUrl}
            customMediaKind={customMediaKind}
            isPreview
          />
        </div>

        {/* Quick Video Controls when a full-screen video is on air */}
        {isLiveVideo && liveState.content.kind === 'media' && (
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onToggleMediaPlay}
              className="flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#222B36] bg-[#11161D] text-xs font-medium text-white hover:bg-[#171E27]"
            >
              {liveState.content.playing ? (
                <>
                  <Pause className="h-3.5 w-3.5 text-amber-400" />
                  Pausar Vídeo
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 text-blue-400" />
                  Reproduzir
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onToggleMediaMute}
              className="flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#222B36] bg-[#11161D] text-xs font-medium text-white hover:bg-[#171E27]"
            >
              {liveState.content.muted ? (
                <>
                  <VolumeX className="h-3.5 w-3.5 text-rose-400" />
                  Sem Áudio
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-blue-400" />
                  Áudio Ativo
                </>
              )}
            </button>
          </div>
        )}

        {/* Active Carousel Quick Stop (Advanced Mode) */}
        {!isBasicMode && carouselActive && onStopCarousel && (
          <button
            type="button"
            onClick={onStopCarousel}
            className="mt-2.5 flex h-8 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-500/50 bg-amber-500/15 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
          >
            <Pause className="h-3.5 w-3.5" />
            Pausar Carrossel Pré-Culto
          </button>
        )}

        {/* Slide Stepping Controls */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!canPrev}
            onClick={onPrevSlide}
            className="flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#222B36] bg-[#11161D] text-xs font-medium text-[#E2E8F0] transition-colors hover:bg-[#171E27] disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            Anterior (↑)
          </button>
          <button
            type="button"
            disabled={!canNext}
            onClick={onNextSlide}
            className="flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 text-xs font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-40"
          >
            Próximo (↓)
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* 1-Click Next Service Order Item */}
        {nextServiceItemLabel && onNextServiceItem && (
          <button
            type="button"
            onClick={onNextServiceItem}
            title={`Avançar para o próximo item do culto: ${nextServiceItemLabel}`}
            className="mt-2 flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-[#222B36] bg-[#11161D] px-3 text-left text-xs transition-colors hover:border-blue-500/50 hover:bg-[#171E27]"
          >
            <span className="flex min-w-0 items-center gap-2">
              <SkipForward className="h-3.5 w-3.5 shrink-0 text-blue-400" />
              <span className="truncate font-medium text-[#E2E8F0]">{nextServiceItemLabel}</span>
            </span>
            <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-blue-400">
              Próx. Culto
            </span>
          </button>
        )}
      </div>

      {/* Next Slide Cue */}
      <div className="shrink-0 border-b border-[#222B36] px-4 py-3.5">
        <div className="text-[11px] font-medium text-[#8A96A6]">
          {liveState.content.kind === 'media' || liveState.content.kind === 'pix'
            ? 'Em Exibição'
            : 'Próximo Slide'}
        </div>
        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#CBD5E1]">
          {nextSlidePreview}
        </p>
      </div>

      {/* Master Output Controls */}
      <div className="min-h-0 flex-1 overflow-y-auto p-4 space-y-2">
        <div className="mb-2 text-[11px] font-medium text-[#8A96A6]">Controles de Saída</div>

        <button
          type="button"
          onClick={onToggleClearText}
          className={`flex h-10 w-full items-center justify-between rounded-lg border px-3.5 text-xs font-medium transition-colors ${
            liveState.clearText
              ? 'border-amber-500/70 bg-amber-600/20 text-amber-200'
              : 'border-[#222B36] bg-[#11161D] text-[#E2E8F0] hover:bg-[#171E27]'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Eraser className="h-4 w-4" />
            {liveState.clearText ? 'Restaurar Texto' : 'Limpar Texto (Só Fundo)'}
          </span>
          <span className="font-mono text-[11px] text-[#8A96A6]">C</span>
        </button>

        <button
          type="button"
          onClick={onToggleBlackout}
          className={`flex h-10 w-full items-center justify-between rounded-lg border px-3.5 text-xs font-medium transition-colors ${
            liveState.blackout
              ? 'border-rose-500/70 bg-rose-600/25 text-rose-200'
              : 'border-[#222B36] bg-[#11161D] text-[#E2E8F0] hover:bg-[#171E27]'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <EyeOff className="h-4 w-4" />
            {liveState.blackout ? 'Sair da Tela Preta' : 'Tela Preta (Blackout)'}
          </span>
          <span className="font-mono text-[11px] text-[#8A96A6]">B</span>
        </button>

        <button
          type="button"
          onClick={onToggleLogoMode}
          className={`flex h-10 w-full items-center justify-between rounded-lg border px-3.5 text-xs font-medium transition-colors ${
            liveState.logoMode
              ? 'border-blue-500/70 bg-blue-600/20 text-blue-200'
              : 'border-[#222B36] bg-[#11161D] text-[#E2E8F0] hover:bg-[#171E27]'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4" />
            {liveState.logoMode ? 'Sair da Espera' : 'Tela de Espera / Logo'}
          </span>
          <span className="font-mono text-[11px] text-[#8A96A6]">L</span>
        </button>

        {/* Live Camera Projection Control — ALWAYS available in Basic AND Advanced Mode */}
        {onOpenCameraModal && (
          <div className="space-y-1.5 pt-0.5">
            <button
              type="button"
              onClick={onOpenCameraModal}
              className={`flex h-10 w-full items-center justify-between rounded-lg border px-3.5 text-xs font-semibold transition-colors ${
                isLiveCameraOn
                  ? 'border-rose-500/70 bg-rose-600/20 text-rose-100 hover:bg-rose-600/30'
                  : cameraFeedReady
                    ? 'border-emerald-500/60 bg-emerald-600/15 text-emerald-200 hover:bg-emerald-600/25'
                    : 'border-[#222B36] bg-[#11161D] text-[#E2E8F0] hover:bg-[#171E27]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Camera
                  className={`h-4 w-4 ${
                    isLiveCameraOn
                      ? 'text-rose-400'
                      : cameraFeedReady
                        ? 'text-emerald-400'
                        : 'text-blue-400'
                  }`}
                />
                {isLiveCameraOn ? 'Câmera no Telão (NO AR)' : 'Câmera ao Vivo'}
              </span>
              {isLiveCameraOn ? (
                <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-rose-300">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-400" />
                  AO VIVO
                </span>
              ) : cameraFeedReady ? (
                <span className="text-[10px] font-bold uppercase text-emerald-300">
                  {cameraFeedSource === 'remote' ? 'Celular Pronto' : 'PC Pronto'}
                </span>
              ) : (
                <span className="text-[10px] font-medium text-[#8A96A6]">Configurar</span>
              )}
            </button>

            {cameraFeedReady && !isLiveCameraOn && onQuickToggleCamera && (
              <button
                type="button"
                onClick={onQuickToggleCamera}
                className="flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 text-xs font-semibold text-white transition-colors hover:bg-emerald-500"
              >
                <Monitor className="h-3.5 w-3.5" />
                Projetar {cameraFeedSource === 'remote' ? 'Celular' : 'Câmera'} no Telão Agora
              </button>
            )}

            {isLiveCameraOn && onSetCameraMode && onQuickToggleCamera && (
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => onSetCameraMode('fullscreen')}
                  className={`flex h-8 items-center justify-center gap-1 rounded-lg border text-[11px] font-medium transition-colors ${
                    liveState.liveCamera?.mode === 'fullscreen'
                      ? 'border-blue-500/70 bg-blue-600/20 text-blue-200'
                      : 'border-[#222B36] bg-[#11161D] text-[#94A3B8] hover:text-white'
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
                      ? 'border-blue-500/70 bg-blue-600/20 text-blue-200'
                      : 'border-[#222B36] bg-[#11161D] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  <Layers className="h-3 w-3" />
                  c/ Letras
                </button>
                <button
                  type="button"
                  onClick={onQuickToggleCamera}
                  className="flex h-8 items-center justify-center gap-1 rounded-lg border border-rose-500/50 bg-rose-600/20 text-[11px] font-semibold text-rose-200 transition-colors hover:bg-rose-600/35"
                >
                  <MonitorOff className="h-3 w-3" />
                  Parar
                </button>
              </div>
            )}
          </div>
        )}

        {!isBasicMode && (
          <div className="space-y-2 pt-1">
            {(onOpenQuickSearch || onOpenShortcutsHelp) && (
              <div className="flex items-center gap-2">
                {onOpenQuickSearch && (
                  <button
                    type="button"
                    onClick={onOpenQuickSearch}
                    className="flex h-9 flex-1 items-center justify-between gap-2 whitespace-nowrap rounded-lg border border-blue-500/35 bg-blue-600/12 px-3 text-xs font-semibold text-blue-200 transition-colors hover:bg-blue-600/20"
                  >
                    <span className="flex items-center gap-2">
                      <Search className="h-3.5 w-3.5 text-blue-400" />
                      Busca Rápida
                    </span>
                    <kbd className="font-mono text-[10px] text-blue-300/80">Ctrl+K</kbd>
                  </button>
                )}
                {onOpenShortcutsHelp && (
                  <button
                    type="button"
                    onClick={onOpenShortcutsHelp}
                    title="Ver atalhos de teclado (?)"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#222B36] bg-[#11161D] text-[#CBD5E1] transition-colors hover:bg-[#171E27] hover:text-white"
                  >
                    <Keyboard className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onOpenQuickLowerThird ?? onToggleLowerThird}
                className={`flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                  liveState.lowerThird.active
                    ? 'border-amber-500/70 bg-amber-600/20 text-amber-200'
                    : 'border-[#222B36] bg-[#11161D] text-[#CBD5E1] hover:bg-[#171E27]'
                }`}
              >
                <Megaphone className="h-3.5 w-3.5" />
                Chamado Rodapé
              </button>

              <button
                type="button"
                onClick={onToggleCountdown}
                className={`flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                  liveState.countdown.active
                    ? 'border-blue-500/70 bg-blue-600/20 text-blue-200'
                    : 'border-[#222B36] bg-[#11161D] text-[#CBD5E1] hover:bg-[#171E27]'
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                Contagem
              </button>
            </div>

            {(onProjectPix || onSendStageAlert) && (
              <div className="grid grid-cols-2 gap-2">
                {onProjectPix && (
                  <button
                    type="button"
                    disabled={!pixConfigured}
                    onClick={onProjectPix}
                    title={
                      pixConfigured
                        ? 'Projetar tela de Ofertas / PIX (Atalho: P)'
                        : 'Configure sua chave PIX na aba Mídia & PIX'
                    }
                    className={`flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition-colors disabled:opacity-40 ${
                      liveState.content.kind === 'pix'
                        ? 'border-blue-500/70 bg-blue-600/20 text-blue-200'
                        : 'border-[#222B36] bg-[#11161D] text-[#CBD5E1] hover:bg-[#171E27]'
                    }`}
                  >
                    <QrCode className="h-3.5 w-3.5 text-blue-400" />
                    PIX (P)
                  </button>
                )}

                {onSendStageAlert && (
                  <button
                    type="button"
                    onClick={() => setStageAlertOpen((v) => !v)}
                    className={`flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                      stageAlertOpen || liveState.stageAlert?.active
                        ? 'border-amber-500/60 bg-amber-600/15 text-amber-200'
                        : 'border-[#222B36] bg-[#11161D] text-[#CBD5E1] hover:bg-[#171E27]'
                    }`}
                  >
                    <Bell className="h-3.5 w-3.5 text-amber-400" />
                    Alerta Palco
                  </button>
                )}
              </div>
            )}

            {stageAlertOpen && onSendStageAlert && (
              <div className="rounded-lg border border-amber-500/35 bg-[#0B0F14] p-2.5 space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_STAGE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        onSendStageAlert(preset);
                        setStageAlertOpen(false);
                      }}
                      className="rounded-md border border-[#222B36] bg-[#11161D] px-2 py-1 text-[11px] font-medium text-[#CBD5E1] transition-colors hover:border-amber-500/50 hover:text-amber-200"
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
                    onSendStageAlert(trimmed);
                    setQuickStageDraft('');
                    setStageAlertOpen(false);
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    value={quickStageDraft}
                    onChange={(e) => setQuickStageDraft(e.target.value)}
                    placeholder="Mensagem rápida ao palco..."
                    className="h-8 min-w-0 flex-1 rounded-md border border-[#222B36] bg-[#11161D] px-2.5 text-xs text-white placeholder-[#64748B] focus:border-amber-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Enviar alerta ao palco"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-amber-500 text-[#090C10] transition-colors hover:bg-amber-400"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </form>
              </div>
            )}

            {dmxControl && (
              <div className="rounded-lg border border-[#1E2632] bg-[#0B0F14] p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={dmxControl.onOpenConsole}
                    className="flex items-center gap-1.5 text-[11px] font-semibold text-[#CBD5E1] hover:text-white"
                  >
                    <Lightbulb className="h-3.5 w-3.5 text-blue-400" />
                    Iluminação DMX
                  </button>
                  <button
                    type="button"
                    onClick={dmxControl.onToggleBlackout}
                    className={`rounded border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                      dmxControl.blackout
                        ? 'border-rose-500 bg-rose-600 text-white'
                        : 'border-[#222B36] bg-[#11161D] text-[#CBD5E1] hover:text-rose-300'
                    }`}
                  >
                    {dmxControl.blackout ? 'Blackout ATIVO' : 'Apagar Luzes'}
                  </button>
                </div>
                <select
                  value={dmxControl.activeSceneId ?? '__manual__'}
                  onChange={(e) => {
                    if (e.target.value !== '__manual__') {
                      dmxControl.onTriggerScene(e.target.value);
                    }
                  }}
                  aria-label="Cena de iluminação DMX ativa"
                  className="h-8 w-full rounded-md border border-[#222B36] bg-[#11161D] px-2 text-xs text-white focus:border-blue-500 focus:outline-none"
                >
                  <option value="__manual__" disabled>
                    Ajuste manual / faders
                  </option>
                  {dmxControl.scenes.map((sc) => (
                    <option key={sc.id} value={sc.id}>
                      {sc.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        {/* Active Lower-Third indicator with auto-hide timer (Advanced Mode) */}
        {!isBasicMode && liveState.lowerThird.active && (
          <div className="mt-2 rounded-lg border border-amber-500/45 bg-amber-500/12 p-3">
            <div className="flex items-center justify-between text-[11px] font-semibold text-amber-300">
              <span className="truncate">{liveState.lowerThird.title}</span>
              <div className="flex shrink-0 items-center gap-2">
                {liveState.lowerThird.expiresAt && (
                  <span className="font-mono text-[10px] text-amber-200 tabular-nums">
                    {Math.max(0, Math.ceil((liveState.lowerThird.expiresAt - nowMs) / 1000))}s
                  </span>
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
              <p className="mt-1 line-clamp-2 text-xs text-amber-100/90">
                {liveState.lowerThird.body}
              </p>
            )}
          </div>
        )}

        {/* Active Stage Alert indicator (Advanced Mode) */}
        {!isBasicMode && liveState.stageAlert?.active && (
          <div className="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3">
            <div className="flex items-center justify-between text-[11px] font-semibold text-amber-300">
              <span className="flex items-center gap-1.5">
                <Bell className="h-3.5 w-3.5" />
                Alerta no Palco
              </span>
              <button
                type="button"
                onClick={onClearStageAlert}
                className="underline-offset-2 hover:underline"
              >
                Limpar
              </button>
            </div>
            <p className="mt-1 text-xs text-amber-100">{liveState.stageAlert.message}</p>
          </div>
        )}

        {/* Quick Recent History Recall (Last 12 projected songs & Bible passages) */}
        <div className="pt-3 border-t border-[#1D2530]">
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#8A96A6]">
              <History className="h-3.5 w-3.5 text-blue-400" />
              Recentes do Culto
            </span>
            {recentHistory.length > 0 && (
              <button
                type="button"
                onClick={onClearRecentHistory}
                className="text-[11px] text-[#64748B] hover:text-[#CBD5E1]"
              >
                Limpar
              </button>
            )}
          </div>

          {recentHistory.length === 0 ? (
            <p className="text-[11px] text-[#64748B]">
              Músicas e versículos projetados aparecerão aqui para retorno em 1 clique.
            </p>
          ) : (
            <div className="space-y-1">
              {recentHistory.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onRecallRecent(item)}
                  className="flex w-full items-center gap-2 rounded-lg border border-[#1B222D] bg-[#11161D] px-2.5 py-2 text-left transition-colors hover:border-blue-500/50 hover:bg-[#171E27]"
                >
                  {item.kind === 'song' ? (
                    <Music className="h-3.5 w-3.5 shrink-0 text-blue-400" />
                  ) : (
                    <BookOpen className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium text-white">{item.label}</div>
                    <div className="truncate text-[10px] text-[#8A96A6]">{item.subtitle}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Clock */}
      <div className="flex shrink-0 items-center justify-between border-t border-[#222B36] px-4 py-3 text-xs">
        <span className="text-[#8A96A6]">Horário do Culto</span>
        <span className="font-mono text-sm font-semibold text-white tabular-nums">{clock}</span>
      </div>
    </aside>
  );
}
