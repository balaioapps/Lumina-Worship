import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalSpaceAround,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalSpaceAround,
  ArrowDown,
  ArrowLeft,
  ArrowLeftRight,
  ArrowUp,
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardPaste,
  Copy,
  Crosshair,
  Dices,
  Download,
  Eye,
  EyeOff,
  FileUp,
  FlipHorizontal2,
  FlipVertical2,
  Folder,
  FolderPlus,
  Grid3x3,
  GripVertical,
  Group,
  History,
  Home,
  Keyboard,
  Layers,
  LayoutTemplate,
  Lock,
  Maximize2,
  Minus,
  MoreHorizontal,
  Paintbrush,
  Palette,
  Pause,
  Pencil,
  Play,
  Plus,
  Redo2,
  Repeat,
  RotateCcw,
  RotateCw,
  Ruler,
  Send,
  Shapes,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Ungroup,
  Unlock,
  UserRound,
  Wand2,
  X,
} from 'lucide-react';
import type { StudioFontPairing, StudioTextStylePreset } from '../../data/studioFonts';
import {
  STUDIO_TEMPLATES,
  convertArtFormat,
  createArtFromTemplate,
  createDefaultLayer,
  createEffectLayer,
  createGraphicLayer,
  createShapeVariantLayer,
} from '../../data/studioTemplates';
import {
  RANDOM_MODE_META,
  buildRandomTemplateArt,
  generateRandomArt,
  randomizeArtStyle,
  type StudioRandomMode,
} from '../../lib/studioRandomizer';
import {
  applyBrandKitToArt,
  type BrandKitApplyScope,
} from '../../lib/studioBrandKit';
import {
  STUDIO_FORMAT_ORDER,
  getStudioArtDimensions,
  getStudioFormatMeta,
} from '../../lib/studioFormats';
import {
  DRAG_DEADZONE_PX,
  extractArtQuickPalette,
} from '../../lib/studioHitTest';
import {
  createStudioFolder,
  createUserTemplateFromArt,
  instantiateArtFromUserTemplate,
  loadStudioFolders,
  loadUserTemplates,
  saveStudioFolders,
  saveUserTemplates,
  type StudioFolder,
  type StudioUserTemplate,
} from '../../lib/studioLibrary';
import {
  addArtPage,
  deleteArtPage,
  duplicateArtPage,
  getArtPages,
  moveArtPage,
  selectArtPage,
  syncActivePage,
} from '../../lib/studioPages';
import {
  SHUFFLE_VARIANT_LABELS,
  applyDesignStyleToArt,
  type StudioDesignStyle,
} from '../../data/studioDesignStyles';
import {
  instantiateTextComboLayers,
  type StudioTextCombo,
} from '../../data/studioTextCombos';
import { magicResizeArt } from '../../lib/studioMagicResize';
import { autoReflowArt } from '../../lib/studioAutoLayout';
import { importStudioProjectFile } from '../../lib/studioProjectFile';
import {
  discardArtDraft,
  discardPlaylistDraft,
  hasUnpublishedArtChanges,
  hasUnpublishedPlaylistChanges,
  publishArtRecord,
  publishPlaylistRecord,
  unpublishArtRecord,
  unpublishPlaylistRecord,
} from '../../lib/studioStore';
import {
  STUDIO_CATEGORY_LABELS,
  STUDIO_TRANSITION_LABELS,
  type StudioArt,
  type StudioArtCategory,
  type StudioArtRecord,
  type StudioBackground,
  type StudioBrandKit,
  type StudioCatalogState,
  type StudioColorPalette,
  type StudioFontFamily,
  type StudioFormat,
  type StudioFxLayerVariant,
  type StudioLayer,
  type StudioLayerAnim,
  type StudioLayerKind,
  type StudioLayerStyle,
  type StudioPlaylist,
  type StudioPlaylistRecord,
  type StudioShapeVariant,
  type StudioTransition,
} from '../../types/studio';
import type {
  CustomMediaBg,
  InstagramConfig,
  PixOfferConfig,
  PresentationMediaItem,
} from '../../types/worship';
import { StudioArtCanvas } from './StudioArtCanvas';
import { StudioBrandKitPanel } from './StudioBrandKitPanel';
import { StudioCarouselStrip } from './StudioCarouselStrip';
import { StudioCutoutBrushModal } from './StudioCutoutBrushModal';
import { StudioExportModal } from './StudioExportModal';
import { StudioFloatingBar } from './StudioFloatingBar';
import { StudioFormatToolbar } from './StudioFormatToolbar';
import { StudioGalleryPanel } from './StudioGalleryPanel';
import { StudioHomeScreen } from './StudioHomeScreen';
import type { StudioBackgroundAsset } from '../../data/studioAssetPack';
import { StudioInspector } from './StudioInspector';
import { StudioLayerThumbnail } from './StudioLayerThumbnail';
import { StudioMagicResizeModal } from './StudioMagicResizeModal';
import { StudioPsdBlueprintModal } from './StudioPsdBlueprintModal';
import { StudioSeriesGeneratorModal } from './StudioSeriesGeneratorModal';
import { StudioSpeakerSwapPanel } from './StudioSpeakerSwapPanel';
import { StudioVersionHistoryPanel } from './StudioVersionHistoryPanel';
import { saveArtVersion } from '../../lib/studioVersionHistory';
import { createBlankStudioArt } from '../../lib/studioBlankArt';
import { convertPsdImageLayerToTextLayer } from '../../lib/studioPsdImporter';
import { saveCustomMediaFile } from '../../lib/mediaStorage';
import {
  applyChurchDataToArt,
  getLayersAtPointPct,
} from '../../lib/studioFlyerQuickEdit';
import { StudioRulersOverlay } from './StudioRulersOverlay';
import { StudioStylesPanel } from './StudioStylesPanel';
import { useLongPressAction } from '../../hooks/useLongPressAction';

interface StudioWorkspaceProps {
  catalog: StudioCatalogState;
  initialArtId?: string | null;
  pixConfig: PixOfferConfig;
  instagramConfig: InstagramConfig;
  churchLogoId: string | null;
  churchName: string;
  customMedia: CustomMediaBg[];
  presentationMedia: PresentationMediaItem[];
  onChangeCatalog: (next: StudioCatalogState) => void;
  onUploadMedia?: (files: FileList) => Promise<void>;
  onClearInitialArt?: () => void;
  onBackToLumina?: () => void;
}

type LeftTab = 'templates' | 'styles' | 'arts' | 'backgrounds' | 'text' | 'elements' | 'brand' | 'layers';

export function StudioWorkspace({
  catalog,
  initialArtId,
  pixConfig,
  instagramConfig,
  churchLogoId,
  churchName,
  customMedia,
  presentationMedia,
  onChangeCatalog,
  onUploadMedia,
  onClearInitialArt,
  onBackToLumina,
}: StudioWorkspaceProps) {
  const [screenMode, setScreenMode] = useState<'home' | 'editor'>(() =>
    initialArtId ? 'editor' : 'home'
  );
  const [section, setSection] = useState<'arts' | 'loops'>('arts');
  const [format, setFormat] = useState<StudioFormat>('16:9');
  const [editMode, setEditMode] = useState<'guided' | 'free'>('guided');
  const [leftTab, setLeftTab] = useState<LeftTab>(catalog.arts.length ? 'arts' : 'templates');
  const [selectedArtId, setSelectedArtId] = useState<string | null>(
    initialArtId ?? catalog.arts[0]?.id ?? null
  );
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [selectedLayerIds, setSelectedLayerIds] = useState<string[]>([]);
  const setSelection = useCallback((ids: string[]) => {
    const unique = Array.from(new Set(ids));
    setSelectedLayerIds(unique);
    setSelectedLayerId(unique[unique.length - 1] ?? null);
  }, []);
  const clearSelection = useCallback(() => {
    setSelectedLayerIds([]);
    setSelectedLayerId(null);
  }, []);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(
    catalog.playlists[0]?.id ?? null
  );
  const [showSafeZone, setShowSafeZone] = useState(true);
  const [showRulers, setShowRulers] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  const [fullscreenPreview, setFullscreenPreview] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [psdBlueprintOpen, setPsdBlueprintOpen] = useState(false);
  const [cutoutBrushLayerId, setCutoutBrushLayerId] = useState<string | null>(null);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [seriesModalOpen, setSeriesModalOpen] = useState(false);
  const [topMenuOpen, setTopMenuOpen] = useState(false);
  const topMenuRef = useRef<HTMLDivElement | null>(null);
  const [canvasZoom, setCanvasZoom] = useState<'fit' | 0.75 | 1 | 1.5 | 2>('fit');

  useEffect(() => {
    if (!topMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (topMenuRef.current && !topMenuRef.current.contains(e.target as Node)) {
        setTopMenuOpen(false);
        setConfirmUnpublishId(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setTopMenuOpen(false);
        setConfirmUnpublishId(null);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [topMenuOpen]);
  const newBtnLongPress = useLongPressAction({
    durationMs: 4000,
    revealDelayMs: 450,
    onTrigger: () => setPsdBlueprintOpen(true),
  });

  // Round 2: Custom User Templates & Folders / Series organizer
  const [userTemplates, setUserTemplates] = useState<StudioUserTemplate[]>(() => loadUserTemplates());
  const [folders, setFolders] = useState<StudioFolder[]>(() => loadStudioFolders());
  const [selectedFolderId, setSelectedFolderId] = useState<'all' | 'none' | string>('all');
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [renamingFolderName, setRenamingFolderName] = useState('');
  const [saveTplModal, setSaveTplModal] = useState<{
    open: boolean;
    name: string;
    category: StudioArtCategory;
  }>({ open: false, name: '', category: 'culto' });

  useEffect(() => {
    saveUserTemplates(userTemplates);
  }, [userTemplates]);

  useEffect(() => {
    saveStudioFolders(folders);
  }, [folders]);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [copiedStyle, setCopiedStyle] = useState<{
    sourceName: string;
    style: StudioLayerStyle;
    anim: StudioLayerAnim;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmUnpublishId, setConfirmUnpublishId] = useState<string | null>(null);
  const canvasViewportRef = useRef<HTMLElement | null>(null);
  const panDragRef = useRef<{
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
  } | null>(null);

  // Undo / Redo for the active art draft
  const [historyPast, setHistoryPast] = useState<StudioArt[]>([]);
  const [historyFuture, setHistoryFuture] = useState<StudioArt[]>([]);

  // Floating random creation mode (persisted locally)
  const [randomMode, setRandomMode] = useState<StudioRandomMode>(() => {
    try {
      const saved = localStorage.getItem('lumina_studio_random_mode');
      if (saved === 'style' || saved === 'template' || saved === 'generate') return saved;
    } catch {
      // ignore storage errors
    }
    return 'style';
  });
  const [randomMenuOpen, setRandomMenuOpen] = useState(false);
  const lastRandomTemplateRef = useRef<string | undefined>(undefined);
  const randomMenuRef = useRef<HTMLDivElement | null>(null);

  // Loop preview player inside Estúdio
  const [loopPreviewIdx, setLoopPreviewIdx] = useState(0);
  const [loopPreviewPlaying, setLoopPreviewPlaying] = useState(true);
  const [loopElapsedMs, setLoopElapsedMs] = useState(0);

  // Inline double-click editing, rotation feedback, Magic Resize, drag layers & right-click menu
  const [editingLayerId, setEditingLayerId] = useState<string | null>(null);
  const [rotatingAngle, setRotatingAngle] = useState<number | null>(null);
  const [magicResizeOpen, setMagicResizeOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [draggingLayerId, setDraggingLayerId] = useState<string | null>(null);
  const [layerDropTarget, setLayerDropTarget] = useState<{
    id: string;
    pos: 'before' | 'after';
  } | null>(null);
  const [renamingLayerId, setRenamingLayerId] = useState<string | null>(null);
  const [renamingLayerName, setRenamingLayerName] = useState('');
  const [speakerSwapOpen, setSpeakerSwapOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    layerId: string;
    overlapIds?: string[];
  } | null>(null);
  const [isInteracting, setIsInteracting] = useState(false);
  const selectedLayerIdRef = useRef<string | null>(null);
  selectedLayerIdRef.current = selectedLayerId;

  // Drag / resize / rotate / marquee state
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    mode: 'move' | 'resize' | 'rotate' | 'marquee';
    handle?: 'nw' | 'ne' | 'sw' | 'se';
    layerId: string;
    movedIds: string[];
    origLayers: Record<string, { x: number; y: number; width: number; height: number }>;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    origFontSizeCqw?: number;
    origPaddingCqw?: number;
    origBorderRadius?: number;
    origBorderWidth?: number;
    centerX?: number;
    centerY?: number;
    origAngle?: number;
    startPointerAngle?: number;
    additive?: boolean;
    baseSelectedIds?: string[];
    hasMoved?: boolean;
    snapshot: StudioArt;
  } | null>(null);
  const [marqueeRect, setMarqueeRect] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);
  const [snapGuide, setSnapGuide] = useState<{
    xLines: Array<{ pos: number; kind: 'center' | 'safe' | 'layer' }>;
    yLines: Array<{ pos: number; kind: 'center' | 'safe' | 'layer' }>;
  } | null>(null);

  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, []);

  const flash = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  // Open requested art when clicking "Editar no Estúdio" from outside
  useEffect(() => {
    if (!initialArtId) return;
    const found = catalog.arts.find((r) => r.id === initialArtId);
    if (found) {
      setSection('arts');
      setSelectedArtId(found.id);
      setFormat(found.draft.format);
      clearSelection();
      setHistoryPast([]);
      setHistoryFuture([]);
      setLeftTab('arts');
      setScreenMode('editor');
    }
    onClearInitialArt?.();
  }, [initialArtId, catalog.arts, onClearInitialArt]);

  useEffect(() => {
    if (catalog.arts.length === 0) {
      if (selectedArtId !== null) setSelectedArtId(null);
      return;
    }
    if (!selectedArtId || !catalog.arts.some((r) => r.id === selectedArtId)) {
      setSelectedArtId(catalog.arts[0].id);
    }
  }, [catalog.arts, selectedArtId]);

  const activeArtRecord = useMemo(
    () => catalog.arts.find((r) => r.id === selectedArtId) ?? null,
    [catalog.arts, selectedArtId]
  );
  const activeArt = activeArtRecord?.draft ?? null;

  const activePlaylistRecord = useMemo(
    () => catalog.playlists.find((p) => p.id === selectedPlaylistId) ?? null,
    [catalog.playlists, selectedPlaylistId]
  );
  const activePlaylist = activePlaylistRecord?.draft ?? null;

  const selectedLayer = useMemo(
    () => activeArt?.layers.find((l) => l.id === selectedLayerId) ?? null,
    [activeArt, selectedLayerId]
  );

  const selectedLayers = useMemo(() => {
    if (!activeArt) return [] as StudioLayer[];
    const idSet = new Set(selectedLayerIds);
    return activeArt.layers.filter((l) => idSet.has(l.id));
  }, [activeArt, selectedLayerIds]);

  const selectedUnlockedLayers = useMemo(
    () => selectedLayers.filter((l) => !l.locked),
    [selectedLayers]
  );

  const selectionBounds = useMemo(() => {
    if (selectedLayers.length === 0) return null;
    const minX = Math.min(...selectedLayers.map((l) => l.x));
    const minY = Math.min(...selectedLayers.map((l) => l.y));
    const maxX = Math.max(...selectedLayers.map((l) => l.x + l.width));
    const maxY = Math.max(...selectedLayers.map((l) => l.y + l.height));
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
  }, [selectedLayers]);

  const selectionHasAnyGroup = useMemo(
    () => selectedLayers.some((l) => Boolean(l.groupId)),
    [selectedLayers]
  );

  const selectionIsSingleGroup = useMemo(() => {
    if (selectedLayers.length < 2) return false;
    const gid = selectedLayers[0]?.groupId;
    return Boolean(gid && selectedLayers.every((l) => l.groupId === gid));
  }, [selectedLayers]);

  const expandWithGroup = useCallback((art: StudioArt | null, layerId: string): string[] => {
    if (!art) return [layerId];
    const target = art.layers.find((l) => l.id === layerId);
    if (!target) return [layerId];
    if (!target.groupId) return [layerId];
    return art.layers.filter((l) => l.groupId === target.groupId).map((l) => l.id);
  }, []);

  const availableImages = useMemo(() => {
    const out: Array<{ id: string; name: string; kind: 'image' | 'video' }> = [];
    for (const m of customMedia) out.push({ id: m.id, name: m.name, kind: m.kind });
    for (const m of presentationMedia) out.push({ id: m.id, name: m.name, kind: m.kind });
    return out;
  }, [customMedia, presentationMedia]);

  const updateActiveArt = useCallback(
    (updater: (prev: StudioArt) => StudioArt, pushHistory = true) => {
      if (!selectedArtId) return;
      onChangeCatalog({
        ...catalog,
        arts: catalog.arts.map((rec) => {
          if (rec.id !== selectedArtId) return rec;
          const nextDraft = syncActivePage(updater(rec.draft));
          if (pushHistory) {
            setHistoryPast((p) => [...p.slice(-29), rec.draft]);
            setHistoryFuture([]);
          }
          return {
            ...rec,
            draft: { ...nextDraft, updatedAt: Date.now() },
            updatedAt: Date.now(),
          };
        }),
      });
    },
    [catalog, onChangeCatalog, selectedArtId]
  );

  const updateLayer = useCallback(
    (layerId: string, updater: (prev: StudioLayer) => StudioLayer, pushHistory = true) => {
      updateActiveArt(
        (prev) => ({
          ...prev,
          layers: prev.layers.map((ly) => (ly.id === layerId ? updater(ly) : ly)),
        }),
        pushHistory
      );
    },
    [updateActiveArt]
  );

  const handleUndo = useCallback(() => {
    if (!activeArtRecord || historyPast.length === 0) return;
    const previous = historyPast[historyPast.length - 1];
    setHistoryPast((p) => p.slice(0, -1));
    setHistoryFuture((f) => [activeArtRecord.draft, ...f.slice(0, 29)]);
    onChangeCatalog({
      ...catalog,
      arts: catalog.arts.map((r) =>
        r.id === activeArtRecord.id ? { ...r, draft: previous, updatedAt: Date.now() } : r
      ),
    });
  }, [activeArtRecord, catalog, historyPast, onChangeCatalog]);

  const handleRedo = useCallback(() => {
    if (!activeArtRecord || historyFuture.length === 0) return;
    const next = historyFuture[0];
    setHistoryFuture((f) => f.slice(1));
    setHistoryPast((p) => [...p.slice(-29), activeArtRecord.draft]);
    onChangeCatalog({
      ...catalog,
      arts: catalog.arts.map((r) =>
        r.id === activeArtRecord.id ? { ...r, draft: next, updatedAt: Date.now() } : r
      ),
    });
  }, [activeArtRecord, catalog, historyFuture, onChangeCatalog]);

  // Keyboard shortcuts inside Estúdio (Esc fullscreen, undo/redo, arrow nudge, delete layer)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && fullscreenPreview) {
        e.preventDefault();
        setFullscreenPreview(false);
        return;
      }
      if (e.key === 'Escape' && shortcutsOpen) {
        e.preventDefault();
        setShortcutsOpen(false);
        return;
      }
      const anyModalOpen =
        exportModalOpen ||
        psdBlueprintOpen ||
        seriesModalOpen ||
        magicResizeOpen ||
        saveTplModal.open ||
        shortcutsOpen ||
        speakerSwapOpen ||
        versionsOpen ||
        newFolderOpen ||
        Boolean(cutoutBrushLayerId);
      if (anyModalOpen) return;

      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (inInput) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
        return;
      }
      if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))
      ) {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (e.key === ' ' && section === 'arts' && canvasZoom !== 'fit') {
        setSpaceHeld(true);
        return;
      }

      if (section === 'arts' && activeArt && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        const unlockedIds = activeArt.layers.filter((l) => l.visible && !l.locked).map((l) => l.id);
        setSelection(unlockedIds);
        setEditMode('free');
        return;
      }

      if (section === 'arts' && activeArt && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        if (e.shiftKey) {
          // Ungroup
          const targetIds = new Set(selectedLayerIds);
          if (targetIds.size === 0) return;
          const groupIds = new Set(
            activeArt.layers
              .filter((l) => targetIds.has(l.id) && l.groupId)
              .map((l) => l.groupId as string)
          );
          if (groupIds.size === 0) return;
          updateActiveArt((prev) => ({
            ...prev,
            layers: prev.layers.map((l) =>
              l.groupId && groupIds.has(l.groupId) ? { ...l, groupId: undefined } : l
            ),
          }));
          flash('Camadas desagrupadas.');
        } else {
          // Group
          const unlocked = activeArt.layers.filter((l) => selectedLayerIds.includes(l.id) && !l.locked);
          if (unlocked.length < 2) {
            flash('Selecione pelo menos 2 camadas desbloqueadas para agrupar.');
            return;
          }
          const newGid = `grp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
          const ids = new Set(unlocked.map((l) => l.id));
          updateActiveArt((prev) => ({
            ...prev,
            layers: prev.layers.map((l) => (ids.has(l.id) ? { ...l, groupId: newGid } : l)),
          }));
          flash(`${unlocked.length} camadas agrupadas.`);
        }
        return;
      }

      if (section === 'arts' && activeArt && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        const unlocked = activeArt.layers.filter((l) => selectedLayerIds.includes(l.id) && !l.locked);
        if (unlocked.length === 0) return;
        const maxZ = activeArt.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
        const now = Date.now();
        const groupMap = new Map<string, string>();
        const clones = unlocked.map((l, idx) => {
          let nextGroup = l.groupId;
          if (l.groupId) {
            if (!groupMap.has(l.groupId)) {
              groupMap.set(l.groupId, `grp-${now.toString(36)}-${idx}`);
            }
            nextGroup = groupMap.get(l.groupId);
          }
          return {
            ...JSON.parse(JSON.stringify(l)),
            id: `ly-${now.toString(36)}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
            name: `${l.name} (cópia)`,
            groupId: nextGroup,
            x: Math.min(92, Number((l.x + 2.5).toFixed(1))),
            y: Math.min(92, Number((l.y + 2.5).toFixed(1))),
            zIndex: maxZ + idx + 1,
          } as StudioLayer;
        });
        updateActiveArt((prev) => ({ ...prev, layers: [...prev.layers, ...clones] }));
        setSelection(clones.map((c) => c.id));
        setEditMode('free');
        flash(clones.length === 1 ? 'Camada duplicada (Ctrl+D).' : `${clones.length} camadas duplicadas.`);
        return;
      }

      // Style copy/paste shortcuts: Ctrl+Alt+C / Ctrl+Alt+V
      if (
        (e.ctrlKey || e.metaKey) &&
        e.altKey &&
        section === 'arts' &&
        activeArt &&
        selectedLayer &&
        !editingLayerId
      ) {
        const lk = e.key.toLowerCase();
        if (lk === 'c') {
          e.preventDefault();
          setCopiedStyle({
            sourceName: selectedLayer.name,
            style: JSON.parse(JSON.stringify(selectedLayer.style)) as StudioLayerStyle,
            anim: JSON.parse(JSON.stringify(selectedLayer.anim)) as StudioLayerAnim,
          });
          flash(`Estilo copiado de "${selectedLayer.name}" (Ctrl+Alt+C).`);
          return;
        }
        if (lk === 'v' && copiedStyle) {
          e.preventDefault();
          if (selectedLayer.locked) {
            flash('Desbloqueie a camada antes de colar o estilo.');
            return;
          }
          updateLayer(selectedLayer.id, (p) => ({
            ...p,
            style: {
              ...p.style,
              ...JSON.parse(JSON.stringify(copiedStyle.style)),
            },
            anim: JSON.parse(JSON.stringify(copiedStyle.anim)) as StudioLayerAnim,
          }));
          flash(`Estilo colado em "${selectedLayer.name}" (Ctrl+Alt+V).`);
          return;
        }
      }

      // Canva single-key quick insert shortcuts (T = Texto, R = Retângulo, C = Círculo, L = Linha, ? = Atalhos)
      if (
        section === 'arts' &&
        activeArt &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !editingLayerId &&
        !exportModalOpen &&
        !magicResizeOpen &&
        !saveTplModal.open &&
        !fullscreenPreview
      ) {
        const lower = e.key.toLowerCase();
        if (e.key === '?') {
          e.preventDefault();
          setShortcutsOpen((v) => !v);
          return;
        }
        if (lower === 't' || lower === 'r' || lower === 'c' || lower === 'l') {
          e.preventDefault();
          const maxZ = activeArt.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
          let created: StudioLayer;
          if (lower === 't') {
            created = createDefaultLayer('text', activeArt.format, maxZ + 1);
            created.text = 'Seu texto aqui';
          } else if (lower === 'r') {
            const base = createDefaultLayer('shape', activeArt.format, maxZ + 1);
            created = {
              ...base,
              name: 'Retângulo',
              width: 36,
              height: 22,
              x: 32,
              y: 39,
              style: {
                ...base.style,
                shapeVariant: 'rect',
                bgColor: activeArt.accentColor || '#3b82f6',
                bgOpacity: 0.9,
                borderRadius: 16,
                borderWidth: 0,
              },
            };
          } else if (lower === 'c') {
            const base = createDefaultLayer('shape', activeArt.format, maxZ + 1);
            const meta = getStudioFormatMeta(activeArt.format);
            const w = 26;
            const h = Number(Math.min(52, Math.max(14, w * meta.ratio)).toFixed(1));
            created = {
              ...base,
              name: 'Círculo',
              width: w,
              height: h,
              x: Number(((100 - w) / 2).toFixed(1)),
              y: Number(((100 - h) / 2).toFixed(1)),
              style: {
                ...base.style,
                shapeVariant: 'circle',
                bgColor: activeArt.accentColor || '#3b82f6',
                bgOpacity: 0.9,
                borderWidth: 0,
              },
            };
          } else {
            const base = createDefaultLayer('shape', activeArt.format, maxZ + 1);
            created = {
              ...base,
              name: 'Linha divisória',
              width: 56,
              height: 1.2,
              x: 22,
              y: 49.4,
              style: {
                ...base.style,
                shapeVariant: 'line',
                bgColor: activeArt.accentColor || '#ffffff',
                bgOpacity: 1,
                borderWidth: 0,
              },
            };
          }
          updateActiveArt((prev) => ({ ...prev, layers: [...prev.layers, created] }));
          setSelection([created.id]);
          setEditMode('free');
          if (lower === 't') {
            setEditingLayerId(created.id);
          }
          flash(
            lower === 't'
              ? 'Texto inserido (atalho T).'
              : lower === 'r'
                ? 'Retângulo inserido (atalho R).'
                : lower === 'c'
                  ? 'Círculo inserido (atalho C).'
                  : 'Linha inserida (atalho L).'
          );
          return;
        }
      }

      if (section === 'arts' && editMode === 'free' && selectedUnlockedLayers.length > 0) {
        const step = e.shiftKey ? 2 : 0.5;
        const idSet = new Set(selectedUnlockedLayers.map((l) => l.id));
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          updateActiveArt((prev) => ({
            ...prev,
            layers: prev.layers.map((p) =>
              idSet.has(p.id) ? { ...p, x: Number(Math.max(-220, p.x - step).toFixed(2)) } : p
            ),
          }));
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          updateActiveArt((prev) => ({
            ...prev,
            layers: prev.layers.map((p) =>
              idSet.has(p.id) ? { ...p, x: Number(Math.min(220, p.x + step).toFixed(2)) } : p
            ),
          }));
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          updateActiveArt((prev) => ({
            ...prev,
            layers: prev.layers.map((p) =>
              idSet.has(p.id) ? { ...p, y: Number(Math.max(-220, p.y - step).toFixed(2)) } : p
            ),
          }));
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          updateActiveArt((prev) => ({
            ...prev,
            layers: prev.layers.map((p) =>
              idSet.has(p.id) ? { ...p, y: Number(Math.min(220, p.y + step).toFixed(2)) } : p
            ),
          }));
        } else if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault();
          updateActiveArt((prev) => ({
            ...prev,
            layers: prev.layers.filter((l) => !idSet.has(l.id)),
          }));
          clearSelection();
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ') {
        setSpaceHeld(false);
        panDragRef.current = null;
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    activeArt,
    canvasZoom,
    clearSelection,
    copiedStyle,
    cutoutBrushLayerId,
    editMode,
    editingLayerId,
    exportModalOpen,
    flash,
    fullscreenPreview,
    handleRedo,
    handleUndo,
    magicResizeOpen,
    newFolderOpen,
    psdBlueprintOpen,
    saveTplModal.open,
    section,
    selectedLayer,
    selectedLayerIds,
    selectedUnlockedLayers,
    seriesModalOpen,
    setSelection,
    shortcutsOpen,
    speakerSwapOpen,
    updateActiveArt,
    updateLayer,
    versionsOpen,
  ]);

  // Pointer drag / resize / marquee listeners with smart magnetic snap guides (RAF-coalesced)
  useEffect(() => {
    let rafId = 0;
    let pendingEvent: PointerEvent | null = null;

    const processMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      const stage = stageRef.current;
      if (!drag || !stage) return;
      const rect = stage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      if (drag.mode === 'marquee') {
        const curX = ((e.clientX - rect.left) / rect.width) * 100;
        const curY = ((e.clientY - rect.top) / rect.height) * 100;
        const left = Math.min(drag.origX, curX);
        const top = Math.min(drag.origY, curY);
        const width = Math.abs(curX - drag.origX);
        const height = Math.abs(curY - drag.origY);
        setMarqueeRect({ left, top, width, height });
        if (width > 0.6 || height > 0.6) {
          const hits = drag.snapshot.layers
            .filter(
              (l) =>
                l.visible &&
                !l.locked &&
                l.x < left + width &&
                l.x + l.width > left &&
                l.y < top + height &&
                l.y + l.height > top
            )
            .map((l) => l.id);
          const merged = drag.additive ? [...(drag.baseSelectedIds ?? []), ...hits] : hits;
          setSelection(merged);
        }
        return;
      }

      if (drag.mode === 'move' || drag.mode === 'resize' || drag.mode === 'rotate') {
        if (!drag.hasMoved) {
          if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < DRAG_DEADZONE_PX) {
            return;
          }
          drag.hasMoved = true;
          setIsInteracting(true);
        }
      }

      const dxPct = ((e.clientX - drag.startX) / rect.width) * 100;
      const dyPct = ((e.clientY - drag.startY) / rect.height) * 100;

      if (drag.mode === 'move') {
        const movedSet = new Set(drag.movedIds);
        const origItems = drag.movedIds
          .map((id) => drag.origLayers[id])
          .filter((v): v is { x: number; y: number; width: number; height: number } => Boolean(v));
        if (origItems.length === 0) return;

        // Compute combined bounding box of all moved layers
        const bLeft = Math.min(...origItems.map((it) => it.x)) + dxPct;
        const bTop = Math.min(...origItems.map((it) => it.y)) + dyPct;
        const bRight = Math.max(...origItems.map((it) => it.x + it.width)) + dxPct;
        const bBottom = Math.max(...origItems.map((it) => it.y + it.height)) + dyPct;
        const bCenterX = (bLeft + bRight) / 2;
        const bCenterY = (bTop + bBottom) / 2;

        let snapDx = 0;
        let snapDy = 0;
        const xLines: Array<{ pos: number; kind: 'center' | 'safe' | 'layer' }> = [];
        const yLines: Array<{ pos: number; kind: 'center' | 'safe' | 'layer' }> = [];

        if (!e.altKey) {
          const safe = getStudioFormatMeta(drag.snapshot.format).safeZone;
          const xTargets: Array<{ pos: number; kind: 'center' | 'safe' | 'layer' }> = [
            { pos: 50, kind: 'center' },
            { pos: safe.left, kind: 'safe' },
            { pos: 100 - safe.right, kind: 'safe' },
          ];
          const yTargets: Array<{ pos: number; kind: 'center' | 'safe' | 'layer' }> = [
            { pos: 50, kind: 'center' },
            { pos: safe.top, kind: 'safe' },
            { pos: 100 - safe.bottom, kind: 'safe' },
          ];
          for (const g of drag.snapshot.guides ?? []) {
            if (g.axis === 'x') xTargets.push({ pos: g.pos, kind: 'safe' });
            else yTargets.push({ pos: g.pos, kind: 'safe' });
          }
          for (const other of drag.snapshot.layers) {
            if (!other.visible || movedSet.has(other.id)) continue;
            xTargets.push(
              { pos: other.x, kind: 'layer' },
              { pos: other.x + other.width / 2, kind: 'layer' },
              { pos: other.x + other.width, kind: 'layer' }
            );
            yTargets.push(
              { pos: other.y, kind: 'layer' },
              { pos: other.y + other.height / 2, kind: 'layer' },
              { pos: other.y + other.height, kind: 'layer' }
            );
          }

          const THRESHOLD = 1.05;
          let bestXDist = THRESHOLD;
          let bestXTarget: { pos: number; kind: 'center' | 'safe' | 'layer' } | null = null;
          for (const src of [bLeft, bCenterX, bRight]) {
            for (const tgt of xTargets) {
              const d = Math.abs(src - tgt.pos);
              if (d < bestXDist) {
                bestXDist = d;
                snapDx = tgt.pos - src;
                bestXTarget = tgt;
              }
            }
          }
          if (bestXTarget) xLines.push(bestXTarget);

          let bestYDist = THRESHOLD;
          let bestYTarget: { pos: number; kind: 'center' | 'safe' | 'layer' } | null = null;
          for (const src of [bTop, bCenterY, bBottom]) {
            for (const tgt of yTargets) {
              const d = Math.abs(src - tgt.pos);
              if (d < bestYDist) {
                bestYDist = d;
                snapDy = tgt.pos - src;
                bestYTarget = tgt;
              }
            }
          }
          if (bestYTarget) yLines.push(bestYTarget);
        }

        setSnapGuide(xLines.length > 0 || yLines.length > 0 ? { xLines, yLines } : null);
        const totalDx = dxPct + snapDx;
        const totalDy = dyPct + snapDy;
        updateActiveArt(
          (prev) => ({
            ...prev,
            layers: prev.layers.map((p) => {
              const orig = drag.origLayers[p.id];
              if (!orig || !movedSet.has(p.id)) return p;
              return {
                ...p,
                x: Number(Math.max(-220, Math.min(220, orig.x + totalDx)).toFixed(2)),
                y: Number(Math.max(-220, Math.min(220, orig.y + totalDy)).toFixed(2)),
              };
            }),
          }),
          false
        );
      } else if (drag.mode === 'resize' && drag.handle) {
        let nx = drag.origX;
        let ny = drag.origY;
        let nw = drag.origW;
        let nh = drag.origH;
        if (drag.handle.includes('e')) nw = Math.max(4, Math.min(320, drag.origW + dxPct));
        if (drag.handle.includes('s')) nh = Math.max(2, Math.min(320, drag.origH + dyPct));
        if (drag.handle.includes('w')) {
          const clampedDx = Math.max(drag.origW - 320, Math.min(drag.origW - 4, dxPct));
          nx = drag.origX + clampedDx;
          nw = drag.origW - clampedDx;
        }
        if (drag.handle.includes('n')) {
          const clampedDy = Math.max(drag.origH - 320, Math.min(drag.origH - 2, dyPct));
          ny = drag.origY + clampedDy;
          nh = drag.origH - clampedDy;
        }
        const scaleW = nw / Math.max(1, drag.origW);
        const scaleH = nh / Math.max(1, drag.origH);
        const scaleFactor = Math.sqrt(scaleW * scaleH);
        const nextFontSize =
          typeof drag.origFontSizeCqw === 'number'
            ? Math.max(0.8, Math.min(40, Number((drag.origFontSizeCqw * scaleFactor).toFixed(2))))
            : undefined;
        const nextPadding =
          typeof drag.origPaddingCqw === 'number' && drag.origPaddingCqw > 0
            ? Math.max(0, Number((drag.origPaddingCqw * scaleFactor).toFixed(2)))
            : undefined;
        const nextRadius =
          typeof drag.origBorderRadius === 'number' &&
          drag.origBorderRadius > 0 &&
          drag.origBorderRadius < 500
            ? Math.max(0, Number((drag.origBorderRadius * scaleFactor).toFixed(1)))
            : undefined;
        const nextBorderW =
          typeof drag.origBorderWidth === 'number' && drag.origBorderWidth > 0
            ? Math.max(0.5, Math.min(48, Number((drag.origBorderWidth * scaleFactor).toFixed(1))))
            : undefined;

        updateLayer(
          drag.layerId,
          (p) => ({
            ...p,
            x: Number(nx.toFixed(2)),
            y: Number(ny.toFixed(2)),
            width: Number(nw.toFixed(2)),
            height: Number(nh.toFixed(2)),
            style:
              nextFontSize !== undefined ||
              nextPadding !== undefined ||
              nextRadius !== undefined ||
              nextBorderW !== undefined
                ? {
                    ...p.style,
                    ...(nextFontSize !== undefined ? { fontSizeCqw: nextFontSize } : null),
                    ...(nextPadding !== undefined ? { paddingCqw: nextPadding } : null),
                    ...(nextRadius !== undefined ? { borderRadius: nextRadius } : null),
                    ...(nextBorderW !== undefined ? { borderWidth: nextBorderW } : null),
                  }
                : p.style,
          }),
          false
        );
      } else if (
        drag.mode === 'rotate' &&
        typeof drag.centerX === 'number' &&
        typeof drag.centerY === 'number' &&
        typeof drag.startPointerAngle === 'number'
      ) {
        const curPointerAngle =
          (Math.atan2(e.clientY - drag.centerY, e.clientX - drag.centerX) * 180) / Math.PI;
        let nextDeg = (drag.origAngle ?? 0) + (curPointerAngle - drag.startPointerAngle);
        while (nextDeg > 180) nextDeg -= 360;
        while (nextDeg <= -180) nextDeg += 360;
        if (e.shiftKey) {
          nextDeg = Math.round(nextDeg / 15) * 15;
        } else {
          nextDeg = Math.round(nextDeg);
        }
        setRotatingAngle(nextDeg);
        updateLayer(
          drag.layerId,
          (p) => ({
            ...p,
            rotation: nextDeg,
          }),
          false
        );
      }
    };

    const onMove = (e: PointerEvent) => {
      if (!dragRef.current) return;
      pendingEvent = e;
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const ev = pendingEvent;
        pendingEvent = null;
        if (ev) processMove(ev);
      });
    };

    const onUp = (_e: Event) => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (pendingEvent) {
        const lastEv = pendingEvent;
        pendingEvent = null;
        processMove(lastEv);
      }
      const drag = dragRef.current;
      if (!drag) return;
      if (drag.mode === 'marquee') {
        setMarqueeRect(null);
      } else if (drag.hasMoved) {
        setHistoryPast((p) => [...p.slice(-29), drag.snapshot]);
        setHistoryFuture([]);
      } else if (drag.mode === 'move') {
        // Keep the layer selected directly on pointerdown — do not re-run alpha hit testing
      }
      if (drag.mode === 'rotate') {
        setRotatingAngle(null);
      }
      dragRef.current = null;
      setIsInteracting(false);
      setSnapGuide(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('blur', onUp);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('blur', onUp);
    };
  }, [setSelection, updateActiveArt, updateLayer]);

  const startDrag = (
    e: React.PointerEvent,
    layer: StudioLayer,
    mode: 'move' | 'resize',
    handle?: 'nw' | 'ne' | 'sw' | 'se'
  ) => {
    if (editMode !== 'free' || !activeArt) return;
    e.stopPropagation();

    const groupIds = expandWithGroup(activeArt, layer.id);
    let nextSelectedIds: string[];
    if (e.shiftKey) {
      const currentlySelected = selectedLayerIds.includes(layer.id);
      if (currentlySelected) {
        nextSelectedIds = selectedLayerIds.filter((id) => !groupIds.includes(id));
      } else {
        nextSelectedIds = Array.from(new Set([...selectedLayerIds, ...groupIds]));
      }
      setSelection(nextSelectedIds);
      if (mode === 'move' && currentlySelected) return;
    } else if (selectedLayerIds.includes(layer.id) && mode === 'move') {
      nextSelectedIds = selectedLayerIds;
    } else if (mode !== 'move') {
      nextSelectedIds = groupIds;
      setSelection(nextSelectedIds);
    } else {
      // 1-click selects immediately; use Layers panel to pick elements behind
      nextSelectedIds = groupIds;
      setSelection(nextSelectedIds);
    }

    if (layer.locked) return;
    const baseMovedIds =
      mode === 'resize'
        ? [layer.id]
        : activeArt.layers
            .filter((l) => nextSelectedIds.includes(l.id) && !l.locked)
            .map((l) => l.id);

    // Canva-style Alt + Drag: immediately spawn a clone and drag the duplicate
    if (mode === 'move' && e.altKey && baseMovedIds.length > 0) {
      const preCloneSnapshot = activeArt;
      const maxZ = activeArt.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
      const now = Date.now();
      const groupMap = new Map<string, string>();
      const sourceLayers = activeArt.layers.filter((l) => baseMovedIds.includes(l.id));
      const clones: StudioLayer[] = sourceLayers.map((src, idx) => {
        let nextGroup = src.groupId;
        if (src.groupId) {
          if (!groupMap.has(src.groupId)) {
            groupMap.set(src.groupId, `grp-${now.toString(36)}-${idx}`);
          }
          nextGroup = groupMap.get(src.groupId);
        }
        return {
          ...JSON.parse(JSON.stringify(src)),
          id: `ly-${now.toString(36)}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
          name: `${src.name} (cópia)`,
          groupId: nextGroup,
          zIndex: maxZ + idx + 1,
        } as StudioLayer;
      });
      const clonedIds = clones.map((c) => c.id);
      const primaryIdx = Math.max(0, sourceLayers.findIndex((s) => s.id === layer.id));
      const primaryClone = clones[primaryIdx] ?? clones[0];
      const origLayers: Record<string, { x: number; y: number; width: number; height: number }> = {};
      for (const c of clones) {
        origLayers[c.id] = { x: c.x, y: c.y, width: c.width, height: c.height };
      }
      updateActiveArt((prev) => ({ ...prev, layers: [...prev.layers, ...clones] }), false);
      setSelection(clonedIds);
      flash(clones.length === 1 ? 'Cópia criada com Alt + Arrastar.' : `${clones.length} cópias criadas com Alt + Arrastar.`);
      dragRef.current = {
        mode: 'move',
        layerId: primaryClone.id,
        movedIds: clonedIds,
        origLayers,
        startX: e.clientX,
        startY: e.clientY,
        origX: primaryClone.x,
        origY: primaryClone.y,
        origW: primaryClone.width,
        origH: primaryClone.height,
        snapshot: preCloneSnapshot,
      };
      return;
    }

    const origLayers: Record<string, { x: number; y: number; width: number; height: number }> = {};
    for (const l of activeArt.layers) {
      if (baseMovedIds.includes(l.id)) {
        origLayers[l.id] = { x: l.x, y: l.y, width: l.width, height: l.height };
      }
    }
    const stageRect = stageRef.current?.getBoundingClientRect();
    const isVerticalArt = stageRect ? stageRect.width < stageRect.height * 0.9 : activeArt.format === '4:5' || activeArt.format === '9:16';
    const defaultFontSizeCqw =
      layer.kind === 'text'
        ? isVerticalArt
          ? 5.6
          : 2.8
        : layer.kind === 'badge'
          ? isVerticalArt
            ? 3
            : 1.4
          : layer.kind === 'countdown'
            ? isVerticalArt
              ? 5
              : 2.6
            : undefined;

    dragRef.current = {
      mode,
      handle,
      layerId: layer.id,
      movedIds: baseMovedIds,
      origLayers,
      startX: e.clientX,
      startY: e.clientY,
      origX: layer.x,
      origY: layer.y,
      origW: layer.width,
      origH: layer.height,
      origFontSizeCqw: layer.style.fontSizeCqw ?? defaultFontSizeCqw,
      origPaddingCqw: layer.style.paddingCqw,
      origBorderRadius: layer.style.borderRadius,
      origBorderWidth: layer.style.borderWidth,
      hasMoved: false,
      snapshot: activeArt,
    };
  };

  const startRotate = (e: React.PointerEvent, layer: StudioLayer) => {
    if (editMode !== 'free' || !activeArt || layer.locked) return;
    e.stopPropagation();
    e.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const centerX = rect.left + ((layer.x + layer.width / 2) / 100) * rect.width;
    const centerY = rect.top + ((layer.y + layer.height / 2) / 100) * rect.height;
    const startPointerAngle =
      (Math.atan2(e.clientY - centerY, e.clientX - centerX) * 180) / Math.PI;
    setSelection([layer.id]);
    setRotatingAngle(Math.round(layer.rotation || 0));
    dragRef.current = {
      mode: 'rotate',
      layerId: layer.id,
      movedIds: [layer.id],
      origLayers: { [layer.id]: { x: layer.x, y: layer.y, width: layer.width, height: layer.height } },
      startX: e.clientX,
      startY: e.clientY,
      origX: layer.x,
      origY: layer.y,
      origW: layer.width,
      origH: layer.height,
      centerX,
      centerY,
      origAngle: layer.rotation || 0,
      startPointerAngle,
      snapshot: activeArt,
    };
  };

  const handleFinishInlineEdit = useCallback(
    (layerId: string, nextText: string) => {
      setEditingLayerId(null);
      const current = activeArt?.layers.find((l) => l.id === layerId);
      if (!current || (current.text ?? '') === nextText) return;
      updateLayer(layerId, (p) => ({ ...p, text: nextText }));
    },
    [activeArt, updateLayer]
  );

  const handleConvertPsdTextLayer = useCallback(
    (layerId: string) => {
      updateLayer(layerId, (p) => convertPsdImageLayerToTextLayer(p));
      setSelection([layerId]);
      setEditingLayerId(layerId);
    },
    [setSelection, updateLayer]
  );

  const handleLayerContextMenu = (e: React.MouseEvent, layer: StudioLayer) => {
    e.preventDefault();
    e.stopPropagation();
    if (!selectedLayerIds.includes(layer.id)) {
      setSelection(activeArt ? expandWithGroup(activeArt, layer.id) : [layer.id]);
    }
    const menuW = 224;
    const menuH = 440;
    const x = Math.min(window.innerWidth - menuW - 10, Math.max(8, e.clientX));
    const y = Math.min(window.innerHeight - menuH - 10, Math.max(8, e.clientY));
    let overlapIds: string[] = [];
    if (activeArt && stageRef.current) {
      const rect = stageRef.current.getBoundingClientRect();
      if (rect.width > 10 && rect.height > 10) {
        const xPct = ((e.clientX - rect.left) / rect.width) * 100;
        const yPct = ((e.clientY - rect.top) / rect.height) * 100;
        overlapIds = getLayersAtPointPct(activeArt, xPct, yPct).map((l) => l.id);
      }
    }
    setContextMenu({ x, y, layerId: layer.id, overlapIds });
  };

  const handleMoveLayerEdge = (layerId: string, edge: 'front' | 'back') => {
    updateActiveArt((prev) => {
      const sorted = [...prev.layers].sort((a, b) => a.zIndex - b.zIndex);
      const idx = sorted.findIndex((l) => l.id === layerId);
      if (idx === -1) return prev;
      const [item] = sorted.splice(idx, 1);
      if (edge === 'front') sorted.push(item);
      else sorted.unshift(item);
      return {
        ...prev,
        layers: sorted.map((l, i) => ({ ...l, zIndex: i + 1 })),
      };
    });
  };

  const handleApplyBrandKit = (kit: StudioBrandKit, scope: BrandKitApplyScope) => {
    if (!activeArt) return;
    updateActiveArt((prev) => applyBrandKitToArt(prev, kit, scope));
    flash(
      scope === 'all'
        ? `Kit de marca "${kit.brandName}" aplicado!`
        : scope === 'colors'
          ? 'Cores da marca aplicadas na arte!'
          : 'Fontes da marca aplicadas na arte!'
    );
  };

  const handleInsertBrandLogo = () => {
    if (!activeArt) return;
    const maxZ = Math.max(0, ...activeArt.layers.map((l) => l.zIndex));
    const logoLayer = createDefaultLayer('logo', activeArt.format, maxZ + 1);
    updateActiveArt((prev) => ({
      ...prev,
      layers: [...prev.layers, logoLayer],
    }));
    setSelection([logoLayer.id]);
    flash('Logo da igreja adicionada à arte!');
  };

  useEffect(() => {
    if (!contextMenu && !shortcutsOpen) return;
    const onDown = () => {
      if (contextMenu) setContextMenu(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setContextMenu(null);
        setShortcutsOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [contextMenu, shortcutsOpen]);

  const startMarquee = (e: React.PointerEvent) => {
    if (editMode !== 'free' || !activeArt || spaceHeld) return;
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const origX = ((e.clientX - rect.left) / rect.width) * 100;
    const origY = ((e.clientY - rect.top) / rect.height) * 100;
    if (!e.shiftKey) clearSelection();
    dragRef.current = {
      mode: 'marquee',
      layerId: '',
      movedIds: [],
      origLayers: {},
      startX: e.clientX,
      startY: e.clientY,
      origX,
      origY,
      origW: 0,
      origH: 0,
      additive: e.shiftKey,
      baseSelectedIds: e.shiftKey ? [...selectedLayerIds] : [],
      snapshot: activeArt,
    };
    setMarqueeRect({ left: origX, top: origY, width: 0, height: 0 });
  };

  // Loop preview timer (keeps side effects out of state updaters and pauses when hidden)
  useEffect(() => {
    if (section !== 'loops' || !activePlaylist || !loopPreviewPlaying || activePlaylist.items.length === 0) {
      return;
    }
    const safeIdx = loopPreviewIdx % activePlaylist.items.length;
    const durMs = Math.max(2000, (activePlaylist.items[safeIdx]?.durationSec ?? 10) * 1000);
    let elapsed = 0;
    setLoopElapsedMs(0);
    const id = window.setInterval(() => {
      if (document.hidden) return;
      elapsed += 100;
      if (elapsed >= durMs) {
        elapsed = 0;
        setLoopElapsedMs(0);
        setLoopPreviewIdx((i) => (i + 1) % activePlaylist.items.length);
        setReplayKey((k) => k + 1);
      } else {
        setLoopElapsedMs(elapsed);
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [section, activePlaylist, loopPreviewIdx, loopPreviewPlaying]);

  const handleCreateBlank = (targetFormat: StudioFormat) => {
    const art = createBlankStudioArt(targetFormat);
    const record: StudioArtRecord = {
      id: art.id,
      draft: art,
      published: null,
      publishedAt: null,
      updatedAt: Date.now(),
    };
    onChangeCatalog({
      ...catalog,
      arts: [record, ...catalog.arts],
    });
    setSection('arts');
    setSelectedArtId(record.id);
    setFormat(art.format);
    clearSelection();
    setHistoryPast([]);
    setHistoryFuture([]);
    setReplayKey((k) => k + 1);
    setLeftTab('arts');
    setScreenMode('editor');
    flash(`Nova arte "${art.name}" criada.`);
  };

  const handleOpenArtFromHome = (artId: string) => {
    const found = catalog.arts.find((r) => r.id === artId);
    if (!found) return;
    setSection('arts');
    setSelectedArtId(found.id);
    setFormat(found.draft.format);
    clearSelection();
    setHistoryPast([]);
    setHistoryFuture([]);
    setLeftTab('arts');
    setScreenMode('editor');
  };

  const handleRenameArt = (artId: string, nextName: string) => {
    const trimmed = nextName.trim();
    if (!trimmed) return;
    onChangeCatalog({
      ...catalog,
      arts: catalog.arts.map((rec) =>
        rec.id === artId
          ? {
              ...rec,
              draft: { ...rec.draft, name: trimmed, updatedAt: Date.now() },
              updatedAt: Date.now(),
            }
          : rec
      ),
    });
  };

  const handleCreateFromTemplate = (templateId: string, targetFormat?: StudioFormat) => {
    const fmt = targetFormat ?? format;
    const art = createArtFromTemplate(templateId, fmt);
    const record: StudioArtRecord = {
      id: art.id,
      draft: art,
      published: null,
      publishedAt: null,
      updatedAt: Date.now(),
    };
    onChangeCatalog({
      ...catalog,
      arts: [record, ...catalog.arts],
    });
    setSection('arts');
    setSelectedArtId(record.id);
    setFormat(art.format);
    clearSelection();
    setHistoryPast([]);
    setHistoryFuture([]);
    setReplayKey((k) => k + 1);
    setLeftTab('arts');
    setScreenMode('editor');
    flash(`Rascunho "${art.name}" criado.`);
  };

  useEffect(() => {
    if (!randomMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (randomMenuRef.current && !randomMenuRef.current.contains(e.target as Node)) {
        setRandomMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRandomMenuOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [randomMenuOpen]);

  const handleSelectRandomMode = (mode: StudioRandomMode) => {
    setRandomMode(mode);
    setRandomMenuOpen(false);
    try {
      localStorage.setItem('lumina_studio_random_mode', mode);
    } catch {
      // ignore storage errors
    }
  };

  const handleRandomAction = (modeOverride?: StudioRandomMode) => {
    const mode = modeOverride ?? randomMode;
    if (modeOverride) handleSelectRandomMode(modeOverride);

    if (mode === 'style') {
      if (!activeArt) {
        // Fallback to generating a fresh art if canvas is empty
        const { art, layoutName } = generateRandomArt(format);
        const record: StudioArtRecord = {
          id: art.id,
          draft: art,
          published: null,
          publishedAt: null,
          updatedAt: Date.now(),
        };
        onChangeCatalog({ ...catalog, arts: [record, ...catalog.arts] });
        setSelectedArtId(record.id);
        clearSelection();
        setHistoryPast([]);
        setHistoryFuture([]);
        setReplayKey((k) => k + 1);
        flash(`Arte nova gerada (${layoutName}).`);
        return;
      }
      const { art: nextArt, paletteName, pairingName, bgLabel } = randomizeArtStyle(activeArt);
      updateActiveArt(() => nextArt, true);
      setReplayKey((k) => k + 1);
      flash(`Novo estilo: ${bgLabel} · ${paletteName} · ${pairingName}.`);
      return;
    }

    if (mode === 'template') {
      const { art: nextArt, templateName } = buildRandomTemplateArt(format, {
        preserveId: activeArtRecord?.id,
        currentTemplateId: lastRandomTemplateRef.current,
      });
      const matched = STUDIO_TEMPLATES.find((t) => t.name === templateName);
      if (matched) lastRandomTemplateRef.current = matched.id;

      if (activeArtRecord) {
        updateActiveArt(() => nextArt, true);
        clearSelection();
        setReplayKey((k) => k + 1);
        flash(`Modelo sorteado: "${templateName}".`);
      } else {
        const record: StudioArtRecord = {
          id: nextArt.id,
          draft: nextArt,
          published: null,
          publishedAt: null,
          updatedAt: Date.now(),
        };
        onChangeCatalog({ ...catalog, arts: [record, ...catalog.arts] });
        setSelectedArtId(record.id);
        clearSelection();
        setHistoryPast([]);
        setHistoryFuture([]);
        setReplayKey((k) => k + 1);
        flash(`Modelo sorteado: "${templateName}".`);
      }
      return;
    }

    // mode === 'generate'
    const { art: generated, layoutName } = generateRandomArt(format, activeArtRecord?.id);
    if (activeArtRecord) {
      updateActiveArt(() => generated, true);
      clearSelection();
      setReplayKey((k) => k + 1);
      flash(`Arte gerada (${layoutName}).`);
    } else {
      const record: StudioArtRecord = {
        id: generated.id,
        draft: generated,
        published: null,
        publishedAt: null,
        updatedAt: Date.now(),
      };
      onChangeCatalog({ ...catalog, arts: [record, ...catalog.arts] });
      setSelectedArtId(record.id);
      clearSelection();
      setHistoryPast([]);
      setHistoryFuture([]);
      setReplayKey((k) => k + 1);
      flash(`Arte gerada (${layoutName}).`);
    }
  };

  const handleDuplicateArt = (
    rec: StudioArtRecord,
    targetFormat?: StudioFormat,
    openInEditor = true
  ) => {
    const fmt = targetFormat ?? rec.draft.format;
    const copy =
      fmt !== rec.draft.format
        ? convertArtFormat(rec.draft, fmt)
        : {
            ...JSON.parse(JSON.stringify(rec.draft)),
            id: `art-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
            name: `${rec.draft.name} (cópia)`,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          };
    const nextRec: StudioArtRecord = {
      id: copy.id,
      draft: copy,
      published: null,
      publishedAt: null,
      updatedAt: Date.now(),
    };
    onChangeCatalog({
      ...catalog,
      arts: [nextRec, ...catalog.arts],
    });
    if (openInEditor) {
      setFormat(fmt);
      setSelectedArtId(nextRec.id);
      clearSelection();
      setHistoryPast([]);
      setHistoryFuture([]);
      setScreenMode('editor');
    }
    flash(
      targetFormat
        ? `Duplicada em formato ${targetFormat}. Revise e disponibilize.`
        : `Arte duplicada como rascunho.`
    );
  };

  const handlePublishArt = (rec: StudioArtRecord) => {
    const wasPublished = Boolean(rec.published);
    onChangeCatalog({
      ...catalog,
      arts: catalog.arts.map((r) => (r.id === rec.id ? publishArtRecord(r) : r)),
    });
    flash(
      wasPublished
        ? `"${rec.draft.name}" atualizada no programa!`
        : `"${rec.draft.name}" disponibilizada em ${rec.draft.format === '16:9' ? 'Mídia & Telas' : 'Live & Social Instagram'}!`
    );
  };

  const handleUnpublishArt = (rec: StudioArtRecord) => {
    onChangeCatalog({
      ...catalog,
      arts: catalog.arts.map((r) => (r.id === rec.id ? unpublishArtRecord(r) : r)),
    });
    setConfirmUnpublishId(null);
    flash(`"${rec.draft.name}" removida do programa (rascunho mantido).`);
  };

  const handleDiscardArt = (rec: StudioArtRecord) => {
    onChangeCatalog({
      ...catalog,
      arts: catalog.arts.map((r) => (r.id === rec.id ? discardArtDraft(r) : r)),
    });
    setHistoryPast([]);
    setHistoryFuture([]);
    flash('Alterações descartadas.');
  };

  const handleDeleteArt = (id: string) => {
    const remaining = catalog.arts.filter((r) => r.id !== id);
    onChangeCatalog({
      ...catalog,
      arts: remaining,
      playlists: catalog.playlists.map((p) => ({
        ...p,
        draft: { ...p.draft, items: p.draft.items.filter((it) => it.artId !== id) },
      })),
    });
    setConfirmDeleteId(null);
    if (selectedArtId === id) {
      setSelectedArtId(remaining[0]?.id ?? null);
      clearSelection();
    }
    flash('Arte excluída.');
  };

  const handleAddBlock = (kind: StudioLayerKind) => {
    if (!activeArt) {
      flash('Crie ou escolha uma arte primeiro.');
      return;
    }
    const maxZ = activeArt.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
    const layer = createDefaultLayer(kind, activeArt.format, maxZ + 1);
    updateActiveArt((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
    setSelection([layer.id]);
    setEditMode('free');
  };

  const handleAddGraphic = (graphicId: string) => {
    if (!activeArt) {
      flash('Crie ou escolha uma arte primeiro.');
      return;
    }
    const maxZ = activeArt.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
    const layer = createGraphicLayer(graphicId, activeArt.format, maxZ + 1, activeArt.accentColor);
    updateActiveArt((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
    setSelection([layer.id]);
    setEditMode('free');
    flash(`Vetor "${layer.name}" adicionado.`);
  };

  const handleAddShapeVariant = (variant: StudioShapeVariant, label: string) => {
    if (!activeArt) {
      flash('Crie ou escolha uma arte primeiro.');
      return;
    }
    const maxZ = activeArt.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
    const layer = createShapeVariantLayer(variant, activeArt.format, maxZ + 1, label, activeArt.accentColor);
    updateActiveArt((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
    setSelection([layer.id]);
    setEditMode('free');
    flash(`Forma "${label}" adicionada.`);
  };

  const handleAddEffectLayer = (variant: StudioFxLayerVariant) => {
    if (!activeArt) {
      flash('Crie ou escolha uma arte primeiro.');
      return;
    }
    const maxZ = activeArt.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
    const layer = createEffectLayer(variant, activeArt.format, maxZ + 1);
    updateActiveArt((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
    setSelection([layer.id]);
    setEditMode('free');
    flash(`Efeito "${layer.name}" adicionado ao palco.`);
  };

  const handleAddAssetLayer = (asset: StudioBackgroundAsset) => {
    if (!activeArt) {
      flash('Crie ou escolha uma arte primeiro.');
      return;
    }
    const maxZ = activeArt.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
    const base = createDefaultLayer('image', activeArt.format, maxZ + 1);
    const layerW = asset.ratio === '16:9' ? 56 : asset.ratio === '9:16' ? 36 : 44;
    const layerH = asset.ratio === '16:9' ? 40 : asset.ratio === '9:16' ? 54 : 46;
    const layer = {
      ...base,
      name: asset.name,
      mediaId: asset.mediaId,
      mediaKind: 'image' as const,
      width: layerW,
      height: layerH,
      x: Math.round((100 - layerW) / 2),
      y: Math.round((100 - layerH) / 2),
      style: {
        ...base.style,
        mediaFit: 'cover' as const,
        borderRadius: 16,
      },
    };
    updateActiveArt((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
    setSelection([layer.id]);
    setEditMode('free');
    flash(`Imagem "${asset.name}" inserida como camada.`);
  };

  const handleAddTextCombo = (combo: StudioTextCombo) => {
    if (!activeArt) {
      flash('Crie ou escolha uma arte primeiro.');
      return;
    }
    const maxZ = activeArt.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
    const created = instantiateTextComboLayers(combo, activeArt.format, maxZ);
    updateActiveArt((prev) => ({ ...prev, layers: [...prev.layers, ...created] }));
    setSelection(created.map((c) => c.id));
    setEditMode('free');
    flash(`Combinação "${combo.name}" adicionada (duplo clique para editar).`);
  };

  const handleApplyDesignStyle = (
    style: StudioDesignStyle,
    opts: { mode: 'combined' | 'colors' | 'fonts'; shuffleStep: number; applyAllPages: boolean }
  ) => {
    if (!activeArt) {
      flash('Crie ou escolha uma arte primeiro.');
      return;
    }
    updateActiveArt((prev) => applyDesignStyleToArt(prev, style, opts));
    const variantLabel = SHUFFLE_VARIANT_LABELS[((opts.shuffleStep % 4) + 4) % 4];
    flash(
      opts.mode === 'fonts'
        ? `Fontes "${style.name}" aplicadas.`
        : `Estilo "${style.name}" · ${variantLabel}${opts.applyAllPages ? ' (todas as páginas)' : ''}.`
    );
  };

  const handleMagicConvertInPlace = (targetFormat: StudioFormat) => {
    if (!activeArt) return;
    updateActiveArt((prev) => autoReflowArt(prev, targetFormat));
    setFormat(targetFormat);
    clearSelection();
    flash(`Arte convertida para ${getStudioFormatMeta(targetFormat).label}.`);
  };

  const handleMagicCreateCopies = (targetFormats: StudioFormat[]) => {
    if (!activeArt || targetFormats.length === 0) return;
    const now = Date.now();
    const newRecords: StudioArtRecord[] = targetFormats.map((fmt) => {
      const resized = magicResizeArt(activeArt, fmt, { inPlace: false });
      return {
        id: resized.id,
        draft: resized,
        published: null,
        publishedAt: null,
        updatedAt: now,
      };
    });
    onChangeCatalog({
      ...catalog,
      arts: [...newRecords, ...catalog.arts],
    });
    const first = newRecords[0];
    setFormat(first.draft.format);
    setSelectedArtId(first.id);
    clearSelection();
    setHistoryPast([]);
    setHistoryFuture([]);
    flash(
      newRecords.length === 1
        ? `Cópia mágica criada em ${getStudioFormatMeta(first.draft.format).label}.`
        : `${newRecords.length} versões criadas pelo Redimensionamento Mágico.`
    );
  };

  const handleReorderLayers = (
    sourceId: string,
    targetId: string,
    position: 'before' | 'after'
  ) => {
    if (!activeArt || sourceId === targetId) return;
    updateActiveArt((prev) => {
      // Visual list displays highest zIndex first (descending)
      const desc = [...prev.layers].sort((a, b) => b.zIndex - a.zIndex);
      const fromIdx = desc.findIndex((l) => l.id === sourceId);
      if (fromIdx === -1) return prev;
      const [moved] = desc.splice(fromIdx, 1);
      const toIdx = desc.findIndex((l) => l.id === targetId);
      if (toIdx === -1) return prev;
      const insertAt = position === 'before' ? toIdx : toIdx + 1;
      desc.splice(insertAt, 0, moved);
      const total = desc.length;
      const zMap = new Map<string, number>();
      desc.forEach((l, i) => zMap.set(l.id, total - i));
      return {
        ...prev,
        layers: prev.layers.map((l) => ({ ...l, zIndex: zMap.get(l.id) ?? l.zIndex })),
      };
    });
  };

  const handleUpdateBackground = (patch: Partial<StudioBackground>) => {
    if (!activeArt) return;
    updateActiveArt((prev) => ({
      ...prev,
      background: { ...prev.background, ...patch },
    }));
  };

  const handleApplyPalette = (pal: StudioColorPalette) => {
    if (!activeArt) return;
    const isLight = pal.category === 'claro';
    updateActiveArt((prev) => ({
      ...prev,
      accentColor: pal.accent,
      background: {
        ...prev.background,
        kind: isLight ? 'gradient' : prev.background.kind,
        themeId: pal.themeId,
        gradientColors: pal.gradient,
        solidColor: pal.gradient[0],
        scrimOpacity: isLight ? 0 : prev.background.scrimOpacity,
      },
      layers: prev.layers.map((ly) => {
        if (ly.kind === 'badge') {
          return {
            ...ly,
            style: {
              ...ly.style,
              color: isLight ? pal.text : pal.muted,
              borderColor: pal.accent,
              bgColor: pal.accent,
            },
          };
        }
        if (ly.kind === 'text') {
          const isMutedRole =
            ly.guidedRole === 'subtitle' ||
            ly.guidedRole === 'body' ||
            ly.guidedRole === 'location';
          return {
            ...ly,
            style: {
              ...ly.style,
              color: isMutedRole ? pal.muted : pal.text,
            },
          };
        }
        if (ly.kind === 'graphic') {
          return {
            ...ly,
            style: {
              ...ly.style,
              color: pal.accent,
              graphicGradient: ly.style.graphicGradient
                ? [pal.accent, pal.muted]
                : ly.style.graphicGradient,
            },
          };
        }
        if (ly.kind === 'shape' && ly.style.shapeVariant === 'line') {
          return { ...ly, style: { ...ly.style, bgColor: pal.accent } };
        }
        if (ly.kind === 'shape' && ly.style.shapeVariant === 'ring') {
          return { ...ly, style: { ...ly.style, borderColor: pal.accent } };
        }
        if (ly.kind === 'ticker') {
          return { ...ly, style: { ...ly.style, bgColor: pal.accent } };
        }
        if (ly.kind === 'agenda') {
          return { ...ly, style: { ...ly.style, accentColor: pal.accent } };
        }
        return ly;
      }),
    }));
    flash(`Paleta "${pal.name}" aplicada.`);
  };

  const handleApplyChurchData = (kit: StudioBrandKit) => {
    if (!activeArt) return;
    let updatedCount = 0;
    updateActiveArt((prev) => {
      const res = applyChurchDataToArt(prev, kit);
      updatedCount = res.updatedCount;
      return res.art;
    });
    if (updatedCount > 0) {
      flash(`${updatedCount} campo${updatedCount > 1 ? 's' : ''} preenchido${updatedCount > 1 ? 's' : ''} com os dados da igreja.`);
    } else {
      flash('Nenhum campo de igreja ou endereço detectado nesta arte.');
    }
  };

  const handleOpenSpeakerSwap = (layerId?: string) => {
    if (layerId) {
      setSelection([layerId]);
    }
    setSpeakerSwapOpen(true);
  };

  const handleUploadSpeakerPhoto = async (layerId: string, file: File) => {
    try {
      const saved = await saveCustomMediaFile(file);
      updateLayer(layerId, (prev) => ({
        ...prev,
        mediaId: saved.id,
        mediaKind: 'image',
        imageMask:
          !prev.imageMask || prev.imageMask === 'none' ? 'fade-bottom' : prev.imageMask,
        imageFadeStart: prev.imageFadeStart ?? 44,
        imageFadeSoftness: prev.imageFadeSoftness ?? 46,
        style: {
          ...prev.style,
          clipMask: undefined,
        },
      }));
      setSelection([layerId]);
      flash('Foto do preletor atualizada com degradê na base.');
    } catch {
      flash('Não foi possível salvar a foto selecionada.');
    }
  };

  const handleApplyTextStyle = (preset: StudioTextStylePreset) => {
    if (!activeArt) {
      flash('Crie ou escolha uma arte primeiro.');
      return;
    }
    const isSelText =
      selectedLayer &&
      (selectedLayer.kind === 'text' ||
        selectedLayer.kind === 'badge' ||
        selectedLayer.kind === 'ticker' ||
        selectedLayer.kind === 'countdown');

    if (isSelText) {
      updateLayer(selectedLayer.id, (prev) => ({
        ...prev,
        style: { ...prev.style, ...preset.style },
      }));
      flash(`Efeito "${preset.name}" aplicado em "${selectedLayer.name}".`);
      return;
    }

    if (editMode === 'guided') {
      const headline =
        activeArt.layers.find((l) => l.guidedRole === 'headline') ??
        activeArt.layers.find((l) => l.kind === 'text');
      if (headline) {
        updateLayer(headline.id, (prev) => ({
          ...prev,
          style: { ...prev.style, ...preset.style },
        }));
        flash(`Efeito "${preset.name}" aplicado ao título.`);
        return;
      }
    }

    const maxZ = activeArt.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
    const base = createDefaultLayer('text', activeArt.format, maxZ + 1);
    const created: StudioLayer = {
      ...base,
      name: preset.name,
      text: preset.sample,
      style: { ...base.style, ...preset.style },
    };
    updateActiveArt((prev) => ({ ...prev, layers: [...prev.layers, created] }));
    setSelection([created.id]);
    setEditMode('free');
    flash(`Texto "${preset.name}" adicionado ao palco.`);
  };

  const handleApplyFont = (fontId: StudioFontFamily) => {
    if (!activeArt) return;
    const isSelText =
      selectedLayer &&
      (selectedLayer.kind === 'text' ||
        selectedLayer.kind === 'badge' ||
        selectedLayer.kind === 'ticker' ||
        selectedLayer.kind === 'countdown');
    const target =
      (isSelText ? selectedLayer : null) ??
      activeArt.layers.find((l) => l.guidedRole === 'headline') ??
      activeArt.layers.find((l) => l.kind === 'text');
    if (!target) {
      flash('Adicione uma camada de texto primeiro.');
      return;
    }
    updateLayer(target.id, (prev) => ({
      ...prev,
      style: { ...prev.style, fontFamily: fontId },
    }));
  };

  const handleApplyFontPairing = (pairing: StudioFontPairing) => {
    if (!activeArt) return;
    updateActiveArt((prev) => ({
      ...prev,
      layers: prev.layers.map((ly) => {
        if (ly.kind === 'badge' || ly.guidedRole === 'badge') {
          return { ...ly, style: { ...ly.style, fontFamily: pairing.badge } };
        }
        if (ly.guidedRole === 'headline' || ly.guidedRole === 'verse') {
          return { ...ly, style: { ...ly.style, fontFamily: pairing.headline } };
        }
        if (ly.kind === 'text' || ly.kind === 'ticker') {
          return { ...ly, style: { ...ly.style, fontFamily: pairing.subtitle } };
        }
        return ly;
      }),
    }));
    flash(`Combinação "${pairing.name}" aplicada.`);
  };

  const handleDuplicateLayer = (layerId: string) => {
    if (!activeArt) return;
    const orig = activeArt.layers.find((l) => l.id === layerId);
    if (!orig) return;
    const maxZ = activeArt.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
    const copy: StudioLayer = {
      ...JSON.parse(JSON.stringify(orig)),
      id: `ly-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${orig.name} (cópia)`,
      x: Math.min(90, orig.x + 2.5),
      y: Math.min(90, orig.y + 2.5),
      zIndex: maxZ + 1,
    };
    updateActiveArt((prev) => ({ ...prev, layers: [...prev.layers, copy] }));
    setSelection([copy.id]);
  };

  const handleDeleteLayer = (layerId: string) => {
    updateActiveArt((prev) => ({
      ...prev,
      layers: prev.layers.filter((l) => l.id !== layerId),
    }));
    setSelection(selectedLayerIds.filter((id) => id !== layerId));
  };

  const handleMoveLayerZ = (layerId: string, dir: 'up' | 'down') => {
    updateActiveArt((prev) => {
      const sorted = [...prev.layers].sort((a, b) => a.zIndex - b.zIndex);
      const idx = sorted.findIndex((l) => l.id === layerId);
      if (idx === -1) return prev;
      const target = dir === 'up' ? idx + 1 : idx - 1;
      if (target < 0 || target >= sorted.length) return prev;
      [sorted[idx], sorted[target]] = [sorted[target], sorted[idx]];
      return {
        ...prev,
        layers: sorted.map((l, i) => ({ ...l, zIndex: i + 1 })),
      };
    });
  };

  const handleAlignSelectedLayer = (
    mode: 'left' | 'center-x' | 'right' | 'top' | 'center-y' | 'bottom' | 'center-both'
  ) => {
    if (!activeArt || selectedUnlockedLayers.length === 0) return;
    const safe = getStudioFormatMeta(activeArt.format).safeZone;
    const marginX = safe.left;
    const marginRight = safe.right;
    const marginTop = safe.top;
    const marginBottom = safe.bottom;
    const isVert = activeArt.format === '9:16';

    const minX = Math.min(...selectedUnlockedLayers.map((l) => l.x));
    const minY = Math.min(...selectedUnlockedLayers.map((l) => l.y));
    const maxX = Math.max(...selectedUnlockedLayers.map((l) => l.x + l.width));
    const maxY = Math.max(...selectedUnlockedLayers.map((l) => l.y + l.height));
    const bw = maxX - minX;
    const bh = maxY - minY;

    let dx = 0;
    let dy = 0;
    if (mode === 'left') dx = marginX - minX;
    if (mode === 'center-x' || mode === 'center-both') dx = (100 - bw) / 2 - minX;
    if (mode === 'right') dx = 100 - marginRight - bw - minX;
    if (mode === 'top') dy = marginTop - minY;
    if (mode === 'center-y' || mode === 'center-both') {
      dy = (isVert ? (marginTop + (100 - marginBottom) - bh) / 2 : (100 - bh) / 2) - minY;
    }
    if (mode === 'bottom') dy = 100 - marginBottom - bh - minY;

    const idSet = new Set(selectedUnlockedLayers.map((l) => l.id));
    updateActiveArt((prev) => ({
      ...prev,
      layers: prev.layers.map((p) =>
        idSet.has(p.id)
          ? {
              ...p,
              x: Number((p.x + dx).toFixed(2)),
              y: Number((p.y + dy).toFixed(2)),
            }
          : p
      ),
    }));
  };

  const handleGroupSelected = () => {
    if (!activeArt || selectedUnlockedLayers.length < 2) {
      flash('Selecione pelo menos 2 camadas desbloqueadas para agrupar.');
      return;
    }
    const gid = `grp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const idSet = new Set(selectedUnlockedLayers.map((l) => l.id));
    updateActiveArt((prev) => ({
      ...prev,
      layers: prev.layers.map((l) => (idSet.has(l.id) ? { ...l, groupId: gid } : l)),
    }));
    flash(`${selectedUnlockedLayers.length} camadas agrupadas.`);
  };

  const handleDistributeSelected = (axis: 'x' | 'y') => {
    if (!activeArt || selectedUnlockedLayers.length < 3) return;
    const sorted = [...selectedUnlockedLayers].sort((a, b) =>
      axis === 'x' ? a.x - b.x : a.y - b.y
    );
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    const totalSize = sorted.reduce(
      (sum, l) => sum + (axis === 'x' ? l.width : l.height),
      0
    );
    const span =
      axis === 'x'
        ? last.x + last.width - first.x
        : last.y + last.height - first.y;
    const gap = (span - totalSize) / (sorted.length - 1);

    const nextPos = new Map<string, number>();
    let cursor = axis === 'x' ? first.x : first.y;
    for (const l of sorted) {
      nextPos.set(l.id, Number(cursor.toFixed(2)));
      cursor += (axis === 'x' ? l.width : l.height) + gap;
    }

    updateActiveArt((prev) => ({
      ...prev,
      layers: prev.layers.map((l) => {
        const pos = nextPos.get(l.id);
        if (pos === undefined) return l;
        return axis === 'x' ? { ...l, x: pos } : { ...l, y: pos };
      }),
    }));
    flash(axis === 'x' ? 'Camadas distribuídas na horizontal.' : 'Camadas distribuídas na vertical.');
  };

  // Guides handlers
  const handleAddGuide = useCallback(
    (axis: 'x' | 'y', pos: number) => {
      updateActiveArt((prev) => ({
        ...prev,
        guides: [
          ...(prev.guides ?? []),
          { id: `gd-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`, axis, pos },
        ],
      }));
    },
    [updateActiveArt]
  );

  const handleUpdateGuide = useCallback(
    (id: string, pos: number) => {
      updateActiveArt(
        (prev) => ({
          ...prev,
          guides: (prev.guides ?? []).map((g) => (g.id === id ? { ...g, pos } : g)),
        }),
        false
      );
    },
    [updateActiveArt]
  );

  const handleRemoveGuide = useCallback(
    (id: string) => {
      updateActiveArt((prev) => ({
        ...prev,
        guides: (prev.guides ?? []).filter((g) => g.id !== id),
      }));
    },
    [updateActiveArt]
  );

  const handleClearGuides = useCallback(() => {
    updateActiveArt((prev) => ({ ...prev, guides: [] }));
    flash('Guias removidas.');
  }, [flash, updateActiveArt]);

  // Carousel page handlers
  const handleSelectPage = (pageId: string) => {
    clearSelection();
    setEditingLayerId(null);
    updateActiveArt((prev) => selectArtPage(prev, pageId), false);
  };

  const handleAddPage = () => {
    clearSelection();
    setEditingLayerId(null);
    updateActiveArt((prev) => addArtPage(prev));
    flash('Nova página adicionada ao carrossel.');
  };

  const handleDuplicatePage = (pageId: string) => {
    clearSelection();
    setEditingLayerId(null);
    updateActiveArt((prev) => duplicateArtPage(prev, pageId));
    flash('Slide duplicado.');
  };

  const handleMovePage = (pageId: string, dir: 'left' | 'right') => {
    updateActiveArt((prev) => moveArtPage(prev, pageId, dir));
  };

  const handleDeletePage = (pageId: string) => {
    clearSelection();
    setEditingLayerId(null);
    updateActiveArt((prev) => deleteArtPage(prev, pageId));
    flash('Slide excluído.');
  };

  // Custom templates & folders handlers
  const openSaveTemplateModal = () => {
    if (!activeArt) return;
    setSaveTplModal({
      open: true,
      name: `${activeArt.name} (Modelo)`,
      category: activeArt.category,
    });
  };

  const handleConfirmSaveTemplate = () => {
    if (!activeArt) return;
    const tpl = createUserTemplateFromArt(activeArt, saveTplModal.name, saveTplModal.category);
    setUserTemplates((prev) => [tpl, ...prev]);
    setSaveTplModal((p) => ({ ...p, open: false }));
    flash(`Modelo "${tpl.name}" salvo em Meus modelos!`);
  };

  const handleCreateFromUserTemplate = (tpl: StudioUserTemplate) => {
    const art = instantiateArtFromUserTemplate(tpl);
    const record: StudioArtRecord = {
      id: art.id,
      draft: art,
      published: null,
      publishedAt: null,
      updatedAt: Date.now(),
    };
    onChangeCatalog({
      ...catalog,
      arts: [record, ...catalog.arts],
    });
    setFormat(art.format);
    setSelectedArtId(art.id);
    clearSelection();
    setHistoryPast([]);
    setHistoryFuture([]);
    setLeftTab('arts');
    flash(`Arte criada a partir de "${tpl.name}"!`);
  };

  const handleDeleteUserTemplate = (tplId: string) => {
    setUserTemplates((prev) => prev.filter((t) => t.id !== tplId));
    flash('Modelo salvo removido.');
  };

  const handleCreateFolder = () => {
    const clean = newFolderName.trim();
    if (!clean) return;
    const fld = createStudioFolder(clean);
    setFolders((prev) => [...prev, fld]);
    setNewFolderName('');
    setNewFolderOpen(false);
    setSelectedFolderId(fld.id);
    flash(`Pasta "${fld.name}" criada.`);
  };

  const handleRenameFolder = (id: string) => {
    const clean = renamingFolderName.trim();
    if (!clean) {
      setRenamingFolderId(null);
      return;
    }
    setFolders((prev) => prev.map((f) => (f.id === id ? { ...f, name: clean } : f)));
    setRenamingFolderId(null);
    flash('Pasta renomeada.');
  };

  const handleDeleteFolder = (id: string) => {
    setFolders((prev) => prev.filter((f) => f.id !== id));
    if (selectedFolderId === id) setSelectedFolderId('all');
    onChangeCatalog({
      ...catalog,
      arts: catalog.arts.map((r) =>
        r.draft.folderId === id ? { ...r, draft: { ...r.draft, folderId: null } } : r
      ),
    });
    flash('Pasta excluída. As artes foram mantidas em "Sem pasta".');
  };

  const handleAssignArtFolder = (artId: string, folderId: string | null) => {
    onChangeCatalog({
      ...catalog,
      arts: catalog.arts.map((r) =>
        r.id === artId
          ? { ...r, draft: { ...r.draft, folderId }, updatedAt: Date.now() }
          : r
      ),
    });
  };

  const handleUngroupSelected = () => {
    if (!activeArt || selectedLayers.length === 0) return;
    const gids = new Set(
      selectedLayers.filter((l) => l.groupId).map((l) => l.groupId as string)
    );
    if (gids.size === 0) return;
    updateActiveArt((prev) => ({
      ...prev,
      layers: prev.layers.map((l) =>
        l.groupId && gids.has(l.groupId) ? { ...l, groupId: undefined } : l
      ),
    }));
    flash('Camadas desagrupadas.');
  };

  const handleDuplicateSelectedLayers = () => {
    if (!activeArt || selectedLayers.length === 0) return;
    const now = Date.now().toString(36);
    const maxZ = activeArt.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
    const groupMap = new Map<string, string>();
    const clones: StudioLayer[] = selectedLayers.map((l, idx) => {
      let nextGid: string | undefined;
      if (l.groupId) {
        if (!groupMap.has(l.groupId)) {
          groupMap.set(l.groupId, `grp-${now}-${idx}`);
        }
        nextGid = groupMap.get(l.groupId);
      }
      return {
        ...JSON.parse(JSON.stringify(l)),
        id: `ly-${now}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        groupId: nextGid,
        name: `${l.name} (cópia)`,
        x: Math.min(92, Number((l.x + 2.5).toFixed(2))),
        y: Math.min(92, Number((l.y + 2.5).toFixed(2))),
        zIndex: maxZ + idx + 1,
      };
    });
    updateActiveArt((prev) => ({ ...prev, layers: [...prev.layers, ...clones] }));
    setSelection(clones.map((c) => c.id));
    flash(`${clones.length} ${clones.length === 1 ? 'camada duplicada' : 'camadas duplicadas'}.`);
  };

  const handleDeleteSelectedLayers = () => {
    if (!activeArt || selectedUnlockedLayers.length === 0) return;
    const idSet = new Set(selectedUnlockedLayers.map((l) => l.id));
    updateActiveArt((prev) => ({
      ...prev,
      layers: prev.layers.filter((l) => !idSet.has(l.id)),
    }));
    clearSelection();
    flash(`${idSet.size} ${idSet.size === 1 ? 'camada excluída' : 'camadas excluídas'}.`);
  };

  const handleCopyLayerStyle = () => {
    if (!selectedLayer) return;
    setCopiedStyle({
      sourceName: selectedLayer.name,
      style: JSON.parse(JSON.stringify(selectedLayer.style)) as StudioLayerStyle,
      anim: JSON.parse(JSON.stringify(selectedLayer.anim)) as StudioLayerAnim,
    });
    flash(`Estilo copiado de "${selectedLayer.name}".`);
  };

  const handlePasteLayerStyle = () => {
    if (!selectedLayer || !copiedStyle) return;
    if (selectedLayer.locked) {
      flash('Desbloqueie a camada antes de colar o estilo.');
      return;
    }
    updateLayer(selectedLayer.id, (p) => ({
      ...p,
      style: {
        ...p.style,
        ...JSON.parse(JSON.stringify(copiedStyle.style)),
      },
      anim: JSON.parse(JSON.stringify(copiedStyle.anim)) as StudioLayerAnim,
    }));
    flash(`Estilo colado em "${selectedLayer.name}".`);
  };

  const ZOOM_STEPS: Array<'fit' | 0.75 | 1 | 1.5 | 2> = ['fit', 0.75, 1, 1.5, 2];
  const stepZoom = (delta: 1 | -1) => {
    setCanvasZoom((curr) => {
      const idx = ZOOM_STEPS.indexOf(curr);
      const safeIdx = idx === -1 ? 0 : idx;
      const nextIdx = Math.max(0, Math.min(ZOOM_STEPS.length - 1, safeIdx + delta));
      return ZOOM_STEPS[nextIdx];
    });
  };

  // Playlists
  const handleCreatePlaylist = () => {
    const now = Date.now();
    const pl: StudioPlaylist = {
      id: `pl-${now.toString(36)}`,
      name: `Loop ${format} ${catalog.playlists.length + 1}`,
      format,
      items: [],
      repeat: true,
      defaultTransition: 'fade',
      createdAt: now,
      updatedAt: now,
    };
    const rec: StudioPlaylistRecord = {
      id: pl.id,
      draft: pl,
      published: null,
      publishedAt: null,
      updatedAt: now,
    };
    onChangeCatalog({ ...catalog, playlists: [rec, ...catalog.playlists] });
    setSelectedPlaylistId(rec.id);
    setLoopPreviewIdx(0);
    setLoopElapsedMs(0);
    flash('Nova playlist de loop criada.');
  };

  const updateActivePlaylist = (updater: (prev: StudioPlaylist) => StudioPlaylist) => {
    if (!selectedPlaylistId) return;
    onChangeCatalog({
      ...catalog,
      playlists: catalog.playlists.map((p) =>
        p.id === selectedPlaylistId
          ? { ...p, draft: { ...updater(p.draft), updatedAt: Date.now() }, updatedAt: Date.now() }
          : p
      ),
    });
  };

  const handlePublishPlaylist = (rec: StudioPlaylistRecord) => {
    if (rec.draft.items.length === 0) {
      flash('Adicione pelo menos uma arte antes de disponibilizar o loop.');
      return;
    }
    // Automatically ensure every art used by this loop has a published snapshot too
    const referencedIds = new Set(rec.draft.items.map((it) => it.artId));
    const nextArts = catalog.arts.map((artRec) => {
      if (referencedIds.has(artRec.id) && !artRec.published) {
        return publishArtRecord(artRec);
      }
      return artRec;
    });
    const nextPlaylists = catalog.playlists.map((p) =>
      p.id === rec.id ? publishPlaylistRecord(p) : p
    );
    onChangeCatalog({ arts: nextArts, playlists: nextPlaylists });
    flash(`Loop "${rec.draft.name}" disponibilizado no programa!`);
  };

  const artIsDirty = activeArtRecord ? hasUnpublishedArtChanges(activeArtRecord) : false;
  const artIsPublished = Boolean(activeArtRecord?.published);
  const plIsDirty = activePlaylistRecord ? hasUnpublishedPlaylistChanges(activePlaylistRecord) : false;
  const plIsPublished = Boolean(activePlaylistRecord?.published);

  const filteredArts = useMemo(
    () =>
      catalog.arts.filter((r) => {
        if (r.draft.format !== format) return false;
        if (selectedFolderId === 'none') return !r.draft.folderId;
        if (selectedFolderId !== 'all') return r.draft.folderId === selectedFolderId;
        return true;
      }),
    [catalog.arts, format, selectedFolderId]
  );

  const loopPreviewCurrentItem =
    activePlaylist && activePlaylist.items.length > 0
      ? activePlaylist.items[loopPreviewIdx % activePlaylist.items.length]
      : null;
  const loopPreviewArt = useMemo(() => {
    if (!loopPreviewCurrentItem) return null;
    const rec = catalog.arts.find((a) => a.id === loopPreviewCurrentItem.artId);
    return rec?.draft ?? null;
  }, [catalog.arts, loopPreviewCurrentItem]);

  const psdModalNode = (
    <StudioPsdBlueprintModal
      open={psdBlueprintOpen}
      onClose={() => setPsdBlueprintOpen(false)}
      onImportedRecords={(records) => {
        if (records.length === 0) return;
        const existingIds = new Set(records.map((r) => r.id));
        onChangeCatalog({
          ...catalog,
          arts: [...records, ...catalog.arts.filter((a) => !existingIds.has(a.id))],
        });
        const first = records[0];
        setSection('arts');
        setSelectedArtId(first.id);
        setFormat(first.draft.format);
        setLeftTab('arts');
        setScreenMode('editor');
        clearSelection();
        setReplayKey((k) => k + 1);
        flash(
          records.length === 1
            ? `PSD “${first.draft.name}” (${first.draft.customWidth ?? '?'}×${first.draft.customHeight ?? '?'}) importado!`
            : `${records.length} PSDs importados mantendo a proporção original!`
        );
      }}
      onUpdateImportedRecords={(records) => {
        if (records.length === 0) return;
        const byId = new Map(records.map((r) => [r.id, r]));
        onChangeCatalog({
          ...catalog,
          arts: catalog.arts.map((a) => byId.get(a.id) ?? a),
        });
        flash('Fonte atualizada nas camadas do PSD!');
      }}
    />
  );

  if (screenMode === 'home') {
    return (
      <div className="flex h-full min-h-0 flex-col bg-studio-bg text-studio-text">
        <StudioHomeScreen
          variant="desktop"
          arts={catalog.arts}
          defaultFormat={format}
          pixConfig={pixConfig}
          instagramConfig={instagramConfig}
          churchLogoId={churchLogoId}
          churchName={churchName}
          onBackToLumina={onBackToLumina}
          activeArtName={activeArt?.name ?? null}
          onResumeActiveArt={activeArt ? () => setScreenMode('editor') : undefined}
          onCreateBlank={handleCreateBlank}
          onOpenArt={handleOpenArtFromHome}
          onDuplicateArt={(rec) => handleDuplicateArt(rec, undefined, false)}
          onDeleteArt={handleDeleteArt}
          onRenameArt={handleRenameArt}
          onUseTemplate={(tplId, fmt) => handleCreateFromTemplate(tplId, fmt)}
          onBrowseAllTemplates={() => {
            setSection('arts');
            setLeftTab('templates');
            setScreenMode('editor');
          }}
          onOpenPsdImport={() => setPsdBlueprintOpen(true)}
          onImportProjectFile={(f) => {
            const existingIds = new Set(catalog.arts.map((a) => a.id));
            void importStudioProjectFile(f, existingIds)
              .then(({ record }) => {
                onChangeCatalog({
                  ...catalog,
                  arts: [record, ...catalog.arts.filter((a) => a.id !== record.id)],
                });
                setSection('arts');
                setSelectedArtId(record.id);
                setFormat(record.draft.format);
                clearSelection();
                setScreenMode('editor');
                flash(`Arte “${record.draft.name}” importada com sucesso!`);
              })
              .catch((err) => {
                flash(err instanceof Error ? err.message : 'Arquivo .lumina-art inválido.');
              });
          }}
          folders={folders}
          onFoldersChange={setFolders}
          onInstantiateUserTemplate={(_tpl, createdRecord) => {
            onChangeCatalog({
              ...catalog,
              arts: [createdRecord, ...catalog.arts.filter((a) => a.id !== createdRecord.id)],
            });
            setSection('arts');
            setSelectedArtId(createdRecord.id);
            setFormat(createdRecord.draft.format);
            clearSelection();
            setScreenMode('editor');
            flash(`Arte criada a partir de “${createdRecord.draft.name}”.`);
          }}
          onMoveArtToFolder={(artId, folderId) => {
            onChangeCatalog({
              ...catalog,
              arts: catalog.arts.map((a) =>
                a.id === artId
                  ? { ...a, draft: { ...a.draft, folderId }, updatedAt: Date.now() }
                  : a
              ),
            });
          }}
          onGeneratedSeries={(records, folder) => {
            if (records.length === 0) return;
            const existingIds = new Set(records.map((r) => r.id));
            onChangeCatalog({
              ...catalog,
              arts: [...records, ...catalog.arts.filter((a) => !existingIds.has(a.id))],
            });
            setSelectedArtId(records[0].id);
            setFormat(records[0].draft.format);
            if (folder) setSelectedFolderId(folder.id);
            clearSelection();
            setScreenMode('editor');
            flash(`${records.length} artes geradas em série!`);
          }}
        />
        {psdModalNode}
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-studio-bg text-studio-text">
      {/* Single-Row Clean Top Studio Bar (3 Zones) */}
      <div className="flex h-12 shrink-0 flex-nowrap items-center justify-between gap-4 border-b border-studio-border bg-studio-rail px-3.5">
        {/* Zone 1: Navigation & Section */}
        <div className="flex min-w-0 shrink-0 items-center gap-2">
          {onBackToLumina && (
            <button
              type="button"
              onClick={onBackToLumina}
              title="Voltar para a operação de projeção (segue ativa em segundo plano)"
              className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-studio-border bg-studio-surface px-2.5 text-xs font-semibold text-studio-text transition-colors hover:border-blue-500/60 hover:bg-studio-elevated"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Voltar ao Lumina</span>
              <span className="xl:hidden">Lumina</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setScreenMode('home')}
            title="Voltar para a Tela Inicial do Studio"
            className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-studio-border bg-studio-surface px-2.5 text-xs font-semibold text-studio-text transition-colors hover:border-blue-500/60 hover:bg-studio-elevated"
          >
            <Home className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            <span>Início</span>
          </button>
          <div className="flex items-center rounded-md border border-studio-border bg-studio-panel p-0.5">
            <button
              type="button"
              onClick={() => setSection('arts')}
              className={`h-7 rounded px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                section === 'arts'
                  ? 'bg-studio-surface text-studio-text shadow-sm'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              Artes
            </button>
            <button
              type="button"
              onClick={() => setSection('loops')}
              className={`h-7 rounded px-2.5 text-xs font-medium whitespace-nowrap tabular-nums transition-colors ${
                section === 'loops'
                  ? 'bg-studio-surface text-studio-text shadow-sm'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              Loops ({catalog.playlists.length})
            </button>
          </div>
        </div>

        {/* Zone 2: Format & Edit Mode */}
        <div className="flex shrink-0 items-center gap-2">
          <div className="flex items-center rounded-md border border-studio-border bg-studio-panel p-0.5">
            {STUDIO_FORMAT_ORDER.map((fmt) => {
              const meta = getStudioFormatMeta(fmt);
              return (
                <button
                  key={fmt}
                  type="button"
                  title={`${meta.label} — ${meta.channelHint} (${meta.width}×${meta.height})`}
                  onClick={() => {
                    setFormat(fmt);
                    if (section === 'arts') {
                      const match = catalog.arts.find((r) => r.draft.format === fmt);
                      if (match && activeArt?.format !== fmt) {
                        setSelectedArtId(match.id);
                        clearSelection();
                      }
                    }
                  }}
                  className={`h-7 rounded px-2 font-mono text-xs font-medium tabular-nums whitespace-nowrap transition-colors ${
                    format === fmt
                      ? 'bg-blue-600 text-white'
                      : 'text-studio-muted hover:text-studio-text'
                  }`}
                >
                  {meta.shortLabel}
                </button>
              );
            })}
          </div>

          {section === 'arts' && (
            <div className="hidden items-center rounded-md border border-studio-border bg-studio-panel p-0.5 lg:flex">
              <button
                type="button"
                onClick={() => {
                  setSpeakerSwapOpen(false);
                  setEditMode('guided');
                }}
                className={`h-7 rounded px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  !speakerSwapOpen && editMode === 'guided'
                    ? 'bg-studio-surface text-studio-text shadow-sm'
                    : 'text-studio-muted hover:text-studio-text'
                }`}
              >
                Guiado
              </button>
              <button
                type="button"
                onClick={() => {
                  setSpeakerSwapOpen(false);
                  setEditMode('free');
                }}
                className={`h-7 rounded px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  !speakerSwapOpen && editMode === 'free'
                    ? 'bg-studio-surface text-studio-text shadow-sm'
                    : 'text-studio-muted hover:text-studio-text'
                }`}
              >
                Livre
              </button>
            </div>
          )}
        </div>

        {/* Zone 3: Undo/Redo, Overflow Menu, Export & Primary Publish CTA */}
        <div className="flex shrink-0 items-center gap-1.5">
          {section === 'arts' && activeArtRecord && (
            <>
              <button
                type="button"
                onClick={handleUndo}
                disabled={historyPast.length === 0}
                title="Desfazer (Ctrl+Z)"
                aria-label="Desfazer"
                className="flex h-8 w-8 items-center justify-center rounded-md border border-studio-border text-studio-muted transition-colors hover:border-blue-500/60 hover:text-studio-text disabled:opacity-35"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={historyFuture.length === 0}
                title="Refazer (Ctrl+Y)"
                aria-label="Refazer"
                className="flex h-8 w-8 items-center justify-center rounded-md border border-studio-border text-studio-muted transition-colors hover:border-blue-500/60 hover:text-studio-text disabled:opacity-35"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>

              {/* Organized Overflow Menu (replaces 11+ scattered top-bar buttons) */}
              <div ref={topMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmUnpublishId(null);
                    setTopMenuOpen((v) => !v);
                  }}
                  aria-expanded={topMenuOpen}
                  aria-haspopup="menu"
                  title="Mais ações do projeto, ferramentas e visualização"
                  className={`inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-2.5 text-xs font-medium transition-colors ${
                    topMenuOpen || versionsOpen || speakerSwapOpen
                      ? 'border-blue-500/70 bg-blue-600/10 text-blue-600 dark:text-blue-400'
                      : 'border-studio-border bg-studio-surface text-studio-text hover:border-blue-500/60 hover:bg-studio-elevated'
                  }`}
                >
                  <MoreHorizontal className="h-3.5 w-3.5" />
                  <span>Mais</span>
                </button>

                {topMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-full z-[110] mt-1.5 w-64 overflow-hidden rounded-xl border border-studio-border bg-studio-surface p-1.5 text-studio-text shadow-2xl"
                  >
                    <p className="px-2.5 pb-1 pt-1 text-[11px] font-medium text-studio-muted">
                      Projeto
                    </p>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setTopMenuOpen(false);
                        openSaveTemplateModal();
                      }}
                      className="flex h-8 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium hover:bg-studio-elevated"
                    >
                      <BookmarkPlus className="h-3.5 w-3.5 text-blue-500" />
                      Salvar como modelo
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setTopMenuOpen(false);
                        setSeriesModalOpen(true);
                      }}
                      className="flex h-8 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium hover:bg-studio-elevated"
                    >
                      <Layers className="h-3.5 w-3.5 text-blue-500" />
                      Gerar série em lote
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setTopMenuOpen(false);
                        setVersionsOpen((v) => !v);
                      }}
                      className="flex h-8 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-left text-xs font-medium hover:bg-studio-elevated"
                    >
                      <span className="flex items-center gap-2">
                        <History className="h-3.5 w-3.5 text-studio-muted" />
                        Histórico de versões
                      </span>
                      {versionsOpen && <Check className="h-3.5 w-3.5 text-blue-500" />}
                    </button>
                    <label
                      role="menuitem"
                      className="flex h-8 w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium hover:bg-studio-elevated"
                    >
                      <FileUp className="h-3.5 w-3.5 text-studio-muted" />
                      Importar .lumina-art
                      <input
                        type="file"
                        accept=".json,.lumina-art.json,application/json"
                        className="sr-only"
                        onChange={(e) => {
                          setTopMenuOpen(false);
                          const f = e.target.files?.[0];
                          if (f) {
                            const existingIds = new Set(catalog.arts.map((a) => a.id));
                            void importStudioProjectFile(f, existingIds)
                              .then(({ record }) => {
                                onChangeCatalog({
                                  ...catalog,
                                  arts: [record, ...catalog.arts.filter((a) => a.id !== record.id)],
                                });
                                setSelectedArtId(record.id);
                                setFormat(record.draft.format);
                                clearSelection();
                                flash(`Arte “${record.draft.name}” importada com sucesso!`);
                              })
                              .catch((err) => {
                                flash(err instanceof Error ? err.message : 'Arquivo .lumina-art inválido.');
                              });
                          }
                          e.currentTarget.value = '';
                        }}
                      />
                    </label>

                    <div className="my-1 border-t border-studio-border" />
                    <p className="px-2.5 pb-1 pt-0.5 text-[11px] font-medium text-studio-muted">
                      Ferramentas
                    </p>
                    {activeArt && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setTopMenuOpen(false);
                          setSpeakerSwapOpen((v) => !v);
                        }}
                        className="flex h-8 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-left text-xs font-medium hover:bg-studio-elevated"
                      >
                        <span className="flex items-center gap-2">
                          <UserRound className="h-3.5 w-3.5 text-blue-500" />
                          Trocar preletor
                        </span>
                        {speakerSwapOpen && <Check className="h-3.5 w-3.5 text-blue-500" />}
                      </button>
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setTopMenuOpen(false);
                        if (activeArt) {
                          void saveArtVersion(activeArt, {
                            origin: 'resize',
                            label: 'Antes de redimensionar',
                          }).catch(() => undefined);
                        }
                        setMagicResizeOpen(true);
                      }}
                      className="flex h-8 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium hover:bg-studio-elevated"
                    >
                      <ArrowLeftRight className="h-3.5 w-3.5 text-blue-500" />
                      Redimensionar formatos
                    </button>

                    <div className="my-1 border-t border-studio-border" />
                    <p className="px-2.5 pb-1 pt-0.5 text-[11px] font-medium text-studio-muted">
                      Visualização
                    </p>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => setShowSafeZone((v) => !v)}
                      className="flex h-8 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-left text-xs font-medium hover:bg-studio-elevated"
                    >
                      <span className="flex items-center gap-2">
                        <Grid3x3 className="h-3.5 w-3.5 text-studio-muted" />
                        Área segura
                      </span>
                      {showSafeZone && <Check className="h-3.5 w-3.5 text-blue-500" />}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => setShowRulers((v) => !v)}
                      className="flex h-8 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-left text-xs font-medium hover:bg-studio-elevated"
                    >
                      <span className="flex items-center gap-2">
                        <Ruler className="h-3.5 w-3.5 text-studio-muted" />
                        Réguas e guias
                      </span>
                      {showRulers && <Check className="h-3.5 w-3.5 text-blue-500" />}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setTopMenuOpen(false);
                        setReplayKey((k) => k + 1);
                      }}
                      className="flex h-8 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium hover:bg-studio-elevated"
                    >
                      <RotateCcw className="h-3.5 w-3.5 text-studio-muted" />
                      Testar animação
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setTopMenuOpen(false);
                        setReplayKey((k) => k + 1);
                        setFullscreenPreview(true);
                      }}
                      className="flex h-8 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium hover:bg-studio-elevated"
                    >
                      <Maximize2 className="h-3.5 w-3.5 text-studio-muted" />
                      Visualizar em tela cheia
                    </button>

                    <div className="my-1 border-t border-studio-border" />
                    <p className="px-2.5 py-1 text-[11px] text-studio-muted">
                      {artIsPublished
                        ? artIsDirty
                          ? 'Alterações não publicadas'
                          : 'Disponível no programa'
                        : 'Rascunho local'}
                    </p>

                    {artIsPublished && artIsDirty && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setTopMenuOpen(false);
                          handleDiscardArt(activeArtRecord);
                        }}
                        className="flex h-8 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium text-studio-muted hover:bg-studio-elevated hover:text-studio-text"
                      >
                        Descartar alterações
                      </button>
                    )}

                    {artIsPublished && (
                      confirmUnpublishId === activeArtRecord.id ? (
                        <div className="flex items-center gap-1 px-1.5 py-1">
                          <button
                            type="button"
                            onClick={() => {
                              handleUnpublishArt(activeArtRecord);
                              setTopMenuOpen(false);
                            }}
                            className="h-8 flex-1 rounded-md bg-amber-600 px-2 text-xs font-semibold text-white whitespace-nowrap"
                          >
                            Confirmar remoção
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmUnpublishId(null)}
                            className="flex h-8 w-8 items-center justify-center rounded-md border border-studio-border text-studio-muted"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => setConfirmUnpublishId(activeArtRecord.id)}
                          className="flex h-8 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium text-amber-600 hover:bg-amber-500/10 dark:text-amber-400"
                        >
                          Remover do programa
                        </button>
                      )
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (activeArt) {
                    void saveArtVersion(activeArt, {
                      origin: 'export',
                      label: 'Antes de exportar',
                    }).catch(() => undefined);
                  }
                  setExportModalOpen(true);
                }}
                title="Exportar em PNG ou JPG Full HD"
                className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-studio-border bg-studio-surface px-2.5 text-xs font-semibold text-studio-text transition-colors hover:border-blue-500/60 hover:text-blue-500"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Exportar</span>
              </button>

              <button
                type="button"
                onClick={() => handlePublishArt(activeArtRecord)}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-blue-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
              >
                <Send className="h-3.5 w-3.5" />
                <span>
                  {artIsPublished ? (artIsDirty ? 'Atualizar' : 'Republicar') : 'Publicar'}
                </span>
              </button>
            </>
          )}

          {section === 'loops' && activePlaylistRecord && (
            <>
              <span className="text-xs text-studio-muted whitespace-nowrap">
                {plIsPublished
                  ? plIsDirty
                    ? 'Alterações não publicadas'
                    : 'Disponível no programa'
                  : 'Rascunho'}
              </span>
              {plIsPublished && plIsDirty && (
                <button
                  type="button"
                  onClick={() => {
                    onChangeCatalog({
                      ...catalog,
                      playlists: catalog.playlists.map((p) =>
                        p.id === activePlaylistRecord.id ? discardPlaylistDraft(p) : p
                      ),
                    });
                    flash('Alterações da playlist descartadas.');
                  }}
                  className="rounded-md border border-studio-border px-2.5 py-1.5 text-xs font-medium text-studio-muted"
                >
                  Descartar
                </button>
              )}
              {plIsPublished && (
                <button
                  type="button"
                  onClick={() => {
                    onChangeCatalog({
                      ...catalog,
                      playlists: catalog.playlists.map((p) =>
                        p.id === activePlaylistRecord.id ? unpublishPlaylistRecord(p) : p
                      ),
                    });
                    flash('Loop removido do programa.');
                  }}
                  className="rounded-md border border-studio-border px-2.5 py-1.5 text-xs font-medium text-studio-muted hover:text-amber-500"
                >
                  Remover do programa
                </button>
              )}
              <button
                type="button"
                onClick={() => handlePublishPlaylist(activePlaylistRecord)}
                className="flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap hover:bg-blue-500"
              >
                <Send className="h-3.5 w-3.5" />
                {plIsPublished
                  ? plIsDirty
                    ? 'Atualizar loop'
                    : 'Republicar loop'
                  : 'Disponibilizar loop'}
              </button>
            </>
          )}
        </div>
      </div>

      {toast && (
        <div className="flex items-center gap-2 border-b border-blue-500/30 bg-blue-600/10 px-4 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-300">
          <Check className="h-3.5 w-3.5" />
          <span>{toast}</span>
        </div>
      )}

      {/* =========================== ARTES EDITOR =========================== */}
      {section === 'arts' ? (
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* Left Rail */}
          <aside className="flex w-80 shrink-0 flex-col border-r border-studio-border bg-studio-panel">
            <div className="grid grid-cols-4 gap-0.5 border-b border-studio-border p-1">
              {(
                [
                  { id: 'templates', label: 'Modelos', icon: LayoutTemplate },
                  { id: 'styles', label: 'Estilos', icon: Wand2 },
                  { id: 'backgrounds', label: 'Fundos', icon: Palette },
                  { id: 'text', label: 'Texto', icon: Type },
                  { id: 'elements', label: 'Vetores', icon: Shapes },
                  { id: 'arts', label: 'Artes', icon: Sparkles },
                  { id: 'brand', label: 'Marca', icon: Paintbrush },
                  { id: 'layers', label: 'Camadas', icon: Layers },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setLeftTab(id)}
                  className={`flex flex-col items-center gap-0.5 rounded px-1 py-1.5 text-[10px] font-medium whitespace-nowrap transition-colors ${
                    leftTab === id
                      ? 'bg-studio-surface text-blue-500'
                      : 'text-studio-muted hover:text-studio-text'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="truncate">{label}</span>
                </button>
              ))}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-3 space-y-2.5">
              {(leftTab === 'templates' ||
                leftTab === 'backgrounds' ||
                leftTab === 'text' ||
                leftTab === 'elements') && (
                <StudioGalleryPanel
                  tab={leftTab}
                  format={format}
                  activeArt={activeArt}
                  selectedLayer={selectedLayer}
                  availableImages={availableImages}
                  onCreateFromTemplate={handleCreateFromTemplate}
                  onUpdateBackground={handleUpdateBackground}
                  onApplyPalette={handleApplyPalette}
                  onApplyTextStyle={handleApplyTextStyle}
                  onApplyFont={handleApplyFont}
                  onApplyFontPairing={handleApplyFontPairing}
                  onAddTextCombo={handleAddTextCombo}
                  onAddBlock={handleAddBlock}
                  onAddGraphic={handleAddGraphic}
                  onAddShapeVariant={handleAddShapeVariant}
                  onAddEffect={handleAddEffectLayer}
                  onAddAssetLayer={handleAddAssetLayer}
                  onUploadMedia={onUploadMedia}
                  userTemplates={userTemplates}
                  onCreateFromUserTemplate={handleCreateFromUserTemplate}
                  onDeleteUserTemplate={handleDeleteUserTemplate}
                />
              )}

              {leftTab === 'styles' && (
                <StudioStylesPanel
                  pageCount={activeArt ? getArtPages(activeArt).length : 1}
                  onApplyStyle={handleApplyDesignStyle}
                />
              )}

              {leftTab === 'brand' && (
                <StudioBrandKitPanel
                  churchLogoId={churchLogoId}
                  churchName={churchName}
                  hasActiveArt={Boolean(activeArt)}
                  onApplyBrandKit={handleApplyBrandKit}
                  onApplyChurchData={handleApplyChurchData}
                  onInsertBrandLogo={handleInsertBrandLogo}
                />
              )}

              {leftTab === 'arts' && (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-studio-muted">
                      Minhas artes ({format})
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setNewFolderOpen((v) => !v)}
                        title="Nova pasta / série"
                        className="flex items-center gap-1 text-[11px] font-medium text-studio-muted hover:text-studio-text"
                      >
                        <FolderPlus className="h-3.5 w-3.5" />
                        Pasta
                      </button>
                      <button
                        type="button"
                        {...newBtnLongPress.handlers}
                        onClick={() => {
                          if (newBtnLongPress.shouldSuppressClick()) return;
                          setLeftTab('templates');
                        }}
                        className="relative overflow-hidden text-[11px] font-medium text-blue-500 hover:underline select-none"
                      >
                        + Nova
                        {newBtnLongPress.holdProgress > 0 && (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute left-0 bottom-0 h-[2px] bg-blue-500"
                            style={{ width: `${Math.round(newBtnLongPress.holdProgress * 100)}%` }}
                          />
                        )}
                      </button>
                    </div>
                  </div>

                  {newFolderOpen && (
                    <div className="flex items-center gap-1.5 rounded-md border border-studio-border bg-studio-surface p-1.5">
                      <input
                        type="text"
                        autoFocus
                        value={newFolderName}
                        onChange={(e) => setNewFolderName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleCreateFolder();
                          if (e.key === 'Escape') setNewFolderOpen(false);
                        }}
                        placeholder="Nome da pasta ou série..."
                        className="min-w-0 flex-1 bg-transparent px-1 text-xs text-studio-text outline-none placeholder:text-studio-muted"
                      />
                      <button
                        type="button"
                        onClick={handleCreateFolder}
                        className="rounded bg-blue-600 px-2 py-1 text-[10px] font-semibold text-white"
                      >
                        Criar
                      </button>
                    </div>
                  )}

                  {/* Folders / Series Filter Bar */}
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => setSelectedFolderId('all')}
                      className={`rounded px-2 py-0.5 text-[10px] font-medium whitespace-nowrap ${
                        selectedFolderId === 'all'
                          ? 'bg-blue-600 text-white'
                          : 'border border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      Todas
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedFolderId('none')}
                      className={`rounded px-2 py-0.5 text-[10px] font-medium whitespace-nowrap ${
                        selectedFolderId === 'none'
                          ? 'bg-blue-600 text-white'
                          : 'border border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      Sem pasta
                    </button>
                    {folders.map((fld) => {
                      const active = selectedFolderId === fld.id;
                      if (renamingFolderId === fld.id) {
                        return (
                          <div key={fld.id} className="flex items-center gap-1 rounded border border-blue-500 bg-studio-surface px-1.5 py-0.5">
                            <input
                              type="text"
                              autoFocus
                              value={renamingFolderName}
                              onChange={(e) => setRenamingFolderName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleRenameFolder(fld.id);
                                if (e.key === 'Escape') setRenamingFolderId(null);
                              }}
                              onBlur={() => handleRenameFolder(fld.id)}
                              className="w-20 bg-transparent text-[10px] text-studio-text outline-none"
                            />
                          </div>
                        );
                      }
                      return (
                        <div
                          key={fld.id}
                          className={`flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-medium ${
                            active
                              ? 'bg-blue-600 text-white'
                              : 'border border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedFolderId(fld.id)}
                            className="flex items-center gap-1 whitespace-nowrap"
                          >
                            <Folder className="h-2.5 w-2.5" />
                            {fld.name}
                          </button>
                          {active && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setRenamingFolderId(fld.id);
                                  setRenamingFolderName(fld.name);
                                }}
                                title="Renomear pasta"
                                className="opacity-80 hover:opacity-100"
                              >
                                <Pencil className="h-2.5 w-2.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteFolder(fld.id)}
                                title="Excluir pasta"
                                className="opacity-80 hover:opacity-100"
                              >
                                <X className="h-2.5 w-2.5" />
                              </button>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {filteredArts.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-studio-border p-4 text-center">
                      <p className="text-xs text-studio-muted">
                        Nenhuma arte {format} neste filtro ainda.
                      </p>
                      <button
                        type="button"
                        onClick={() => setLeftTab('templates')}
                        className="mt-2 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Escolher modelo
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {filteredArts.map((rec) => {
                        const dirty = hasUnpublishedArtChanges(rec);
                        const selected = rec.id === selectedArtId;
                        return (
                          <div
                            key={rec.id}
                            className={`rounded-lg border p-2.5 transition-colors ${
                              selected
                                ? 'border-blue-500 bg-blue-600/8'
                                : 'border-studio-border bg-studio-surface hover:border-blue-500/50'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedArtId(rec.id);
                                clearSelection();
                                setHistoryPast([]);
                                setHistoryFuture([]);
                              }}
                              className="w-full text-left"
                            >
                              <div className="truncate text-xs font-semibold text-studio-text">
                                {rec.draft.name}
                              </div>
                              <div className="mt-0.5 text-[11px] text-studio-muted tabular-nums">
                                {STUDIO_CATEGORY_LABELS[rec.draft.category]}
                                {rec.draft.pages && rec.draft.pages.length > 1
                                  ? ` · ${rec.draft.pages.length} slides`
                                  : ` · ${rec.draft.defaultDurationSec}s`} ·{' '}
                                {rec.published
                                  ? dirty
                                    ? 'Não publicado'
                                    : 'No programa'
                                  : 'Rascunho'}
                              </div>
                            </button>
                            {folders.length > 0 && (
                              <div className="mt-1.5 flex items-center gap-1.5">
                                <Folder className="h-3 w-3 shrink-0 text-studio-muted" />
                                <select
                                  value={rec.draft.folderId ?? ''}
                                  onChange={(e) =>
                                    handleAssignArtFolder(rec.id, e.target.value || null)
                                  }
                                  className="min-w-0 flex-1 rounded border border-studio-border bg-studio-bg px-1.5 py-0.5 text-[10px] text-studio-body outline-none focus:border-blue-500"
                                >
                                  <option value="">Sem pasta</option>
                                  {folders.map((fld) => (
                                    <option key={fld.id} value={fld.id}>
                                      {fld.name}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                            <div className="mt-2 flex items-center gap-1 border-t border-studio-border-subtle pt-1.5">
                              <button
                                type="button"
                                onClick={() => handleDuplicateArt(rec)}
                                className="flex items-center gap-1 rounded px-1.5 py-1 text-[10px] text-studio-muted hover:bg-studio-hover hover:text-studio-text"
                                title="Duplicar arte"
                              >
                                <Copy className="h-3 w-3" />
                                Duplicar
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const nextMap: Record<StudioFormat, StudioFormat> = {
                                    '16:9': '4:5',
                                    '4:5': '9:16',
                                    '9:16': '1:1',
                                    '1:1': '16:9',
                                  };
                                  handleDuplicateArt(rec, nextMap[rec.draft.format]);
                                }}
                                className="rounded px-1.5 py-1 text-[10px] font-mono text-studio-muted hover:bg-studio-hover hover:text-studio-text"
                                title="Converter cópia para outro formato"
                              >
                                → {rec.draft.format === '16:9' ? '4:5' : rec.draft.format === '4:5' ? '9:16' : rec.draft.format === '9:16' ? '1:1' : '16:9'}
                              </button>
                              <div className="flex-1" />
                              {confirmDeleteId === rec.id ? (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteArt(rec.id)}
                                    className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-semibold text-white"
                                  >
                                    Excluir
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="p-0.5 text-studio-muted"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(rec.id)}
                                  className="rounded p-1 text-studio-muted hover:text-red-500"
                                  title="Excluir arte"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}



              {leftTab === 'layers' && activeArt && (
                <div className="space-y-1.5">
                  <p className="text-[10px] text-studio-muted">
                    Arraste para reordenar · Duplo clique no nome para renomear.
                  </p>
                  {[...activeArt.layers]
                    .sort((a, b) => b.zIndex - a.zIndex)
                    .map((ly) => {
                      const sel = selectedLayerIds.includes(ly.id) || ly.id === selectedLayerId;
                      const isDragging = draggingLayerId === ly.id;
                      const dropBefore =
                        layerDropTarget?.id === ly.id && layerDropTarget.pos === 'before';
                      const dropAfter =
                        layerDropTarget?.id === ly.id && layerDropTarget.pos === 'after';
                      return (
                        <div
                          key={ly.id}
                          draggable={renamingLayerId !== ly.id}
                          onDragStart={(e) => {
                            setDraggingLayerId(ly.id);
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/plain', ly.id);
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            if (!draggingLayerId || draggingLayerId === ly.id) return;
                            const rect = e.currentTarget.getBoundingClientRect();
                            const pos =
                              e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
                            setLayerDropTarget({ id: ly.id, pos });
                          }}
                          onDragLeave={() => {
                            setLayerDropTarget((prev) => (prev?.id === ly.id ? null : prev));
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            const srcId = draggingLayerId ?? e.dataTransfer.getData('text/plain');
                            if (srcId && srcId !== ly.id && layerDropTarget) {
                              handleReorderLayers(srcId, ly.id, layerDropTarget.pos);
                            }
                            setDraggingLayerId(null);
                            setLayerDropTarget(null);
                          }}
                          onDragEnd={() => {
                            setDraggingLayerId(null);
                            setLayerDropTarget(null);
                          }}
                          onClick={(e) => {
                            const gids = expandWithGroup(activeArt, ly.id);
                            if (e.shiftKey) {
                              if (selectedLayerIds.includes(ly.id)) {
                                setSelection(selectedLayerIds.filter((id) => !gids.includes(id)));
                              } else {
                                setSelection([...selectedLayerIds, ...gids]);
                              }
                            } else {
                              setSelection(gids);
                            }
                            setEditMode('free');
                          }}
                          className={`relative flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs transition-opacity ${
                            isDragging ? 'opacity-45' : ''
                          } ${
                            sel
                              ? 'border-blue-500 bg-blue-600/10 text-studio-text'
                              : 'border-studio-border bg-studio-surface text-studio-body hover:border-blue-500/40'
                          }`}
                        >
                          {dropBefore && (
                            <div className="pointer-events-none absolute -top-1 left-1 right-1 h-0.5 rounded-full bg-blue-500" />
                          )}
                          {dropAfter && (
                            <div className="pointer-events-none absolute -bottom-1 left-1 right-1 h-0.5 rounded-full bg-blue-500" />
                          )}
                          <span
                            title="Arrastar para reordenar"
                            className="cursor-grab text-studio-muted/70 hover:text-studio-text active:cursor-grabbing"
                          >
                            <GripVertical className="h-3.5 w-3.5" />
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              updateLayer(ly.id, (p) => ({ ...p, visible: !p.visible }));
                            }}
                            className="text-studio-muted hover:text-studio-text"
                            title={ly.visible ? 'Ocultar camada' : 'Mostrar camada'}
                          >
                            {ly.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                          </button>
                          <StudioLayerThumbnail layer={ly} size="sm" />
                          {renamingLayerId === ly.id ? (
                            <input
                              type="text"
                              autoFocus
                              value={renamingLayerName}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => setRenamingLayerName(e.target.value)}
                              onBlur={() => {
                                const trimmed = renamingLayerName.trim();
                                if (trimmed && trimmed !== ly.name) {
                                  updateLayer(ly.id, (p) => ({ ...p, name: trimmed }));
                                }
                                setRenamingLayerId(null);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  const trimmed = renamingLayerName.trim();
                                  if (trimmed && trimmed !== ly.name) {
                                    updateLayer(ly.id, (p) => ({ ...p, name: trimmed }));
                                  }
                                  setRenamingLayerId(null);
                                } else if (e.key === 'Escape') {
                                  setRenamingLayerId(null);
                                }
                              }}
                              className="min-w-0 flex-1 rounded border border-blue-500 bg-studio-bg px-1.5 py-0.5 text-xs text-studio-text outline-none"
                            />
                          ) : (
                            <span
                              onDoubleClick={(e) => {
                                e.stopPropagation();
                                setRenamingLayerId(ly.id);
                                setRenamingLayerName(ly.name);
                              }}
                              title="Duplo clique para renomear"
                              className="min-w-0 flex-1 truncate"
                            >
                              {ly.name}
                            </span>
                          )}
                          {ly.groupId && (
                            <span title="Camada agrupada" className="shrink-0 text-blue-500">
                              <Group className="h-3 w-3" />
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              updateLayer(ly.id, (p) => ({ ...p, locked: !p.locked }));
                            }}
                            className="text-studio-muted hover:text-studio-text"
                            title={ly.locked ? 'Desbloquear' : 'Bloquear'}
                          >
                            {ly.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3 opacity-40" />}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMoveLayerZ(ly.id, 'up');
                            }}
                            className="text-studio-muted hover:text-studio-text"
                            title="Trazer para frente"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMoveLayerZ(ly.id, 'down');
                            }}
                            className="text-studio-muted hover:text-studio-text"
                            title="Enviar para trás"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          </aside>

          {/* Center Interactive Stage */}
          <main
            ref={canvasViewportRef}
            className={`relative flex min-w-0 flex-1 flex-col bg-studio-bg ${
              spaceHeld ? 'cursor-grab active:cursor-grabbing' : ''
            }`}
            onWheel={(e) => {
              if (e.ctrlKey || e.metaKey) {
                e.preventDefault();
                stepZoom(e.deltaY < 0 ? 1 : -1);
              }
            }}
            onPointerDown={(e) => {
              if (!spaceHeld || canvasZoom === 'fit') return;
              const el = canvasViewportRef.current;
              if (!el) return;
              const scroller = el.querySelector<HTMLDivElement>('[data-studio-scroller="true"]');
              if (!scroller) return;
              e.preventDefault();
              panDragRef.current = {
                startX: e.clientX,
                startY: e.clientY,
                scrollLeft: scroller.scrollLeft,
                scrollTop: scroller.scrollTop,
              };
            }}
            onPointerMove={(e) => {
              const pan = panDragRef.current;
              if (!pan) return;
              const el = canvasViewportRef.current;
              const scroller = el?.querySelector<HTMLDivElement>('[data-studio-scroller="true"]');
              if (!scroller) return;
              scroller.scrollLeft = pan.scrollLeft - (e.clientX - pan.startX);
              scroller.scrollTop = pan.scrollTop - (e.clientY - pan.startY);
            }}
            onPointerUp={() => {
              panDragRef.current = null;
            }}
          >
            {/* Compact contextual alignment, grouping & style copy bar when 1+ layers are selected */}
            {activeArt && selectedLayers.length > 0 && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="flex shrink-0 flex-wrap items-center justify-center gap-1.5 border-b border-studio-border bg-studio-panel px-3 py-1.5"
              >
                <span className="mr-1 max-w-[160px] truncate text-[11px] font-semibold text-studio-text tabular-nums">
                  {selectedLayers.length > 1
                    ? `${selectedLayers.length} camadas${selectionIsSingleGroup ? ' · Grupo' : ''}`
                    : `${selectedLayers[0].name}${selectedLayers[0].groupId ? ' · Grupo' : ''}`}
                </span>
                <div className="flex items-center gap-0.5 rounded-md border border-studio-border bg-studio-bg p-0.5">
                  {(
                    [
                      { id: 'left', label: 'Alinhar à esquerda', icon: AlignStartVertical },
                      { id: 'center-x', label: 'Centralizar horizontalmente', icon: AlignCenterVertical },
                      { id: 'right', label: 'Alinhar à direita', icon: AlignEndVertical },
                      { id: 'top', label: 'Alinhar ao topo', icon: AlignStartHorizontal },
                      { id: 'center-y', label: 'Centralizar verticalmente', icon: AlignCenterHorizontal },
                      { id: 'bottom', label: 'Alinhar à base', icon: AlignEndHorizontal },
                      { id: 'center-both', label: 'Centralizar no quadro', icon: Crosshair },
                    ] as const
                  ).map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      disabled={selectedUnlockedLayers.length === 0}
                      onClick={() => handleAlignSelectedLayer(id)}
                      title={label}
                      className="flex h-6 w-6 items-center justify-center rounded text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text disabled:opacity-35"
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </button>
                  ))}
                </div>
                {selectedUnlockedLayers.length >= 3 && (
                  <div className="flex items-center gap-0.5 rounded-md border border-studio-border bg-studio-bg p-0.5">
                    <button
                      type="button"
                      onClick={() => handleDistributeSelected('x')}
                      title="Distribuir igualmente na horizontal"
                      className="flex h-6 items-center gap-1 rounded px-1.5 text-[10px] font-medium text-studio-body hover:bg-studio-elevated hover:text-studio-text"
                    >
                      <AlignHorizontalSpaceAround className="h-3.5 w-3.5" />
                      Dist. H
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDistributeSelected('y')}
                      title="Distribuir igualmente na vertical"
                      className="flex h-6 items-center gap-1 rounded px-1.5 text-[10px] font-medium text-studio-body hover:bg-studio-elevated hover:text-studio-text"
                    >
                      <AlignVerticalSpaceAround className="h-3.5 w-3.5" />
                      Dist. V
                    </button>
                  </div>
                )}
                {selectedUnlockedLayers.length >= 2 && !selectionIsSingleGroup && (
                  <button
                    type="button"
                    onClick={handleGroupSelected}
                    title="Agrupar camadas selecionadas (Ctrl+G)"
                    className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-md border border-blue-500/50 bg-blue-500/10 px-2 text-[11px] font-semibold text-blue-700 transition-colors hover:bg-blue-500/20 dark:text-blue-300"
                  >
                    <Group className="h-3 w-3" />
                    Agrupar
                  </button>
                )}
                {selectionHasAnyGroup && (
                  <button
                    type="button"
                    onClick={handleUngroupSelected}
                    title="Desagrupar camadas (Ctrl+Shift+G)"
                    className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-md border border-studio-border bg-studio-bg px-2 text-[11px] font-medium text-studio-body transition-colors hover:border-blue-500 hover:text-studio-text"
                  >
                    <Ungroup className="h-3 w-3" />
                    Desagrupar
                  </button>
                )}
                {selectedLayers.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={handleDuplicateSelectedLayers}
                      title="Duplicar camadas selecionadas"
                      className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-md border border-studio-border bg-studio-bg px-2 text-[11px] font-medium text-studio-body transition-colors hover:border-blue-500 hover:text-studio-text"
                    >
                      <Copy className="h-3 w-3" />
                      Duplicar
                    </button>
                    <button
                      type="button"
                      disabled={selectedUnlockedLayers.length === 0}
                      onClick={handleDeleteSelectedLayers}
                      title="Excluir camadas selecionadas (Delete)"
                      className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-md border border-rose-500/40 bg-rose-500/10 px-2 text-[11px] font-medium text-rose-700 transition-colors hover:bg-rose-500/20 disabled:opacity-40 dark:text-rose-300"
                    >
                      <Trash2 className="h-3 w-3" />
                      Excluir
                    </button>
                  </>
                )}
                {selectedLayers.length === 1 && selectedLayer && (
                  <div className="flex items-center gap-1">
                    <div className="flex items-center gap-0.5 rounded-md border border-studio-border bg-studio-bg p-0.5">
                      <button
                        type="button"
                        disabled={selectedLayer.locked}
                        onClick={() => updateLayer(selectedLayer.id, (p) => ({ ...p, flipX: !p.flipX }))}
                        title="Espelhar horizontalmente"
                        className={`flex h-6 w-6 items-center justify-center rounded transition-colors disabled:opacity-35 ${
                          selectedLayer.flipX
                            ? 'bg-blue-500/20 text-blue-500'
                            : 'text-studio-muted hover:bg-studio-elevated hover:text-studio-text'
                        }`}
                      >
                        <FlipHorizontal2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={selectedLayer.locked}
                        onClick={() => updateLayer(selectedLayer.id, (p) => ({ ...p, flipY: !p.flipY }))}
                        title="Espelhar verticalmente"
                        className={`flex h-6 w-6 items-center justify-center rounded transition-colors disabled:opacity-35 ${
                          selectedLayer.flipY
                            ? 'bg-blue-500/20 text-blue-500'
                            : 'text-studio-muted hover:bg-studio-elevated hover:text-studio-text'
                        }`}
                      >
                        <FlipVertical2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyLayerStyle}
                      title="Copiar fonte, cor, sombra, borda e animação desta camada"
                      className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-md border border-studio-border bg-studio-bg px-2 text-[11px] font-medium text-studio-body transition-colors hover:border-blue-500 hover:text-studio-text"
                    >
                      <Paintbrush className="h-3 w-3 text-blue-500" />
                      Copiar estilo
                    </button>
                    {copiedStyle && (
                      <button
                        type="button"
                        disabled={selectedLayer.locked}
                        onClick={handlePasteLayerStyle}
                        title={`Colar estilo de "${copiedStyle.sourceName}"`}
                        className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-md border border-emerald-500/60 bg-emerald-500/12 px-2 text-[11px] font-semibold text-emerald-700 transition-colors hover:bg-emerald-500/20 disabled:opacity-40 dark:text-emerald-300"
                      >
                        <ClipboardPaste className="h-3 w-3" />
                        Colar estilo
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Canva-style Contextual Quick Formatting Bar */}
            {activeArt && selectedLayer && selectedLayers.length === 1 && !selectedLayer.locked && (
              <StudioFormatToolbar
                art={activeArt}
                layer={selectedLayer}
                onUpdateLayer={updateLayer}
              />
            )}

            {/* Scrollable Canvas Stage Viewport */}
            <div
              data-studio-scroller="true"
              className="flex min-h-0 flex-1 overflow-auto p-6 pb-20"
              onClick={clearSelection}
            >
              <div
                className={`m-auto flex shrink-0 items-center justify-center ${
                  canvasZoom === 'fit' ? 'w-full' : ''
                }`}
              >
                {!activeArt ? (
                  <div className="max-w-md rounded-xl border border-dashed border-studio-border bg-studio-surface p-8 text-center">
                    <Sparkles className="mx-auto h-7 w-7 text-blue-500" />
                    <h2 className="mt-3 text-base font-semibold text-studio-text">
                      Crie sua primeira arte em tempo real
                    </h2>
                    <p className="mt-1.5 text-xs text-studio-muted">
                      Escolha um modelo na coluna à esquerda, personalize no Modo Guiado ou Modo Livre e clique em <strong>Disponibilizar no programa</strong> para usar no Telão 16:9 ou na Live Instagram 9:16.
                    </p>
                    <button
                      type="button"
                      onClick={() => handleCreateFromTemplate(STUDIO_TEMPLATES[0].id)}
                      className="mt-4 rounded-md bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
                    >
                      Começar com Aviso Geral ({format})
                    </button>
                  </div>
                ) : (
                  <StudioRulersOverlay
                    visible={showRulers}
                    fitFullWidth={canvasZoom === 'fit' && getStudioArtDimensions(activeArt).ratio > 1.35}
                    formatMeta={getStudioArtDimensions(activeArt)}
                    guides={activeArt.guides ?? []}
                    onAddGuide={handleAddGuide}
                    onUpdateGuide={handleUpdateGuide}
                    onRemoveGuide={handleRemoveGuide}
                    onClearGuides={handleClearGuides}
                  >
                  <div
                    ref={stageRef}
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={startMarquee}
                    style={(() => {
                      const dims = getStudioArtDimensions(activeArt);
                      if (canvasZoom === 'fit') {
                        return dims.isCustom
                          ? {
                              aspectRatio: `${dims.width} / ${dims.height}`,
                              height: dims.ratio < 1.1 ? 'min(74vh, 720px)' : undefined,
                              width: dims.ratio >= 1.1 ? 'min(960px, 100%)' : undefined,
                            }
                          : undefined;
                      }
                      return {
                        width: Math.round(dims.zoomBaseW * canvasZoom),
                        height: Math.round(dims.zoomBaseH * canvasZoom),
                      };
                    })()}
                    className={`relative shrink-0 overflow-visible rounded-lg border border-studio-border bg-black shadow-2xl ${
                      canvasZoom === 'fit' && !getStudioArtDimensions(activeArt).isCustom
                        ? getStudioArtDimensions(activeArt).fitClass
                        : ''
                    }`}
                  >
                    <StudioArtCanvas
                      art={activeArt}
                      pixConfig={pixConfig}
                      instagramConfig={instagramConfig}
                      churchLogoId={churchLogoId}
                      churchName={churchName}
                      replayKey={replayKey}
                      selectedLayerIds={selectedLayerIds}
                      editingLayerId={editingLayerId}
                      onFinishInlineEdit={handleFinishInlineEdit}
                      onCancelInlineEdit={() => setEditingLayerId(null)}
                      renderLayerOverlay={
                        !spaceHeld
                          ? (layer) => {
                              if (layer.locked) return null;
                              const isSel = selectedLayerIds.includes(layer.id) || layer.id === selectedLayerId;
                              const isSingle = selectedLayerIds.length <= 1;
                              const isTextLike = layer.kind === 'text' || layer.kind === 'badge';
                              return (
                                <div
                                  onPointerDown={(e) => {
                                    if (editMode === 'free') {
                                      startDrag(e, layer, 'move');
                                    } else {
                                      e.stopPropagation();
                                      setSelection([layer.id]);
                                    }
                                  }}
                                  onDoubleClick={(e) => {
                                    const isPsdTextImg = Boolean(layer.kind === 'image' && layer.psdTextData);
                                    if ((!isTextLike && !isPsdTextImg) || layer.locked) return;
                                    e.stopPropagation();
                                    if (isPsdTextImg) {
                                      handleConvertPsdTextLayer(layer.id);
                                      return;
                                    }
                                    setSelection([layer.id]);
                                    setEditingLayerId(layer.id);
                                  }}
                                  onContextMenu={(e) => handleLayerContextMenu(e, layer)}
                                  className={`absolute inset-0 z-10 ${
                                    editMode === 'free'
                                      ? layer.locked
                                        ? 'cursor-not-allowed'
                                        : 'cursor-move'
                                      : isTextLike && !layer.locked
                                        ? 'cursor-text'
                                        : 'cursor-pointer'
                                  } ${
                                    isSel
                                      ? 'ring-2 ring-blue-400'
                                      : 'hover:ring-1 hover:ring-white/50'
                                  }`}
                                >
                                  {editMode === 'free' && isSel && isSingle && !layer.locked && (
                                    <>
                                      {(['nw', 'ne', 'sw', 'se'] as const).map((h) => (
                                        <div
                                          key={h}
                                          onPointerDown={(e) => startDrag(e, layer, 'resize', h)}
                                          className={`absolute h-3 w-3 rounded-sm border border-white bg-blue-500 ${
                                            h === 'nw'
                                              ? '-left-1.5 -top-1.5 cursor-nwse-resize'
                                              : h === 'ne'
                                                ? '-right-1.5 -top-1.5 cursor-nesw-resize'
                                                : h === 'sw'
                                                  ? '-left-1.5 -bottom-1.5 cursor-nesw-resize'
                                                  : '-right-1.5 -bottom-1.5 cursor-nwse-resize'
                                          }`}
                                        />
                                      ))}
                                      {/* Visual Rotation Handle */}
                                      {(() => {
                                        const nearBottom = layer.y + layer.height > 84;
                                        return (
                                          <div
                                            onPointerDown={(e) => startRotate(e, layer)}
                                            title="Arraste para girar (Shift trava de 15° em 15°)"
                                            className={`group absolute left-1/2 z-30 flex -translate-x-1/2 items-center ${
                                              nearBottom
                                                ? 'bottom-full flex-col-reverse'
                                                : 'top-full flex-col'
                                            }`}
                                          >
                                            <div className="h-4 w-px bg-blue-400" />
                                            <div className="flex h-5 w-5 cursor-grab items-center justify-center rounded-full border border-white bg-blue-600 text-white shadow-md transition-transform hover:scale-110 active:cursor-grabbing">
                                              <RotateCw className="h-2.5 w-2.5" />
                                            </div>
                                            {rotatingAngle !== null && (
                                              <div
                                                className={`rounded bg-slate-950/90 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white shadow tabular-nums ${
                                                  nearBottom ? 'mb-1' : 'mt-1'
                                                }`}
                                              >
                                                {rotatingAngle}°
                                              </div>
                                            )}
                                          </div>
                                        );
                                      })()}
                                    </>
                                  )}
                                </div>
                              );
                            }
                          : undefined
                      }
                      stageOverlay={
                        <>
                          {showSafeZone && activeArt.format === '9:16' && (
                            <>
                              {/* Instagram top bar zone */}
                              <div
                                className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-center border-b border-dashed border-pink-400/75 bg-pink-500/14"
                                style={{ height: '11%' }}
                              >
                                <span className="text-[9px] font-bold uppercase tracking-wider text-white/85">
                                  Topo do Instagram
                                </span>
                              </div>
                              {/* Instagram right icon strip */}
                              <div
                                className="pointer-events-none absolute bottom-[30%] right-0 top-[11%] border-l border-dashed border-pink-400/50 bg-pink-500/10"
                                style={{ width: '10%' }}
                              />
                              {/* Instagram bottom comments zone */}
                              <div
                                className="pointer-events-none absolute inset-x-0 bottom-0 flex items-start justify-center border-t border-dashed border-pink-400/75 bg-pink-500/16 pt-2"
                                style={{ height: '30%' }}
                              >
                                <span className="text-[9px] font-bold uppercase tracking-wider text-white/85">
                                  Comentários e Botões
                                </span>
                              </div>
                              {/* Safe frame */}
                              <div
                                className="pointer-events-none absolute border border-dashed border-white/30"
                                style={{ top: '12%', bottom: '31%', left: '6%', right: '10%' }}
                              />
                            </>
                          )}
                          {showSafeZone && activeArt.format !== '9:16' && (() => {
                            const safe = getStudioFormatMeta(activeArt.format).safeZone;
                            return (
                              <>
                                <div
                                  className="pointer-events-none absolute border border-dashed border-blue-300/45"
                                  style={{
                                    top: `${safe.top}%`,
                                    bottom: `${safe.bottom}%`,
                                    left: `${safe.left}%`,
                                    right: `${safe.right}%`,
                                  }}
                                >
                                  <span className="absolute left-2 top-1 text-[9px] font-semibold uppercase tracking-wider text-white/70">
                                    {safe.label}
                                  </span>
                                </div>
                                {activeArt.format === '4:5' && (
                                  <div
                                    className="pointer-events-none absolute inset-x-0 border-y border-dashed border-amber-300/45"
                                    style={{ top: '10%', bottom: '10%' }}
                                  />
                                )}
                                <div className="pointer-events-none absolute inset-y-[6%] left-1/2 w-px bg-white/10" />
                                <div className="pointer-events-none absolute inset-x-[5%] top-1/2 h-px bg-white/10" />
                              </>
                            );
                          })()}
                          {/* Multi-selection combined bounding frame */}
                          {editMode === 'free' && selectionBounds && selectedLayers.length > 1 && (
                            <div
                              className="pointer-events-none absolute border border-dashed border-blue-300 bg-blue-500/5"
                              style={{
                                left: `${selectionBounds.x}%`,
                                top: `${selectionBounds.y}%`,
                                width: `${selectionBounds.width}%`,
                                height: `${selectionBounds.height}%`,
                              }}
                            />
                          )}
                          {/* Drag marquee selection box */}
                          {marqueeRect && (marqueeRect.width > 0.3 || marqueeRect.height > 0.3) && (
                            <div
                              className="pointer-events-none absolute border border-blue-400 bg-blue-500/18"
                              style={{
                                left: `${marqueeRect.left}%`,
                                top: `${marqueeRect.top}%`,
                                width: `${marqueeRect.width}%`,
                                height: `${marqueeRect.height}%`,
                              }}
                            />
                          )}
                          {/* Smart magnetic snap guides */}
                          {snapGuide?.xLines.map((line, i) => (
                            <div
                              key={`sx-${i}-${line.pos}`}
                              className={`pointer-events-none absolute inset-y-0 w-px ${
                                line.kind === 'center'
                                  ? 'bg-blue-400/95'
                                  : line.kind === 'safe'
                                    ? 'bg-amber-400/95'
                                    : 'bg-emerald-400/95'
                              }`}
                              style={{ left: `${line.pos}%` }}
                            />
                          ))}
                          {snapGuide?.yLines.map((line, i) => (
                            <div
                              key={`sy-${i}-${line.pos}`}
                              className={`pointer-events-none absolute inset-x-0 h-px ${
                                line.kind === 'center'
                                  ? 'bg-blue-400/95'
                                  : line.kind === 'safe'
                                    ? 'bg-amber-400/95'
                                    : 'bg-emerald-400/95'
                              }`}
                              style={{ top: `${line.pos}%` }}
                            />
                          ))}
                        </>
                      }
                    />
                  </div>
                  </StudioRulersOverlay>
                )}
              </div>
            </div>

            {/* Floating Undo / Redo / Random Creation Bar */}
            <div
              ref={randomMenuRef}
              onClick={(e) => e.stopPropagation()}
              className="absolute bottom-28 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-studio-border bg-studio-panel/95 p-1 shadow-xl backdrop-blur-md"
            >
              <button
                type="button"
                onClick={handleUndo}
                disabled={!activeArt || historyPast.length === 0}
                title="Desfazer última alteração (Ctrl+Z)"
                aria-label="Desfazer última alteração"
                className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-medium text-studio-body transition-colors hover:bg-studio-elevated hover:text-studio-text disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Desfazer</span>
              </button>

              <button
                type="button"
                onClick={handleRedo}
                disabled={!activeArt || historyFuture.length === 0}
                title="Refazer última alteração (Ctrl+Y)"
                aria-label="Refazer última alteração"
                className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-medium text-studio-body transition-colors hover:bg-studio-elevated hover:text-studio-text disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Redo2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Refazer</span>
              </button>

              <div className="mx-0.5 h-5 w-px bg-studio-border" aria-hidden="true" />

              <div className="relative flex items-center">
                <button
                  type="button"
                  onClick={() => handleRandomAction()}
                  title={RANDOM_MODE_META[randomMode].description}
                  className="inline-flex h-8 items-center gap-1.5 rounded-l-lg bg-blue-600 px-3 text-[11px] font-semibold text-white transition-colors hover:bg-blue-500"
                >
                  <Dices className="h-3.5 w-3.5" />
                  <span>Aleatório</span>
                  <span className="rounded bg-white/18 px-1.5 py-0.5 text-[10px] font-medium">
                    {RANDOM_MODE_META[randomMode].shortLabel}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setRandomMenuOpen((v) => !v)}
                  title="Escolher modo aleatório"
                  aria-label="Escolher modo aleatório"
                  aria-expanded={randomMenuOpen}
                  className="inline-flex h-8 items-center justify-center rounded-r-lg border-l border-blue-400/35 bg-blue-600 px-2 text-white transition-colors hover:bg-blue-500"
                >
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${
                      randomMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {randomMenuOpen && (
                  <div className="absolute bottom-full right-0 mb-2 w-72 overflow-hidden rounded-xl border border-studio-border bg-studio-panel p-1.5 shadow-2xl">
                    <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-studio-muted">
                      Modo aleatório
                    </div>
                    {(['style', 'template', 'generate'] as StudioRandomMode[]).map((mode) => {
                      const meta = RANDOM_MODE_META[mode];
                      const active = randomMode === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => handleRandomAction(mode)}
                          className={`flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${
                            active
                              ? 'bg-blue-500/14 text-studio-text'
                              : 'text-studio-body hover:bg-studio-elevated'
                          }`}
                        >
                          <div className="mt-0.5 shrink-0">
                            {active ? (
                              <Check className="h-3.5 w-3.5 text-blue-500" />
                            ) : (
                              <Dices className="h-3.5 w-3.5 text-studio-muted" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-studio-text">
                              {meta.label}
                            </div>
                            <div className="mt-0.5 text-[11px] leading-snug text-studio-muted">
                              {meta.description}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Multi-page Carousel Filmstrip */}
            {activeArt && (
              <StudioCarouselStrip
                art={activeArt}
                pixConfig={pixConfig}
                instagramConfig={instagramConfig}
                churchLogoId={churchLogoId}
                churchName={churchName}
                onSelectPage={handleSelectPage}
                onAddPage={handleAddPage}
                onDuplicatePage={handleDuplicatePage}
                onMovePage={handleMovePage}
                onDeletePage={handleDeletePage}
              />
            )}

            {/* Bottom Zoom & Info Strip */}
            {activeArt && (
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-studio-border bg-studio-rail px-4 py-1.5 text-[11px] text-studio-muted">
                <div className="flex items-center gap-2 tabular-nums">
                  <span className="font-semibold text-studio-body">
                    {getStudioArtDimensions(activeArt).width}×{getStudioArtDimensions(activeArt).height}
                    {getStudioArtDimensions(activeArt).isCustom ? ' · Original' : ''}
                  </span>
                  <span>·</span>
                  <span>{activeArt.layers.length} camadas</span>
                  <span>·</span>
                  <span>{activeArt.defaultDurationSec}s no loop</span>
                  {editMode === 'free' && (
                    <span className="hidden lg:inline">
                      · T Texto · R/C/L Formas · Alt+Arrastar duplica · Ctrl+G agrupa
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <div className="relative mr-1">
                    <button
                      type="button"
                      onClick={() => setShortcutsOpen((v) => !v)}
                      title="Ver atalhos rápidos do Estúdio (?)"
                      className={`flex h-6 items-center gap-1 rounded border px-2 text-[10px] font-medium whitespace-nowrap transition-colors ${
                        shortcutsOpen
                          ? 'border-blue-500 bg-blue-600/15 text-blue-500'
                          : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      <Keyboard className="h-3 w-3" />
                      <span>Atalhos</span>
                    </button>
                    {shortcutsOpen && (
                      <div className="absolute bottom-full right-0 z-50 mb-2 w-72 rounded-xl border border-studio-border bg-studio-surface p-3 shadow-2xl">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-studio-text">
                            Atalhos estilo Canva
                          </span>
                          <button
                            type="button"
                            onClick={() => setShortcutsOpen(false)}
                            className="text-studio-muted hover:text-studio-text"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="space-y-1.5 text-[11px]">
                          {[
                            ['T', 'Inserir texto pronto para editar'],
                            ['R / C / L', 'Inserir Retângulo, Círculo ou Linha'],
                            ['Alt + Arrastar', 'Duplicar camada direto no canvas'],
                            ['Ctrl + D', 'Duplicar seleção'],
                            ['Ctrl + G', 'Agrupar (Shift+Ctrl+G desagrupa)'],
                            ['Ctrl + Z / Y', 'Desfazer / Refazer'],
                            ['Setas / Shift', 'Mover fino (0.5%) ou rápido (2%)'],
                            ['Espaço + Arrastar', 'Mover o palco com zoom'],
                          ].map(([keys, desc]) => (
                            <div key={keys} className="flex items-center justify-between gap-2">
                              <span className="text-studio-muted">{desc}</span>
                              <kbd className="shrink-0 rounded border border-studio-border bg-studio-bg px-1.5 py-0.5 font-mono text-[10px] font-semibold text-studio-text">
                                {keys}
                              </kbd>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => stepZoom(-1)}
                    disabled={canvasZoom === 'fit'}
                    title="Diminuir zoom"
                    className="flex h-6 w-6 items-center justify-center rounded border border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text disabled:opacity-35"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  {ZOOM_STEPS.map((step) => {
                    const active = canvasZoom === step;
                    return (
                      <button
                        key={String(step)}
                        type="button"
                        onClick={() => setCanvasZoom(step)}
                        className={`h-6 rounded px-2 font-mono text-[10px] font-semibold tabular-nums transition-colors ${
                          active
                            ? 'bg-blue-600 text-white'
                            : 'text-studio-muted hover:bg-studio-elevated hover:text-studio-text'
                        }`}
                      >
                        {step === 'fit' ? 'Ajustar' : `${Math.round(step * 100)}%`}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => stepZoom(1)}
                    disabled={canvasZoom === 2}
                    title="Aumentar zoom"
                    className="flex h-6 w-6 items-center justify-center rounded border border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text disabled:opacity-35"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              </div>
            )}
          </main>

          {/* Right Inspector */}
          <aside className="w-80 shrink-0 overflow-y-auto border-l border-studio-border bg-studio-panel">
            {activeArt ? (
              speakerSwapOpen ? (
                <div className="space-y-4 p-4">
                  <div className="flex items-center justify-between gap-2 border-b border-studio-border pb-2.5">
                    <div>
                      <h2 className="text-xs font-semibold text-studio-text">
                        Trocar Preletor
                      </h2>
                      <p className="mt-0.5 text-[11px] text-studio-muted">
                        Remover fundo offline, degradê na base e harmonização
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSpeakerSwapOpen(false)}
                      className="rounded-md border border-studio-border px-2 py-1 text-[11px] font-medium text-studio-muted hover:text-studio-text"
                    >
                      Voltar
                    </button>
                  </div>
                  <StudioSpeakerSwapPanel
                    art={activeArt}
                    selectedLayerId={selectedLayerId}
                    onSelectLayer={(id) => setSelection([id])}
                    onUpdateLayer={(layerId, updater) => updateLayer(layerId, updater)}
                    onUploadSpeakerPhoto={handleUploadSpeakerPhoto}
                    availableImages={availableImages}
                    variant="desktop"
                  />
                </div>
              ) : (
                <StudioInspector
                  art={activeArt}
                  editMode={editMode}
                  selectedLayer={selectedLayer}
                  pixConfig={pixConfig}
                  instagramConfig={instagramConfig}
                  availableImages={availableImages}
                  customMedia={customMedia}
                  presentationMedia={presentationMedia}
                  churchName={churchName}
                  onUpdateArt={updateActiveArt}
                  onUpdateLayer={updateLayer}
                  onApplyPalette={handleApplyPalette}
                  onDuplicateLayer={handleDuplicateLayer}
                  onDeleteLayer={handleDeleteLayer}
                  onMoveLayerZ={handleMoveLayerZ}
                  onUploadMedia={onUploadMedia}
                  onOpenGallery={(galleryTab) => setLeftTab(galleryTab)}
                  onSelectLayer={(layerId) => setSelection([layerId])}
                  onOpenSpeakerSwap={handleOpenSpeakerSwap}
                  onOpenCutoutBrush={(layerId) => setCutoutBrushLayerId(layerId)}
                />
              )
            ) : (
              <div className="p-4 text-xs text-studio-muted">
                Selecione ou crie uma arte para ver as opções de personalização.
              </div>
            )}
          </aside>
        </div>
      ) : (
        /* =========================== LOOPS (PLAYLISTS) =========================== */
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* Playlists list */}
          <aside className="flex w-72 shrink-0 flex-col border-r border-studio-border bg-studio-panel p-3 space-y-2.5 overflow-y-auto">
            <button
              type="button"
              onClick={handleCreatePlaylist}
              className="flex w-full items-center justify-center gap-1.5 rounded-md bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-500"
            >
              <Plus className="h-3.5 w-3.5" />
              Novo Loop ({format})
            </button>

            {catalog.playlists.length === 0 ? (
              <p className="py-4 text-center text-xs text-studio-muted">
                Crie uma sequência automática para rodar várias artes em loop durante o pré-culto ou avisos.
              </p>
            ) : (
              <div className="space-y-2">
                {catalog.playlists.map((rec) => {
                  const sel = rec.id === selectedPlaylistId;
                  const dirty = hasUnpublishedPlaylistChanges(rec);
                  return (
                    <div
                      key={rec.id}
                      onClick={() => {
                        setSelectedPlaylistId(rec.id);
                        setFormat(rec.draft.format);
                        setLoopPreviewIdx(0);
                        setLoopElapsedMs(0);
                      }}
                      className={`cursor-pointer rounded-lg border p-2.5 ${
                        sel
                          ? 'border-blue-500 bg-blue-600/8'
                          : 'border-studio-border bg-studio-surface hover:border-blue-500/40'
                      }`}
                    >
                      <div className="truncate text-xs font-semibold text-studio-text">
                        {rec.draft.name}
                      </div>
                      <div className="mt-0.5 text-[11px] text-studio-muted tabular-nums">
                        {rec.draft.format} · {rec.draft.items.length} artes ·{' '}
                        {rec.published ? (dirty ? 'Não publicado' : 'No programa') : 'Rascunho'}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </aside>

          {/* Center Loop Preview */}
          <main className="flex min-w-0 flex-1 flex-col items-center justify-center bg-studio-bg p-6">
            {!activePlaylist ? (
              <div className="max-w-sm rounded-xl border border-dashed border-studio-border bg-studio-surface p-8 text-center">
                <Repeat className="mx-auto h-7 w-7 text-blue-500" />
                <p className="mt-3 text-xs text-studio-muted">
                  Selecione ou crie um loop para visualizar a sequência automática.
                </p>
              </div>
            ) : !loopPreviewArt ? (
              <div className="max-w-sm rounded-xl border border-dashed border-studio-border bg-studio-surface p-8 text-center">
                <p className="text-xs text-studio-muted">
                  Adicione artes na coluna da direita para começar o loop.
                </p>
              </div>
            ) : (
              <>
                <div
                  className={`relative overflow-hidden rounded-lg border border-studio-border bg-black shadow-2xl ${getStudioFormatMeta(activePlaylist.format).aspectClass} ${
                    activePlaylist.format === '9:16'
                      ? 'h-[min(72vh,680px)]'
                      : activePlaylist.format === '4:5'
                        ? 'h-[min(72vh,640px)]'
                        : activePlaylist.format === '1:1'
                          ? 'h-[min(70vh,600px)]'
                          : 'w-full max-w-[900px]'
                  }`}
                >
                  <StudioArtCanvas
                    key={`${loopPreviewArt.id}-${loopPreviewIdx}`}
                    art={loopPreviewArt}
                    pixConfig={pixConfig}
                    instagramConfig={instagramConfig}
                    churchLogoId={churchLogoId}
                    churchName={churchName}
                    replayKey={replayKey}
                    isPreview
                  />
                </div>
                <div className="mt-4 flex w-full max-w-[520px] items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setLoopPreviewIdx((i) =>
                        (i - 1 + activePlaylist.items.length) % activePlaylist.items.length
                      );
                      setLoopElapsedMs(0);
                      setReplayKey((k) => k + 1);
                    }}
                    className="rounded-md border border-studio-border p-1.5 text-studio-body hover:text-studio-text"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLoopPreviewPlaying((p) => !p)}
                    className="flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    {loopPreviewPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    {loopPreviewPlaying ? 'Pausar prévia' : 'Continuar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLoopPreviewIdx((i) => (i + 1) % activePlaylist.items.length);
                      setLoopElapsedMs(0);
                      setReplayKey((k) => k + 1);
                    }}
                    className="rounded-md border border-studio-border p-1.5 text-studio-body hover:text-studio-text"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-studio-elevated">
                    <div
                      className="h-full bg-blue-500 transition-[width] duration-100"
                      style={{
                        width: `${Math.min(
                          100,
                          (loopElapsedMs / Math.max(1000, (loopPreviewCurrentItem?.durationSec ?? 10) * 1000)) * 100
                        )}%`,
                      }}
                    />
                  </div>
                  <span className="text-xs font-mono text-studio-muted tabular-nums">
                    {(loopPreviewIdx % activePlaylist.items.length) + 1}/{activePlaylist.items.length}
                  </span>
                </div>
              </>
            )}
          </main>

          {/* Right Playlist Editor */}
          <aside className="w-80 shrink-0 overflow-y-auto border-l border-studio-border bg-studio-panel p-4 space-y-4">
            {activePlaylist ? (
              <>
                <div className="space-y-2">
                  <label className="block text-[11px] font-medium text-studio-muted">
                    Nome do loop
                  </label>
                  <input
                    type="text"
                    value={activePlaylist.name}
                    onChange={(e) =>
                      updateActivePlaylist((p) => ({ ...p, name: e.target.value }))
                    }
                    className="w-full rounded-md border border-studio-border bg-studio-surface px-2.5 py-1.5 text-xs text-studio-text outline-none focus:border-blue-500"
                  />
                  <label className="flex items-center gap-2 text-xs text-studio-body">
                    <input
                      type="checkbox"
                      checked={activePlaylist.repeat}
                      onChange={(e) =>
                        updateActivePlaylist((p) => ({ ...p, repeat: e.target.checked }))
                      }
                      className="accent-blue-500"
                    />
                    Repetir continuamente
                  </label>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-studio-muted">
                      Transição padrão
                    </label>
                    <select
                      value={activePlaylist.defaultTransition}
                      onChange={(e) =>
                        updateActivePlaylist((p) => ({
                          ...p,
                          defaultTransition: e.target.value as StudioTransition,
                        }))
                      }
                      className="w-full rounded-md border border-studio-border bg-studio-surface px-2 py-1.5 text-xs text-studio-text"
                    >
                      {(Object.keys(STUDIO_TRANSITION_LABELS) as StudioTransition[]).map((tr) => (
                        <option key={tr} value={tr}>
                          {STUDIO_TRANSITION_LABELS[tr]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-2 border-t border-studio-border pt-3">
                  <span className="text-xs font-semibold text-studio-text">Ordem de exibição</span>
                  {activePlaylist.items.length === 0 ? (
                    <p className="text-[11px] text-studio-muted">
                      Nenhuma arte adicionada ainda.
                    </p>
                  ) : (
                    activePlaylist.items.map((it, idx) => {
                      const rec = catalog.arts.find((a) => a.id === it.artId);
                      return (
                        <div
                          key={it.id}
                          className="space-y-1.5 rounded-md border border-studio-border bg-studio-surface p-2"
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[10px] text-studio-muted tabular-nums">
                              {idx + 1}.
                            </span>
                            <span className="min-w-0 flex-1 truncate text-xs font-medium text-studio-text">
                              {rec?.draft.name ?? 'Arte removida'}
                            </span>
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() =>
                                updateActivePlaylist((p) => {
                                  const arr = [...p.items];
                                  [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
                                  return { ...p, items: arr };
                                })
                              }
                              className="text-studio-muted hover:text-studio-text disabled:opacity-30"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === activePlaylist.items.length - 1}
                              onClick={() =>
                                updateActivePlaylist((p) => {
                                  const arr = [...p.items];
                                  [arr[idx + 1], arr[idx]] = [arr[idx], arr[idx + 1]];
                                  return { ...p, items: arr };
                                })
                              }
                              className="text-studio-muted hover:text-studio-text disabled:opacity-30"
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateActivePlaylist((p) => ({
                                  ...p,
                                  items: p.items.filter((x) => x.id !== it.id),
                                }))
                              }
                              className="text-studio-muted hover:text-red-500"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-studio-muted">
                            <span>Tempo (s)</span>
                            <input
                              type="number"
                              min={3}
                              max={600}
                              value={it.durationSec}
                              onChange={(e) =>
                                updateActivePlaylist((p) => ({
                                  ...p,
                                  items: p.items.map((x) =>
                                    x.id === it.id
                                      ? { ...x, durationSec: Math.max(3, Number(e.target.value) || 10) }
                                      : x
                                  ),
                                }))
                              }
                              className="w-16 rounded border border-studio-border bg-studio-panel px-1.5 py-0.5 text-center font-mono text-studio-text tabular-nums"
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="space-y-2 border-t border-studio-border pt-3">
                  <span className="text-xs font-semibold text-studio-text">
                    Adicionar artes ({activePlaylist.format})
                  </span>
                  {catalog.arts
                    .filter((a) => a.draft.format === activePlaylist.format)
                    .map((rec) => (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() =>
                          updateActivePlaylist((p) => ({
                            ...p,
                            items: [
                              ...p.items,
                              {
                                id: `pi-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
                                artId: rec.id,
                                durationSec: rec.draft.defaultDurationSec,
                              },
                            ],
                          }))
                        }
                        className="flex w-full items-center justify-between rounded-md border border-studio-border bg-studio-surface px-2.5 py-1.5 text-left text-xs text-studio-body hover:border-blue-500 hover:text-studio-text"
                      >
                        <span className="truncate">{rec.draft.name}</span>
                        <Plus className="h-3.5 w-3.5 shrink-0 text-blue-500" />
                      </button>
                    ))}
                </div>

                <div className="border-t border-studio-border pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      onChangeCatalog({
                        ...catalog,
                        playlists: catalog.playlists.filter((p) => p.id !== activePlaylist.id),
                      });
                      setSelectedPlaylistId(null);
                      flash('Playlist excluída.');
                    }}
                    className="w-full rounded-md border border-studio-border py-1.5 text-xs text-red-500 hover:bg-red-500/10"
                  >
                    Excluir playlist
                  </button>
                </div>
              </>
            ) : (
              <p className="text-xs text-studio-muted">
                Selecione uma playlist para editar sua sequência e durações.
              </p>
            )}
          </aside>
        </div>
      )}

      {/* Fullscreen Preview Modal */}
      {fullscreenPreview && activeArt && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/95 p-6"
          onClick={() => setFullscreenPreview(false)}
        >
          <div
            className="mb-3 flex w-full max-w-[1200px] items-center justify-between text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-xs font-medium text-white/80">
              {activeArt.name} · {activeArt.format}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setReplayKey((k) => k + 1)}
                className="flex items-center gap-1.5 rounded-md border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Repetir animações
              </button>
              <button
                type="button"
                onClick={() => setFullscreenPreview(false)}
                className="flex items-center gap-1 rounded-md border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20"
              >
                <X className="h-3.5 w-3.5" />
                Fechar (Esc)
              </button>
            </div>
          </div>
          <div
            onClick={(e) => e.stopPropagation()}
            className={`relative overflow-hidden rounded-lg border border-white/15 bg-black shadow-2xl ${getStudioFormatMeta(activeArt.format).aspectClass} ${
              activeArt.format === '9:16'
                ? 'h-[min(86vh,900px)]'
                : activeArt.format === '4:5'
                  ? 'h-[min(86vh,860px)]'
                  : activeArt.format === '1:1'
                    ? 'h-[min(82vh,780px)]'
                    : 'w-full max-w-[1280px]'
            }`}
          >
            <StudioArtCanvas
              art={activeArt}
              pixConfig={pixConfig}
              instagramConfig={instagramConfig}
              churchLogoId={churchLogoId}
              churchName={churchName}
              replayKey={replayKey}
              isPreview
            />
          </div>
        </div>
      )}

      {/* Right-click layer context menu */}
      {contextMenu && activeArt && (() => {
        const ctxLayer = activeArt.layers.find((l) => l.id === contextMenu.layerId);
        if (!ctxLayer) return null;
        const canEditText = (ctxLayer.kind === 'text' || ctxLayer.kind === 'badge') && !ctxLayer.locked;
        const itemCls =
          'flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11px] font-medium text-studio-body transition-colors hover:bg-studio-elevated hover:text-studio-text disabled:cursor-not-allowed disabled:opacity-40';
        return (
          <div
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{ left: contextMenu.x, top: contextMenu.y }}
            className="fixed z-[90] w-56 rounded-xl border border-studio-border bg-studio-panel p-1.5 shadow-2xl backdrop-blur-md"
          >
            <div className="truncate px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-studio-muted">
              {ctxLayer.name}
            </div>
            {contextMenu.overlapIds && contextMenu.overlapIds.length > 1 && (
              <div className="mb-1 border-b border-studio-border pb-1">
                <div className="px-2.5 py-0.5 text-[10px] font-medium text-studio-muted">
                  Camadas neste ponto ({contextMenu.overlapIds.length})
                </div>
                <div className="max-h-28 overflow-y-auto">
                  {contextMenu.overlapIds.map((ovId) => {
                    const ov = activeArt.layers.find((l) => l.id === ovId);
                    if (!ov) return null;
                    const isCurrent = ov.id === ctxLayer.id;
                    return (
                      <button
                        key={ov.id}
                        type="button"
                        onClick={() => {
                          setContextMenu(null);
                          setSelection([ov.id]);
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1 text-left text-[11px] transition-colors ${
                          isCurrent
                            ? 'bg-blue-600/15 font-semibold text-blue-400'
                            : 'text-studio-body hover:bg-studio-elevated hover:text-studio-text'
                        }`}
                      >
                        <span className="truncate">{ov.name || ov.kind}</span>
                        {ov.locked && <Lock className="h-3 w-3 shrink-0 opacity-60" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {ctxLayer.kind === 'image' && !ctxLayer.psdTextData && (
              <button
                type="button"
                className={itemCls}
                onClick={() => {
                  setContextMenu(null);
                  handleOpenSpeakerSwap(ctxLayer.id);
                }}
              >
                <UserRound className="h-3.5 w-3.5 text-blue-500" />
                Trocar preletor (Remover fundo + Degradê)
              </button>
            )}
            {canEditText && (
              <button
                type="button"
                className={itemCls}
                onClick={() => {
                  setContextMenu(null);
                  setSelection([ctxLayer.id]);
                  setEditingLayerId(ctxLayer.id);
                }}
              >
                <Type className="h-3.5 w-3.5 text-blue-500" />
                Editar texto (Duplo clique)
              </button>
            )}
            <button
              type="button"
              className={itemCls}
              onClick={() => {
                setContextMenu(null);
                handleDuplicateLayer(ctxLayer.id);
              }}
            >
              <Copy className="h-3.5 w-3.5" />
              Duplicar camada
            </button>
            <button
              type="button"
              className={itemCls}
              onClick={() => {
                setContextMenu(null);
                setSelection([ctxLayer.id]);
                setCopiedStyle({
                  sourceName: ctxLayer.name,
                  style: JSON.parse(JSON.stringify(ctxLayer.style)),
                  anim: JSON.parse(JSON.stringify(ctxLayer.anim)),
                });
                flash(`Estilo copiado de "${ctxLayer.name}".`);
              }}
            >
              <Paintbrush className="h-3.5 w-3.5 text-blue-500" />
              Copiar estilo
            </button>
            {copiedStyle && (
              <button
                type="button"
                disabled={ctxLayer.locked}
                className={itemCls}
                onClick={() => {
                  setContextMenu(null);
                  updateLayer(ctxLayer.id, (p) => ({
                    ...p,
                    style: { ...p.style, ...JSON.parse(JSON.stringify(copiedStyle.style)) },
                    anim: JSON.parse(JSON.stringify(copiedStyle.anim)),
                  }));
                  flash('Estilo colado!');
                }}
              >
                <ClipboardPaste className="h-3.5 w-3.5 text-emerald-500" />
                Colar estilo
              </button>
            )}
            <div className="my-1 h-px bg-studio-border" />
            <button
              type="button"
              className={itemCls}
              onClick={() => {
                setContextMenu(null);
                handleMoveLayerEdge(ctxLayer.id, 'front');
              }}
            >
              <ArrowUp className="h-3.5 w-3.5" />
              Trazer para frente
            </button>
            <button
              type="button"
              className={itemCls}
              onClick={() => {
                setContextMenu(null);
                handleMoveLayerZ(ctxLayer.id, 'up');
              }}
            >
              <ArrowUp className="h-3.5 w-3.5 opacity-60" />
              Avançar 1 nível
            </button>
            <button
              type="button"
              className={itemCls}
              onClick={() => {
                setContextMenu(null);
                handleMoveLayerZ(ctxLayer.id, 'down');
              }}
            >
              <ArrowDown className="h-3.5 w-3.5 opacity-60" />
              Recuar 1 nível
            </button>
            <button
              type="button"
              className={itemCls}
              onClick={() => {
                setContextMenu(null);
                handleMoveLayerEdge(ctxLayer.id, 'back');
              }}
            >
              <ArrowDown className="h-3.5 w-3.5" />
              Enviar para trás
            </button>
            {(selectedUnlockedLayers.length >= 2 && !selectionIsSingleGroup) || selectionHasAnyGroup ? (
              <>
                <div className="my-1 h-px bg-studio-border" />
                {selectedUnlockedLayers.length >= 2 && !selectionIsSingleGroup && (
                  <button
                    type="button"
                    className={itemCls}
                    onClick={() => {
                      setContextMenu(null);
                      handleGroupSelected();
                    }}
                  >
                    <Group className="h-3.5 w-3.5 text-blue-500" />
                    Agrupar selecionadas
                  </button>
                )}
                {selectionHasAnyGroup && (
                  <button
                    type="button"
                    className={itemCls}
                    onClick={() => {
                      setContextMenu(null);
                      handleUngroupSelected();
                    }}
                  >
                    <Ungroup className="h-3.5 w-3.5" />
                    Desagrupar
                  </button>
                )}
              </>
            ) : null}
            <div className="my-1 h-px bg-studio-border" />
            <button
              type="button"
              disabled={ctxLayer.locked}
              className={itemCls}
              onClick={() => {
                setContextMenu(null);
                updateLayer(ctxLayer.id, (p) => ({ ...p, flipX: !p.flipX }));
              }}
            >
              <FlipHorizontal2 className="h-3.5 w-3.5" />
              Espelhar horizontal
            </button>
            <button
              type="button"
              disabled={ctxLayer.locked}
              className={itemCls}
              onClick={() => {
                setContextMenu(null);
                updateLayer(ctxLayer.id, (p) => ({ ...p, flipY: !p.flipY }));
              }}
            >
              <FlipVertical2 className="h-3.5 w-3.5" />
              Espelhar vertical
            </button>
            <button
              type="button"
              disabled={ctxLayer.locked || !ctxLayer.rotation}
              className={itemCls}
              onClick={() => {
                setContextMenu(null);
                updateLayer(ctxLayer.id, (p) => ({ ...p, rotation: 0 }));
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Zerar rotação (0°)
            </button>
            <div className="my-1 h-px bg-studio-border" />
            <button
              type="button"
              className={itemCls}
              onClick={() => {
                setContextMenu(null);
                updateLayer(ctxLayer.id, (p) => ({ ...p, locked: !p.locked }));
              }}
            >
              {ctxLayer.locked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              {ctxLayer.locked ? 'Desbloquear camada' : 'Bloquear camada'}
            </button>
            <button
              type="button"
              disabled={ctxLayer.locked}
              className={`${itemCls} text-rose-600 hover:bg-rose-500/12 hover:text-rose-500 dark:text-rose-400`}
              onClick={() => {
                setContextMenu(null);
                handleDeleteLayer(ctxLayer.id);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Excluir camada
            </button>
          </div>
        );
      })()}

      <StudioExportModal
        open={exportModalOpen}
        art={activeArt}
        pixConfig={pixConfig}
        instagramConfig={instagramConfig}
        churchLogoId={churchLogoId}
        onClose={() => setExportModalOpen(false)}
        onFlash={flash}
      />

      {/* Save Art as Reusable User Template Modal */}
      {saveTplModal.open && activeArt && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setSaveTplModal((p) => ({ ...p, open: false }))}
        >
          <div
            className="w-full max-w-sm space-y-4 rounded-2xl border border-studio-border bg-studio-surface p-5 text-studio-text shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-studio-text">Salvar como modelo próprio</h3>
              <button
                type="button"
                onClick={() => setSaveTplModal((p) => ({ ...p, open: false }))}
                className="rounded-lg p-1 text-studio-muted hover:text-studio-text"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-studio-muted">
                  Nome do modelo
                </label>
                <input
                  type="text"
                  autoFocus
                  value={saveTplModal.name}
                  onChange={(e) => setSaveTplModal((p) => ({ ...p, name: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleConfirmSaveTemplate();
                  }}
                  placeholder="Ex.: Capa de Série Dominical"
                  className="w-full rounded-md border border-studio-border bg-studio-bg px-2.5 py-2 text-xs text-studio-text outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-studio-muted">
                  Categoria
                </label>
                <select
                  value={saveTplModal.category}
                  onChange={(e) =>
                    setSaveTplModal((p) => ({ ...p, category: e.target.value as StudioArtCategory }))
                  }
                  className="w-full rounded-md border border-studio-border bg-studio-bg px-2.5 py-2 text-xs text-studio-text outline-none focus:border-blue-500"
                >
                  {(Object.keys(STUDIO_CATEGORY_LABELS) as StudioArtCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {STUDIO_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setSaveTplModal((p) => ({ ...p, open: false }))}
                className="rounded-lg border border-studio-border px-3 py-1.5 text-xs font-medium text-studio-body hover:text-studio-text"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmSaveTemplate}
                className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
              >
                Salvar em Meus modelos
              </button>
            </div>
          </div>
        </div>
      )}
      <StudioMagicResizeModal
        open={magicResizeOpen}
        art={activeArt}
        onClose={() => setMagicResizeOpen(false)}
        onConvertInPlace={handleMagicConvertInPlace}
        onCreateMagicCopies={handleMagicCreateCopies}
      />
      {psdModalNode}
      {activeArt &&
        selectedLayer &&
        selectedLayerIds.length <= 1 &&
        !selectedLayer.locked &&
        !editingLayerId &&
        !magicResizeOpen &&
        !psdBlueprintOpen &&
        !cutoutBrushLayerId &&
        !exportModalOpen && (
          <StudioFloatingBar
            compact
            layer={selectedLayer}
            stageElement={stageRef.current}
            isInteracting={isInteracting}
            quickPalette={extractArtQuickPalette(activeArt)}
            safeTopPx={62}
            safeBottomPx={48}
            onEditText={() => setEditingLayerId(selectedLayer.id)}
            onConvertPsdText={() => handleConvertPsdTextLayer(selectedLayer.id)}
            onStepFontSize={(delta) =>
              updateLayer(selectedLayer.id, (l) => ({
                ...l,
                style: {
                  ...l.style,
                  fontSizeCqw: Math.max(
                    1.2,
                    Math.min(28, Math.round(((l.style.fontSizeCqw ?? 5) + delta) * 10) / 10)
                  ),
                },
              }))
            }
            onChangeColor={(hex) =>
              updateLayer(selectedLayer.id, (l) =>
                l.kind === 'shape'
                  ? { ...l, style: { ...l.style, bgColor: hex, color: hex } }
                  : { ...l, style: { ...l.style, color: hex, textGradient: undefined } }
              )
            }
            onChangeFont={(font) =>
              updateLayer(selectedLayer.id, (l) => ({
                ...l,
                style: { ...l.style, fontFamily: font },
              }))
            }
            onChangeOpacity={(opacity) =>
              updateLayer(selectedLayer.id, (l) => ({ ...l, opacity }))
            }
            onToggleCutout={() =>
              updateLayer(selectedLayer.id, (l) => ({
                ...l,
                imageAutoCutout: !l.imageAutoCutout,
                imageCutoutMode: l.imageCutoutMode ?? 'auto-edge',
                imageCutoutTolerance: l.imageCutoutTolerance ?? 28,
                imageCutoutSoftness: l.imageCutoutSoftness ?? 2,
              }))
            }
            onUpdateCutout={(patch) =>
              updateLayer(selectedLayer.id, (l) => ({ ...l, ...patch }))
            }
            onOpenCutoutBrush={() => setCutoutBrushLayerId(selectedLayer.id)}
            onUpdateLayer={(updater) => updateLayer(selectedLayer.id, updater)}
            onOpenLayers={() => setLeftTab('layers')}
            onMoveOrder={(dir) => handleMoveLayerZ(selectedLayer.id, dir)}
            onDuplicate={() => handleDuplicateLayer(selectedLayer.id)}
            onCopyStyle={handleCopyLayerStyle}
            onPasteStyle={handlePasteLayerStyle}
            hasCopiedStyle={Boolean(copiedStyle)}
            onDelete={() => handleDeleteLayer(selectedLayer.id)}
          />
        )}

      {versionsOpen && activeArt && (
        <div
          className="fixed inset-0 z-[120] flex justify-end bg-black/40 backdrop-blur-[1px]"
          onClick={() => setVersionsOpen(false)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-[360px] flex-col border-l border-studio-border bg-studio-surface p-4 shadow-2xl"
          >
            <StudioVersionHistoryPanel
              art={activeArt}
              variant="desktop"
              onClose={() => setVersionsOpen(false)}
              onRestoreArt={(restored) => {
                updateActiveArt(() => restored, true);
                flash('Versão restaurada (cópia de segurança criada antes).');
              }}
            />
          </aside>
        </div>
      )}

      <StudioSeriesGeneratorModal
        open={seriesModalOpen}
        baseArt={activeArt}
        folders={folders}
        onClose={() => setSeriesModalOpen(false)}
        onFolderCreated={(folder) => {
          const next = [folder, ...folders];
          setFolders(next);
          saveStudioFolders(next);
        }}
        onGenerated={(records, folder) => {
          if (records.length === 0) return;
          const existingIds = new Set(records.map((r) => r.id));
          onChangeCatalog({
            ...catalog,
            arts: [...records, ...catalog.arts.filter((a) => !existingIds.has(a.id))],
          });
          setSelectedArtId(records[0].id);
          setFormat(records[0].draft.format);
          if (folder) {
            setSelectedFolderId(folder.id);
          }
          flash(
            folder
              ? `${records.length} artes criadas na pasta "${folder.name}".`
              : `${records.length} artes criadas em lote.`
          );
        }}
      />

      <StudioCutoutBrushModal
        open={Boolean(cutoutBrushLayerId && activeArt?.layers.some((l) => l.id === cutoutBrushLayerId))}
        layer={
          cutoutBrushLayerId
            ? activeArt?.layers.find((l) => l.id === cutoutBrushLayerId) ?? null
            : null
        }
        onClose={() => setCutoutBrushLayerId(null)}
        onApply={({ mediaId, originalMediaId }) => {
          if (!cutoutBrushLayerId) return;
          updateLayer(cutoutBrushLayerId, (prev) => ({
            ...prev,
            mediaId,
            imageOriginalMediaId: prev.imageOriginalMediaId ?? originalMediaId,
            imageCutoutApplied: true,
            imageAutoCutout: false,
          }));
          setCutoutBrushLayerId(null);
        }}
        onRevertOriginal={() => {
          if (!cutoutBrushLayerId) return;
          updateLayer(cutoutBrushLayerId, (prev) => ({
            ...prev,
            mediaId: prev.imageOriginalMediaId ?? prev.mediaId,
            imageOriginalMediaId: undefined,
            imageCutoutApplied: false,
            imageAutoCutout: false,
            imageUpscaleFactor: undefined,
          }));
          setCutoutBrushLayerId(null);
        }}
      />
    </div>
  );
}
