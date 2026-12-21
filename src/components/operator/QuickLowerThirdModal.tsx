import { useEffect, useState } from 'react';
import { Baby, Car, Megaphone, Send, X } from 'lucide-react';
import type { LiveOutputState, NoticeCategory, NoticeItem } from '../../types/worship';

type QuickTab = 'nursery' | 'vehicle' | 'custom' | 'saved';

interface QuickLowerThirdModalProps {
  open: boolean;
  liveState: LiveOutputState;
  notices: NoticeItem[];
  onClose: () => void;
  onActivateLowerThird: (payload: {
    title: string;
    body: string;
    category: NoticeCategory;
    durationSeconds?: number;
  }) => void;
  onClearLowerThird: () => void;
}

const NURSERY_ROOMS = ['Berçário', 'Infantil 1', 'Infantil 2', 'Recepção'];
const AUTO_HIDE_OPTIONS = [
  { label: 'Manual', seconds: 0 },
  { label: '20s', seconds: 20 },
  { label: '40s', seconds: 40 },
  { label: '60s', seconds: 60 },
];

export function QuickLowerThirdModal({
  open,
  liveState,
  notices,
  onClose,
  onActivateLowerThird,
  onClearLowerThird,
}: QuickLowerThirdModalProps) {
  const [tab, setTab] = useState<QuickTab>('nursery');
  const [childName, setChildName] = useState('');
  const [roomName, setRoomName] = useState('Berçário');
  const [plate, setPlate] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [customTitle, setCustomTitle] = useState('Aviso Importante');
  const [customBody, setCustomBody] = useState('');
  const [durationSeconds, setDurationSeconds] = useState(40);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (tab === 'nursery') {
      const cleanChild = childName.trim();
      if (!cleanChild) return;
      onActivateLowerThird({
        title: `Chamado · ${roomName}`,
        body: `Pais ou responsáveis de ${cleanChild}, favor comparecer ao ${roomName}.`,
        category: 'geral',
        durationSeconds: durationSeconds > 0 ? durationSeconds : undefined,
      });
      setChildName('');
      onClose();
      return;
    }

    if (tab === 'vehicle') {
      const cleanPlate = plate.trim().toUpperCase();
      if (!cleanPlate) return;
      const modelLabel = vehicleModel.trim() ? `${vehicleModel.trim()} · ` : '';
      onActivateLowerThird({
        title: 'Estacionamento',
        body: `Solicitamos ao proprietário do veículo ${modelLabel}Placa ${cleanPlate} verificar seu carro.`,
        category: 'estacionamento',
        durationSeconds: durationSeconds > 0 ? durationSeconds : undefined,
      });
      setPlate('');
      setVehicleModel('');
      onClose();
      return;
    }

    if (tab === 'custom') {
      if (!customBody.trim() && !customTitle.trim()) return;
      onActivateLowerThird({
        title: customTitle.trim() || 'Aviso',
        body: customBody.trim(),
        category: 'geral',
        durationSeconds: durationSeconds > 0 ? durationSeconds : undefined,
      });
      setCustomBody('');
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Chamado rápido no rodapé"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-y-auto rounded-xl border border-studio-border bg-studio-panel shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-studio-border px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500/20 text-amber-400">
              <Megaphone className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-studio-text">Chamado Rápido no Rodapé</h2>
              <p className="text-xs text-studio-muted">
                Exibe uma faixa discreta no telão sem tirar a letra ou o versículo do ar.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar chamado rápido"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-studio-muted hover:bg-studio-elevated hover:text-studio-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="border-b border-studio-border px-6 py-3">
          <div className="grid grid-cols-4 gap-1 rounded-lg bg-studio-bg p-1">
            <button
              type="button"
              onClick={() => setTab('nursery')}
              className={`flex h-8 items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'nursery' ? 'bg-studio-elevated text-studio-text' : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              <Baby className="h-3.5 w-3.5 text-amber-400" />
              Berçário
            </button>
            <button
              type="button"
              onClick={() => setTab('vehicle')}
              className={`flex h-8 items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'vehicle' ? 'bg-studio-elevated text-studio-text' : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              <Car className="h-3.5 w-3.5 text-amber-400" />
              Placa
            </button>
            <button
              type="button"
              onClick={() => setTab('custom')}
              className={`flex h-8 items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'custom' ? 'bg-studio-elevated text-studio-text' : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              Livre
            </button>
            <button
              type="button"
              onClick={() => setTab('saved')}
              className={`flex h-8 items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'saved' ? 'bg-studio-elevated text-studio-text' : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              Salvos ({notices.length})
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {tab === 'nursery' && (
            <>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-studio-body">
                  Nome da criança ou responsável
                </label>
                <input
                  type="text"
                  autoFocus
                  value={childName}
                  onChange={(e) => setChildName(e.target.value)}
                  placeholder="Ex: Lucas Mendes"
                  className="h-10 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-sm text-studio-text placeholder-studio-subtle focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-studio-body">
                  Sala de atendimento
                </label>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {NURSERY_ROOMS.map((room) => (
                    <button
                      key={room}
                      type="button"
                      onClick={() => setRoomName(room)}
                      className={`h-8 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                        roomName === room
                          ? 'border-amber-500/70 bg-amber-500/15 text-amber-900 dark:text-amber-200'
                          : 'border-studio-border bg-studio-bg text-studio-body hover:bg-studio-elevated'
                      }`}
                    >
                      {room}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'vehicle' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-studio-body">
                  Placa do veículo
                </label>
                <input
                  type="text"
                  autoFocus
                  value={plate}
                  onChange={(e) => setPlate(e.target.value.toUpperCase())}
                  placeholder="ABC-1234"
                  className="h-10 w-full rounded-lg border border-studio-border bg-studio-bg px-3 font-mono text-sm uppercase text-studio-text placeholder-studio-subtle focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-studio-body">
                  Modelo e cor (opcional)
                </label>
                <input
                  type="text"
                  value={vehicleModel}
                  onChange={(e) => setVehicleModel(e.target.value)}
                  placeholder="Ex: Onix Prata"
                  className="h-10 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-sm text-studio-text placeholder-studio-subtle focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          {tab === 'custom' && (
            <div className="space-y-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-studio-body">Título curto</label>
                <input
                  type="text"
                  autoFocus
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="Ex: Aviso Importante"
                  className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-sm text-studio-text placeholder-studio-subtle focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-studio-body">Mensagem</label>
                <input
                  type="text"
                  value={customBody}
                  onChange={(e) => setCustomBody(e.target.value)}
                  placeholder="Digite o comunicado para exibir no rodapé..."
                  className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-sm text-studio-text placeholder-studio-subtle focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          {tab === 'saved' && (
            <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
              {notices.length === 0 ? (
                <div className="py-6 text-center text-xs text-studio-subtle">
                  Nenhum aviso salvo na aba Avisos & Palco.
                </div>
              ) : (
                notices.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      onActivateLowerThird({
                        title: n.title,
                        body: n.body,
                        category: n.category,
                        durationSeconds: durationSeconds > 0 ? durationSeconds : undefined,
                      });
                      onClose();
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-lg border border-studio-border bg-studio-surface px-3.5 py-2.5 text-left transition-colors hover:border-amber-500/60 hover:bg-studio-elevated"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-studio-text">{n.title}</div>
                      <div className="truncate text-xs text-studio-muted">{n.body}</div>
                    </div>
                    <span className="shrink-0 text-xs font-semibold text-amber-700 dark:text-amber-300">Projetar</span>
                  </button>
                ))
              )}
            </div>
          )}

          {/* Auto-Hide Duration Selector */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-studio-border-subtle pt-4">
            <div className="flex items-center gap-2 text-xs text-studio-muted">
              <span>Ocultar automático:</span>
              <div className="flex items-center gap-1 rounded-lg bg-studio-bg p-1">
                {AUTO_HIDE_OPTIONS.map((opt) => (
                  <button
                    key={opt.seconds}
                    type="button"
                    onClick={() => setDurationSeconds(opt.seconds)}
                    className={`h-7 rounded-md px-2.5 font-mono text-xs tabular-nums transition-colors ${
                      durationSeconds === opt.seconds
                        ? 'bg-studio-elevated font-semibold text-amber-700 dark:text-amber-300'
                        : 'text-studio-muted hover:text-studio-text'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {liveState.lowerThird.active && (
                <button
                  type="button"
                  onClick={() => {
                    onClearLowerThird();
                    onClose();
                  }}
                  className="h-9 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 text-xs font-semibold text-rose-800 dark:text-rose-200 hover:bg-rose-500/25"
                >
                  Encerrar Faixa
                </button>
              )}
              {tab !== 'saved' && (
                <button
                  type="submit"
                  className="flex h-9 items-center gap-1.5 rounded-lg bg-amber-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-amber-500"
                >
                  <Send className="h-3.5 w-3.5" />
                  Exibir no Rodapé
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
