import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  FileUp,
  FolderOpen,
  Moon,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { STUDIO_TEMPLATES, type StudioTemplateDef } from '../../data/studioTemplates';
import { STUDIO_FORMAT_ORDER, getStudioArtDimensions, getStudioFormatMeta } from '../../lib/studioFormats';
import { getArtPages } from '../../lib/studioPages';
import type { StudioArtRecord, StudioFormat } from '../../types/studio';
import type { InstagramConfig, PixOfferConfig } from '../../types/worship';
import { StudioArtThumbnail } from './StudioArtThumbnail';
import { StudioTemplateThumbnail } from './StudioTemplateThumbnail';

interface StudioHomeScreenProps {
  variant: 'mobile' | 'desktop';
  arts: StudioArtRecord[];
  defaultFormat: StudioFormat;
  pixConfig?: PixOfferConfig;
  instagramConfig?: InstagramConfig;
  churchLogoId?: string | null;
  churchName?: string;
  brandIconSrc?: string;
  /** Optional mobile standalone theme switch */
  themeMode?: 'dark' | 'light';
  onToggleTheme?: () => void;
  /** Optional mobile standalone install action (iconOnly button) */
  installActionSlot?: ReactNode;
  /** Optional desktop return button to main Lumina workspace */
  onBackToLumina?: () => void;
  /** Optional quick button to jump straight back to current active art */
  activeArtName?: string | null;
  onResumeActiveArt?: () => void;
  /** Primary actions */
  onCreateBlank: (format: StudioFormat) => void;
  onOpenArt: (artId: string) => void;
  onDuplicateArt: (record: StudioArtRecord) => void;
  onDeleteArt: (artId: string) => void;
  onRenameArt?: (artId: string, nextName: string) => void;
  onUseTemplate: (templateId: string, format: StudioFormat) => void;
  onBrowseAllTemplates: () => void;
  onOpenPsdImport?: () => void;
  onImportProjectFile?: (file: File) => void;
}

const FEATURED_TEMPLATE_LIMIT_MOBILE = 6;
const FEATURED_TEMPLATE_LIMIT_DESKTOP = 8;

const CURATED_FEATURED_IDS: string[] = [
  'pack-2',
  'pack-flyer-gospel-live',
  'pack-culto-domingo',
  'pack-flyer-gospel-igreja-culto-da-virada-psd-feed-2',
  'pack-65-flyer-de-agendas-2024-josue-henrique',
  'pack-60-domingo-da-familia',
  'pack-62-conecta-jovem',
  'pack-culto-kids',
  'pack-41-flyer-santa-ceia-ad-viga-vigario-geral',
  'pack-42-culto-das-rosas-pr-gedson',
];

function formatRelativeTime(timestamp: number): string {
  const safeTs = Number.isFinite(timestamp) && timestamp > 0 ? timestamp : Date.now();
  const diffSec = Math.max(0, Math.round((Date.now() - safeTs) / 1000));
  if (diffSec < 60) return 'Agora mesmo';
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `Há ${diffMin} min`;
  const diffHours = Math.round(diffMin / 60);
  if (diffHours < 24) return `Há ${diffHours}h`;
  const diffDays = Math.round(diffHours / 24);
  if (diffDays === 1) return 'Ontem';
  if (diffDays < 30) return `Há ${diffDays}d`;
  try {
    return new Date(safeTs).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
  } catch {
    return '';
  }
}

function getFormatPreviewBoxClass(fmt: StudioFormat): string {
  switch (fmt) {
    case '9:16':
      return 'h-16 w-9';
    case '4:5':
      return 'h-16 w-[51px]';
    case '1:1':
      return 'h-14 w-14';
    case '16:9':
      return 'h-10 w-[72px]';
  }
}

function pickFeaturedTemplates(
  filter: 'all' | StudioFormat,
  limit: number
): StudioTemplateDef[] {
  const pool =
    filter === 'all'
      ? STUDIO_TEMPLATES
      : STUDIO_TEMPLATES.filter((t) =>
          t.nativeFormat ? t.nativeFormat === filter : true
        );

  if (filter === 'all') {
    const byId = new Map(pool.map((t) => [t.id, t]));
    const curated: StudioTemplateDef[] = [];
    for (const id of CURATED_FEATURED_IDS) {
      const hit = byId.get(id);
      if (hit) curated.push(hit);
    }
    for (const tpl of pool) {
      if (curated.length >= limit) break;
      if (!curated.some((c) => c.id === tpl.id)) {
        curated.push(tpl);
      }
    }
    return curated.slice(0, limit);
  }

  // Prefer native matching PSD-backed templates first for this format
  const nativeWithPreview = pool.filter(
    (t) => t.nativeFormat === filter && Boolean(t.previewImageUrl)
  );
  const rest = pool.filter((t) => !nativeWithPreview.includes(t));
  return [...nativeWithPreview, ...rest].slice(0, limit);
}

export function StudioHomeScreen({
  variant,
  arts,
  defaultFormat,
  pixConfig,
  instagramConfig,
  churchLogoId,
  churchName,
  brandIconSrc,
  themeMode,
  onToggleTheme,
  installActionSlot,
  onBackToLumina,
  activeArtName,
  onResumeActiveArt,
  onCreateBlank,
  onOpenArt,
  onDuplicateArt,
  onDeleteArt,
  onRenameArt,
  onUseTemplate,
  onBrowseAllTemplates,
  onOpenPsdImport,
  onImportProjectFile,
}: StudioHomeScreenProps) {
  const isMobile = variant === 'mobile';
  const [searchQuery, setSearchQuery] = useState('');
  const [templateFilter, setTemplateFilter] = useState<'all' | StudioFormat>('all');
  const [menuArtId, setMenuArtId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renamingValue, setRenamingValue] = useState('');
  const menuHostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuArtId && !confirmDeleteId) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (menuHostRef.current && !menuHostRef.current.contains(e.target as Node)) {
        setMenuArtId(null);
        setConfirmDeleteId(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuArtId(null);
        setConfirmDeleteId(null);
      }
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKey);
    };
  }, [menuArtId, confirmDeleteId]);

  const sortedFilteredArts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sorted = [...arts].sort((a, b) => (b.updatedAt || b.draft.updatedAt || 0) - (a.updatedAt || a.draft.updatedAt || 0));
    if (!q) return sorted;
    return sorted.filter(
      (rec) =>
        rec.draft.name.toLowerCase().includes(q) ||
        rec.draft.format.toLowerCase().includes(q)
    );
  }, [arts, searchQuery]);

  const featuredLimit = isMobile
    ? FEATURED_TEMPLATE_LIMIT_MOBILE
    : FEATURED_TEMPLATE_LIMIT_DESKTOP;

  const featuredTemplates = useMemo(
    () => pickFeaturedTemplates(templateFilter, featuredLimit),
    [templateFilter, featuredLimit]
  );

  const commitRename = () => {
    if (!renamingId || !onRenameArt) {
      setRenamingId(null);
      return;
    }
    const trimmed = renamingValue.trim();
    if (trimmed) {
      onRenameArt(renamingId, trimmed);
    }
    setRenamingId(null);
    setRenamingValue('');
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-studio-bg text-studio-text">
      {/* Clean Single-Line Top Bar */}
      <header className="shrink-0 border-b border-studio-border bg-studio-surface/95 backdrop-blur-md">
        <div
          className={`mx-auto flex h-14 w-full max-w-[1440px] items-center justify-between gap-3 ${
            isMobile ? 'px-3.5' : 'px-6 lg:px-8'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            {!isMobile && onBackToLumina && (
              <button
                type="button"
                onClick={onBackToLumina}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-surface px-3 text-xs font-semibold text-studio-text transition-colors hover:border-blue-500/60 hover:bg-studio-elevated"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Voltar ao Lumina
              </button>
            )}
            {brandIconSrc ? (
              <img
                src={brandIconSrc}
                alt="Lumina Studio"
                className="h-8 w-8 shrink-0 rounded-lg border border-studio-border object-cover"
              />
            ) : (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600/12 text-blue-600 dark:text-blue-400">
                <Sparkles className="h-4 w-4" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold leading-tight tracking-tight text-studio-text sm:text-base">
                Lumina Studio
              </h1>
            </div>
          </div>

          {/* Desktop centered quick search */}
          {!isMobile && (
            <div className="relative hidden max-w-sm flex-1 md:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-studio-muted" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar nos designs recentes..."
                aria-label="Buscar nos designs recentes"
                className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg pl-9 pr-8 text-xs text-studio-text placeholder:text-studio-muted focus:border-blue-500 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Limpar busca"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-studio-muted hover:text-studio-text"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}

          <div className="flex shrink-0 items-center gap-2">
            {installActionSlot}
            {isMobile && onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={themeMode === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-studio-border bg-studio-surface text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text"
              >
                {themeMode === 'dark' ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>
            )}
            {!isMobile && onResumeActiveArt && activeArtName && (
              <button
                type="button"
                onClick={onResumeActiveArt}
                className="hidden h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-surface px-3 text-xs font-medium text-studio-text transition-colors hover:bg-studio-elevated lg:inline-flex"
              >
                Voltar à arte
              </button>
            )}
            <button
              type="button"
              onClick={() => onCreateBlank(defaultFormat)}
              className={`inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-600 font-semibold text-white shadow-sm transition-transform hover:bg-blue-500 active:scale-[0.98] ${
                isMobile ? 'h-10 px-3.5 text-xs' : 'h-9 px-4 text-xs'
              }`}
            >
              <Plus className="h-4 w-4" />
              <span>Nova arte</span>
            </button>
          </div>
        </div>
      </header>

      {/* Scrollable Main Content */}
      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div
          className={`mx-auto w-full max-w-[1440px] space-y-8 pb-10 pt-5 ${
            isMobile ? 'px-3.5' : 'px-6 lg:px-8 lg:pt-7'
          }`}
        >
          {/* Mobile quick search right under header */}
          {isMobile && arts.length > 0 && (
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-studio-muted" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar nos designs recentes..."
                aria-label="Buscar nos designs recentes"
                className="h-11 w-full rounded-xl border border-studio-border bg-studio-surface pl-10 pr-10 text-sm text-studio-text placeholder:text-studio-muted focus:border-blue-500 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Limpar busca"
                  className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-studio-muted hover:text-studio-text"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          )}

          {/* Block 1: Create New by Format */}
          <section aria-labelledby="studio-home-formats-heading" className="space-y-3.5">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2
                  id="studio-home-formats-heading"
                  className="text-base font-bold tracking-tight text-studio-text sm:text-lg"
                >
                  Criar novo
                </h2>
                <p className="text-xs text-studio-muted">
                  Comece do zero no formato certo para redes sociais ou projeção.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {onOpenPsdImport && (
                  <button
                    type="button"
                    onClick={onOpenPsdImport}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-surface font-medium text-studio-text transition-colors hover:border-blue-500/60 hover:bg-studio-elevated ${
                      isMobile ? 'h-10 px-3 text-xs' : 'h-8 px-3 text-xs'
                    }`}
                  >
                    <FileUp className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                    Importar PSD
                  </button>
                )}
                {onImportProjectFile && (
                  <label
                    className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-surface font-medium text-studio-text transition-colors hover:border-blue-500/60 hover:bg-studio-elevated ${
                      isMobile ? 'h-10 px-3 text-xs' : 'h-8 px-3 text-xs'
                    }`}
                  >
                    <FolderOpen className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                    Abrir arquivo
                    <input
                      type="file"
                      accept=".json,.lumina-art.json,application/json"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) onImportProjectFile(file);
                        e.currentTarget.value = '';
                      }}
                    />
                  </label>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
              {STUDIO_FORMAT_ORDER.map((fmt) => {
                const meta = getStudioFormatMeta(fmt);
                const boxClass = getFormatPreviewBoxClass(fmt);
                return (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => onCreateBlank(fmt)}
                    className="group flex flex-col items-start rounded-2xl border border-studio-border bg-studio-surface p-3.5 text-left transition-all hover:border-blue-500/60 hover:bg-studio-elevated active:scale-[0.99] sm:p-4"
                  >
                    <div className="mb-3 flex h-20 w-full items-center justify-center rounded-xl bg-studio-bg transition-colors group-hover:bg-blue-600/[0.06]">
                      <div
                        className={`flex items-center justify-center rounded-md border-2 border-dashed border-studio-muted/45 bg-studio-surface transition-all group-hover:border-blue-500 group-hover:bg-blue-600/10 ${boxClass}`}
                      >
                        <Plus className="h-4 w-4 text-studio-muted transition-colors group-hover:text-blue-600 dark:group-hover:text-blue-400" />
                      </div>
                    </div>
                    <span className="text-sm font-bold leading-tight text-studio-text">
                      {meta.label}
                    </span>
                    <span className="mt-0.5 text-[11px] tabular-nums text-studio-muted">
                      {meta.width}×{meta.height}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Block 2: Recent Saved Designs */}
          <section aria-labelledby="studio-home-recents-heading" className="space-y-3.5">
            <div className="flex items-end justify-between gap-2">
              <div>
                <h2
                  id="studio-home-recents-heading"
                  className="text-base font-bold tracking-tight text-studio-text sm:text-lg"
                >
                  Designs recentes
                  {arts.length > 0 && (
                    <span className="ml-2 text-xs font-medium tabular-nums text-studio-muted">
                      {sortedFilteredArts.length}
                    </span>
                  )}
                </h2>
                <p className="text-xs text-studio-muted">
                  Toque para continuar editando. Tudo fica salvo localmente neste aparelho.
                </p>
              </div>
              {arts.length > 0 && onResumeActiveArt && activeArtName && isMobile && (
                <button
                  type="button"
                  onClick={onResumeActiveArt}
                  className="inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold text-blue-600 transition-colors hover:bg-blue-600/10 dark:text-blue-400"
                >
                  Continuar <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {arts.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-studio-border bg-studio-surface/60 px-6 py-10 text-center">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600/10 text-blue-600 dark:text-blue-400">
                  <Sparkles className="h-6 w-6" />
                </div>
                <p className="text-sm font-semibold text-studio-text">
                  Nenhum design salvo ainda
                </p>
                <p className="mt-1 max-w-sm text-xs leading-relaxed text-studio-muted">
                  Escolha um formato acima para criar sua primeira arte ou selecione um dos modelos prontos em destaque logo abaixo.
                </p>
              </div>
            ) : sortedFilteredArts.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-studio-border bg-studio-surface px-6 py-8 text-center">
                <p className="text-sm font-semibold text-studio-text">
                  Nenhum resultado para “{searchQuery.trim()}”
                </p>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="mt-3 inline-flex h-10 items-center rounded-xl border border-studio-border bg-studio-bg px-4 text-xs font-semibold text-studio-text hover:bg-studio-elevated"
                >
                  Limpar busca
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
                {sortedFilteredArts.map((rec) => {
                  const dims = getStudioArtDimensions(rec.draft);
                  const pageCount = getArtPages(rec.draft).length;
                  const metaParts = [
                    dims.shortLabel,
                    formatRelativeTime(rec.updatedAt || rec.draft.updatedAt),
                    pageCount > 1 ? `${pageCount} págs` : null,
                  ].filter(Boolean);
                  const isMenuOpen = menuArtId === rec.id;
                  const isConfirmingDelete = confirmDeleteId === rec.id;
                  const isRenaming = renamingId === rec.id;

                  return (
                    <article
                      key={rec.id}
                      className="group relative flex flex-col rounded-2xl border border-studio-border bg-studio-surface p-2 transition-all hover:border-blue-500/50 hover:shadow-sm"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenArt(rec.id)}
                        className="block w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-studio-surface rounded-xl"
                      >
                        <StudioArtThumbnail
                          art={rec.draft}
                          pixConfig={pixConfig}
                          instagramConfig={instagramConfig}
                          churchLogoId={churchLogoId}
                          churchName={churchName}
                        />
                      </button>

                      <div className="mt-2.5 flex items-start justify-between gap-1 px-1 pb-1">
                        <div className="min-w-0 flex-1">
                          {isRenaming ? (
                            <div className="flex items-center gap-1">
                              <input
                                autoFocus
                                value={renamingValue}
                                onChange={(e) => setRenamingValue(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') commitRename();
                                  if (e.key === 'Escape') setRenamingId(null);
                                }}
                                onBlur={commitRename}
                                className="h-8 w-full min-w-0 rounded-md border border-blue-500 bg-studio-bg px-2 text-xs font-semibold text-studio-text focus:outline-none"
                              />
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onOpenArt(rec.id)}
                              className="block w-full truncate text-left text-[13px] font-semibold leading-snug text-studio-text hover:text-blue-600 dark:hover:text-blue-400"
                            >
                              {rec.draft.name}
                            </button>
                          )}
                          <p className="mt-0.5 truncate text-[11px] tabular-nums text-studio-muted">
                            {metaParts.join(' · ')}
                          </p>
                        </div>

                        <div
                          ref={isMenuOpen ? menuHostRef : undefined}
                          className="relative shrink-0"
                        >
                          <button
                            type="button"
                            aria-label={`Ações para ${rec.draft.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDeleteId(null);
                              setMenuArtId(isMenuOpen ? null : rec.id);
                            }}
                            className={`flex items-center justify-center rounded-lg text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text ${
                              isMobile ? 'h-9 w-9' : 'h-8 w-8'
                            }`}
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>

                          {isMenuOpen && (
                            <div className="absolute bottom-full right-0 z-30 mb-1.5 w-48 overflow-hidden rounded-xl border border-studio-border bg-studio-surface p-1 shadow-xl">
                              {isConfirmingDelete ? (
                                <div className="space-y-1.5 p-1.5">
                                  <p className="text-[11px] font-medium leading-snug text-studio-text">
                                    Excluir esta arte?
                                  </p>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onDeleteArt(rec.id);
                                        setConfirmDeleteId(null);
                                        setMenuArtId(null);
                                      }}
                                      className="h-9 flex-1 rounded-lg bg-red-600 text-xs font-semibold text-white hover:bg-red-500"
                                    >
                                      Excluir
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="h-9 flex-1 rounded-lg border border-studio-border bg-studio-bg text-xs font-medium text-studio-text hover:bg-studio-elevated"
                                    >
                                      Cancelar
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setMenuArtId(null);
                                      onOpenArt(rec.id);
                                    }}
                                    className="flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium text-studio-text hover:bg-studio-elevated"
                                  >
                                    <FolderOpen className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                                    Abrir no editor
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setMenuArtId(null);
                                      onDuplicateArt(rec);
                                    }}
                                    className="flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium text-studio-text hover:bg-studio-elevated"
                                  >
                                    <Copy className="h-3.5 w-3.5 text-studio-muted" />
                                    Duplicar
                                  </button>
                                  {onRenameArt && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setMenuArtId(null);
                                        setRenamingId(rec.id);
                                        setRenamingValue(rec.draft.name);
                                      }}
                                      className="flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium text-studio-text hover:bg-studio-elevated"
                                    >
                                      <Pencil className="h-3.5 w-3.5 text-studio-muted" />
                                      Renomear
                                    </button>
                                  )}
                                  <div className="my-1 border-t border-studio-border" />
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(rec.id)}
                                    className="flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium text-red-600 hover:bg-red-500/10 dark:text-red-400"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    Excluir
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Block 3: Featured Ready Templates */}
          <section aria-labelledby="studio-home-templates-heading" className="space-y-3.5">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2
                  id="studio-home-templates-heading"
                  className="text-base font-bold tracking-tight text-studio-text sm:text-lg"
                >
                  Modelos em destaque
                </h2>
                <p className="text-xs text-studio-muted">
                  Comece com uma arte pronta e personalize textos, fotos e cores.
                </p>
              </div>
              <button
                type="button"
                onClick={onBrowseAllTemplates}
                className="inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold text-blue-600 transition-colors hover:bg-blue-600/10 dark:text-blue-400"
              >
                Ver todos ({STUDIO_TEMPLATES.length})
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Subtle inline format filter (no pill soup) */}
            <div className="flex items-center gap-1 overflow-x-auto border-b border-studio-border pb-px">
              {(['all', ...STUDIO_FORMAT_ORDER] as Array<'all' | StudioFormat>).map((fmt) => {
                const active = templateFilter === fmt;
                const label = fmt === 'all' ? 'Todos' : getStudioFormatMeta(fmt).shortLabel;
                return (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setTemplateFilter(fmt)}
                    className={`relative whitespace-nowrap px-3 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'text-blue-600 dark:text-blue-400'
                        : 'text-studio-muted hover:text-studio-text'
                    }`}
                  >
                    {label}
                    {active && (
                      <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-blue-600 dark:bg-blue-400" />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
              {featuredTemplates.map((tpl) => {
                const targetFmt: StudioFormat =
                  templateFilter === 'all'
                    ? tpl.nativeFormat ?? defaultFormat
                    : templateFilter;
                const isPsdPack = Boolean(tpl.previewImageUrl);
                const metaLabel = `${targetFmt} · ${isPsdPack ? 'Modelo PSD' : 'Modelo pronto'}`;

                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => onUseTemplate(tpl.id, targetFmt)}
                    className="group flex flex-col rounded-2xl border border-studio-border bg-studio-surface p-2 text-left transition-all hover:border-blue-500/50 hover:shadow-sm active:scale-[0.99]"
                  >
                    <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl bg-studio-bg p-2.5">
                      <div
                        className={`relative overflow-hidden rounded-md shadow-sm ring-1 ring-black/10 dark:ring-white/10 ${
                          targetFmt === '16:9'
                            ? 'w-full'
                            : targetFmt === '1:1'
                              ? 'w-full'
                              : 'h-full'
                        }`}
                        style={{
                          aspectRatio: `${getStudioFormatMeta(targetFmt).width} / ${getStudioFormatMeta(targetFmt).height}`,
                          maxWidth: '100%',
                          maxHeight: '100%',
                        }}
                      >
                        <StudioTemplateThumbnail
                          templateId={tpl.id}
                          format={targetFmt}
                          fallbackBgCss={tpl.previewBgCss}
                          pixConfig={pixConfig}
                          instagramConfig={instagramConfig}
                          churchLogoId={churchLogoId}
                          churchName={churchName}
                        />
                      </div>
                    </div>
                    <div className="mt-2.5 px-1 pb-1">
                      <p className="truncate text-[13px] font-semibold leading-snug text-studio-text group-hover:text-blue-600 dark:group-hover:text-blue-400">
                        {tpl.name}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-studio-muted">
                        {metaLabel}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
