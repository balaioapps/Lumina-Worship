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
  Copy,
  Crosshair,
  Download,
  Eye,
  EyeOff,
  FileUp,
  FolderOpen,
  Hand,
  Image as ImageIcon,
  Italic,
  Layers,
  Loader2,
  Lock,
  Maximize2,
  Monitor,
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
  STUDIO_TEMPLATES,
  createArtFromTemplate,
  createEffectLayer,
  createGraphicLayer,
} from '../../data/studioTemplates';
import { useCustomMediaUrl } from '../../hooks/useCustomMediaUrl';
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
  extractArtQuickPalette,
  getClampedLayerBoxPct,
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
import type {
  CustomMediaBg,
  InstagramConfig,
  PixOfferConfig,
  PresentationMediaItem,
  RemoteCommandPayload,
} from '../../types/worship';
import { StudioArtCanvas } from '../studio/StudioArtCanvas';
import { StudioFloatingBar } from '../studio/StudioFloatingBar';
import { StudioLayerThumbnail } from '../studio/StudioLayerThumbnail';
import { StudioMagicResizeModal } from '../studio/StudioMagicResizeModal';
import { StudioPrecisionNudgePad } from '../studio/StudioPrecisionNudgePad';
import { StudioPsdBlueprintModal } from '../studio/StudioPsdBlueprintModal';
import { StudioQuickFlyerForm } from '../studio/StudioQuickFlyerForm';
import { StudioSpeakerSwapPanel } from '../studio/StudioSpeakerSwapPanel';
import { saveCustomMediaFile } from '../../lib/mediaStorage';
import { getLayersAtPointPct } from '../../lib/studioFlyerQuickEdit';
import { convertPsdImageLayerToTextLayer } from '../../lib/studioPsdImporter';
import { useLongPressAction } from '../../hooks/useLongPressAction';
import { StudioStylesPanel } from '../studio/StudioStylesPanel';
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

type StudioSheet =
  | null
  | 'quick'
  | 'speaker'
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
  const now = Date.now();
  return {
    id: makeId('art'),
    name: `Arte ${format}`,
    category: 'aviso',
    format,
    accentColor: '#3b82f6',
    background: {
      kind: 'gradient',
      themeId: 'aurora-royal',
      solidColor: '#0b1220',
      gradientColors: ['#091224', '#16356b', '#0b1220'],
      gradientAngle: 135,
      gradientStyle: 'linear',
      gradientAnimated: false,
      mediaId: null,
      scrimOpacity: 0.25,
      blurPx: 0,
      motionSpeed: 0.85,
    },
    layers: [
      {
        id: makeId('layer'),
        name: 'Título Principal',
        kind: 'text',
        x: 10,
        y: 36,
        width: 80,
        height: 22,
        rotation: 0,
        opacity: 1,
        zIndex: 1,
        visible: true,
        locked: false,
        text: 'Seu título aqui',
        style: {
          fontFamily: 'montserrat',
          fontWeight: 700,
          fontSizeCqw: format === '9:16' ? 7.5 : 5.5,
          textAlign: 'center',
          color: '#ffffff',
          textShadow: true,
          lineHeight: 1.15,
        },
        anim: {
          entrance: 'fade',
          entranceDelayMs: 0,
          entranceDurationMs: 550,
          loop: 'none',
          loopDurationSec: 4,
        },
      },
    ],
    defaultDurationSec: 8,
    transition: 'fade',
    createdAt: now,
    updatedAt: now,
  };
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
}: MobileStudioTouchProps) {
  const [activeArtId, setActiveArtId] = useState<string | null>(() => catalog.arts[0]?.id ?? null);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [sheet, setSheet] = useState<StudioSheet>(null);
  const [formatFilter, setFormatFilter] = useState<'all' | StudioFormat>('all');
  const [newArtFormat, setNewArtFormat] = useState<StudioFormat>(
    standaloneMode ? '4:5' : '16:9'
  );
  const [galleryQuery, setGalleryQuery] = useState('');
  const [templateQuery, setTemplateQuery] = useState('');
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
  const [showNudgePad, setShowNudgePad] = useState(false);
  const [showAlignMenu, setShowAlignMenu] = useState(false);
  const [showMaskMenu, setShowMaskMenu] = useState(false);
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
  const [stageZoom, setStageZoom] = useState<number>(1);
  const [stagePanMode, setStagePanMode] = useState(false);
  const [layerStackPicker, setLayerStackPicker] = useState<{ layerIds: string[] } | null>(null);
  const [showSafeZone, setShowSafeZone] = useState(false);
  const [magicResizeOpen, setMagicResizeOpen] = useState(false);
  const [psdBlueprintOpen, setPsdBlueprintOpen] = useState(false);
  const newBtnLongPress = useLongPressAction({
    durationMs: 4000,
    revealDelayMs: 450,
    onTrigger: () => setPsdBlueprintOpen(true),
  });
  const [colorTarget, setColorTarget] = useState<MobileColorTarget>('text');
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
  }, []);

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
    startAngle: number;
    centerX: number;
    centerY: number;
    stageW: number;
    stageH: number;
    hasMoved: boolean;
    historyPushed: boolean;
  } | null>(null);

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
  const selectedLayer = useMemo(
    () => activeArt?.layers.find((l) => l.id === selectedLayerId) ?? null,
    [activeArt, selectedLayerId]
  );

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
    // Tap reached the stage background (not intercepted by an unlocked layer overlay) → deselect cleanly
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

    // Direct visible bounding-box selection: 1 tap immediately selects the touched layer and prepares drag
    const targetLayer = layer;
    if (targetLayer.locked) return;

    if (selectedLayerId !== targetLayer.id) {
      setSelectedLayerId(targetLayer.id);
    }

    // Long-press on overlapping spot reveals "Camadas neste ponto" picker without opening Layers sheet
    cancelLongPressStackTimer();
    if (mode === 'move' && activeArt) {
      const tapXPct = ((e.clientX - rect.left) / rect.width) * 100;
      const tapYPct = ((e.clientY - rect.top) / rect.height) * 100;
      const stacked = getLayersAtPointPct(activeArt, tapXPct, tapYPct);
      if (stacked.length > 1) {
        const stackedIds = stacked.map((l) => l.id);
        longPressStackTimerRef.current = window.setTimeout(() => {
          longPressStackTimerRef.current = null;
          if (dragRef.current && !dragRef.current.hasMoved) {
            dragRef.current = null;
            triggerStudioHaptic('medium');
            setLayerStackPicker({ layerIds: stackedIds });
          }
        }, 420);
      }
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
          ? Math.max(1.2, Math.min(28, Math.round(pinch.origFontSize * factor * 10) / 10))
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
      const rawX = Math.max(-95, Math.min(95, drag.origX + dxPct));
      const rawY = Math.max(-95, Math.min(95, drag.origY + dyPct));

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
          triggerStudioHaptic('light');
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
    } else {
      const corner = drag.corner ?? 'se';
      let nextX = drag.origX;
      let nextY = drag.origY;
      let nextW = drag.origW;
      let nextH = drag.origH;

      if (corner === 'se') {
        nextW = Math.max(6, Math.min(220, drag.origW + dxPct));
        nextH = Math.max(4, Math.min(220, drag.origH + dyPct));
      } else if (corner === 'sw') {
        nextW = Math.max(6, Math.min(220, drag.origW - dxPct));
        nextX = drag.origX + (drag.origW - nextW);
        nextH = Math.max(4, Math.min(220, drag.origH + dyPct));
      } else if (corner === 'ne') {
        nextW = Math.max(6, Math.min(220, drag.origW + dxPct));
        nextH = Math.max(4, Math.min(220, drag.origH - dyPct));
        nextY = drag.origY + (drag.origH - nextH);
      } else {
        nextW = Math.max(6, Math.min(220, drag.origW - dxPct));
        nextX = drag.origX + (drag.origW - nextW);
        nextH = Math.max(4, Math.min(220, drag.origH - dyPct));
        nextY = drag.origY + (drag.origH - nextH);
      }

      setGestureHud(`${Math.round(nextW)}% × ${Math.round(nextH)}%`);
      updateLayer(
        drag.layerId,
        (l) => ({
          ...l,
          x: Math.round(nextX * 10) / 10,
          y: Math.round(nextY * 10) / 10,
          width: Math.round(nextW * 10) / 10,
          height: Math.round(nextH * 10) / 10,
        }),
        false,
        true
      );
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
        if (isPsdTextImg) {
          updateLayer(tapped.id, (l) => convertPsdImageLayerToTextLayer(l), true);
        }
        setEditingLayerId(tapped.id);
        triggerStudioHaptic('light');
      } else if (tapped) {
        setSelectedLayerId(tapped.id);
        lastTapRef.current = { layerId: tapped.id, ts: now };
      }
    }

    if (pointersRef.current.size === 0 || hadPinch) {
      setSnapGuides({ cx: false, cy: false, lx: null, ly: null });
      setActiveGuides([]);
      setGestureHud(null);
      setIsInteracting(false);
      if ((hadPinch || (hadDrag && drag?.hasMoved)) && activeRecord) {
        commitArtRecord(activeRecord, true);
      }
    }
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
  };

  const handleDuplicateArt = (rec: StudioArtRecord) => {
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
    setActiveArtId(nextRec.id);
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
    const layer = createEffectLayer(variant, activeArt.format, maxZ + 1, activeArt.accentColor);
    updateActiveArt((art) => ({ ...art, layers: [...art.layers, layer] }), true);
    setSelectedLayerId(layer.id);
    setSheet(null);
  };

  const handleDuplicateSelectedLayer = () => {
    if (!activeArt || !selectedLayer) return;
    const maxZ = activeArt.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
    const copy: StudioLayer = {
      ...JSON.parse(JSON.stringify(selectedLayer)),
      id: makeId('layer'),
      name: `${selectedLayer.name} (cópia)`,
      x: Math.min(82, selectedLayer.x + 4),
      y: Math.min(82, selectedLayer.y + 4),
      zIndex: maxZ + 1,
    };
    updateActiveArt((art) => ({ ...art, layers: [...art.layers, copy] }), true);
    setSelectedLayerId(copy.id);
  };

  const handleConvertPsdTextLayer = (layerId: string) => {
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
    if (!selectedLayer) return;
    updateLayer(
      selectedLayer.id,
      (l) => {
        const nextX = Math.max(-95, Math.min(95, Number((l.x + dx).toFixed(1))));
        const nextY = Math.max(-95, Math.min(95, Number((l.y + dy).toFixed(1))));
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
        const nextW = Math.max(4, Math.min(220, Math.round(l.width * factor * 10) / 10));
        const nextH = Math.max(4, Math.min(220, Math.round(l.height * factor * 10) / 10));
        const cx = l.x + l.width / 2;
        const cy = l.y + l.height / 2;
        return {
          ...l,
          x: Math.round((cx - nextW / 2) * 10) / 10,
          y: Math.round((cy - nextH / 2) * 10) / 10,
          width: nextW,
          height: nextH,
          style:
            typeof l.style.fontSizeCqw === 'number'
              ? {
                  ...l.style,
                  fontSizeCqw: Math.max(
                    1.2,
                    Math.min(28, Math.round(l.style.fontSizeCqw * factor * 10) / 10)
                  ),
                }
              : l.style,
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

  const filteredTemplates = useMemo(() => {
    const q = templateQuery.trim().toLowerCase();
    return STUDIO_TEMPLATES.filter((t) => {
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
  }, [templateQuery, templateCategory]);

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
      {/* Compact Studio Sub-header */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-1.5 border-b border-studio-border bg-studio-surface px-2.5">
        <button
          type="button"
          onClick={() => setSheet('gallery')}
          className="flex h-10 min-w-0 items-center gap-1.5 rounded-lg px-1.5 text-left hover:bg-studio-elevated"
        >
          <FolderOpen className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
          <span className="truncate text-xs font-bold text-studio-text">
            {activeArt ? activeArt.name : 'Sem arte aberta'}
          </span>
          {activeArt && (
            <span className="shrink-0 text-[11px] font-medium text-studio-muted tabular-nums">
              · {'isCustom' in activeFormatMeta && activeFormatMeta.isCustom
                ? `${activeFormatMeta.width}×${activeFormatMeta.height}`
                : activeArt.format}
            </span>
          )}
        </button>

        <div className="flex shrink-0 items-center gap-1">
          {savedFeedback && (
            <span className="mr-0.5 inline-flex items-center gap-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
              <Check className="h-3.5 w-3.5" />
            </span>
          )}
          {activeArt && (
            <>
              <button
                type="button"
                onClick={handleUndo}
                disabled={!historyState.canUndo}
                aria-label="Desfazer"
                title="Desfazer"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-studio-border bg-studio-elevated text-studio-text disabled:opacity-35"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={!historyState.canRedo}
                aria-label="Refazer"
                title="Refazer"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-studio-border bg-studio-elevated text-studio-text disabled:opacity-35"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setStageZoom((z) => (z < 1.4 ? 1.5 : z < 2 ? 2.2 : 1))
                }
                aria-label="Alternar zoom do palco"
                title="Zoom do palco"
                className={`flex h-9 min-w-[36px] shrink-0 items-center justify-center rounded-lg border px-1.5 text-[11px] font-bold tabular-nums ${
                  stageZoom > 1
                    ? 'border-blue-500 bg-blue-600 text-white'
                    : 'border-studio-border bg-studio-elevated text-studio-text'
                }`}
              >
                {stageZoom === 1 ? '1×' : `${stageZoom.toFixed(1)}×`}
              </button>
              <button
                type="button"
                onClick={() => setMagicResizeOpen(true)}
                aria-label="Redimensionamento Mágico"
                title="Redimensionamento Mágico"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-studio-border bg-studio-elevated text-blue-500"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}
          <button
            type="button"
            {...newBtnLongPress.handlers}
            onClick={() => {
              if (newBtnLongPress.shouldSuppressClick()) return;
              setSheet('templates');
            }}
            className="relative flex h-9 items-center gap-1 overflow-hidden rounded-lg bg-blue-600 px-2.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 select-none"
          >
            <Plus className="h-3.5 w-3.5" /> Nova
            {newBtnLongPress.holdProgress > 0 && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-0 bottom-0 h-[3px] bg-white/80"
                style={{ width: `${Math.round(newBtnLongPress.holdProgress * 100)}%` }}
              />
            )}
          </button>
          {activeArt && (
            <button
              type="button"
              onClick={() => {
                setExportNotice(null);
                setSheet('output');
              }}
              className="flex h-9 items-center gap-1 rounded-lg border border-studio-border bg-studio-elevated px-2.5 text-xs font-semibold text-studio-text whitespace-nowrap shrink-0"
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
          )}
        </div>
      </div>

      {/* Quick Format Switcher with Auto-Reflow (single clean bar) */}
      {activeArt && (
        <div className="flex shrink-0 items-center justify-between gap-1 overflow-x-auto border-b border-studio-border/70 bg-studio-bg/95 px-2.5 py-1 backdrop-blur [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="flex items-center gap-1">
            <span className="mr-0.5 text-[10px] font-mono uppercase tracking-wider text-studio-muted">
              Formato:
            </span>
            {(
              [
                { id: '4:5', label: 'Feed 4:5' },
                { id: '9:16', label: 'Story 9:16' },
                { id: '1:1', label: 'Quadrado' },
                { id: '16:9', label: 'Telão 16:9' },
              ] as const
            ).map((f) => {
              const active = activeArt.format === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => handleMagicConvertInPlace(f.id)}
                  className={`h-7 rounded-md px-2 text-[11px] transition-all whitespace-nowrap ${
                    active
                      ? 'border border-cyan-500/50 bg-cyan-500/20 font-semibold text-cyan-300 shadow-[0_0_10px_rgba(6,182,212,0.2)]'
                      : 'border border-studio-border/60 bg-studio-surface font-medium text-studio-muted hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setMagicResizeOpen(true)}
            className="flex h-7 shrink-0 items-center gap-1 rounded-md border border-studio-border bg-studio-surface px-2 text-[10px] font-medium text-studio-muted hover:text-white"
            title="Gerar cópias em múltiplos formatos"
          >
            <Sparkles className="h-3 w-3 text-amber-400" />
            Cópias
          </button>
        </div>
      )}

      {/* Multi-page Carousel Strip (compact when single slide to maximize canvas height) */}
      {activeArt && (
        <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-studio-border/70 bg-studio-rail px-2.5 py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {pages.map((p, idx) => {
            const active = p.id === activePageId;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setEditingLayerId(null);
                  setSelectedLayerId(null);
                  updateActiveArt((art) => selectArtPage(art, p.id), true);
                }}
                className={`flex h-7 shrink-0 items-center rounded-md px-2 text-[11px] font-semibold whitespace-nowrap tabular-nums ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'border border-studio-border bg-studio-surface text-studio-muted'
                }`}
              >
                Slide {idx + 1}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => updateActiveArt((art) => addArtPage(art), true)}
            className="flex h-7 shrink-0 items-center gap-1 rounded-md border border-dashed border-studio-border px-2 text-[11px] font-medium text-studio-muted whitespace-nowrap"
          >
            <Plus className="h-3 w-3" /> Slide
          </button>
          {pages.length > 1 && activePageId && (
            <button
              type="button"
              onClick={() => updateActiveArt((art) => duplicateArtPage(art, activePageId), true)}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-studio-border text-studio-muted"
              aria-label="Duplicar slide"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
          )}
          {pages.length > 1 && activePageId && (
            <button
              type="button"
              onClick={() => updateActiveArt((art) => deleteArtPage(art, activePageId), true)}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-rose-500/30 text-rose-500"
              aria-label="Excluir slide"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Main Interactive Touch Stage */}
      <div
        ref={stageViewportRef}
        className={`relative flex min-h-0 flex-1 bg-studio-bg p-2.5 ${
          stageZoom > 1 ? 'overflow-auto' : 'overflow-hidden'
        }`}
        onClick={() => {
          setSelectedLayerId(null);
          setEditingLayerId(null);
        }}
      >
        {gestureHud && (
          <div className="pointer-events-none fixed left-1/2 top-16 z-30 -translate-x-1/2 rounded-lg border border-white/15 bg-black/80 px-2.5 py-1 text-[11px] font-bold text-white shadow-lg tabular-nums">
            {gestureHud}
          </div>
        )}

        {layerStackPicker && activeArt && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="fixed left-1/2 top-16 z-40 w-[min(88vw,280px)] -translate-x-1/2 rounded-2xl border border-studio-border bg-studio-surface/95 p-2.5 shadow-2xl backdrop-blur-md"
          >
            <div className="mb-1.5 flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-studio-text">
                Camadas neste ponto · {layerStackPicker.layerIds.length}
              </span>
              <button
                type="button"
                onClick={() => setLayerStackPicker(null)}
                aria-label="Fechar seletor de camadas"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-studio-muted hover:text-studio-text"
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
                        ? 'border-blue-500 bg-blue-600/15 font-semibold text-blue-400'
                        : 'border-studio-border bg-studio-bg text-studio-text hover:border-blue-500/60'
                    }`}
                  >
                    <span className="truncate">{ly.name || ly.kind}</span>
                    <span className="shrink-0 text-[11px] text-studio-muted">
                      {ly.locked ? 'Destravar' : ly.kind === 'image' ? 'Foto' : ly.kind === 'text' ? 'Texto' : ly.kind}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {!activeArt ? (
          <div className="m-auto flex max-w-xs flex-col items-center gap-3 text-center">
            <Sparkles className="h-8 w-8 text-blue-500" />
            <div className="space-y-1">
              <p className="text-sm font-bold text-studio-text">Estúdio de Mídia</p>
              <p className="text-xs text-studio-muted">
                {standaloneMode
                  ? 'Crie uma arte do zero ou escolha um template pronto. Tudo fica salvo neste aparelho.'
                  : 'Crie uma arte do zero ou escolha um template pronto. Tudo salva direto no PC.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setSheet('templates')}
                className="flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white"
              >
                <Plus className="h-4 w-4" /> Criar primeira arte
              </button>
              {standaloneMode && (
                <label className="flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-studio-border bg-studio-surface px-4 text-xs font-semibold text-studio-text">
                  <FileUp className="h-4 w-4 text-blue-500" /> Importar arquivo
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
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={endLayerDrag}
            onPointerCancel={endLayerDrag}
            className="relative m-auto shrink-0 overflow-hidden rounded-xl border border-studio-border shadow-xl"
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
              selectedLayerIds={selectedLayerId ? [selectedLayerId] : undefined}
              editingLayerId={editingLayerId}
              onFinishInlineEdit={(layerId, nextText) => {
                updateLayer(layerId, (l) => ({ ...l, text: nextText }), true);
                setEditingLayerId(null);
              }}
              onCancelInlineEdit={() => setEditingLayerId(null)}
              renderLayerOverlay={(layer) => {
                if (!layer.visible || layer.locked) return null;
                const isSelected = layer.id === selectedLayerId;
                const isThinText =
                  layer.height < 6 &&
                  (layer.kind === 'text' || layer.kind === 'badge' || Boolean(layer.psdTextData));
                return (
                  <div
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
                  {/* Clamped selection frame + reachable 4-corner, move & rotate handles */}
                  {selectedLayer &&
                    selectedLayer.visible &&
                    !selectedLayer.locked &&
                    editingLayerId !== selectedLayer.id && (() => {
                      const box = getClampedLayerBoxPct(selectedLayer);
                      const handleBtnCls =
                        'pointer-events-auto absolute flex h-10 w-10 items-center justify-center rounded-full';
                      const dotCls =
                        'flex h-4 w-4 items-center justify-center rounded-full border-2 border-white bg-blue-600 shadow-lg';
                      return (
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
                          {/* Always-reachable Move + Rotate handles (works even for layers behind others) */}
                          <div
                            className={`pointer-events-auto absolute left-1/2 flex -translate-x-1/2 items-center gap-1.5 ${
                              box.bottom > 86 ? 'top-2' : '-bottom-11'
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
      </div>

      {/* Precision Layer Alignment Bar */}
      {selectedLayer && showAlignMenu && (
        <div className="flex h-11 shrink-0 items-center gap-1 overflow-x-auto border-t border-cyan-500/30 bg-cyan-950/40 px-3 backdrop-blur animate-in fade-in slide-in-from-bottom-2 duration-150">
          <span className="mr-1 shrink-0 font-mono text-[10px] uppercase tracking-wider text-cyan-300">
            Alinhar:
          </span>
          <button
            type="button"
            onClick={() => handleAlignLayer('center-h')}
            className="flex h-7 shrink-0 items-center gap-1 rounded border border-studio-border/50 bg-studio-surface/80 px-2 text-[11px] font-medium text-studio-text hover:bg-studio-surface"
          >
            Centro H
          </button>
          <button
            type="button"
            onClick={() => handleAlignLayer('center-v')}
            className="flex h-7 shrink-0 items-center gap-1 rounded border border-studio-border/50 bg-studio-surface/80 px-2 text-[11px] font-medium text-studio-text hover:bg-studio-surface"
          >
            Centro V
          </button>
          <button
            type="button"
            onClick={() => handleAlignLayer('center-both')}
            className="flex h-7 shrink-0 items-center gap-1 rounded border border-cyan-400/50 bg-cyan-600/30 px-2 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-600/40"
          >
            Centro Total
          </button>
          <button
            type="button"
            onClick={() => handleAlignLayer('align-left')}
            className="flex h-7 shrink-0 items-center gap-1 rounded border border-studio-border/50 bg-studio-surface/80 px-2 text-[11px] font-medium text-studio-text hover:bg-studio-surface"
          >
            Esquerda
          </button>
          <button
            type="button"
            onClick={() => handleAlignLayer('align-right')}
            className="flex h-7 shrink-0 items-center gap-1 rounded border border-studio-border/50 bg-studio-surface/80 px-2 text-[11px] font-medium text-studio-text hover:bg-studio-surface"
          >
            Direita
          </button>
          <button
            type="button"
            onClick={() => handleAlignLayer('align-top')}
            className="flex h-7 shrink-0 items-center gap-1 rounded border border-studio-border/50 bg-studio-surface/80 px-2 text-[11px] font-medium text-studio-text hover:bg-studio-surface"
          >
            Topo
          </button>
          <button
            type="button"
            onClick={() => handleAlignLayer('align-bottom')}
            className="flex h-7 shrink-0 items-center gap-1 rounded border border-studio-border/50 bg-studio-surface/80 px-2 text-[11px] font-medium text-studio-text hover:bg-studio-surface"
          >
            Base
          </button>
          <button
            type="button"
            onClick={() => setShowAlignMenu(false)}
            className="ml-auto flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-studio-muted hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Precision Nudge / Position D-Pad Drawer (Thumb Zone, 44px targets) */}
      {selectedLayer && showNudgePad && (
        <div className="shrink-0 border-t border-studio-border bg-studio-panel px-3 py-2.5 backdrop-blur">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-studio-text">
              Ajuste Fino · {selectedLayer.name}
            </span>
            <button
              type="button"
              onClick={() => setShowNudgePad(false)}
              aria-label="Fechar ajuste fino"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-studio-muted hover:text-studio-text"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <StudioPrecisionNudgePad
            layer={selectedLayer}
            variant="mobile"
            onNudge={handleNudgeLayer}
            onScaleDelta={handleScaleLayerDelta}
            onRotateDelta={handleRotateLayerDelta}
            onResetRotation={() =>
              updateLayer(selectedLayer.id, (l) => ({ ...l, rotation: 0 }), true)
            }
            onCenterH={() => handleAlignLayer('center-h')}
            onCenterV={() => handleAlignLayer('center-v')}
            onCenterBoth={() => handleAlignLayer('center-both')}
          />
        </div>
      )}

      {/* Quick Mask Picker Bar + Adjustable Bottom Fade */}
      {selectedLayer && showMaskMenu && (
        <div className="shrink-0 space-y-2 border-t border-cyan-500/30 bg-studio-panel px-3 py-2 backdrop-blur">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <span className="mr-1 shrink-0 font-mono text-[10px] uppercase tracking-wider text-cyan-300">
              Máscara:
            </span>
            {(
              [
                { id: 'none', label: 'Nenhum' },
                { id: 'fade-bottom', label: 'Degradê Base' },
                { id: 'circle', label: 'Círculo' },
                { id: 'squircle', label: 'Superelipse' },
                { id: 'arch', label: 'Arco' },
                { id: 'diamond', label: 'Losango' },
                { id: 'hexagon', label: 'Hexágono' },
              ] as const
            ).map((m) => {
              const isCur =
                (selectedLayer.style.clipMask || selectedLayer.imageMask || 'none') === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleSetClipMask(m.id)}
                  className={`min-h-[36px] shrink-0 rounded-lg px-2.5 text-[11px] font-medium transition-all whitespace-nowrap ${
                    isCur
                      ? 'border border-blue-500 bg-blue-600 font-semibold text-white'
                      : 'border border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setShowMaskMenu(false)}
              aria-label="Fechar máscaras"
              className="ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-studio-muted hover:text-studio-text"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {(selectedLayer.style.clipMask || selectedLayer.imageMask) === 'fade-bottom' && (
            <div className="grid grid-cols-2 gap-3 border-t border-studio-border pt-2">
              <label className="block">
                <div className="mb-0.5 flex items-center justify-between text-[11px]">
                  <span className="text-studio-muted">Altura do corte</span>
                  <span className="font-mono tabular-nums text-studio-text">
                    {Math.round(selectedLayer.imageFadeStart ?? 38)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={85}
                  step={1}
                  value={selectedLayer.imageFadeStart ?? 38}
                  onChange={(e) =>
                    updateLayer(
                      selectedLayer.id,
                      (l) => ({ ...l, imageFadeStart: Number(e.target.value) }),
                      true
                    )
                  }
                  className="w-full accent-blue-500"
                />
              </label>
              <label className="block">
                <div className="mb-0.5 flex items-center justify-between text-[11px]">
                  <span className="text-studio-muted">Suavidade</span>
                  <span className="font-mono tabular-nums text-studio-text">
                    {Math.round(selectedLayer.imageFadeSoftness ?? 52)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={75}
                  step={1}
                  value={selectedLayer.imageFadeSoftness ?? 52}
                  onChange={(e) =>
                    updateLayer(
                      selectedLayer.id,
                      (l) => ({ ...l, imageFadeSoftness: Number(e.target.value) }),
                      true
                    )
                  }
                  className="w-full accent-blue-500"
                />
              </label>
            </div>
          )}
        </div>
      )}

      {/* Contextual Touch Action Toolbar directly below the Art (Thumb Zone) */}
      {activeArt && (
        <div className="flex h-[52px] shrink-0 items-center gap-1.5 overflow-x-auto border-t border-studio-border bg-studio-elevated px-2.5">
          {selectedLayer ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setSelectedLayerId(null);
                  setEditingLayerId(null);
                }}
                className="flex h-11 shrink-0 items-center gap-1 rounded-xl border border-studio-border bg-studio-surface px-2.5 text-xs font-semibold text-studio-text whitespace-nowrap"
              >
                <Check className="h-3.5 w-3.5 text-blue-500" /> Pronto
              </button>

              {(selectedLayer.kind === 'text' || selectedLayer.kind === 'badge') && (
                <button
                  type="button"
                  onClick={() => setEditingLayerId(selectedLayer.id)}
                  className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white whitespace-nowrap"
                >
                  <Pencil className="h-3.5 w-3.5" /> Texto
                </button>
              )}

              {(selectedLayer.kind === 'text' ||
                selectedLayer.kind === 'badge' ||
                selectedLayer.kind === 'countdown' ||
                selectedLayer.kind === 'ticker' ||
                selectedLayer.kind === 'agenda') && (
                <button
                  type="button"
                  onClick={() => setSheet('font')}
                  className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-studio-border bg-studio-surface px-3 text-xs font-semibold text-studio-text whitespace-nowrap"
                >
                  <Type className="h-3.5 w-3.5 text-blue-500" /> Fonte
                </button>
              )}

              {selectedLayer.kind === 'image' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMediaTarget('layer');
                      setSheet('media');
                    }}
                    className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white whitespace-nowrap"
                  >
                    <ImageIcon className="h-3.5 w-3.5" /> Trocar Foto
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateLayer(
                        selectedLayer.id,
                        (l) => {
                          const next = !l.imageAutoCutout;
                          return {
                            ...l,
                            imageAutoCutout: next,
                            imageCutoutMode: l.imageCutoutMode ?? 'auto-edge',
                            imageCutoutTolerance: l.imageCutoutTolerance ?? 28,
                            imageCutoutSoftness: l.imageCutoutSoftness ?? 2,
                            imageMask:
                              next && (!l.imageMask || l.imageMask === 'none')
                                ? 'fade-bottom'
                                : l.imageMask,
                          };
                        },
                        true
                      )
                    }
                    className={`flex h-11 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap ${
                      selectedLayer.imageAutoCutout
                        ? 'border-blue-500 bg-blue-600 text-white'
                        : 'border-studio-border bg-studio-surface text-studio-text'
                    }`}
                  >
                    <Wand2 className="h-3.5 w-3.5" /> Recortar
                  </button>
                </>
              )}

              {selectedLayer.kind !== 'image' && selectedLayer.kind !== 'effect' && (
                <button
                  type="button"
                  onClick={() => {
                    setColorTarget(
                      selectedLayer.kind === 'shape'
                        ? 'bg'
                        : selectedLayer.kind === 'pix-qr' || selectedLayer.kind === 'instagram-qr'
                          ? 'bg'
                          : 'text'
                    );
                    setSheet('color');
                  }}
                  className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-studio-border bg-studio-surface px-3 text-xs font-semibold text-studio-text whitespace-nowrap"
                >
                  <Palette className="h-3.5 w-3.5 text-blue-500" /> Cor
                </button>
              )}

              <button
                type="button"
                onClick={() => setSheet('effects')}
                className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-studio-border bg-studio-surface px-3 text-xs font-semibold text-studio-text whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5 text-blue-500" />
                {selectedLayer.kind === 'image'
                  ? 'Filtros/Máscara'
                  : selectedLayer.kind === 'effect'
                    ? 'Flares/FX'
                    : 'Efeitos'}
              </button>

              <button
                type="button"
                onClick={() => handleReorderLayer(selectedLayer.id, 'down')}
                className="flex h-11 shrink-0 items-center gap-1 rounded-xl border border-studio-border bg-studio-surface px-2.5 text-xs font-semibold text-studio-text whitespace-nowrap"
              >
                <ArrowDown className="h-3.5 w-3.5 text-blue-500" /> Atrás
              </button>

              <button
                type="button"
                onClick={() => handleReorderLayer(selectedLayer.id, 'up')}
                className="flex h-11 shrink-0 items-center gap-1 rounded-xl border border-studio-border bg-studio-surface px-2.5 text-xs font-semibold text-studio-text whitespace-nowrap"
              >
                <ArrowUp className="h-3.5 w-3.5 text-blue-500" /> Frente
              </button>

              {selectedLayer.kind === 'image' && !selectedLayer.psdTextData && (
                <button
                  type="button"
                  onClick={() => setSheet('speaker')}
                  className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white whitespace-nowrap"
                >
                  <UserRound className="h-3.5 w-3.5" /> Trocar Preletor
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  const cx = selectedLayer.x + selectedLayer.width / 2;
                  const cy = selectedLayer.y + selectedLayer.height / 2;
                  const stacked = getLayersAtPointPct(activeArt, cx, cy);
                  setLayerStackPicker({
                    layerIds: stacked.length > 0 ? stacked.map((l) => l.id) : [selectedLayer.id],
                  });
                }}
                className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-studio-border bg-studio-surface px-3 text-xs font-semibold text-studio-text whitespace-nowrap"
              >
                <Layers className="h-3.5 w-3.5 text-blue-500" /> Sobreposição
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowAlignMenu((v) => !v);
                  setShowNudgePad(false);
                  setShowMaskMenu(false);
                }}
                className={`flex h-11 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                  showAlignMenu
                    ? 'border-cyan-500 bg-cyan-500/20 text-cyan-300'
                    : 'border-studio-border bg-studio-surface text-studio-text'
                }`}
              >
                <Crosshair className="h-3.5 w-3.5 text-cyan-400" /> Alinhar
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowNudgePad((v) => !v);
                  setShowAlignMenu(false);
                  setShowMaskMenu(false);
                }}
                className={`flex h-11 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                  showNudgePad
                    ? 'border-cyan-500 bg-cyan-500/20 text-cyan-300'
                    : 'border-studio-border bg-studio-surface text-studio-text'
                }`}
              >
                <Move className="h-3.5 w-3.5 text-cyan-400" /> Ajuste Fino
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMaskMenu((v) => !v);
                  setShowAlignMenu(false);
                  setShowNudgePad(false);
                }}
                className={`flex h-11 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                  showMaskMenu
                    ? 'border-cyan-500 bg-cyan-500/20 text-cyan-300'
                    : 'border-studio-border bg-studio-surface text-studio-text'
                }`}
              >
                <Square className="h-3.5 w-3.5 text-cyan-400" /> Máscara
              </button>

              <button
                type="button"
                onClick={handleDuplicateSelectedLayer}
                className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-studio-border bg-studio-surface px-3 text-xs font-semibold text-studio-text whitespace-nowrap"
              >
                <Copy className="h-3.5 w-3.5" /> Duplicar
              </button>

              <button
                type="button"
                onClick={() => setSheet('edit')}
                className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-studio-border bg-studio-surface px-3 text-xs font-semibold text-studio-text whitespace-nowrap"
              >
                <Sliders className="h-3.5 w-3.5" /> Ajustes
              </button>

              <button
                type="button"
                onClick={() => {
                  updateActiveArt(
                    (art) => ({
                      ...art,
                      layers: art.layers.filter((l) => l.id !== selectedLayer.id),
                    }),
                    true
                  );
                  setSelectedLayerId(null);
                }}
                aria-label="Excluir camada"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-rose-500/35 bg-rose-500/10 text-rose-500"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setSheet('quick')}
                className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white whitespace-nowrap"
              >
                <Pencil className="h-3.5 w-3.5" /> Edição Rápida
              </button>
              <button
                type="button"
                onClick={() => setSheet('speaker')}
                className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-blue-500/45 bg-blue-600/15 px-3 text-xs font-semibold text-blue-400 whitespace-nowrap"
              >
                <UserRound className="h-3.5 w-3.5" /> Preletor
              </button>
              <button
                type="button"
                onClick={() => setSheet('elements')}
                className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-studio-border bg-studio-surface px-3 text-xs font-semibold text-studio-text whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5 text-blue-500" /> Elemento
              </button>
              <button
                type="button"
                onClick={() => {
                  setStagePanMode((v) => !v);
                  if (!stagePanMode && stageZoom === 1) {
                    setStageZoom(1.5);
                  }
                }}
                className={`flex h-11 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap ${
                  stagePanMode
                    ? 'border-blue-500 bg-blue-600 text-white'
                    : 'border-studio-border bg-studio-surface text-studio-text'
                }`}
              >
                <Hand className="h-3.5 w-3.5" /> {stagePanMode ? 'Sair Zoom' : 'Mover Palco'}
              </button>
              <button
                type="button"
                onClick={() => setSheet('styles')}
                className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-studio-border bg-studio-surface px-3 text-xs font-semibold text-studio-text whitespace-nowrap"
              >
                <Wand2 className="h-3.5 w-3.5 text-blue-500" /> Estilos 1-Toque
              </button>
              <button
                type="button"
                onClick={() => setSheet('bgfx')}
                className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-studio-border bg-studio-surface px-3 text-xs font-semibold text-studio-text whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5 text-blue-500" /> Fundo & Luz
              </button>
              <button
                type="button"
                onClick={() => setMagicResizeOpen(true)}
                className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-studio-border bg-studio-surface px-3 text-xs font-semibold text-studio-text whitespace-nowrap"
              >
                <Maximize2 className="h-3.5 w-3.5 text-blue-500" /> Redimensionar
              </button>
              <button
                type="button"
                onClick={() => setShowSafeZone((v) => !v)}
                className={`flex h-11 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap ${
                  showSafeZone
                    ? 'border-amber-500 bg-amber-500/15 text-amber-500'
                    : 'border-studio-border bg-studio-surface text-studio-text'
                }`}
              >
                <Ruler className="h-3.5 w-3.5" /> Zona Segura
              </button>
            </>
          )}
        </div>
      )}

      {/* Touch Studio Bottom Navigation Bar */}
      <div className="grid h-[52px] shrink-0 grid-cols-5 border-t border-studio-border bg-studio-panel">
        {(standaloneMode
          ? [
              { id: 'gallery' as const, label: 'Artes', icon: FolderOpen },
              { id: 'styles' as const, label: 'Estilos', icon: Wand2 },
              { id: 'elements' as const, label: 'Adicionar', icon: Plus },
              { id: 'layers' as const, label: 'Camadas', icon: Layers },
              { id: 'brand' as const, label: 'Igreja', icon: Building2 },
            ]
          : [
              { id: 'gallery' as const, label: 'Artes', icon: FolderOpen },
              { id: 'styles' as const, label: 'Estilos', icon: Wand2 },
              { id: 'elements' as const, label: 'Adicionar', icon: Plus },
              { id: 'layers' as const, label: 'Camadas', icon: Layers },
              { id: 'playlists' as const, label: 'Loops', icon: Play },
            ]
        ).map((item) => {
          const Icon = item.icon;
          const active = sheet === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSheet(active ? null : item.id);
              }}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                active ? 'text-blue-600 dark:text-blue-400' : 'text-studio-muted'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Bottom Sheet Overlay */}
      {sheet && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/50 backdrop-blur-[1px]">
          <button
            type="button"
            className="flex-1"
            aria-label="Fechar painel"
            onClick={() => setSheet(null)}
          />
          <div className="flex max-h-[78dvh] flex-col rounded-t-3xl border-t border-studio-border bg-studio-surface shadow-2xl">
            <div className="flex h-12 shrink-0 items-center justify-between border-b border-studio-border px-4">
              <h3 className="truncate text-sm font-bold text-studio-text">
                {sheet === 'quick' && 'Edição Rápida de Flyer'}
                {sheet === 'speaker' && 'Trocar Preletor (Recorte + Degradê)'}
                {sheet === 'gallery' && (standaloneMode ? 'Minhas Artes' : 'Artes do PC')}
                {sheet === 'templates' && 'Nova arte ou template'}
                {sheet === 'layers' && 'Camadas da arte'}
                {sheet === 'edit' && (selectedLayer ? `Editar: ${selectedLayer.name}` : 'Propriedades da arte')}
                {sheet === 'styles' && 'Estilos 1-Toque & Marca'}
                {sheet === 'elements' && 'Adicionar elemento ou figurinha'}
                {sheet === 'font' && 'Escolher fonte visual'}
                {sheet === 'color' && 'Cores da arte & gradiente'}
                {sheet === 'effects' &&
                  (selectedLayer?.kind === 'image'
                    ? 'Filtros, Recorte & Máscara'
                    : selectedLayer?.kind === 'effect'
                      ? 'Flares, Fumaça & Mescla'
                      : 'Metal 3D, Curva & Sombra')}
                {sheet === 'bgfx' && 'Fundo, Textura & Atmosfera'}
                {sheet === 'media' &&
                  (mediaTarget === 'layer'
                    ? 'Imagem da camada'
                    : standaloneMode
                      ? 'Fundo & Fotos'
                      : 'Fundo & Fotos do PC')}
                {sheet === 'playlists' && 'Carrosséis / Loops 16:9'}
                {sheet === 'brand' && 'Identidade da Igreja'}
                {sheet === 'output' && (standaloneMode ? 'Exportar & Compartilhar' : 'Publicar & Projetar')}
              </h3>
              <button
                type="button"
                onClick={() => setSheet(null)}
                aria-label="Fechar"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-studio-muted hover:bg-studio-elevated"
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
                  <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setTemplateCategory('all');
                        setTemplateVisibleCount(24);
                      }}
                      className={`h-11 shrink-0 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap ${
                        templateCategory === 'all'
                          ? 'bg-blue-600 text-white'
                          : 'border border-studio-border bg-studio-bg text-studio-muted'
                      }`}
                    >
                      Todos ({STUDIO_TEMPLATES.length})
                    </button>
                    {(Object.keys(STUDIO_CATEGORY_LABELS) as StudioArtCategory[]).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          setTemplateCategory(cat);
                          setTemplateVisibleCount(24);
                        }}
                        className={`h-11 shrink-0 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap ${
                          templateCategory === cat
                            ? 'bg-blue-600 text-white'
                            : 'border border-studio-border bg-studio-bg text-studio-muted'
                        }`}
                      >
                        {STUDIO_CATEGORY_LABELS[cat]}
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
                    {filteredTemplates.slice(0, templateVisibleCount).map((tpl) => (
                      <div
                        key={tpl.id}
                        className="relative flex flex-col overflow-hidden rounded-xl border border-studio-border bg-studio-bg"
                      >
                        <button
                          type="button"
                          onClick={() => handleCreateFromTemplate(tpl.id, newArtFormat)}
                          className="flex w-full flex-col text-left"
                        >
                          <StudioTemplateThumbnail
                            templateId={tpl.id}
                            format={newArtFormat}
                            fallbackBgCss={tpl.previewBgCss}
                            pixConfig={pixConfig}
                            instagramConfig={instagramConfig}
                            churchLogoId={churchLogoId}
                            churchName={churchName}
                          />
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
                    ))}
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
                    <span className="text-xs font-semibold text-studio-muted">Ordem (topo → fundo)</span>
                    {[...activeArt.layers]
                      .sort((a, b) => b.zIndex - a.zIndex)
                      .map((layer) => {
                        const isSel = layer.id === selectedLayerId;
                        return (
                          <div
                            key={layer.id}
                            className={`flex items-center gap-2 rounded-xl border p-2.5 ${
                              isSel
                                ? 'border-blue-500/60 bg-blue-600/10'
                                : 'border-studio-border bg-studio-bg'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedLayerId(layer.id)}
                              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                            >
                              <StudioLayerThumbnail layer={layer} size="md" />
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-xs font-semibold text-studio-text">
                                  {layer.name}
                                </div>
                                <div className="text-[11px] text-studio-muted">{layer.kind}</div>
                              </div>
                            </button>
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
                        <label className="block space-y-1">
                          <span className="text-xs font-semibold text-studio-muted tabular-nums">
                            Tempo da contagem ({Math.round((selectedLayer.countdownDurationSec ?? 300) / 60)} min)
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
                              {STUDIO_FONTS.map((f) => (
                                <option key={f.id} value={f.id}>
                                  {f.label}
                                </option>
                              ))}
                            </select>
                          </label>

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
          showSavedFeedback(2200);
        }}
      />
      {activeArt && selectedLayer && !selectedLayer.locked && !sheet && !editingLayerId && !magicResizeOpen && !psdBlueprintOpen && (
        <StudioFloatingBar
          layer={selectedLayer}
          stageElement={stageRef.current}
          isInteracting={isInteracting}
          quickPalette={extractArtQuickPalette(activeArt)}
          safeTopPx={50}
          safeBottomPx={126}
          onEditText={() => setEditingLayerId(selectedLayer.id)}
          onConvertPsdText={() => handleConvertPsdTextLayer(selectedLayer.id)}
          onStepFontSize={(delta) =>
            updateLayer(
              selectedLayer.id,
              (l) => ({
                ...l,
                style: {
                  ...l.style,
                  fontSizeCqw: Math.max(
                    1.2,
                    Math.min(28, Math.round(((l.style.fontSizeCqw ?? 5) + delta) * 10) / 10)
                  ),
                },
              }),
              true
            )
          }
          onChangeColor={(hex) =>
            updateLayer(
              selectedLayer.id,
              (l) =>
                l.kind === 'shape'
                  ? { ...l, style: { ...l.style, bgColor: hex, color: hex } }
                  : { ...l, style: { ...l.style, color: hex, textGradient: undefined } },
              true
            )
          }
          onChangeFont={(font) =>
            updateLayer(
              selectedLayer.id,
              (l) => ({ ...l, style: { ...l.style, fontFamily: font } }),
              true
            )
          }
          onChangeOpacity={(opacity) =>
            updateLayer(selectedLayer.id, (l) => ({ ...l, opacity }), true)
          }
          onReplaceImage={() => {
            setMediaTarget('layer');
            setSheet('media');
          }}
          onToggleCutout={() =>
            updateLayer(
              selectedLayer.id,
              (l) => ({
                ...l,
                imageAutoCutout: !l.imageAutoCutout,
                imageCutoutMode: l.imageCutoutMode ?? 'auto-edge',
                imageCutoutTolerance: l.imageCutoutTolerance ?? 28,
                imageCutoutSoftness: l.imageCutoutSoftness ?? 2,
              }),
              true
            )
          }
          onUpdateCutout={(patch) =>
            updateLayer(
              selectedLayer.id,
              (l) => ({ ...l, ...patch }),
              true
            )
          }
          onOpenLayers={() => setSheet('layers')}
          onMoveOrder={(dir) => handleReorderLayer(selectedLayer.id, dir)}
          onDuplicate={handleDuplicateSelectedLayer}
          onDelete={() => {
            updateActiveArt(
              (art) => ({
                ...art,
                layers: art.layers.filter((l) => l.id !== selectedLayer.id),
              }),
              true
            );
            setSelectedLayerId(null);
          }}
          onOpenMask={() => {
            setShowMaskMenu(true);
            setShowAlignMenu(false);
            setShowNudgePad(false);
          }}
          onOpenMoreSheet={(section) => {
            if (section === 'color') {
              setColorTarget(
                selectedLayer.kind === 'shape' ||
                  selectedLayer.kind === 'pix-qr' ||
                  selectedLayer.kind === 'instagram-qr'
                  ? 'bg'
                  : 'text'
              );
            }
            setSheet(section);
          }}
        />
      )}
    </div>
  );
}
