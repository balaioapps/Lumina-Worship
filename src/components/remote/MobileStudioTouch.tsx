import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bold,
  Building2,
  Check,
  CheckCircle2,
  CloudDownload,
  Copy,
  Crosshair,
  Download,
  Eye,
  EyeOff,
  FileUp,
  FolderOpen,
  Group,
  Hand,
  Home,
  Image as ImageIcon,
  Italic,
  Layers,
  LayoutGrid,
  Loader2,
  Lock,
  Maximize2,
  Monitor,
  MoreHorizontal,
  Move,
  Palette,
  Pause,
  Pencil,
  Play,
  Plus,
  Radio,
  Redo2,
  RotateCcw,
  RotateCw,
  Ruler,
  Save,
  Scissors,
  Search,
  Share2,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Square,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Ungroup,
  Upload,
  UserRound,
  Wand2,
  X,
} from 'lucide-react';
import { autoReflowArt } from '../../lib/studioAutoLayout';
import {
  applyLayerAlignment,
  computeMagneticSnap,
  triggerStudioHaptic,
} from '../../lib/studioSnapEngine';
import { MobileMediaLibrarySheet } from './MobileMediaLibrarySheet';
import { applyDesignStyleToArt, type StudioDesignStyle } from '../../data/studioDesignStyles';
import { STUDIO_FONTS } from '../../data/studioFonts';
import type { StudioGraphicItem } from '../../data/studioGraphics';
import {
  STUDIO_EXTRA_TEMPLATES,
  STUDIO_PRINCIPAL_TEMPLATES,
  STUDIO_TEMPLATES,
  createArtFromTemplate,
  createEffectLayer,
  createGraphicLayer,
} from '../../data/studioTemplates';
import { useCustomMediaUrl } from '../../hooks/useCustomMediaUrl';
import { useExtraTemplatesOfflineStatus } from '../../hooks/useOfflineTemplatesStatus';
import { ExtraTemplatesOfflineRow, OfflineTemplatesStatusRow } from '../studio/OfflineTemplatesStatusRow';
import { applyBrandKitToArt, loadBrandKit } from '../../lib/studioBrandKit';
import {
  buildStudioExportFilename,
  downloadStudioExportBlob,
  formatExportBytes,
  getStudioExportDimensions,
  renderStudioArtExport,
  type StudioExportMode,
  type StudioExportScale,
} from '../../lib/studioExporter';
import {
  STUDIO_FORMATS,
  STUDIO_FORMAT_ORDER,
  getStudioArtDimensions,
  getStudioFormatMeta,
} from '../../lib/studioFormats';
import {
  DRAG_DEADZONE_PX,
  TAP_CYCLE_DOUBLE_MS,
  getClampedLayerBoxPct,
  getSelectableLayersAtPoint,
  isCanvasPassthroughOverlay,
} from '../../lib/studioHitTest';
import { magicResizeArt } from '../../lib/studioMagicResize';
import {
  addArtPage,
  buildArtForPage,
  deleteArtPage,
  duplicateArtPage,
  getActivePageId,
  getArtPages,
  selectArtPage,
  syncActivePage,
} from '../../lib/studioPages';
import { exportStudioProjectBundle, importStudioProjectFile } from '../../lib/studioProjectFile';
import { publishArtRecord, unpublishArtRecord } from '../../lib/studioStore';
import {
  STUDIO_CATEGORY_LABELS,
  type StudioArt,
  type StudioArtCategory,
  type StudioArtRecord,
  type StudioAlignmentAction,
  type StudioBackground,
  type StudioCatalogState,
  type StudioClipMaskType,
  type StudioCountdownStyle,
  type StudioEntranceAnim,
  type StudioFontFamily,
  type StudioFormat,
  type StudioFxLayerVariant,
  type StudioLayer,
  type StudioLayerKind,
  type StudioLiveLoopState,
  type StudioPlaylistRecord,
  type StudioSnapGuide,
} from '../../types/studio';
import { REALISTIC_COUNTDOWN_STYLES } from '../../lib/studioRealisticMaterials';
import type {
  CustomMediaBg,
  InstagramConfig,
  PixOfferConfig,
  PresentationMediaItem,
  RemoteCommandPayload,
} from '../../types/worship';
import { StudioArtCanvas } from '../studio/StudioArtCanvas';
import { StudioHomeScreen } from '../studio/StudioHomeScreen';
import { StudioLayerThumbnail } from '../studio/StudioLayerThumbnail';
import { StudioMagicResizeModal } from '../studio/StudioMagicResizeModal';
import { StudioPsdBlueprintModal } from '../studio/StudioPsdBlueprintModal';
import { StudioQuickFlyerForm } from '../studio/StudioQuickFlyerForm';
import { StudioSpeakerSwapPanel } from '../studio/StudioSpeakerSwapPanel';
import { UserFontsManager } from '../studio/UserFontsManager';
import { useUserFonts } from '../../hooks/useUserFonts';
import { createBlankStudioArt } from '../../lib/studioBlankArt';
import {
  MobileAddSheetContent,
  MobileCutoutMaskSheetContent,
  MobileFormatPagesSheetContent,
  MobileMoreSheetContent,
  MobilePositionSheetContent,
} from './MobileStudioCanvaSheets';
import { saveCustomMediaFile } from '../../lib/mediaStorage';
import { getLayersAtPointPct } from '../../lib/studioFlyerQuickEdit';
import {
  convertPsdImageLayerToTextLayer,
  restorePsdLayerStyle,
  restorePsdLayerToOriginalImage,
} from '../../lib/studioPsdImporter';
import { useLongPressAction } from '../../hooks/useLongPressAction';
import { useTemplateRemovalSelection } from '../../hooks/useTemplateRemovalSelection';
import { StudioCutoutBrushModal } from '../studio/StudioCutoutBrushModal';
import { StudioSeriesGeneratorModal } from '../studio/StudioSeriesGeneratorModal';
import { StudioStylesPanel } from '../studio/StudioStylesPanel';
import { StudioVersionHistoryPanel } from '../studio/StudioVersionHistoryPanel';
import { TemplateRemovalBar } from '../studio/TemplateRemovalBar';
import {
  createUserTemplateFromArt,
  loadUserTemplates,
  saveUserTemplates,
} from '../../lib/studioLibrary';
import { alignLayersToSelection } from '../../lib/studioSnapEngine';
import { saveArtVersion } from '../../lib/studioVersionHistory';
import { StudioTemplateThumbnail } from '../studio/StudioTemplateThumbnail';
import {
  MobileBackgroundFxSheet,
  MobileColorSheet,
  MobileEffectsSheet,
  MobileElementsSheet,
  MobileFontPickerSheet,
  extractDocumentColors,
  type MobileColorTarget,
} from './MobileStudioPickers';
import {
  MobileInlineEditorWorkbench,
  type InlineEditorTab,
} from './MobileInlineEditorWorkbench';
import { PWAInstallButton } from '../pwa/PWAInstallButton';

type StudioSheet =
  | null
  | 'quick'
  | 'speaker'
  | 'add'
  | 'position'
  | 'cutout'
  | 'formatPages'
  | 'more'
  | 'gallery'
  | 'templates'
  | 'layers'
  | 'edit'
  | 'media'
  | 'playlists'
  | 'brand'
  | 'output'
  | 'styles'
  | 'elements'
  | 'font'
  | 'color'
  | 'effects'
  | 'versions'
  | 'bgfx';

interface MobileStudioTouchProps {
  pin: string;
  catalog: StudioCatalogState;
  activeArt916Id: string | null;
  activeArt916AsOverlay: boolean;
  loopState: StudioLiveLoopState;
  customMedia: CustomMediaBg[];
  presentationMedia: PresentationMediaItem[];
  pixConfig: PixOfferConfig;
  instagramConfig: InstagramConfig;
  churchName: string;
  churchLogoId: string | null;
  onSendCommand: (cmd: RemoteCommandPayload) => void | Promise<void>;
  onOptimisticCatalog: (updater: (prev: StudioCatalogState) => StudioCatalogState) => void;
  standaloneMode?: boolean;
  onLocalUploadMedia?: (
    file: File,
    target: 'bg' | 'layer'
  ) => Promise<{ id: string; kind: 'image' | 'video' } | null>;
  onImportArtRecord?: (record: StudioArtRecord) => void;
  brandPanelContent?: React.ReactNode;
  themeMode?: 'dark' | 'light';
  onToggleTheme?: () => void;
  installActionSlot?: React.ReactNode;
  onActiveArtChange?: (hasArt: boolean) => void;
}

function LocalMediaThumbnail({
  mediaId,
  alt,
  className,
}: {
  mediaId: string;
  alt: string;
  className?: string;
}) {
  const { url, kind } = useCustomMediaUrl(mediaId);
  if (!url) {
    return (
      <div className={`flex items-center justify-center bg-studio-elevated text-studio-muted ${className ?? ''}`}>
        <ImageIcon className="h-4 w-4 opacity-60" />
      </div>
    );
  }
  if (kind === 'video') {
    return <video src={url} muted playsInline className={className} />;
  }
  return <img src={url} alt={alt} loading="lazy" className={className} />;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function createBlankArt(format: StudioFormat): StudioArt {
  return createBlankStudioArt(format);
}

function createDefaultLayer(kind: StudioLayerKind, nextZ: number): StudioLayer {
  const id = makeId('layer');
  const baseAnim = {
    entrance: 'fade' as const,
    entranceDelayMs: 0,
    entranceDurationMs: 500,
    loop: 'none' as const,
    loopDurationSec: 4,
  };
  switch (kind) {
    case 'badge':
      return {
        id,
        name: 'Selo / Destaque',
        kind,
        x: 25,
        y: 16,
        width: 50,
        height: 10,
        rotation: 0,
        opacity: 1,
        zIndex: nextZ,
        visible: true,
        locked: false,
        text: 'NOVIDADE',
        style: {
          fontFamily: 'montserrat',
          fontWeight: 700,
          fontSizeCqw: 2.6,
          textAlign: 'center',
          color: '#ffffff',
          bgColor: '#2563eb',
          bgOpacity: 0.92,
          borderRadius: 999,
          uppercase: true,
          letterSpacingEm: 0.14,
        },
        anim: baseAnim,
      };
    case 'shape':
      return {
        id,
        name: 'Forma / Card',
        kind,
        x: 15,
        y: 25,
        width: 70,
        height: 30,
        rotation: 0,
        opacity: 0.85,
        zIndex: nextZ,
        visible: true,
        locked: false,
        style: {
          shapeVariant: 'rect',
          bgColor: '#1d4ed8',
          bgOpacity: 0.45,
          borderColor: '#60a5fa',
          borderWidth: 2,
          borderRadius: 24,
        },
        anim: baseAnim,
      };
    case 'pix-qr':
      return {
        id,
        name: 'QR Code PIX',
        kind,
        x: 32,
        y: 30,
        width: 36,
        height: 40,
        rotation: 0,
        opacity: 1,
        zIndex: nextZ,
        visible: true,
        locked: false,
        pixUseGlobal: true,
        pixShowKeyText: true,
        pixCaption: 'Contribua com esta obra',
        style: {
          bgColor: '#ffffff',
          bgOpacity: 0.96,
          borderRadius: 22,
          color: '#0f172a',
          paddingCqw: 2,
        },
        anim: baseAnim,
      };
    case 'instagram-qr':
      return {
        id,
        name: 'Instagram QR',
        kind,
        x: 32,
        y: 30,
        width: 36,
        height: 40,
        rotation: 0,
        opacity: 1,
        zIndex: nextZ,
        visible: true,
        locked: false,
        igUseGlobal: true,
        igCaption: 'Siga nossa igreja',
        style: {
          bgColor: '#ffffff',
          bgOpacity: 0.96,
          borderRadius: 22,
          color: '#0f172a',
          paddingCqw: 2,
        },
        anim: baseAnim,
      };
    case 'logo':
      return {
        id,
        name: 'Logo da Igreja',
        kind,
        x: 38,
        y: 8,
        width: 24,
        height: 16,
        rotation: 0,
        opacity: 1,
        zIndex: nextZ,
        visible: true,
        locked: false,
        style: { mediaFit: 'contain' },
        anim: baseAnim,
      };
    case 'countdown':
      return {
        id,
        name: 'Contagem',
        kind,
        x: 20,
        y: 42,
        width: 60,
        height: 22,
        rotation: 0,
        opacity: 1,
        zIndex: nextZ,
        visible: true,
        locked: false,
        text: 'Começamos em',
        countdownMode: 'duration',
        countdownDurationSec: 300,
        countdownFinishText: 'Já começamos!',
        style: {
          fontFamily: 'barlow-condensed',
          fontWeight: 700,
          fontSizeCqw: 8,
          textAlign: 'center',
          color: '#ffffff',
          textShadow: true,
        },
        anim: baseAnim,
      };
    case 'ticker':
      return {
        id,
        name: 'Faixa Rolante',
        kind,
        x: 0,
        y: 88,
        width: 100,
        height: 10,
        rotation: 0,
        opacity: 1,
        zIndex: nextZ,
        visible: true,
        locked: false,
        text: 'Seja muito bem-vindo à casa do Senhor! · Confira nossa agenda semanal',
        tickerSpeedSec: 18,
        tickerDirection: 'left',
        style: {
          fontFamily: 'montserrat',
          fontWeight: 600,
          fontSizeCqw: 2.8,
          color: '#ffffff',
          bgColor: '#0f172a',
          bgOpacity: 0.85,
        },
        anim: baseAnim,
      };
    case 'agenda':
      return {
        id,
        name: 'Agenda / Horários',
        kind: 'agenda',
        x: 12,
        y: 26,
        width: 76,
        height: 46,
        rotation: 0,
        opacity: 1,
        zIndex: nextZ,
        visible: true,
        locked: false,
        agendaTitle: 'PROGRAMAÇÃO DA SEMANA',
        agendaItems: [
          { id: makeId('ag'), time: 'DOM 18H', label: 'Culto da Família', detail: 'Templo Principal' },
          { id: makeId('ag'), time: 'QUA 20H', label: 'Culto de Oração', detail: 'Palavra & Intercessão' },
          { id: makeId('ag'), time: 'SÁB 19H30', label: 'Encontro de Jovens', detail: 'Louvor & Comunhão' },
        ],
        style: {
          fontFamily: 'montserrat',
          fontSizeCqw: 3.1,
          color: '#ffffff',
          accentColor: '#60a5fa',
          bgColor: '#0f172a',
          bgOpacity: 0.56,
          borderColor: 'rgba(255,255,255,0.2)',
          borderWidth: 1,
          borderRadius: 22,
          boxShadow: true,
        },
        anim: baseAnim,
      };
    case 'effect':
      return createEffectLayer('flare-gold', '4:5', nextZ);
    case 'image':
      return {
        id,
        name: 'Imagem',
        kind,
        x: 20,
        y: 22,
        width: 60,
        height: 45,
        rotation: 0,
        opacity: 1,
        zIndex: nextZ,
        visible: true,
        locked: false,
        mediaId: null,
        mediaKind: 'image',
        style: { mediaFit: 'cover', borderRadius: 16 },
        anim: baseAnim,
      };
    default:
      return {
        id,
        name: 'Novo Texto',
        kind: 'text',
        x: 15,
        y: 40,
        width: 70,
        height: 18,
        rotation: 0,
        opacity: 1,
        zIndex: nextZ,
        visible: true,
        locked: false,
        text: 'Digite seu texto',
        style: {
          fontFamily: 'sans',
          fontWeight: 700,
          fontSizeCqw: 4.5,
          textAlign: 'center',
          color: '#ffffff',
          textShadow: true,
          lineHeight: 1.2,
        },
        anim: baseAnim,
      };
  }
}

export function MobileStudioTouch({
  pin,
  catalog,
  activeArt916Id,
  activeArt916AsOverlay,
  loopState,
  customMedia,
  presentationMedia,
  pixConfig,
  instagramConfig,
  churchName,
  churchLogoId,
  onSendCommand,
  onOptimisticCatalog,
  standaloneMode = false,
  onLocalUploadMedia,
  onImportArtRecord,
  brandPanelContent,
  themeMode,
  onToggleTheme,
  installActionSlot,
  onActiveArtChange,
}: MobileStudioTouchProps) {
  const { userFonts } = useUserFonts();
  const [screenMode, setScreenMode] = useState<'home' | 'editor'>('home');
  const [activeArtId, setActiveArtId] = useState<string | null>(() => catalog.arts[0]?.id ?? null);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [sheet, setSheet] = useState<StudioSheet>(null);
  const [formatFilter, setFormatFilter] = useState<'all' | StudioFormat>('all');
  const [newArtFormat, setNewArtFormat] = useState<StudioFormat>(
    standaloneMode ? '4:5' : '16:9'
  );
  const { cachedSlugSet: extraCachedSlugs } = useExtraTemplatesOfflineStatus();
  const [galleryQuery, setGalleryQuery] = useState('');
  const [templateQuery, setTemplateQuery] = useState('');
  const [templateTier, setTemplateTier] = useState<'principal' | 'extra' | 'all'>('principal');
  const [templateCategory, setTemplateCategory] = useState<'all' | StudioArtCategory>('all');
  const [templateVisibleCount, setTemplateVisibleCount] = useState(24);
  const [previewTemplateId, setPreviewTemplateId] = useState<string | null>(null);
  const [mediaTarget, setMediaTarget] = useState<'bg' | 'layer'>('bg');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [confirmDeleteArtId, setConfirmDeleteArtId] = useState<string | null>(null);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [snapGuides, setSnapGuides] = useState<{
    cx: boolean;
    cy: boolean;
    lx: number | null;
    ly: number | null;
  }>({ cx: false, cy: false, lx: null, ly: null });
  const [activeGuides, setActiveGuides] = useState<StudioSnapGuide[]>([]);
  const [floatingOverflowOpen, setFloatingOverflowOpen] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [exportMode, setExportMode] = useState<StudioExportMode>('png');
  const [exportScale, setExportScale] = useState<StudioExportScale>(1);
  const [exportScope, setExportScope] = useState<'current' | 'all'>('current');
  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number } | null>(
    null
  );
  const [exportingImage, setExportingImage] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [editingLayerId, setEditingLayerId] = useState<string | null>(null);
  const preEditPsdSnapshotRef = useRef<{ layerId: string; layer: StudioLayer } | null>(null);
  const [layerMultiSelectMode, setLayerMultiSelectMode] = useState(false);
  const [multiSelectedIds, setMultiSelectedIds] = useState<string[]>([]);
  const [stageZoom, setStageZoom] = useState<number>(1);
  const [stagePanMode, setStagePanMode] = useState(false);
  const [layerStackPicker, setLayerStackPicker] = useState<{ layerIds: string[] } | null>(null);
  const [showSafeZone, setShowSafeZone] = useState(false);
  const [magicResizeOpen, setMagicResizeOpen] = useState(false);
  const [psdBlueprintOpen, setPsdBlueprintOpen] = useState(false);
  const [cutoutBrushLayerId, setCutoutBrushLayerId] = useState<string | null>(null);
  const [seriesModalOpen, setSeriesModalOpen] = useState(false);
  const newBtnLongPress = useLongPressAction({
    durationMs: 4000,
    revealDelayMs: 450,
    onTrigger: () => setPsdBlueprintOpen(true),
  });
  const templateRemoval = useTemplateRemovalSelection();
  const todosTierLongPress = useLongPressAction({
    durationMs: 1200,
    revealDelayMs: 650,
    onTrigger: () => templateRemoval.activateCuration(),
  });
  const [colorTarget, setColorTarget] = useState<MobileColorTarget>('text');
  const [inlineTab, setInlineTab] = useState<InlineEditorTab | null>(null);
  const [inlineShowAllEffects, setInlineShowAllEffects] = useState(false);
  const [gestureHud, setGestureHud] = useState<string | null>(null);
  const [isInteracting, setIsInteracting] = useState(false);
  const [historyState, setHistoryState] = useState<{ canUndo: boolean; canRedo: boolean }>({
    canUndo: false,
    canRedo: false,
  });
  const [stageViewport, setStageViewport] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  const stageViewportRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const pushTimerRef = useRef<number | null>(null);
  const pendingPushRef = useRef<(() => void) | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const lastTapRef = useRef<{ layerId: string; ts: number } | null>(null);
  const lastBgTapTsRef = useRef<number>(0);
  const longPressStackTimerRef = useRef<number | null>(null);
  const pointersRef = useRef<Map<number, { clientX: number; clientY: number }>>(new Map());
  const stagePinchRef = useRef<{
    startDist: number;
    startZoom: number;
    startMidX: number;
    startMidY: number;
    startScrollLeft: number;
    startScrollTop: number;
  } | null>(null);
  const stagePanDragRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startScrollLeft: number;
    startScrollTop: number;
  } | null>(null);
  const pinchRef = useRef<{
    layerId: string;
    startDist: number;
    startAngle: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    origRot: number;
    origFontSize?: number;
  } | null>(null);
  const historyRef = useRef<{ artId: string | null; past: StudioArt[]; future: StudioArt[] }>({
    artId: null,
    past: [],
    future: [],
  });
  const lastHistoryPushRef = useRef<number>(0);

  const flushPendingPush = useCallback(() => {
    if (pushTimerRef.current !== null) {
      window.clearTimeout(pushTimerRef.current);
      pushTimerRef.current = null;
    }
    const fn = pendingPushRef.current;
    pendingPushRef.current = null;
    if (fn) fn();
  }, []);

  const showSavedFeedback = useCallback((durationMs: number) => {
    setSavedFeedback(true);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      feedbackTimerRef.current = null;
      setSavedFeedback(false);
    }, durationMs);
  }, []);

  useEffect(() => {
    if (screenMode !== 'editor') return;
    const el = stageViewportRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      const pad = 20;
      const w = Math.max(120, Math.floor(rect.width - pad));
      const h = Math.max(120, Math.floor(rect.height - pad));
      setStageViewport((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [screenMode]);

  useEffect(() => {
    return () => {
      flushPendingPush();
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
        feedbackTimerRef.current = null;
      }
    };
  }, [flushPendingPush]);
  const dragRef = useRef<{
    mode: 'move' | 'resize' | 'rotate';
    corner?: 'nw' | 'ne' | 'sw' | 'se';
    layerId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    origRot: number;
    origFontSizeCqw?: number;
    origPaddingCqw?: number;
    origBorderRadius?: number;
    origBorderWidth?: number;
    groupPeers?: Array<{
      id: string;
      origX: number;
      origY: number;
      origW: number;
      origH: number;
      origFontSizeCqw?: number;
      origPaddingCqw?: number;
      origBorderRadius?: number;
      origBorderWidth?: number;
    }>;
    startAngle: number;
    centerX: number;
    centerY: number;
    stageW: number;
    stageH: number;
    hasMoved: boolean;
    historyPushed: boolean;
  } | null>(null);
  const lastSnapKeyRef = useRef<string>('');

  const activeRecord = useMemo(
    () => catalog.arts.find((a) => a.id === activeArtId) ?? catalog.arts[0] ?? null,
    [catalog.arts, activeArtId]
  );

  useEffect(() => {
    if (!activeArtId && catalog.arts.length > 0) {
      setActiveArtId(catalog.arts[0].id);
    } else if (activeArtId && !catalog.arts.some((a) => a.id === activeArtId)) {
      setActiveArtId(catalog.arts[0]?.id ?? null);
    }
  }, [activeArtId, catalog.arts]);

  const activeArt = activeRecord?.draft ?? null;
  const pages = activeArt ? getArtPages(activeArt) : [];
  const activePageId = activeArt ? getActivePageId(activeArt) : null;
  const activePageIndex = Math.max(
    0,
    pages.findIndex((p) => p.id === activePageId)
  );
  const selectedLayer = useMemo(
    () => activeArt?.layers.find((l) => l.id === selectedLayerId) ?? null,
    [activeArt, selectedLayerId]
  );
  const selectedGroupPeers = useMemo(() => {
    if (!activeArt || !selectedLayer?.groupId) return [];
    return activeArt.layers.filter((l) => l.groupId === selectedLayer.groupId);
  }, [activeArt, selectedLayer]);

  useEffect(() => {
    onActiveArtChange?.(screenMode === 'home' || Boolean(activeArt));
  }, [screenMode, activeArt, onActiveArtChange]);

  useEffect(() => {
    setFloatingOverflowOpen(false);
  }, [selectedLayerId]);

  useEffect(() => {
    if (sheet) {
      setLayerStackPicker(null);
      setFloatingOverflowOpen(false);
    }
    if (sheet !== 'layers') {
      setLayerMultiSelectMode(false);
      setMultiSelectedIds([]);
    }
  }, [sheet]);

  const syncHistoryFlags = useCallback(() => {
    const h = historyRef.current;
    setHistoryState({ canUndo: h.past.length > 0, canRedo: h.future.length > 0 });
  }, []);

  // Flush any pending debounced edit and reset Undo/Redo history when switching active art
  useEffect(() => {
    const id = activeRecord?.id ?? null;
    if (historyRef.current.artId !== id) {
      flushPendingPush();
      historyRef.current = { artId: id, past: [], future: [] };
      lastHistoryPushRef.current = 0;
      syncHistoryFlags();
    }
  }, [activeRecord?.id, flushPendingPush, syncHistoryFlags]);

  const pushHistorySnapshot = useCallback(
    (snapshotArt: StudioArt, force = false) => {
      const h = historyRef.current;
      const now = Date.now();
      if (!force && now - lastHistoryPushRef.current < 450 && h.past.length > 0) {
        return;
      }
      lastHistoryPushRef.current = now;
      if (h.artId !== snapshotArt.id) {
        h.artId = snapshotArt.id;
        h.past = [];
      }
      h.past = [...h.past.slice(-24), snapshotArt];
      h.future = [];
      syncHistoryFlags();
    },
    [syncHistoryFlags]
  );

  const commitArtRecord = useCallback(
    (nextRecord: StudioArtRecord, immediate = false) => {
      const synced: StudioArtRecord = {
        ...nextRecord,
        draft: syncActivePage({ ...nextRecord.draft, updatedAt: Date.now() }),
        updatedAt: Date.now(),
      };
      onOptimisticCatalog((prev) => ({
        ...prev,
        arts: prev.arts.some((a) => a.id === synced.id)
          ? prev.arts.map((a) => (a.id === synced.id ? synced : a))
          : [synced, ...prev.arts],
      }));
      if (pushTimerRef.current !== null) {
        window.clearTimeout(pushTimerRef.current);
        pushTimerRef.current = null;
      }
      const flush = () => {
        pendingPushRef.current = null;
        void onSendCommand({ action: 'STUDIO_UPSERT_ART', record: synced });
      };
      pendingPushRef.current = flush;
      if (immediate) {
        flush();
        showSavedFeedback(1200);
      } else {
        pushTimerRef.current = window.setTimeout(() => {
          pushTimerRef.current = null;
          flush();
        }, 160);
      }
    },
    [onOptimisticCatalog, onSendCommand, showSavedFeedback]
  );

  const handleUndo = useCallback(() => {
    if (!activeRecord) return;
    const h = historyRef.current;
    if (h.past.length === 0) return;
    const previous = h.past[h.past.length - 1];
    h.past = h.past.slice(0, -1);
    h.future = [activeRecord.draft, ...h.future.slice(0, 24)];
    lastHistoryPushRef.current = 0;
    syncHistoryFlags();
    commitArtRecord({ ...activeRecord, draft: previous }, true);
  }, [activeRecord, commitArtRecord, syncHistoryFlags]);

  const handleRedo = useCallback(() => {
    if (!activeRecord) return;
    const h = historyRef.current;
    if (h.future.length === 0) return;
    const next = h.future[0];
    h.future = h.future.slice(1);
    h.past = [...h.past.slice(-24), activeRecord.draft];
    lastHistoryPushRef.current = 0;
    syncHistoryFlags();
    commitArtRecord({ ...activeRecord, draft: next }, true);
  }, [activeRecord, commitArtRecord, syncHistoryFlags]);

  const updateActiveArt = useCallback(
    (updater: (art: StudioArt) => StudioArt, immediate = false, skipHistory = false) => {
      if (!activeRecord) return;
      if (!skipHistory) {
        pushHistorySnapshot(activeRecord.draft, immediate);
      }
      commitArtRecord({ ...activeRecord, draft: updater(activeRecord.draft) }, immediate);
    },
    [activeRecord, commitArtRecord, pushHistorySnapshot]
  );

  const updateLayer = useCallback(
    (
      layerId: string,
      updater: (layer: StudioLayer) => StudioLayer,
      immediate = false,
      skipHistory = false
    ) => {
      updateActiveArt(
        (art) => ({
          ...art,
          layers: art.layers.map((l) => (l.id === layerId ? updater(l) : l)),
        }),
        immediate,
        skipHistory
      );
    },
    [updateActiveArt]
  );

  const updateBg = useCallback(
    (patch: Partial<StudioBackground>, immediate = false) => {
      updateActiveArt((art) => ({ ...art, background: { ...art.background, ...patch } }), immediate);
    },
    [updateActiveArt]
  );

  const cancelLongPressStackTimer = useCallback(() => {
    if (longPressStackTimerRef.current !== null) {
      window.clearTimeout(longPressStackTimerRef.current);
      longPressStackTimerRef.current = null;
    }
  }, []);

  const beginStagePinchIfTwoPointers = () => {
    if (pointersRef.current.size !== 2) return false;
    const pts = Array.from(pointersRef.current.values());
    const dx = pts[1].clientX - pts[0].clientX;
    const dy = pts[1].clientY - pts[0].clientY;
    const startDist = Math.hypot(dx, dy);
    if (startDist < 8) return false;
    cancelLongPressStackTimer();
    dragRef.current = null;
    pinchRef.current = null;
    stagePanDragRef.current = null;
    const vp = stageViewportRef.current;
    stagePinchRef.current = {
      startDist,
      startZoom: stageZoom,
      startMidX: (pts[0].clientX + pts[1].clientX) / 2,
      startMidY: (pts[0].clientY + pts[1].clientY) / 2,
      startScrollLeft: vp?.scrollLeft ?? 0,
      startScrollTop: vp?.scrollTop ?? 0,
    };
    setIsInteracting(true);
    return true;
  };

  // Touch drag / resize / 2-finger pinch+rotate handlers inside StudioArtCanvas stage coordinate space
  const beginPinchIfTwoPointers = (candidateLayer: StudioLayer | null) => {
    if (pointersRef.current.size !== 2) return false;
    if (stagePanMode || !candidateLayer || candidateLayer.locked) {
      return beginStagePinchIfTwoPointers();
    }
    const pts = Array.from(pointersRef.current.values());
    const dx = pts[1].clientX - pts[0].clientX;
    const dy = pts[1].clientY - pts[0].clientY;
    const startDist = Math.hypot(dx, dy);
    if (startDist < 8) return false;
    cancelLongPressStackTimer();
    dragRef.current = null;
    stagePinchRef.current = null;
    setIsInteracting(true);
    if (activeRecord) {
      pushHistorySnapshot(activeRecord.draft, true);
    }
    pinchRef.current = {
      layerId: candidateLayer.id,
      startDist,
      startAngle: Math.atan2(dy, dx) * (180 / Math.PI),
      origX: candidateLayer.x,
      origY: candidateLayer.y,
      origW: candidateLayer.width,
      origH: candidateLayer.height,
      origRot: candidateLayer.rotation || 0,
      origFontSize: candidateLayer.style.fontSizeCqw,
    };
    return true;
  };

  const handleStagePointerDown = (e: React.PointerEvent) => {
    setLayerStackPicker(null);
    setFloatingOverflowOpen(false);
    // Prevent stale phantom touch IDs from locking out all future taps on mobile
    if (e.pointerType === 'mouse' || pointersRef.current.size >= 2) {
      pointersRef.current.clear();
    }
    pointersRef.current.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });
    if (pointersRef.current.size === 2) {
      beginPinchIfTwoPointers(stagePanMode ? null : selectedLayer);
      return;
    }
    if (stagePanMode && stageViewportRef.current) {
      stagePanDragRef.current = {
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startScrollLeft: stageViewportRef.current.scrollLeft,
        startScrollTop: stageViewportRef.current.scrollTop,
      };
      return;
    }

    // 1-tap hit-test fallback on stage (handles transparent/passthrough PSD layers seamlessly)
    const rect = stageRef.current?.getBoundingClientRect();
    if (activeArt && rect && rect.width >= 10 && rect.height >= 10) {
      const tapXPct = ((e.clientX - rect.left) / rect.width) * 100;
      const tapYPct = ((e.clientY - rect.top) / rect.height) * 100;
      const ratio = rect.width / Math.max(1, rect.height);
      const hits = getSelectableLayersAtPoint(
        activeArt.layers,
        tapXPct,
        tapYPct,
        ratio,
        stageRef.current
      );
      const directHit = hits.find((l) => !isCanvasPassthroughOverlay(l)) ?? hits[0] ?? null;
      if (directHit) {
        startLayerDrag(e, directHit, 'move');
        return;
      }
    }

    // Double-tap empty background resets stage zoom back to 100%
    const now = Date.now();
    if (stageZoom > 1 && now - lastBgTapTsRef.current < 340) {
      lastBgTapTsRef.current = 0;
      setStageZoom(1);
      setGestureHud('Zoom 100%');
      triggerStudioHaptic('light');
      window.setTimeout(() => setGestureHud(null), 700);
    } else {
      lastBgTapTsRef.current = now;
    }
    // Tap reached truly empty background → deselect cleanly
    setSelectedLayerId(null);
    lastTapRef.current = null;
  };

  const startLayerDrag = (
    e: React.PointerEvent,
    layer: StudioLayer,
    mode: 'move' | 'resize' | 'rotate',
    corner?: 'nw' | 'ne' | 'sw' | 'se'
  ) => {
    if (stagePanMode && mode === 'move') {
      // Allow single-finger pan & 2-finger stage zoom without accidentally moving layers
      return;
    }
    if (layer.locked && mode !== 'move') return;
    e.stopPropagation();
    setLayerStackPicker(null);
    setFloatingOverflowOpen(false);
    cancelLongPressStackTimer();

    if (e.pointerType === 'mouse' || pointersRef.current.size >= 2) {
      pointersRef.current.clear();
    }
    pointersRef.current.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });

    if (pointersRef.current.size === 2) {
      beginPinchIfTwoPointers(selectedLayer ?? layer);
      return;
    }

    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width < 10 || rect.height < 10) return;

    // 1-tap instant selection: prefer the exact opaque visible layer under the tap point
    let targetLayer = layer;
    if (mode === 'move' && activeArt) {
      const tapXPct = ((e.clientX - rect.left) / rect.width) * 100;
      const tapYPct = ((e.clientY - rect.top) / rect.height) * 100;
      const ratio = rect.width / Math.max(1, rect.height);
      const hits = getSelectableLayersAtPoint(
        activeArt.layers,
        tapXPct,
        tapYPct,
        ratio,
        stageRef.current
      );
      const opaqueNonOverlay = hits.find((l) => !isCanvasPassthroughOverlay(l));
      if (opaqueNonOverlay) {
        targetLayer = opaqueNonOverlay;
      } else if (hits.length > 0 && isCanvasPassthroughOverlay(layer)) {
        targetLayer = hits[0];
      }
    }
    if (targetLayer.locked) return;

    if (selectedLayerId !== targetLayer.id) {
      setSelectedLayerId(targetLayer.id);
    }

    // Only capture immediately for resize/rotate handles; move captures after crossing deadzone
    // so clean mobile taps always fire pointerup reliably!
    if (mode !== 'move') {
      try {
        stageRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // ignore if capture is unavailable on synthetic pointers
      }
    }

    const cx = rect.left + ((targetLayer.x + targetLayer.width / 2) / 100) * rect.width;
    const cy = rect.top + ((targetLayer.y + targetLayer.height / 2) / 100) * rect.height;

    const isVerticalArt = rect.width < rect.height * 0.9;
    const defaultFontSizeCqw =
      targetLayer.kind === 'text'
        ? isVerticalArt
          ? 5.6
          : 2.8
        : targetLayer.kind === 'badge'
          ? isVerticalArt
            ? 3
            : 1.4
          : targetLayer.kind === 'countdown'
            ? isVerticalArt
              ? 5
              : 2.6
            : undefined;

    const getDefaultFont = (ly: StudioLayer) =>
      ly.kind === 'text'
        ? isVerticalArt
          ? 5.6
          : 2.8
        : ly.kind === 'badge'
          ? isVerticalArt
            ? 3
            : 1.4
          : ly.kind === 'countdown'
            ? isVerticalArt
              ? 5
              : 2.6
            : undefined;

    const groupPeers =
      targetLayer.groupId && activeArt
        ? activeArt.layers
            .filter((l) => l.groupId === targetLayer.groupId && !l.locked)
            .map((l) => ({
              id: l.id,
              origX: l.x,
              origY: l.y,
              origW: l.width,
              origH: l.height,
              origFontSizeCqw: l.style.fontSizeCqw ?? getDefaultFont(l),
              origPaddingCqw: l.style.paddingCqw,
              origBorderRadius: l.style.borderRadius,
              origBorderWidth: l.style.borderWidth,
            }))
        : undefined;

    dragRef.current = {
      mode,
      corner,
      layerId: targetLayer.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: targetLayer.x,
      origY: targetLayer.y,
      origW: targetLayer.width,
      origH: targetLayer.height,
      origRot: targetLayer.rotation || 0,
      origFontSizeCqw: targetLayer.style.fontSizeCqw ?? defaultFontSizeCqw,
      origPaddingCqw: targetLayer.style.paddingCqw,
      origBorderRadius: targetLayer.style.borderRadius,
      origBorderWidth: targetLayer.style.borderWidth,
      groupPeers: groupPeers && groupPeers.length > 1 ? groupPeers : undefined,
      startAngle: Math.atan2(e.clientY - cy, e.clientX - cx) * (180 / Math.PI),
      centerX: cx,
      centerY: cy,
      stageW: rect.width,
      stageH: rect.height,
      hasMoved: false,
      historyPushed: false,
    };
  };

  const handleStagePointerMove = (e: React.PointerEvent) => {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });
    }

    // 2-finger stage pinch-to-zoom + pan when no layer is selected or in Pan/Zoom mode
    const stagePinch = stagePinchRef.current;
    if (stagePinch && pointersRef.current.size >= 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].clientX - pts[0].clientX, pts[1].clientY - pts[0].clientY);
      const midX = (pts[0].clientX + pts[1].clientX) / 2;
      const midY = (pts[0].clientY + pts[1].clientY) / 2;
      const ratio = dist / Math.max(8, stagePinch.startDist);
      const nextZoom = Math.max(1, Math.min(3, Math.round(stagePinch.startZoom * ratio * 20) / 20));
      setStageZoom(nextZoom);
      setGestureHud(`Zoom ${Math.round(nextZoom * 100)}%`);
      const vp = stageViewportRef.current;
      if (vp) {
        vp.scrollLeft = stagePinch.startScrollLeft - (midX - stagePinch.startMidX);
        vp.scrollTop = stagePinch.startScrollTop - (midY - stagePinch.startMidY);
      }
      return;
    }

    // Single-finger pan when stagePanMode is active
    const panDrag = stagePanDragRef.current;
    if (panDrag && panDrag.pointerId === e.pointerId && stageViewportRef.current) {
      stageViewportRef.current.scrollLeft =
        panDrag.startScrollLeft - (e.clientX - panDrag.startClientX);
      stageViewportRef.current.scrollTop =
        panDrag.startScrollTop - (e.clientY - panDrag.startClientY);
      return;
    }

    const pinch = pinchRef.current;
    if (pinch && pointersRef.current.size >= 2) {
      const pts = Array.from(pointersRef.current.values());
      const dx = pts[1].clientX - pts[0].clientX;
      const dy = pts[1].clientY - pts[0].clientY;
      const dist = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx) * (180 / Math.PI);
      const factor = Math.max(0.25, Math.min(3.8, dist / Math.max(8, pinch.startDist)));

      const nextW = Math.max(6, Math.min(220, Math.round(pinch.origW * factor * 10) / 10));
      const nextH = Math.max(4, Math.min(220, Math.round(pinch.origH * factor * 10) / 10));
      const cxOrig = pinch.origX + pinch.origW / 2;
      const cyOrig = pinch.origY + pinch.origH / 2;
      const nextX = Math.round((cxOrig - nextW / 2) * 10) / 10;
      const nextY = Math.round((cyOrig - nextH / 2) * 10) / 10;

      let deltaAngle = angle - pinch.startAngle;
      while (deltaAngle > 180) deltaAngle -= 360;
      while (deltaAngle < -180) deltaAngle += 360;
      let nextRot = pinch.origRot + deltaAngle;
      while (nextRot > 180) nextRot -= 360;
      while (nextRot < -180) nextRot += 360;
      const snaps = [-180, -135, -90, -45, 0, 45, 90, 135, 180];
      for (const s of snaps) {
        if (Math.abs(nextRot - s) < 3.5) {
          nextRot = s;
          break;
        }
      }
      nextRot = Math.round(nextRot);

      const nextFontSize =
        typeof pinch.origFontSize === 'number'
          ? Math.max(0.8, Math.min(40, Math.round(pinch.origFontSize * factor * 100) / 100))
          : undefined;

      setGestureHud(`${nextRot}° · ${Math.round(nextW)}%`);
      updateLayer(
        pinch.layerId,
        (l) => ({
          ...l,
          x: nextX,
          y: nextY,
          width: nextW,
          height: nextH,
          rotation: nextRot,
          style:
            nextFontSize !== undefined ? { ...l.style, fontSizeCqw: nextFontSize } : l.style,
        }),
        false,
        true
      );
      return;
    }

    const drag = dragRef.current;
    if (!drag) return;

    const moveDistPx = Math.hypot(e.clientX - drag.startClientX, e.clientY - drag.startClientY);
    if (!drag.hasMoved) {
      if (moveDistPx < DRAG_DEADZONE_PX) return;
      cancelLongPressStackTimer();
      drag.hasMoved = true;
      try {
        stageRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // ignore if unsupported
      }
      setIsInteracting(true);
      setSelectedLayerId(drag.layerId);
      if (!drag.historyPushed && activeRecord) {
        pushHistorySnapshot(activeRecord.draft, true);
        drag.historyPushed = true;
      }
    }

    const dxPct = ((e.clientX - drag.startClientX) / drag.stageW) * 100;
    const dyPct = ((e.clientY - drag.startClientY) / drag.stageH) * 100;

    if (drag.mode === 'rotate') {
      const curAngle =
        Math.atan2(e.clientY - drag.centerY, e.clientX - drag.centerX) * (180 / Math.PI);
      let nextRot = drag.origRot + (curAngle - drag.startAngle);
      while (nextRot > 180) nextRot -= 360;
      while (nextRot < -180) nextRot += 360;
      const snaps = [-180, -135, -90, -45, 0, 45, 90, 135, 180];
      for (const s of snaps) {
        if (Math.abs(nextRot - s) < 4) {
          nextRot = s;
          break;
        }
      }
      nextRot = Math.round(nextRot);
      setGestureHud(`${nextRot}°`);
      updateLayer(drag.layerId, (l) => ({ ...l, rotation: nextRot }), false, true);
      return;
    }

    if (drag.mode === 'move') {
      const rawX = Math.max(-220, Math.min(220, drag.origX + dxPct));
      const rawY = Math.max(-220, Math.min(220, drag.origY + dyPct));

      let nextX = rawX;
      let nextY = rawY;
      let guides: StudioSnapGuide[] = [];

      if (activeArt) {
        const snapRes = computeMagneticSnap({
          layerId: drag.layerId,
          x: rawX,
          y: rawY,
          w: drag.origW,
          h: drag.origH,
          otherLayers: activeArt.layers,
          threshold: 2.2,
        });
        nextX = snapRes.x;
        nextY = snapRes.y;
        guides = snapRes.guides;
        if (snapRes.didSnapX || snapRes.didSnapY) {
          const snapKey = guides
            .map((g) => `${g.axis}:${Math.round(g.posPercent * 10)}`)
            .sort()
            .join('|');
          if (snapKey && snapKey !== lastSnapKeyRef.current) {
            lastSnapKeyRef.current = snapKey;
            triggerStudioHaptic('light');
          }
        } else {
          lastSnapKeyRef.current = '';
        }
      }

      setActiveGuides(guides);
      setSnapGuides({
        cx: guides.some((g) => g.axis === 'x' && g.posPercent === 50),
        cy: guides.some((g) => g.axis === 'y' && g.posPercent === 50),
        lx: guides.find((g) => g.axis === 'x' && g.origin === 'sibling')?.posPercent ?? null,
        ly: guides.find((g) => g.axis === 'y' && g.origin === 'sibling')?.posPercent ?? null,
      });
      setGestureHud(`X ${Math.round(nextX)}% · Y ${Math.round(nextY)}%`);
      if (drag.groupPeers && drag.groupPeers.length > 1) {
        const appliedDx = nextX - drag.origX;
        const appliedDy = nextY - drag.origY;
        const peerMap = new Map(drag.groupPeers.map((p) => [p.id, p]));
        updateActiveArt(
          (art) => ({
            ...art,
            layers: art.layers.map((l) => {
              const peer = peerMap.get(l.id);
              if (!peer) return l;
              return {
                ...l,
                x: Math.round(Math.max(-220, Math.min(220, peer.origX + appliedDx)) * 10) / 10,
                y: Math.round(Math.max(-220, Math.min(220, peer.origY + appliedDy)) * 10) / 10,
              };
            }),
          }),
          false,
          true
        );
      } else {
        updateLayer(
          drag.layerId,
          (l) => ({
            ...l,
            x: Math.round(nextX * 10) / 10,
            y: Math.round(nextY * 10) / 10,
          }),
          false,
          true
        );
      }
    } else {
      const corner = drag.corner ?? 'se';
      let nextX = drag.origX;
      let nextY = drag.origY;
      let nextW = drag.origW;
      let nextH = drag.origH;

      if (corner === 'se') {
        nextW = Math.max(4, Math.min(320, drag.origW + dxPct));
        nextH = Math.max(2, Math.min(320, drag.origH + dyPct));
      } else if (corner === 'sw') {
        nextW = Math.max(4, Math.min(320, drag.origW - dxPct));
        nextX = drag.origX + (drag.origW - nextW);
        nextH = Math.max(2, Math.min(320, drag.origH + dyPct));
      } else if (corner === 'ne') {
        nextW = Math.max(4, Math.min(320, drag.origW + dxPct));
        nextH = Math.max(2, Math.min(320, drag.origH - dyPct));
        nextY = drag.origY + (drag.origH - nextH);
      } else {
        nextW = Math.max(4, Math.min(320, drag.origW - dxPct));
        nextX = drag.origX + (drag.origW - nextW);
        nextH = Math.max(2, Math.min(320, drag.origH - dyPct));
        nextY = drag.origY + (drag.origH - nextH);
      }

      const scaleW = nextW / Math.max(1, drag.origW);
      const scaleH = nextH / Math.max(1, drag.origH);
      const scaleFactor = Math.sqrt(scaleW * scaleH);

      const nextFontSize =
        typeof drag.origFontSizeCqw === 'number'
          ? Math.max(0.8, Math.min(40, Math.round(drag.origFontSizeCqw * scaleFactor * 100) / 100))
          : undefined;
      const nextPadding =
        typeof drag.origPaddingCqw === 'number' && drag.origPaddingCqw > 0
          ? Math.max(0, Math.round(drag.origPaddingCqw * scaleFactor * 100) / 100)
          : undefined;
      const nextRadius =
        typeof drag.origBorderRadius === 'number' &&
        drag.origBorderRadius > 0 &&
        drag.origBorderRadius < 500
          ? Math.max(0, Math.round(drag.origBorderRadius * scaleFactor * 10) / 10)
          : undefined;
      const nextBorderW =
        typeof drag.origBorderWidth === 'number' && drag.origBorderWidth > 0
          ? Math.max(0.5, Math.min(48, Math.round(drag.origBorderWidth * scaleFactor * 10) / 10))
          : undefined;

      setGestureHud(
        nextFontSize !== undefined
          ? `${Math.round(nextW)}% × ${Math.round(nextH)}% · ${nextFontSize.toFixed(1)}`
          : `${Math.round(nextW)}% × ${Math.round(nextH)}%`
      );
      if (drag.groupPeers && drag.groupPeers.length > 1) {
        const peerMap = new Map(drag.groupPeers.map((p) => [p.id, p]));
        updateActiveArt(
          (art) => ({
            ...art,
            layers: art.layers.map((l) => {
              const peer = peerMap.get(l.id);
              if (!peer) return l;
              const px = nextX + (peer.origX - drag.origX) * scaleW;
              const py = nextY + (peer.origY - drag.origY) * scaleH;
              const pw = Math.max(2, Math.min(320, peer.origW * scaleW));
              const ph = Math.max(1.5, Math.min(320, peer.origH * scaleH));
              const pFont =
                typeof peer.origFontSizeCqw === 'number'
                  ? Math.max(0.8, Math.min(40, Math.round(peer.origFontSizeCqw * scaleFactor * 100) / 100))
                  : undefined;
              const pPad =
                typeof peer.origPaddingCqw === 'number' && peer.origPaddingCqw > 0
                  ? Math.max(0, Math.round(peer.origPaddingCqw * scaleFactor * 100) / 100)
                  : undefined;
              const pRad =
                typeof peer.origBorderRadius === 'number' &&
                peer.origBorderRadius > 0 &&
                peer.origBorderRadius < 500
                  ? Math.max(0, Math.round(peer.origBorderRadius * scaleFactor * 10) / 10)
                  : undefined;
              const pBw =
                typeof peer.origBorderWidth === 'number' && peer.origBorderWidth > 0
                  ? Math.max(0.5, Math.min(48, Math.round(peer.origBorderWidth * scaleFactor * 10) / 10))
                  : undefined;
              return {
                ...l,
                x: Math.round(px * 10) / 10,
                y: Math.round(py * 10) / 10,
                width: Math.round(pw * 10) / 10,
                height: Math.round(ph * 10) / 10,
                style:
                  pFont !== undefined || pPad !== undefined || pRad !== undefined || pBw !== undefined
                    ? {
                        ...l.style,
                        ...(pFont !== undefined ? { fontSizeCqw: pFont } : null),
                        ...(pPad !== undefined ? { paddingCqw: pPad } : null),
                        ...(pRad !== undefined ? { borderRadius: pRad } : null),
                        ...(pBw !== undefined ? { borderWidth: pBw } : null),
                      }
                    : l.style,
              };
            }),
          }),
          false,
          true
        );
      } else {
        updateLayer(
          drag.layerId,
          (l) => ({
            ...l,
            x: Math.round(nextX * 10) / 10,
            y: Math.round(nextY * 10) / 10,
            width: Math.round(nextW * 10) / 10,
            height: Math.round(nextH * 10) / 10,
            style:
              nextFontSize !== undefined ||
              nextPadding !== undefined ||
              nextRadius !== undefined ||
              nextBorderW !== undefined
                ? {
                    ...l.style,
                    ...(nextFontSize !== undefined ? { fontSizeCqw: nextFontSize } : null),
                    ...(nextPadding !== undefined ? { paddingCqw: nextPadding } : null),
                    ...(nextRadius !== undefined ? { borderRadius: nextRadius } : null),
                    ...(nextBorderW !== undefined ? { borderWidth: nextBorderW } : null),
                  }
                : l.style,
          }),
          false,
          true
        );
      }
    }
  };

  const endLayerDrag = (e?: React.PointerEvent) => {
    cancelLongPressStackTimer();
    const isCancel = e?.type === 'pointercancel';
    if (e) {
      pointersRef.current.delete(e.pointerId);
      if (stagePanDragRef.current?.pointerId === e.pointerId) {
        stagePanDragRef.current = null;
      }
    } else {
      pointersRef.current.clear();
      stagePanDragRef.current = null;
    }
    if (stagePinchRef.current && pointersRef.current.size < 2) {
      stagePinchRef.current = null;
      setIsInteracting(false);
      window.setTimeout(() => setGestureHud(null), 500);
    }
    const hadPinch = Boolean(pinchRef.current && pointersRef.current.size < 2);
    const drag = dragRef.current;
    // Always complete an active single-pointer drag/tap even if a stale pointer lingered
    const hadDrag = Boolean(drag && !pinchRef.current);
    if (hadPinch) {
      pinchRef.current = null;
    }
    if (hadDrag) {
      dragRef.current = null;
      pointersRef.current.clear();
    }

    // Clean tap (no drag beyond deadzone): keep the touched layer selected; only check fast double-tap to edit text
    if (hadDrag && drag && !drag.hasMoved && drag.mode === 'move' && e && !isCancel && activeArt) {
      const now = Date.now();
      const tapped = activeArt.layers.find((l) => l.id === drag.layerId) ?? null;
      const isPsdTextImg = Boolean(tapped && tapped.kind === 'image' && tapped.psdTextData);
      const isFastDoubleTap =
        lastTapRef.current !== null &&
        tapped !== null &&
        !tapped.locked &&
        (tapped.kind === 'text' || tapped.kind === 'badge' || isPsdTextImg) &&
        lastTapRef.current.layerId === tapped.id &&
        now - lastTapRef.current.ts < TAP_CYCLE_DOUBLE_MS;

      if (isFastDoubleTap && tapped) {
        lastTapRef.current = null;
        handleStartEditText(tapped);
      } else if (tapped) {
        setSelectedLayerId(tapped.id);
        lastTapRef.current = { layerId: tapped.id, ts: now };
      }
    }

    if (pointersRef.current.size === 0 || hadPinch) {
      lastSnapKeyRef.current = '';
      setSnapGuides({ cx: false, cy: false, lx: null, ly: null });
      setActiveGuides([]);
      setGestureHud(null);
      setIsInteracting(false);
      if ((hadPinch || (hadDrag && drag?.hasMoved)) && activeRecord) {
        commitArtRecord(activeRecord, true);
      }
    }
  };

  const handleGoHome = () => {
    flushPendingPush();
    preEditPsdSnapshotRef.current = null;
    setLayerMultiSelectMode(false);
    setMultiSelectedIds([]);
    setSelectedLayerId(null);
    setEditingLayerId(null);
    setFloatingOverflowOpen(false);
    setLayerStackPicker(null);
    setSheet(null);
    setScreenMode('home');
  };

  const handleOpenArtInEditor = (artId: string) => {
    preEditPsdSnapshotRef.current = null;
    setLayerMultiSelectMode(false);
    setMultiSelectedIds([]);
    setActiveArtId(artId);
    setSelectedLayerId(null);
    setEditingLayerId(null);
    setSheet(null);
    setScreenMode('editor');
  };

  const handleRenameArt = (artId: string, nextName: string) => {
    const target = catalog.arts.find((a) => a.id === artId);
    if (!target) return;
    const trimmed = nextName.trim();
    if (!trimmed) return;
    commitArtRecord(
      {
        ...target,
        draft: { ...target.draft, name: trimmed, updatedAt: Date.now() },
      },
      true
    );
  };

  const handleCreateBlank = (format: StudioFormat) => {
    const art = createBlankArt(format);
    const record: StudioArtRecord = {
      id: art.id,
      draft: art,
      published: null,
      publishedAt: null,
      updatedAt: Date.now(),
    };
    commitArtRecord(record, true);
    setActiveArtId(record.id);
    setSelectedLayerId(art.layers[0]?.id ?? null);
    setSheet(null);
    setScreenMode('editor');
  };

  const handleCreateFromTemplate = (templateId: string, format: StudioFormat) => {
    const def = STUDIO_TEMPLATES.find((t) => t.id === templateId);
    if (!def) return;
    const art = def.build(format);
    const record: StudioArtRecord = {
      id: art.id,
      draft: art,
      published: null,
      publishedAt: null,
      updatedAt: Date.now(),
    };
    commitArtRecord(record, true);
    setActiveArtId(record.id);
    setSelectedLayerId(art.layers[0]?.id ?? null);
    setPreviewTemplateId(null);
    setSheet(null);
    setScreenMode('editor');
  };

  const handleDuplicateArt = (rec: StudioArtRecord, openInEditor = true) => {
    const now = Date.now();
    const copyDraft: StudioArt = {
      ...JSON.parse(JSON.stringify(rec.draft)),
      id: makeId('art'),
      name: `${rec.draft.name} (cópia)`,
      createdAt: now,
      updatedAt: now,
    };
    const nextRec: StudioArtRecord = {
      id: copyDraft.id,
      draft: copyDraft,
      published: null,
      publishedAt: null,
      updatedAt: now,
    };
    commitArtRecord(nextRec, true);
    if (openInEditor) {
      setActiveArtId(nextRec.id);
      setScreenMode('editor');
    }
  };

  const handleDeleteArt = (artId: string) => {
    onOptimisticCatalog((prev) => ({
      ...prev,
      arts: prev.arts.filter((a) => a.id !== artId),
    }));
    void onSendCommand({ action: 'STUDIO_DELETE_ART', artId });
    setConfirmDeleteArtId(null);
  };

  const handleAddLayer = (kind: StudioLayerKind) => {
    if (!activeArt) return;
    const maxZ = activeArt.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
    const layer = createDefaultLayer(kind, maxZ + 1);
    updateActiveArt((art) => ({ ...art, layers: [...art.layers, layer] }), true);
    setSelectedLayerId(layer.id);
    if (kind === 'image') {
      setMediaTarget('layer');
      setSheet('media');
    } else if (kind === 'text' || kind === 'badge') {
      setSheet(null);
      setEditingLayerId(layer.id);
    } else {
      setSheet('edit');
    }
  };

  const handleAddGraphic = (graphic: StudioGraphicItem) => {
    if (!activeArt) return;
    const maxZ = activeArt.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
    const layer = createGraphicLayer(graphic.id, activeArt.format, maxZ + 1, activeArt.accentColor);
    updateActiveArt((art) => ({ ...art, layers: [...art.layers, layer] }), true);
    setSelectedLayerId(layer.id);
    setSheet(null);
  };

  const handleAddEffect = (variant: StudioFxLayerVariant) => {
    if (!activeArt) return;
    const maxZ = activeArt.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
    const layer = createEffectLayer(variant, activeArt.format, maxZ + 1);
    updateActiveArt((art) => ({ ...art, layers: [...art.layers, layer] }), true);
    setSelectedLayerId(layer.id);
    setSheet(null);
  };

  const handleGroupLayers = (layerIds: string[]) => {
    if (!activeArt) return;
    const unique = Array.from(new Set(layerIds)).filter((id) =>
      activeArt.layers.some((l) => l.id === id)
    );
    if (unique.length < 2) return;
    const idSet = new Set(unique);
    const gid = `grp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    updateActiveArt(
      (art) => ({
        ...art,
        layers: art.layers.map((l) => (idSet.has(l.id) ? { ...l, groupId: gid } : l)),
      }),
      true
    );
    setSelectedLayerId(unique[0]);
    setLayerMultiSelectMode(false);
    setMultiSelectedIds([]);
    triggerStudioHaptic('light');
    showSavedFeedback(1200);
  };

  const handleUngroupLayers = (layerIds: string[]) => {
    if (!activeArt) return;
    const targetIdSet = new Set(layerIds);
    const gids = new Set(
      activeArt.layers
        .filter((l) => targetIdSet.has(l.id) && l.groupId)
        .map((l) => l.groupId as string)
    );
    if (gids.size === 0) return;
    updateActiveArt(
      (art) => ({
        ...art,
        layers: art.layers.map((l) =>
          l.groupId && gids.has(l.groupId) ? { ...l, groupId: undefined } : l
        ),
      }),
      true
    );
    setLayerMultiSelectMode(false);
    setMultiSelectedIds([]);
    triggerStudioHaptic('light');
    showSavedFeedback(1200);
  };

  const handleDuplicateSelectedLayer = () => {
    if (!activeArt || !selectedLayer) return;
    const maxZ = activeArt.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
    if (selectedLayer.groupId) {
      const peers = activeArt.layers.filter((l) => l.groupId === selectedLayer.groupId);
      const newGid = `grp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const copies: StudioLayer[] = peers.map((src, idx) => ({
        ...JSON.parse(JSON.stringify(src)),
        id: makeId('layer'),
        name: `${src.name} (cópia)`,
        groupId: newGid,
        x: Math.min(200, src.x + 4),
        y: Math.min(200, src.y + 4),
        zIndex: maxZ + idx + 1,
      }));
      updateActiveArt((art) => ({ ...art, layers: [...art.layers, ...copies] }), true);
      if (copies[0]) setSelectedLayerId(copies[0].id);
      return;
    }
    const copy: StudioLayer = {
      ...JSON.parse(JSON.stringify(selectedLayer)),
      id: makeId('layer'),
      name: `${selectedLayer.name} (cópia)`,
      x: Math.min(200, selectedLayer.x + 4),
      y: Math.min(200, selectedLayer.y + 4),
      zIndex: maxZ + 1,
    };
    updateActiveArt((art) => ({ ...art, layers: [...art.layers, copy] }), true);
    setSelectedLayerId(copy.id);
  };

  const handleStartEditText = (layer: StudioLayer) => {
    if (layer.locked) return;
    const isPsdTextImg = layer.kind === 'image' && Boolean(layer.psdTextData);
    if (layer.kind !== 'text' && layer.kind !== 'badge' && !isPsdTextImg) return;
    if (isPsdTextImg) {
      // Save deep snapshot so Cancelar restores the exact original PSD image layer
      preEditPsdSnapshotRef.current = {
        layerId: layer.id,
        layer: JSON.parse(JSON.stringify(layer)) as StudioLayer,
      };
      updateLayer(layer.id, (l) => convertPsdImageLayerToTextLayer(l), false);
    } else {
      preEditPsdSnapshotRef.current = null;
    }
    setFloatingOverflowOpen(false);
    setSelectedLayerId(layer.id);
    setEditingLayerId(layer.id);
    triggerStudioHaptic('light');
  };

  const handleConvertPsdTextLayer = (layerId: string) => {
    const target = activeArt?.layers.find((l) => l.id === layerId);
    if (target) {
      handleStartEditText(target);
      return;
    }
    updateLayer(layerId, (l) => convertPsdImageLayerToTextLayer(l), true);
    setSelectedLayerId(layerId);
    setEditingLayerId(layerId);
    triggerStudioHaptic('light');
  };

  const handleCenterSelectedLayer = () => {
    if (!selectedLayer) return;
    updateLayer(
      selectedLayer.id,
      (l) => ({
        ...l,
        x: Math.round((50 - l.width / 2) * 10) / 10,
        y: Math.round((50 - l.height / 2) * 10) / 10,
      }),
      true
    );
    showSavedFeedback(1200);
  };

  const handleAlignLayer = (action: StudioAlignmentAction) => {
    if (!selectedLayer) return;
    triggerStudioHaptic('light');
    const pos = applyLayerAlignment(selectedLayer, action);
    updateLayer(selectedLayer.id, (l) => ({ ...l, x: pos.x, y: pos.y }), true);
    showSavedFeedback(1000);
  };

  const handleNudgeLayer = (dx: number, dy: number) => {
    if (!selectedLayer || !activeArt) return;
    if (selectedLayer.groupId) {
      const gid = selectedLayer.groupId;
      updateActiveArt(
        (art) => ({
          ...art,
          layers: art.layers.map((l) => {
            if (l.groupId !== gid || l.locked) return l;
            return {
              ...l,
              x: Math.max(-220, Math.min(220, Number((l.x + dx).toFixed(1)))),
              y: Math.max(-220, Math.min(220, Number((l.y + dy).toFixed(1)))),
            };
          }),
        }),
        true
      );
      return;
    }
    updateLayer(
      selectedLayer.id,
      (l) => {
        const nextX = Math.max(-220, Math.min(220, Number((l.x + dx).toFixed(1))));
        const nextY = Math.max(-220, Math.min(220, Number((l.y + dy).toFixed(1))));
        const cx = nextX + l.width / 2;
        const cy = nextY + l.height / 2;
        if (Math.abs(cx - 50) < 0.45 || Math.abs(cy - 50) < 0.45) {
          triggerStudioHaptic('light');
        }
        return { ...l, x: nextX, y: nextY };
      },
      true
    );
  };

  const handleScaleLayerDelta = (deltaPct: number) => {
    if (!selectedLayer) return;
    updateLayer(
      selectedLayer.id,
      (l) => {
        const factor = Math.max(0.5, 1 + deltaPct / 100);
        const nextW = Math.max(4, Math.min(320, Math.round(l.width * factor * 10) / 10));
        const nextH = Math.max(2, Math.min(320, Math.round(l.height * factor * 10) / 10));
        const effFactor = Math.sqrt((nextW / Math.max(1, l.width)) * (nextH / Math.max(1, l.height)));
        const cx = l.x + l.width / 2;
        const cy = l.y + l.height / 2;
        const nextStyle = { ...l.style };
        let styleChanged = false;
        if (typeof l.style.fontSizeCqw === 'number') {
          nextStyle.fontSizeCqw = Math.max(
            0.8,
            Math.min(40, Math.round(l.style.fontSizeCqw * effFactor * 100) / 100)
          );
          styleChanged = true;
        }
        if (typeof l.style.paddingCqw === 'number' && l.style.paddingCqw > 0) {
          nextStyle.paddingCqw = Math.max(0, Math.round(l.style.paddingCqw * effFactor * 100) / 100);
          styleChanged = true;
        }
        if (
          typeof l.style.borderRadius === 'number' &&
          l.style.borderRadius > 0 &&
          l.style.borderRadius < 500
        ) {
          nextStyle.borderRadius = Math.max(
            0,
            Math.round(l.style.borderRadius * effFactor * 10) / 10
          );
          styleChanged = true;
        }
        if (typeof l.style.borderWidth === 'number' && l.style.borderWidth > 0) {
          nextStyle.borderWidth = Math.max(
            0.5,
            Math.min(48, Math.round(l.style.borderWidth * effFactor * 10) / 10)
          );
          styleChanged = true;
        }
        return {
          ...l,
          x: Math.round((cx - nextW / 2) * 10) / 10,
          y: Math.round((cy - nextH / 2) * 10) / 10,
          width: nextW,
          height: nextH,
          style: styleChanged ? nextStyle : l.style,
        };
      },
      true
    );
  };

  const handleRotateLayerDelta = (deltaDeg: number) => {
    if (!selectedLayer) return;
    updateLayer(
      selectedLayer.id,
      (l) => ({
        ...l,
        rotation: Math.round(((l.rotation || 0) + deltaDeg) * 10) / 10,
      }),
      true
    );
  };

  const handleUploadSpeakerPhoto = async (layerId: string, file: File) => {
    try {
      let mediaId: string | null = null;
      if (standaloneMode && onLocalUploadMedia) {
        const saved = await onLocalUploadMedia(file, 'layer');
        mediaId = saved?.id ?? null;
      } else {
        const saved = await saveCustomMediaFile(file);
        mediaId = saved.id;
      }
      if (!mediaId) return;
      updateLayer(
        layerId,
        (l) => ({
          ...l,
          mediaId,
          mediaKind: 'image',
          imageMask: !l.imageMask || l.imageMask === 'none' ? 'fade-bottom' : l.imageMask,
          imageFadeStart: l.imageFadeStart ?? 44,
          imageFadeSoftness: l.imageFadeSoftness ?? 46,
          style: { ...l.style, clipMask: undefined },
        }),
        true
      );
      setSelectedLayerId(layerId);
      showSavedFeedback(1800);
    } catch {
      setUploadError('Não foi possível salvar a foto selecionada.');
    }
  };

  const handleSetClipMask = (mask: StudioClipMaskType) => {
    if (!selectedLayer) return;
    triggerStudioHaptic('light');
    updateLayer(
      selectedLayer.id,
      (l) => ({
        ...l,
        imageMask: mask,
        style: {
          ...l.style,
          clipMask: mask === 'fade-bottom' ? undefined : mask,
        },
      }),
      true
    );
    showSavedFeedback(1000);
  };

  const handleApplyDesignStyle = (
    style: StudioDesignStyle,
    opts: { mode: 'combined' | 'colors' | 'fonts'; shuffleStep: number; applyAllPages: boolean }
  ) => {
    updateActiveArt((prev) => applyDesignStyleToArt(prev, style, opts), true);
  };

  const handleApplySavedBrandKit = (scope: 'all' | 'colors' | 'fonts') => {
    const kit = loadBrandKit();
    updateActiveArt((prev) => applyBrandKitToArt(prev, kit, scope), true);
    showSavedFeedback(1600);
  };

  const handleMagicConvertInPlace = (targetFormat: StudioFormat) => {
    triggerStudioHaptic('medium');
    updateActiveArt((prev) => autoReflowArt(prev, targetFormat), true);
    showSavedFeedback(1800);
  };

  const handleMagicCreateCopies = (targetFormats: StudioFormat[]) => {
    if (!activeArt || targetFormats.length === 0) return;
    const now = Date.now();
    const created: StudioArtRecord[] = targetFormats.map((fmt, idx) => {
      const resized = magicResizeArt(activeArt, fmt, { inPlace: false });
      return {
        id: resized.id,
        draft: resized,
        published: null,
        publishedAt: null,
        updatedAt: now + idx,
      };
    });
    for (const rec of created) {
      commitArtRecord(rec, true);
    }
    if (created[0]) {
      setActiveArtId(created[0].id);
      setSelectedLayerId(created[0].draft.layers[0]?.id ?? null);
    }
    showSavedFeedback(2000);
  };

  const handleReorderLayer = (layerId: string, dir: 'up' | 'down') => {
    updateActiveArt((art) => {
      const sorted = [...art.layers].sort((a, b) => a.zIndex - b.zIndex);
      const idx = sorted.findIndex((l) => l.id === layerId);
      const target = dir === 'up' ? idx + 1 : idx - 1;
      if (idx < 0 || target < 0 || target >= sorted.length) return art;
      const [moved] = sorted.splice(idx, 1);
      sorted.splice(target, 0, moved);
      return {
        ...art,
        layers: sorted.map((l, i) => ({ ...l, zIndex: i + 1 })),
      };
    }, true);
  };

  const handleUploadFromPhone = async (file: File) => {
    setUploading(true);
    setUploadError(null);
    try {
      if (standaloneMode && onLocalUploadMedia) {
        const saved = await onLocalUploadMedia(file, mediaTarget);
        if (!saved) {
          throw new Error('Não foi possível salvar a imagem neste aparelho.');
        }
        if (mediaTarget === 'bg') {
          updateBg({ kind: 'media', mediaId: saved.id }, true);
        } else if (selectedLayerId) {
          updateLayer(
            selectedLayerId,
            (l) => ({ ...l, mediaId: saved.id, mediaKind: saved.kind }),
            true
          );
        }
        setUploadError(null);
        showSavedFeedback(2200);
        setSheet(null);
        return;
      }

      const params = new URLSearchParams({
        pin,
        fileName: file.name || 'foto-celular',
        target: mediaTarget === 'bg' ? 'background' : 'presentation',
      });
      const res = await fetch(`/api/remote/media/upload?${params.toString()}`, {
        method: 'POST',
        headers: {
          'Content-Type': file.type || 'application/octet-stream',
        },
        body: file,
      });
      if (!res.ok) {
        let message = `Falha no envio (${res.status})`;
        try {
          const err = (await res.json()) as { error?: string };
          if (err.error) message = err.error;
        } catch {
          // ignore
        }
        throw new Error(message);
      }
      const data = (await res.json()) as {
        ok?: boolean;
        item?: { id?: string; kind?: 'image' | 'video' };
      };
      if (!data.ok || !data.item?.id) {
        throw new Error('Resposta inválida ao enviar imagem.');
      }
      setUploadError(null);
      showSavedFeedback(2200);
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : standaloneMode
            ? 'Erro ao salvar imagem no aparelho'
            : 'Erro ao enviar imagem para o PC'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleImportProjectJson = async (file: File) => {
    setUploadError(null);
    setExportNotice(null);
    try {
      const existingIds = new Set(catalog.arts.map((a) => a.id));
      const { record } = await importStudioProjectFile(file, existingIds);
      if (onImportArtRecord) {
        onImportArtRecord(record);
      } else {
        commitArtRecord(record, true);
      }
      setActiveArtId(record.id);
      setSelectedLayerId(record.draft.layers[0]?.id ?? null);
      setSheet(null);
      setScreenMode('editor');
      showSavedFeedback(2200);
    } catch (err) {
      setExportNotice(
        err instanceof Error ? err.message : 'Não foi possível importar o arquivo de arte.'
      );
    }
  };

  const handleStandaloneImageExport = async (action: 'share' | 'download') => {
    if (!activeArt) return;
    setExportingImage(true);
    setExportNotice(null);
    setBatchProgress(null);
    void saveArtVersion(activeArt, {
      origin: 'export',
      label: 'Antes de exportar',
    }).catch(() => {});

    try {
      const multiPageBatch = pages.length >= 2 && exportScope === 'all';
      if (multiPageBatch) {
        const exportedSlides: Array<{
          blob: Blob;
          mimeType: 'image/png' | 'image/jpeg';
          baseName: string;
          filename: string;
        }> = [];

        for (let i = 0; i < pages.length; i++) {
          setBatchProgress({ current: i + 1, total: pages.length });
          const pageArt = buildArtForPage(activeArt, pages[i]);
          const res = await renderStudioArtExport({
            art: pageArt,
            mode: exportMode,
            scale: exportScale,
            pixConfig,
            instagramConfig,
            churchLogoId,
          });
          const num = String(i + 1).padStart(2, '0');
          const baseName = `${activeArt.name}-slide-${num}`;
          const filename = buildStudioExportFilename(
            baseName,
            activeArt.format,
            exportMode,
            exportScale,
            activeArt
          );
          exportedSlides.push({ blob: res.blob, mimeType: res.mimeType, baseName, filename });
        }

        const totalBytes = exportedSlides.reduce((acc, s) => acc + s.blob.size, 0);

        if (
          action === 'share' &&
          typeof navigator !== 'undefined' &&
          typeof navigator.share === 'function'
        ) {
          const files = exportedSlides.map(
            (s) => new File([s.blob], s.filename, { type: s.mimeType })
          );
          const canShareBatch =
            typeof navigator.canShare === 'function' ? navigator.canShare({ files }) : false;
          if (canShareBatch) {
            try {
              await navigator.share({
                files,
                title: `${activeArt.name} (${files.length} slides)`,
              });
              setExportNotice(`${files.length} slides compartilhados (${formatExportBytes(totalBytes)})!`);
              return;
            } catch (shareErr) {
              if (shareErr instanceof Error && shareErr.name === 'AbortError') {
                return;
              }
            }
          }
        }

        for (let i = 0; i < exportedSlides.length; i++) {
          const s = exportedSlides[i];
          downloadStudioExportBlob(s.blob, s.baseName, activeArt.format, exportMode, exportScale, activeArt);
          if (i < exportedSlides.length - 1) {
            await new Promise((r) => window.setTimeout(r, 240));
          }
        }
        setExportNotice(
          `${exportedSlides.length} slides salvos (${formatExportBytes(totalBytes)})!`
        );
        return;
      }

      const rendered = await renderStudioArtExport({
        art: activeArt,
        mode: exportMode,
        scale: exportScale,
        pixConfig,
        instagramConfig,
        churchLogoId,
      });
      const filename = buildStudioExportFilename(
        activeArt.name,
        activeArt.format,
        exportMode,
        exportScale,
        activeArt
      );

      if (action === 'share' && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        const file = new File([rendered.blob], filename, { type: rendered.mimeType });
        const canShareFiles =
          typeof navigator.canShare === 'function' ? navigator.canShare({ files: [file] }) : false;
        if (canShareFiles) {
          try {
            await navigator.share({
              files: [file],
              title: activeArt.name,
            });
            setExportNotice(
              `Arte compartilhada (${rendered.width}×${rendered.height} · ${formatExportBytes(rendered.blob.size)})`
            );
            return;
          } catch (shareErr) {
            if (shareErr instanceof Error && shareErr.name === 'AbortError') {
              return;
            }
          }
        }
      }

      downloadStudioExportBlob(
        rendered.blob,
        activeArt.name,
        activeArt.format,
        exportMode,
        exportScale,
        activeArt
      );
      setExportNotice(
        `Imagem salva (${rendered.width}×${rendered.height} · ${formatExportBytes(rendered.blob.size)}): ${filename}`
      );
    } catch (err) {
      setExportNotice(
        err instanceof Error ? err.message : 'Não foi possível gerar a imagem final.'
      );
    } finally {
      setExportingImage(false);
      setBatchProgress(null);
    }
  };

  const filteredArts = useMemo(() => {
    const q = galleryQuery.trim().toLowerCase();
    return catalog.arts.filter((r) => {
      if (formatFilter !== 'all' && r.draft.format !== formatFilter) return false;
      if (!q) return true;
      return (
        r.draft.name.toLowerCase().includes(q) ||
        r.draft.category.toLowerCase().includes(q)
      );
    });
  }, [catalog.arts, formatFilter, galleryQuery]);

  const collectionTemplates = useMemo(() => {
    if (templateTier === 'principal') return STUDIO_PRINCIPAL_TEMPLATES;
    if (templateTier === 'extra') return STUDIO_EXTRA_TEMPLATES;
    return STUDIO_TEMPLATES;
  }, [templateTier]);

  const filteredTemplates = useMemo(() => {
    const q = templateQuery.trim().toLowerCase();
    return collectionTemplates.filter((t) => {
      if (templateCategory !== 'all' && t.category !== templateCategory) return false;
      if (!q) return true;
      const catLabel = STUDIO_CATEGORY_LABELS[t.category]?.toLowerCase() ?? '';
      return (
        t.name.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        catLabel.includes(q) ||
        t.description.toLowerCase().includes(q)
      );
    });
  }, [collectionTemplates, templateQuery, templateCategory]);

  const previewTemplate = useMemo(
    () =>
      previewTemplateId
        ? STUDIO_TEMPLATES.find((t) => t.id === previewTemplateId) ?? null
        : null,
    [previewTemplateId]
  );

  const previewTemplateArt = useMemo(
    () => (previewTemplate ? createArtFromTemplate(previewTemplate.id, newArtFormat) : null),
    [previewTemplate, newArtFormat]
  );

  const allMediaItems = useMemo(() => {
    const pres = presentationMedia.map((m) => ({ id: m.id, name: m.name, kind: m.kind, source: 'Mídia' }));
    const custom = customMedia.map((m) => ({ id: m.id, name: m.name, kind: m.kind, source: 'Fundo' }));
    return [...pres, ...custom];
  }, [presentationMedia, customMedia]);

  const documentColors = useMemo(() => {
    if (!activeArt) return [];
    const kit = loadBrandKit();
    return extractDocumentColors(activeArt, [
      kit.primaryColor,
      kit.secondaryColor,
      kit.accentColor,
      kit.textColor,
    ]);
  }, [activeArt]);

  const activeFormatMeta = activeArt ? getStudioArtDimensions(activeArt) : STUDIO_FORMATS['16:9'];
  const stageDimensions = useMemo(() => {
    if (stageViewport.w <= 0 || stageViewport.h <= 0) return null;
    const ratio = activeFormatMeta.ratio;
    let w = stageViewport.w;
    let h = w / ratio;
    if (h > stageViewport.h) {
      h = stageViewport.h;
      w = h * ratio;
    }
    return {
      width: Math.round(w * stageZoom),
      height: Math.round(h * stageZoom),
    };
  }, [stageViewport, activeFormatMeta.ratio, stageZoom]);

  return (
    <div className="flex h-full min-h-0 flex-col bg-studio-bg text-studio-text">
      {screenMode === 'home' ? (
        <StudioHomeScreen
          variant="mobile"
          arts={catalog.arts}
          defaultFormat={newArtFormat}
          pixConfig={pixConfig}
          instagramConfig={instagramConfig}
          churchLogoId={churchLogoId}
          churchName={churchName}
          themeMode={themeMode}
          onToggleTheme={onToggleTheme}
          installActionSlot={standaloneMode ? <PWAInstallButton iconOnly showFallbackGuide /> : undefined}
          activeArtName={activeArt?.name ?? null}
          onResumeActiveArt={activeArt ? () => setScreenMode('editor') : undefined}
          onCreateBlank={handleCreateBlank}
          onOpenArt={handleOpenArtInEditor}
          onDuplicateArt={(rec) => handleDuplicateArt(rec, false)}
          onDeleteArt={handleDeleteArt}
          onRenameArt={handleRenameArt}
          onUseTemplate={(tplId, fmt) => handleCreateFromTemplate(tplId, fmt)}
          onBrowseAllTemplates={() => {
            setTemplateCategory('all');
            setTemplateQuery('');
            setSheet('templates');
          }}
          onOpenPsdImport={() => setPsdBlueprintOpen(true)}
          onImportProjectFile={standaloneMode ? (f) => void handleImportProjectJson(f) : undefined}
          onInstantiateUserTemplate={(_tpl, createdRecord) => {
            if (onImportArtRecord) {
              onImportArtRecord(createdRecord);
            } else {
              commitArtRecord(createdRecord, true);
            }
            setActiveArtId(createdRecord.id);
            setSelectedLayerId(null);
            setScreenMode('editor');
          }}
          onMoveArtToFolder={(artId, folderId) => {
            const target = catalog.arts.find((a) => a.id === artId);
            if (!target) return;
            commitArtRecord(
              { ...target, draft: { ...target.draft, folderId }, updatedAt: Date.now() },
              true
            );
          }}
          onGeneratedSeries={(records) => {
            if (records.length === 0) return;
            for (const rec of records) {
              if (onImportArtRecord) {
                onImportArtRecord(rec);
              } else {
                commitArtRecord(rec, true);
              }
            }
            setActiveArtId(records[0].id);
            setSelectedLayerId(null);
            setScreenMode('editor');
            showSavedFeedback(2200);
          }}
        />
      ) : (
        <>
      {/* Single Clean Canva-Style Top Bar (only when an art is open) */}
      {activeArt && (
        <div className="flex h-[52px] shrink-0 items-center justify-between gap-1 border-b border-studio-border bg-studio-surface/95 px-1.5 backdrop-blur-md">
          {/* Left: Home + Arts / Gallery */}
          <div className="flex min-w-0 max-w-[46%] items-center gap-0.5">
            <button
              type="button"
              onClick={handleGoHome}
              aria-label="Início"
              title="Voltar para a Tela Inicial"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-studio-text transition-colors hover:bg-studio-elevated active:scale-[0.98]"
            >
              <Home className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            </button>
            <button
              type="button"
              onClick={() => setSheet('gallery')}
              className="flex h-11 min-w-0 items-center gap-1 rounded-xl px-1.5 text-left transition-colors hover:bg-studio-elevated active:scale-[0.98]"
            >
              <span className="truncate text-xs font-bold text-studio-text">{activeArt.name}</span>
            </button>
          </div>

          {/* Center: Undo / Redo */}
          <div className="flex shrink-0 items-center">
            {savedFeedback && (
              <span
                aria-label="Salvo"
                className="mr-0.5 inline-flex items-center text-emerald-500"
              >
                <Check className="h-3.5 w-3.5" />
              </span>
            )}
            <button
              type="button"
              onClick={handleUndo}
              disabled={!historyState.canUndo}
              aria-label="Desfazer"
              title="Desfazer"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-studio-text transition-colors hover:bg-studio-elevated disabled:opacity-30"
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={!historyState.canRedo}
              aria-label="Refazer"
              title="Refazer"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-studio-text transition-colors hover:bg-studio-elevated disabled:opacity-30"
            >
              <Redo2 className="h-4 w-4" />
            </button>
          </div>

          {/* Right: Install Icon (standalone) + Single Primary Action */}
          <div className="flex shrink-0 items-center gap-1">
            {standaloneMode && <PWAInstallButton iconOnly showFallbackGuide />}
            <button
              type="button"
              onClick={() => {
                setExportNotice(null);
                setSheet('output');
              }}
              className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white whitespace-nowrap shadow-sm transition-transform active:scale-[0.97]"
            >
              {standaloneMode ? (
                <>
                  <Download className="h-3.5 w-3.5" /> Exportar
                </>
              ) : (
                <>
                  <Monitor className="h-3.5 w-3.5" /> Projetar
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Main Interactive Touch Stage (~80% of mobile viewport) */}
      <div
        ref={stageViewportRef}
        className={`relative flex min-h-0 flex-1 bg-studio-bg p-3 ${
          stageZoom > 1 ? 'overflow-auto' : 'overflow-hidden'
        }`}
        onClick={(e) => {
          // Only deselect when tapping the empty dark margin outside the canvas itself
          if (e.target !== e.currentTarget) return;
          setSelectedLayerId(null);
          setEditingLayerId(null);
          setFloatingOverflowOpen(false);
          setLayerStackPicker(null);
        }}
      >
        {gestureHud && (
          <div className="pointer-events-none fixed left-1/2 top-16 z-[60] -translate-x-1/2 rounded-xl border border-white/15 bg-black/80 px-3 py-1 text-[11px] font-bold text-white shadow-lg tabular-nums">
            {gestureHud}
          </div>
        )}

        {layerStackPicker && !sheet && activeArt && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="fixed left-1/2 top-16 z-[70] w-[min(88vw,280px)] -translate-x-1/2 rounded-2xl border border-studio-border bg-studio-surface/95 p-2.5 shadow-2xl backdrop-blur-md"
          >
            <div className="mb-1.5 flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-studio-text tabular-nums">
                Camadas neste ponto · {layerStackPicker.layerIds.length}
              </span>
              <button
                type="button"
                onClick={() => setLayerStackPicker(null)}
                aria-label="Fechar seletor de camadas"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-studio-muted hover:text-studio-text"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-52 space-y-1 overflow-y-auto">
              {layerStackPicker.layerIds.map((id) => {
                const ly = activeArt.layers.find((l) => l.id === id);
                if (!ly) return null;
                const isSel = ly.id === selectedLayerId;
                return (
                  <button
                    key={ly.id}
                    type="button"
                    onClick={() => {
                      if (ly.locked) {
                        updateLayer(ly.id, (p) => ({ ...p, locked: false }), true);
                      }
                      setSelectedLayerId(ly.id);
                      setStagePanMode(false);
                      setLayerStackPicker(null);
                      triggerStudioHaptic('light');
                    }}
                    className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3 text-left text-xs transition-colors ${
                      isSel
                        ? 'border-blue-500 bg-blue-600/15 font-semibold text-blue-500'
                        : 'border-studio-border bg-studio-bg text-studio-text hover:border-blue-500/60'
                    }`}
                  >
                    <span className="truncate">{ly.name || ly.kind}</span>
                    <span className="shrink-0 text-[11px] text-studio-muted">
                      {ly.locked
                        ? 'Destravar'
                        : ly.kind === 'image'
                          ? 'Foto'
                          : ly.kind === 'text'
                            ? 'Texto'
                            : ly.kind}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {!activeArt ? (
          /* Clean Canva-Style Welcome Screen when no art is open */
          <div className="m-auto flex w-full max-w-sm flex-col items-center gap-5 px-2 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600/12 text-blue-600 dark:text-blue-400">
              <Sparkles className="h-7 w-7" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold tracking-tight text-studio-text">
                O que vamos criar hoje?
              </h2>
              <p className="text-xs leading-relaxed text-studio-muted">
                {standaloneMode
                  ? 'Escolha um modelo pronto da igreja ou comece do zero. Tudo fica salvo offline neste aparelho.'
                  : 'Escolha um modelo pronto ou comece do zero. Tudo sincroniza direto com o computador.'}
              </p>
            </div>
            <div className="flex w-full flex-col gap-2.5">
              <button
                type="button"
                onClick={() => setSheet('templates')}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition-transform active:scale-[0.98]"
              >
                <LayoutGrid className="h-4 w-4" /> Escolher Template
              </button>
              <button
                type="button"
                onClick={() => handleCreateBlank(newArtFormat)}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-studio-border bg-studio-surface px-5 text-sm font-semibold text-studio-text transition-transform active:scale-[0.98]"
              >
                <Plus className="h-4 w-4 text-blue-500" /> Criar em Branco ({newArtFormat})
              </button>
              {standaloneMode && (
                <label className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-studio-border bg-studio-bg px-4 text-xs font-semibold text-studio-muted hover:text-studio-text">
                  <FileUp className="h-4 w-4 text-blue-500" /> Importar projeto (.lumina-art)
                  <input
                    type="file"
                    accept=".json,.lumina-art.json,application/json"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleImportProjectJson(f);
                      e.currentTarget.value = '';
                    }}
                  />
                </label>
              )}
            </div>
          </div>
        ) : (
          <div
            ref={stageRef}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={endLayerDrag}
            onPointerCancel={endLayerDrag}
            className="relative isolate m-auto shrink-0 overflow-hidden rounded-xl border border-studio-border shadow-xl"
            style={
              stageDimensions
                ? {
                    width: `${stageDimensions.width}px`,
                    height: `${stageDimensions.height}px`,
                    touchAction: stagePanMode || stageZoom <= 1 ? 'none' : 'pan-x pan-y',
                  }
                : {
                    aspectRatio: `${activeFormatMeta.width} / ${activeFormatMeta.height}`,
                    width: activeFormatMeta.ratio >= 1 ? '100%' : 'auto',
                    height: activeFormatMeta.ratio < 1 ? '100%' : 'auto',
                    touchAction: stagePanMode || stageZoom <= 1 ? 'none' : 'pan-x pan-y',
                  }
            }
          >
            <StudioArtCanvas
              art={activeArt}
              pixConfig={pixConfig}
              instagramConfig={instagramConfig}
              churchLogoId={churchLogoId}
              churchName={churchName}
              isPreview
              snapGuides={activeGuides}
              selectedLayerIds={selectedLayerId && !sheet ? [selectedLayerId] : undefined}
              editingLayerId={editingLayerId}
              onFinishInlineEdit={(layerId, nextText) => {
                preEditPsdSnapshotRef.current = null;
                updateLayer(
                  layerId,
                  (l) => ({
                    ...l,
                    text: nextText,
                    name: nextText.split('\n')[0]?.trim().slice(0, 32) || l.name,
                  }),
                  true
                );
                setEditingLayerId(null);
              }}
              onCancelInlineEdit={() => {
                const snap = preEditPsdSnapshotRef.current;
                preEditPsdSnapshotRef.current = null;
                if (snap) {
                  updateLayer(snap.layerId, () => snap.layer, false);
                }
                setEditingLayerId(null);
              }}
              renderLayerOverlay={(layer) => {
                if (!layer.visible || layer.locked) return null;
                const isSelected = layer.id === selectedLayerId;
                // Let atmospheric/full-frame PSD overlays pass taps straight through to subjects/text underneath
                if (!isSelected && isCanvasPassthroughOverlay(layer)) return null;
                const isThinText =
                  layer.height < 6 &&
                  (layer.kind === 'text' || layer.kind === 'badge' || Boolean(layer.psdTextData));
                return (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => startLayerDrag(e, layer, 'move')}
                    onPointerUp={endLayerDrag}
                    onPointerCancel={endLayerDrag}
                    className={`absolute z-10 ${
                      isThinText ? '-inset-x-1 -inset-y-1.5' : 'inset-0'
                    } ${isSelected ? '' : 'active:ring-1 active:ring-white/60'}`}
                    style={{ touchAction: 'none' }}
                  />
                );
              }}
              stageOverlay={
                <>
                  {/* Clamped selection frame + Canva floating quick-actions + reachable handles */}
                  {selectedLayer &&
                    !sheet &&
                    !layerStackPicker &&
                    selectedLayer.visible &&
                    !selectedLayer.locked &&
                    editingLayerId !== selectedLayer.id && (() => {
                      const box = getClampedLayerBoxPct(selectedLayer);
                      const handleBtnCls =
                        'pointer-events-auto absolute flex h-10 w-10 items-center justify-center rounded-full';
                      const dotCls =
                        'flex h-4 w-4 items-center justify-center rounded-full border-2 border-white bg-blue-600 shadow-lg';
                      const placeQuickBarBelow = box.top < 15;
                      const canEditText =
                        selectedLayer.kind === 'text' ||
                        selectedLayer.kind === 'badge' ||
                        Boolean(selectedLayer.psdTextData);
                      const spansFullHeight = box.top < 15 && box.bottom > 85;
                      const barCenterX = Math.max(
                        canEditText ? 34 : 20,
                        Math.min(canEditText ? 66 : 80, box.left + box.width / 2)
                      );
                      const barTopPct = spansFullHeight
                        ? 2.5
                        : placeQuickBarBelow
                          ? Math.min(89, box.bottom + 2)
                          : Math.max(2.5, box.top - 2);
                      const barTranslateY = spansFullHeight || placeQuickBarBelow ? '0%' : '-100%';
                      return (
                        <>
                          {/* Canva-style Floating Mini-Bar (canvas-clamped so it never clips off-edge) */}
                          {!isInteracting && (
                            <div
                              onPointerDown={(e) => e.stopPropagation()}
                              onClick={(e) => e.stopPropagation()}
                              style={{
                                left: `${barCenterX}%`,
                                top: `${barTopPct}%`,
                                transform: `translate(-50%, ${barTranslateY})`,
                                maxWidth: 'calc(100% - 12px)',
                                zIndex: 55,
                              }}
                              className="pointer-events-auto absolute"
                            >
                              <div className="flex items-center gap-0.5 rounded-2xl border border-studio-border bg-studio-surface/95 p-1 shadow-xl backdrop-blur-md">
                                {canEditText && (
                                  <button
                                    type="button"
                                    aria-label="Editar texto"
                                    onClick={() => handleStartEditText(selectedLayer)}
                                    className="flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-blue-500 active:scale-[0.97]"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                    <span>Editar texto</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  aria-label="Duplicar camada"
                                  onClick={handleDuplicateSelectedLayer}
                                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-studio-text transition-colors hover:bg-studio-elevated"
                                >
                                  <Copy className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  aria-label="Excluir camada"
                                  onClick={() => {
                                    const gid = selectedLayer.groupId;
                                    updateActiveArt(
                                      (art) => ({
                                        ...art,
                                        layers: art.layers.filter((l) =>
                                          gid ? l.groupId !== gid : l.id !== selectedLayer.id
                                        ),
                                      }),
                                      true
                                    );
                                    setSelectedLayerId(null);
                                  }}
                                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-rose-500 transition-colors hover:bg-rose-500/12"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  aria-label="Mais ações da camada"
                                  onClick={() => setFloatingOverflowOpen((v) => !v)}
                                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
                                    floatingOverflowOpen
                                      ? 'bg-blue-600 text-white'
                                      : 'text-studio-text hover:bg-studio-elevated'
                                  }`}
                                >
                                  <MoreHorizontal className="h-4 w-4" />
                                </button>
                              </div>

                              {floatingOverflowOpen && (
                                <div
                                  className={`absolute right-0 w-48 rounded-2xl border border-studio-border bg-studio-surface/98 p-1.5 shadow-2xl backdrop-blur-md ${
                                    barTopPct > 60 ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      handleReorderLayer(selectedLayer.id, 'up');
                                      setFloatingOverflowOpen(false);
                                    }}
                                    className="flex h-10 w-full items-center gap-2.5 rounded-xl px-2.5 text-left text-xs font-medium text-studio-text hover:bg-studio-elevated"
                                  >
                                    <ArrowUp className="h-4 w-4 text-blue-500" /> Trazer para frente
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      handleReorderLayer(selectedLayer.id, 'down');
                                      setFloatingOverflowOpen(false);
                                    }}
                                    className="flex h-10 w-full items-center gap-2.5 rounded-xl px-2.5 text-left text-xs font-medium text-studio-text hover:bg-studio-elevated"
                                  >
                                    <ArrowDown className="h-4 w-4 text-blue-500" /> Enviar para trás
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const cx = selectedLayer.x + selectedLayer.width / 2;
                                      const cy = selectedLayer.y + selectedLayer.height / 2;
                                      const stacked = getLayersAtPointPct(activeArt, cx, cy);
                                      setLayerStackPicker({
                                        layerIds:
                                          stacked.length > 0
                                            ? stacked.map((l) => l.id)
                                            : [selectedLayer.id],
                                      });
                                      setFloatingOverflowOpen(false);
                                    }}
                                    className="flex h-10 w-full items-center gap-2.5 rounded-xl px-2.5 text-left text-xs font-medium text-studio-text hover:bg-studio-elevated"
                                  >
                                    <Layers className="h-4 w-4 text-blue-500" /> Camadas neste ponto
                                  </button>
                                  {selectedLayer.groupId && selectedGroupPeers.length > 1 ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        handleUngroupLayers([selectedLayer.id]);
                                        setFloatingOverflowOpen(false);
                                      }}
                                      className="flex h-10 w-full items-center gap-2.5 rounded-xl px-2.5 text-left text-xs font-medium text-studio-text hover:bg-studio-elevated"
                                    >
                                      <Ungroup className="h-4 w-4 text-blue-500" />
                                      Desagrupar ({selectedGroupPeers.length})
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setFloatingOverflowOpen(false);
                                        setMultiSelectedIds([selectedLayer.id]);
                                        setLayerMultiSelectMode(true);
                                        setSheet('layers');
                                      }}
                                      className="flex h-10 w-full items-center gap-2.5 rounded-xl px-2.5 text-left text-xs font-medium text-studio-text hover:bg-studio-elevated"
                                    >
                                      <Group className="h-4 w-4 text-blue-500" />
                                      Agrupar com outro...
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      updateLayer(
                                        selectedLayer.id,
                                        (l) => ({ ...l, locked: true }),
                                        true
                                      );
                                      setSelectedLayerId(null);
                                      setFloatingOverflowOpen(false);
                                    }}
                                    className="flex h-10 w-full items-center gap-2.5 rounded-xl px-2.5 text-left text-xs font-medium text-studio-text hover:bg-studio-elevated"
                                  >
                                    <Lock className="h-4 w-4 text-amber-500" /> Travar camada
                                  </button>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Dashed peer outlines for other members of the same group */}
                          {selectedGroupPeers.length > 1 &&
                            selectedGroupPeers
                              .filter((peer) => peer.id !== selectedLayer.id && peer.visible)
                              .map((peer) => {
                                const pbox = getClampedLayerBoxPct(peer);
                                return (
                                  <div
                                    key={peer.id}
                                    className="pointer-events-none absolute border border-dashed border-cyan-400/85"
                                    style={{
                                      left: `${pbox.left}%`,
                                      top: `${pbox.top}%`,
                                      width: `${pbox.width}%`,
                                      height: `${pbox.height}%`,
                                      zIndex: 43,
                                    }}
                                  />
                                );
                              })}

                          <div
                            className="pointer-events-none absolute border-2 border-blue-500 shadow-[0_0_0_1px_rgba(0,0,0,0.45)]"
                            style={{
                              left: `${box.left}%`,
                              top: `${box.top}%`,
                              width: `${box.width}%`,
                              height: `${box.height}%`,
                              zIndex: 45,
                            }}
                          >

                          <button
                            type="button"
                            aria-label="Redimensionar topo esquerdo"
                            onPointerDown={(e) => startLayerDrag(e, selectedLayer, 'resize', 'nw')}
                            className={`${handleBtnCls} ${box.left < 6 ? 'left-0' : '-left-5'} ${box.top < 6 ? 'top-0' : '-top-5'}`}
                            style={{ touchAction: 'none' }}
                          >
                            <span className={dotCls} />
                          </button>
                          <button
                            type="button"
                            aria-label="Redimensionar topo direito"
                            onPointerDown={(e) => startLayerDrag(e, selectedLayer, 'resize', 'ne')}
                            className={`${handleBtnCls} ${box.right > 94 ? 'right-0' : '-right-5'} ${box.top < 6 ? 'top-0' : '-top-5'}`}
                            style={{ touchAction: 'none' }}
                          >
                            <span className={dotCls} />
                          </button>
                          <button
                            type="button"
                            aria-label="Redimensionar base esquerda"
                            onPointerDown={(e) => startLayerDrag(e, selectedLayer, 'resize', 'sw')}
                            className={`${handleBtnCls} ${box.bottom > 94 ? 'bottom-0' : '-bottom-5'} ${box.left < 6 ? 'left-0' : '-left-5'}`}
                            style={{ touchAction: 'none' }}
                          >
                            <span className={dotCls} />
                          </button>
                          <button
                            type="button"
                            aria-label="Redimensionar base direita"
                            onPointerDown={(e) => startLayerDrag(e, selectedLayer, 'resize', 'se')}
                            className={`${handleBtnCls} ${box.bottom > 94 ? 'bottom-0' : '-bottom-5'} ${box.right > 94 ? 'right-0' : '-right-5'}`}
                            style={{ touchAction: 'none' }}
                          >
                            <span className={dotCls} />
                          </button>

                          {/* Always-reachable Move + Rotate handles */}
                          <div
                            className={`pointer-events-auto absolute left-1/2 flex -translate-x-1/2 items-center gap-1.5 ${
                              box.bottom > 86 ? 'bottom-2' : '-bottom-11'
                            }`}
                          >
                            <button
                              type="button"
                              aria-label="Mover camada"
                              onPointerDown={(e) => startLayerDrag(e, selectedLayer, 'move')}
                              className="flex h-9 w-9 items-center justify-center rounded-full"
                              style={{ touchAction: 'none' }}
                            >
                              <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-blue-600 text-white shadow-lg">
                                <Move className="h-3.5 w-3.5" />
                              </span>
                            </button>
                            <button
                              type="button"
                              aria-label="Girar camada"
                              onPointerDown={(e) => startLayerDrag(e, selectedLayer, 'rotate')}
                              className="flex h-9 w-9 items-center justify-center rounded-full"
                              style={{ touchAction: 'none' }}
                            >
                              <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-blue-600 text-white shadow-lg">
                                <RotateCw className="h-3.5 w-3.5" />
                              </span>
                            </button>
                          </div>
                          </div>
                        </>
                      );
                    })()}
                  {showSafeZone && (
                    <div
                      className="pointer-events-none absolute border border-dashed border-amber-400/80 bg-amber-400/5"
                      style={{
                        top: `${activeFormatMeta.safeZone.top}%`,
                        bottom: `${activeFormatMeta.safeZone.bottom}%`,
                        left: `${activeFormatMeta.safeZone.left}%`,
                        right: `${activeFormatMeta.safeZone.right}%`,
                      }}
                    >
                      <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-amber-400/40" />
                      <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-amber-400/40" />
                    </div>
                  )}
                  {snapGuides.cx && (
                    <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-blue-400/95" />
                  )}
                  {snapGuides.cy && (
                    <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-blue-400/95" />
                  )}
                  {snapGuides.lx !== null && (
                    <div
                      className="pointer-events-none absolute inset-y-0 w-px bg-cyan-400/90"
                      style={{ left: `${snapGuides.lx}%` }}
                    />
                  )}
                  {snapGuides.ly !== null && (
                    <div
                      className="pointer-events-none absolute inset-x-0 h-px bg-cyan-400/90"
                      style={{ top: `${snapGuides.ly}%` }}
                    />
                  )}
                </>
              }
            />
          </div>
        )}

        {/* Conditional Floating Helpers (only shown when multi-slide or zoomed) */}
        {activeArt && pages.length > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setSheet('formatPages');
            }}
            className="absolute bottom-3 left-3 z-20 flex h-9 items-center gap-1.5 rounded-xl border border-studio-border bg-studio-surface/90 px-3 text-xs font-semibold text-studio-text shadow-md backdrop-blur-md tabular-nums"
          >
            Slide {activePageIndex + 1}/{pages.length}
          </button>
        )}

        {activeArt && (stageZoom > 1 || stagePanMode) && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setStageZoom(1);
              setStagePanMode(false);
            }}
            className="absolute bottom-3 right-3 z-20 flex h-9 items-center gap-1.5 rounded-xl border border-blue-500/50 bg-studio-surface/92 px-3 text-xs font-semibold text-blue-500 shadow-md backdrop-blur-md tabular-nums"
          >
            <Hand className="h-3.5 w-3.5" /> {Math.round(stageZoom * 100)}% · Reset
          </button>
        )}
      </div>

      {/* Single Smart Canva-Style Morphing Bottom Dock (replaces 2 stacked bars!) */}
      {activeArt && (
        <div className="shrink-0 border-t border-studio-border bg-studio-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md">
          {selectedLayer ? (
            /* EXPANDABLE INLINE EDITOR WORKBENCH (rich horizontal bar + balanced inline panel) */
            <MobileInlineEditorWorkbench
              art={activeArt}
              selectedLayer={selectedLayer}
              activeTab={inlineTab}
              onChangeTab={(next) => {
                setInlineTab(next);
                if (next !== 'effects') setInlineShowAllEffects(false);
              }}
              onCloseSelection={() => {
                setSelectedLayerId(null);
                setEditingLayerId(null);
                setFloatingOverflowOpen(false);
                setInlineTab(null);
                setInlineShowAllEffects(false);
              }}
              onSelectLayer={(layerId) => {
                setSelectedLayerId(layerId);
                setEditingLayerId(null);
                setFloatingOverflowOpen(false);
              }}
              onUpdateLayer={(layerId, updater, commit) =>
                updateLayer(layerId, updater, Boolean(commit))
              }
              onEnsureEditableText={(layerId) => {
                updateLayer(layerId, (l) => convertPsdImageLayerToTextLayer(l), true);
              }}
              onRestorePsdVisual={(layerId) => {
                updateLayer(layerId, (l) => restorePsdLayerToOriginalImage(l), true);
                setEditingLayerId(null);
                triggerStudioHaptic('light');
                showSavedFeedback(1400);
              }}
              onRestorePsdStyle={(layerId) => {
                updateLayer(layerId, (l) => restorePsdLayerStyle(l), true);
                triggerStudioHaptic('light');
                showSavedFeedback(1200);
              }}
              onDuplicateLayer={(layerId) => {
                if (selectedLayer.id === layerId) {
                  handleDuplicateSelectedLayer();
                } else {
                  const target = activeArt.layers.find((l) => l.id === layerId);
                  if (!target) return;
                  const maxZ = activeArt.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
                  const copy: StudioLayer = {
                    ...JSON.parse(JSON.stringify(target)),
                    id: makeId('layer'),
                    name: `${target.name} (cópia)`,
                    x: Math.min(200, target.x + 4),
                    y: Math.min(200, target.y + 4),
                    zIndex: maxZ + 1,
                  };
                  updateActiveArt((art) => ({ ...art, layers: [...art.layers, copy] }), true);
                  setSelectedLayerId(copy.id);
                }
              }}
              onDeleteLayer={(layerId) => {
                updateActiveArt(
                  (art) => ({ ...art, layers: art.layers.filter((l) => l.id !== layerId) }),
                  true
                );
                if (selectedLayerId === layerId) {
                  setSelectedLayerId(null);
                  setEditingLayerId(null);
                  setInlineTab(null);
                }
              }}
              onReorderLayer={(layerId, dir) => handleReorderLayer(layerId, dir)}
              onMoveLayerExtreme={(layerId, target) => {
                updateActiveArt((art) => {
                  const sorted = [...art.layers].sort((a, b) => a.zIndex - b.zIndex);
                  const idx = sorted.findIndex((l) => l.id === layerId);
                  if (idx < 0) return art;
                  const [moved] = sorted.splice(idx, 1);
                  if (target === 'front') sorted.push(moved);
                  else sorted.unshift(moved);
                  return {
                    ...art,
                    layers: sorted.map((l, i) => ({ ...l, zIndex: i + 1 })),
                  };
                }, true);
                triggerStudioHaptic('light');
              }}
              onAlignLayer={(_layerId, action) => handleAlignLayer(action)}
              onNudgeLayer={(_layerId, dx, dy) => handleNudgeLayer(dx, dy)}
              onScaleDelta={handleScaleLayerDelta}
              onRotateDelta={handleRotateLayerDelta}
              onResetRotation={() =>
                updateLayer(selectedLayer.id, (l) => ({ ...l, rotation: 0 }), true)
              }
              onSetClipMask={handleSetClipMask}
              onOpenFullFontPicker={() => {
                if (selectedLayer.psdTextData && selectedLayer.kind === 'image') {
                  updateLayer(
                    selectedLayer.id,
                    (l) => convertPsdImageLayerToTextLayer(l),
                    true
                  );
                }
                setSheet('font');
              }}
              onOpenSpeakerSwap={() => setSheet('speaker')}
              onOpenMediaForLayer={() => {
                setMediaTarget('layer');
                setSheet('media');
              }}
              onOpenCutoutBrush={() => setCutoutBrushLayerId(selectedLayer.id)}
              colorTarget={colorTarget}
              onChangeColorTarget={setColorTarget}
              onOpenLayerStackPicker={() => {
                const cx = selectedLayer.x + selectedLayer.width / 2;
                const cy = selectedLayer.y + selectedLayer.height / 2;
                const stacked = getLayersAtPointPct(activeArt, cx, cy);
                setLayerStackPicker({
                  layerIds:
                    stacked.length > 0 ? stacked.map((l) => l.id) : [selectedLayer.id],
                });
              }}
              showAllEffects={inlineShowAllEffects}
              onToggleShowAllEffects={setInlineShowAllEffects}
              documentColors={documentColors}
            />
          ) : (
            /* MAIN CANVAS DOCK (Canva-style 5 destinations with elevated center +) */
            <div className="grid h-16 grid-cols-5 items-center px-1.5">
              <button
                type="button"
                onClick={() => setSheet(sheet === 'quick' ? null : 'quick')}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium transition-colors ${
                  sheet === 'quick' ? 'text-blue-600 dark:text-blue-400' : 'text-studio-muted'
                }`}
              >
                <Pencil className="h-[18px] w-[18px]" />
                <span className="whitespace-nowrap">Rápido</span>
              </button>

              <button
                type="button"
                {...newBtnLongPress.handlers}
                onClick={() => {
                  if (newBtnLongPress.shouldSuppressClick()) return;
                  setSheet(sheet === 'templates' ? null : 'templates');
                }}
                className={`relative flex min-h-[48px] flex-col items-center justify-center gap-1 overflow-hidden rounded-xl text-[11px] font-medium transition-colors select-none ${
                  sheet === 'templates' ? 'text-blue-600 dark:text-blue-400' : 'text-studio-muted'
                }`}
              >
                <LayoutGrid className="h-[18px] w-[18px]" />
                <span className="whitespace-nowrap">Modelos</span>
                {newBtnLongPress.holdProgress > 0 && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-0 left-0 h-[3px] bg-blue-500"
                    style={{ width: `${Math.round(newBtnLongPress.holdProgress * 100)}%` }}
                  />
                )}
              </button>

              <div className="flex items-center justify-center">
                <button
                  type="button"
                  aria-label="Adicionar elemento, texto, foto ou fundo"
                  onClick={() => setSheet(sheet === 'add' ? null : 'add')}
                  className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/25 transition-transform active:scale-95"
                >
                  <Plus className="h-6 w-6" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setSheet(sheet === 'layers' ? null : 'layers')}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium transition-colors ${
                  sheet === 'layers' ? 'text-blue-600 dark:text-blue-400' : 'text-studio-muted'
                }`}
              >
                <Layers className="h-[18px] w-[18px]" />
                <span className="whitespace-nowrap">Camadas</span>
              </button>

              <button
                type="button"
                onClick={() => setSheet(sheet === 'more' ? null : 'more')}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium transition-colors ${
                  sheet === 'more' ? 'text-blue-600 dark:text-blue-400' : 'text-studio-muted'
                }`}
              >
                <MoreHorizontal className="h-[18px] w-[18px]" />
                <span className="whitespace-nowrap">Mais</span>
              </button>
            </div>
          )}
        </div>
      )}
        </>
      )}

      {/* Bottom Sheet Overlay (Canva-style rounded-t-3xl + drag handle) */}
      {sheet && (
        <div className="fixed inset-0 z-[90] flex flex-col justify-end bg-black/55 backdrop-blur-[1px]">
          <button
            type="button"
            className="flex-1"
            aria-label="Fechar painel"
            onClick={() => setSheet(null)}
          />
          <div className="flex max-h-[82dvh] flex-col rounded-t-3xl border-t border-studio-border bg-studio-surface shadow-2xl">
            <div className="flex shrink-0 justify-center pt-2.5 pb-0.5">
              <span aria-hidden="true" className="h-1.5 w-10 rounded-full bg-studio-border" />
            </div>
            <div className="flex h-11 shrink-0 items-center justify-between border-b border-studio-border px-4">
              <h3 className="truncate text-sm font-bold text-studio-text">
                {sheet === 'quick' && 'Edição Rápida'}
                {sheet === 'speaker' && 'Trocar Preletor'}
                {sheet === 'add' && 'Adicionar na Arte'}
                {sheet === 'position' && (selectedLayer ? `Posição · ${selectedLayer.name}` : 'Posição')}
                {sheet === 'cutout' && 'Remover fundo e Degradê'}
                {sheet === 'formatPages' && 'Formato e Páginas'}
                {sheet === 'more' && 'Mais Opções'}
                {sheet === 'gallery' && (standaloneMode ? 'Minhas Artes' : 'Artes do PC')}
                {sheet === 'templates' && 'Escolher Modelo'}
                {sheet === 'layers' && 'Camadas'}
                {sheet === 'edit' && (selectedLayer ? `Ajustes · ${selectedLayer.name}` : 'Propriedades')}
                {sheet === 'styles' && 'Estilos 1-Toque'}
                {sheet === 'elements' && 'Biblioteca de Elementos'}
                {sheet === 'font' && 'Escolher Fonte'}
                {sheet === 'color' && 'Cores e Degradê'}
                {sheet === 'effects' &&
                  (selectedLayer?.kind === 'image'
                    ? 'Filtros e Luz'
                    : selectedLayer?.kind === 'effect'
                      ? 'Flares e Mescla'
                      : 'Efeitos de Texto')}
                {sheet === 'bgfx' && 'Fundo e Atmosfera'}
                {sheet === 'versions' && 'Histórico de Versões'}
                {sheet === 'media' &&
                  (mediaTarget === 'layer'
                    ? 'Escolher Foto'
                    : standaloneMode
                      ? 'Fundo e Fotos'
                      : 'Fundo e Fotos do PC')}
                {sheet === 'playlists' && 'Loops 16:9'}
                {sheet === 'brand' && 'Dados da Igreja'}
                {sheet === 'output' && (standaloneMode ? 'Exportar e Compartilhar' : 'Publicar e Projetar')}
              </h3>
              <button
                type="button"
                onClick={() => setSheet(null)}
                aria-label="Fechar"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-studio-muted hover:bg-studio-elevated"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-4 pb-8">
              {/* QUICK FLYER EDIT SHEET */}
              {sheet === 'quick' && activeArt && (
                <StudioQuickFlyerForm
                  art={activeArt}
                  churchName={churchName}
                  onUpdateArt={(updater) => updateActiveArt(updater, true)}
                  onUpdateLayer={(layerId, updater) => updateLayer(layerId, updater, true)}
                  onSelectLayer={(layerId) => setSelectedLayerId(layerId)}
                  onOpenSpeakerSwap={(layerId) => {
                    setSelectedLayerId(layerId);
                    setSheet('speaker');
                  }}
                  variant="mobile"
                />
              )}

              {/* SPEAKER SWAP + CUTOUT + BOTTOM FADE SHEET */}
              {sheet === 'speaker' && activeArt && (
                <StudioSpeakerSwapPanel
                  art={activeArt}
                  selectedLayerId={selectedLayerId}
                  onSelectLayer={(layerId) => setSelectedLayerId(layerId)}
                  onUpdateLayer={(layerId, updater) => updateLayer(layerId, updater, true)}
                  onUploadSpeakerPhoto={handleUploadSpeakerPhoto}
                  availableImages={customMedia.map((m) => ({
                    id: m.id,
                    name: m.name,
                    kind: m.kind,
                  }))}
                  variant="mobile"
                />
              )}

              {/* UNIFIED CANVA ADD (+) SHEET */}
              {sheet === 'add' && activeArt && (
                <MobileAddSheetContent
                  onAddLayer={handleAddLayer}
                  onOpenSpeakerSwap={() => setSheet('speaker')}
                  onOpenMediaForLayer={() => {
                    setMediaTarget('layer');
                    setSheet('media');
                  }}
                  onOpenMediaForBg={() => {
                    setMediaTarget('bg');
                    setSheet('media');
                  }}
                  onOpenElements={() => setSheet('elements')}
                  onOpenBgFx={() => setSheet('bgfx')}
                  onOpenQuickEdit={() => setSheet('quick')}
                />
              )}

              {/* UNIFIED POSITION SHEET (Align + Order + Precision Nudge D-Pad) */}
              {sheet === 'position' && activeArt && selectedLayer && (
                <MobilePositionSheetContent
                  layer={selectedLayer}
                  onAlign={handleAlignLayer}
                  onReorder={(dir) => handleReorderLayer(selectedLayer.id, dir)}
                  onOpenStackPicker={() => {
                    const cx = selectedLayer.x + selectedLayer.width / 2;
                    const cy = selectedLayer.y + selectedLayer.height / 2;
                    const stacked = getLayersAtPointPct(activeArt, cx, cy);
                    setLayerStackPicker({
                      layerIds:
                        stacked.length > 0 ? stacked.map((l) => l.id) : [selectedLayer.id],
                    });
                    setSheet(null);
                  }}
                  onToggleLock={() => {
                    const nextLocked = !selectedLayer.locked;
                    updateLayer(selectedLayer.id, (l) => ({ ...l, locked: nextLocked }), true);
                    if (nextLocked) {
                      setSelectedLayerId(null);
                      setSheet(null);
                    }
                  }}
                  onNudge={handleNudgeLayer}
                  onScaleDelta={handleScaleLayerDelta}
                  onRotateDelta={handleRotateLayerDelta}
                  onResetRotation={() =>
                    updateLayer(selectedLayer.id, (l) => ({ ...l, rotation: 0 }), true)
                  }
                />
              )}

              {/* STREAMLINED CUTOUT & BOTTOM FADE SHEET */}
              {sheet === 'cutout' && selectedLayer && selectedLayer.kind === 'image' && (
                <MobileCutoutMaskSheetContent
                  layer={selectedLayer}
                  onUpdateLayer={(updater) => updateLayer(selectedLayer.id, updater, true)}
                  onSetClipMask={handleSetClipMask}
                  onOpenSpeakerSwap={() => setSheet('speaker')}
                  onOpenCutoutBrush={() => {
                    setSheet(null);
                    setCutoutBrushLayerId(selectedLayer.id);
                  }}
                />
              )}

              {/* UNIFIED FORMAT & PAGES SHEET */}
              {sheet === 'formatPages' && activeArt && (
                <MobileFormatPagesSheetContent
                  art={activeArt}
                  pages={pages}
                  activePageId={activePageId}
                  showSafeZone={showSafeZone}
                  onConvertFormat={(fmt) => {
                    handleMagicConvertInPlace(fmt);
                  }}
                  onOpenMagicResize={() => {
                    setSheet(null);
                    setMagicResizeOpen(true);
                  }}
                  onToggleSafeZone={() => setShowSafeZone((v) => !v)}
                  onSelectPage={(pageId) => {
                    setEditingLayerId(null);
                    setSelectedLayerId(null);
                    updateActiveArt((art) => selectArtPage(art, pageId), true);
                  }}
                  onAddPage={() => updateActiveArt((art) => addArtPage(art), true)}
                  onDuplicatePage={() => {
                    if (activePageId) {
                      updateActiveArt((art) => duplicateArtPage(art, activePageId), true);
                    }
                  }}
                  onDeletePage={() => {
                    if (activePageId && pages.length > 1) {
                      updateActiveArt((art) => deleteArtPage(art, activePageId), true);
                    }
                  }}
                />
              )}

              {/* UNIFIED MORE SHEET */}
              {sheet === 'more' && activeArt && (
                <MobileMoreSheetContent
                  artFormatLabel={
                    'isCustom' in activeFormatMeta && activeFormatMeta.isCustom
                      ? `${activeFormatMeta.width}×${activeFormatMeta.height}`
                      : activeArt.format
                  }
                  pagesCount={pages.length}
                  stageZoom={stageZoom}
                  stagePanMode={stagePanMode}
                  showSafeZone={showSafeZone}
                  standaloneMode={standaloneMode}
                  themeMode={themeMode}
                  onToggleTheme={onToggleTheme}
                  installActionSlot={installActionSlot}
                  onOpenFormatPages={() => setSheet('formatPages')}
                  onOpenSpeakerSwap={() => setSheet('speaker')}
                  onOpenBrand={() => setSheet('brand')}
                  onOpenStyles={() => setSheet('styles')}
                  onOpenBgFx={() => setSheet('bgfx')}
                  onToggleStagePan={() => {
                    setStagePanMode((v) => !v);
                    if (!stagePanMode && stageZoom === 1) {
                      setStageZoom(1.5);
                    }
                    setSheet(null);
                  }}
                  onToggleSafeZone={() => {
                    setShowSafeZone((v) => !v);
                    setSheet(null);
                  }}
                  onOpenMagicResize={() => {
                    setSheet(null);
                    setMagicResizeOpen(true);
                  }}
                  onOpenVersions={() => setSheet('versions')}
                  onOpenSeries={() => {
                    setSheet(null);
                    setSeriesModalOpen(true);
                  }}
                  onSaveAsTemplate={() => {
                    if (!activeArt) return;
                    const tpl = createUserTemplateFromArt(
                      activeArt,
                      activeArt.name,
                      activeArt.category
                    );
                    const existing = loadUserTemplates();
                    saveUserTemplates([tpl, ...existing]);
                    setSheet(null);
                    showSavedFeedback(2000);
                  }}
                  onOpenPlaylists={() => setSheet('playlists')}
                />
              )}

              {/* VERSIONS HISTORY SHEET (100% offline IndexedDB) */}
              {sheet === 'versions' && activeArt && (
                <StudioVersionHistoryPanel
                  art={activeArt}
                  variant="mobile"
                  onRestoreArt={(restored) => {
                    updateActiveArt(() => restored, true);
                    showSavedFeedback(2000);
                  }}
                />
              )}

              {/* GALLERY SHEET */}
              {sheet === 'gallery' && (
                <div className="space-y-3">
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-studio-muted" />
                      <input
                        value={galleryQuery}
                        onChange={(e) => setGalleryQuery(e.target.value)}
                        placeholder="Buscar arte..."
                        className="h-11 w-full rounded-xl border border-studio-border bg-studio-bg pl-9 pr-3 text-sm text-studio-text focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    {standaloneMode && (
                      <label
                        title="Importar arte (.lumina-art.json)"
                        className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-studio-border bg-studio-bg text-studio-text"
                      >
                        <FileUp className="h-4 w-4 text-blue-500" />
                        <input
                          type="file"
                          accept=".json,.lumina-art.json,application/json"
                          className="sr-only"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void handleImportProjectJson(f);
                            e.currentTarget.value = '';
                          }}
                        />
                      </label>
                    )}
                    <button
                      type="button"
                      {...newBtnLongPress.handlers}
                      onClick={() => {
                        if (newBtnLongPress.shouldSuppressClick()) return;
                        setSheet('templates');
                      }}
                      className="relative flex h-11 shrink-0 items-center gap-1.5 overflow-hidden rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white select-none"
                    >
                      <Plus className="h-4 w-4" /> Nova
                      {newBtnLongPress.holdProgress > 0 && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute left-0 bottom-0 h-[3px] bg-white/80"
                          style={{ width: `${Math.round(newBtnLongPress.holdProgress * 100)}%` }}
                        />
                      )}
                    </button>
                  </div>
                  <div className="flex gap-1.5 overflow-x-auto">
                    {(['all', ...STUDIO_FORMAT_ORDER] as const).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setFormatFilter(fmt)}
                        className={`h-8 shrink-0 rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                          formatFilter === fmt
                            ? 'bg-blue-600 text-white'
                            : 'border border-studio-border bg-studio-bg text-studio-muted'
                        }`}
                      >
                        {fmt === 'all' ? 'Todos' : fmt}
                      </button>
                    ))}
                  </div>
                  <div className="space-y-2">
                    {filteredArts.map((rec) => {
                      const isCurrent = rec.id === activeRecord?.id;
                      const isPub = Boolean(rec.published);
                      const fmtMeta = getStudioArtDimensions(rec.draft);
                      return (
                        <div
                          key={rec.id}
                          className={`flex items-center justify-between gap-2.5 rounded-xl border p-2.5 ${
                            isCurrent
                              ? 'border-blue-500/60 bg-blue-600/8'
                              : 'border-studio-border bg-studio-bg'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setActiveArtId(rec.id);
                              setSelectedLayerId(null);
                              setSheet(null);
                            }}
                            className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                          >
                            <div className="w-14 shrink-0 overflow-hidden rounded-lg border border-studio-border bg-black">
                              <div
                                className="relative w-full"
                                style={{ aspectRatio: `${fmtMeta.width} / ${fmtMeta.height}` }}
                              >
                                <div className="pointer-events-none absolute inset-0">
                                  <StudioArtCanvas
                                    art={rec.draft}
                                    pixConfig={pixConfig}
                                    instagramConfig={instagramConfig}
                                    churchLogoId={churchLogoId}
                                    churchName={churchName}
                                    isPreview
                                    disableAnimations
                                  />
                                </div>
                              </div>
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-sm font-semibold text-studio-text">
                                {rec.draft.name}
                              </div>
                              <div className="truncate text-xs text-studio-muted">
                                {fmtMeta.isCustom ? fmtMeta.shortLabel : rec.draft.format} · {rec.draft.layers.length} camadas
                                {isPub ? ' · Publicada' : ' · Rascunho'}
                              </div>
                            </div>
                          </button>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDuplicateArt(rec)}
                              className="flex h-11 w-11 items-center justify-center rounded-lg border border-studio-border bg-studio-surface"
                              aria-label="Duplicar arte"
                            >
                              <Copy className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteArtId(rec.id)}
                              className="flex h-11 w-11 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-500"
                              aria-label="Excluir arte"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                    {filteredArts.length === 0 && (
                      <p className="py-6 text-center text-xs text-studio-muted">
                        Nenhuma arte encontrada.
                      </p>
                    )}
                  </div>
                  {confirmDeleteArtId && (
                    <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 space-y-2">
                      <p className="text-xs font-semibold text-rose-600 dark:text-rose-300">
                        {standaloneMode
                          ? 'Excluir esta arte permanentemente deste aparelho?'
                          : 'Excluir esta arte permanentemente do PC?'}
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteArtId(null)}
                          className="h-11 flex-1 rounded-lg border border-studio-border bg-studio-surface text-xs font-semibold"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteArt(confirmDeleteArtId)}
                          className="h-11 flex-1 rounded-lg bg-rose-600 text-xs font-semibold text-white"
                        >
                          Excluir
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TEMPLATES SHEET */}
              {sheet === 'templates' && (
                <div className="space-y-3.5">
                  <div className="space-y-1.5">
                    <span className="text-xs font-semibold text-studio-muted">Formato do modelo</span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {STUDIO_FORMAT_ORDER.map((fmt) => (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => setNewArtFormat(fmt)}
                          className={`h-11 rounded-xl border text-xs font-bold ${
                            newArtFormat === fmt
                              ? 'border-blue-500 bg-blue-600 text-white'
                              : 'border-studio-border bg-studio-bg text-studio-body'
                          }`}
                        >
                          {fmt}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    {...newBtnLongPress.handlers}
                    onClick={() => {
                      if (newBtnLongPress.shouldSuppressClick()) return;
                      handleCreateBlank(newArtFormat);
                    }}
                    className="relative flex h-11 w-full items-center justify-center gap-2 overflow-hidden rounded-xl border border-blue-500/50 bg-blue-600/10 text-sm font-semibold text-blue-600 dark:text-blue-400 select-none"
                  >
                    <Plus className="h-4 w-4" /> Criar arte em branco ({newArtFormat})
                    {newBtnLongPress.holdProgress > 0 && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute left-0 bottom-0 h-[3px] bg-blue-500"
                        style={{ width: `${Math.round(newBtnLongPress.holdProgress * 100)}%` }}
                      />
                    )}
                  </button>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-studio-muted" />
                    <input
                      value={templateQuery}
                      onChange={(e) => {
                        setTemplateQuery(e.target.value);
                        setTemplateVisibleCount(24);
                      }}
                      placeholder={`Buscar ${STUDIO_TEMPLATES.length} modelos (culto, pix, aviso...)`}
                      className="h-11 w-full rounded-xl border border-studio-border bg-studio-bg pl-9 pr-3 text-sm text-studio-text focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-1 rounded-xl border border-studio-border bg-studio-bg p-1">
                    {(
                      [
                        { id: 'principal', label: `Principais (${STUDIO_PRINCIPAL_TEMPLATES.length})` },
                        { id: 'extra', label: `Extras (${STUDIO_EXTRA_TEMPLATES.length})` },
                        { id: 'all', label: `Todos (${STUDIO_TEMPLATES.length})` },
                      ] as const
                    ).map((tierBtn) => {
                      const isSecretAnchor = tierBtn.id === 'all';
                      return (
                        <button
                          key={tierBtn.id}
                          type="button"
                          {...(isSecretAnchor ? todosTierLongPress.handlers : {})}
                          onClick={() => {
                            if (isSecretAnchor && todosTierLongPress.shouldSuppressClick()) return;
                            if (isSecretAnchor) {
                              templateRemoval.registerSecretTap();
                            }
                            setTemplateTier(tierBtn.id);
                            setTemplateVisibleCount(24);
                          }}
                          className={`relative overflow-hidden h-9 rounded-lg px-2 text-xs font-semibold whitespace-nowrap tabular-nums transition-colors select-none ${
                            templateTier === tierBtn.id
                              ? 'bg-blue-600 text-white'
                              : 'text-studio-muted hover:text-studio-text'
                          }`}
                        >
                          {tierBtn.label}
                          {isSecretAnchor && todosTierLongPress.holdProgress > 0 && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute left-0 bottom-0 h-[2px] bg-rose-400"
                              style={{ width: `${Math.round(todosTierLongPress.holdProgress * 100)}%` }}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {templateRemoval.curationActive && (
                    <TemplateRemovalBar
                      compact
                      selectedCount={templateRemoval.selectedCount}
                      visibleCount={filteredTemplates.slice(0, templateVisibleCount).length}
                      exporting={templateRemoval.exporting}
                      statusMessage={templateRemoval.statusMessage}
                      onSelectVisible={() =>
                        templateRemoval.selectVisible(
                          filteredTemplates.slice(0, templateVisibleCount).map((t) => t.id)
                        )
                      }
                      onClear={templateRemoval.clearSelection}
                      onExit={templateRemoval.exitCuration}
                      onExportPdf={templateRemoval.generatePdfReport}
                    />
                  )}
                  {templateTier !== 'extra' && <OfflineTemplatesStatusRow />}
                  {(templateTier === 'extra' || templateTier === 'all') && (
                    <ExtraTemplatesOfflineRow
                      filteredExtraSlugs={filteredTemplates
                        .filter((t) => t.tier === 'extra' && t.packSlug)
                        .map((t) => t.packSlug as string)}
                      filterLabel={
                        templateCategory !== 'all'
                          ? STUDIO_CATEGORY_LABELS[templateCategory]
                          : undefined
                      }
                    />
                  )}
                  <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setTemplateCategory('all');
                        setTemplateVisibleCount(24);
                      }}
                      className={`h-11 shrink-0 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap tabular-nums ${
                        templateCategory === 'all'
                          ? 'bg-blue-600 text-white'
                          : 'border border-studio-border bg-studio-bg text-studio-muted'
                      }`}
                    >
                      Todos ({collectionTemplates.length})
                    </button>
                    {(
                      [
                        'contagem',
                        ...(Object.keys(STUDIO_CATEGORY_LABELS) as StudioArtCategory[]).filter(
                          (c) => c !== 'contagem'
                        ),
                      ] as StudioArtCategory[]
                    )
                      .map((cat) => ({
                        cat,
                        count: collectionTemplates.filter((t) => t.category === cat).length,
                      }))
                      .filter((x) => x.count > 0)
                      .map(({ cat, count }) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            setTemplateCategory(cat);
                            setTemplateVisibleCount(24);
                          }}
                          className={`h-11 shrink-0 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap tabular-nums ${
                            templateCategory === cat
                              ? 'bg-blue-600 text-white'
                              : 'border border-studio-border bg-studio-bg text-studio-muted'
                          }`}
                        >
                          {STUDIO_CATEGORY_LABELS[cat]} ({count})
                        </button>
                      ))}
                  </div>
                  <div
                    className={
                      getStudioFormatMeta(newArtFormat).galleryTwoCol
                        ? 'grid grid-cols-2 gap-2.5'
                        : 'grid grid-cols-1 gap-3'
                    }
                  >
                    {filteredTemplates.slice(0, templateVisibleCount).map((tpl) => {
                      const isExtra = tpl.tier === 'extra';
                      const extraReady = Boolean(tpl.packSlug && extraCachedSlugs.has(tpl.packSlug));
                      const isMarkedForRemoval =
                        templateRemoval.curationActive && templateRemoval.selectedIds.has(tpl.id);
                      return (
                      <div
                        key={tpl.id}
                        className={`relative flex flex-col overflow-hidden rounded-xl border bg-studio-bg transition-all ${
                          isMarkedForRemoval
                            ? 'border-rose-500 ring-2 ring-rose-500/80 bg-rose-950/20'
                            : 'border-studio-border'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (templateRemoval.curationActive) {
                              templateRemoval.toggleSelected(tpl.id);
                              return;
                            }
                            handleCreateFromTemplate(tpl.id, newArtFormat);
                          }}
                          className="flex w-full flex-col text-left"
                        >
                          <div className="relative w-full">
                            <StudioTemplateThumbnail
                              templateId={tpl.id}
                              format={newArtFormat}
                              fallbackBgCss={tpl.previewBgCss}
                              pixConfig={pixConfig}
                              instagramConfig={instagramConfig}
                              churchLogoId={churchLogoId}
                              churchName={churchName}
                            />
                            {isExtra && !templateRemoval.curationActive && (
                              <span
                                className={`absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold backdrop-blur-sm ${
                                  extraReady
                                    ? 'bg-emerald-950/75 text-emerald-300'
                                    : 'bg-black/65 text-white/90'
                                }`}
                              >
                                {extraReady ? (
                                  <>
                                    <CheckCircle2 className="h-3 w-3" />
                                    Offline
                                  </>
                                ) : (
                                  <>
                                    <CloudDownload className="h-3 w-3" />
                                    Sob demanda
                                  </>
                                )}
                              </span>
                            )}
                            {templateRemoval.curationActive && (
                              <span
                                className={`absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold shadow-sm backdrop-blur-sm ${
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
                          <div className="p-2.5">
                            <div className="truncate text-xs font-semibold text-studio-text">
                              {tpl.name}
                            </div>
                            <div className="truncate text-[11px] text-studio-muted">
                              {STUDIO_CATEGORY_LABELS[tpl.category]} · {newArtFormat}
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewTemplateId(tpl.id)}
                          aria-label={`Pré-visualizar ${tpl.name}`}
                          className="absolute right-1.5 top-1.5 z-10 flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-black/65 text-white backdrop-blur-sm active:scale-95"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                      </div>
                      );
                    })}
                  </div>
                  {filteredTemplates.length > templateVisibleCount && (
                    <button
                      type="button"
                      onClick={() => setTemplateVisibleCount((c) => c + 24)}
                      className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-studio-border bg-studio-bg text-xs font-semibold text-studio-text tabular-nums"
                    >
                      Carregar mais modelos (+
                      {Math.min(24, filteredTemplates.length - templateVisibleCount)} de{' '}
                      {filteredTemplates.length - templateVisibleCount})
                    </button>
                  )}
                  {filteredTemplates.length === 0 && (
                    <p className="py-6 text-center text-xs text-studio-muted">
                      Nenhum modelo encontrado nesta busca.
                    </p>
                  )}
                </div>
              )}

              {/* LAYERS SHEET */}
              {sheet === 'layers' && activeArt && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-studio-muted">Adicionar camada</span>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { kind: 'text', label: 'Texto' },
                          { kind: 'badge', label: 'Selo' },
                          { kind: 'shape', label: 'Forma' },
                          { kind: 'image', label: 'Imagem' },
                          { kind: 'effect', label: 'Flare/FX' },
                          { kind: 'pix-qr', label: 'QR PIX' },
                          { kind: 'instagram-qr', label: 'Instagram' },
                          { kind: 'logo', label: 'Logo' },
                          { kind: 'countdown', label: 'Contagem' },
                          { kind: 'ticker', label: 'Faixa' },
                        ] as Array<{ kind: StudioLayerKind; label: string }>
                      ).map((item) => (
                        <button
                          key={item.kind}
                          type="button"
                          onClick={() => handleAddLayer(item.kind)}
                          className="flex h-10 items-center justify-center gap-1 rounded-xl border border-studio-border bg-studio-bg text-xs font-semibold text-studio-text"
                        >
                          <Plus className="h-3.5 w-3.5 text-blue-500" />
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-studio-muted">
                        Ordem (topo → fundo)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (layerMultiSelectMode) {
                            setLayerMultiSelectMode(false);
                            setMultiSelectedIds([]);
                          } else {
                            setLayerMultiSelectMode(true);
                            setMultiSelectedIds(selectedLayerId ? [selectedLayerId] : []);
                          }
                        }}
                        className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                          layerMultiSelectMode
                            ? 'border-blue-500 bg-blue-600/12 text-blue-600 dark:text-blue-400'
                            : 'border-studio-border bg-studio-surface text-studio-text'
                        }`}
                      >
                        <Group className="h-3.5 w-3.5" />
                        {layerMultiSelectMode ? 'Cancelar' : 'Agrupar / Vários'}
                      </button>
                    </div>

                    {layerMultiSelectMode && (() => {
                      const hasGroupedInMulti = multiSelectedIds.some((id) =>
                        Boolean(activeArt.layers.find((l) => l.id === id)?.groupId)
                      );
                      const handleDistribute = (axis: 'x' | 'y') => {
                        if (multiSelectedIds.length < 3) return;
                        updateActiveArt(
                          (prev) => ({
                            ...prev,
                            layers: alignLayersToSelection(
                              prev.layers,
                              multiSelectedIds,
                              axis === 'x' ? 'distribute-h' : 'distribute-v'
                            ),
                          }),
                          true
                        );
                        showSavedFeedback(1400);
                      };
                      const handleBlockAlign = (action: 'center-h' | 'center-v') => {
                        if (multiSelectedIds.length < 2) return;
                        updateActiveArt(
                          (prev) => ({
                            ...prev,
                            layers: alignLayersToSelection(prev.layers, multiSelectedIds, action),
                          }),
                          true
                        );
                      };
                      const handleBlockDuplicate = () => {
                        if (multiSelectedIds.length === 0) return;
                        const now = Date.now();
                        const idSet = new Set(multiSelectedIds);
                        updateActiveArt((prev) => {
                          const maxZ = prev.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
                          const clones = prev.layers
                            .filter((l) => idSet.has(l.id))
                            .map((l, idx) => ({
                              ...(JSON.parse(JSON.stringify(l)) as StudioLayer),
                              id: `ly-${now.toString(36)}-${idx}`,
                              name: `${l.name} (cópia)`,
                              x: Math.min(92, Number((l.x + 2.5).toFixed(1))),
                              y: Math.min(92, Number((l.y + 2.5).toFixed(1))),
                              zIndex: maxZ + idx + 1,
                            }));
                          return { ...prev, layers: [...prev.layers, ...clones] };
                        }, true);
                        showSavedFeedback(1400);
                      };
                      const handleBlockDelete = () => {
                        if (multiSelectedIds.length === 0) return;
                        const idSet = new Set(multiSelectedIds);
                        updateActiveArt(
                          (prev) => ({
                            ...prev,
                            layers: prev.layers.filter((l) => !idSet.has(l.id) || l.locked),
                          }),
                          true
                        );
                        setMultiSelectedIds([]);
                        setLayerMultiSelectMode(false);
                      };

                      return (
                        <div className="space-y-2 rounded-2xl border border-blue-500/35 bg-blue-600/8 p-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-semibold tabular-nums text-studio-text">
                              {multiSelectedIds.length} selecionado{multiSelectedIds.length === 1 ? '' : 's'}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={multiSelectedIds.length < 2}
                                onClick={() => handleGroupLayers(multiSelectedIds)}
                                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white transition-opacity disabled:opacity-40"
                              >
                                <Group className="h-3.5 w-3.5" />
                                Agrupar
                              </button>
                              <button
                                type="button"
                                disabled={!hasGroupedInMulti}
                                onClick={() => handleUngroupLayers(multiSelectedIds)}
                                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-studio-border bg-studio-surface px-3 text-xs font-semibold text-studio-text transition-opacity disabled:opacity-40"
                              >
                                <Ungroup className="h-3.5 w-3.5" />
                                Desagrupar
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              disabled={multiSelectedIds.length < 2}
                              onClick={() => handleBlockAlign('center-h')}
                              className="min-h-[38px] rounded-lg border border-studio-border bg-studio-surface px-2.5 text-[11px] font-medium text-studio-text disabled:opacity-40"
                            >
                              Centrar H
                            </button>
                            <button
                              type="button"
                              disabled={multiSelectedIds.length < 2}
                              onClick={() => handleBlockAlign('center-v')}
                              className="min-h-[38px] rounded-lg border border-studio-border bg-studio-surface px-2.5 text-[11px] font-medium text-studio-text disabled:opacity-40"
                            >
                              Centrar V
                            </button>
                            <button
                              type="button"
                              disabled={multiSelectedIds.length < 3}
                              onClick={() => handleDistribute('x')}
                              className="min-h-[38px] rounded-lg border border-studio-border bg-studio-surface px-2.5 text-[11px] font-medium text-studio-text disabled:opacity-40"
                            >
                              Distribuir H
                            </button>
                            <button
                              type="button"
                              disabled={multiSelectedIds.length < 3}
                              onClick={() => handleDistribute('y')}
                              className="min-h-[38px] rounded-lg border border-studio-border bg-studio-surface px-2.5 text-[11px] font-medium text-studio-text disabled:opacity-40"
                            >
                              Distribuir V
                            </button>
                            <button
                              type="button"
                              disabled={multiSelectedIds.length < 1}
                              onClick={handleBlockDuplicate}
                              className="min-h-[38px] rounded-lg border border-studio-border bg-studio-surface px-2.5 text-[11px] font-medium text-studio-text disabled:opacity-40"
                            >
                              Duplicar
                            </button>
                            <button
                              type="button"
                              disabled={multiSelectedIds.length < 1}
                              onClick={handleBlockDelete}
                              className="min-h-[38px] rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 text-[11px] font-semibold text-rose-500 disabled:opacity-40"
                            >
                              Excluir
                            </button>
                          </div>
                        </div>
                      );
                    })()}

                    {[...activeArt.layers]
                      .sort((a, b) => b.zIndex - a.zIndex)
                      .map((layer) => {
                        const isSel = layer.id === selectedLayerId;
                        const isChecked = multiSelectedIds.includes(layer.id);
                        return (
                          <div
                            key={layer.id}
                            className={`flex items-center gap-2 rounded-xl border p-2.5 ${
                              layerMultiSelectMode && isChecked
                                ? 'border-blue-500 bg-blue-600/12'
                                : isSel
                                  ? 'border-blue-500/60 bg-blue-600/10'
                                  : 'border-studio-border bg-studio-bg'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                if (layerMultiSelectMode) {
                                  setMultiSelectedIds((prev) =>
                                    prev.includes(layer.id)
                                      ? prev.filter((id) => id !== layer.id)
                                      : [...prev, layer.id]
                                  );
                                } else {
                                  setSelectedLayerId(layer.id);
                                }
                              }}
                              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                            >
                              {layerMultiSelectMode && (
                                <span
                                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                                    isChecked
                                      ? 'border-blue-600 bg-blue-600 text-white'
                                      : 'border-studio-muted/50 bg-studio-surface'
                                  }`}
                                >
                                  {isChecked && <Check className="h-3.5 w-3.5" />}
                                </span>
                              )}
                              <StudioLayerThumbnail layer={layer} size="md" />
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-xs font-semibold text-studio-text">
                                  {layer.name}
                                </div>
                                <div className="flex items-center gap-1.5 text-[11px] text-studio-muted">
                                  <span>{layer.kind}</span>
                                  {layer.groupId && (
                                    <span className="inline-flex items-center gap-0.5 rounded bg-blue-600/12 px-1.5 py-0.5 text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                                      <Group className="h-2.5 w-2.5" /> Grupo
                                    </span>
                                  )}
                                </div>
                              </div>
                            </button>
                            {!layerMultiSelectMode && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleReorderLayer(layer.id, 'up')}
                                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-studio-border bg-studio-surface"
                                  aria-label="Subir camada"
                                >
                                  <ArrowUp className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleReorderLayer(layer.id, 'down')}
                                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-studio-border bg-studio-surface"
                                  aria-label="Descer camada"
                                >
                                  <ArrowDown className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateLayer(layer.id, (l) => ({ ...l, visible: !l.visible }), true)
                                  }
                                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-studio-border bg-studio-surface"
                                  aria-label={layer.visible ? 'Ocultar' : 'Mostrar'}
                                >
                                  {layer.visible ? (
                                    <Eye className="h-4 w-4" />
                                  ) : (
                                    <EyeOff className="h-4 w-4 text-studio-muted" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateLayer(layer.id, (l) => ({ ...l, locked: !l.locked }), true)
                                  }
                                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-studio-border bg-studio-surface"
                                  aria-label={layer.locked ? 'Desbloquear' : 'Bloquear'}
                                >
                                  {layer.locked ? (
                                    <Lock className="h-4 w-4 text-amber-500" />
                                  ) : (
                                    <Unlock className="h-4 w-4" />
                                  )}
                                </button>
                              </>
                            )}
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}

              {/* EDIT SHEET */}
              {sheet === 'edit' && activeArt && (
                <div className="space-y-4">
                  {!selectedLayer ? (
                    <div className="space-y-3">
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-studio-muted">Nome da arte</span>
                        <input
                          value={activeArt.name}
                          onChange={(e) =>
                            updateActiveArt((art) => ({ ...art, name: e.target.value }))
                          }
                          className="h-10 w-full rounded-xl border border-studio-border bg-studio-bg px-3 text-sm text-studio-text"
                        />
                      </label>
                      <div className="space-y-1.5">
                        <span className="text-xs font-semibold text-studio-muted">Formato</span>
                        <div className="grid grid-cols-4 gap-1.5">
                          {STUDIO_FORMAT_ORDER.map((fmt) => (
                            <button
                              key={fmt}
                              type="button"
                              onClick={() => updateActiveArt((art) => ({ ...art, format: fmt }), true)}
                              className={`h-9 rounded-lg border text-xs font-semibold ${
                                activeArt.format === fmt
                                  ? 'border-blue-500 bg-blue-600 text-white'
                                  : 'border-studio-border bg-studio-bg'
                              }`}
                            >
                              {fmt}
                            </button>
                          ))}
                        </div>
                      </div>
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-studio-muted">
                          Duração padrão no loop ({activeArt.defaultDurationSec}s)
                        </span>
                        <input
                          type="range"
                          min={3}
                          max={30}
                          value={activeArt.defaultDurationSec}
                          onChange={(e) =>
                            updateActiveArt((art) => ({
                              ...art,
                              defaultDurationSec: Number(e.target.value),
                            }))
                          }
                          className="w-full"
                        />
                      </label>
                      <p className="text-xs text-studio-muted">
                        Toque em qualquer elemento da arte para editar texto, fonte, cor, tamanho e
                        posição.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {typeof selectedLayer.text === 'string' && (
                        <label className="block space-y-1">
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-studio-muted">
                            <Type className="h-3.5 w-3.5" /> Texto
                          </span>
                          <textarea
                            rows={3}
                            value={selectedLayer.text}
                            onChange={(e) =>
                              updateLayer(selectedLayer.id, (l) => ({ ...l, text: e.target.value }))
                            }
                            className="w-full rounded-xl border border-studio-border bg-studio-bg p-3 text-sm text-studio-text"
                          />
                        </label>
                      )}

                      {selectedLayer.kind === 'agenda' && (
                        <div className="space-y-3 rounded-xl border border-studio-border bg-studio-bg p-3">
                          <label className="block space-y-1">
                            <span className="text-xs font-semibold text-studio-muted">
                              Título da agenda
                            </span>
                            <input
                              value={selectedLayer.agendaTitle ?? ''}
                              onChange={(e) =>
                                updateLayer(selectedLayer.id, (l) => ({
                                  ...l,
                                  agendaTitle: e.target.value,
                                }))
                              }
                              placeholder="PROGRAMAÇÃO DA SEMANA"
                              className="h-10 w-full rounded-xl border border-studio-border bg-studio-surface px-3 text-sm text-studio-text"
                            />
                          </label>
                          <div className="space-y-2">
                            {(selectedLayer.agendaItems ?? []).map((item) => (
                              <div
                                key={item.id}
                                className="flex items-start gap-1.5 rounded-lg border border-studio-border bg-studio-surface p-2"
                              >
                                <div className="grid flex-1 grid-cols-2 gap-1.5">
                                  <input
                                    value={item.time}
                                    onChange={(e) =>
                                      updateLayer(selectedLayer.id, (l) => ({
                                        ...l,
                                        agendaItems: (l.agendaItems ?? []).map((r) =>
                                          r.id === item.id ? { ...r, time: e.target.value } : r
                                        ),
                                      }))
                                    }
                                    placeholder="DOM 18H"
                                    className="h-9 rounded-lg border border-studio-border bg-studio-bg px-2 text-xs text-studio-text"
                                  />
                                  <input
                                    value={item.label}
                                    onChange={(e) =>
                                      updateLayer(selectedLayer.id, (l) => ({
                                        ...l,
                                        agendaItems: (l.agendaItems ?? []).map((r) =>
                                          r.id === item.id ? { ...r, label: e.target.value } : r
                                        ),
                                      }))
                                    }
                                    placeholder="Nome do culto"
                                    className="h-9 rounded-lg border border-studio-border bg-studio-bg px-2 text-xs text-studio-text"
                                  />
                                  <input
                                    value={item.detail ?? ''}
                                    onChange={(e) =>
                                      updateLayer(selectedLayer.id, (l) => ({
                                        ...l,
                                        agendaItems: (l.agendaItems ?? []).map((r) =>
                                          r.id === item.id ? { ...r, detail: e.target.value } : r
                                        ),
                                      }))
                                    }
                                    placeholder="Subtítulo / local (opcional)"
                                    className="col-span-2 h-9 rounded-lg border border-studio-border bg-studio-bg px-2 text-xs text-studio-text"
                                  />
                                </div>
                                <button
                                  type="button"
                                  aria-label="Remover horário"
                                  onClick={() =>
                                    updateLayer(
                                      selectedLayer.id,
                                      (l) => ({
                                        ...l,
                                        agendaItems: (l.agendaItems ?? []).filter(
                                          (r) => r.id !== item.id
                                        ),
                                      }),
                                      true
                                    )
                                  }
                                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-500"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ))}
                            <button
                              type="button"
                              onClick={() =>
                                updateLayer(
                                  selectedLayer.id,
                                  (l) => ({
                                    ...l,
                                    agendaItems: [
                                      ...(l.agendaItems ?? []),
                                      {
                                        id: makeId('ag'),
                                        time: 'QUI 20H',
                                        label: 'Culto de Ensino',
                                        detail: 'Templo Principal',
                                      },
                                    ],
                                  }),
                                  true
                                )
                              }
                              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-studio-border text-xs font-semibold text-blue-500"
                            >
                              <Plus className="h-3.5 w-3.5" /> Adicionar horário
                            </button>
                          </div>
                        </div>
                      )}

                      {selectedLayer.kind === 'countdown' && (
                        <div className="space-y-3 rounded-xl border border-studio-border/70 bg-studio-bg/50 p-3">
                          <label className="block space-y-1">
                            <span className="text-xs font-semibold text-studio-muted">Visual da contagem</span>
                            <select
                              value={selectedLayer.countdownStyle ?? 'classic'}
                              onChange={(e) =>
                                updateLayer(
                                  selectedLayer.id,
                                  (l) => ({
                                    ...l,
                                    countdownStyle: e.target.value as StudioCountdownStyle,
                                  }),
                                  true
                                )
                              }
                              className="h-10 w-full rounded-xl border border-studio-border bg-studio-bg px-3 text-sm text-studio-text"
                            >
                              {REALISTIC_COUNTDOWN_STYLES.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.label}
                                </option>
                              ))}
                            </select>
                          </label>

                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                updateLayer(selectedLayer.id, (l) => ({ ...l, countdownMode: 'duration' }), true)
                              }
                              className={`h-9 rounded-lg border text-xs font-semibold ${
                                (selectedLayer.countdownMode ?? 'duration') === 'duration'
                                  ? 'border-blue-500 bg-blue-600/20 text-blue-300'
                                  : 'border-studio-border text-studio-muted'
                              }`}
                            >
                              Duração (min)
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateLayer(
                                  selectedLayer.id,
                                  (l) => ({
                                    ...l,
                                    countdownMode: 'target-time',
                                    countdownTargetTime: l.countdownTargetTime ?? '00:00',
                                  }),
                                  true
                                )
                              }
                              className={`h-9 rounded-lg border text-xs font-semibold ${
                                selectedLayer.countdownMode === 'target-time'
                                  ? 'border-blue-500 bg-blue-600/20 text-blue-300'
                                  : 'border-studio-border text-studio-muted'
                              }`}
                            >
                              Horário alvo
                            </button>
                          </div>

                          {selectedLayer.countdownMode === 'target-time' ? (
                            <div className="space-y-2">
                              <div className="flex gap-1.5">
                                {['00:00', '22:00', '19:30'].map((t) => (
                                  <button
                                    key={t}
                                    type="button"
                                    onClick={() =>
                                      updateLayer(
                                        selectedLayer.id,
                                        (l) => ({ ...l, countdownTargetTime: t }),
                                        true
                                      )
                                    }
                                    className={`flex-1 rounded-lg border py-1.5 text-xs font-semibold tabular-nums ${
                                      (selectedLayer.countdownTargetTime ?? '00:00') === t
                                        ? 'border-blue-500 bg-blue-600/20 text-blue-300'
                                        : 'border-studio-border text-studio-muted'
                                    }`}
                                  >
                                    {t === '00:00' ? 'Virada 00:00' : t}
                                  </button>
                                ))}
                              </div>
                              <input
                                type="time"
                                value={selectedLayer.countdownTargetTime ?? '00:00'}
                                onChange={(e) =>
                                  updateLayer(selectedLayer.id, (l) => ({
                                    ...l,
                                    countdownTargetTime: e.target.value,
                                  }))
                                }
                                className="h-10 w-full rounded-xl border border-studio-border bg-studio-bg px-3 font-mono text-sm text-studio-text"
                              />
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <div className="flex gap-1.5">
                                {[
                                  { label: '10s Teste', sec: 10 },
                                  { label: '3 min', sec: 180 },
                                  { label: '5 min', sec: 300 },
                                  { label: '10 min', sec: 600 },
                                ].map((p) => (
                                  <button
                                    key={p.sec}
                                    type="button"
                                    onClick={() =>
                                      updateLayer(
                                        selectedLayer.id,
                                        (l) => ({ ...l, countdownDurationSec: p.sec }),
                                        true
                                      )
                                    }
                                    className={`flex-1 rounded-lg border py-1 text-[11px] font-semibold tabular-nums ${
                                      (selectedLayer.countdownDurationSec ?? 300) === p.sec
                                        ? 'border-blue-500 bg-blue-600/20 text-blue-300'
                                        : 'border-studio-border text-studio-muted'
                                    }`}
                                  >
                                    {p.label}
                                  </button>
                                ))}
                              </div>
                              <label className="block space-y-1">
                                <span className="text-xs font-semibold text-studio-muted tabular-nums">
                                  Tempo ({Math.max(1, Math.round((selectedLayer.countdownDurationSec ?? 300) / 60))} min)
                                </span>
                                <input
                                  type="range"
                                  min={1}
                                  max={60}
                                  step={1}
                                  value={Math.max(1, Math.round((selectedLayer.countdownDurationSec ?? 300) / 60))}
                                  onChange={(e) =>
                                    updateLayer(selectedLayer.id, (l) => ({
                                      ...l,
                                      countdownMode: 'duration',
                                      countdownDurationSec: Number(e.target.value) * 60,
                                    }))
                                  }
                                  className="w-full"
                                />
                              </label>
                            </div>
                          )}

                          {selectedLayer.countdownStyle === 'newyear-clock' && (
                            <label className="flex items-center gap-2 text-xs text-studio-text">
                              <input
                                type="checkbox"
                                checked={selectedLayer.countdownShowDigital !== false}
                                onChange={(e) =>
                                  updateLayer(
                                    selectedLayer.id,
                                    (l) => ({ ...l, countdownShowDigital: e.target.checked }),
                                    true
                                  )
                                }
                                className="accent-blue-500"
                              />
                              Mostrar horário digital no relógio
                            </label>
                          )}

                          <label className="block space-y-1">
                            <span className="text-xs font-semibold text-studio-muted">Texto ao zerar</span>
                            <input
                              type="text"
                              value={selectedLayer.countdownFinishText ?? ''}
                              onChange={(e) =>
                                updateLayer(selectedLayer.id, (l) => ({
                                  ...l,
                                  countdownFinishText: e.target.value,
                                }))
                              }
                              placeholder="FELIZ ANO NOVO!"
                              className="h-10 w-full rounded-xl border border-studio-border bg-studio-bg px-3 text-sm text-studio-text"
                            />
                          </label>
                        </div>
                      )}

                      {(selectedLayer.kind === 'text' ||
                        selectedLayer.kind === 'badge' ||
                        selectedLayer.kind === 'countdown' ||
                        selectedLayer.kind === 'ticker' ||
                        selectedLayer.kind === 'agenda') && (
                        <>
                          <label className="block space-y-1">
                            <span className="text-xs font-semibold text-studio-muted">Fonte</span>
                            <select
                              value={selectedLayer.style.fontFamily ?? 'sans'}
                              onChange={(e) =>
                                updateLayer(
                                  selectedLayer.id,
                                  (l) => ({
                                    ...l,
                                    style: {
                                      ...l.style,
                                      fontFamily: e.target.value as StudioFontFamily,
                                    },
                                  }),
                                  true
                                )
                              }
                              className="h-10 w-full rounded-xl border border-studio-border bg-studio-bg px-3 text-sm text-studio-text"
                            >
                              {userFonts.length > 0 && (
                                <optgroup label="Minhas fontes (offline)">
                                  {userFonts.map((f) => (
                                    <option key={f.id} value={f.id}>
                                      {f.label}
                                    </option>
                                  ))}
                                </optgroup>
                              )}
                              {STUDIO_FONTS.map((f) => (
                                <option key={f.id} value={f.id}>
                                  {f.label}
                                </option>
                              ))}
                            </select>
                          </label>
                          <UserFontsManager
                            activeFontId={selectedLayer.style.fontFamily}
                            onSelectFont={(fontId) =>
                              updateLayer(
                                selectedLayer.id,
                                (l) => ({
                                  ...l,
                                  style: {
                                    ...l.style,
                                    fontFamily: fontId,
                                  },
                                }),
                                true
                              )
                            }
                          />

                          <div className="grid grid-cols-2 gap-3">
                            <label className="block space-y-1">
                              <span className="text-xs font-semibold text-studio-muted">
                                Tamanho ({(selectedLayer.style.fontSizeCqw ?? 4).toFixed(1)})
                              </span>
                              <input
                                type="range"
                                min={1.5}
                                max={14}
                                step={0.2}
                                value={selectedLayer.style.fontSizeCqw ?? 4}
                                onChange={(e) =>
                                  updateLayer(selectedLayer.id, (l) => ({
                                    ...l,
                                    style: { ...l.style, fontSizeCqw: Number(e.target.value) },
                                  }))
                                }
                                className="w-full"
                              />
                            </label>
                            <div className="space-y-1">
                              <span className="text-xs font-semibold text-studio-muted">Alinhar</span>
                              <div className="grid grid-cols-3 gap-1">
                                {(['left', 'center', 'right'] as const).map((al) => (
                                  <button
                                    key={al}
                                    type="button"
                                    onClick={() =>
                                      updateLayer(
                                        selectedLayer.id,
                                        (l) => ({ ...l, style: { ...l.style, textAlign: al } }),
                                        true
                                      )
                                    }
                                    className={`flex h-9 items-center justify-center rounded-lg border ${
                                      selectedLayer.style.textAlign === al
                                        ? 'border-blue-500 bg-blue-600 text-white'
                                        : 'border-studio-border bg-studio-bg'
                                    }`}
                                  >
                                    {al === 'left' && <AlignLeft className="h-4 w-4" />}
                                    {al === 'center' && <AlignCenter className="h-4 w-4" />}
                                    {al === 'right' && <AlignRight className="h-4 w-4" />}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        </>
                      )}

                      <div className="grid grid-cols-2 gap-3">
                        <label className="block space-y-1">
                          <span className="text-xs font-semibold text-studio-muted">Cor do texto</span>
                          <input
                            type="color"
                            value={selectedLayer.style.color || '#ffffff'}
                            onChange={(e) =>
                              updateLayer(selectedLayer.id, (l) => ({
                                ...l,
                                style: { ...l.style, color: e.target.value },
                              }))
                            }
                            className="h-10 w-full cursor-pointer rounded-xl border border-studio-border bg-studio-bg p-1"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-xs font-semibold text-studio-muted">Cor do fundo</span>
                          <input
                            type="color"
                            value={selectedLayer.style.bgColor || '#0f172a'}
                            onChange={(e) =>
                              updateLayer(selectedLayer.id, (l) => ({
                                ...l,
                                style: {
                                  ...l.style,
                                  bgColor: e.target.value,
                                  bgOpacity: l.style.bgOpacity ?? 0.85,
                                },
                              }))
                            }
                            className="h-10 w-full cursor-pointer rounded-xl border border-studio-border bg-studio-bg p-1"
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <label className="block space-y-1">
                          <span className="text-xs font-semibold text-studio-muted">
                            Opacidade ({Math.round(selectedLayer.opacity * 100)}%)
                          </span>
                          <input
                            type="range"
                            min={0.1}
                            max={1}
                            step={0.05}
                            value={selectedLayer.opacity}
                            onChange={(e) =>
                              updateLayer(selectedLayer.id, (l) => ({
                                ...l,
                                opacity: Number(e.target.value),
                              }))
                            }
                            className="w-full"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-xs font-semibold text-studio-muted">
                            Rotação ({selectedLayer.rotation}°)
                          </span>
                          <input
                            type="range"
                            min={-180}
                            max={180}
                            step={1}
                            value={selectedLayer.rotation}
                            onChange={(e) =>
                              updateLayer(selectedLayer.id, (l) => ({
                                ...l,
                                rotation: Number(e.target.value),
                              }))
                            }
                            className="w-full"
                          />
                        </label>
                      </div>

                      {/* Quick typography toggles */}
                      {(selectedLayer.kind === 'text' ||
                        selectedLayer.kind === 'badge' ||
                        selectedLayer.kind === 'countdown' ||
                        selectedLayer.kind === 'ticker') && (
                        <div className="space-y-1">
                          <span className="text-xs font-semibold text-studio-muted">
                            Estilo do texto
                          </span>
                          <div className="grid grid-cols-4 gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                updateLayer(
                                  selectedLayer.id,
                                  (l) => ({
                                    ...l,
                                    style: {
                                      ...l.style,
                                      fontWeight: (l.style.fontWeight ?? 400) >= 700 ? 400 : 700,
                                    },
                                  }),
                                  true
                                )
                              }
                              className={`flex h-10 items-center justify-center gap-1 rounded-lg border text-xs font-semibold ${
                                (selectedLayer.style.fontWeight ?? 400) >= 700
                                  ? 'border-blue-500 bg-blue-600 text-white'
                                  : 'border-studio-border bg-studio-bg text-studio-body'
                              }`}
                            >
                              <Bold className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateLayer(
                                  selectedLayer.id,
                                  (l) => ({
                                    ...l,
                                    style: { ...l.style, italic: !l.style.italic },
                                  }),
                                  true
                                )
                              }
                              className={`flex h-10 items-center justify-center rounded-lg border text-xs font-semibold ${
                                selectedLayer.style.italic
                                  ? 'border-blue-500 bg-blue-600 text-white'
                                  : 'border-studio-border bg-studio-bg text-studio-body'
                              }`}
                            >
                              <Italic className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateLayer(
                                  selectedLayer.id,
                                  (l) => ({
                                    ...l,
                                    style: { ...l.style, uppercase: !l.style.uppercase },
                                  }),
                                  true
                                )
                              }
                              className={`flex h-10 items-center justify-center rounded-lg border text-xs font-bold ${
                                selectedLayer.style.uppercase
                                  ? 'border-blue-500 bg-blue-600 text-white'
                                  : 'border-studio-border bg-studio-bg text-studio-body'
                              }`}
                            >
                              AA
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateLayer(
                                  selectedLayer.id,
                                  (l) => ({
                                    ...l,
                                    style: { ...l.style, textShadow: !l.style.textShadow },
                                  }),
                                  true
                                )
                              }
                              className={`flex h-10 items-center justify-center rounded-lg border text-xs font-semibold ${
                                selectedLayer.style.textShadow
                                  ? 'border-blue-500 bg-blue-600 text-white'
                                  : 'border-studio-border bg-studio-bg text-studio-body'
                              }`}
                            >
                              Sombra
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Background opacity & border radius */}
                      <div className="grid grid-cols-2 gap-3">
                        <label className="block space-y-1">
                          <span className="text-xs font-semibold text-studio-muted tabular-nums">
                            Fundo ({Math.round((selectedLayer.style.bgOpacity ?? 0) * 100)}%)
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            value={selectedLayer.style.bgOpacity ?? 0}
                            onChange={(e) =>
                              updateLayer(selectedLayer.id, (l) => ({
                                ...l,
                                style: {
                                  ...l.style,
                                  bgColor: l.style.bgColor || '#0f172a',
                                  bgOpacity: Number(e.target.value),
                                },
                              }))
                            }
                            className="w-full"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-xs font-semibold text-studio-muted tabular-nums">
                            Borda ({selectedLayer.style.borderRadius ?? 0}px)
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={64}
                            step={2}
                            value={selectedLayer.style.borderRadius ?? 0}
                            onChange={(e) =>
                              updateLayer(selectedLayer.id, (l) => ({
                                ...l,
                                style: { ...l.style, borderRadius: Number(e.target.value) },
                              }))
                            }
                            className="w-full"
                          />
                        </label>
                      </div>

                      {/* Entrance animation */}
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-studio-muted">
                          Animação de entrada
                        </span>
                        <select
                          value={selectedLayer.anim.entrance}
                          onChange={(e) =>
                            updateLayer(
                              selectedLayer.id,
                              (l) => ({
                                ...l,
                                anim: {
                                  ...l.anim,
                                  entrance: e.target.value as StudioEntranceAnim,
                                },
                              }),
                              true
                            )
                          }
                          className="h-10 w-full rounded-xl border border-studio-border bg-studio-bg px-3 text-sm text-studio-text"
                        >
                          <option value="none">Sem animação</option>
                          <option value="fade">Fade suave</option>
                          <option value="rise">Subir</option>
                          <option value="drop">Descer</option>
                          <option value="slide-left">Entrar da esquerda</option>
                          <option value="slide-right">Entrar da direita</option>
                          <option value="zoom">Zoom suave</option>
                          <option value="pop">Pop</option>
                          <option value="blur-in">Desfocar entrando</option>
                          <option value="bounce-in">Bounce</option>
                          <option value="wipe-right">Cortina direita</option>
                        </select>
                      </label>

                      {/* Nudge ±1% precision pad */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs text-studio-muted">
                          <span className="font-semibold">Ajuste fino (±1%)</span>
                          <span className="tabular-nums">
                            X {selectedLayer.x.toFixed(1)}% · Y {selectedLayer.y.toFixed(1)}%
                          </span>
                        </div>
                        <div className="grid grid-cols-4 gap-1.5">
                          <button
                            type="button"
                            aria-label="Mover esquerda 1%"
                            onClick={() =>
                              updateLayer(
                                selectedLayer.id,
                                (l) => ({ ...l, x: Math.round((l.x - 1) * 10) / 10 }),
                                true
                              )
                            }
                            className="flex h-11 items-center justify-center rounded-xl border border-studio-border bg-studio-bg text-studio-text active:bg-studio-elevated"
                          >
                            <ArrowLeft className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            aria-label="Mover cima 1%"
                            onClick={() =>
                              updateLayer(
                                selectedLayer.id,
                                (l) => ({ ...l, y: Math.round((l.y - 1) * 10) / 10 }),
                                true
                              )
                            }
                            className="flex h-11 items-center justify-center rounded-xl border border-studio-border bg-studio-bg text-studio-text active:bg-studio-elevated"
                          >
                            <ArrowUp className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            aria-label="Mover baixo 1%"
                            onClick={() =>
                              updateLayer(
                                selectedLayer.id,
                                (l) => ({ ...l, y: Math.round((l.y + 1) * 10) / 10 }),
                                true
                              )
                            }
                            className="flex h-11 items-center justify-center rounded-xl border border-studio-border bg-studio-bg text-studio-text active:bg-studio-elevated"
                          >
                            <ArrowDown className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            aria-label="Mover direita 1%"
                            onClick={() =>
                              updateLayer(
                                selectedLayer.id,
                                (l) => ({ ...l, x: Math.round((l.x + 1) * 10) / 10 }),
                                true
                              )
                            }
                            className="flex h-11 items-center justify-center rounded-xl border border-studio-border bg-studio-bg text-studio-text active:bg-studio-elevated"
                          >
                            <ArrowRight className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {selectedLayer.kind === 'image' && (
                        <button
                          type="button"
                          onClick={() => {
                            setMediaTarget('layer');
                            setSheet('media');
                          }}
                          className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-blue-500/40 bg-blue-600/10 text-xs font-semibold text-blue-600 dark:text-blue-400"
                        >
                          <ImageIcon className="h-4 w-4" /> Trocar imagem da camada
                        </button>
                      )}

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateLayer(
                              selectedLayer.id,
                              (l) => ({
                                ...l,
                                x: Math.round((50 - l.width / 2) * 10) / 10,
                                y: Math.round((50 - l.height / 2) * 10) / 10,
                              }),
                              true
                            )
                          }
                          className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-bg text-xs font-semibold"
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> Centralizar
                        </button>
                        <button
                          type="button"
                          onClick={() => activeRecord && commitArtRecord(activeRecord, true)}
                          className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 text-xs font-semibold text-white"
                        >
                          <Save className="h-3.5 w-3.5" />
                          {standaloneMode ? 'Salvar no celular' : 'Salvar no PC'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* MEDIA / BACKGROUND SHEET */}
              {sheet === 'media' && activeArt && (
                <MobileMediaLibrarySheet
                  activeArt={activeArt}
                  mediaTarget={mediaTarget}
                  standaloneMode={standaloneMode}
                  pin={pin}
                  uploading={uploading}
                  uploadError={uploadError}
                  allMediaItems={allMediaItems}
                  onUploadFromPhone={handleUploadFromPhone}
                  onUpdateBg={updateBg}
                  onSelectMediaForTarget={(mediaId, kind, recommendedScrim) => {
                    if (mediaTarget === 'bg') {
                      updateBg(
                        {
                          kind: 'media',
                          mediaId,
                          mediaKind: kind,
                          ...(typeof recommendedScrim === 'number'
                            ? { scrimOpacity: recommendedScrim }
                            : {}),
                        },
                        true
                      );
                    } else if (selectedLayerId) {
                      updateLayer(
                        selectedLayerId,
                        (l) => ({ ...l, mediaId, mediaKind: kind }),
                        true
                      );
                    }
                    setSheet(null);
                  }}
                  onSelectThemeBg={(themeId) => {
                    updateBg({ kind: 'theme', themeId }, true);
                    setSheet(null);
                  }}
                  LocalMediaThumbnail={LocalMediaThumbnail}
                />
              )}

              {/* BRAND SHEET (STANDALONE) */}
              {sheet === 'brand' && standaloneMode && brandPanelContent}

              {/* PLAYLISTS / LOOPS SHEET */}
              {sheet === 'playlists' && (
                <div className="space-y-4">
                  {loopState.active && (
                    <div className="rounded-xl border border-blue-500/40 bg-blue-600/10 p-3 space-y-2">
                      <div className="text-xs font-bold text-blue-600 dark:text-blue-300">
                        Loop ativo · {loopState.playlistName} ({loopState.currentIndex + 1}/
                        {loopState.totalItems})
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        <button
                          type="button"
                          onClick={() => void onSendCommand({ action: 'STUDIO_TOGGLE_LOOP', op: 'prev' })}
                          className="flex h-10 items-center justify-center rounded-lg border border-studio-border bg-studio-surface"
                          aria-label="Anterior"
                        >
                          <SkipBack className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onSendCommand({ action: 'STUDIO_TOGGLE_LOOP', op: 'pause' })}
                          className="flex h-10 items-center justify-center rounded-lg border border-studio-border bg-studio-surface"
                          aria-label={loopState.paused ? 'Continuar' : 'Pausar'}
                        >
                          {loopState.paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => void onSendCommand({ action: 'STUDIO_TOGGLE_LOOP', op: 'next' })}
                          className="flex h-10 items-center justify-center rounded-lg border border-studio-border bg-studio-surface"
                          aria-label="Próximo"
                        >
                          <SkipForward className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onSendCommand({ action: 'STUDIO_TOGGLE_LOOP', op: 'stop' })}
                          className="flex h-10 items-center justify-center rounded-lg bg-rose-600 text-white"
                          aria-label="Parar"
                        >
                          <Square className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex gap-2">
                    <input
                      value={newPlaylistName}
                      onChange={(e) => setNewPlaylistName(e.target.value)}
                      placeholder="Nome do novo carrossel 16:9..."
                      className="h-10 flex-1 rounded-xl border border-studio-border bg-studio-bg px-3 text-sm text-studio-text"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const name = newPlaylistName.trim();
                        if (!name) return;
                        const now = Date.now();
                        const plRec: StudioPlaylistRecord = {
                          id: makeId('pl'),
                          draft: {
                            id: makeId('pl'),
                            name,
                            format: '16:9',
                            items: activeArt
                              ? [{ id: makeId('pli'), artId: activeArt.id, durationSec: 8 }]
                              : [],
                            defaultTransition: 'fade',
                            repeat: true,
                            createdAt: now,
                            updatedAt: now,
                          },
                          published: null,
                          publishedAt: null,
                          updatedAt: now,
                        };
                        plRec.draft.id = plRec.id;
                        plRec.published = plRec.draft;
                        onOptimisticCatalog((prev) => ({
                          ...prev,
                          playlists: [plRec, ...prev.playlists],
                        }));
                        void onSendCommand({ action: 'STUDIO_UPSERT_PLAYLIST', record: plRec });
                        setNewPlaylistName('');
                      }}
                      className="h-10 shrink-0 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white"
                    >
                      Criar
                    </button>
                  </div>

                  <div className="space-y-2">
                    {catalog.playlists.map((pl) => {
                      const draft = pl.draft;
                      return (
                        <div
                          key={pl.id}
                          className="space-y-2 rounded-xl border border-studio-border bg-studio-bg p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="truncate text-sm font-semibold text-studio-text">
                                {draft.name}
                              </div>
                              <div className="text-xs text-studio-muted">
                                {draft.items.length} artes · {draft.format}
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  void onSendCommand({
                                    action: 'STUDIO_TOGGLE_LOOP',
                                    op: 'start',
                                    playlistId: pl.id,
                                  })
                                }
                                className="flex h-9 items-center gap-1 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white"
                              >
                                <Play className="h-3.5 w-3.5" /> Iniciar
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onOptimisticCatalog((prev) => ({
                                    ...prev,
                                    playlists: prev.playlists.filter((p) => p.id !== pl.id),
                                  }));
                                  void onSendCommand({
                                    action: 'STUDIO_DELETE_PLAYLIST',
                                    playlistId: pl.id,
                                  });
                                }}
                                className="flex h-9 w-9 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-500"
                                aria-label="Excluir loop"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                          {activeArt && (
                            <button
                              type="button"
                              onClick={() => {
                                const nextPl: StudioPlaylistRecord = {
                                  ...pl,
                                  updatedAt: Date.now(),
                                  draft: {
                                    ...draft,
                                    updatedAt: Date.now(),
                                    items: [
                                      ...draft.items,
                                      {
                                        id: makeId('pli'),
                                        artId: activeArt.id,
                                        durationSec: activeArt.defaultDurationSec,
                                      },
                                    ],
                                  },
                                };
                                nextPl.published = nextPl.draft;
                                onOptimisticCatalog((prev) => ({
                                  ...prev,
                                  playlists: prev.playlists.map((p) => (p.id === pl.id ? nextPl : p)),
                                }));
                                void onSendCommand({ action: 'STUDIO_UPSERT_PLAYLIST', record: nextPl });
                              }}
                              className="h-8 w-full rounded-lg border border-dashed border-studio-border text-xs font-medium text-studio-muted"
                            >
                              + Adicionar “{activeArt.name}” neste loop
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* OUTPUT / PUBLISH SHEET */}
              {sheet === 'output' && activeRecord && activeArt && (
                standaloneMode ? (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <span className="text-xs font-semibold text-studio-muted">Formato do arquivo</span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: 'png', label: 'PNG HD', hint: 'Alta nitidez' },
                            { id: 'png-transparent', label: 'PNG Transp.', hint: 'Sem fundo' },
                            { id: 'jpeg', label: 'JPG Leve', hint: 'WhatsApp' },
                          ] as Array<{ id: StudioExportMode; label: string; hint: string }>
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setExportMode(opt.id)}
                            className={`flex min-h-[48px] flex-col items-start justify-center rounded-xl border px-2.5 py-2 text-left ${
                              exportMode === opt.id
                                ? 'border-blue-500 bg-blue-600/15 text-studio-text'
                                : 'border-studio-border bg-studio-bg text-studio-body'
                            }`}
                          >
                            <span className="text-xs font-bold">{opt.label}</span>
                            <span className="text-[10px] text-studio-muted">{opt.hint}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <span className="text-xs font-semibold text-studio-muted">Resolução</span>
                      <div className="grid grid-cols-2 gap-2">
                        {([1, 2] as StudioExportScale[]).map((sc) => {
                          const dims = getStudioExportDimensions(activeArt.format, sc, activeArt);
                          return (
                            <button
                              key={sc}
                              type="button"
                              onClick={() => setExportScale(sc)}
                              className={`flex min-h-[48px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left ${
                                exportScale === sc
                                  ? 'border-blue-500 bg-blue-600/15 text-studio-text'
                                  : 'border-studio-border bg-studio-bg text-studio-body'
                              }`}
                            >
                              <span className="text-xs font-bold">
                                {sc === 1 ? '1× Nativo' : '2× Ultra-HD'}
                              </span>
                              <span className="text-[10px] text-studio-muted tabular-nums">
                                {dims.width}×{dims.height} px
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {pages.length >= 2 && (
                      <div className="space-y-2">
                        <span className="text-xs font-semibold text-studio-muted">
                          Páginas do carrossel ({pages.length} slides)
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setExportScope('current')}
                            className={`h-11 rounded-xl border text-xs font-semibold ${
                              exportScope === 'current'
                                ? 'border-blue-500 bg-blue-600/15 text-studio-text'
                                : 'border-studio-border bg-studio-bg text-studio-body'
                            }`}
                          >
                            Apenas este slide
                          </button>
                          <button
                            type="button"
                            onClick={() => setExportScope('all')}
                            className={`h-11 rounded-xl border text-xs font-semibold tabular-nums ${
                              exportScope === 'all'
                                ? 'border-blue-500 bg-blue-600/15 text-studio-text'
                                : 'border-studio-border bg-studio-bg text-studio-body'
                            }`}
                          >
                            Todo o carrossel ({pages.length})
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="space-y-2">
                      <button
                        type="button"
                        disabled={exportingImage}
                        onClick={() => void handleStandaloneImageExport('share')}
                        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-semibold text-white disabled:opacity-50"
                      >
                        {exportingImage ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Share2 className="h-4 w-4" />
                        )}
                        {batchProgress
                          ? `Gerando slide ${batchProgress.current} de ${batchProgress.total}...`
                          : exportingImage
                            ? 'Gerando imagem...'
                            : pages.length >= 2 && exportScope === 'all'
                              ? `Compartilhar ${pages.length} slides`
                              : 'Compartilhar / Salvar no Celular'}
                      </button>

                      <button
                        type="button"
                        disabled={exportingImage}
                        onClick={() => void handleStandaloneImageExport('download')}
                        className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-studio-border bg-studio-bg text-xs font-semibold text-studio-text disabled:opacity-50"
                      >
                        <Download className="h-4 w-4" />
                        {pages.length >= 2 && exportScope === 'all'
                          ? `Baixar todos os ${pages.length} slides`
                          : 'Baixar imagem direto'}
                      </button>
                    </div>

                    {exportNotice && (
                      <div className="rounded-xl border border-blue-500/35 bg-blue-600/10 px-3 py-2 text-xs font-medium text-studio-text">
                        {exportNotice}
                      </div>
                    )}

                    <div className="space-y-2 rounded-xl border border-studio-border bg-studio-bg p-3">
                      <div className="text-xs font-bold text-studio-text">
                        Transferir projeto editável (Celular ↔ PC)
                      </div>
                      <p className="text-[11px] text-studio-muted">
                        Salve o arquivo editável para abrir no Lumina da igreja sem perder fontes ou
                        camadas.
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => void exportStudioProjectBundle(activeRecord)}
                          className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-surface px-2.5 text-xs font-semibold text-studio-text"
                        >
                          <Download className="h-3.5 w-3.5 text-blue-500" /> Salvar .lumina-art
                        </button>
                        <label className="flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-surface px-2.5 text-xs font-semibold text-studio-text">
                          <FileUp className="h-3.5 w-3.5 text-blue-500" /> Importar arte
                          <input
                            type="file"
                            accept=".json,.lumina-art.json,application/json"
                            className="sr-only"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) void handleImportProjectJson(f);
                              e.currentTarget.value = '';
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => {
                        commitArtRecord(activeRecord, true);
                        void onSendCommand({
                          action: 'STUDIO_PROJECT_ART',
                          artId: activeRecord.id,
                          useDraft: true,
                        });
                        setSheet(null);
                      }}
                      className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-semibold text-white"
                    >
                      <Monitor className="h-4 w-4" /> Projetar agora no Telão (16:9)
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const next = publishArtRecord(activeRecord);
                          commitArtRecord(next, true);
                          void onSendCommand({ action: 'STUDIO_PUBLISH_ART', artId: activeRecord.id });
                        }}
                        className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/12 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                      >
                        <Check className="h-4 w-4" /> Publicar no PC
                      </button>
                      {activeRecord.published && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = unpublishArtRecord(activeRecord);
                            commitArtRecord(next, true);
                            void onSendCommand({ action: 'STUDIO_UNPUBLISH_ART', artId: activeRecord.id });
                          }}
                          className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-bg text-xs font-semibold text-studio-body"
                        >
                          Despublicar
                        </button>
                      )}
                    </div>

                    <div className="space-y-2 rounded-xl border border-studio-border bg-studio-bg p-3">
                      <div className="flex items-center gap-2 text-xs font-semibold text-studio-text">
                        <Radio className="h-4 w-4 text-pink-500" />
                        Live Instagram (9:16)
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            void onSendCommand({
                              action: 'STUDIO_SET_ART_916',
                              artId: activeRecord.id,
                              asOverlay: false,
                            });
                            setSheet(null);
                          }}
                          className={`h-10 rounded-lg border text-xs font-semibold ${
                            activeArt916Id === activeRecord.id && !activeArt916AsOverlay
                              ? 'border-pink-500 bg-pink-600 text-white'
                              : 'border-studio-border bg-studio-surface'
                          }`}
                        >
                          Tela cheia 9:16
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void onSendCommand({
                              action: 'STUDIO_SET_ART_916',
                              artId: activeRecord.id,
                              asOverlay: true,
                            });
                            setSheet(null);
                          }}
                          className={`h-10 rounded-lg border text-xs font-semibold ${
                            activeArt916Id === activeRecord.id && activeArt916AsOverlay
                              ? 'border-pink-500 bg-pink-600 text-white'
                              : 'border-studio-border bg-studio-surface'
                          }`}
                        >
                          Overlay na câmera
                        </button>
                      </div>
                      {activeArt916Id && (
                        <button
                          type="button"
                          onClick={() =>
                            void onSendCommand({ action: 'STUDIO_SET_ART_916', artId: null })
                          }
                          className="h-9 w-full rounded-lg border border-rose-500/30 bg-rose-500/10 text-xs font-semibold text-rose-500"
                        >
                          Remover arte da Live
                        </button>
                      )}
                    </div>
                  </div>
                )
              )}
              {/* STYLES 1-CLICK REMIX SHEET */}
              {sheet === 'styles' && activeArt && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-studio-border bg-studio-bg p-3">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-studio-text">Identidade da Igreja</div>
                      <div className="truncate text-[11px] text-studio-muted">
                        Aplica cores e fontes da marca em 1 toque
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleApplySavedBrandKit('all')}
                      className="h-10 shrink-0 rounded-xl bg-blue-600 px-3.5 text-xs font-semibold text-white whitespace-nowrap"
                    >
                      Aplicar Marca
                    </button>
                  </div>
                  <StudioStylesPanel
                    pageCount={pages.length}
                    onApplyStyle={handleApplyDesignStyle}
                  />
                </div>
              )}

              {/* ELEMENTS & STICKERS SHEET */}
              {sheet === 'elements' && activeArt && (
                <MobileElementsSheet
                  onAddLayer={handleAddLayer}
                  onAddGraphic={handleAddGraphic}
                  onAddEffect={handleAddEffect}
                />
              )}

              {/* VISUAL FONT PICKER SHEET */}
              {sheet === 'font' && selectedLayer && (
                <MobileFontPickerSheet
                  selectedFont={selectedLayer.style.fontFamily ?? 'sans'}
                  sampleText={selectedLayer.text}
                  onSelectFont={(font) => {
                    updateLayer(
                      selectedLayer.id,
                      (l) => ({ ...l, style: { ...l.style, fontFamily: font } }),
                      true
                    );
                  }}
                />
              )}

              {/* CANVA-STYLE DOCUMENT & BRAND COLOR SHEET */}
              {sheet === 'color' && activeArt && selectedLayer && (
                <MobileColorSheet
                  art={activeArt}
                  layer={selectedLayer}
                  target={colorTarget}
                  onTargetChange={setColorTarget}
                  documentColors={documentColors}
                  onUpdateLayer={(updater, immediate) =>
                    updateLayer(selectedLayer.id, updater, immediate)
                  }
                />
              )}

              {/* PHOTO FILTERS / MASKS / TEXT SHADOWS & FX SHEET */}
              {sheet === 'effects' && activeArt && selectedLayer && (
                <MobileEffectsSheet
                  layer={selectedLayer}
                  art={activeArt}
                  accentColor={activeArt.accentColor}
                  onUpdateLayer={(updater, immediate) =>
                    updateLayer(selectedLayer.id, updater, immediate)
                  }
                  onOpenPhotoReplace={
                    selectedLayer.kind === 'image'
                      ? () => {
                          setMediaTarget('layer');
                          setSheet('media');
                        }
                      : undefined
                  }
                />
              )}

              {/* BACKGROUND, TEXTURES, PATTERNS & ATMOSPHERE FX SHEET */}
              {sheet === 'bgfx' && activeArt && (
                <MobileBackgroundFxSheet
                  background={activeArt.background}
                  onUpdateBg={updateBg}
                  onOpenPhotosTab={() => {
                    setMediaTarget('bg');
                    setSheet('media');
                  }}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* 1-Click Magic Resize Modal */}
      <StudioMagicResizeModal
        open={magicResizeOpen}
        art={activeArt}
        onClose={() => setMagicResizeOpen(false)}
        onConvertInPlace={handleMagicConvertInPlace}
        onCreateMagicCopies={handleMagicCreateCopies}
      />

      {/* Full-size Template Preview Modal */}
      {previewTemplate && previewTemplateArt && (
        <div
          className="fixed inset-0 z-[75] flex flex-col justify-between bg-black/90 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={`Pré-visualização de ${previewTemplate.name}`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h4 className="truncate text-sm font-bold text-white">{previewTemplate.name}</h4>
              <p className="truncate text-xs text-zinc-400">
                {STUDIO_CATEGORY_LABELS[previewTemplate.category]} · {newArtFormat}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPreviewTemplateId(null)}
              aria-label="Fechar pré-visualização"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="my-3 grid shrink-0 grid-cols-4 gap-1.5">
            {STUDIO_FORMAT_ORDER.map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setNewArtFormat(fmt)}
                className={`h-11 rounded-xl border text-xs font-bold ${
                  newArtFormat === fmt
                    ? 'border-blue-500 bg-blue-600 text-white'
                    : 'border-white/15 bg-white/5 text-zinc-300'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>

          <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden py-1">
            <div
              className={`relative overflow-hidden rounded-xl border border-white/15 bg-black shadow-2xl ${
                getStudioFormatMeta(newArtFormat).aspectClass
              }`}
              style={{
                width:
                  newArtFormat === '9:16'
                    ? 'min(100%, 260px)'
                    : newArtFormat === '16:9'
                      ? 'min(100%, 480px)'
                      : 'min(100%, 340px)',
                maxHeight: '100%',
              }}
            >
              <div className="pointer-events-none absolute inset-0">
                <StudioArtCanvas
                  art={previewTemplateArt}
                  pixConfig={pixConfig}
                  instagramConfig={instagramConfig}
                  churchLogoId={churchLogoId}
                  churchName={churchName}
                  isPreview
                />
              </div>
            </div>
          </div>

          <div className="mt-3 space-y-2.5 pt-1">
            <p className="text-center text-xs text-zinc-300">{previewTemplate.description}</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPreviewTemplateId(null)}
                className="h-11 flex-1 rounded-xl border border-white/15 bg-white/10 text-xs font-semibold text-white"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={() => handleCreateFromTemplate(previewTemplate.id, newArtFormat)}
                className="flex h-11 flex-[2] items-center justify-center gap-1.5 rounded-xl bg-blue-600 text-sm font-semibold text-white"
              >
                <Sparkles className="h-4 w-4" /> Usar este modelo
              </button>
            </div>
          </div>
        </div>
      )}
      <StudioPsdBlueprintModal
        open={psdBlueprintOpen}
        onClose={() => setPsdBlueprintOpen(false)}
        onImportedRecords={(records) => {
          if (records.length === 0) return;
          for (const rec of records) {
            if (onImportArtRecord) {
              onImportArtRecord(rec);
            } else {
              commitArtRecord(rec, true);
            }
          }
          const first = records[0];
          setActiveArtId(first.id);
          setSelectedLayerId(null);
          setSheet(null);
          setScreenMode('editor');
          showSavedFeedback(2200);
        }}
        onUpdateImportedRecords={(records) => {
          if (records.length === 0) return;
          for (const rec of records) {
            if (onImportArtRecord) {
              onImportArtRecord(rec);
            } else {
              commitArtRecord(rec, true);
            }
          }
          showSavedFeedback(1800);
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
          updateLayer(
            cutoutBrushLayerId,
            (prev) => ({
              ...prev,
              mediaId,
              imageOriginalMediaId: prev.imageOriginalMediaId ?? originalMediaId,
              imageCutoutApplied: true,
              imageAutoCutout: false,
            }),
            true
          );
          setCutoutBrushLayerId(null);
          showSavedFeedback(1800);
        }}
        onRevertOriginal={() => {
          if (!cutoutBrushLayerId) return;
          updateLayer(
            cutoutBrushLayerId,
            (prev) => ({
              ...prev,
              mediaId: prev.imageOriginalMediaId ?? prev.mediaId,
              imageOriginalMediaId: undefined,
              imageCutoutApplied: false,
              imageAutoCutout: false,
              imageUpscaleFactor: undefined,
            }),
            true
          );
          setCutoutBrushLayerId(null);
          showSavedFeedback(1600);
        }}
      />
      <StudioSeriesGeneratorModal
        open={seriesModalOpen}
        baseArt={activeArt}
        onClose={() => setSeriesModalOpen(false)}
        onGenerated={(records) => {
          if (records.length === 0) return;
          for (const rec of records) {
            if (onImportArtRecord) {
              onImportArtRecord(rec);
            } else {
              commitArtRecord(rec, true);
            }
          }
          setActiveArtId(records[0].id);
          setSelectedLayerId(null);
          setSheet(null);
          setScreenMode('editor');
          showSavedFeedback(2200);
        }}
      />
    </div>
  );
}
