import { BookOpen, Monitor, Music2, Wifi, WifiOff } from 'lucide-react';
import type { StageProfile } from '../../types/worship';

interface StageProfilePickerProps {
  connected: boolean;
  onSelect: (profile: StageProfile) => void;
}

const PROFILES: Array<{
  id: StageProfile;
  title: string;
  subtitle: string;
  details: string;
  icon: typeof Music2;
  accentClass: string;
}> = [
  {
    id: 'musicians',
    title: 'Tela dos Músicos',
    subtitle: 'Banda, vocal e ministro de louvor',
    details:
      'Cifras independentes (liga/desliga local), transposição de tom e capotraste sem afetar o telão, slide anterior + atual + próximo simultâneos e visão de música completa.',
    icon: Music2,
    accentClass: 'text-amber-300 border-amber-400/35 bg-amber-500/10',
  },
  {
    id: 'pulpit',
    title: 'Tela do Púlpito',
    subtitle: 'Pregador, dirigente e mesa pastoral',
    details:
      'Relógio grande, cronômetro com alertas visuais, recados privados da mídia, versículo atual, esboço/tópicos do Emet e ordem do culto em tempo real.',
    icon: BookOpen,
    accentClass: 'text-sky-300 border-sky-400/35 bg-sky-500/10',
  },
  {
    id: 'general',
    title: 'Retorno Geral',
    subtitle: 'TV de palco e monitor de referência',
    details:
      'Visualização limpa de slide atual, próximo slide, relógio local, cronômetro e avisos da mídia com alto contraste para telas distantes.',
    icon: Monitor,
    accentClass: 'text-emerald-300 border-emerald-400/35 bg-emerald-500/10',
  },
];

export function StageProfilePicker({ connected, onSelect }: StageProfilePickerProps) {
  return (
    <div className="flex min-h-[100dvh] w-full flex-col justify-between bg-[#06080C] px-5 py-8 text-[#F1F5F9] sm:px-10 sm:py-12">
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center">
        <header className="mb-8 flex flex-col gap-3 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.22em] text-blue-400">
              Lumina Worship · Retorno de Palco
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-4xl">
              Escolha o perfil desta tela
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[#94A3B8] sm:text-base">
              Todas as configurações de cifra, tom, fonte e tema ficam salvas apenas neste aparelho e
              nunca alteram o projetor da igreja.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2 text-xs font-medium text-[#94A3B8]">
            {connected ? (
              <>
                <Wifi className="h-4 w-4 text-emerald-400" />
                <span className="text-emerald-300">Sincronizado com o operador</span>
              </>
            ) : (
              <>
                <WifiOff className="h-4 w-4 text-amber-400" />
                <span className="text-amber-300">Aguardando sinal do operador</span>
              </>
            )}
          </div>
        </header>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-5">
          {PROFILES.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                className="group flex min-h-[220px] flex-col justify-between rounded-xl border border-[#1E2633] bg-[#0D1117] p-6 text-left transition-colors hover:border-[#3B82F6]/70 hover:bg-[#121924] active:scale-[0.99]"
              >
                <div>
                  <div
                    className={`inline-flex h-12 w-12 items-center justify-center rounded-xl border ${item.accentClass}`}
                  >
                    <Icon className="h-6 w-6" />
                  </div>
                  <h2 className="mt-5 text-xl font-bold tracking-tight text-white">
                    {item.title}
                  </h2>
                  <p className="mt-1 text-xs font-medium uppercase tracking-[0.14em] text-[#8B98AA]">
                    {item.subtitle}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-[#CBD5E1]">{item.details}</p>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-[#1E2633] pt-4 text-sm font-semibold text-blue-400 group-hover:text-blue-300">
                  <span>Usar neste aparelho</span>
                  <span aria-hidden="true">→</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <footer className="mx-auto mt-8 w-full max-w-5xl border-t border-[#1E2633] pt-4 text-center text-xs text-[#64748B] sm:text-left">
        Você pode trocar entre Músicos, Púlpito e Retorno Geral a qualquer momento pelo botão{' '}
        <span className="font-medium text-[#CBD5E1]">Trocar tela</span> no topo.
      </footer>
    </div>
  );
}
