import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  Check,
  Copy,
  FileUp,
  Folder,
  FolderOpen,
  FolderPlus,
  Heart,
  Layers,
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
import {
  STUDIO_PRINCIPAL_TEMPLATES,
  STUDIO_TEMPLATES,
  type StudioTemplateDef,
} from '../../data/studioTemplates';
import { useStudioFavorites } from '../../lib/studioFavorites';
import { STUDIO_FORMAT_ORDER, getStudioArtDimensions, getStudioFormatMeta } from '../../lib/studioFormats';
import {
  STUDIO_FOLDER_COLORS,
  createStudioFolder,
  createUserTemplateFromArt,
  deleteStudioFolder,
  instantiateArtFromUserTemplate,
  loadStudioFolders,
  loadUserTemplates,
  renameStudioFolder,
  saveStudioFolders,
  saveUserTemplates,
  updateStudioFolderColor,
  type StudioFolder,
  type StudioUserTemplate,
} from '../../lib/studioLibrary';
import { getArtPages } from '../../lib/studioPages';
import type { StudioArtRecord, StudioFormat } from '../../types/studio';
import type { InstagramConfig, PixOfferConfig } from '../../types/worship';
import { useTemplateRemovalSelection } from '../../hooks/useTemplateRemovalSelection';
import { OfflineTemplatesStatusRow } from './OfflineTemplatesStatusRow';
import { StudioArtThumbnail } from './StudioArtThumbnail';
import { StudioSeriesGeneratorModal } from './StudioSeriesGeneratorModal';
import { StudioTemplateThumbnail } from './StudioTemplateThumbnail';
import { TemplateRemovalBar } from './TemplateRemovalBar';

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
  /** Optional library enhancements (all backwards-compatible) */
  folders?: StudioFolder[];
  onFoldersChange?: (next: StudioFolder[]) => void;
  onInstantiateUserTemplate?: (template: StudioUserTemplate, createdArt: StudioArtRecord) => void;
  onMoveArtToFolder?: (artId: string, folderId: string | null) => void;
  onGeneratedSeries?: (records: StudioArtRecord[], folder: StudioFolder | null) => void;
}

type HomeFilterTab = 'all' | 'contadores' | 'favorites' | 'templates' | 'folders';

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

function pickFeaturedTemplates(limit: number): StudioTemplateDef[] {
  const byId = new Map(STUDIO_PRINCIPAL_TEMPLATES.map((t) => [t.id, t]));
  const curated: StudioTemplateDef[] = [];
  for (const id of CURATED_FEATURED_IDS) {
    const hit = byId.get(id);
    if (hit) curated.push(hit);
  }
  for (const tpl of STUDIO_PRINCIPAL_TEMPLATES) {
    if (curated.length >= limit) break;
    if (!curated.some((c) => c.id === tpl.id)) {
      curated.push(tpl);
    }
  }
  return curated.slice(0, limit);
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
  folders: foldersProp,
  onFoldersChange,
  onInstantiateUserTemplate,
  onMoveArtToFolder,
  onGeneratedSeries,
}: StudioHomeScreenProps) {
  const isMobile = variant === 'mobile';
  const { favorites, toggle: toggleFavorite, isFavorite } = useStudioFavorites();
  const templateRemoval = useTemplateRemovalSelection();
  const [homeTab, setHomeTab] = useState<HomeFilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [newArtModalOpen, setNewArtModalOpen] = useState(false);
  const [menuArtId, setMenuArtId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renamingValue, setRenamingValue] = useState('');
  const [localFolders, setLocalFolders] = useState<StudioFolder[]>(() => loadStudioFolders());
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderColor, setNewFolderColor] = useState<string>(STUDIO_FOLDER_COLORS[0]);
  const [folderEditorOpen, setFolderEditorOpen] = useState(false);
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [renamingFolderValue, setRenamingFolderValue] = useState('');
  const [userTemplates, setUserTemplates] = useState<StudioUserTemplate[]>(() => loadUserTemplates());
  const [confirmDeleteTplId, setConfirmDeleteTplId] = useState<string | null>(null);
  const [seriesBaseArt, setSeriesBaseArt] = useState<StudioArtRecord | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const menuHostRef = useRef<HTMLDivElement | null>(null);

  const folders = foldersProp ?? localFolders;

  const commitFolders = (next: StudioFolder[]) => {
    setLocalFolders(next);
    saveStudioFolders(next);
    onFoldersChange?.(next);
  };

  const showNotice = (msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 2600);
  };

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!menuArtId && !confirmDeleteId && !newArtModalOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (
        (menuArtId || confirmDeleteId) &&
        menuHostRef.current &&
        !menuHostRef.current.contains(e.target as Node)
      ) {
        setMenuArtId(null);
        setConfirmDeleteId(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuArtId(null);
        setConfirmDeleteId(null);
        setNewArtModalOpen(false);
      }
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKey);
    };
  }, [menuArtId, confirmDeleteId, newArtModalOpen]);

  const folderMap = useMemo(() => new Map(folders.map((f) => [f.id, f])), [folders]);

  const sortedFilteredArts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sorted = [...arts].sort(
      (a, b) => (b.updatedAt || b.draft.updatedAt || 0) - (a.updatedAt || a.draft.updatedAt || 0)
    );
    return sorted.filter((rec) => {
      if (homeTab === 'contadores') {
        const isCountdownArt =
          rec.draft.category === 'contagem' ||
          rec.draft.layers.some((l) => l.kind === 'countdown');
        if (!isCountdownArt) return false;
      }
      if (homeTab === 'folders' && selectedFolderId) {
        if (selectedFolderId === '__unfiled__') {
          if (rec.draft.folderId && folderMap.has(rec.draft.folderId)) return false;
        } else if (rec.draft.folderId !== selectedFolderId) {
          return false;
        }
      }
      if (!q) return true;
      const folderName = rec.draft.folderId ? folderMap.get(rec.draft.folderId)?.name ?? '' : '';
      return (
        rec.draft.name.toLowerCase().includes(q) ||
        rec.draft.format.toLowerCase().includes(q) ||
        folderName.toLowerCase().includes(q)
      );
    });
  }, [arts, searchQuery, homeTab, selectedFolderId, folderMap]);

  const featuredLimit = isMobile
    ? FEATURED_TEMPLATE_LIMIT_MOBILE
    : FEATURED_TEMPLATE_LIMIT_DESKTOP;

  const featuredTemplates = useMemo(
    () => pickFeaturedTemplates(featuredLimit),
    [featuredLimit]
  );

  const countdownTemplatesCount = useMemo(
    () => STUDIO_TEMPLATES.filter((t) => t.category === 'contagem').length,
    []
  );

  const filteredBuiltinTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q && homeTab === 'all') return featuredTemplates;
    const pool =
      homeTab === 'favorites'
        ? STUDIO_TEMPLATES.filter((t) => favorites.templates.includes(t.id))
        : homeTab === 'contadores'
          ? [...STUDIO_TEMPLATES.filter((t) => t.category === 'contagem')].sort((a, b) => {
              const aNy = a.id.startsWith('real-contagem-ano-novo') ? 0 : 1;
              const bNy = b.id.startsWith('real-contagem-ano-novo') ? 0 : 1;
              return aNy - bNy;
            })
          : STUDIO_TEMPLATES;
    if (!q) return pool;
    return pool
      .filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          (t.description ?? '').toLowerCase().includes(q) ||
          (t.category ?? '').toLowerCase().includes(q) ||
          (t.nativeFormat ?? '').toLowerCase().includes(q)
      )
      .slice(0, isMobile ? 12 : 20);
  }, [searchQuery, homeTab, featuredTemplates, favorites.templates, isMobile]);

  const filteredUserTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const pool =
      homeTab === 'favorites'
        ? userTemplates.filter((t) => favorites.templates.includes(t.id))
        : userTemplates;
    if (!q) return pool;
    return pool.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.format.toLowerCase().includes(q)
    );
  }, [userTemplates, searchQuery, homeTab, favorites.templates]);

  const favoritesCount = useMemo(() => {
    const builtinSet = new Set(STUDIO_TEMPLATES.map((t) => t.id));
    const userSet = new Set(userTemplates.map((t) => t.id));
    return favorites.templates.filter((id) => builtinSet.has(id) || userSet.has(id)).length;
  }, [favorites.templates, userTemplates]);

  const handleSaveAsUserTemplate = (rec: StudioArtRecord) => {
    const tpl = createUserTemplateFromArt(rec.draft, rec.draft.name, rec.draft.category);
    const next = [tpl, ...userTemplates];
    setUserTemplates(next);
    saveUserTemplates(next);
    showNotice(`“${tpl.name}” salvo em Meus Modelos`);
  };

  const handleUseUserTemplate = (tpl: StudioUserTemplate) => {
    const art = instantiateArtFromUserTemplate(tpl);
    const now = Date.now();
    const record: StudioArtRecord = {
      id: art.id,
      draft: art,
      published: null,
      publishedAt: null,
      updatedAt: now,
    };
    if (onInstantiateUserTemplate) {
      onInstantiateUserTemplate(tpl, record);
    } else {
      showNotice(`Modelo “${tpl.name}” pronto para uso`);
    }
  };

  const handleDeleteUserTemplate = (tplId: string) => {
    const next = userTemplates.filter((t) => t.id !== tplId);
    setUserTemplates(next);
    saveUserTemplates(next);
    setConfirmDeleteTplId(null);
    showNotice('Modelo removido');
  };

  const handleCreateFolder = () => {
    const clean = newFolderName.trim();
    if (!clean) return;
    const created = createStudioFolder(clean, newFolderColor);
    const next = [created, ...folders];
    commitFolders(next);
    setSelectedFolderId(created.id);
    setNewFolderName('');
    setFolderEditorOpen(false);
    showNotice(`Pasta “${created.name}” criada`);
  };

  const handleCommitRenameFolder = (folderId: string) => {
    const clean = renamingFolderValue.trim();
    if (clean) {
      commitFolders(renameStudioFolder(folders, folderId, clean));
    }
    setRenamingFolderId(null);
    setRenamingFolderValue('');
  };

  const handleDeleteFolder = (folderId: string) => {
    const next = deleteStudioFolder(folders, folderId);
    commitFolders(next);
    if (selectedFolderId === folderId) setSelectedFolderId(null);
    showNotice('Pasta excluída');
  };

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
                placeholder="Buscar artes, pastas e modelos..."
                aria-label="Buscar artes, pastas e modelos"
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
              onClick={() => setNewArtModalOpen(true)}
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
          {isMobile && (
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-studio-muted" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar artes, pastas e modelos..."
                aria-label="Buscar artes, pastas e modelos"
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

          {/* Hairline filter tabs (no pill boxes) */}
          <nav
            aria-label="Filtros da biblioteca"
            className="flex items-center gap-5 overflow-x-auto border-b border-studio-border no-scrollbar"
          >
            {(
              [
                { id: 'all', label: 'Tudo', count: arts.length },
                { id: 'contadores', label: 'Contadores', count: countdownTemplatesCount },
                { id: 'favorites', label: 'Favoritos', count: favoritesCount },
                { id: 'templates', label: 'Meus Modelos', count: userTemplates.length },
                { id: 'folders', label: 'Pastas e Séries', count: folders.length },
              ] as Array<{ id: HomeFilterTab; label: string; count: number }>
            ).map((tab) => {
              const active = homeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setHomeTab(tab.id)}
                  className={`relative shrink-0 whitespace-nowrap pb-2.5 pt-1 text-xs font-semibold transition-colors sm:text-[13px] ${
                    isMobile ? 'min-h-[44px]' : 'h-9'
                  } ${
                    active
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-studio-muted hover:text-studio-text'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.count > 0 && (
                    <span className="ml-1.5 text-[11px] font-medium tabular-nums text-studio-muted">
                      {tab.count}
                    </span>
                  )}
                  {active && (
                    <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-blue-600 dark:bg-blue-400" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Inline ephemeral notice */}
          {notice && (
            <div className="flex items-center gap-2 border-b border-blue-500/30 pb-2 text-xs font-medium text-blue-600 dark:text-blue-400">
              <Check className="h-3.5 w-3.5 shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          {/* Folder manager inside Pastas e Séries tab */}
          {homeTab === 'folders' && (
            <section aria-label="Pastas e séries" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedFolderId(null)}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium transition-colors ${
                      isMobile ? 'h-10' : 'h-8'
                    } ${
                      selectedFolderId === null
                        ? 'bg-blue-600/12 text-blue-600 dark:text-blue-400'
                        : 'text-studio-muted hover:bg-studio-elevated hover:text-studio-text'
                    }`}
                  >
                    Todas <span className="tabular-nums opacity-75">{arts.length}</span>
                  </button>
                  {folders.map((folder) => {
                    const active = selectedFolderId === folder.id;
                    const count = arts.filter((a) => a.draft.folderId === folder.id).length;
                    const isEditing = renamingFolderId === folder.id;
                    return (
                      <div
                        key={folder.id}
                        className={`inline-flex items-center gap-1 rounded-lg px-2 transition-colors ${
                          isMobile ? 'h-10' : 'h-8'
                        } ${
                          active
                            ? 'bg-studio-elevated text-studio-text ring-1 ring-blue-500/40'
                            : 'text-studio-muted hover:bg-studio-elevated hover:text-studio-text'
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: folder.color || STUDIO_FOLDER_COLORS[0] }}
                        />
                        {isEditing ? (
                          <input
                            autoFocus
                            value={renamingFolderValue}
                            onChange={(e) => setRenamingFolderValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleCommitRenameFolder(folder.id);
                              if (e.key === 'Escape') setRenamingFolderId(null);
                            }}
                            onBlur={() => handleCommitRenameFolder(folder.id)}
                            className="h-6 w-28 rounded bg-studio-bg px-1.5 text-xs font-medium text-studio-text focus:outline-none focus:ring-1 focus:ring-blue-500"
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSelectedFolderId(folder.id)}
                            className="whitespace-nowrap text-xs font-medium"
                          >
                            {folder.name}
                            <span className="ml-1.5 text-[11px] tabular-nums opacity-70">
                              {count}
                            </span>
                          </button>
                        )}
                        {active && !isEditing && (
                          <div className="ml-0.5 flex items-center gap-0.5 border-l border-studio-border pl-1">
                            <button
                              type="button"
                              aria-label={`Renomear pasta ${folder.name}`}
                              onClick={() => {
                                setRenamingFolderId(folder.id);
                                setRenamingFolderValue(folder.name);
                              }}
                              className="flex h-6 w-6 items-center justify-center rounded text-studio-muted hover:text-studio-text"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Trocar cor da pasta ${folder.name}`}
                              onClick={() => {
                                const idx = STUDIO_FOLDER_COLORS.indexOf(
                                  (folder.color || STUDIO_FOLDER_COLORS[0]) as (typeof STUDIO_FOLDER_COLORS)[number]
                                );
                                const nextColor =
                                  STUDIO_FOLDER_COLORS[(idx + 1) % STUDIO_FOLDER_COLORS.length];
                                commitFolders(updateStudioFolderColor(folders, folder.id, nextColor));
                              }}
                              className="flex h-6 w-6 items-center justify-center rounded hover:bg-studio-bg"
                            >
                              <span
                                className="h-2.5 w-2.5 rounded-full ring-1 ring-black/20 dark:ring-white/25"
                                style={{ backgroundColor: folder.color || STUDIO_FOLDER_COLORS[0] }}
                              />
                            </button>
                            <button
                              type="button"
                              aria-label={`Excluir pasta ${folder.name}`}
                              onClick={() => handleDeleteFolder(folder.id)}
                              className="flex h-6 w-6 items-center justify-center rounded text-studio-muted hover:text-red-500"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setFolderEditorOpen((v) => !v)}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-surface px-3 text-xs font-medium text-studio-text transition-colors hover:border-blue-500/60 hover:bg-studio-elevated ${
                    isMobile ? 'h-10' : 'h-8'
                  }`}
                >
                  <FolderPlus className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  Nova pasta
                </button>
              </div>

              {folderEditorOpen && (
                <div className="flex flex-wrap items-center gap-2 border-t border-studio-border pt-3">
                  <input
                    autoFocus
                    type="text"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleCreateFolder();
                      if (e.key === 'Escape') setFolderEditorOpen(false);
                    }}
                    placeholder="Nome da pasta ou série..."
                    className={`min-w-[180px] flex-1 rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text placeholder:text-studio-muted focus:border-blue-500 focus:outline-none ${
                      isMobile ? 'h-10' : 'h-8'
                    }`}
                  />
                  <div className="flex items-center gap-1.5">
                    {STUDIO_FOLDER_COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`Cor ${hex}`}
                        onClick={() => setNewFolderColor(hex)}
                        className={`h-5 w-5 rounded-full transition-transform ${
                          newFolderColor === hex
                            ? 'scale-110 ring-2 ring-studio-text ring-offset-2 ring-offset-studio-bg'
                            : 'opacity-80 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleCreateFolder}
                    disabled={!newFolderName.trim()}
                    className={`inline-flex items-center rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-40 ${
                      isMobile ? 'h-10' : 'h-8'
                    }`}
                  >
                    Criar
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Block 1: Recent Saved Designs */}
          {(homeTab === 'all' || homeTab === 'folders' || (homeTab === 'contadores' && sortedFilteredArts.length > 0)) && (
          <section aria-labelledby="studio-home-recents-heading" className="space-y-3.5">
            <div className="flex flex-wrap items-end justify-between gap-2.5">
              <div className="min-w-0">
                <h2
                  id="studio-home-recents-heading"
                  className="text-base font-bold tracking-tight text-studio-text sm:text-lg"
                >
                  {homeTab === 'contadores' ? 'Seus contadores salvos' : 'Designs recentes'}
                  {(homeTab === 'contadores' ? sortedFilteredArts.length : arts.length) > 0 && (
                    <span className="ml-2 text-xs font-medium tabular-nums text-studio-muted">
                      {sortedFilteredArts.length}
                    </span>
                  )}
                </h2>
                <p className="text-xs text-studio-muted">
                  Toque para continuar editando. Tudo fica salvo localmente neste aparelho.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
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
                {arts.length > 0 && onResumeActiveArt && activeArtName && isMobile && (
                  <button
                    type="button"
                    onClick={onResumeActiveArt}
                    className="inline-flex h-10 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold text-blue-600 transition-colors hover:bg-blue-600/10 dark:text-blue-400"
                  >
                    Continuar <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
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
                  Clique em + Nova arte para criar do zero ou selecione um dos modelos prontos em destaque logo abaixo.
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
                  const artFolder = rec.draft.folderId ? folderMap.get(rec.draft.folderId) : undefined;
                  const metaParts = [
                    dims.shortLabel,
                    formatRelativeTime(rec.updatedAt || rec.draft.updatedAt),
                    pageCount > 1 ? `${pageCount} págs` : null,
                    artFolder ? artFolder.name : null,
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
                          <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] tabular-nums text-studio-muted">
                            {artFolder && (
                              <span
                                className="h-1.5 w-1.5 shrink-0 rounded-full"
                                style={{ backgroundColor: artFolder.color || STUDIO_FOLDER_COLORS[0] }}
                              />
                            )}
                            <span className="truncate">{metaParts.join(' · ')}</span>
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
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setMenuArtId(null);
                                      setSeriesBaseArt(rec);
                                    }}
                                    className="flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium text-studio-text hover:bg-studio-elevated"
                                  >
                                    <Layers className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                                    Gerar série
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setMenuArtId(null);
                                      handleSaveAsUserTemplate(rec);
                                    }}
                                    className="flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium text-studio-text hover:bg-studio-elevated"
                                  >
                                    <BookmarkPlus className="h-3.5 w-3.5 text-studio-muted" />
                                    Salvar como modelo
                                  </button>
                                  {onMoveArtToFolder && folders.length > 0 && (
                                    <div className="my-1 border-t border-studio-border pt-1">
                                      <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wide text-studio-muted">
                                        Pasta
                                      </p>
                                      <div className="max-h-28 space-y-0.5 overflow-y-auto px-1">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setMenuArtId(null);
                                            onMoveArtToFolder(rec.id, null);
                                          }}
                                          className="flex h-7 w-full items-center gap-2 rounded-md px-2 text-left text-[11px] text-studio-muted hover:bg-studio-elevated hover:text-studio-text"
                                        >
                                          <Folder className="h-3 w-3" />
                                          Sem pasta
                                          {!rec.draft.folderId && <Check className="ml-auto h-3 w-3 text-blue-500" />}
                                        </button>
                                        {folders.map((f) => (
                                          <button
                                            key={f.id}
                                            type="button"
                                            onClick={() => {
                                              setMenuArtId(null);
                                              onMoveArtToFolder(rec.id, f.id);
                                            }}
                                            className="flex h-7 w-full items-center gap-2 rounded-md px-2 text-left text-[11px] text-studio-text hover:bg-studio-elevated"
                                          >
                                            <span
                                              className="h-2 w-2 shrink-0 rounded-full"
                                              style={{ backgroundColor: f.color || STUDIO_FOLDER_COLORS[0] }}
                                            />
                                            <span className="truncate">{f.name}</span>
                                            {rec.draft.folderId === f.id && (
                                              <Check className="ml-auto h-3 w-3 shrink-0 text-blue-500" />
                                            )}
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                  )}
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
          )}

          {/* Block 2: User-Saved Templates */}
          {(homeTab === 'templates' ||
            (homeTab === 'favorites' && filteredUserTemplates.length > 0) ||
            (homeTab === 'all' && searchQuery.trim() && filteredUserTemplates.length > 0)) && (
            <section aria-labelledby="studio-home-user-templates-heading" className="space-y-3.5">
              <div>
                <h2
                  id="studio-home-user-templates-heading"
                  className="text-base font-bold tracking-tight text-studio-text sm:text-lg"
                >
                  Meus Modelos
                  {filteredUserTemplates.length > 0 && (
                    <span className="ml-2 text-xs font-medium tabular-nums text-studio-muted">
                      {filteredUserTemplates.length}
                    </span>
                  )}
                </h2>
                <p className="text-xs text-studio-muted">
                  Modelos salvos por você a partir das suas artes. Tudo 100% offline.
                </p>
              </div>

              {filteredUserTemplates.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-studio-border bg-studio-surface/60 px-6 py-10 text-center">
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600/10 text-blue-600 dark:text-blue-400">
                    <BookmarkPlus className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-semibold text-studio-text">
                    Nenhum modelo salvo ainda
                  </p>
                  <p className="mt-1 max-w-sm text-xs leading-relaxed text-studio-muted">
                    No menu de qualquer arte recente, escolha “Salvar como modelo” para reutilizar sempre que precisar.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
                  {filteredUserTemplates.map((tpl) => {
                    const fav = isFavorite('templates', tpl.id);
                    const confirming = confirmDeleteTplId === tpl.id;
                    return (
                      <article
                        key={tpl.id}
                        className="group relative flex flex-col rounded-2xl border border-studio-border bg-studio-surface p-2 transition-all hover:border-blue-500/50 hover:shadow-sm"
                      >
                        <button
                          type="button"
                          onClick={() => handleUseUserTemplate(tpl)}
                          className="block w-full rounded-xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                        >
                          <StudioArtThumbnail
                            art={tpl.artSnapshot}
                            pixConfig={pixConfig}
                            instagramConfig={instagramConfig}
                            churchLogoId={churchLogoId}
                            churchName={churchName}
                          />
                        </button>
                        <button
                          type="button"
                          aria-label={fav ? 'Remover dos favoritos' : 'Favoritar modelo'}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFavorite('templates', tpl.id);
                          }}
                          className={`absolute right-3.5 top-3.5 flex h-8 w-8 items-center justify-center rounded-lg backdrop-blur-md transition-colors ${
                            fav
                              ? 'bg-rose-500 text-white'
                              : 'bg-black/45 text-white/90 hover:bg-black/65'
                          }`}
                        >
                          <Heart className={`h-3.5 w-3.5 ${fav ? 'fill-current' : ''}`} />
                        </button>
                        <div className="mt-2.5 flex items-center justify-between gap-1 px-1 pb-1">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-semibold leading-snug text-studio-text">
                              {tpl.name}
                            </p>
                            <p className="mt-0.5 truncate text-[11px] tabular-nums text-studio-muted">
                              {tpl.format} · Meu modelo
                            </p>
                          </div>
                          {confirming ? (
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteUserTemplate(tpl.id)}
                                className="h-7 rounded-md bg-red-600 px-2 text-[11px] font-semibold text-white"
                              >
                                Apagar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteTplId(null)}
                                className="h-7 rounded-md border border-studio-border px-1.5 text-[11px] text-studio-muted"
                              >
                                Não
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              aria-label={`Excluir modelo ${tpl.name}`}
                              onClick={() => setConfirmDeleteTplId(tpl.id)}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-studio-muted hover:bg-red-500/10 hover:text-red-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Block 3: Featured / Filtered Ready Templates */}
          {(homeTab === 'all' || homeTab === 'contadores' || homeTab === 'favorites') && (
          <section aria-labelledby="studio-home-templates-heading" className="space-y-3.5">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2
                  id="studio-home-templates-heading"
                  onClick={() => templateRemoval.registerSecretTap()}
                  className="select-none text-base font-bold tracking-tight text-studio-text sm:text-lg"
                >
                  {homeTab === 'contadores'
                    ? 'Contadores e relógios regressivos'
                    : homeTab === 'favorites'
                      ? 'Modelos favoritos'
                      : searchQuery.trim()
                        ? 'Modelos encontrados'
                        : 'Modelos em destaque'}
                </h2>
                <p className="text-xs text-studio-muted">
                  {homeTab === 'contadores'
                    ? 'Escolha a hora de término ou duração e projete no telão em tempo real.'
                    : 'Comece com uma arte pronta e personalize textos, fotos e cores.'}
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

            {templateRemoval.curationActive && (
              <TemplateRemovalBar
                selectedCount={templateRemoval.selectedCount}
                visibleCount={filteredBuiltinTemplates.length}
                exporting={templateRemoval.exporting}
                statusMessage={templateRemoval.statusMessage}
                onSelectVisible={() =>
                  templateRemoval.selectVisible(filteredBuiltinTemplates.map((t) => t.id))
                }
                onClear={templateRemoval.clearSelection}
                onExit={templateRemoval.exitCuration}
                onExportPdf={templateRemoval.generatePdfReport}
              />
            )}

            {homeTab === 'all' && !searchQuery.trim() && <OfflineTemplatesStatusRow />}

            {filteredBuiltinTemplates.length === 0 &&
            (homeTab === 'favorites' ? filteredUserTemplates.length === 0 : true) ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-studio-border bg-studio-surface/60 px-6 py-10 text-center">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-500">
                  <Heart className="h-6 w-6" />
                </div>
                <p className="text-sm font-semibold text-studio-text">
                  {homeTab === 'favorites'
                    ? 'Nenhum modelo favoritado ainda'
                    : `Nenhum modelo encontrado para “${searchQuery.trim()}”`}
                </p>
                <p className="mt-1 max-w-sm text-xs leading-relaxed text-studio-muted">
                  {homeTab === 'favorites'
                    ? 'Toque no coração em qualquer modelo para acessá-lo rapidamente aqui.'
                    : 'Tente outro termo ou abra o catálogo completo de modelos.'}
                </p>
              </div>
            ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
              {filteredBuiltinTemplates.map((tpl) => {
                const targetFmt: StudioFormat = tpl.nativeFormat ?? defaultFormat;
                const isPsdPack = Boolean(tpl.previewImageUrl);
                const isExtra = tpl.tier === 'extra';
                const metaLabel = `${targetFmt} · ${
                  isExtra ? 'Extra sob demanda' : isPsdPack ? 'Principal offline' : 'Modelo pronto'
                }`;
                const fav = isFavorite('templates', tpl.id);
                const isMarkedForRemoval =
                  templateRemoval.curationActive && templateRemoval.selectedIds.has(tpl.id);

                return (
                  <div
                    key={tpl.id}
                    className={`group relative flex flex-col rounded-2xl border bg-studio-surface p-2 text-left transition-all ${
                      isMarkedForRemoval
                        ? 'border-rose-500 ring-2 ring-rose-500/80 bg-rose-950/15'
                        : 'border-studio-border hover:border-blue-500/50 hover:shadow-sm'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (templateRemoval.curationActive) {
                          templateRemoval.toggleSelected(tpl.id);
                          return;
                        }
                        onUseTemplate(tpl.id, targetFmt);
                      }}
                      className="flex flex-1 flex-col text-left active:scale-[0.99]"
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
                        {templateRemoval.curationActive && (
                          <span
                            className={`absolute left-2 top-2 inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold shadow-sm backdrop-blur-sm ${
                              isMarkedForRemoval
                                ? 'bg-rose-600 text-white'
                                : 'border border-white/30 bg-black/65 text-white/90'
                            }`}
                          >
                            {isMarkedForRemoval ? (
                              <>
                                <Check className="h-3 w-3" />
                                Remover
                              </>
                            ) : (
                              'Marcar'
                            )}
                          </span>
                        )}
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
                    <button
                      type="button"
                      aria-label={fav ? 'Remover dos favoritos' : 'Favoritar modelo'}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavorite('templates', tpl.id);
                      }}
                      className={`absolute right-3.5 top-3.5 flex h-8 w-8 items-center justify-center rounded-lg backdrop-blur-md transition-colors ${
                        fav
                          ? 'bg-rose-500 text-white'
                          : 'bg-black/40 text-white/90 opacity-100 hover:bg-black/65 sm:opacity-0 sm:group-hover:opacity-100'
                      }`}
                    >
                      <Heart className={`h-3.5 w-3.5 ${fav ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                );
              })}
            </div>
            )}
          </section>
          )}
        </div>
      </main>

      {/* Clean Format Picker Modal (Desktop) / Bottom Sheet (Mobile) */}
      {newArtModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="studio-new-art-modal-title"
          className={
            isMobile
              ? 'fixed inset-0 z-50 flex flex-col justify-end bg-black/55 backdrop-blur-[1px]'
              : 'fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[1px]'
          }
          onClick={() => setNewArtModalOpen(false)}
        >
          <div
            className={
              isMobile
                ? 'w-full rounded-t-3xl border-t border-studio-border bg-studio-surface px-4 pb-6 pt-3 shadow-2xl'
                : 'w-full max-w-2xl rounded-2xl border border-studio-border bg-studio-surface p-6 shadow-2xl'
            }
            onClick={(e) => e.stopPropagation()}
          >
            {isMobile && (
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-studio-border" />
            )}

            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2
                  id="studio-new-art-modal-title"
                  className="text-base font-bold tracking-tight text-studio-text sm:text-lg"
                >
                  Escolha o formato
                </h2>
                <p className="mt-0.5 text-xs text-studio-muted">
                  Comece do zero no tamanho certo para redes sociais ou projeção.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNewArtModalOpen(false)}
                aria-label="Fechar seleção de formato"
                className={`flex shrink-0 items-center justify-center rounded-xl border border-studio-border bg-studio-bg text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text ${
                  isMobile ? 'h-11 w-11' : 'h-9 w-9'
                }`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-3.5">
              {STUDIO_FORMAT_ORDER.map((fmt) => {
                const meta = getStudioFormatMeta(fmt);
                const boxClass = getFormatPreviewBoxClass(fmt);
                return (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => {
                      setNewArtModalOpen(false);
                      onCreateBlank(fmt);
                    }}
                    className="group flex flex-col items-start rounded-2xl border border-studio-border bg-studio-bg/60 p-3.5 text-left transition-all hover:border-blue-500/60 hover:bg-studio-elevated active:scale-[0.98]"
                  >
                    <div className="mb-3 flex h-20 w-full items-center justify-center rounded-xl bg-studio-surface transition-colors group-hover:bg-blue-600/[0.06]">
                      <div
                        className={`flex items-center justify-center rounded-md border-2 border-dashed border-studio-muted/45 bg-studio-bg transition-all group-hover:border-blue-500 group-hover:bg-blue-600/10 ${boxClass}`}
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
          </div>
        </div>
      )}

      <StudioSeriesGeneratorModal
        open={Boolean(seriesBaseArt)}
        baseArt={seriesBaseArt?.draft ?? null}
        folders={folders}
        onClose={() => setSeriesBaseArt(null)}
        onFolderCreated={(folder) => commitFolders([folder, ...folders])}
        onGenerated={(records, folder) => {
          setSeriesBaseArt(null);
          if (onGeneratedSeries) {
            onGeneratedSeries(records, folder);
          } else {
            showNotice(`${records.length} artes geradas${folder ? ` na pasta “${folder.name}”` : ''}`);
          }
        }}
      />
    </div>
  );
}
