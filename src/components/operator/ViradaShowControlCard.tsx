import { useRef } from 'react';
import {
  CalendarClock,
  Clock,
  Image as ImageIcon,
  Music2,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
  Zap,
} from 'lucide-react';
import type { ViradaShowController } from '../../hooks/useViradaShowController';

interface ViradaShowControlCardProps {
  controller: ViradaShowController;
  dmxBlackout?: boolean;
  compact?: boolean;
}

function formatCountdownShort(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec) || sec < 0) return '--:--';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatMmSs(totalSec: number): string {
  const clean = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(clean / 60);
  const s = clean % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

const AUDIO_LEAD_PRESETS = [0, 10, 15, 20, 30];
const LIGHT_DURATION_PRESETS = [15, 30, 45, 60];

export function ViradaShowControlCard({
  controller,
  dmxBlackout = false,
  compact = false,
}: ViradaShowControlCardProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const {
    config,
    phase,
    secondsRemaining,
    countdownStartSecondsRemaining,
    celebrationLightsRemainingSec,
    lightsShowingVirada,
    audioReady,
    audioPlaying,
    audioPreviewPlaying,
    audioFadingOut,
    audioDurationSec,
    audioError,
    imageReady,
    imagePreviewUrl,
    imageError,
    testDurationSec,
  } = controller;
  const maxAudioOffsetSec =
    audioDurationSec !== null && audioDurationSec > 1 ? audioDurationSec - 1 : 3600;
  const isActive = phase !== 'idle';
  const inAudioWarmup =
    phase === 'idle' &&
    audioPlaying &&
    secondsRemaining !== null &&
    secondsRemaining <= Math.max(1, config.audioStartLeadSec);
  const sameStartAndTarget =
    config.autoStartCountdownEnabled && config.countdownStartTime === config.targetTime;

  const statusText = (() => {
    if (phase === 'countdown') {
      return `Batendo no máximo com o relógio — ${secondsRemaining ?? 0}s`;
    }
    if (phase === 'celebration') {
      if (!lightsShowingVirada && audioPlaying) {
        return 'Luzes já voltaram ao normal — música finalizando';
      }
      if (config.lightReturnMode === 'audio-end' && audioReady) {
        return 'Estrobo e imagem ativos — luzes voltam ao fim da música';
      }
      if (celebrationLightsRemainingSec !== null) {
        return `Estrobo e imagem ativos — luzes voltam ao normal em ${celebrationLightsRemainingSec}s`;
      }
      return 'Estrobo alternado no máximo, imagem no telão e música tocando';
    }
    if (inAudioWarmup) {
      return `Música iniciada (${secondsRemaining}s) — batida de luzes entra aos 10s`;
    }
    const audioCueLabel =
      config.audioStartLeadSec > 0 ? `música aos ${config.audioStartLeadSec}s` : 'música ao zerar';
    const returnLabel =
      config.lightReturnMode === 'audio-end' && audioReady
        ? 'luzes voltam no fim da música'
        : `luzes voltam após ${config.lightShowDurationSec}s`;
    return `10s finais batendo + ${audioCueLabel} + ${returnLabel}`;
  })();

  return (
    <div
      className={`rounded-xl border transition-colors ${
        phase === 'celebration'
          ? 'border-amber-500/70 bg-amber-500/10'
          : phase === 'countdown' || inAudioWarmup
            ? 'border-blue-500/70 bg-blue-600/10'
            : 'border-studio-border bg-studio-panel'
      } ${compact ? 'p-3 space-y-2.5' : 'p-4 space-y-3.5'}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Sparkles
            className={`h-4 w-4 shrink-0 ${
              phase === 'celebration'
                ? 'text-amber-400'
                : phase === 'countdown' || inAudioWarmup
                  ? 'text-blue-400'
                  : 'text-amber-500'
            }`}
          />
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-studio-text">
              Show da Virada — Horário, Música, Imagem &amp; Estrobo
            </div>
            <p className="truncate text-[11px] text-studio-muted">{statusText}</p>
          </div>
        </div>

        <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-[11px] font-medium text-studio-body">
          <input
            type="checkbox"
            checked={config.enabled}
            onChange={(e) => controller.updateConfig({ enabled: e.target.checked })}
            className="h-3.5 w-3.5 accent-blue-600"
          />
          Ativo
        </label>
      </div>

      {/* Trigger Sources + Scheduled Telão Start */}
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-studio-border-subtle bg-studio-bg p-2.5 text-[11px]">
          <input
            type="checkbox"
            checked={config.syncProjectorCountdown}
            onChange={(e) => controller.updateConfig({ syncProjectorCountdown: e.target.checked })}
            className="mt-0.5 h-3.5 w-3.5 accent-blue-600"
          />
          <div>
            <div className="font-medium text-studio-text">Contagem do Telão</div>
            <div className="text-studio-muted">Sincroniza música, batida e estrobo</div>
          </div>
        </label>

        <div className="flex items-center justify-between gap-2 rounded-lg border border-studio-border-subtle bg-studio-bg p-2.5 text-[11px]">
          <label className="flex cursor-pointer items-start gap-2">
            <input
              type="checkbox"
              checked={config.useTargetTime}
              onChange={(e) =>
                controller.updateConfig({
                  useTargetTime: e.target.checked,
                  ...(e.target.checked ? {} : { autoStartCountdownEnabled: false }),
                })
              }
              className="mt-0.5 h-3.5 w-3.5 accent-blue-600"
            />
            <div>
              <div className="flex items-center gap-1 font-medium text-studio-text">
                <Clock className="h-3 w-3 text-blue-400" />
                Hora da Virada
              </div>
              <div className="text-studio-muted">
                {config.useTargetTime && secondsRemaining !== null && phase === 'idle'
                  ? `Zera em ${formatCountdownShort(secondsRemaining)}`
                  : 'Horário que zera'}
              </div>
            </div>
          </label>
          <input
            type="time"
            value={config.targetTime}
            onChange={(e) => controller.updateConfig({ targetTime: e.target.value })}
            aria-label="Horário alvo da Virada"
            className="h-7 rounded border border-studio-border bg-studio-surface px-1.5 font-mono text-xs text-studio-text focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Scheduled Automatic Countdown Opening on Projector (e.g. 23:50 -> 00:00) */}
      <div className="rounded-lg border border-studio-border-subtle bg-studio-bg p-2.5 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <label className="flex cursor-pointer items-start gap-2">
            <input
              type="checkbox"
              checked={config.autoStartCountdownEnabled}
              onChange={(e) =>
                controller.updateConfig({ autoStartCountdownEnabled: e.target.checked })
              }
              className="mt-0.5 h-3.5 w-3.5 accent-blue-600"
            />
            <div>
              <div className="flex items-center gap-1 font-medium text-studio-text">
                <CalendarClock className="h-3 w-3 text-amber-400" />
                Abrir contagem no telão automaticamente às
              </div>
              <div className="text-studio-muted">
                {sameStartAndTarget
                  ? 'Escolha um horário anterior ao horário que zera'
                  : config.autoStartCountdownEnabled
                    ? countdownStartSecondsRemaining !== null
                      ? `Abre no telão às ${config.countdownStartTime} (em ${formatCountdownShort(countdownStartSecondsRemaining)}) até ${config.targetTime}`
                      : `Janela ativa (${config.countdownStartTime} → ${config.targetTime})`
                    : `Ex.: abrir às 23:50 contando até ${config.targetTime}`}
              </div>
            </div>
          </label>
          <input
            type="time"
            value={config.countdownStartTime}
            onChange={(e) => controller.updateConfig({ countdownStartTime: e.target.value })}
            aria-label="Horário para iniciar contagem no telão"
            className="h-7 rounded border border-studio-border bg-studio-surface px-1.5 font-mono text-xs text-studio-text focus:border-amber-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Audio File Selector + Configurable Lead Seconds */}
      <div className="rounded-lg border border-studio-border-subtle bg-studio-bg p-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2 text-xs">
            <Music2 className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <div className="min-w-0">
              <div className="truncate font-medium text-studio-text">
                {config.audioFileName && audioReady
                  ? config.audioFileName
                  : 'Nenhuma música escolhida'}
              </div>
              <div className="truncate text-[10px] text-studio-muted">
                {config.audioStartLeadSec > 0
                  ? `Toca faltando ${config.audioStartLeadSec}s`
                  : 'Toca no segundo 0'}
                {config.audioStartOffsetSec > 0
                  ? ` · inicia em ${formatMmSs(config.audioStartOffsetSec)}`
                  : ' · do início'}
                {config.audioFadeInSec > 0 || config.audioFadeOutSec > 0
                  ? ` · fade ${config.audioFadeInSec}s / ${config.audioFadeOutSec}s`
                  : ''}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex h-7 items-center gap-1 rounded-md border border-studio-border bg-studio-surface px-2.5 text-[11px] font-medium text-studio-text hover:bg-studio-elevated"
            >
              <Upload className="h-3 w-3" />
              {audioReady ? 'Trocar MP3' : 'Escolher Música'}
            </button>
            {audioReady && (
              <>
                <button
                  type="button"
                  onClick={controller.togglePreviewAudio}
                  className={`flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors ${
                    audioPreviewPlaying && audioFadingOut
                      ? 'border-amber-500/60 bg-amber-500/15 text-amber-600 dark:text-amber-300'
                      : 'border-studio-border bg-studio-surface text-studio-text hover:bg-studio-elevated'
                  }`}
                  title={
                    audioPreviewPlaying
                      ? audioFadingOut
                        ? 'Saindo com fade — clique para cortar imediatamente'
                        : config.audioFadeOutSec > 0
                          ? `Parar prévia com fade de ${config.audioFadeOutSec}s`
                          : 'Parar prévia'
                      : `Ouvir a partir de ${formatMmSs(config.audioStartOffsetSec)} e liberar áudio`
                  }
                >
                  {audioPreviewPlaying ? (
                    <Square className="h-3 w-3 fill-current" />
                  ) : (
                    <Play className="h-3 w-3" />
                  )}
                  {audioPreviewPlaying ? (audioFadingOut ? 'Cortar' : 'Parar') : 'Ouvir'}
                </button>
                <button
                  type="button"
                  onClick={() => void controller.clearAudioFile()}
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-studio-border bg-studio-surface text-studio-muted hover:border-rose-500/40 hover:text-rose-400"
                  aria-label="Remover música da Virada"
                  title="Remover música"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,.mp3,.wav,.m4a,.ogg"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                void controller.selectAudioFile(file);
                e.target.value = '';
              }
            }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px]">
          <span className="text-studio-muted">Iniciar música faltando:</span>
          <div className="flex flex-wrap items-center gap-1">
            {AUDIO_LEAD_PRESETS.map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => controller.updateConfig({ audioStartLeadSec: sec })}
                className={`h-6 rounded-md border px-2 font-mono text-[10px] font-semibold tabular-nums transition-colors ${
                  config.audioStartLeadSec === sec
                    ? 'border-amber-500/70 bg-amber-500/20 text-amber-700 dark:text-amber-300'
                    : 'border-studio-border bg-studio-surface text-studio-body hover:bg-studio-elevated'
                }`}
              >
                {sec}s
              </button>
            ))}
            <div className="flex items-center gap-1 pl-0.5">
              <input
                type="number"
                min={0}
                max={300}
                value={config.audioStartLeadSec}
                onChange={(e) =>
                  controller.updateConfig({
                    audioStartLeadSec: Math.max(0, Math.min(300, Math.round(Number(e.target.value) || 0))),
                  })
                }
                aria-label="Segundos antes de zerar para iniciar a música"
                className="h-6 w-12 rounded-md border border-studio-border bg-studio-surface px-1.5 text-center font-mono text-[11px] tabular-nums text-studio-text focus:border-amber-500 focus:outline-none"
              />
              <span className="text-[10px] text-studio-muted">seg</span>
            </div>
          </div>
        </div>

        <div className="space-y-1.5 rounded-md border border-studio-border-subtle/70 bg-studio-surface/50 px-2 py-1.5 text-[11px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-studio-muted">
              Iniciar em qual parte da música:{' '}
              <strong className="font-mono text-amber-600 dark:text-amber-300">
                {formatMmSs(config.audioStartOffsetSec)}
              </strong>
              {audioDurationSec !== null && (
                <span className="text-studio-muted"> / {formatMmSs(audioDurationSec)}</span>
              )}
            </span>
            <div className="flex items-center gap-1">
              {config.audioStartOffsetSec > 0 && (
                <button
                  type="button"
                  onClick={() => controller.updateConfig({ audioStartOffsetSec: 0 })}
                  className="h-6 rounded-md border border-studio-border bg-studio-surface px-2 text-[10px] font-medium text-studio-body hover:bg-studio-elevated"
                >
                  Início (0s)
                </button>
              )}
              <input
                type="number"
                min={0}
                max={maxAudioOffsetSec}
                value={config.audioStartOffsetSec}
                onChange={(e) =>
                  controller.updateConfig({
                    audioStartOffsetSec: Math.max(
                      0,
                      Math.min(maxAudioOffsetSec, Math.round(Number(e.target.value) || 0))
                    ),
                  })
                }
                aria-label="Segundo inicial dentro da música selecionada"
                className="h-6 w-14 rounded-md border border-studio-border bg-studio-surface px-1.5 text-center font-mono text-[11px] tabular-nums text-studio-text focus:border-amber-500 focus:outline-none"
              />
              <span className="text-[10px] text-studio-muted">seg</span>
            </div>
          </div>
          {audioReady && (
            <input
              type="range"
              min={0}
              max={audioDurationSec !== null && audioDurationSec > 1 ? audioDurationSec - 1 : 240}
              value={Math.min(
                config.audioStartOffsetSec,
                audioDurationSec !== null && audioDurationSec > 1 ? audioDurationSec - 1 : 240
              )}
              onChange={(e) =>
                controller.updateConfig({
                  audioStartOffsetSec: Math.max(
                    0,
                    Math.min(maxAudioOffsetSec, Math.round(Number(e.target.value) || 0))
                  ),
                })
              }
              aria-label="Selecionar parte da música para iniciar"
              className="h-4 w-full accent-amber-500"
            />
          )}
        </div>

        <div className="flex items-center gap-2 text-[11px] text-studio-muted">
          <Volume2 className="h-3.5 w-3.5 shrink-0" />
          <span className="shrink-0">Volume</span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(config.audioVolume * 100)}
            onChange={(e) =>
              controller.updateConfig({ audioVolume: Math.max(0, Math.min(1, Number(e.target.value) / 100)) })
            }
            aria-label="Volume da música da Virada"
            className="h-5 min-w-0 flex-1 accent-amber-500"
          />
          <span className="w-8 shrink-0 text-right font-mono tabular-nums text-studio-body">
            {Math.round(config.audioVolume * 100)}%
          </span>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <div className="space-y-1 rounded-md border border-studio-border-subtle/70 bg-studio-surface/50 px-2 py-1.5 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-studio-muted">Fade de entrada</span>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={0}
                  max={30}
                  step={0.5}
                  value={config.audioFadeInSec}
                  onChange={(e) => {
                    const parsed = Number(e.target.value);
                    const safe = Number.isFinite(parsed)
                      ? Math.max(0, Math.min(30, Math.round(parsed * 10) / 10))
                      : 0;
                    controller.updateConfig({ audioFadeInSec: safe });
                  }}
                  aria-label="Duração do fade de entrada da música em segundos"
                  className="h-6 w-14 rounded-md border border-studio-border bg-studio-surface px-1.5 text-center font-mono text-[11px] tabular-nums text-studio-text focus:border-amber-500 focus:outline-none"
                />
                <span className="text-[10px] text-studio-muted">seg</span>
              </div>
            </div>
            <input
              type="range"
              min={0}
              max={20}
              step={0.5}
              value={Math.min(20, config.audioFadeInSec)}
              onChange={(e) => {
                const parsed = Number(e.target.value);
                const safe = Number.isFinite(parsed)
                  ? Math.max(0, Math.min(30, Math.round(parsed * 10) / 10))
                  : 0;
                controller.updateConfig({ audioFadeInSec: safe });
              }}
              aria-label="Ajuste rápido do fade de entrada"
              className="h-4 w-full accent-amber-500"
            />
          </div>

          <div className="space-y-1 rounded-md border border-studio-border-subtle/70 bg-studio-surface/50 px-2 py-1.5 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-studio-muted">Fade de saída</span>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min={0}
                  max={30}
                  step={0.5}
                  value={config.audioFadeOutSec}
                  onChange={(e) => {
                    const parsed = Number(e.target.value);
                    const safe = Number.isFinite(parsed)
                      ? Math.max(0, Math.min(30, Math.round(parsed * 10) / 10))
                      : 0;
                    controller.updateConfig({ audioFadeOutSec: safe });
                  }}
                  aria-label="Duração do fade de saída da música em segundos"
                  className="h-6 w-14 rounded-md border border-studio-border bg-studio-surface px-1.5 text-center font-mono text-[11px] tabular-nums text-studio-text focus:border-amber-500 focus:outline-none"
                />
                <span className="text-[10px] text-studio-muted">seg</span>
              </div>
            </div>
            <input
              type="range"
              min={0}
              max={20}
              step={0.5}
              value={Math.min(20, config.audioFadeOutSec)}
              onChange={(e) => {
                const parsed = Number(e.target.value);
                const safe = Number.isFinite(parsed)
                  ? Math.max(0, Math.min(30, Math.round(parsed * 10) / 10))
                  : 0;
                controller.updateConfig({ audioFadeOutSec: safe });
              }}
              aria-label="Ajuste rápido do fade de saída"
              className="h-4 w-full accent-amber-500"
            />
          </div>
        </div>

        {audioError && <p className="text-[11px] text-amber-500">{audioError}</p>}
      </div>

      {/* Light Show Return Timing */}
      <div className="rounded-lg border border-studio-border-subtle bg-studio-bg p-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-1.5 font-medium text-studio-text">
            <RotateCcw className="h-3.5 w-3.5 text-blue-400" />
            <span>Luzes voltam ao movimento normal</span>
          </div>
          <div className="grid grid-cols-2 gap-1 rounded-md border border-studio-border bg-studio-surface p-0.5">
            <button
              type="button"
              onClick={() => controller.updateConfig({ lightReturnMode: 'duration' })}
              className={`h-6 rounded px-2 text-[10px] font-semibold transition-colors ${
                config.lightReturnMode === 'duration'
                  ? 'bg-blue-600 text-white'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              Após tempo
            </button>
            <button
              type="button"
              onClick={() => controller.updateConfig({ lightReturnMode: 'audio-end' })}
              className={`h-6 rounded px-2 text-[10px] font-semibold transition-colors ${
                config.lightReturnMode === 'audio-end'
                  ? 'bg-blue-600 text-white'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              Fim da música
            </button>
          </div>
        </div>

        {config.lightReturnMode === 'duration' ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="text-studio-muted">Duração do estrobo após zerar:</span>
            <div className="flex flex-wrap items-center gap-1">
              {LIGHT_DURATION_PRESETS.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => controller.updateConfig({ lightShowDurationSec: sec })}
                  className={`h-6 rounded-md border px-2 font-mono text-[10px] font-semibold tabular-nums transition-colors ${
                    config.lightShowDurationSec === sec
                      ? 'border-blue-500/70 bg-blue-600/20 text-blue-700 dark:text-blue-300'
                      : 'border-studio-border bg-studio-surface text-studio-body hover:bg-studio-elevated'
                  }`}
                >
                  {sec}s
                </button>
              ))}
              <div className="flex items-center gap-1 pl-0.5">
                <input
                  type="number"
                  min={5}
                  max={600}
                  value={config.lightShowDurationSec}
                  onChange={(e) =>
                    controller.updateConfig({
                      lightShowDurationSec: Math.max(
                        5,
                        Math.min(600, Math.round(Number(e.target.value) || 30))
                      ),
                    })
                  }
                  aria-label="Segundos para as luzes voltarem ao movimento normal"
                  className="h-6 w-12 rounded-md border border-studio-border bg-studio-surface px-1.5 text-center font-mono text-[11px] tabular-nums text-studio-text focus:border-blue-500 focus:outline-none"
                />
                <span className="text-[10px] text-studio-muted">seg</span>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-[10px] text-studio-muted">
            {audioReady
              ? 'O estrobo acompanha até o fim da música e então volta suavemente para a cena/movimento normal.'
              : `Sem música selecionada, volta após ${config.lightShowDurationSec}s.`}
          </p>
        )}
      </div>

      {/* Celebration Image Selector (shown when countdown finishes and light show begins) */}
      <div className="rounded-lg border border-studio-border-subtle bg-studio-bg p-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5 text-xs">
            {imagePreviewUrl && imageReady ? (
              <img
                src={imagePreviewUrl}
                alt={config.celebrationImageName || 'Imagem da Virada'}
                className="h-8 w-12 shrink-0 rounded border border-studio-border object-cover bg-black"
              />
            ) : (
              <div className="flex h-8 w-12 shrink-0 items-center justify-center rounded border border-dashed border-studio-border bg-studio-surface text-studio-muted">
                <ImageIcon className="h-3.5 w-3.5 text-blue-400" />
              </div>
            )}
            <div className="min-w-0">
              <div className="truncate font-medium text-studio-text">
                {config.celebrationImageName && imageReady
                  ? config.celebrationImageName
                  : 'Nenhuma imagem da virada'}
              </div>
              <div className="truncate text-[10px] text-studio-muted">
                Exibida no telão quando o contador zerar e iniciar o show de luzes
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              className="flex h-7 items-center gap-1 rounded-md border border-studio-border bg-studio-surface px-2.5 text-[11px] font-medium text-studio-text hover:bg-studio-elevated"
            >
              <Upload className="h-3 w-3" />
              {imageReady ? 'Trocar Imagem' : 'Escolher Imagem'}
            </button>
            {imageReady && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    controller.updateConfig({
                      celebrationImageFit:
                        config.celebrationImageFit === 'cover' ? 'contain' : 'cover',
                    })
                  }
                  className="flex h-7 items-center rounded-md border border-studio-border bg-studio-surface px-2 text-[11px] font-medium text-studio-body hover:bg-studio-elevated"
                  title="Alternar entre ajustar sem cortes ou preencher toda a tela"
                >
                  {config.celebrationImageFit === 'cover' ? 'Preencher' : 'Ajustar'}
                </button>
                <button
                  type="button"
                  onClick={() => void controller.clearCelebrationImage()}
                  className="flex h-7 w-7 items-center justify-center rounded-md border border-studio-border bg-studio-surface text-studio-muted hover:border-rose-500/40 hover:text-rose-400"
                  aria-label="Remover imagem da Virada"
                  title="Remover imagem"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </>
            )}
          </div>
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*,.png,.jpg,.jpeg,.webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                void controller.selectCelebrationImageFile(file);
                e.target.value = '';
              }
            }}
          />
        </div>

        {imageError && <p className="text-[11px] text-amber-500">{imageError}</p>}
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        {isActive || controller.testRunning || inAudioWarmup || (audioPlaying && !audioPreviewPlaying) ? (
          <button
            type="button"
            onClick={controller.stopShow}
            className={`flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white transition-colors ${
              audioFadingOut
                ? 'bg-amber-600 hover:bg-amber-500'
                : 'bg-rose-600 hover:bg-rose-500'
            }`}
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            {audioFadingOut
              ? 'Saindo c/ fade... (clique p/ cortar)'
              : phase === 'celebration' && !lightsShowingVirada && audioPlaying
                ? 'Parar Música'
                : 'Parar Show'}{' '}
            {!audioFadingOut && (phase === 'countdown' || inAudioWarmup) && secondsRemaining !== null
              ? `(${secondsRemaining}s)`
              : !audioFadingOut &&
                  phase === 'celebration' &&
                  lightsShowingVirada &&
                  celebrationLightsRemainingSec !== null
                ? `(luzes ${celebrationLightsRemainingSec}s)`
                : ''}
          </button>
        ) : (
          <>
            <button
              type="button"
              disabled={dmxBlackout}
              onClick={controller.startTest15s}
              title={
                dmxBlackout
                  ? 'Desative o Blackout das luzes antes de testar'
                  : `Testa ${testDurationSec}s no telão com música, batida sincronizada nos 10s, estrobo e imagem ao zerar`
              }
              className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-45"
            >
              <Play className="h-3.5 w-3.5" />
              Testar {testDurationSec}s
            </button>
            <button
              type="button"
              disabled={dmxBlackout}
              onClick={controller.startCelebrationNow}
              className="flex h-8 items-center justify-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-500/15 px-3 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/25 disabled:opacity-45"
            >
              <Zap className="h-3.5 w-3.5" />
              Disparar Agora
            </button>
          </>
        )}
      </div>
    </div>
  );
}
