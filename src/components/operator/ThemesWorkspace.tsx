import { useMemo, useRef, useState } from 'react';
import { Check, Film, Image as ImageIcon, Trash2, Upload } from 'lucide-react';
import {
  BACKGROUND_EFFECT_LABELS,
  THEME_PRESETS,
  getThemeById,
  type BackgroundFilterKey,
} from '../../data/themes';
import { useCustomMediaUrl } from '../../hooks/useCustomMediaUrl';
import { AtmosphericCanvas } from '../projector/AtmosphericCanvas';
import {
  CustomMediaThumbnail,
  EFFECT_SHORT_NAME,
  ThemePresetArtwork,
} from './BackgroundVisualPreview';
import type {
  CustomMediaBg,
  LyricVerticalPosition,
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
  onUploadChurchLogo: (file: File) => Promise<void>;
  onRemoveChurchLogo: () => Promise<void>;
}

const TRANSITIONS: { id: TransitionStyle; label: string; desc: string }[] = [
  { id: 'cinematic', label: 'Cinematográfico', desc: 'Blur + revelação escalonada do destaque' },
  { id: 'dissolve', label: 'Dissolver Suave', desc: 'Transição de opacidade limpa' },
  { id: 'slide', label: 'Deslizar Editorial', desc: 'Elevação sutil das frases' },
  { id: 'zoom', label: 'Zoom Dinâmico', desc: 'Aproximação suave ao mudar de verso' },
  { id: 'blur', label: 'Desfoque Abstrato', desc: 'Efeito de foco profundo entre slides' },
  { id: 'instant', label: 'Corte Direto', desc: 'Sem animação (zero atraso)' },
];

const TYPOGRAPHY_STYLES: { id: TypographyStyle; label: string; desc: string }[] = [
  {
    id: 'editorial',
    label: 'Editorial Cinético',
    desc: 'Caixa alta forte + palavra focal em itálico serifado gigante',
  },
  {
    id: 'editorial-pulse',
    label: 'Editorial Pulsante',
    desc: 'Igual ao Sans + Serifa, com pulso luminoso na palavra em destaque',
  },
  {
    id: 'editorial-pulse-free',
    label: 'Editorial Pulsante Livre',
    desc: 'Pulso luminoso movendo as letras pelo centro, cantos, laterais e quadrantes da tela',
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
  {
    id: 'script',
    label: 'Manuscrito Adoração',
    desc: 'Palavra focal em caligrafia fluida ampla com texto de apoio limpo',
  },
  {
    id: 'outline',
    label: 'Contorno Moderno',
    desc: 'Estilo conferência misturando texto vazado (outline) e destaque sólido',
  },
  {
    id: 'classic',
    label: 'Clássico Solene',
    desc: 'Versalete elegante com espaçamento amplo e filetes finos',
  },
  {
    id: 'highlight',
    label: 'Faixa Luminosa',
    desc: 'Faixa translúcida na cor do tema por trás do destaque para leitura máxima',
  },
];

const VERTICAL_POSITIONS: { id: LyricVerticalPosition; label: string }[] = [
  { id: 'top', label: 'Topo' },
  { id: 'center', label: 'Centro' },
  { id: 'bottom', label: 'Inferior' },
];

export function ThemesWorkspace({
  settings,
  customMedia,
  onUpdateSettings,
  onUploadMedia,
  onDeleteMedia,
  onUploadChurchLogo,
  onRemoveChurchLogo,
}: ThemesWorkspaceProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const [effectFilter, setEffectFilter] = useState<BackgroundFilterKey>('all');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);

  const [hoveredPresetId, setHoveredPresetId] = useState<string | null>(null);
  const [hoveredMediaId, setHoveredMediaId] = useState<string | null>(null);

  const churchLogoResolved = useCustomMediaUrl(settings.churchLogoId);

  const previewMediaId = hoveredMediaId ?? (hoveredPresetId ? null : settings.customMediaId);
  const previewMediaResolved = useCustomMediaUrl(previewMediaId);
  const previewTheme = useMemo(
    () => getThemeById(hoveredPresetId ?? settings.themeId),
    [hoveredPresetId, settings.themeId]
  );
  const previewLabel = useMemo(() => {
    if (previewMediaId) {
      const media = customMedia.find((m) => m.id === previewMediaId);
      if (media) return `${media.kind === 'video' ? 'Vídeo' : 'Imagem'} · ${media.name}`;
    }
    return `${previewTheme.name} · ${EFFECT_SHORT_NAME[previewTheme.effect]}`;
  }, [previewMediaId, customMedia, previewTheme]);

  const visiblePresets = useMemo(() => {
    if (effectFilter === 'all') return THEME_PRESETS;
    if (effectFilter === 'cmg') return THEME_PRESETS.filter((preset) => preset.collection === 'cmg');
    return THEME_PRESETS.filter((preset) => preset.effect === effectFilter);
  }, [effectFilter]);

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

  const handleLogoFileChange = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setLogoError('Envie uma imagem da logo (PNG transparente, SVG ou WebP).');
      return;
    }
    setLogoError(null);
    setUploadingLogo(true);
    try {
      await onUploadChurchLogo(file);
    } catch {
      setLogoError('Não foi possível salvar a logo da igreja localmente.');
    } finally {
      setUploadingLogo(false);
    }
  };

  return (
    <div className="h-full min-h-0 flex-1 overflow-y-auto bg-[#090C10] p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Atmospheric & Generative Animated Presets */}
        <section className="rounded-xl border border-[#222B36] bg-[#11161D] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">Fundos Animados em Tempo Real</h2>
              <p className="mt-0.5 text-xs text-[#8A96A6]">
                Coleção estilo Church Motion Graphics (Cruz, Fogo, Nuvens, Vidro Canelado, Fluxo Líquido, Halo, Topográfico e Vitral) mais clássicos a 60fps.
              </p>
            </div>

            {/* Interactive Effect Filter Control */}
            <div
              className="flex flex-wrap items-center gap-1 rounded-lg bg-[#090C10] p-1"
              role="group"
              aria-label="Filtrar fundos por estilo de animação"
            >
              {BACKGROUND_EFFECT_LABELS.map((item) => {
                const active = effectFilter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setEffectFilter(item.id)}
                    className={`h-7 rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'text-[#8A96A6] hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Real-Time Animated Background Preview Stage */}
          <div className="mt-4 flex flex-col gap-4 rounded-xl border border-[#222B36] bg-[#090C10] p-4 md:flex-row md:items-center">
            <div className="relative aspect-video w-full max-w-[360px] shrink-0 overflow-hidden rounded-lg border border-[#2A3544] bg-black shadow-lg">
              <AtmosphericCanvas
                theme={previewTheme}
                motionSpeed={settings.motionSpeed}
                scrimOpacity={settings.scrimOpacity}
                customMediaUrl={previewMediaResolved.url}
                customMediaKind={previewMediaResolved.kind}
                isPreview
              />
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
                <span className="font-display-sans text-[11px] font-extrabold uppercase tracking-[0.16em] text-white/90 drop-shadow">
                  ELE ESTÁ NA
                </span>
                <span className="font-editorial-serif text-3xl italic font-bold text-white drop-shadow">
                  mesa
                </span>
              </div>
              <span className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-black/65 px-2 py-0.5 text-[10px] font-semibold text-white/90 backdrop-blur-sm">
                {hoveredPresetId || hoveredMediaId ? 'Pré-visualizando' : 'Fundo ativo'} · {previewLabel}
              </span>
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="text-sm font-semibold text-white">{previewLabel}</div>
              <p className="text-xs leading-relaxed text-[#8A96A6]">
                {previewMediaId
                  ? 'Pré-visualização ao vivo da sua mídia local com escurecimento (scrim) aplicado para leitura confortável das letras.'
                  : previewTheme.description}
              </p>
              <p className="text-[11px] text-[#64748B]">
                Passe o mouse sobre qualquer fundo abaixo ou mídia enviada para pré-visualizar em movimento antes de aplicar no telão.
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {visiblePresets.map((preset) => {
              const active = settings.themeId === preset.id && !settings.customMediaId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onMouseEnter={() => {
                    setHoveredMediaId(null);
                    setHoveredPresetId(preset.id);
                  }}
                  onMouseLeave={() => setHoveredPresetId(null)}
                  onClick={() => onUpdateSettings({ themeId: preset.id, customMediaId: null })}
                  className={`group overflow-hidden rounded-lg border text-left transition-all ${
                    active
                      ? 'border-blue-500 ring-1 ring-blue-500/45'
                      : 'border-[#222B36] hover:border-[#364457]'
                  }`}
                >
                  <div
                    className="relative flex h-24 items-center justify-center overflow-hidden p-3"
                    style={{
                      background: `radial-gradient(circle at 32% 35%, ${preset.glowColor}88 0%, ${preset.midColor}cc 48%, ${preset.baseColor} 100%)`,
                    }}
                  >
                    <ThemePresetArtwork preset={preset} idSuffix="themes" />
                    <div className="relative z-10 text-center leading-tight">
                      <div className="font-display-sans text-[10px] font-extrabold uppercase tracking-[0.14em] text-white/90">
                        ELE ENTROU
                      </div>
                      <div className="font-editorial-serif text-xl italic font-bold text-white drop-shadow">
                        em casa
                      </div>
                    </div>
                    {active && (
                      <div className="absolute right-2 top-2 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-blue-500 text-white">
                        <Check className="h-3 w-3" />
                      </div>
                    )}
                  </div>
                  <div className="bg-[#0D1117] px-3 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-white">{preset.name}</span>
                      <span className="shrink-0 text-[10px] font-medium text-[#8A96A6]">
                        {EFFECT_SHORT_NAME[preset.effect]}
                      </span>
                    </div>
                    <div className="mt-0.5 line-clamp-1 text-[11px] text-[#8A96A6]">
                      {preset.description}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Typography Styles Gallery (8 Writing Styles) */}
        <section className="rounded-xl border border-[#222B36] bg-[#11161D] p-5">
          <div>
            <h2 className="text-base font-semibold text-white">Formas de Escrita das Letras</h2>
            <p className="mt-0.5 text-xs text-[#8A96A6]">
              Escolha o estilo global do projetor. Você também pode vincular uma forma de escrita diferente para cada música na aba Músicas.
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
                      ? 'border-blue-500 bg-blue-500/14 text-white'
                      : 'border-[#222B36] bg-[#0D1117] text-[#CBD5E1] hover:border-[#364457]'
                  }`}
                >
                  <div className="flex h-16 items-center justify-center rounded-md bg-[#070A0F] px-2 text-center">
                    {st.id === 'editorial' && (
                      <div className="leading-tight">
                        <div className="text-[9px] font-extrabold uppercase tracking-wider text-white/85">
                          ELE ESTÁ NA
                        </div>
                        <div className="my-0.5 font-editorial-serif text-lg italic font-bold leading-none text-white">
                          mesa
                        </div>
                      </div>
                    )}
                    {st.id === 'editorial-pulse' && (
                      <div className="leading-tight">
                        <div className="text-[9px] font-extrabold uppercase tracking-wider text-white/85">
                          ELE ESTÁ NA
                        </div>
                        <div className="my-0.5 font-editorial-serif text-lg italic font-bold leading-none text-white">
                          <span className="anim-emphasis-pulse">mesa</span>
                        </div>
                      </div>
                    )}
                    {st.id === 'editorial-pulse-free' && (
                      <div className="relative h-full w-full">
                        <span className="absolute top-1.5 left-2 h-1 w-1 rounded-full bg-blue-400/50" />
                        <span className="absolute bottom-1.5 left-2.5 h-1 w-1 rounded-full bg-blue-400/40" />
                        <span className="absolute top-2 right-2.5 h-1 w-1 rounded-full bg-blue-400/40" />
                        <div className="absolute right-2.5 bottom-1.5 text-right leading-tight">
                          <div className="text-[8px] font-extrabold uppercase tracking-wider text-white/85">
                            ELE ESTÁ NA
                          </div>
                          <div className="font-editorial-serif text-base italic font-bold leading-none text-white">
                            <span className="anim-emphasis-pulse">mesa</span>
                          </div>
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
                    {st.id === 'script' && (
                      <div className="leading-tight">
                        <div className="text-[8px] font-semibold uppercase tracking-[0.18em] text-white/80">
                          ELE ESTÁ NA
                        </div>
                        <div className="font-worship-script text-2xl font-bold leading-none text-white">
                          mesa
                        </div>
                      </div>
                    )}
                    {st.id === 'outline' && (
                      <div className="text-xs font-extrabold uppercase tracking-wide">
                        <span className="text-outline-worship">ELE ESTÁ </span>
                        <span className="text-white">NA MESA</span>
                      </div>
                    )}
                    {st.id === 'classic' && (
                      <div className="flex flex-col items-center gap-1">
                        <span className="h-px w-8 bg-white/40" aria-hidden="true" />
                        <span className="font-classic-serif text-[11px] font-semibold uppercase tracking-[0.12em] text-white">
                          ELE ESTÁ NA MESA
                        </span>
                        <span className="h-px w-8 bg-white/40" aria-hidden="true" />
                      </div>
                    )}
                    {st.id === 'highlight' && (
                      <div className="text-xs font-extrabold text-white/90">
                        Ele está na{' '}
                        <span className="rounded bg-blue-600/85 px-1.5 py-0.5 text-white">
                          mesa
                        </span>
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
              className="flex h-9 items-center gap-2 whitespace-nowrap rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-60"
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
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {customMedia.map((item) => {
                const active = settings.customMediaId === item.id;
                return (
                  <div
                    key={item.id}
                    onMouseEnter={() => {
                      setHoveredPresetId(null);
                      setHoveredMediaId(item.id);
                    }}
                    onMouseLeave={() => setHoveredMediaId(null)}
                    onClick={() => onUpdateSettings({ customMediaId: item.id })}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onUpdateSettings({ customMediaId: item.id });
                      }
                    }}
                    className={`group cursor-pointer overflow-hidden rounded-lg border transition-all ${
                      active
                        ? 'border-blue-500 ring-1 ring-blue-500/45'
                        : 'border-[#222B36] bg-[#0D1117] hover:border-[#364457]'
                    }`}
                  >
                    <div className="relative">
                      <CustomMediaThumbnail item={item} className="aspect-video w-full" />
                      {active && (
                        <div className="absolute right-2 top-2 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-blue-500 text-white shadow">
                          <Check className="h-3 w-3" />
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void onDeleteMedia(item.id);
                        }}
                        title="Remover mídia"
                        className="absolute bottom-2 right-2 z-10 flex h-7 w-7 items-center justify-center rounded-md bg-black/70 text-white/80 opacity-0 backdrop-blur-sm transition-opacity hover:bg-rose-600 hover:text-white group-hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2 bg-[#0D1117] px-3 py-2.5">
                      <div className="flex min-w-0 items-center gap-2">
                        {item.kind === 'video' ? (
                          <Film className="h-3.5 w-3.5 shrink-0 text-blue-400" />
                        ) : (
                          <ImageIcon className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                        )}
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-white">{item.name}</div>
                          <div className="text-[10px] text-[#8A96A6]">
                            {item.kind === 'video' ? 'Vídeo em loop' : 'Imagem de fundo'}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Fine Controls: Position, Shadow, Motion, Scrim, Transition & Church Logo */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-xl border border-[#222B36] bg-[#11161D] p-5 lg:col-span-6">
            <h3 className="text-sm font-semibold text-white">Ajustes da Projeção</h3>

            {/* Vertical Lyric Position */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-[#CBD5E1]">Posição Vertical das Letras</span>
                <span className="text-[11px] text-[#8A96A6]">Louvor e Bíblia</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-[#090C10] p-1">
                {VERTICAL_POSITIONS.map((pos) => {
                  const active = (settings.verticalPosition || 'center') === pos.id;
                  return (
                    <button
                      key={pos.id}
                      type="button"
                      onClick={() => onUpdateSettings({ verticalPosition: pos.id })}
                      className={`h-8 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-blue-600 text-white'
                          : 'text-[#8A96A6] hover:bg-[#171E27] hover:text-white'
                      }`}
                    >
                      {pos.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Text Shadow Strength */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-[#CBD5E1]">Intensidade da Sombra das Letras</span>
                <span className="font-mono text-[#8A96A6] tabular-nums">
                  {Math.round((settings.textShadowStrength ?? 0.6) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.2}
                max={1.0}
                step={0.05}
                value={settings.textShadowStrength ?? 0.6}
                onChange={(e) => onUpdateSettings({ textShadowStrength: Number(e.target.value) })}
                className="w-full accent-blue-500"
              />
              <div className="mt-1 flex justify-between text-[10px] text-[#64748B]">
                <span>Suave</span>
                <span>Equilibrada</span>
                <span>Forte</span>
              </div>
            </div>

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
                className="w-full accent-blue-500"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-[#CBD5E1]">Velocidade da Animação de Fundo</span>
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
                className="w-full accent-blue-500"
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
                className="w-full accent-blue-500"
              />
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-[#222B36] bg-[#11161D] p-5 lg:col-span-6">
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
                        ? 'border-blue-500 bg-blue-500/14 text-white'
                        : 'border-[#222B36] bg-[#090C10] text-[#CBD5E1] hover:bg-[#171E27]'
                    }`}
                  >
                    <div className="text-xs font-semibold">{tr.label}</div>
                    <div className="mt-0.5 text-[11px] text-[#8A96A6]">{tr.desc}</div>
                  </button>
                );
              })}
            </div>

            {/* Church Logo Image Uploader for Standby & Optional Watermark */}
            <div className="rounded-lg border border-[#222B36] bg-[#090C10] p-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md border border-[#222B36] bg-[#0D1117] p-1.5">
                    {churchLogoResolved.url ? (
                      <img
                        src={churchLogoResolved.url}
                        alt="Logo da igreja"
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <ImageIcon className="h-5 w-5 text-[#64748B]" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white">Logo da Igreja (Imagem)</div>
                    <div className="mt-0.5 text-[11px] text-[#8A96A6]">
                      PNG transparente, SVG ou WebP para a Tela de Espera.
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={uploadingLogo}
                    onClick={() => logoInputRef.current?.click()}
                    className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingLogo ? 'Salvando...' : settings.churchLogoId ? 'Trocar' : 'Enviar Logo'}
                  </button>
                  {settings.churchLogoId && (
                    <button
                      type="button"
                      onClick={() => void onRemoveChurchLogo()}
                      title="Remover imagem da logo"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#222B36] bg-[#11161D] text-[#8A96A6] hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/svg+xml,image/webp,image/jpeg"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      void handleLogoFileChange(file);
                      e.target.value = '';
                    }
                  }}
                />
              </div>

              {logoError && <p className="mt-2 text-xs text-rose-400">{logoError}</p>}

              {settings.churchLogoId && (
                <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-[#1C2430] pt-2.5 text-xs text-[#CBD5E1]">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={settings.showChurchNameWithLogo ?? true}
                      onChange={(e) =>
                        onUpdateSettings({ showChurchNameWithLogo: e.target.checked })
                      }
                      className="h-3.5 w-3.5 rounded accent-blue-500"
                    />
                    Mostrar nome abaixo da logo
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={settings.logoWatermark ?? false}
                      onChange={(e) => onUpdateSettings({ logoWatermark: e.target.checked })}
                      className="h-3.5 w-3.5 rounded accent-blue-500"
                    />
                    Marca d&apos;água discreta no canto
                  </label>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="mb-1 block text-xs text-[#8A96A6]">Nome na Tela de Espera</label>
                <input
                  type="text"
                  value={settings.churchName}
                  onChange={(e) => onUpdateSettings({ churchName: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#222B36] bg-[#090C10] px-3 text-xs text-white focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#8A96A6]">Saudação superior</label>
                <input
                  type="text"
                  value={settings.churchSubtitle}
                  onChange={(e) => onUpdateSettings({ churchSubtitle: e.target.value })}
                  className="h-9 w-full rounded-lg border border-[#222B36] bg-[#090C10] px-3 text-xs text-white focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
