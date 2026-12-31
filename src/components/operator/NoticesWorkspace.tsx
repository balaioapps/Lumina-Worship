import { memo, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Clock,
  Megaphone,
  Monitor,
  Pause,
  Play,
  Plus,
  QrCode,
  Repeat,
  RotateCcw,
  Send,
  Star,
  Timer,
  Trash2,
  Tv,
  X,
} from 'lucide-react';
import { useFavorites } from '../../hooks/useFavorites';
import type { ViradaShowController } from '../../hooks/useViradaShowController';
import { computeClockTargetTimestamp } from '../../lib/viradaShowEngine';
import { ViradaShowControlCard } from './ViradaShowControlCard';
import type {
  LiveOutputState,
  MusiciansLayoutMode,
  NoticeCategory,
  NoticeItem,
  PreacherTimerState,
  StageAlertTarget,
  StageDisplaySettings,
  StageTheme,
} from '../../types/worship';

interface NoticesWorkspaceProps {
  notices: NoticeItem[];
  liveState: LiveOutputState;
  carouselActive: boolean;
  carouselIntervalSec: number;
  carouselSlideIndex: number;
  carouselTotalSlides: number;
  carouselImageCount: number;
  carouselNoticeIds: string[];
  onToggleCarouselNotice: (id: string) => void;
  onSetCarouselInterval: (seconds: number) => void;
  onToggleCarousel: () => void;
  onSaveNotice: (notice: NoticeItem) => void;
  onDeleteNotice: (id: string) => void;
  onToggleLowerThird: (
    notice: {
      title: string;
      body: string;
      category: NoticeCategory;
      durationSeconds?: number;
    } | null
  ) => void;
  onProjectFullNotice: (notice: NoticeItem) => void;
  onUpdateCountdown: (patch: {
    active?: boolean;
    running?: boolean;
    headline?: string;
    subtext?: string;
    durationSeconds?: number;
    remainingSeconds?: number;
    targetTimestamp?: number | null;
    mode?: 'duration' | 'target-time';
    targetTime?: string;
    finishMessage?: string;
  }) => void;
  onUpdatePreacherTimer: (patch: Partial<PreacherTimerState>) => void;
  onUpdateStageSettings: (patch: Partial<StageDisplaySettings>) => void;
  onSendStageAlert: (message: string | null, target?: StageAlertTarget) => void;
  onOpenStageQr?: () => void;
  connectedStageScreens?: number;
  viradaController?: ViradaShowController;
  dmxBlackout?: boolean;
}

const CATEGORIES: { id: NoticeCategory; label: string }[] = [
  { id: 'geral', label: 'Geral' },
  { id: 'estacionamento', label: 'Estacionamento' },
  { id: 'oferta', label: 'Oferta / PIX' },
  { id: 'agenda', label: 'Agenda' },
];

const CATEGORY_LABEL_MAP: Record<NoticeCategory, string> = {
  geral: 'Geral',
  estacionamento: 'Estacionamento',
  oferta: 'Oferta / PIX',
  agenda: 'Agenda',
};

const STAGE_ALERT_TARGETS: { id: StageAlertTarget; label: string }[] = [
  { id: 'all', label: 'Todas as telas' },
  { id: 'musicians', label: 'Músicos' },
  { id: 'pulpit', label: 'Púlpito' },
];

const QUICK_STAGE_ALERTS_BY_TARGET: Record<StageAlertTarget, string[]> = {
  all: [
    'Repetir o refrão',
    'Baixar dinâmica / instrumental suave',
    'Pastor subindo ao palco',
    'Última música do louvor',
    'Atenção ao tempo do culto',
  ],
  musicians: [
    'Repetir o refrão',
    'Baixar dinâmica / instrumental suave',
    'Subir dinâmica para o clímax',
    'Manter fundo musical na oração',
    'Última música do louvor',
  ],
  pulpit: [
    'Faltam 5 minutos para encerrar',
    'Tempo encerrado — concluir quando possível',
    'Microfone com bateria fraca',
    'Lembrar dos avisos finais / oferta',
    'Equipe de louvor pronta para o apelo',
  ],
};

const COUNTDOWN_PRESETS = [
  { label: '5 min', seconds: 300 },
  { label: '10 min', seconds: 600 },
  { label: '15 min', seconds: 900 },
  { label: '30 min', seconds: 1800 },
];

const PREACHER_PRESETS = [
  { label: '20m', seconds: 1200 },
  { label: '30m', seconds: 1800 },
  { label: '40m', seconds: 2400 },
  { label: '45m', seconds: 2700 },
  { label: '60m', seconds: 3600 },
];

const CAROUSEL_INTERVALS = [5, 8, 12, 15, 20];

const LOWER_THIRD_DURATIONS = [
  { label: '15s', seconds: 15 },
  { label: '30s', seconds: 30 },
  { label: '60s', seconds: 60 },
  { label: 'Fixo', seconds: 0 },
];

function formatPreacherReadout(seconds: number): string {
  const isOver = seconds < 0;
  const abs = Math.abs(Math.trunc(seconds));
  const mins = Math.floor(abs / 60);
  const secs = abs % 60;
  return `${isOver ? '+' : ''}${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const PreacherTimerLiveReadout = memo(function PreacherTimerLiveReadout({
  running,
  targetTimestamp,
  remainingSeconds,
  warningThresholdSeconds,
}: {
  running: boolean;
  targetTimestamp: number | null;
  remainingSeconds: number;
  warningThresholdSeconds: number;
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!running || !targetTimestamp) return;
    setNowMs(Date.now());
    let timer: number | null = null;

    const startTick = () => {
      if (timer !== null) return;
      timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    };
    const stopTick = () => {
      if (timer !== null) {
        window.clearInterval(timer);
        timer = null;
      }
    };
    const onVisibility = () => {
      if (document.hidden) {
        stopTick();
      } else {
        setNowMs(Date.now());
        startTick();
      }
    };

    if (!document.hidden) {
      startTick();
    }
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stopTick();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [running, targetTimestamp]);

  const currentSeconds =
    running && targetTimestamp
      ? Math.ceil((targetTimestamp - nowMs) / 1000)
      : remainingSeconds;

  return (
    <div>
      <div className="text-[11px] font-medium text-studio-muted">
        {currentSeconds < 0
          ? 'Tempo excedido'
          : currentSeconds <= warningThresholdSeconds
            ? 'Últimos minutos'
            : running
              ? 'Contando no palco'
              : 'Pronto para iniciar'}
      </div>
      <div
        className={`font-mono text-2xl font-bold tabular-nums ${
          currentSeconds < 0
            ? 'text-rose-400'
            : currentSeconds <= warningThresholdSeconds
              ? 'text-amber-700 dark:text-amber-300'
              : 'text-studio-text'
        }`}
      >
        {formatPreacherReadout(currentSeconds)}
      </div>
    </div>
  );
});

const STAGE_THEMES: { id: StageTheme; label: string; desc: string }[] = [
  { id: 'obsidian', label: 'Obsidiana', desc: 'Fundo escuro com texto branco nítido' },
  { id: 'high-contrast', label: 'Alto Contraste', desc: 'Letras amarelas de máxima leitura' },
  { id: 'midnight-blue', label: 'Azul Noturno', desc: 'Fundo azul escuro suave aos olhos' },
  { id: 'paper-light', label: 'Papel Claro', desc: 'Fundo claro ideal para ambientes iluminados' },
];

export function NoticesWorkspace({
  notices,
  liveState,
  carouselActive,
  carouselIntervalSec,
  carouselSlideIndex,
  carouselTotalSlides,
  carouselImageCount,
  carouselNoticeIds,
  onToggleCarouselNotice,
  onSetCarouselInterval,
  onToggleCarousel,
  onSaveNotice,
  onDeleteNotice,
  onToggleLowerThird,
  onProjectFullNotice,
  onUpdateCountdown,
  onUpdatePreacherTimer,
  onUpdateStageSettings,
  onSendStageAlert,
  onOpenStageQr,
  connectedStageScreens = 0,
  viradaController,
  dmxBlackout = false,
}: NoticesWorkspaceProps) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<NoticeCategory>('geral');
  const [lowerThirdDurationSec, setLowerThirdDurationSec] = useState<number>(30);
  const [onlyFavoriteNotices, setOnlyFavoriteNotices] = useState(false);

  const [customMinutes, setCustomMinutes] = useState('10');
  const [customPreacherMin, setCustomPreacherMin] = useState('40');
  const [stageMessage, setStageMessage] = useState('');
  const [stageTarget, setStageTarget] = useState<StageAlertTarget>('all');

  const safeNotices = useMemo(
    () => (Array.isArray(notices) ? notices.filter((n): n is NoticeItem => Boolean(n && n.id)) : []),
    [notices]
  );
  const { favorites, toggleNoticeFavorite } = useFavorites();
  const favoriteNoticeSet = useMemo(
    () => new Set(Array.isArray(favorites?.notices) ? favorites.notices : []),
    [favorites?.notices]
  );
  const carouselNoticeIdSet = useMemo(
    () => new Set(Array.isArray(carouselNoticeIds) ? carouselNoticeIds : []),
    [carouselNoticeIds]
  );
  const favoriteNoticeCount = useMemo(
    () => safeNotices.filter((n) => favoriteNoticeSet.has(n.id)).length,
    [safeNotices, favoriteNoticeSet]
  );
  const displayedNotices = useMemo(() => {
    const list = onlyFavoriteNotices
      ? safeNotices.filter((n) => favoriteNoticeSet.has(n.id))
      : safeNotices;
    return [...list].sort((a, b) => {
      const aFav = favoriteNoticeSet.has(a.id) ? 1 : 0;
      const bFav = favoriteNoticeSet.has(b.id) ? 1 : 0;
      return bFav - aFav;
    });
  }, [safeNotices, onlyFavoriteNotices, favoriteNoticeSet]);

  const lowerThird = liveState.lowerThird ?? {
    active: false,
    title: '',
    body: '',
    category: 'geral' as NoticeCategory,
    expiresAt: null,
  };
  const countdown = liveState.countdown ?? {
    active: false,
    running: false,
    headline: 'O CULTO COMEÇA EM BREVE',
    subtext: '',
    durationSeconds: 300,
    remainingSeconds: 300,
    targetTimestamp: null,
  };
  const preacher = liveState.preacherTimer ?? {
    active: false,
    running: false,
    durationSeconds: 2400,
    remainingSeconds: 2400,
    targetTimestamp: null,
    warningThresholdSeconds: 300,
    allowOvertime: true,
  };

  const handleCreateNotice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !body.trim()) return;
    onSaveNotice({
      id: `notice-${Date.now().toString(36)}`,
      title: title.trim() || 'Aviso',
      body: body.trim(),
      category,
      updatedAt: Date.now(),
    });
    setTitle('');
    setBody('');
  };

  const handleStartCountdown = () => {
    viradaController?.unlockAudio();
    const mode = countdown.mode ?? 'duration';
    if (mode === 'target-time') {
      const targetTime = countdown.targetTime || '00:00';
      const targetTs = computeClockTargetTimestamp(targetTime) ?? Date.now() + 300_000;
      const secs = Math.max(0, Math.ceil((targetTs - Date.now()) / 1000));
      onUpdateCountdown({
        active: true,
        running: true,
        mode: 'target-time',
        targetTime,
        durationSeconds: secs,
        remainingSeconds: secs,
        targetTimestamp: targetTs,
      });
      return;
    }
    const base =
      countdown.remainingSeconds > 0
        ? countdown.remainingSeconds
        : countdown.durationSeconds;
    onUpdateCountdown({
      active: true,
      running: true,
      mode: 'duration',
      remainingSeconds: base,
      targetTimestamp: Date.now() + base * 1000,
    });
  };

  const handlePauseCountdown = () => {
    const remaining =
      countdown.running && countdown.targetTimestamp
        ? Math.max(0, Math.ceil((countdown.targetTimestamp - Date.now()) / 1000))
        : countdown.remainingSeconds;
    onUpdateCountdown({
      running: false,
      remainingSeconds: remaining,
      targetTimestamp: null,
    });
  };

  const handleSetCountdownSeconds = (secs: number) => {
    onUpdateCountdown({
      mode: 'duration',
      durationSeconds: secs,
      remainingSeconds: secs,
      running: false,
      targetTimestamp: null,
    });
  };

  const handleSetCountdownClock = (hhmm: string, autoStart = false) => {
    if (autoStart) {
      viradaController?.unlockAudio();
    }
    const targetTs = computeClockTargetTimestamp(hhmm) ?? Date.now() + 300_000;
    const secs = Math.max(0, Math.ceil((targetTs - Date.now()) / 1000));
    onUpdateCountdown({
      mode: 'target-time',
      targetTime: hhmm,
      durationSeconds: secs,
      remainingSeconds: secs,
      running: autoStart,
      active: autoStart ? true : countdown.active,
      targetTimestamp: autoStart ? targetTs : null,
      headline:
        countdown.headline === 'O CULTO COMEÇA EM BREVE' && hhmm === '00:00'
          ? 'CONTAGEM PARA A VIRADA'
          : countdown.headline,
      finishMessage: countdown.finishMessage ?? (hhmm === '00:00' ? 'FELIZ ANO NOVO!' : ''),
    });
  };

  const handleStartTest15s = () => {
    onUpdateCountdown({
      active: true,
      running: true,
      mode: 'duration',
      durationSeconds: 15,
      remainingSeconds: 15,
      targetTimestamp: Date.now() + 15_000,
      finishMessage: countdown.finishMessage?.trim() || 'FELIZ ANO NOVO!',
    });
  };

  const handleStartPreacher = () => {
    const base = preacher.remainingSeconds;
    onUpdatePreacherTimer({
      active: true,
      running: true,
      remainingSeconds: base,
      targetTimestamp: Date.now() + base * 1000,
    });
  };

  const handlePausePreacher = () => {
    const remaining =
      preacher.running && preacher.targetTimestamp
        ? Math.ceil((preacher.targetTimestamp - Date.now()) / 1000)
        : preacher.remainingSeconds;
    onUpdatePreacherTimer({
      running: false,
      remainingSeconds: remaining,
      targetTimestamp: null,
    });
  };

  const handleSetPreacherSeconds = (secs: number) => {
    onUpdatePreacherTimer({
      durationSeconds: secs,
      remainingSeconds: secs,
      running: false,
      targetTimestamp: null,
    });
  };

  const handleAdjustPreacher = (deltaSec: number) => {
    if (preacher.running && preacher.targetTimestamp) {
      const nextTarget = preacher.targetTimestamp + deltaSec * 1000;
      onUpdatePreacherTimer({
        targetTimestamp: nextTarget,
        remainingSeconds: Math.ceil((nextTarget - Date.now()) / 1000),
      });
    } else {
      onUpdatePreacherTimer({
        remainingSeconds: preacher.remainingSeconds + deltaSec,
      });
    }
  };

  return (
    <div className="h-full min-h-0 flex-1 overflow-y-auto bg-studio-bg p-6">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Pre-Service Carousel + Real-Time Notices */}
        <div className="space-y-5 lg:col-span-7">
          {/* Automatic Pre-Service Carousel Card */}
          <div className="rounded-xl border border-studio-border bg-studio-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Repeat className="h-4 w-4 text-blue-400" />
                  <h2 className="text-base font-semibold text-studio-text">Carrossel Automático Pré-Culto</h2>
                </div>
                <p className="mt-0.5 text-xs text-studio-muted">
                  Alterna automaticamente avisos selecionados e imagens da aba Mídia & PIX. Pausa sozinho ao projetar louvor ou Bíblia.
                </p>
              </div>
              <button
                type="button"
                disabled={carouselTotalSlides === 0}
                onClick={onToggleCarousel}
                className={`flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 text-xs font-semibold transition-colors disabled:opacity-40 ${
                  carouselActive
                    ? 'bg-amber-600 text-white hover:bg-amber-500'
                    : 'bg-blue-600 text-white hover:bg-blue-500'
                }`}
              >
                {carouselActive ? (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    Pausar Carrossel
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    Iniciar Carrossel
                  </>
                )}
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-studio-border-subtle pt-3.5">
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-studio-muted">Intervalo:</span>
                {CAROUSEL_INTERVALS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => onSetCarouselInterval(sec)}
                    className={`h-7 rounded-md px-2 font-mono text-xs tabular-nums transition-colors ${
                      carouselIntervalSec === sec
                        ? 'border border-blue-500/50 bg-blue-600/20 font-semibold text-blue-700 dark:text-blue-300'
                        : 'border border-studio-border bg-studio-bg text-studio-body hover:text-studio-text'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>

              <div className="font-mono text-xs text-studio-muted tabular-nums">
                {carouselActive
                  ? `No ar: Slide ${Math.min(carouselSlideIndex + 1, carouselTotalSlides)} de ${carouselTotalSlides}`
                  : `${carouselNoticeIds.length} avisos · ${carouselImageCount} imagens`}
              </div>
            </div>
          </div>

          {/* Saved Notices & Lower-Third */}
          <div className="rounded-xl border border-studio-border bg-studio-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-studio-text">Avisos ao Vivo</h2>
                <p className="mt-0.5 text-xs text-studio-muted">
                  Dispare em faixa inferior (Lower-Third), em tela cheia ou marque para o carrossel pré-culto.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOnlyFavoriteNotices((v) => !v)}
                  className={`flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                    onlyFavoriteNotices
                      ? 'border-amber-500/60 bg-amber-500/20 text-amber-900 dark:text-amber-200'
                      : 'border-studio-border bg-studio-bg text-studio-body hover:text-studio-text'
                  }`}
                >
                  <Star
                    className={`h-3.5 w-3.5 ${
                      onlyFavoriteNotices || favoriteNoticeCount > 0
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-studio-muted'
                    }`}
                  />
                  Favoritos{favoriteNoticeCount > 0 ? ` (${favoriteNoticeCount})` : ''}
                </button>
                {lowerThird.active && (
                  <button
                    type="button"
                    onClick={() => onToggleLowerThird(null)}
                    className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-500"
                  >
                    <X className="h-3.5 w-3.5" />
                    Ocultar Faixa
                  </button>
                )}
              </div>
            </div>

            {/* Auto-hide duration selector for lower-third notices */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-studio-border-subtle bg-studio-rail px-3 py-2">
              <span className="text-[11px] font-medium text-studio-muted">
                Tempo automático da Faixa Inferior:
              </span>
              <div className="flex items-center gap-1">
                {LOWER_THIRD_DURATIONS.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setLowerThirdDurationSec(opt.seconds)}
                    className={`h-6 rounded-md px-2 font-mono text-[11px] font-medium tabular-nums transition-colors ${
                      lowerThirdDurationSec === opt.seconds
                        ? 'border border-amber-500/60 bg-amber-600/20 text-amber-900 dark:text-amber-200'
                        : 'border border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* New Notice Form */}
            <form onSubmit={handleCreateNotice} className="mt-4 space-y-3 border-t border-studio-border-subtle pt-4">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Título curto (ex: Estacionamento / Chave PIX)"
                  className="h-9 rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none sm:col-span-7"
                />
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as NoticeCategory)}
                  className="h-9 rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-blue-500 focus:outline-none sm:col-span-5"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Mensagem do aviso (ex: Placa ABC-1234 favor comparecer ao pátio)"
                  className="h-9 flex-1 rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white hover:bg-blue-500"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Salvar
                </button>
              </div>
            </form>

            {/* Saved Notices List */}
            <div className="mt-4 divide-y divide-studio-border-subtle border-t border-studio-border-subtle">
              {displayedNotices.length === 0 ? (
                <div className="py-8 text-center text-xs text-studio-muted">
                  {onlyFavoriteNotices
                    ? 'Nenhum aviso favoritado ainda. Clique na estrela (★) em qualquer aviso para fixá-lo no topo.'
                    : 'Nenhum aviso salvo ainda.'}
                </div>
              ) : (
                displayedNotices.map((notice) => {
                  const isLowerActive =
                    lowerThird.active &&
                    lowerThird.title === notice.title &&
                    lowerThird.body === notice.body;
                  const isFullActive =
                    liveState.content?.kind === 'notice' &&
                    liveState.content.noticeId === notice.id &&
                    !liveState.logoMode &&
                    !countdown.active;
                  const inCarousel = carouselNoticeIdSet.has(notice.id);
                  const isFav = favoriteNoticeSet.has(notice.id);

                  return (
                    <div key={notice.id} className="py-3.5 first:pt-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-sm font-semibold text-studio-text">
                            <span className="truncate">{notice.title}</span>
                            <span className="text-xs font-normal text-studio-muted">
                              · {CATEGORY_LABEL_MAP[notice.category] ?? 'Geral'}
                            </span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-studio-muted">
                            {notice.body}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => toggleNoticeFavorite(notice.id)}
                            title={isFav ? 'Remover dos favoritos' : 'Favoritar aviso'}
                            aria-pressed={isFav}
                            className={`flex h-7 w-7 items-center justify-center rounded transition-colors hover:bg-studio-elevated ${
                              isFav ? 'text-amber-400' : 'text-studio-subtle hover:text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-amber-400' : ''}`} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteNotice(notice.id)}
                            title="Excluir aviso"
                            className="flex h-7 w-7 items-center justify-center rounded text-studio-subtle hover:bg-studio-elevated hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onToggleLowerThird(
                            isLowerActive
                              ? null
                              : {
                                  title: notice.title,
                                  body: notice.body,
                                  category: notice.category,
                                  durationSeconds:
                                    lowerThirdDurationSec > 0 ? lowerThirdDurationSec : undefined,
                                }
                          )
                        }
                        className={`flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-medium transition-colors ${
                          isLowerActive
                            ? 'bg-amber-600 text-white hover:bg-amber-500'
                            : 'border border-studio-border bg-studio-elevated text-studio-body hover:bg-studio-hover'
                        }`}
                      >
                        <Megaphone className="h-3.5 w-3.5" />
                        {isLowerActive ? 'Faixa No Ar (Ocultar)' : 'Faixa Inferior'}
                      </button>

                      <button
                        type="button"
                        onClick={() => onProjectFullNotice(notice)}
                        className={`flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-medium transition-colors ${
                          isFullActive
                            ? 'bg-blue-600 text-white'
                            : 'border border-studio-border bg-studio-elevated text-studio-body hover:bg-studio-hover'
                        }`}
                      >
                        <Tv className="h-3.5 w-3.5" />
                        {isFullActive ? 'Tela Cheia (No Ar)' : 'Tela Cheia'}
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleCarouselNotice(notice.id)}
                        className={`flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs transition-colors ${
                          inCarousel
                            ? 'border-blue-500/50 bg-blue-500/15 text-blue-700 dark:text-blue-300'
                            : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                        }`}
                      >
                        <Repeat className="h-3 w-3" />
                        {inCarousel ? 'No Carrossel' : '+ Carrossel'}
                      </button>
                    </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right: Exclusive Stage Preacher Timer + Congregation Countdown + Stage Alert */}
        <div className="space-y-5 lg:col-span-5">
          {/* Preacher Timer (Stage Return ONLY) */}
          <div className="rounded-xl border border-studio-border bg-studio-surface p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Timer className="h-4 w-4 text-blue-400" />
                <h2 className="text-base font-semibold text-studio-text">Cronômetro de Pregação</h2>
              </div>
              <button
                type="button"
                onClick={() => onUpdatePreacherTimer({ active: !preacher.active })}
                className={`h-8 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${
                  preacher.active
                    ? 'bg-blue-600 text-white hover:bg-blue-500'
                    : 'border border-studio-border bg-studio-elevated text-studio-body hover:text-studio-text'
                }`}
              >
                {preacher.active ? 'Visível no Palco' : 'Exibir no Palco'}
              </button>
            </div>
            <p className="mt-1 text-xs text-studio-muted">
              Exclusivo da Tela de Retorno do Palco — nunca aparece no projetor da igreja. Fica âmbar nos últimos 5 min e vermelho ao estourar.
            </p>

            {/* Live Stage Readout */}
            <div className="mt-3.5 flex items-center justify-between rounded-lg border border-studio-border bg-studio-bg px-4 py-3">
              <PreacherTimerLiveReadout
                running={preacher.running}
                targetTimestamp={preacher.targetTimestamp}
                remainingSeconds={preacher.remainingSeconds}
                warningThresholdSeconds={preacher.warningThresholdSeconds}
              />
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleAdjustPreacher(-300)}
                  className="h-8 rounded-md border border-studio-border bg-studio-elevated px-2.5 font-mono text-xs font-semibold text-studio-body hover:text-studio-text"
                >
                  -5m
                </button>
                <button
                  type="button"
                  onClick={() => handleAdjustPreacher(300)}
                  className="h-8 rounded-md border border-studio-border bg-studio-elevated px-2.5 font-mono text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-studio-hover"
                >
                  +5m
                </button>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-5 gap-1.5">
              {PREACHER_PRESETS.map((p) => (
                <button
                  key={p.seconds}
                  type="button"
                  onClick={() => handleSetPreacherSeconds(p.seconds)}
                  className={`h-8 rounded-lg font-mono text-xs tabular-nums transition-colors ${
                    preacher.durationSeconds === p.seconds
                      ? 'border border-blue-500/50 bg-studio-elevated font-semibold text-blue-700 dark:text-blue-300'
                      : 'border border-studio-border bg-studio-bg text-studio-body hover:bg-studio-elevated'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="mt-2.5 flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={180}
                value={customPreacherMin}
                onChange={(e) => setCustomPreacherMin(e.target.value)}
                className="h-8 w-20 rounded-lg border border-studio-border bg-studio-bg px-2.5 font-mono text-xs text-studio-text tabular-nums focus:border-blue-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  const mins = Math.max(1, Math.min(180, Number(customPreacherMin) || 40));
                  handleSetPreacherSeconds(mins * 60);
                }}
                className="h-8 rounded-lg border border-studio-border bg-studio-elevated px-3 text-xs font-medium text-studio-body hover:bg-studio-hover"
              >
                Definir min
              </button>
            </div>

            <div className="mt-3 flex items-center gap-2">
              {preacher.running ? (
                <button
                  type="button"
                  onClick={handlePausePreacher}
                  className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-amber-600 text-xs font-semibold text-white hover:bg-amber-500"
                >
                  <Pause className="h-3.5 w-3.5" />
                  Pausar
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStartPreacher}
                  className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-500"
                >
                  <Play className="h-3.5 w-3.5" />
                  Iniciar no Palco
                </button>
              )}
              <button
                type="button"
                onClick={() => handleSetPreacherSeconds(preacher.durationSeconds)}
                title="Reiniciar tempo da pregação"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-studio-border bg-studio-elevated text-studio-body hover:text-studio-text"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Congregation Countdown Panel */}
          <div className="rounded-xl border border-studio-border bg-studio-surface p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-blue-400" />
                <h2 className="text-base font-semibold text-studio-text">Contagem Regressiva (Telão)</h2>
              </div>
                <button
                  type="button"
                  onClick={() => onUpdateCountdown({ active: !countdown.active })}
                  className={`h-8 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${
                    countdown.active
                      ? 'bg-blue-600 text-white hover:bg-blue-500'
                      : 'border border-studio-border bg-studio-elevated text-studio-body hover:text-studio-text'
                  }`}
                >
                  {countdown.active ? 'No Projetor' : 'Projetar'}
                </button>
              </div>

              <div className="mt-4 space-y-3">
                <div>
                  <label className="mb-1 block text-xs text-studio-muted">Título na tela</label>
                  <input
                    type="text"
                    value={countdown.headline ?? ''}
                    onChange={(e) => onUpdateCountdown({ headline: e.target.value })}
                    className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-studio-muted">Subtítulo (itálico)</label>
                  <input
                    type="text"
                    value={countdown.subtext ?? ''}
                    onChange={(e) => onUpdateCountdown({ subtext: e.target.value })}
                    className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-studio-muted">Mensagem ao zerar (opcional)</label>
                  <input
                    type="text"
                    value={countdown.finishMessage ?? ''}
                    onChange={(e) => onUpdateCountdown({ finishMessage: e.target.value })}
                    placeholder="Ex.: FELIZ ANO NOVO!"
                    className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                  />
                </div>

                {/* Modo: Duração vs Horário Alvo (Virada 00:00) */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onUpdateCountdown({ mode: 'duration' })}
                    className={`h-8 rounded-lg border text-xs font-semibold transition-colors ${
                      (countdown.mode ?? 'duration') === 'duration'
                        ? 'border-blue-500/60 bg-blue-600/15 text-blue-700 dark:text-blue-300'
                        : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                    }`}
                  >
                    Por duração
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleSetCountdownClock(countdown.targetTime || '00:00', false)
                    }
                    className={`h-8 rounded-lg border text-xs font-semibold transition-colors ${
                      countdown.mode === 'target-time'
                        ? 'border-amber-500/70 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                    }`}
                  >
                    Horário (Virada 00:00)
                  </button>
                </div>

                {countdown.mode === 'target-time' ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="time"
                        value={countdown.targetTime || '00:00'}
                        onChange={(e) => handleSetCountdownClock(e.target.value, false)}
                        className="h-9 flex-1 rounded-lg border border-studio-border bg-studio-bg px-3 font-mono text-sm text-studio-text tabular-nums focus:border-amber-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleSetCountdownClock('00:00', false)}
                        className={`h-9 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap ${
                          (countdown.targetTime || '00:00') === '00:00'
                            ? 'border-amber-500/60 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            : 'border-studio-border bg-studio-elevated text-studio-body hover:text-studio-text'
                        }`}
                      >
                        Virada 00:00
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="mb-1.5 block text-xs text-studio-muted">Duração rápida</label>
                      <div className="grid grid-cols-4 gap-1.5">
                        {COUNTDOWN_PRESETS.map((p) => (
                          <button
                            key={p.seconds}
                            type="button"
                            onClick={() => handleSetCountdownSeconds(p.seconds)}
                            className={`h-8 rounded-lg font-mono text-xs tabular-nums transition-colors ${
                              countdown.durationSeconds === p.seconds
                                ? 'bg-studio-elevated font-semibold text-blue-700 dark:text-blue-300 border border-blue-500/40'
                                : 'border border-studio-border bg-studio-bg text-studio-body hover:bg-studio-elevated'
                            }`}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={180}
                        value={customMinutes}
                        onChange={(e) => setCustomMinutes(e.target.value)}
                        className="h-9 w-24 rounded-lg border border-studio-border bg-studio-bg px-3 font-mono text-xs text-studio-text tabular-nums focus:border-blue-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const mins = Math.max(1, Math.min(180, Number(customMinutes) || 5));
                          handleSetCountdownSeconds(mins * 60);
                        }}
                        className="h-9 rounded-lg border border-studio-border bg-studio-elevated px-3 text-xs font-medium text-studio-body hover:bg-studio-hover"
                      >
                        Definir minutos
                      </button>
                    </div>
                  </>
                )}

                <div className="flex items-center gap-2 pt-1">
                  {countdown.running ? (
                    <button
                      type="button"
                      onClick={handlePauseCountdown}
                      className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-amber-600 text-xs font-semibold text-white hover:bg-amber-500"
                    >
                      <Pause className="h-3.5 w-3.5" />
                      Pausar
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleStartCountdown}
                      className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-500"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Iniciar e Projetar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      countdown.mode === 'target-time'
                        ? handleSetCountdownClock(countdown.targetTime || '00:00', false)
                        : handleSetCountdownSeconds(countdown.durationSeconds)
                    }
                    title="Reiniciar tempo"
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-studio-border bg-studio-elevated text-studio-body hover:text-studio-text"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </div>

              {viradaController && (
                <ViradaShowControlCard
                  controller={viradaController}
                  dmxBlackout={dmxBlackout}
                  compact
                />
              )}
            </div>
          </div>

          {/* Private Stage Alert Panel (Band / Pulpit / All Stage Screens) */}
          <div className="rounded-xl border border-studio-border bg-studio-surface p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-amber-400" />
                <h2 className="text-base font-semibold text-studio-text">Recados para o Palco</h2>
              </div>
              {liveState.stageAlert?.active && (
                <button
                  type="button"
                  onClick={() => onSendStageAlert(null)}
                  className="text-xs font-medium text-amber-400 hover:underline"
                >
                  Limpar alerta
                </button>
              )}
            </div>
            <p className="mt-1 text-xs text-studio-muted">
              Escolha o destino abaixo. Nunca aparece no projetor da congregação.
            </p>

            {/* Target Segmented Selector */}
            <div className="mt-3 grid grid-cols-3 gap-1 rounded-lg border border-studio-border bg-studio-bg p-1">
              {STAGE_ALERT_TARGETS.map((t) => {
                const active = stageTarget === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setStageTarget(t.id)}
                    className={`h-8 rounded-md px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-amber-600 text-white'
                        : 'text-studio-muted hover:text-studio-text'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!stageMessage.trim()) return;
                onSendStageAlert(stageMessage.trim(), stageTarget);
                setStageMessage('');
              }}
              className="mt-3 flex gap-2"
            >
              <input
                type="text"
                value={stageMessage}
                onChange={(e) => setStageMessage(e.target.value)}
                placeholder={
                  stageTarget === 'pulpit'
                    ? 'Digite um recado privado para o pregador...'
                    : stageTarget === 'musicians'
                      ? 'Digite uma instrução para os músicos...'
                      : 'Digite uma instrução para todas as telas de palco...'
                }
                className="h-9 flex-1 rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text placeholder-studio-subtle focus:border-amber-500 focus:outline-none"
              />
              <button
                type="submit"
                className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 text-xs font-semibold text-white hover:bg-amber-500"
              >
                <Send className="h-3.5 w-3.5" />
                Enviar
              </button>
            </form>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {QUICK_STAGE_ALERTS_BY_TARGET[stageTarget].map((msg) => (
                <button
                  key={msg}
                  type="button"
                  onClick={() => onSendStageAlert(msg, stageTarget)}
                  className="rounded-md border border-studio-border bg-studio-bg px-2.5 py-1.5 text-xs text-studio-body transition-colors hover:border-amber-500/50 hover:text-amber-700 dark:text-amber-300"
                >
                  {msg}
                </button>
              ))}
            </div>

            {liveState.stageAlert?.active && (
              <div className="mt-3.5 rounded-lg border border-amber-500/40 bg-amber-500/12 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200">
                <span className="font-semibold">
                  Ativo (
                  {liveState.stageAlert.target === 'pulpit'
                    ? 'Púlpito'
                    : liveState.stageAlert.target === 'musicians'
                      ? 'Músicos'
                      : 'Todas'}
                  ):
                </span>{' '}
                {liveState.stageAlert.message}
              </div>
            )}
          </div>

          {/* Stage Return Layout & Size Customizer + Unified QR Code */}
          <div className="rounded-xl border border-studio-border bg-studio-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Monitor className="h-4 w-4 text-blue-400" />
                <h2 className="text-base font-semibold text-studio-text">Telas de Retorno de Palco</h2>
              </div>
              {onOpenStageQr && (
                <button
                  type="button"
                  onClick={onOpenStageQr}
                  className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-blue-500/45 bg-blue-600/15 px-3 text-xs font-semibold text-blue-700 dark:text-blue-300 transition-colors hover:bg-blue-600/25"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  <span>QR Telas Externas</span>
                  {connectedStageScreens > 0 && (
                    <span className="font-mono text-[11px] font-bold text-emerald-500 tabular-nums">
                      ({connectedStageScreens})
                    </span>
                  )}
                </button>
              )}
            </div>
            <p className="mt-1 text-xs text-studio-muted">
              Ajusta ao vivo o Retorno Geral. Tablets de Músicos e Púlpito também possuem ajuste local independente.
            </p>

            <div className="mt-4 space-y-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="text-studio-body">Tamanho da Letra no Palco</span>
                  <span className="font-mono text-studio-muted tabular-nums">
                    {Math.round((liveState.stageSettings?.fontScale ?? 1) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.75}
                  max={1.4}
                  step={0.05}
                  value={liveState.stageSettings?.fontScale ?? 1}
                  onChange={(e) => onUpdateStageSettings({ fontScale: Number(e.target.value) })}
                  className="w-full accent-blue-500"
                />
              </div>

              <div>
                <div className="mb-1.5 text-xs text-studio-body">Esquema de Cores do Retorno Geral</div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {STAGE_THEMES.map((st) => {
                    const active = (liveState.stageSettings?.theme ?? 'obsidian') === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => onUpdateStageSettings({ theme: st.id })}
                        title={st.desc}
                        className={`h-8 rounded-lg border px-2 text-xs font-medium whitespace-nowrap transition-colors ${
                          active
                            ? 'border-blue-500 bg-blue-600/20 text-blue-700 dark:text-white'
                            : 'border-studio-border bg-studio-bg text-studio-body hover:bg-studio-elevated'
                        }`}
                      >
                        {st.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 border-t border-studio-border-subtle pt-3 text-xs text-studio-body sm:grid-cols-4">
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={liveState.stageSettings?.showClock ?? true}
                    onChange={(e) => onUpdateStageSettings({ showClock: e.target.checked })}
                    className="h-3.5 w-3.5 rounded accent-blue-500"
                  />
                  Relógio
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={liveState.stageSettings?.showNextSlide ?? true}
                    onChange={(e) => onUpdateStageSettings({ showNextSlide: e.target.checked })}
                    className="h-3.5 w-3.5 rounded accent-blue-500"
                  />
                  Próximo slide
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={liveState.stageSettings?.showPreacherTimer ?? true}
                    onChange={(e) => onUpdateStageSettings({ showPreacherTimer: e.target.checked })}
                    className="h-3.5 w-3.5 rounded accent-blue-500"
                  />
                  Cronômetro
                </label>
              </div>

              {/* Musicians Stage Sheet Global Sizing & Column Layout */}
              <div className="space-y-3 border-t border-studio-border-subtle pt-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-studio-text">
                    Tela dos Músicos (Cifra Completa)
                  </span>
                  <span className="text-[11px] text-studio-muted">
                    Folha inteira em tempo real
                  </span>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-studio-body">Tamanho da Cifra e Letra (Músicos)</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-studio-muted tabular-nums">
                        {Math.round((liveState.stageSettings?.musiciansFontScale ?? 1) * 100)}%
                      </span>
                      {(liveState.stageSettings?.musiciansFontScale ?? 1) !== 1 && (
                        <button
                          type="button"
                          onClick={() => onUpdateStageSettings({ musiciansFontScale: 1.0 })}
                          title="Restaurar tamanho padrão (100%)"
                          className="text-[11px] font-medium text-blue-400 hover:underline"
                        >
                          100%
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0.65}
                    max={1.6}
                    step={0.05}
                    value={liveState.stageSettings?.musiciansFontScale ?? 1}
                    onChange={(e) =>
                      onUpdateStageSettings({ musiciansFontScale: Number(e.target.value) })
                    }
                    className="w-full accent-amber-500"
                  />
                </div>

                <div>
                  <div className="mb-1.5 text-xs text-studio-body">Disposição Padrão</div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(
                      [
                        { id: 'auto', label: 'Auto' },
                        { id: '1col', label: '1 Coluna' },
                        { id: '2col', label: '2 Colunas' },
                        { id: '3col', label: '3 Colunas' },
                      ] as Array<{ id: MusiciansLayoutMode; label: string }>
                    ).map((opt) => {
                      const active = (liveState.stageSettings?.musiciansLayout ?? 'auto') === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onUpdateStageSettings({ musiciansLayout: opt.id })}
                          className={`h-8 rounded-lg border px-2 text-xs font-medium whitespace-nowrap transition-colors ${
                            active
                              ? 'border-amber-500 bg-amber-500/20 text-amber-800 dark:text-amber-200'
                              : 'border-studio-border bg-studio-bg text-studio-body hover:bg-studio-elevated'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
