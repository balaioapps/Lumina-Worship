import { useRef, useState } from 'react';
import { Check, Film, Image as ImageIcon, Trash2, Upload } from 'lucide-react';
import { THEME_PRESETS } from '../../data/themes';
import type {
  CustomMediaBg,
  ProjectionSettings,
  TransitionStyle,
  TypographyStyle,
} from '../../types/worship';

interface ThemesWorkspaceProps {
  settings: ProjectionSettings;
  customMedia: CustomMediaBg[];
  onUpdateSettings: (patch: Partial<ProjectionSettings>) => void;
  onUploadMedia: (file: File) => Promise<void>;
  onDeleteMedia: (id: string) => Promise<void>;
}

const TRANSITIONS: { id: TransitionStyle; label: string; desc: string }[] = [
  { id: 'cinematic', label: 'Cinematográfico', desc: 'Blur + revelação escalonada do itálico' },
  { id: 'dissolve', label: 'Dissolver Suave', desc: 'Transição de opacidade limpa' },
  { id: 'slide', label: 'Deslizar Editorial', desc: 'Elevação sutil das frases' },
  { id: 'instant', label: 'Corte Direto', desc: 'Sem animação (zero atraso)' },
];

const TYPOGRAPHY_STYLES: { id: TypographyStyle; label: string; desc: string }[] = [
  {
    id: 'editorial',
    label: 'Editorial Cinético',
    desc: 'Caixa alta forte + palavra focal em itálico serifado gigante',
  },
  {
    id: 'minimal',
    label: 'Minimalista Moderno',
    desc: 'Sans-serif limpa centralizada com contraste sutil de peso',
  },
  {
    id: 'cinema',
    label: 'Cinematográfico',
    desc: 'Composição serifada dramática ideal para adoração e Ceia',
  },
  {
    id: 'bold',
    label: 'Impacto LED',
    desc: 'Caixa alta extra-bold de máxima leitura à distância',
  },
];

export function ThemesWorkspace({
  settings,
  customMedia,
  onUpdateSettings,
  onUploadMedia,
  onDeleteMedia,
}: ThemesWorkspaceProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFileChange = async (file: File) => {
    if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
      setUploadError('Envie apenas arquivos de imagem (JPG, PNG, WebP) ou vídeo (MP4, WebM).');
      return;
    }
    setUploadError(null);
    setUploading(true);
    try {
      await onUploadMedia(file);
    } catch {
      setUploadError('Não foi possível salvar a mídia localmente.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="h-full min-h-0 flex-1 overflow-y-auto bg-[#090C10] p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Atmospheric Animated Presets */}
        <section className="rounded-xl border border-[#222B36] bg-[#11161D] p-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-white">Fundos Atmosféricos Animados</h2>
              <p className="mt-0.5 text-xs text-[#8A96A6]">
                Névoa volumétrica em tempo real a 60fps com contraste calibrado para projeção e painéis de LED.
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {THEME_PRESETS.map((preset) => {
              const active = settings.themeId === preset.id && !settings.customMediaId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onUpdateSettings({ themeId: preset.id, customMediaId: null })}
                  className={`group overflow-hidden rounded-lg border text-left transition-all ${
                    active
                      ? 'border-emerald-500 ring-1 ring-emerald-500/40'
                      : 'border-[#222B36] hover:border-[#364457]'
                  }`}
                >
                  <div
                    className="relative flex h-24 items-center justify-center overflow-hidden p-3"
                    style={{
                      background: `radial-gradient(circle at 32% 35%, ${preset.glowColor}88 0%, ${preset.midColor}cc 45%, ${preset.baseColor} 100%)`,
                    }}
                  >
                    <div className="text-center leading-tight">
                      <div className="font-display-sans text-[10px] font-extrabold uppercase tracking-[0.14em] text-white/90">
                        ELE ENTROU
                      </div>
                      <div className="font-editorial-serif text-xl italic font-bold text-white">
                        em casa
                      </div>
                    </div>
                    {active && (
                      <div className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-black">
                        <Check className="h-3 w-3" />
                      </div>
                    )}
                  </div>
                  <div className="bg-[#0D1117] px-3 py-2.5">
                    <div className="text-xs font-semibold text-white">{preset.name}</div>
                    <div className="mt-0.5 line-clamp-1 text-[11px] text-[#8A96A6]">
                      {preset.description}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Typography Styles Gallery */}
        <section className="rounded-xl border border-[#222B36] bg-[#11161D] p-5">
          <div>
            <h2 className="text-base font-semibold text-white">Estilos Tipográficos das Letras</h2>
            <p className="mt-0.5 text-xs text-[#8A96A6]">
              Escolha o estilo global do projetor. Você também pode definir um tema específico por música na aba Músicas.
            </p>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {TYPOGRAPHY_STYLES.map((st) => {
              const active = (settings.typographyStyle || 'editorial') === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => onUpdateSettings({ typographyStyle: st.id })}
                  className={`flex flex-col justify-between rounded-lg border p-3.5 text-left transition-all ${
                    active
                      ? 'border-emerald-500 bg-emerald-500/12 text-white'
                      : 'border-[#222B36] bg-[#0D1117] text-[#CBD5E1] hover:border-[#364457]'
                  }`}
                >
                  <div className="flex h-16 items-center justify-center rounded-md bg-[#070A0F] px-2 text-center">
                    {st.id === 'editorial' && (
                      <div className="leading-tight">
                        <div className="text-[9px] font-extrabold uppercase tracking-wider text-white/85">
                          ELE ESTÁ NA
                        </div>
                        <div className="font-editorial-serif text-lg italic font-bold text-white">
                          mesa
                        </div>
                      </div>
                    )}
                    {st.id === 'minimal' && (
                      <div className="text-xs text-white/80">
                        Ele está na <span className="font-extrabold text-white">mesa</span>
                      </div>
                    )}
                    {st.id === 'cinema' && (
                      <div className="font-editorial-serif text-sm font-semibold text-white/90">
                        Ele está na <span className="italic font-bold text-white">mesa</span>
                      </div>
                    )}
                    {st.id === 'bold' && (
                      <div className="text-xs font-extrabold uppercase tracking-wider text-white">
                        ELE ESTÁ NA MESA
                      </div>
                    )}
                  </div>
                  <div className="mt-3">
                    <div className="text-xs font-semibold text-white">{st.label}</div>
                    <div className="mt-0.5 text-[11px] leading-snug text-[#8A96A6]">{st.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Custom Local Media Upload (IndexedDB) */}
        <section className="rounded-xl border border-[#222B36] bg-[#11161D] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">Vídeos e Imagens da Igreja</h2>
              <p className="mt-0.5 text-xs text-[#8A96A6]">
                Envie loops de vídeo (.mp4, .webm) ou imagens (.jpg, .png). Ficam salvos localmente no navegador.
              </p>
            </div>
            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="flex h-9 items-center gap-2 whitespace-nowrap rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-60"
            >
              <Upload className="h-3.5 w-3.5" />
              {uploading ? 'Salvando...' : 'Enviar Fundo Local'}
            </button>
            <input
              ref={inputRef}
              type="file"
              accept="image/*,video/mp4,video/webm"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  void handleFileChange(file);
                  e.target.value = '';
                }
              }}
            />
          </div>

          {uploadError && <p className="mt-3 text-xs text-rose-400">{uploadError}</p>}

          {customMedia.length === 0 ? (
            <div className="mt-4 rounded-lg border border-dashed border-[#2A3544] bg-[#090C10] p-6 text-center text-xs text-[#64748B]">
              Nenhum vídeo ou imagem enviado ainda. Clique em “Enviar Fundo Local” para usar seus próprios motion backgrounds.
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {customMedia.map((item) => {
                const active = settings.customMediaId === item.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => onUpdateSettings({ customMediaId: item.id })}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onUpdateSettings({ customMediaId: item.id });
                      }
                    }}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3.5 py-3 transition-colors ${
                      active
                        ? 'border-emerald-500 bg-emerald-500/12 text-white'
                        : 'border-[#222B36] bg-[#0D1117] text-[#CBD5E1] hover:bg-[#151C26]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {item.kind === 'video' ? (
                        <Film className="h-4 w-4 shrink-0 text-emerald-400" />
                      ) : (
                        <ImageIcon className="h-4 w-4 shrink-0 text-sky-400" />
                      )}
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold">{item.name}</div>
                        <div className="text-[11px] text-[#8A96A6]">
                          {item.kind === 'video' ? 'Vídeo em loop' : 'Imagem de fundo'}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void onDeleteMedia(item.id);
                      }}
                      title="Remover mídia"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[#64748B] hover:bg-[#222B36] hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Fine Controls: Motion, Scrim, Font Scale, Transition & Church Identity */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-[#222B36] bg-[#11161D] p-5 lg:col-span-6 space-y-4">
            <h3 className="text-sm font-semibold text-white">Ajustes da Projeção</h3>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-[#CBD5E1]">Escala da Tipografia</span>
                <span className="font-mono text-[#8A96A6] tabular-nums">
                  {Math.round(settings.fontScale * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.8}
                max={1.3}
                step={0.05}
                value={settings.fontScale}
                onChange={(e) => onUpdateSettings({ fontScale: Number(e.target.value) })}
                className="w-full accent-emerald-500"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-[#CBD5E1]">Velocidade da Névoa Animada</span>
                <span className="font-mono text-[#8A96A6] tabular-nums">
                  {settings.motionSpeed.toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min={0.25}
                max={2.0}
                step={0.05}
                value={settings.motionSpeed}
                onChange={(e) => onUpdateSettings({ motionSpeed: Number(e.target.value) })}
                className="w-full accent-emerald-500"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-[#CBD5E1]">Escurecimento de Contraste (Scrim)</span>
                <span className="font-mono text-[#8A96A6] tabular-nums">
                  {Math.round(settings.scrimOpacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.1}
                max={0.85}
                step={0.05}
                value={settings.scrimOpacity}
                onChange={(e) => onUpdateSettings({ scrimOpacity: Number(e.target.value) })}
                className="w-full accent-emerald-500"
              />
            </div>
          </div>

          <div className="rounded-xl border border-[#222B36] bg-[#11161D] p-5 lg:col-span-6 space-y-4">
            <h3 className="text-sm font-semibold text-white">Transição e Tela de Espera</h3>

            <div className="grid grid-cols-2 gap-2">
              {TRANSITIONS.map((tr) => {
                const active = settings.transition === tr.id;
                return (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() => onUpdateSettings({ transition: tr.id })}
                    className={`rounded-lg border p-2.5 text-left transition-colors ${
                      active
                        ? 'border-emerald-500 bg-emerald-500/12 text-white'
                        : 'border-[#222B36] bg-[#090C10] text-[#CBD5E1] hover:bg-[#171E27]'
                    }`}
                  >
                    <div className="text-xs font-semibold">{tr.label}</div>
                    <div className="mt-0.5 text-[11px] text-[#8A96A6]">{tr.desc}</div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="mb-1 block text-xs text-[#8A96A6]">Nome na Tela de Espera</label>
                <input
                  type="text"
                  value={settings.churchName}
                  onChange={(e) => onUpdateSettings({ churchName: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#222B36] bg-[#090C10] px-3 text-xs text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#8A96A6]">Saudação superior</label>
                <input
                  type="text"
                  value={settings.churchSubtitle}
                  onChange={(e) => onUpdateSettings({ churchSubtitle: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#222B36] bg-[#090C10] px-3 text-xs text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
