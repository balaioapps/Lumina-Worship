import { useRef } from 'react';
import {
  Clock,
  Image as ImageIcon,
  Music2,
  Play,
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
    audioReady,
    audioPlaying,
    audioPreviewPlaying,
    audioError,
    imageReady,
    imagePreviewUrl,
    imageError,
  } = controller;
  const isActive = phase !== 'idle';
  const inAudioWarmup = phase === 'idle' && audioPlaying && secondsRemaining !== null && secondsRemaining <= 15;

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
              Show da Virada — Contagem, Música, Imagem &amp; Estrobo
            </div>
            <p className="truncate text-[11px] text-studio-muted">
              {phase === 'countdown'
                ? `Batendo e apagando no brilho máximo — ${secondsRemaining ?? 0}s`
                : phase === 'celebration'
                  ? 'Estrobo alternado no máximo, imagem no telão e música tocando'
                  : inAudioWarmup
                    ? `Música iniciada nos 15s finais (${secondsRemaining}s) — luzes entram em 10s`
                    : 'Música aos 15s · batida de luzes aos 10s · estrobo + imagem ao zerar'}
            </p>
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

      {/* Trigger Sources */}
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
            <div className="text-studio-muted">Música aos 15s e show completo ao zerar</div>
          </div>
        </label>

        <div className="flex items-center justify-between gap-2 rounded-lg border border-studio-border-subtle bg-studio-bg p-2.5 text-[11px]">
          <label className="flex cursor-pointer items-start gap-2">
            <input
              type="checkbox"
              checked={config.useTargetTime}
              onChange={(e) => controller.updateConfig({ useTargetTime: e.target.checked })}
              className="mt-0.5 h-3.5 w-3.5 accent-blue-600"
            />
            <div>
              <div className="flex items-center gap-1 font-medium text-studio-text">
                <Clock className="h-3 w-3 text-blue-400" />
                Hora da Virada
              </div>
              <div className="text-studio-muted">
                {config.useTargetTime && secondsRemaining !== null && phase === 'idle'
                  ? `Faltam ${formatCountdownShort(secondsRemaining)}`
                  : 'Disparo automático'}
              </div>
            </div>
          </label>
          <input
            type="time"
            value={config.targetTime}
            onChange={(e) => controller.updateConfig({ targetTime: e.target.value })}
            aria-label="Horário alvo do Show da Virada"
            className="h-7 rounded border border-studio-border bg-studio-surface px-1.5 font-mono text-xs text-studio-text focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Audio File Selector */}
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
                Começa a tocar automaticamente quando faltarem 15 segundos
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
                  className="flex h-7 items-center gap-1 rounded-md border border-studio-border bg-studio-surface px-2 text-[11px] font-medium text-studio-text hover:bg-studio-elevated"
                  title={audioPreviewPlaying ? 'Parar prévia' : 'Testar som e liberar áudio'}
                >
                  {audioPreviewPlaying ? (
                    <Square className="h-3 w-3 fill-current" />
                  ) : (
                    <Play className="h-3 w-3" />
                  )}
                  {audioPreviewPlaying ? 'Parar' : 'Ouvir'}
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

        {audioError && <p className="text-[11px] text-amber-500">{audioError}</p>}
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
        {isActive || controller.testRunning || inAudioWarmup ? (
          <button
            type="button"
            onClick={controller.stopShow}
            className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-500"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            Parar Show{' '}
            {(phase === 'countdown' || inAudioWarmup) && secondsRemaining !== null
              ? `(${secondsRemaining}s)`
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
                  : 'Testa 15s no telão: música já inicia em 15s, luzes batem nos 10s finais e estrobo + imagem disparam ao zerar'
              }
              className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-45"
            >
              <Play className="h-3.5 w-3.5" />
              Testar 15s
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
