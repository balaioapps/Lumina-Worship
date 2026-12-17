import { useEffect, useState } from 'react';
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eraser,
  EyeOff,
  Maximize2,
  Megaphone,
  Pause,
  Play,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { extractTokensAndMarkup } from '../../lib/typographyEngine';
import type { LiveOutputState } from '../../types/worship';
import { ProjectionCanvas } from '../projector/ProjectionCanvas';

interface LiveDirectorPanelProps {
  liveState: LiveOutputState;
  customMediaUrl: string | null;
  customMediaKind: 'image' | 'video' | null;
  canPrev: boolean;
  canNext: boolean;
  carouselActive?: boolean;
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
}

export function LiveDirectorPanel({
  liveState,
  customMediaUrl,
  customMediaKind,
  canPrev,
  canNext,
  carouselActive = false,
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
}: LiveDirectorPanelProps) {
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );

  useEffect(() => {
    const t = window.setInterval(() => {
      setClock(
        new Date().toLocaleTimeString('pt-BR', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    }, 1000);
    return () => window.clearInterval(t);
  }, []);

  const outputStatusLabel = liveState.blackout
    ? 'Tela Preta'
    : liveState.clearText
      ? 'Texto Limpo'
      : liveState.countdown.active
        ? 'Contagem Regressiva'
        : liveState.logoMode
          ? 'Tela de Espera'
          : carouselActive
            ? 'Carrossel Ativo'
            : liveState.content.kind === 'pix'
              ? 'Tela PIX'
              : liveState.content.kind === 'media'
                ? 'Mídia Tela Cheia'
                : 'Saída Ao Vivo';

  const nextSlidePreview =
    liveState.content.kind === 'song'
      ? liveState.content.nextSlide
        ? extractTokensAndMarkup(liveState.content.nextSlide.text).tokens.join(' ')
        : 'Fim da música'
      : liveState.content.kind === 'bible'
        ? liveState.content.nextPreview || 'Fim do capítulo'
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
    <aside className="flex w-[332px] shrink-0 flex-col border-l border-[#222B36] bg-[#0D1117]">
      {/* Live 16:9 Output Monitor */}
      <div className="border-b border-[#222B36] p-4">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="text-xs font-semibold text-[#F3F6FA]">Monitor do Projetor</div>
          <div className="flex items-center gap-2">
            <span
              className={`text-[11px] font-semibold ${
                liveState.blackout
                  ? 'text-rose-400'
                  : liveState.clearText
                    ? 'text-amber-400'
                    : 'text-emerald-400'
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
                  <Play className="h-3.5 w-3.5 text-emerald-400" />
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
                  <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
                  Áudio Ativo
                </>
              )}
            </button>
          </div>
        )}

        {/* Active Carousel Quick Stop */}
        {carouselActive && onStopCarousel && (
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
            className="flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-600 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-40"
          >
            Próximo (↓)
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Next Slide Cue */}
      <div className="border-b border-[#222B36] px-4 py-3.5">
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
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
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
              ? 'border-emerald-500/70 bg-emerald-600/20 text-emerald-200'
              : 'border-[#222B36] bg-[#11161D] text-[#E2E8F0] hover:bg-[#171E27]'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4" />
            {liveState.logoMode ? 'Sair da Espera' : 'Tela de Espera / Logo'}
          </span>
          <span className="font-mono text-[11px] text-[#8A96A6]">L</span>
        </button>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={onToggleLowerThird}
            className={`flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition-colors ${
              liveState.lowerThird.active
                ? 'border-amber-500/70 bg-amber-600/20 text-amber-200'
                : 'border-[#222B36] bg-[#11161D] text-[#CBD5E1] hover:bg-[#171E27]'
            }`}
          >
            <Megaphone className="h-3.5 w-3.5" />
            Faixa Aviso
          </button>

          <button
            type="button"
            onClick={onToggleCountdown}
            className={`flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition-colors ${
              liveState.countdown.active
                ? 'border-emerald-500/70 bg-emerald-600/20 text-emerald-200'
                : 'border-[#222B36] bg-[#11161D] text-[#CBD5E1] hover:bg-[#171E27]'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            Contagem
          </button>
        </div>

        {/* Active Stage Alert indicator */}
        {liveState.stageAlert?.active && (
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
      </div>

      {/* Bottom Clock */}
      <div className="flex items-center justify-between border-t border-[#222B36] px-4 py-3 text-xs">
        <span className="text-[#8A96A6]">Horário do Culto</span>
        <span className="font-mono text-sm font-semibold text-white tabular-nums">{clock}</span>
      </div>
    </aside>
  );
}
