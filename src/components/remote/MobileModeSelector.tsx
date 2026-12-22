import { ArrowRight, Layers, Moon, SlidersHorizontal, Smartphone, Sun, Wifi, WifiOff } from 'lucide-react';

interface MobileModeSelectorProps {
  connected: boolean;
  churchTitle?: string;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onSelectMode: (mode: 'control' | 'advanced') => void;
}

export function MobileModeSelector({
  connected,
  churchTitle,
  theme,
  onToggleTheme,
  onSelectMode,
}: MobileModeSelectorProps) {
  return (
    <div className="flex min-h-[100dvh] w-full flex-col bg-studio-bg text-studio-text">
      {/* Compact top bar */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-studio-border bg-studio-panel/95 px-4">
        <div className="flex min-w-0 items-center gap-2">
          <span className="text-sm font-bold tracking-tight whitespace-nowrap">
            Lumina{' '}
            <span className="font-editorial-serif italic text-blue-600 dark:text-blue-400">
              Worship
            </span>
          </span>
          <span className="text-xs text-studio-muted">·</span>
          <span
            className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap ${
              connected
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-amber-600 dark:text-amber-400'
            }`}
          >
            {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {connected ? 'Wi-Fi Local' : 'Conectando'}
          </span>
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Mudar para Tema Claro' : 'Mudar para Tema Escuro'}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-studio-border bg-studio-surface text-studio-body transition-colors hover:bg-studio-elevated"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4 text-amber-400" />
          ) : (
            <Moon className="h-4 w-4 text-blue-600" />
          )}
        </button>
      </header>

      {/* Main choice area */}
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-5 py-8">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-600 dark:text-blue-400">
            {churchTitle || 'Conectado ao PC'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-studio-text">
            Como deseja operar?
          </h1>
          <p className="text-sm leading-relaxed text-studio-muted">
            Escolha a interface para este celular. Você pode alternar entre os modos a qualquer
            momento pelo topo da tela.
          </p>
        </div>

        <div className="space-y-3">
          {/* Modo Controle */}
          <button
            type="button"
            onClick={() => onSelectMode('control')}
            className="group flex w-full items-start gap-4 rounded-2xl border border-studio-border bg-studio-surface p-5 text-left transition-colors hover:border-blue-500/60 hover:bg-studio-elevated active:scale-[0.99]"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-600/12 text-blue-600 dark:bg-blue-500/18 dark:text-blue-400">
              <Smartphone className="h-6 w-6" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-base font-bold text-studio-text">Modo Controle</span>
                <ArrowRight className="h-4 w-4 shrink-0 text-studio-muted transition-transform group-hover:translate-x-0.5 group-hover:text-blue-600 dark:group-hover:text-blue-400" />
              </div>
              <p className="text-xs leading-relaxed text-studio-muted">
                Controle remoto leve e instantâneo: passar slides, projetar Bíblia, avisos, cenas
                DMX e câmera da Live Instagram.
              </p>
            </div>
          </button>

          {/* Modo Avançado */}
          <button
            type="button"
            onClick={() => onSelectMode('advanced')}
            className="group flex w-full items-start gap-4 rounded-2xl border border-blue-500/35 bg-studio-surface p-5 text-left transition-colors hover:border-blue-500 hover:bg-studio-elevated active:scale-[0.99]"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
              <Layers className="h-6 w-6" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-base font-bold text-studio-text">Modo Avançado</span>
                <ArrowRight className="h-4 w-4 shrink-0 text-blue-600 transition-transform group-hover:translate-x-0.5 dark:text-blue-400" />
              </div>
              <p className="text-xs leading-relaxed text-studio-muted">
                Lumina completo adaptado para toque: Estúdio de Mídia com edição de camadas,
                músicas, cultos, esboços, escalas, DMX e configurações em tempo real no PC.
              </p>
            </div>
          </button>
        </div>

        <div className="flex items-center justify-center gap-2 text-xs text-studio-muted">
          <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
          <span>Tudo editado aqui sincroniza direto no computador</span>
        </div>
      </main>
    </div>
  );
}
