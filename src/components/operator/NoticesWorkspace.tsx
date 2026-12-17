import { useState } from 'react';
import {
  Bell,
  Clock,
  Megaphone,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Send,
  Trash2,
  Tv,
  X,
} from 'lucide-react';
import type { LiveOutputState, NoticeCategory, NoticeItem } from '../../types/worship';

interface NoticesWorkspaceProps {
  notices: NoticeItem[];
  liveState: LiveOutputState;
  onSaveNotice: (notice: NoticeItem) => void;
  onDeleteNotice: (id: string) => void;
  onToggleLowerThird: (notice: { title: string; body: string; category: NoticeCategory } | null) => void;
  onProjectFullNotice: (notice: NoticeItem) => void;
  onUpdateCountdown: (patch: {
    active?: boolean;
    running?: boolean;
    headline?: string;
    subtext?: string;
    durationSeconds?: number;
    remainingSeconds?: number;
    targetTimestamp?: number | null;
  }) => void;
  onSendStageAlert: (message: string | null) => void;
}

const CATEGORIES: { id: NoticeCategory; label: string }[] = [
  { id: 'geral', label: 'Geral' },
  { id: 'estacionamento', label: 'Estacionamento' },
  { id: 'oferta', label: 'Oferta / PIX' },
  { id: 'agenda', label: 'Agenda' },
];

const QUICK_STAGE_ALERTS = [
  'Repetir o refrão',
  'Baixar dinâmica / instrumental suave',
  'Pastor subindo ao palco',
  'Última música do louvor',
  'Atenção ao tempo do culto',
];

const COUNTDOWN_PRESETS = [
  { label: '5 min', seconds: 300 },
  { label: '10 min', seconds: 600 },
  { label: '15 min', seconds: 900 },
  { label: '30 min', seconds: 1800 },
];

export function NoticesWorkspace({
  notices,
  liveState,
  onSaveNotice,
  onDeleteNotice,
  onToggleLowerThird,
  onProjectFullNotice,
  onUpdateCountdown,
  onSendStageAlert,
}: NoticesWorkspaceProps) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<NoticeCategory>('geral');

  const [customMinutes, setCustomMinutes] = useState('10');
  const [stageMessage, setStageMessage] = useState('');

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
    const base =
      liveState.countdown.remainingSeconds > 0
        ? liveState.countdown.remainingSeconds
        : liveState.countdown.durationSeconds;
    onUpdateCountdown({
      active: true,
      running: true,
      remainingSeconds: base,
      targetTimestamp: Date.now() + base * 1000,
    });
  };

  const handlePauseCountdown = () => {
    const remaining =
      liveState.countdown.running && liveState.countdown.targetTimestamp
        ? Math.max(0, Math.ceil((liveState.countdown.targetTimestamp - Date.now()) / 1000))
        : liveState.countdown.remainingSeconds;
    onUpdateCountdown({
      running: false,
      remainingSeconds: remaining,
      targetTimestamp: null,
    });
  };

  const handleSetCountdownSeconds = (secs: number) => {
    onUpdateCountdown({
      durationSeconds: secs,
      remainingSeconds: secs,
      running: false,
      targetTimestamp: null,
    });
  };

  return (
    <div className="h-full min-h-0 flex-1 overflow-y-auto bg-[#090C10] p-6">
      <div className="mx-auto grid max-w-5xl grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Real-Time Notices (Lower-Third & Full-Screen) */}
        <div className="space-y-5 lg:col-span-7">
          <div className="rounded-xl border border-[#222B36] bg-[#11161D] p-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-white">Avisos ao Vivo</h2>
                <p className="mt-0.5 text-xs text-[#8A96A6]">
                  Dispare em faixa inferior (Lower-Third) sobre a música ou em tela cheia.
                </p>
              </div>
              {liveState.lowerThird.active && (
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

            {/* New Notice Form */}
            <form onSubmit={handleCreateNotice} className="mt-4 space-y-3 border-t border-[#1E2733] pt-4">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Título curto (ex: Estacionamento / Chave PIX)"
                  className="h-9 rounded-lg border border-[#222B36] bg-[#090C10] px-3 text-xs text-white placeholder-[#64748B] focus:border-emerald-500 focus:outline-none sm:col-span-7"
                />
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as NoticeCategory)}
                  className="h-9 rounded-lg border border-[#222B36] bg-[#090C10] px-3 text-xs text-white focus:border-emerald-500 focus:outline-none sm:col-span-5"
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
                  className="h-9 flex-1 rounded-lg border border-[#222B36] bg-[#090C10] px-3 text-xs text-white placeholder-[#64748B] focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="submit"
                  className="flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Salvar
                </button>
              </div>
            </form>

            {/* Saved Notices List */}
            <div className="mt-4 divide-y divide-[#1D2530] border-t border-[#1E2733]">
              {notices.map((notice) => {
                const isLowerActive =
                  liveState.lowerThird.active &&
                  liveState.lowerThird.title === notice.title &&
                  liveState.lowerThird.body === notice.body;
                const isFullActive =
                  liveState.content.kind === 'notice' &&
                  liveState.content.noticeId === notice.id &&
                  !liveState.logoMode &&
                  !liveState.countdown.active;

                return (
                  <div key={notice.id} className="py-3.5 first:pt-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-sm font-semibold text-white">
                          <span className="truncate">{notice.title}</span>
                          <span className="text-xs font-normal text-[#8A96A6]">
                            · {CATEGORIES.find((c) => c.id === notice.category)?.label}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#A3B1C2]">
                          {notice.body}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteNotice(notice.id)}
                        title="Excluir aviso"
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[#64748B] hover:bg-[#171E27] hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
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
                                }
                          )
                        }
                        className={`flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-medium transition-colors ${
                          isLowerActive
                            ? 'bg-amber-600 text-white hover:bg-amber-500'
                            : 'border border-[#222B36] bg-[#171E27] text-[#E2E8F0] hover:bg-[#1F2937]'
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
                            ? 'bg-emerald-600 text-white'
                            : 'border border-[#222B36] bg-[#171E27] text-[#E2E8F0] hover:bg-[#1F2937]'
                        }`}
                      >
                        <Tv className="h-3.5 w-3.5" />
                        {isFullActive ? 'Tela Cheia (No Ar)' : 'Tela Cheia'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Countdown & Stage Private Alert */}
        <div className="space-y-5 lg:col-span-5">
          {/* Countdown Panel */}
          <div className="rounded-xl border border-[#222B36] bg-[#11161D] p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-emerald-400" />
                <h2 className="text-base font-semibold text-white">Contagem Regressiva</h2>
              </div>
              <button
                type="button"
                onClick={() => onUpdateCountdown({ active: !liveState.countdown.active })}
                className={`h-8 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${
                  liveState.countdown.active
                    ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                    : 'border border-[#222B36] bg-[#171E27] text-[#CBD5E1] hover:text-white'
                }`}
              >
                {liveState.countdown.active ? 'No Projetor' : 'Projetar'}
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs text-[#8A96A6]">Título na tela</label>
                <input
                  type="text"
                  value={liveState.countdown.headline}
                  onChange={(e) => onUpdateCountdown({ headline: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#222B36] bg-[#090C10] px-3 text-xs text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#8A96A6]">Subtítulo (itálico)</label>
                <input
                  type="text"
                  value={liveState.countdown.subtext}
                  onChange={(e) => onUpdateCountdown({ subtext: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#222B36] bg-[#090C10] px-3 text-xs text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs text-[#8A96A6]">Duração rápida</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {COUNTDOWN_PRESETS.map((p) => (
                    <button
                      key={p.seconds}
                      type="button"
                      onClick={() => handleSetCountdownSeconds(p.seconds)}
                      className={`h-8 rounded-lg font-mono text-xs tabular-nums transition-colors ${
                        liveState.countdown.durationSeconds === p.seconds
                          ? 'bg-[#1F2A38] font-semibold text-emerald-300 border border-emerald-500/40'
                          : 'border border-[#222B36] bg-[#090C10] text-[#CBD5E1] hover:bg-[#171E27]'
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
                  className="h-9 w-24 rounded-lg border border-[#222B36] bg-[#090C10] px-3 font-mono text-xs text-white tabular-nums focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const mins = Math.max(1, Math.min(180, Number(customMinutes) || 5));
                    handleSetCountdownSeconds(mins * 60);
                  }}
                  className="h-9 rounded-lg border border-[#222B36] bg-[#171E27] px-3 text-xs font-medium text-[#E2E8F0] hover:bg-[#1F2937]"
                >
                  Definir minutos
                </button>
              </div>

              <div className="flex items-center gap-2 pt-1">
                {liveState.countdown.running ? (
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
                    className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Iniciar e Projetar
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleSetCountdownSeconds(liveState.countdown.durationSeconds)}
                  title="Reiniciar tempo"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#222B36] bg-[#171E27] text-[#CBD5E1] hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Private Stage Alert Panel (Band / Worship Leader only) */}
          <div className="rounded-xl border border-[#222B36] bg-[#11161D] p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-amber-400" />
                <h2 className="text-base font-semibold text-white">Alerta para o Palco</h2>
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
            <p className="mt-1 text-xs text-[#8A96A6]">
              Aparece somente na Tela de Retorno do Palco (nunca vai para o projetor da igreja).
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!stageMessage.trim()) return;
                onSendStageAlert(stageMessage.trim());
                setStageMessage('');
              }}
              className="mt-3.5 flex gap-2"
            >
              <input
                type="text"
                value={stageMessage}
                onChange={(e) => setStageMessage(e.target.value)}
                placeholder="Digite uma instrução para a banda..."
                className="h-9 flex-1 rounded-lg border border-[#222B36] bg-[#090C10] px-3 text-xs text-white placeholder-[#64748B] focus:border-amber-500 focus:outline-none"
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
              {QUICK_STAGE_ALERTS.map((msg) => (
                <button
                  key={msg}
                  type="button"
                  onClick={() => onSendStageAlert(msg)}
                  className="rounded-md border border-[#222B36] bg-[#090C10] px-2.5 py-1.5 text-xs text-[#CBD5E1] transition-colors hover:border-amber-500/50 hover:text-amber-300"
                >
                  {msg}
                </button>
              ))}
            </div>

            {liveState.stageAlert?.active && (
              <div className="mt-3.5 rounded-lg border border-amber-500/40 bg-amber-500/12 px-3.5 py-2.5 text-xs text-amber-200">
                <span className="font-semibold">Ativo no palco:</span> {liveState.stageAlert.message}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
