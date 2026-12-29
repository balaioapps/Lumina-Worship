import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BookOpen,
  Check,
  Clock,
  ListChecks,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Palette,
  ScrollText,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useCustomMediaUrl } from '../../hooks/useCustomMediaUrl';
import { extractTokensAndMarkup } from '../../lib/typographyEngine';
import {
  STAGE_THEME_LABELS,
  STAGE_THEME_PALETTES,
  formatPreacherTimer,
  formatStageClock as formatClock,
  formatStageCountdown as formatCountdown,
  isAlertForProfile,
  loadPulpitPrefs,
  nextStageTheme,
  savePulpitPrefs,
  type PulpitLocalPrefs,
} from '../../lib/stagePrefs';
import type { LiveOutputState, StageBroadcastPayload } from '../../types/worship';

interface PulpitStageViewProps {
  liveState: LiveOutputState;
  payload: StageBroadcastPayload | null;
  now: Date;
  connected: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onSwitchProfile: () => void;
  onExit: () => void;
  onToggleAutoListen?: () => void;
}


const SERVICE_ITEM_LABELS: Record<string, string> = {
  song: 'Louvor',
  bible: 'Bíblia',
  outline: 'Esboço',
  sermon: 'Slides',
  notice: 'Aviso',
  media: 'Mídia',
  pix: 'Ofertas',
  'studio-art': 'Arte',
  'studio-loop': 'Loop',
};

export function PulpitStageView({
  liveState,
  payload,
  now,
  connected,
  isFullscreen,
  onToggleFullscreen,
  onSwitchProfile,
  onExit,
  onToggleAutoListen,
}: PulpitStageViewProps) {
  const [prefs, setPrefs] = useState<PulpitLocalPrefs>(() => loadPulpitPrefs());
  const activeOutlineRef = useRef<HTMLDivElement | null>(null);
  const activeOrderRef = useRef<HTMLDivElement | null>(null);

  const updatePrefs = (updater: (prev: PulpitLocalPrefs) => PulpitLocalPrefs) => {
    setPrefs((prev) => {
      const next = updater(prev);
      savePulpitPrefs(next);
      return next;
    });
  };

  const palette = STAGE_THEME_PALETTES[prefs.theme] ?? STAGE_THEME_PALETTES.obsidian;
  const scale = Math.max(0.75, Math.min(1.45, 1 + prefs.fontOffset));

  const currentSermonMediaId =
    liveState.content.kind === 'sermon' ? liveState.content.mediaId : null;
  const currentSermonImg = useCustomMediaUrl(currentSermonMediaId);

  // Preacher Timer computation
  const preacher = liveState.preacherTimer;
  const preacherSeconds = useMemo(() => {
    if (!preacher) return 0;
    if (preacher.running && preacher.targetTimestamp) {
      const diff = Math.ceil((preacher.targetTimestamp - now.getTime()) / 1000);
      return preacher.allowOvertime ? diff : Math.max(0, diff);
    }
    return preacher.remainingSeconds;
  }, [now, preacher]);

  const preacherOvertime = Boolean(preacher?.active && preacherSeconds < 0);
  const preacherWarning = Boolean(
    preacher?.active &&
      !preacherOvertime &&
      preacherSeconds <= (preacher?.warningThresholdSeconds ?? 300)
  );
  const preacherProgressPct = useMemo(() => {
    if (!preacher || !preacher.active || preacher.durationSeconds <= 0) return 0;
    const elapsed = preacher.durationSeconds - preacherSeconds;
    return Math.max(0, Math.min(100, Math.round((elapsed / preacher.durationSeconds) * 100)));
  }, [preacher, preacherSeconds]);

  const remainingCountdown =
    liveState.countdown.running && liveState.countdown.targetTimestamp
      ? Math.max(0, Math.ceil((liveState.countdown.targetTimestamp - now.getTime()) / 1000))
      : liveState.countdown.remainingSeconds;

  // Targeted Pulpit Alert with local "Confirmar leitura" acknowledgement
  const hasActiveAlert =
    isAlertForProfile(liveState.stageAlert, 'pulpit') &&
    liveState.stageAlert?.id !== prefs.dismissedAlertId;

  const activeOutline = payload?.activeOutline ?? null;
  const serviceOrder = payload?.serviceOrder ?? null;

  useEffect(() => {
    if (activeOutlineRef.current) {
      activeOutlineRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeOutline?.activeBlockIndex, activeOutline?.id]);

  useEffect(() => {
    if (activeOrderRef.current) {
      activeOrderRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [serviceOrder?.activeItemId]);

  const showSideColumn =
    (prefs.showOutlineList && Boolean(activeOutline && activeOutline.blocks.length > 0)) ||
    (prefs.showServiceOrder && Boolean(serviceOrder && serviceOrder.items.length > 0));

  return (
    <div
      className={`flex h-[100dvh] w-full flex-col overflow-hidden select-none transition-colors ${palette.root}`}
    >
      {/* Top Pulpit Telemetry Strip: Dominant Clock + Preacher Timer with Alert States */}
      <header className={`shrink-0 border-b px-4 py-3 sm:px-6 ${palette.border} ${palette.surface}`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* Left: Profile Switcher & Preacher Timer */}
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onSwitchProfile}
                title="Trocar perfil desta tela"
                className={`inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors ${palette.button}`}
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span>Púlpito</span>
              </button>
              {onToggleAutoListen && (
                <button
                  type="button"
                  onClick={onToggleAutoListen}
                  disabled={Boolean(
                    payload?.autoListen &&
                      !payload.autoListen.modelReady &&
                      !payload.autoListen.enabled
                  )}
                  title={
                    payload?.autoListen?.enabled
                      ? 'Pausar troca automática por escuta'
                      : 'Ativar troca automática por escuta'
                  }
                  className={`inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors disabled:opacity-50 ${
                    payload?.autoListen?.enabled
                      ? payload.autoListen.status === 'paused-manual'
                        ? 'border-amber-500/70 bg-amber-600/85 text-white'
                        : payload.autoListen.status === 'listening-bible' ||
                            payload.autoListen.status === 'waiting-song'
                          ? 'border-sky-500/70 bg-sky-600 text-white'
                          : 'border-emerald-500/70 bg-emerald-600 text-white'
                      : palette.button
                  }`}
                >
                  {payload?.autoListen?.enabled ? (
                    <Mic className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <MicOff className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>
                    {payload?.autoListen?.enabled
                      ? payload.autoListen.status === 'listening-bible' ||
                        payload.autoListen.status === 'waiting-song'
                        ? 'Ouvindo · Bíblia'
                        : 'Ouvindo'
                      : 'Ouvir'}
                  </span>
                </button>
              )}
              <span className="inline-flex items-center" title={connected ? 'Conectado' : 'Aguardando sinal'}>
                {connected ? (
                  <Wifi className="h-4 w-4 text-emerald-400" />
                ) : (
                  <WifiOff className="h-4 w-4 text-amber-400" />
                )}
              </span>
            </div>

            {prefs.showTimer && preacher?.active && (
              <div
                className={`min-w-[230px] flex-1 max-w-md rounded-xl border px-4 py-2 transition-colors ${
                  preacherOvertime
                    ? palette.isLight
                      ? 'border-rose-600 bg-rose-100'
                      : 'border-rose-500/80 bg-rose-500/20'
                    : preacherWarning
                      ? palette.isLight
                        ? 'border-amber-600 bg-amber-100'
                        : 'border-amber-500/80 bg-amber-500/20'
                      : palette.isLight
                        ? 'border-emerald-600/50 bg-emerald-50'
                        : 'border-emerald-500/45 bg-emerald-500/12'
                }`}
              >
                <div className="flex items-baseline justify-between gap-3">
                  <div
                    className={`text-[11px] font-bold uppercase tracking-[0.16em] ${
                      preacherOvertime
                        ? palette.isLight
                          ? 'text-rose-800'
                          : 'text-rose-300'
                        : preacherWarning
                          ? palette.isLight
                            ? 'text-amber-900'
                            : 'text-amber-300'
                          : palette.isLight
                            ? 'text-emerald-800'
                            : 'text-emerald-300'
                    }`}
                  >
                    {preacherOvertime
                      ? 'Tempo excedido'
                      : preacherWarning
                        ? 'Atenção · reta final'
                        : 'No tempo'}
                    {!preacher.running ? ' · Pausado' : ''}
                  </div>
                  <div
                    className={`font-mono text-3xl font-extrabold leading-none tabular-nums sm:text-4xl ${
                      preacherOvertime
                        ? palette.isLight
                          ? 'text-rose-900'
                          : 'text-rose-200'
                        : preacherWarning
                          ? palette.isLight
                            ? 'text-amber-950'
                            : 'text-amber-200'
                          : palette.primaryText
                    }`}
                  >
                    {formatPreacherTimer(preacherSeconds)}
                  </div>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/20">
                  <div
                    className={`h-full transition-[width] duration-300 ${
                      preacherOvertime
                        ? 'bg-rose-500'
                        : preacherWarning
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                    }`}
                    style={{ width: `${preacherProgressPct}%` }}
                  />
                </div>
              </div>
            )}

            {liveState.countdown.active && (
              <div className={`rounded-xl border px-4 py-2 ${palette.border} ${palette.surfaceMuted}`}>
                <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-400">
                  Início do Culto
                </div>
                <div className="font-mono text-2xl font-bold leading-none text-amber-400 tabular-nums sm:text-3xl">
                  {formatCountdown(remainingCountdown)}
                </div>
              </div>
            )}
          </div>

          {/* Right: Dominant Local Clock */}
          {prefs.showClock && (
            <div className="flex shrink-0 items-center gap-3 text-right">
              <Clock className={`hidden h-5 w-5 sm:block ${palette.label}`} />
              <div>
                <div className={`text-[10px] font-bold uppercase tracking-[0.18em] ${palette.label}`}>
                  Horário Local
                </div>
                <div
                  className={`font-mono text-3xl font-extrabold leading-none tabular-nums sm:text-5xl ${palette.primaryText}`}
                >
                  {formatClock(now)}
                </div>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Private Pulpit Alert Banner with Local "Confirmar leitura" */}
      {hasActiveAlert && liveState.stageAlert && (
        <div
          className={`mx-4 mt-3 flex shrink-0 flex-wrap items-center justify-between gap-4 rounded-xl border px-5 py-4 sm:mx-6 ${palette.alertBanner}`}
        >
          <div className="flex min-w-0 flex-1 items-start gap-3.5">
            <AlertTriangle className={`mt-0.5 h-7 w-7 shrink-0 ${palette.alertTitle}`} />
            <div className="min-w-0 flex-1">
              <div className={`text-xs font-bold uppercase tracking-[0.18em] ${palette.alertTitle}`}>
                {liveState.stageAlert.target === 'pulpit'
                  ? 'Recado Privado da Mídia para o Púlpito'
                  : 'Recado da Mídia para o Palco'}
              </div>
              <div className={`mt-1 text-xl font-bold leading-snug sm:text-2xl ${palette.alertText}`}>
                {liveState.stageAlert.message}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              updatePrefs((p) => ({ ...p, dismissedAlertId: liveState.stageAlert?.id ?? null }))
            }
            className={`inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border px-4 text-sm font-bold transition-colors ${
              palette.isLight
                ? 'border-amber-700 bg-amber-700 text-white hover:bg-amber-800'
                : 'border-amber-400/70 bg-amber-500/25 text-amber-100 hover:bg-amber-500/35'
            }`}
          >
            <Check className="h-4 w-4" />
            <span>Confirmar leitura</span>
          </button>
        </div>
      )}

      {/* Main Pulpit Content + Optional Context Column (Emet Outline & Service Order) */}
      <main className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-hidden p-4 sm:p-6 lg:grid-cols-12">
        {/* Primary Reading Canvas */}
        <section
          className={`flex min-h-0 flex-col overflow-y-auto rounded-xl border p-5 sm:p-7 ${
            showSideColumn ? 'lg:col-span-8' : 'lg:col-span-12'
          } ${palette.border} ${palette.surface}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3 border-inherit">
            <div className={`text-xs font-bold uppercase tracking-[0.18em] ${palette.accent}`}>
              {liveState.content.kind === 'bible'
                ? 'Palavra · Leitura Bíblica'
                : liveState.content.kind === 'outline'
                  ? `Esboço Emet · ${liveState.content.outlineTitle}`
                  : liveState.content.kind === 'song'
                    ? `Louvor no Telão · ${liveState.content.songTitle}`
                    : liveState.content.kind === 'sermon'
                      ? `Slides da Mensagem · ${liveState.content.deckName}`
                      : liveState.content.kind === 'notice'
                        ? 'Aviso no Telão'
                        : 'Agora no Telão'}
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold">
              {liveState.blackout && <span className="text-rose-400">Telão em Blackout</span>}
              {!liveState.blackout && liveState.clearText && (
                <span className="text-amber-400">Texto oculto no telão</span>
              )}
              {!liveState.blackout && liveState.logoMode && (
                <span className="text-sky-400">Tela de espera ativa</span>
              )}
            </div>
          </div>

          <div className="mt-5 flex flex-1 flex-col justify-between gap-6">
            {liveState.content.kind === 'bible' ? (
              <>
                <div>
                  <h1 className={`text-xl font-extrabold tracking-tight sm:text-2xl ${palette.accent}`}>
                    {liveState.content.bookName} {liveState.content.chapter}:
                    {liveState.content.startVerse}
                    {liveState.content.endVerse > liveState.content.startVerse
                      ? `–${liveState.content.endVerse}`
                      : ''}{' '}
                    <span className={`font-semibold ${palette.label}`}>
                      · {liveState.content.translation}
                      {liveState.content.totalParts && liveState.content.totalParts > 1
                        ? ` · Parte ${(liveState.content.partIndex ?? 0) + 1}/${liveState.content.totalParts}`
                        : ''}
                    </span>
                  </h1>
                  <p
                    className={`mt-4 font-serif font-semibold leading-[1.35] ${palette.primaryText}`}
                    style={{ fontSize: `${(2.25 * scale).toFixed(2)}rem` }}
                  >
                    {liveState.content.text}
                  </p>

                  {liveState.content.secondaryTranslation && liveState.content.secondaryText && (
                    <div
                      className={`mt-5 rounded-xl border p-4 ${palette.border} ${palette.surfaceMuted}`}
                    >
                      <div className={`text-xs font-bold uppercase tracking-[0.16em] ${palette.label}`}>
                        Tradução comparada · {liveState.content.secondaryTranslation}
                      </div>
                      <p
                        className={`mt-2 leading-relaxed ${palette.secondaryText}`}
                        style={{ fontSize: `${(1.45 * scale).toFixed(2)}rem` }}
                      >
                        {liveState.content.secondaryText}
                      </p>
                    </div>
                  )}
                </div>

                {liveState.content.nextPreview && (
                  <div className={`border-t pt-4 ${palette.border}`}>
                    <div className={`text-xs font-bold uppercase tracking-[0.18em] ${palette.nextHeader}`}>
                      Próxima parte / versículo
                    </div>
                    <p
                      className={`mt-1.5 leading-snug ${palette.nextText}`}
                      style={{ fontSize: `${(1.25 * scale).toFixed(2)}rem` }}
                    >
                      {liveState.content.nextPreview}
                    </p>
                  </div>
                )}
              </>
            ) : liveState.content.kind === 'outline' ? (
              <>
                <div>
                  <div className={`text-xs font-bold uppercase tracking-[0.18em] ${palette.label}`}>
                    {liveState.content.label} · Bloco {liveState.content.blockIndex + 1}/
                    {liveState.content.totalBlocks}
                    {liveState.content.preacher ? ` · ${liveState.content.preacher}` : ''}
                  </div>
                  <h1
                    className={`mt-2 font-bold leading-tight tracking-tight ${palette.primaryText}`}
                    style={{ fontSize: `${(2.55 * scale).toFixed(2)}rem` }}
                  >
                    {liveState.content.headline}
                  </h1>
                  {liveState.content.body && (
                    <p
                      className={`mt-4 whitespace-pre-line leading-relaxed ${palette.secondaryText}`}
                      style={{ fontSize: `${(1.55 * scale).toFixed(2)}rem` }}
                    >
                      {liveState.content.body}
                    </p>
                  )}

                  {liveState.content.stageNotes && (
                    <div
                      className={`mt-6 rounded-xl border p-5 ${palette.borderActive} ${palette.surfaceActive}`}
                    >
                      <div className={`text-xs font-bold uppercase tracking-[0.18em] ${palette.accent}`}>
                        Anotações do Pregador (Exclusivo Púlpito)
                      </div>
                      <p
                        className={`mt-2 whitespace-pre-line leading-relaxed ${palette.primaryText}`}
                        style={{ fontSize: `${(1.35 * scale).toFixed(2)}rem` }}
                      >
                        {liveState.content.stageNotes}
                      </p>
                    </div>
                  )}
                </div>

                {liveState.content.nextPreview && (
                  <div className={`border-t pt-4 ${palette.border}`}>
                    <div className={`text-xs font-bold uppercase tracking-[0.18em] ${palette.nextHeader}`}>
                      Próximo tópico
                    </div>
                    <p
                      className={`mt-1.5 font-medium ${palette.nextText}`}
                      style={{ fontSize: `${(1.3 * scale).toFixed(2)}rem` }}
                    >
                      {liveState.content.nextPreview}
                    </p>
                  </div>
                )}
              </>
            ) : liveState.content.kind === 'song' ? (
              <>
                <div>
                  <div className={`text-xs font-bold uppercase tracking-[0.16em] ${palette.label}`}>
                    Slide {liveState.content.slideIndex + 1}/{liveState.content.totalSlides}
                    {liveState.content.slide.section ? ` · ${liveState.content.slide.section}` : ''}
                  </div>
                  <p
                    className={`mt-3 font-bold leading-tight ${palette.primaryText}`}
                    style={{ fontSize: `${(2.4 * scale).toFixed(2)}rem` }}
                  >
                    {extractTokensAndMarkup(liveState.content.slide.text).tokens.join(' ')}
                  </p>
                </div>
                {liveState.content.nextSlide && (
                  <div className={`border-t pt-4 ${palette.border}`}>
                    <div className={`text-xs font-bold uppercase tracking-[0.18em] ${palette.nextHeader}`}>
                      Próximo slide do louvor
                    </div>
                    <p
                      className={`mt-1.5 ${palette.nextText}`}
                      style={{ fontSize: `${(1.35 * scale).toFixed(2)}rem` }}
                    >
                      {extractTokensAndMarkup(liveState.content.nextSlide.text).tokens.join(' ')}
                    </p>
                  </div>
                )}
              </>
            ) : liveState.content.kind === 'sermon' ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-3">
                {currentSermonImg.url ? (
                  <img
                    src={currentSermonImg.url}
                    alt={`Slide ${liveState.content.slideIndex + 1}`}
                    className="max-h-[46vh] max-w-full rounded-lg object-contain"
                  />
                ) : (
                  <div className={`text-center ${palette.primaryText}`}>
                    <div className="text-3xl font-bold">
                      Slide {liveState.content.slideIndex + 1} de {liveState.content.totalSlides}
                    </div>
                    <p className={`mt-2 text-sm ${palette.label}`}>{liveState.content.deckName}</p>
                  </div>
                )}
              </div>
            ) : liveState.content.kind === 'notice' ? (
              <div>
                <h1
                  className={`font-bold leading-tight ${palette.primaryText}`}
                  style={{ fontSize: `${(2.2 * scale).toFixed(2)}rem` }}
                >
                  {liveState.content.title}
                </h1>
                {liveState.content.body && (
                  <p
                    className={`mt-4 whitespace-pre-line leading-relaxed ${palette.secondaryText}`}
                    style={{ fontSize: `${(1.5 * scale).toFixed(2)}rem` }}
                  >
                    {liveState.content.body}
                  </p>
                )}
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center text-center">
                <BookOpen className={`h-10 w-10 ${palette.label}`} />
                <p className={`mt-3 text-xl font-bold ${palette.primaryText}`}>
                  Púlpito pronto para a Palavra
                </p>
                <p className={`mt-1.5 max-w-md text-sm ${palette.label}`}>
                  Versículos, tópicos do Emet, cronômetro e recados da mídia aparecerão aqui em
                  tempo real.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Right / Secondary Column: Emet Outline Topics + Service Order */}
        {showSideColumn && (
          <aside className="flex min-h-0 flex-col gap-4 overflow-hidden lg:col-span-4">
            {/* Emet Outline Topics */}
            {prefs.showOutlineList && activeOutline && activeOutline.blocks.length > 0 && (
              <div
                className={`flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border ${palette.border} ${palette.surface}`}
              >
                <div className={`flex items-center justify-between border-b px-4 py-2.5 ${palette.border}`}>
                  <div className={`flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] ${palette.accent}`}>
                    <ScrollText className="h-4 w-4" />
                    <span className="truncate">Roteiro · {activeOutline.title}</span>
                  </div>
                  <span className={`font-mono text-[11px] tabular-nums ${palette.label}`}>
                    {activeOutline.blocks.length} tópicos
                  </span>
                </div>
                <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-3">
                  {activeOutline.blocks.map((block, idx) => {
                    const isActive = idx === activeOutline.activeBlockIndex;
                    return (
                      <div
                        key={block.id || idx}
                        ref={isActive ? activeOutlineRef : undefined}
                        className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                          isActive
                            ? `${palette.borderActive} ${palette.surfaceActive}`
                            : `${palette.border} ${palette.surfaceMuted} opacity-80`
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider">
                          <span className={isActive ? palette.accent : palette.label}>
                            {idx + 1}. {block.label}
                          </span>
                          {isActive && <span className={palette.accent}>Agora</span>}
                        </div>
                        <div className={`mt-0.5 line-clamp-2 text-sm font-semibold ${palette.primaryText}`}>
                          {block.headline}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Service Order */}
            {prefs.showServiceOrder && serviceOrder && serviceOrder.items.length > 0 && (
              <div
                className={`flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border ${palette.border} ${palette.surface}`}
              >
                <div className={`flex items-center justify-between border-b px-4 py-2.5 ${palette.border}`}>
                  <div className={`flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] ${palette.accent}`}>
                    <ListChecks className="h-4 w-4" />
                    <span className="truncate">Ordem · {serviceOrder.serviceName}</span>
                  </div>
                  <span className={`font-mono text-[11px] tabular-nums ${palette.label}`}>
                    {serviceOrder.items.length} itens
                  </span>
                </div>
                <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-3">
                  {serviceOrder.items.map((item, idx) => {
                    const isActive = item.id === serviceOrder.activeItemId;
                    return (
                      <div
                        key={item.id}
                        ref={isActive ? activeOrderRef : undefined}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 ${
                          isActive
                            ? `${palette.borderActive} ${palette.surfaceActive}`
                            : `${palette.border} ${palette.surfaceMuted} opacity-85`
                        }`}
                      >
                        <div className="min-w-0">
                          <div className={`truncate text-sm font-semibold ${palette.primaryText}`}>
                            {idx + 1}. {item.label}
                          </div>
                          <div className={`truncate text-xs ${palette.label}`}>
                            {SERVICE_ITEM_LABELS[item.type] ?? item.type}
                            {item.subtitle ? ` · ${item.subtitle}` : ''}
                          </div>
                        </div>
                        {isActive && (
                          <span className={`shrink-0 text-[11px] font-bold uppercase ${palette.accent}`}>
                            Agora
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </aside>
        )}
      </main>

      {/* Bottom Touch Controls Bar (Saved Locally on Preacher's Tablet) */}
      <footer
        className={`flex shrink-0 flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5 sm:px-6 ${palette.border} ${palette.surface}`}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => updatePrefs((p) => ({ ...p, showServiceOrder: !p.showServiceOrder }))}
            className={`inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors ${
              prefs.showServiceOrder ? palette.buttonActive : palette.button
            }`}
          >
            <ListChecks className="h-3.5 w-3.5" />
            <span>Ordem do Culto</span>
          </button>

          <button
            type="button"
            onClick={() => updatePrefs((p) => ({ ...p, showOutlineList: !p.showOutlineList }))}
            className={`inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors ${
              prefs.showOutlineList ? palette.buttonActive : palette.button
            }`}
          >
            <ScrollText className="h-3.5 w-3.5" />
            <span>Esboço</span>
          </button>

          <button
            type="button"
            onClick={() => updatePrefs((p) => ({ ...p, showTimer: !p.showTimer }))}
            className={`inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors ${
              prefs.showTimer ? palette.buttonActive : palette.button
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>Cronômetro</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div
            className={`flex h-10 items-center overflow-hidden rounded-lg border ${palette.border} ${palette.surfaceMuted}`}
          >
            <button
              type="button"
              onClick={() =>
                updatePrefs((p) => ({
                  ...p,
                  fontOffset: Math.max(-0.25, Number((p.fontOffset - 0.1).toFixed(2))),
                }))
              }
              className={`flex h-full items-center px-3 font-mono text-xs font-bold ${palette.secondaryText}`}
            >
              A-
            </button>
            <button
              type="button"
              onClick={() => updatePrefs((p) => ({ ...p, fontOffset: 0 }))}
              className={`flex h-full items-center border-x px-2.5 font-mono text-[11px] tabular-nums ${palette.border} ${palette.label}`}
            >
              {Math.round(scale * 100)}%
            </button>
            <button
              type="button"
              onClick={() =>
                updatePrefs((p) => ({
                  ...p,
                  fontOffset: Math.min(0.45, Number((p.fontOffset + 0.1).toFixed(2))),
                }))
              }
              className={`flex h-full items-center px-3 font-mono text-xs font-bold ${palette.secondaryText}`}
            >
              A+
            </button>
          </div>

          <button
            type="button"
            onClick={() => updatePrefs((p) => ({ ...p, theme: nextStageTheme(p.theme) }))}
            className={`inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors ${palette.button}`}
          >
            <Palette className="h-3.5 w-3.5" />
            <span>{STAGE_THEME_LABELS[prefs.theme]}</span>
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border transition-colors ${palette.button}`}
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          {window.luminaDesktop?.isDesktop && (
            <button
              type="button"
              onClick={onExit}
              title="Fechar janela de palco"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-rose-500/45 bg-rose-950/80 text-rose-200 hover:bg-rose-900"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
