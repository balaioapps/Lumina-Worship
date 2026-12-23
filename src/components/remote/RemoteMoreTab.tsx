import { useEffect, useRef, useState } from 'react';
import {
  BellRing,
  Check,
  Clock,
  Film,
  Image as ImageIcon,
  Instagram,
  Lightbulb,
  Loader2,
  Megaphone,
  Minus,
  Palette,
  Pause,
  Play,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  Timer,
  Tv,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  STUDIO_ASSET_CATEGORY_LABELS,
  STUDIO_BACKGROUND_ASSETS,
  type StudioAssetCategory,
} from '../../data/studioAssetPack';
import {
  BACKGROUND_EFFECT_LABELS,
  DEFAULT_BIBLE_THEME_ID,
  THEME_PRESETS,
  THEME_TOPIC_LABELS,
  matchesThemeFilterAndSearch,
  type BackgroundFilterKey,
  type ThemeTopicFilterKey,
} from '../../data/themes';
import { EFFECT_SHORT_NAME, ThemePresetArtwork } from '../operator/BackgroundVisualPreview';
import type {
  LyricVerticalPosition,
  RemoteCommand,
  RemoteSnapshot,
  TypographyStyle,
} from '../../types/worship';

interface RemoteMoreTabProps {
  snapshot: RemoteSnapshot | null;
  onSendCommand: (cmd: RemoteCommand) => Promise<void> | void;
  pin?: string;
  forcedSection?: MoreSection;
}

type MoreSection = 'stage' | 'media' | 'visual';

function formatClock(totalSeconds: number): string {
  const neg = totalSeconds < 0;
  const abs = Math.abs(Math.trunc(totalSeconds));
  const mins = Math.floor(abs / 60);
  const secs = abs % 60;
  return `${neg ? '+' : ''}${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function RemoteMoreTab({ snapshot, onSendCommand, pin, forcedSection }: RemoteMoreTabProps) {
  const [localSection, setLocalSection] = useState<MoreSection>('stage');
  const section = forcedSection ?? localSection;
  const setSection = setLocalSection;
  const [customMinutes, setCustomMinutes] = useState('10');
  const [countdownLabel, setCountdownLabel] = useState('O culto começará em breve');
  const [stageAlertInput, setStageAlertInput] = useState('');
  const [lowerTitle, setLowerTitle] = useState('');
  const [lowerBody, setLowerBody] = useState('');
  const [themeTarget, setThemeTarget] = useState<'worship' | 'bible'>('worship');
  const [themeFilter, setThemeFilter] = useState<BackgroundFilterKey>('all');
  const [themeTopic, setThemeTopic] = useState<ThemeTopicFilterKey>('all');
  const [themeQuery, setThemeQuery] = useState('');
  const [themeVisibleCount, setThemeVisibleCount] = useState(24);
  const [offlinePhotoCat, setOfflinePhotoCat] = useState<'all' | StudioAssetCategory>('all');
  const [offlinePhotoQuery, setOfflinePhotoQuery] = useState('');
  const [offlinePhotoVisibleCount, setOfflinePhotoVisibleCount] = useState(24);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Direct mobile media upload state
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const mountedRef = useRef(true);
  const activeXhrRef = useRef<XMLHttpRequest | null>(null);
  const [uploadTarget, setUploadTarget] = useState<'presentation' | 'background'>('presentation');
  const [uploadAutoProject, setUploadAutoProject] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadFileLabel, setUploadFileLabel] = useState('');
  const [uploadFeedback, setUploadFeedback] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      activeXhrRef.current?.abort();
      activeXhrRef.current = null;
    };
  }, []);

  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || uploadingMedia) return;
    if (!pin) {
      setUploadFeedback({
        kind: 'error',
        text: 'Conecte o celular ao computador com o PIN antes de enviar mídias.',
      });
      return;
    }

    const files = Array.from(fileList);
    setUploadingMedia(true);
    setUploadFeedback(null);
    setUploadProgress(0);

    let sentCount = 0;
    let lastError = '';

    for (let i = 0; i < files.length; i += 1) {
      if (!mountedRef.current) break;
      const file = files[i];
      setUploadFileLabel(
        files.length > 1 ? `(${i + 1}/${files.length}) ${file.name}` : file.name
      );
      setUploadProgress(0);

      try {
        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          activeXhrRef.current = xhr;
          const params = new URLSearchParams({
            pin,
            fileName: file.name || 'midia',
            target: uploadTarget,
            autoProject: uploadAutoProject && i === files.length - 1 ? '1' : '0',
          });
          xhr.open('POST', `/api/remote/media/upload?${params.toString()}`);
          xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');

          xhr.upload.onprogress = (ev) => {
            if (!mountedRef.current) return;
            if (ev.lengthComputable && ev.total > 0) {
              setUploadProgress(Math.round((ev.loaded / ev.total) * 100));
            }
          };

          xhr.onload = () => {
            if (activeXhrRef.current === xhr) {
              activeXhrRef.current = null;
            }
            if (xhr.status >= 200 && xhr.status < 300) {
              resolve();
              return;
            }
            try {
              const errData = JSON.parse(xhr.responseText) as { error?: string };
              reject(new Error(errData.error || 'Falha ao enviar o arquivo.'));
            } catch {
              reject(new Error(`Erro ${xhr.status} ao enviar o arquivo.`));
            }
          };

          xhr.onerror = () => {
            if (activeXhrRef.current === xhr) {
              activeXhrRef.current = null;
            }
            reject(new Error('Falha de rede Wi-Fi durante o envio.'));
          };

          xhr.onabort = () => {
            if (activeXhrRef.current === xhr) {
              activeXhrRef.current = null;
            }
            reject(new Error('Envio cancelado.'));
          };

          xhr.send(file);
        });
        sentCount += 1;
      } catch (err) {
        if (!mountedRef.current) break;
        lastError = err instanceof Error ? err.message : 'Não foi possível enviar a mídia.';
      }
    }

    if (!mountedRef.current) return;

    setUploadingMedia(false);
    setUploadFileLabel('');
    setUploadProgress(0);
    if (uploadInputRef.current) {
      uploadInputRef.current.value = '';
    }

    if (sentCount > 0 && !lastError) {
      setUploadFeedback({
        kind: 'success',
        text:
          uploadTarget === 'background'
            ? sentCount === 1
              ? 'Fundo enviado para o computador com sucesso!'
              : `${sentCount} fundos enviados para o computador!`
            : sentCount === 1
              ? uploadAutoProject
                ? 'Mídia enviada e projetada no telão!'
                : 'Mídia enviada para o computador com sucesso!'
              : `${sentCount} mídias enviadas para o computador!`,
      });
    } else if (sentCount > 0 && lastError) {
      setUploadFeedback({
        kind: 'error',
        text: `${sentCount} enviada(s). Erro em outra mídia: ${lastError}`,
      });
    } else if (lastError) {
      setUploadFeedback({ kind: 'error', text: lastError });
    }
  };

  const pt = snapshot?.preacherTimer;
  const cd = snapshot?.countdown;

  useEffect(() => {
    if (section !== 'stage' || (!pt?.running && !cd?.running)) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      if (!document.hidden) {
        setNowMs(Date.now());
      }
    }, 1000);
    const onVisibility = () => {
      if (!document.hidden) {
        setNowMs(Date.now());
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [section, pt?.running, cd?.running]);

  const livePreacherSeconds = pt
    ? pt.running && pt.targetTimestamp
      ? Math.ceil((pt.targetTimestamp - nowMs) / 1000)
      : pt.remainingSeconds
    : 0;

  const liveCountdownSeconds = cd
    ? cd.running && cd.targetTimestamp
      ? Math.max(0, Math.ceil((cd.targetTimestamp - nowMs) / 1000))
      : cd.remainingSeconds
    : 0;

  const settings = snapshot?.settings;

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {/* Sub-section segmented bar (hidden when opened directly from sidebar module) */}
      {!forcedSection && (
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-studio-border bg-studio-surface p-1">
          <button
            type="button"
            onClick={() => setSection('stage')}
            className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              section === 'stage' ? 'bg-blue-600 text-white' : 'text-studio-muted hover:text-white'
            }`}
          >
            <Megaphone className="h-3.5 w-3.5" />
            Avisos & Palco
          </button>
          <button
            type="button"
            onClick={() => setSection('media')}
            className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              section === 'media' ? 'bg-blue-600 text-white' : 'text-studio-muted hover:text-white'
            }`}
          >
            <Film className="h-3.5 w-3.5" />
            Mídia, PIX & Insta
          </button>
          <button
            type="button"
            onClick={() => setSection('visual')}
            className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              section === 'visual' ? 'bg-blue-600 text-white' : 'text-studio-muted hover:text-white'
            }`}
          >
            <Palette className="h-3.5 w-3.5" />
            Visual
          </button>
        </div>
      )}

      {/* Scrollable Section Body */}
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-0.5">
        {section === 'stage' && (
          <>
            {/* Pre-service Carousel + Countdown */}
            <div className="space-y-3 rounded-2xl border border-studio-border bg-studio-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-studio-text">Pré-Culto & Contagem</h3>
                  <p className="text-xs text-studio-muted">Carrossel de avisos e timer no telão</p>
                </div>
                <button
                  type="button"
                  onClick={() => void onSendCommand({ action: 'TOGGLE_CAROUSEL' })}
                  className={`min-h-[44px] rounded-xl border px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    snapshot?.carouselActive
                      ? 'border-blue-500 bg-blue-600 text-white'
                      : 'border-studio-border bg-studio-elevated text-studio-body'
                  }`}
                >
                  {snapshot?.carouselActive ? 'Pausar Carrossel' : 'Iniciar Carrossel'}
                </button>
              </div>

              <div className="border-t border-studio-border-subtle pt-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-studio-body">
                    <Clock className="h-3.5 w-3.5 text-blue-400" />
                    Contagem Regressiva
                  </span>
                  {cd?.active && (
                    <span className="font-mono text-sm font-bold text-blue-700 dark:text-blue-300 tabular-nums">
                      {formatClock(liveCountdownSeconds)}
                    </span>
                  )}
                </div>

                <input
                  type="text"
                  value={countdownLabel}
                  onChange={(e) => setCountdownLabel(e.target.value)}
                  placeholder="Título da contagem..."
                  className="mb-2 h-11 w-full rounded-xl border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                />

                <div className="grid grid-cols-4 gap-2">
                  {[5, 10, 15].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() =>
                        void onSendCommand({
                          action: 'SET_COUNTDOWN',
                          active: true,
                          minutes: mins,
                          label: countdownLabel,
                        })
                      }
                      className="flex min-h-[44px] items-center justify-center rounded-xl border border-studio-border bg-studio-elevated text-xs font-semibold text-studio-text hover:border-blue-500/60"
                    >
                      {mins} min
                    </button>
                  ))}
                  {cd?.active ? (
                    <button
                      type="button"
                      onClick={() => void onSendCommand({ action: 'SET_COUNTDOWN', active: false })}
                      className="flex min-h-[44px] items-center justify-center rounded-xl border border-rose-500/60 bg-rose-600/20 text-xs font-semibold text-rose-800 dark:text-rose-200"
                    >
                      Parar
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        void onSendCommand({
                          action: 'SET_COUNTDOWN',
                          active: true,
                          minutes: Math.max(1, Number(customMinutes) || 10),
                          label: countdownLabel,
                        })
                      }
                      className="flex min-h-[44px] items-center justify-center rounded-xl bg-blue-600 text-xs font-semibold text-white hover:bg-blue-500"
                    >
                      Iniciar
                    </button>
                  )}
                </div>

                <div className="mt-2 flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={customMinutes}
                    onChange={(e) => setCustomMinutes(e.target.value)}
                    aria-label="Minutos personalizados"
                    className="h-10 w-24 rounded-xl border border-studio-border bg-studio-bg px-3 font-mono text-xs text-studio-text focus:border-blue-500 focus:outline-none tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      void onSendCommand({
                        action: 'SET_COUNTDOWN',
                        active: true,
                        minutes: Math.max(1, Number(customMinutes) || 10),
                        label: countdownLabel,
                      })
                    }
                    className="flex h-10 flex-1 items-center justify-center rounded-xl border border-studio-border bg-studio-elevated text-xs font-semibold text-studio-body hover:text-studio-text"
                  >
                    Iniciar {Math.max(1, Number(customMinutes) || 10)} min personalizado
                  </button>
                </div>
              </div>
            </div>

            {/* Preacher Timer */}
            <div className="space-y-3 rounded-2xl border border-studio-border bg-studio-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold text-studio-text">
                    <Timer className="h-4 w-4 text-blue-400" />
                    Cronômetro do Pregador
                  </h3>
                  <p className="text-xs text-studio-muted">Exibido no retorno de palco</p>
                </div>
                <span
                  className={`font-mono text-xl font-bold tabular-nums ${
                    livePreacherSeconds < 0 ? 'text-rose-400' : 'text-studio-text'
                  }`}
                >
                  {formatClock(livePreacherSeconds)}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void onSendCommand({
                      action: 'PREACHER_TIMER',
                      op: pt?.running ? 'pause' : 'start',
                    })
                  }
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-blue-600 text-xs font-semibold text-white hover:bg-blue-500"
                >
                  {pt?.running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  {pt?.running ? 'Pausar' : 'Iniciar'}
                </button>
                <button
                  type="button"
                  onClick={() => void onSendCommand({ action: 'PREACHER_TIMER', op: 'reset' })}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-elevated text-xs font-semibold text-studio-body"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Zerar
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void onSendCommand({ action: 'PREACHER_TIMER', op: 'toggle_visible' })
                  }
                  className={`flex min-h-[44px] items-center justify-center rounded-xl border text-xs font-semibold ${
                    pt?.active
                      ? 'border-blue-500/50 bg-blue-600/20 text-blue-800 dark:text-blue-200'
                      : 'border-studio-border bg-studio-elevated text-studio-muted'
                  }`}
                >
                  {pt?.active ? 'Visível Palco' : 'Oculto Palco'}
                </button>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {[20, 30, 40, 50].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() =>
                      void onSendCommand({ action: 'PREACHER_TIMER', op: 'set_minutes', minutes: m })
                    }
                    className="flex min-h-[40px] items-center justify-center rounded-lg border border-studio-border bg-studio-bg font-mono text-xs font-semibold text-studio-body hover:border-blue-500/60"
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>

            {/* Stage Alert */}
            <div className="space-y-3 rounded-2xl border border-studio-border bg-studio-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-studio-text">
                  <BellRing className="h-4 w-4 text-blue-400" />
                  Recado no Retorno de Palco
                </h3>
                {snapshot?.stageAlert && (
                  <button
                    type="button"
                    onClick={() => void onSendCommand({ action: 'SEND_STAGE_ALERT', message: null })}
                    className="min-h-[36px] rounded-lg border border-rose-500/50 bg-rose-600/20 px-2.5 text-[11px] font-semibold text-rose-800 dark:text-rose-200"
                  >
                    Limpar Alerta
                  </button>
                )}
              </div>

              {snapshot?.stageAlert && (
                <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                  No palco agora: {snapshot.stageAlert}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!stageAlertInput.trim()) return;
                  void onSendCommand({
                    action: 'SEND_STAGE_ALERT',
                    message: stageAlertInput.trim(),
                  });
                  setStageAlertInput('');
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={stageAlertInput}
                  onChange={(e) => setStageAlertInput(e.target.value)}
                  placeholder="Escreva um recado para o púlpito..."
                  className="h-11 min-w-0 flex-1 rounded-xl border border-studio-border bg-studio-bg px-3 text-xs text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="flex h-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500"
                >
                  Enviar
                </button>
              </form>

              <div className="flex flex-wrap gap-2">
                {['Faltam 5 min', 'Tempo encerrado', 'Microfone ativo', 'Oração final'].map(
                  (msg) => (
                    <button
                      key={msg}
                      type="button"
                      onClick={() => void onSendCommand({ action: 'SEND_STAGE_ALERT', message: msg })}
                      className="min-h-[38px] rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-body hover:border-blue-500/60 hover:text-studio-text"
                    >
                      {msg}
                    </button>
                  )
                )}
              </div>
            </div>

            {/* Lower-Third & Saved Notices */}
            <div className="space-y-3 rounded-2xl border border-studio-border bg-studio-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-studio-text">Rodapé (Lower-Third) & Avisos</h3>
                {snapshot?.lowerThird.active && (
                  <button
                    type="button"
                    onClick={() => void onSendCommand({ action: 'SET_LOWER_THIRD', notice: null })}
                    className="min-h-[36px] rounded-lg border border-amber-500/50 bg-amber-600/20 px-2.5 text-[11px] font-semibold text-amber-900 dark:text-amber-200"
                  >
                    Ocultar Rodapé
                  </button>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!lowerTitle.trim() && !lowerBody.trim()) return;
                  void onSendCommand({
                    action: 'SET_LOWER_THIRD',
                    notice: {
                      title: lowerTitle.trim() || 'Aviso',
                      body: lowerBody.trim(),
                      category: 'geral',
                    },
                  });
                }}
                className="space-y-2"
              >
                <input
                  type="text"
                  value={lowerTitle}
                  onChange={(e) => setLowerTitle(e.target.value)}
                  placeholder="Título rápido no rodapé (ex: Estacionamento)"
                  className="h-11 w-full rounded-xl border border-studio-border bg-studio-bg px-3 text-xs text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={lowerBody}
                    onChange={(e) => setLowerBody(e.target.value)}
                    placeholder="Mensagem do rodapé (ex: Placa ABC-1234)"
                    className="h-11 min-w-0 flex-1 rounded-xl border border-studio-border bg-studio-bg px-3 text-xs text-studio-text placeholder-studio-subtle focus:border-blue-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="flex h-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500"
                  >
                    Exibir
                  </button>
                </div>
              </form>

              {snapshot && snapshot.notices.length > 0 && (
                <div className="divide-y divide-studio-border-subtle border-t border-studio-border-subtle pt-1">
                  {snapshot.notices.map((n) => (
                    <div key={n.id} className="flex items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-studio-text">{n.title}</p>
                        <p className="truncate text-[11px] text-studio-muted">{n.body}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            void onSendCommand({
                              action: 'SET_LOWER_THIRD',
                              notice: { title: n.title, body: n.body, category: n.category },
                            })
                          }
                          className="min-h-[40px] rounded-lg border border-studio-border bg-studio-elevated px-2.5 text-[11px] font-semibold text-studio-body"
                        >
                          Rodapé
                        </button>
                        <button
                          type="button"
                          onClick={() => void onSendCommand({ action: 'PROJECT_NOTICE', noticeId: n.id })}
                          className="min-h-[40px] rounded-lg bg-blue-600 px-2.5 text-[11px] font-semibold text-white"
                        >
                          Tela Cheia
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {section === 'media' && (
          <>
            {/* PIX & Instagram Projection Cards */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-studio-border bg-studio-surface p-3.5">
                <div className="min-w-0 flex-1">
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold text-studio-text">
                    <QrCode className="h-4 w-4 shrink-0 text-emerald-400" />
                    <span className="truncate">
                      {snapshot?.pix.headline || 'Dízimos e Ofertas (PIX)'}
                    </span>
                  </h3>
                  <p className="mt-0.5 truncate text-xs text-studio-muted">
                    {snapshot?.pix.configured
                      ? 'QR Code PIX da igreja'
                      : 'Configure no computador'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!snapshot?.pix.configured}
                  onClick={() => void onSendCommand({ action: 'PROJECT_PIX' })}
                  className="min-h-[42px] shrink-0 rounded-xl bg-blue-600 px-3.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-40"
                >
                  {snapshot?.contentKind === 'pix' ? 'No Ar' : 'PIX'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-2xl border border-studio-border bg-studio-surface p-3.5">
                <div className="min-w-0 flex-1">
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold text-studio-text">
                    <Instagram className="h-4 w-4 shrink-0 text-pink-400" />
                    <span className="truncate">
                      {snapshot?.instagram?.handle
                        ? `@${snapshot.instagram.handle.replace(/^@+/, '')}`
                        : 'Instagram'}
                    </span>
                  </h3>
                  <p className="mt-0.5 truncate text-xs text-studio-muted">
                    {snapshot?.instagram?.configured
                      ? 'QR Code do perfil'
                      : 'Informe o @ no computador'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!snapshot?.instagram?.configured}
                  onClick={() => void onSendCommand({ action: 'PROJECT_INSTAGRAM' })}
                  className="min-h-[42px] shrink-0 rounded-xl bg-pink-600 px-3.5 text-xs font-semibold text-white hover:bg-pink-500 disabled:opacity-40"
                >
                  {snapshot?.contentKind === 'instagram' ? 'No Ar' : 'Insta'}
                </button>
              </div>
            </div>

            {/* Active Video Controls if video is live */}
            {snapshot?.mediaControl && (
              <div className="space-y-2.5 rounded-2xl border border-blue-500/40 bg-studio-surface p-4">
                <p className="text-xs font-semibold text-blue-700 dark:text-blue-300">Vídeo no Telão Agora</p>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void onSendCommand({
                        action: 'MEDIA_CONTROL',
                        patch: { playing: !snapshot.mediaControl?.playing },
                      })
                    }
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-blue-600 text-xs font-semibold text-white"
                  >
                    {snapshot.mediaControl.playing ? (
                      <>
                        <Pause className="h-4 w-4" /> Pausar
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4" /> Reproduzir
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void onSendCommand({
                        action: 'MEDIA_CONTROL',
                        patch: { muted: !snapshot.mediaControl?.muted },
                      })
                    }
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-elevated text-xs font-semibold text-studio-body"
                  >
                    {snapshot.mediaControl.muted ? (
                      <>
                        <VolumeX className="h-4 w-4" /> Sem Som
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-4 w-4" /> Com Som
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void onSendCommand({
                        action: 'MEDIA_CONTROL',
                        patch: { restart: true, playing: true },
                      })
                    }
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-elevated text-xs font-semibold text-studio-body"
                  >
                    <RotateCcw className="h-4 w-4" /> Reiniciar
                  </button>
                </div>
              </div>
            )}

            {/* Direct Upload from Phone */}
            <div className="space-y-3 rounded-2xl border border-studio-border bg-studio-surface p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold text-studio-text">
                    <Upload className="h-4 w-4 text-blue-400" />
                    Enviar Mídia do Celular
                  </h3>
                  <p className="mt-0.5 text-xs text-studio-muted">
                    Fotos e vídeos enviados direto para a biblioteca do PC via Wi-Fi
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-studio-border bg-studio-bg p-1">
                <button
                  type="button"
                  disabled={uploadingMedia}
                  onClick={() => setUploadTarget('presentation')}
                  className={`min-h-[38px] rounded-lg px-2 text-xs font-semibold transition-colors ${
                    uploadTarget === 'presentation'
                      ? 'bg-blue-600 text-white'
                      : 'text-studio-muted hover:text-studio-text'
                  }`}
                >
                  Tela Cheia / Avisos
                </button>
                <button
                  type="button"
                  disabled={uploadingMedia}
                  onClick={() => setUploadTarget('background')}
                  className={`min-h-[38px] rounded-lg px-2 text-xs font-semibold transition-colors ${
                    uploadTarget === 'background'
                      ? 'bg-blue-600 text-white'
                      : 'text-studio-muted hover:text-studio-text'
                  }`}
                >
                  Fundo de Letra
                </button>
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-studio-border bg-studio-bg px-3 py-2.5 text-xs text-studio-body">
                <span>Projetar automaticamente após enviar</span>
                <input
                  type="checkbox"
                  checked={uploadAutoProject}
                  disabled={uploadingMedia}
                  onChange={(e) => setUploadAutoProject(e.target.checked)}
                  className="h-4 w-4 accent-blue-600"
                />
              </label>

              <input
                ref={uploadInputRef}
                type="file"
                accept="image/*,video/*"
                multiple
                className="hidden"
                onChange={(e) => void handleUploadFiles(e.target.files)}
              />

              <button
                type="button"
                disabled={uploadingMedia || !pin}
                onClick={() => uploadInputRef.current?.click()}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-50"
              >
                {uploadingMedia ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Enviando {uploadProgress}%...
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4" />
                    Selecionar Foto ou Vídeo
                  </>
                )}
              </button>

              {uploadingMedia && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-studio-muted">
                    <span className="truncate pr-2">{uploadFileLabel || 'Enviando...'}</span>
                    <span className="font-mono tabular-nums">{uploadProgress}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-studio-bg">
                    <div
                      className="h-full bg-blue-500 transition-all duration-150"
                      style={{ width: `${Math.max(4, uploadProgress)}%` }}
                    />
                  </div>
                </div>
              )}

              {uploadFeedback && (
                <div
                  className={`rounded-xl border px-3 py-2 text-xs ${
                    uploadFeedback.kind === 'success'
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                      : 'border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                  }`}
                >
                  {uploadFeedback.text}
                </div>
              )}
            </div>

            {/* Saved Presentation Media — Unified 2-column 16:9 Thumbnail Grid */}
            <div className="space-y-3 rounded-2xl border border-studio-border bg-studio-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-studio-body">
                  Mídias do Computador ({snapshot?.mediaItems.length ?? 0})
                </h3>
                <span className="text-[11px] text-studio-muted">Miniaturas ao vivo</span>
              </div>
              {!snapshot || snapshot.mediaItems.length === 0 ? (
                <div className="rounded-xl border border-dashed border-studio-border bg-studio-bg p-6 text-center text-xs text-studio-subtle">
                  Nenhuma mídia adicionada ainda. Envie pelo botão acima ou pela aba Mídia &amp; PIX no computador.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  {snapshot.mediaItems.map((m) => {
                    const isLive = snapshot.activeIds?.mediaId === m.id;
                    const isBg = snapshot.settings?.customMediaId === m.id;
                    const thumbUrl =
                      m.hasThumb && pin
                        ? `/api/remote/media-thumb/${encodeURIComponent(m.id)}?pin=${encodeURIComponent(pin)}`
                        : null;
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col overflow-hidden rounded-xl border transition-all ${
                          isLive
                            ? 'border-blue-500 ring-2 ring-blue-500/40'
                            : isBg
                              ? 'border-emerald-500 ring-1 ring-emerald-500/40'
                              : 'border-studio-border bg-studio-bg'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            void onSendCommand({ action: 'PROJECT_MEDIA', mediaId: m.id })
                          }
                          className="relative aspect-video w-full overflow-hidden bg-slate-950 text-left"
                        >
                          {thumbUrl ? (
                            <img
                              src={thumbUrl}
                              alt={m.name}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-slate-400">
                              {m.kind === 'video' ? (
                                <Film className="h-6 w-6 text-blue-400" />
                              ) : (
                                <ImageIcon className="h-6 w-6 text-blue-400" />
                              )}
                              <span className="text-[10px]">
                                {m.kind === 'video' ? 'Vídeo' : 'Imagem'}
                              </span>
                            </div>
                          )}
                          <div className="absolute left-1.5 top-1.5 flex items-center gap-1">
                            {isLive && (
                              <span className="rounded bg-blue-600 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white shadow">
                                No Ar
                              </span>
                            )}
                            {isBg && (
                              <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white shadow">
                                Fundo
                              </span>
                            )}
                          </div>
                          <span className="absolute bottom-1.5 right-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-white/90">
                            {m.kind === 'video' ? 'Vídeo' : 'Foto'}
                          </span>
                        </button>
                        <div className="flex flex-col gap-1.5 p-2">
                          <p className="truncate text-[11px] font-semibold text-studio-text">
                            {m.name}
                          </p>
                          <div className="grid grid-cols-2 gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                void onSendCommand({ action: 'PROJECT_MEDIA', mediaId: m.id })
                              }
                              className={`min-h-[30px] rounded-lg px-1.5 text-[10px] font-semibold transition-colors ${
                                isLive
                                  ? 'bg-blue-600 text-white'
                                  : 'bg-blue-600/90 text-white hover:bg-blue-500'
                              }`}
                            >
                              {isLive ? 'No Ar' : 'Projetar'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void onSendCommand({
                                  action: 'UPDATE_SETTINGS',
                                  patch: { customMediaId: isBg ? null : m.id },
                                })
                              }
                              className={`min-h-[30px] rounded-lg border px-1.5 text-[10px] font-semibold transition-colors ${
                                isBg
                                  ? 'border-emerald-500 bg-emerald-600/20 text-emerald-700 dark:text-emerald-200'
                                  : 'border-studio-border bg-studio-elevated text-studio-body hover:text-studio-text'
                              }`}
                            >
                              {isBg ? 'Tirar' : 'Fundo'}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            {/* Built-in Offline HD Photo Library — Project or Apply as Live Stage Background */}
            <div className="space-y-3 rounded-2xl border border-studio-border bg-studio-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-studio-body">
                  Fotos Realistas Offline ({STUDIO_BACKGROUND_ASSETS.length})
                </h3>
                <span className="text-[11px] text-studio-muted">Telão &amp; Fundo</span>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-studio-muted" />
                <input
                  type="text"
                  value={offlinePhotoQuery}
                  onChange={(e) => {
                    setOfflinePhotoQuery(e.target.value);
                    setOfflinePhotoVisibleCount(24);
                  }}
                  placeholder="Buscar foto pronta (palco, violão, bíblia...)"
                  className="h-10 w-full rounded-xl border border-studio-border bg-studio-bg pl-8 pr-8 text-xs text-studio-text placeholder:text-studio-muted outline-none focus:border-blue-500"
                />
                {offlinePhotoQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setOfflinePhotoQuery('');
                      setOfflinePhotoVisibleCount(24);
                    }}
                    aria-label="Limpar busca de fotos"
                    className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center text-studio-muted"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {(
                  [
                    { id: 'all', label: 'Todas' },
                    { id: 'adoracao', label: 'Palco' },
                    { id: 'natureza', label: 'Natureza' },
                    { id: 'biblia', label: 'Bíblia' },
                    { id: 'sacro', label: 'Ceia' },
                    { id: 'eventos', label: 'Eventos' },
                    { id: 'editorial', label: 'Editorial' },
                    { id: 'texturas', label: 'Texturas' },
                    { id: 'arquitetura', label: 'Arcos' },
                  ] as Array<{ id: 'all' | StudioAssetCategory; label: string }>
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setOfflinePhotoCat(cat.id);
                      setOfflinePhotoVisibleCount(24);
                    }}
                    className={`min-h-[36px] shrink-0 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap ${
                      offlinePhotoCat === cat.id
                        ? 'bg-blue-600 text-white'
                        : 'border border-studio-border bg-studio-bg text-studio-muted'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
              {(() => {
                const matchingPhotos = STUDIO_BACKGROUND_ASSETS.filter((asset) => {
                  if (offlinePhotoCat !== 'all' && asset.category !== offlinePhotoCat) return false;
                  const q = offlinePhotoQuery
                    .trim()
                    .toLowerCase()
                    .normalize('NFD')
                    .replace(/[\u0300-\u036f]/g, '');
                  if (!q) return true;
                  const hay = `${asset.name} ${asset.tags.join(' ')} ${STUDIO_ASSET_CATEGORY_LABELS[asset.category]}`
                    .toLowerCase()
                    .normalize('NFD')
                    .replace(/[\u0300-\u036f]/g, '');
                  return hay.includes(q);
                });
                const remainingPhotos = Math.max(0, matchingPhotos.length - offlinePhotoVisibleCount);
                return (
                  <>
                    <div className="grid grid-cols-2 gap-2.5">
                      {matchingPhotos.slice(0, offlinePhotoVisibleCount).map((asset) => {
                        const isLive = snapshot?.activeIds?.mediaId === asset.mediaId;
                        const isBg = snapshot?.settings?.customMediaId === asset.mediaId;
                        return (
                          <div
                            key={asset.id}
                            className={`flex flex-col overflow-hidden rounded-xl border transition-all ${
                              isLive
                                ? 'border-blue-500 ring-2 ring-blue-500/40'
                                : isBg
                                  ? 'border-emerald-500 ring-1 ring-emerald-500/40'
                                  : 'border-studio-border bg-studio-bg'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                void onSendCommand({ action: 'PROJECT_MEDIA', mediaId: asset.mediaId })
                              }
                              className="relative aspect-video w-full overflow-hidden bg-slate-950 text-left"
                            >
                              <img
                                src={asset.url}
                                alt={asset.name}
                                loading="lazy"
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                                style={{
                                  filter: asset.photoFilter,
                                  objectPosition: asset.objectPosition,
                                }}
                              />
                              <div className="absolute left-1.5 top-1.5 flex items-center gap-1">
                                {isLive && (
                                  <span className="rounded bg-blue-600 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white shadow">
                                    No Ar
                                  </span>
                                )}
                                {isBg && (
                                  <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white shadow">
                                    Fundo
                                  </span>
                                )}
                              </div>
                            </button>
                            <div className="flex flex-col gap-1.5 p-2">
                              <p className="truncate text-[11px] font-semibold text-studio-text">
                                {asset.name}
                              </p>
                              <div className="grid grid-cols-2 gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void onSendCommand({
                                      action: 'PROJECT_MEDIA',
                                      mediaId: asset.mediaId,
                                    })
                                  }
                                  className={`min-h-[34px] rounded-lg px-1.5 text-[10px] font-semibold transition-colors ${
                                    isLive
                                      ? 'bg-blue-600 text-white'
                                      : 'bg-blue-600/90 text-white hover:bg-blue-500'
                                  }`}
                                >
                                  {isLive ? 'No Ar' : 'Projetar'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void onSendCommand({
                                      action: 'UPDATE_SETTINGS',
                                      patch: { customMediaId: isBg ? null : asset.mediaId },
                                    })
                                  }
                                  className={`min-h-[34px] rounded-lg border px-1.5 text-[10px] font-semibold transition-colors ${
                                    isBg
                                      ? 'border-emerald-500 bg-emerald-600/20 text-emerald-700 dark:text-emerald-200'
                                      : 'border-studio-border bg-studio-elevated text-studio-body hover:text-studio-text'
                                  }`}
                                >
                                  {isBg ? 'Tirar' : 'Fundo'}
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    {remainingPhotos > 0 && (
                      <button
                        type="button"
                        onClick={() => setOfflinePhotoVisibleCount((c) => c + 24)}
                        className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-studio-border bg-studio-bg text-xs font-semibold text-studio-text tabular-nums"
                      >
                        Carregar mais fotos (+{Math.min(24, remainingPhotos)} de {remainingPhotos})
                      </button>
                    )}
                  </>
                );
              })()}
            </div>
          </>
        )}

        {section === 'visual' && settings && (
          <>
            {/* Font Scale & Overlay Adjustments */}
            <div className="space-y-4 rounded-2xl border border-studio-border bg-studio-surface p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-studio-text">Tamanho da Letra</h3>
                  <p className="font-mono text-xs text-studio-muted tabular-nums">
                    {Math.round(settings.fontScale * 100)}%
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Diminuir fonte"
                    onClick={() =>
                      void onSendCommand({
                        action: 'UPDATE_SETTINGS',
                        patch: {
                          fontScale: Math.max(0.8, Number((settings.fontScale - 0.05).toFixed(2))),
                        },
                      })
                    }
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-studio-border bg-studio-elevated text-studio-text"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Aumentar fonte"
                    onClick={() =>
                      void onSendCommand({
                        action: 'UPDATE_SETTINGS',
                        patch: {
                          fontScale: Math.min(1.3, Number((settings.fontScale + 0.05).toFixed(2))),
                        },
                      })
                    }
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-studio-border bg-studio-elevated text-studio-text"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Position */}
              <div>
                <div className="mb-1.5 text-xs font-medium text-studio-body">Posição do Texto</div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'top', label: 'Topo' },
                      { id: 'center', label: 'Centro' },
                      { id: 'bottom', label: 'Base' },
                    ] as { id: LyricVerticalPosition; label: string }[]
                  ).map((pos) => (
                    <button
                      key={pos.id}
                      type="button"
                      onClick={() =>
                        void onSendCommand({
                          action: 'UPDATE_SETTINGS',
                          patch: { verticalPosition: pos.id },
                        })
                      }
                      className={`min-h-[44px] rounded-xl border text-xs font-semibold ${
                        settings.verticalPosition === pos.id
                          ? 'border-blue-500 bg-blue-600 text-white'
                          : 'border-studio-border bg-studio-elevated text-studio-body'
                      }`}
                    >
                      {pos.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Typography */}
              <div>
                <div className="mb-1.5 text-xs font-medium text-studio-body">Estilo Tipográfico</div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'editorial', label: 'Editorial' },
                      { id: 'editorial-pulse', label: 'Pulsante' },
                      { id: 'editorial-pulse-free', label: 'Pulsante Livre' },
                      { id: 'minimal', label: 'Minimal' },
                      { id: 'cinema', label: 'Cinema' },
                      { id: 'bold', label: 'Impacto' },
                      { id: 'classic', label: 'Clássico' },
                      { id: 'highlight', label: 'Destaque' },
                    ] as { id: TypographyStyle; label: string }[]
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() =>
                        void onSendCommand({
                          action: 'UPDATE_SETTINGS',
                          patch: { typographyStyle: t.id },
                        })
                      }
                      className={`min-h-[44px] rounded-xl border text-xs font-semibold ${
                        settings.typographyStyle === t.id
                          ? 'border-blue-500 bg-blue-600 text-white'
                          : 'border-studio-border bg-studio-elevated text-studio-body'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Logo Watermark Toggle */}
              <div className="flex items-center justify-between border-t border-studio-border-subtle pt-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-studio-body">
                  <Tv className="h-3.5 w-3.5 text-blue-400" />
                  Marca d&apos;Água do Logo
                </span>
                <button
                  type="button"
                  onClick={() =>
                    void onSendCommand({
                      action: 'UPDATE_SETTINGS',
                      patch: { logoWatermark: !settings.logoWatermark },
                    })
                  }
                  className={`min-h-[40px] rounded-xl border px-3.5 text-xs font-semibold ${
                    settings.logoWatermark
                      ? 'border-blue-500 bg-blue-600 text-white'
                      : 'border-studio-border bg-studio-elevated text-studio-muted'
                  }`}
                >
                  {settings.logoWatermark ? 'Ativada' : 'Desativada'}
                </button>
              </div>
            </div>

            {/* Theme Presets — Visual Preview Gallery */}
            <div className="space-y-3 rounded-2xl border border-studio-border bg-studio-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-studio-text">
                  Vídeos &amp; Loops ao Vivo (60fps)
                </h3>
                <span className="text-[11px] text-studio-muted tabular-nums">
                  {
                    THEME_PRESETS.filter((t) =>
                      matchesThemeFilterAndSearch(t, {
                        filter: themeFilter,
                        topic: themeTopic,
                        query: themeQuery,
                      })
                    ).length
                  }{' '}
                  loops
                </span>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-studio-muted" />
                <input
                  type="text"
                  value={themeQuery}
                  onChange={(e) => {
                    setThemeQuery(e.target.value);
                    setThemeVisibleCount(24);
                  }}
                  placeholder="Buscar loop por tema (ex: violão, cachoeira, bíblia...)"
                  className="h-10 w-full rounded-xl border border-studio-border bg-studio-bg pl-8 pr-8 text-xs text-studio-text placeholder:text-studio-muted outline-none focus:border-blue-500"
                />
                {themeQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setThemeQuery('');
                      setThemeVisibleCount(24);
                    }}
                    aria-label="Limpar busca de temas"
                    className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center text-studio-muted"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-studio-border bg-studio-bg p-1">
                <button
                  type="button"
                  onClick={() => {
                    setThemeTarget('worship');
                    if (themeFilter === 'bible') setThemeFilter('all');
                    setThemeVisibleCount(24);
                  }}
                  className={`h-9 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    themeTarget === 'worship'
                      ? 'bg-blue-600 text-white'
                      : 'text-studio-muted hover:text-studio-text'
                  }`}
                >
                  Músicas &amp; Culto
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setThemeTarget('bible');
                    setThemeFilter('bible');
                    setThemeVisibleCount(24);
                  }}
                  className={`h-9 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    themeTarget === 'bible'
                      ? 'bg-blue-600 text-white'
                      : 'text-studio-muted hover:text-studio-text'
                  }`}
                >
                  Bíblia Sagrada
                </button>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {THEME_TOPIC_LABELS.map((item) => {
                  const active = themeTopic === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setThemeTopic(item.id);
                        setThemeVisibleCount(24);
                      }}
                      className={`h-9 shrink-0 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-blue-600/15 border border-blue-500 text-blue-600 dark:text-blue-300'
                          : 'border border-studio-border bg-studio-bg text-studio-muted'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {BACKGROUND_EFFECT_LABELS.map((item) => {
                  const active = themeFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setThemeFilter(item.id);
                        setThemeVisibleCount(24);
                      }}
                      className={`h-8 shrink-0 rounded-lg px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-blue-600 text-white'
                          : 'border border-studio-border bg-studio-bg text-studio-muted'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
              {(() => {
                const matchingThemes = THEME_PRESETS.filter((t) =>
                  matchesThemeFilterAndSearch(t, {
                    filter: themeFilter,
                    topic: themeTopic,
                    query: themeQuery,
                  })
                );
                const remainingThemes = Math.max(0, matchingThemes.length - themeVisibleCount);
                return (
                  <>
                    <div className="grid grid-cols-2 gap-2.5">
                      {matchingThemes.slice(0, themeVisibleCount).map((theme) => {
                        const isBibleTarget = themeTarget === 'bible';
                        const active = isBibleTarget
                          ? (settings.bibleThemeId || DEFAULT_BIBLE_THEME_ID) === theme.id &&
                            !settings.bibleCustomMediaId
                          : settings.themeId === theme.id && !settings.customMediaId;
                        return (
                          <button
                            key={theme.id}
                            type="button"
                            onClick={() =>
                              void onSendCommand({
                                action: 'UPDATE_SETTINGS',
                                patch: isBibleTarget
                                  ? { bibleThemeId: theme.id, bibleCustomMediaId: null }
                                  : { themeId: theme.id, customMediaId: null },
                              })
                            }
                            className={`group overflow-hidden rounded-xl border text-left transition-all ${
                              active
                                ? 'border-blue-500 ring-2 ring-blue-500/40'
                                : 'border-studio-border bg-studio-bg hover:border-blue-500/40'
                            }`}
                          >
                            <div
                              className="relative flex aspect-video w-full items-center justify-center overflow-hidden p-2"
                              style={{
                                background: `radial-gradient(circle at 32% 35%, ${theme.glowColor}88 0%, ${theme.midColor}cc 48%, ${theme.baseColor} 100%)`,
                              }}
                            >
                              <ThemePresetArtwork preset={theme} idSuffix="remote" />
                              {isBibleTarget || theme.collection === 'bible' ? (
                                <div className="relative z-10 px-1 text-center leading-snug">
                                  <div className="font-editorial-serif text-[10px] font-medium text-white/95 drop-shadow">
                                    “Lâmpada para os meus pés...”
                                  </div>
                                  <div className="mt-0.5 font-display-sans text-[8px] font-bold uppercase tracking-[0.14em] text-amber-200/85">
                                    SL 119:105
                                  </div>
                                </div>
                              ) : (
                                <div className="relative z-10 text-center leading-tight">
                                  <div className="font-display-sans text-[8px] font-extrabold uppercase tracking-[0.14em] text-white/90">
                                    ELE ENTROU
                                  </div>
                                  <div className="font-editorial-serif text-sm italic font-bold text-white drop-shadow">
                                    em casa
                                  </div>
                                </div>
                              )}
                              {active && (
                                <span className="absolute right-1.5 top-1.5 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-blue-500 text-white shadow">
                                  <Check className="h-3 w-3" />
                                </span>
                              )}
                            </div>
                            <div className="flex items-center justify-between gap-1 bg-studio-panel px-2.5 py-2">
                              <span className="min-w-0 truncate text-xs font-semibold text-studio-text">
                                {theme.name}
                              </span>
                              <span className="shrink-0 text-[10px] text-studio-muted">
                                {EFFECT_SHORT_NAME[theme.effect]}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    {remainingThemes > 0 && (
                      <button
                        type="button"
                        onClick={() => setThemeVisibleCount((c) => c + 24)}
                        className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-studio-border bg-studio-bg text-xs font-semibold text-studio-text tabular-nums"
                      >
                        Carregar mais loops (+{Math.min(24, remainingThemes)} de {remainingThemes})
                      </button>
                    )}
                  </>
                );
              })()}
            </div>
            {/* DMX Stage Lighting (only exposed when Advanced Mode is active) */}
            {snapshot?.dmx && (
              <div className="space-y-3 rounded-2xl border border-studio-border bg-studio-surface p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold text-studio-text">
                    <Lightbulb className="h-4 w-4 text-blue-400" />
                    Iluminação DMX do Palco
                  </h3>
                  <button
                    type="button"
                    onClick={() => void onSendCommand({ action: 'DMX_TOGGLE_BLACKOUT' })}
                    className={`min-h-[38px] rounded-xl border px-3 text-xs font-semibold transition-colors ${
                      snapshot.dmx.blackout
                        ? 'border-rose-500 bg-rose-600 text-white'
                        : 'border-studio-border bg-studio-elevated text-studio-body'
                    }`}
                  >
                    {snapshot.dmx.blackout ? 'Blackout ATIVO' : 'Blackout Luzes'}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {snapshot.dmx.scenes.map((sc) => {
                    const active = snapshot.dmx?.activeSceneId === sc.id && !snapshot.dmx?.blackout;
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() =>
                          void onSendCommand({ action: 'DMX_TRIGGER_SCENE', sceneId: sc.id })
                        }
                        className={`flex min-h-[46px] items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                          active
                            ? 'border-blue-500 bg-blue-600/20 text-white'
                            : 'border-studio-border bg-studio-bg text-studio-body'
                        }`}
                      >
                        <span
                          className="h-3 w-3 shrink-0 rounded-full"
                          style={{ backgroundColor: sc.accentHex }}
                        />
                        <span className="truncate">{sc.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
