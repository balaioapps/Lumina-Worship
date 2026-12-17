import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eraser,
  EyeOff,
  KeyRound,
  RefreshCw,
  Sparkles,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { RemoteCommand, RemoteSnapshot } from '../../types/worship';

export function MobileRemoteScreen() {
  const initialPin = new URLSearchParams(window.location.search).get('pin') || '';
  const [pin, setPin] = useState(initialPin);
  const [pinInput, setPinInput] = useState(initialPin);
  const [pinError, setPinError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [snapshot, setSnapshot] = useState<RemoteSnapshot | null>(null);
  const [sending, setSending] = useState(false);

  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    document.title = 'Controle Remoto — Lumina Worship';
  }, []);

  const connectStream = useCallback((activePin: string) => {
    if (esRef.current) {
      esRef.current.close();
      esRef.current = null;
    }
    if (activePin.length < 4) return;

    const es = new EventSource(
      `/api/remote/events?role=remote&pin=${encodeURIComponent(activePin)}`
    );
    esRef.current = es;

    es.onopen = () => {
      setConnected(true);
      setPinError(null);
    };

    es.addEventListener('snapshot', (ev: MessageEvent) => {
      try {
        const data = JSON.parse(ev.data) as RemoteSnapshot | null;
        if (data) setSnapshot(data);
        setConnected(true);
        setPinError(null);
      } catch {
        // ignore malformed event
      }
    });

    es.addEventListener('auth_error', () => {
      setConnected(false);
      setPinError('PIN inválido ou expirado. Escaneie o QR Code novamente.');
      es.close();
    });

    es.onerror = () => {
      setConnected(false);
    };
  }, []);

  useEffect(() => {
    if (pin.length >= 4) {
      connectStream(pin);
    }
    return () => {
      esRef.current?.close();
      esRef.current = null;
    };
  }, [pin, connectStream]);

  const sendCommand = async (command: RemoteCommand) => {
    if (!pin || sending) return;
    setSending(true);
    try {
      const resp = await fetch('/api/remote/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin, command }),
      });
      if (resp.status === 401) {
        setPinError('PIN inválido. Confira o código na tela do operador.');
        setConnected(false);
      }
    } catch {
      setConnected(false);
    } finally {
      window.setTimeout(() => setSending(false), 90);
    }
  };

  // PIN entry gate when opened manually without QR Code PIN
  if (!pin || pinError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#090C10] px-6 text-[#F3F6FA]">
        <div className="w-full max-w-sm rounded-2xl border border-[#222B36] bg-[#11161D] p-6">
          <div className="flex items-center gap-2.5 text-emerald-400">
            <KeyRound className="h-5 w-5" />
            <span className="text-sm font-semibold">Conectar Controle Remoto</span>
          </div>
          <h1 className="mt-2 text-lg font-bold text-white">Lumina Worship</h1>
          <p className="mt-1 text-xs leading-relaxed text-[#8A96A6]">
            Digite o PIN de 4 dígitos exibido na janela “Controle Remoto” do operador ou escaneie o QR Code.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean = pinInput.trim();
              if (clean.length < 4) {
                setPinError('Digite o PIN de 4 dígitos.');
                return;
              }
              setPinError(null);
              setPin(clean);
            }}
            className="mt-5 space-y-3"
          >
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
              placeholder="0000"
              className="h-14 w-full rounded-xl border border-[#222B36] bg-[#090C10] text-center font-mono text-2xl font-bold tracking-[0.4em] text-white placeholder-[#334155] focus:border-emerald-500 focus:outline-none"
            />
            {pinError && <p className="text-xs text-rose-400">{pinError}</p>}
            <button
              type="submit"
              className="flex h-12 w-full items-center justify-center rounded-xl bg-emerald-600 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 active:scale-[0.99]"
            >
              Conectar ao Operador
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-dvh w-screen flex-col bg-[#090C10] text-[#F3F6FA]">
      {/* Compact Sticky Top Bar (<10% viewport height) */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#222B36] bg-[#0D1117]/95 px-4 backdrop-blur-md">
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-white">
            {snapshot?.title || 'Lumina Worship'}
          </div>
          <div className="truncate text-[11px] text-[#8A96A6]">
            {snapshot?.subtitle || 'Aguardando painel do operador'}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span
            className={`flex items-center gap-1.5 text-xs font-medium ${
              connected ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {connected ? 'Conectado' : 'Reconectando'}
          </span>
          {!connected && (
            <button
              type="button"
              onClick={() => connectStream(pin)}
              aria-label="Reconectar"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#222B36] bg-[#11161D] text-[#CBD5E1]"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          )}
        </div>
      </header>

      {/* Main Responsive Stretch Area (1-col mobile, 2-col tablet/desktop) */}
      <main className="mx-auto grid min-h-0 w-full max-w-5xl flex-1 grid-cols-1 gap-4 overflow-hidden p-4 lg:grid-cols-12">
        {/* Live Now & Next Card */}
        <section className="flex flex-col gap-3 lg:col-span-5">
          <div className="rounded-2xl border border-emerald-500/35 bg-[#11161D] p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              <span>{snapshot?.modeLabel || 'No Projetor'}</span>
              {snapshot?.blackout && <span className="text-rose-400">Tela Preta</span>}
              {!snapshot?.blackout && snapshot?.clearText && (
                <span className="text-amber-400">Texto Oculto</span>
              )}
              {!snapshot?.blackout && snapshot?.logoMode && (
                <span className="text-sky-400">Espera</span>
              )}
            </div>
            <p className="mt-2 text-lg font-bold leading-snug text-white">
              {snapshot?.currentText || 'Nenhum slide ativo no momento.'}
            </p>
            <div className="mt-3 border-t border-[#1F2937] pt-2.5 text-xs text-[#8A96A6]">
              <span className="font-semibold text-amber-300/90">Próximo: </span>
              {snapshot?.nextText || '—'}
            </div>
          </div>

          {/* Quick Output Toggles */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => void sendCommand({ action: 'TOGGLE_CLEAR' })}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border px-2 text-xs font-medium transition-colors active:scale-[0.98] ${
                snapshot?.clearText
                  ? 'border-amber-500 bg-amber-600/25 text-amber-200'
                  : 'border-[#222B36] bg-[#11161D] text-[#CBD5E1]'
              }`}
            >
              <Eraser className="h-4 w-4" />
              Limpar
            </button>
            <button
              type="button"
              onClick={() => void sendCommand({ action: 'TOGGLE_BLACKOUT' })}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border px-2 text-xs font-medium transition-colors active:scale-[0.98] ${
                snapshot?.blackout
                  ? 'border-rose-500 bg-rose-600/25 text-rose-200'
                  : 'border-[#222B36] bg-[#11161D] text-[#CBD5E1]'
              }`}
            >
              <EyeOff className="h-4 w-4" />
              Tela Preta
            </button>
            <button
              type="button"
              onClick={() => void sendCommand({ action: 'TOGGLE_LOGO' })}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border px-2 text-xs font-medium transition-colors active:scale-[0.98] ${
                snapshot?.logoMode
                  ? 'border-emerald-500 bg-emerald-600/25 text-emerald-200'
                  : 'border-[#222B36] bg-[#11161D] text-[#CBD5E1]'
              }`}
            >
              <Sparkles className="h-4 w-4" />
              Espera
            </button>
          </div>
        </section>

        {/* Scrollable Quick-Jump Cue List */}
        <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[#222B36] bg-[#11161D] lg:col-span-7">
          <div className="border-b border-[#222B36] px-4 py-2.5 text-xs font-semibold text-[#8A96A6]">
            Toque em qualquer item para enviar ao telão
          </div>
          <div className="min-h-0 flex-1 divide-y divide-[#1B222D] overflow-y-auto">
            {snapshot && snapshot.cues.length > 0 ? (
              snapshot.cues.map((cue) => {
                const isActive = cue.index === snapshot.activeIndex;
                return (
                  <button
                    key={`${cue.index}-${cue.label}`}
                    type="button"
                    onClick={() => void sendCommand({ action: 'JUMP', index: cue.index })}
                    className={`flex min-h-[54px] w-full items-center gap-3 px-4 py-3 text-left transition-colors active:bg-emerald-600/25 ${
                      isActive
                        ? 'bg-emerald-600/20 text-white'
                        : 'text-[#CBD5E1] hover:bg-[#171E27]'
                    }`}
                  >
                    <span
                      className={`w-7 shrink-0 font-mono text-xs font-semibold tabular-nums ${
                        isActive ? 'text-emerald-300' : 'text-[#64748B]'
                      }`}
                    >
                      {cue.label}
                    </span>
                    <div className="min-w-0 flex-1">
                      {cue.section && (
                        <div className="text-[10px] font-medium uppercase tracking-wider text-[#8A96A6]">
                          {cue.section}
                        </div>
                      )}
                      <div className="truncate text-sm font-medium">{cue.text}</div>
                    </div>
                    {isActive && (
                      <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                        No Ar
                      </span>
                    )}
                  </button>
                );
              })
            ) : (
              <div className="flex h-full items-center justify-center p-6 text-center text-xs text-[#64748B]">
                Abra uma música ou capítulo bíblico no painel do operador para ver a lista aqui.
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Bottom Natural Thumb-Zone Primary Stepping Dock */}
      <footer className="shrink-0 border-t border-[#222B36] bg-[#0D1117]/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md">
        <div className="mx-auto grid max-w-5xl grid-cols-2 gap-3">
          <button
            type="button"
            disabled={!snapshot?.canPrev}
            onClick={() => void sendCommand({ action: 'PREV' })}
            className="flex h-14 items-center justify-center gap-2 rounded-2xl border border-[#2A3544] bg-[#171E27] text-base font-semibold text-white transition-transform active:scale-[0.98] disabled:opacity-35"
          >
            <ChevronLeft className="h-5 w-5" />
            Anterior
          </button>
          <button
            type="button"
            disabled={!snapshot?.canNext}
            onClick={() => void sendCommand({ action: 'NEXT' })}
            className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-base font-bold text-white transition-transform hover:bg-emerald-500 active:scale-[0.98] disabled:opacity-35"
          >
            Próximo
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </footer>
    </div>
  );
}
