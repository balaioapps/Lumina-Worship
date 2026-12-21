import { useMemo, useState } from 'react';
import { Palette, Search, Shuffle, Type, Wand2, X } from 'lucide-react';
import {
  SHUFFLE_VARIANT_LABELS,
  STUDIO_DESIGN_STYLES,
  STUDIO_DESIGN_STYLE_CATEGORY_LABELS,
  type StudioDesignStyle,
  type StudioDesignStyleCategory,
} from '../../data/studioDesignStyles';
import { resolveStudioFontCss } from '../../data/studioFonts';
import { STUDIO_FONT_LABELS } from '../../types/studio';

interface StudioStylesPanelProps {
  pageCount: number;
  onApplyStyle: (
    style: StudioDesignStyle,
    opts: { mode: 'combined' | 'colors' | 'fonts'; shuffleStep: number; applyAllPages: boolean }
  ) => void;
}

type StylesSubTab = 'combined' | 'colors' | 'fonts';

const STYLE_CATS: StudioDesignStyleCategory[] = [
  'adoracao',
  'editorial',
  'conferencia',
  'solene',
  'natureza',
  'minimal',
];

function norm(v: string): string {
  return v
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function StudioStylesPanel({ pageCount, onApplyStyle }: StudioStylesPanelProps) {
  const [subTab, setSubTab] = useState<StylesSubTab>('combined');
  const [cat, setCat] = useState<'all' | StudioDesignStyleCategory>('all');
  const [query, setQuery] = useState('');
  const [activeStyleId, setActiveStyleId] = useState<string | null>(null);
  const [shuffleStep, setShuffleStep] = useState(0);
  const [applyAllPages, setApplyAllPages] = useState(false);

  const q = norm(query.trim());

  const filtered = useMemo(() => {
    return STUDIO_DESIGN_STYLES.filter((s) => {
      if (cat !== 'all' && s.category !== cat) return false;
      if (q) {
        const hay = norm(
          `${s.name} ${STUDIO_DESIGN_STYLE_CATEGORY_LABELS[s.category]} ${s.tags.join(' ')} ${STUDIO_FONT_LABELS[s.headlineFont]} ${STUDIO_FONT_LABELS[s.subtitleFont]}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [cat, q]);

  const activeStyle = useMemo(
    () => STUDIO_DESIGN_STYLES.find((s) => s.id === activeStyleId) ?? filtered[0] ?? STUDIO_DESIGN_STYLES[0],
    [activeStyleId, filtered]
  );

  const handleSelectStyle = (style: StudioDesignStyle) => {
    const isSame = activeStyleId === style.id && subTab !== 'fonts';
    const nextStep = isSame ? (shuffleStep + 1) % 4 : 0;
    setActiveStyleId(style.id);
    setShuffleStep(nextStep);
    onApplyStyle(style, {
      mode: subTab,
      shuffleStep: nextStep,
      applyAllPages: pageCount > 1 && applyAllPages,
    });
  };

  const handleShuffleActive = () => {
    const target = activeStyle;
    if (!target) return;
    const nextStep = (shuffleStep + 1) % 4;
    setActiveStyleId(target.id);
    setShuffleStep(nextStep);
    onApplyStyle(target, {
      mode: subTab === 'fonts' ? 'colors' : subTab,
      shuffleStep: nextStep,
      applyAllPages: pageCount > 1 && applyAllPages,
    });
  };

  return (
    <div className="space-y-3">
      {/* Sub-tabs: Combinados / Paletas / Fontes */}
      <div className="grid grid-cols-3 gap-1 rounded-md border border-studio-border bg-studio-bg p-0.5">
        {(
          [
            { id: 'combined', label: 'Combinados', icon: Wand2 },
            { id: 'colors', label: 'Paletas', icon: Palette },
            { id: 'fonts', label: 'Fontes', icon: Type },
          ] as Array<{ id: StylesSubTab; label: string; icon: typeof Wand2 }>
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`flex items-center justify-center gap-1 rounded py-1 text-[10px] font-medium whitespace-nowrap transition-colors ${
              subTab === id
                ? 'bg-blue-600 text-white'
                : 'text-studio-muted hover:text-studio-text'
            }`}
          >
            <Icon className="h-3 w-3" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Shuffle Action Strip (signature Canva workflow) */}
      {subTab !== 'fonts' && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-studio-border bg-studio-bg px-2.5 py-2">
          <div className="min-w-0">
            <div className="truncate text-[11px] font-semibold text-studio-text">
              {activeStyleId ? activeStyle.name : 'Toque em um estilo'}
            </div>
            <div className="text-[10px] text-studio-muted tabular-nums">
              {activeStyleId
                ? `${shuffleStep + 1}/4 · ${SHUFFLE_VARIANT_LABELS[shuffleStep]}`
                : 'Clique 2× no mesmo estilo para embaralhar'}
            </div>
          </div>
          <button
            type="button"
            onClick={handleShuffleActive}
            title="Embaralhar cores mantendo o contraste legível"
            className="flex shrink-0 items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1.5 text-[10px] font-semibold text-white whitespace-nowrap transition-colors hover:bg-blue-500"
          >
            <Shuffle className="h-3 w-3" />
            <span>Embaralhar</span>
          </button>
        </div>
      )}

      {/* Multi-page carousel toggle */}
      {pageCount > 1 && (
        <label className="flex cursor-pointer items-center justify-between rounded-md border border-studio-border bg-studio-surface px-2.5 py-1.5 text-[11px] text-studio-text">
          <span>Aplicar em todas as {pageCount} páginas</span>
          <input
            type="checkbox"
            checked={applyAllPages}
            onChange={(e) => setApplyAllPages(e.target.checked)}
            className="h-3.5 w-3.5 accent-blue-600"
          />
        </label>
      )}

      {/* Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-studio-muted" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar estilo, paleta ou fonte..."
          className="w-full rounded-md border border-studio-border bg-studio-surface py-1.5 pl-7 pr-6 text-xs text-studio-text placeholder:text-studio-muted outline-none focus:border-blue-500"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 text-studio-muted hover:text-studio-text"
            title="Limpar busca"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>

      {/* Category filter */}
      <div className="flex flex-wrap gap-1">
        <button
          type="button"
          onClick={() => setCat('all')}
          className={`rounded-md px-2 py-0.5 text-[10px] font-medium whitespace-nowrap transition-colors ${
            cat === 'all'
              ? 'bg-blue-600 text-white'
              : 'border border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
          }`}
        >
          Todos ({STUDIO_DESIGN_STYLES.length})
        </button>
        {STYLE_CATS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={`rounded-md px-2 py-0.5 text-[10px] font-medium whitespace-nowrap transition-colors ${
              cat === c
                ? 'bg-blue-600 text-white'
                : 'border border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
            }`}
          >
            {STUDIO_DESIGN_STYLE_CATEGORY_LABELS[c]}
          </button>
        ))}
      </div>

      {/* Style Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-studio-border p-4 text-center text-[11px] text-studio-muted">
          Nenhum estilo encontrado para “{query}”.
        </div>
      ) : (
        <div className={subTab === 'colors' ? 'grid grid-cols-1 gap-2' : 'grid grid-cols-2 gap-2'}>
          {filtered.map((style) => {
            const isActive = activeStyleId === style.id;
            const [c1, c2, c3, c4, c5] = style.colors;

            if (subTab === 'colors') {
              return (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => handleSelectStyle(style)}
                  className={`group flex flex-col gap-1.5 rounded-lg border p-2 text-left transition-colors ${
                    isActive
                      ? 'border-blue-500 bg-blue-600/10'
                      : 'border-studio-border bg-studio-surface hover:border-blue-500/60'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-studio-text">{style.name}</span>
                    <span className="text-[10px] text-studio-muted">
                      {isActive ? 'Clique p/ embaralhar' : STUDIO_DESIGN_STYLE_CATEGORY_LABELS[style.category]}
                    </span>
                  </div>
                  <div className="grid h-7 grid-cols-5 overflow-hidden rounded-md border border-black/15">
                    {[c1, c2, c3, c4, c5].map((hex, i) => (
                      <div key={`${style.id}-${i}`} style={{ backgroundColor: hex }} title={hex} />
                    ))}
                  </div>
                </button>
              );
            }

            if (subTab === 'fonts') {
              return (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => handleSelectStyle(style)}
                  className={`flex flex-col justify-between rounded-lg border p-2.5 text-left transition-colors ${
                    isActive
                      ? 'border-blue-500 bg-blue-600/10'
                      : 'border-studio-border bg-studio-surface hover:border-blue-500/60'
                  }`}
                >
                  <div
                    className="truncate text-[15px] font-bold leading-tight text-studio-text"
                    style={{ fontFamily: resolveStudioFontCss(style.headlineFont) }}
                  >
                    {style.name}
                  </div>
                  <div
                    className="mt-1 truncate text-[11px] text-studio-muted"
                    style={{ fontFamily: resolveStudioFontCss(style.subtitleFont) }}
                  >
                    Subtítulo editorial
                  </div>
                  <div className="mt-2 truncate text-[9px] text-studio-muted">
                    {STUDIO_FONT_LABELS[style.headlineFont]} · {STUDIO_FONT_LABELS[style.subtitleFont]}
                  </div>
                </button>
              );
            }

            // Combined card (Palette + Font Pairing preview)
            return (
              <button
                key={style.id}
                type="button"
                onClick={() => handleSelectStyle(style)}
                className={`group overflow-hidden rounded-lg border text-left transition-colors ${
                  isActive
                    ? 'border-blue-500 ring-1 ring-blue-500/40'
                    : 'border-studio-border hover:border-blue-500/70'
                }`}
              >
                <div
                  className="flex h-16 flex-col justify-between px-2.5 py-2"
                  style={{
                    background: `linear-gradient(135deg, ${c1}, ${c2})`,
                  }}
                >
                  <span
                    className="truncate text-[13px] font-bold leading-none text-white"
                    style={{ fontFamily: resolveStudioFontCss(style.headlineFont) }}
                  >
                    Aa · Título
                  </span>
                  <span
                    className="truncate text-[10px] leading-none"
                    style={{
                      fontFamily: resolveStudioFontCss(style.subtitleFont),
                      color: c5,
                    }}
                  >
                    {style.name}
                  </span>
                </div>
                <div className="grid h-3 grid-cols-5">
                  {[c1, c2, c3, c4, c5].map((hex, i) => (
                    <div key={`${style.id}-sw-${i}`} style={{ backgroundColor: hex }} />
                  ))}
                </div>
                <div className="flex items-center justify-between bg-studio-surface px-2 py-1 text-[9px] text-studio-muted">
                  <span className="truncate">{STUDIO_FONT_LABELS[style.headlineFont]}</span>
                  {isActive && <Shuffle className="h-2.5 w-2.5 shrink-0 text-blue-500" />}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
