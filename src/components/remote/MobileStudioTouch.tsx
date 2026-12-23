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
  Download,
  Eye,
  EyeOff,
  FileUp,
  FolderOpen,
  Image as ImageIcon,
  Italic,
  Layers,
  Loader2,
  Lock,
  Monitor,
  Palette,
  Pause,
  Play,
  Plus,
  Radio,
  Redo2,
  RotateCcw,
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
  X,
} from 'lucide-react';
import { STUDIO_BACKGROUND_ASSETS } from '../../data/studioAssetPack';
import { STUDIO_FONTS } from '../../data/studioFonts';
import { STUDIO_TEMPLATES } from '../../data/studioTemplates';
import { useCustomMediaUrl } from '../../hooks/useCustomMediaUrl';
import {
  buildStudioExportFilename,
  downloadStudioExportBlob,
  getStudioExportDimensions,
  renderStudioArtExport,
  type StudioExportMode,
  type StudioExportScale,
} from '../../lib/studioExporter';
import {
  addArtPage,
  deleteArtPage,
  duplicateArtPage,
  getActivePageId,
  getArtPages,
  selectArtPage,
  syncActivePage,
} from '../../lib/studioPages';
import { exportStudioProjectBundle, importStudioProjectFile } from '../../lib/studioProjectFile';
import { STUDIO_FORMATS, STUDIO_FORMAT_ORDER } from '../../lib/studioFormats';
import { publishArtRecord, unpublishArtRecord } from '../../lib/studioStore';
import type {
  StudioArt,
  StudioArtRecord,
  StudioBackground,
  StudioCatalogState,
  StudioEntranceAnim,
  StudioFontFamily,
  StudioFormat,
  StudioLayer,
  StudioLayerKind,
  StudioLiveLoopState,
  StudioPlaylistRecord,
} from '../../types/studio';
import type {
  CustomMediaBg,
  InstagramConfig,
  PixOfferConfig,
  PresentationMediaItem,
  RemoteCommandPayload,
} from '../../types/worship';
import { StudioArtCanvas } from '../studio/StudioArtCanvas';

type StudioSheet =
  | null
  | 'gallery'
  | 'templates'
  | 'layers'
  | 'edit'
  | 'media'
  | 'playlists'
  | 'brand'
  | 'output';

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
  const [mediaTarget, setMediaTarget] = useState<'bg' | 'layer'>('bg');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [confirmDeleteArtId, setConfirmDeleteArtId] = useState<string | null>(null);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [snapGuides, setSnapGuides] = useState<{ cx: boolean; cy: boolean }>({ cx: false, cy: false });
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [exportMode, setExportMode] = useState<StudioExportMode>('png');
  const [exportScale, setExportScale] = useState<StudioExportScale>(1);
  const [exportingImage, setExportingImage] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [historyState, setHistoryState] = useState<{ canUndo: boolean; canRedo: boolean }>({
    canUndo: false,
    canRedo: false,
  });

  const stageRef = useRef<HTMLDivElement | null>(null);
  const pushTimerRef = useRef<number | null>(null);
  const pendingPushRef = useRef<(() => void) | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);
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
    return () => {
      flushPendingPush();
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
        feedbackTimerRef.current = null;
      }
    };
  }, [flushPendingPush]);
  const dragRef = useRef<{
    mode: 'move' | 'resize';
    layerId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    stageW: number;
    stageH: number;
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

  // Touch drag / resize handlers inside StudioArtCanvas stage coordinate space
  const startLayerDrag = (
    e: React.PointerEvent,
    layer: StudioLayer,
    mode: 'move' | 'resize'
  ) => {
    if (layer.locked) return;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width < 10 || rect.height < 10) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setSelectedLayerId(layer.id);
    if (activeRecord) {
      pushHistorySnapshot(activeRecord.draft, true);
    }
    dragRef.current = {
      mode,
      layerId: layer.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: layer.x,
      origY: layer.y,
      origW: layer.width,
      origH: layer.height,
      stageW: rect.width,
      stageH: rect.height,
    };
  };

  const handleStagePointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dxPct = ((e.clientX - drag.startClientX) / drag.stageW) * 100;
    const dyPct = ((e.clientY - drag.startClientY) / drag.stageH) * 100;

    if (drag.mode === 'move') {
      let nextX = Math.max(-20, Math.min(95, drag.origX + dxPct));
      let nextY = Math.max(-20, Math.min(95, drag.origY + dyPct));
      const centerX = nextX + drag.origW / 2;
      const centerY = nextY + drag.origH / 2;
      const cx = Math.abs(centerX - 50) < 2.2;
      const cy = Math.abs(centerY - 50) < 2.2;
      if (cx) nextX = 50 - drag.origW / 2;
      if (cy) nextY = 50 - drag.origH / 2;
      setSnapGuides({ cx, cy });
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
      const nextW = Math.max(8, Math.min(120, drag.origW + dxPct));
      const nextH = Math.max(5, Math.min(120, drag.origH + dyPct));
      updateLayer(
        drag.layerId,
        (l) => ({
          ...l,
          width: Math.round(nextW * 10) / 10,
          height: Math.round(nextH * 10) / 10,
        }),
        false,
        true
      );
    }
  };

  const endLayerDrag = () => {
    if (!dragRef.current) return;
    dragRef.current = null;
    setSnapGuides({ cx: false, cy: false });
    if (activeRecord) {
      commitArtRecord(activeRecord, true);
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
    setSheet(kind === 'image' ? 'media' : 'edit');
    if (kind === 'image') setMediaTarget('layer');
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
    try {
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
        exportScale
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
            setExportNotice('Arte pronta para enviar!');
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
        exportScale
      );
      setExportNotice(`Imagem salva: ${filename}`);
    } catch (err) {
      setExportNotice(
        err instanceof Error ? err.message : 'Não foi possível gerar a imagem final.'
      );
    } finally {
      setExportingImage(false);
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
    if (!q) return STUDIO_TEMPLATES.slice(0, 40);
    return STUDIO_TEMPLATES.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
    ).slice(0, 40);
  }, [templateQuery]);

  const allMediaItems = useMemo(() => {
    const pres = presentationMedia.map((m) => ({ id: m.id, name: m.name, kind: m.kind, source: 'Mídia' }));
    const custom = customMedia.map((m) => ({ id: m.id, name: m.name, kind: m.kind, source: 'Fundo' }));
    return [...pres, ...custom];
  }, [presentationMedia, customMedia]);

  const activeFormatMeta = activeArt ? STUDIO_FORMATS[activeArt.format] : STUDIO_FORMATS['16:9'];

  return (
    <div className="flex h-full min-h-0 flex-col bg-studio-bg text-studio-text">
      {/* Compact Studio Sub-header */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-studio-border bg-studio-surface px-3">
        <button
          type="button"
          onClick={() => setSheet('gallery')}
          className="flex min-w-0 items-center gap-1.5 rounded-lg px-1.5 py-1 text-left hover:bg-studio-elevated"
        >
          <FolderOpen className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
          <span className="truncate text-xs font-bold text-studio-text">
            {activeArt ? activeArt.name : 'Sem arte aberta'}
          </span>
          {activeArt && (
            <span className="shrink-0 text-[11px] font-medium text-studio-muted">
              · {activeArt.format}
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
            </>
          )}
          <button
            type="button"
            onClick={() => setSheet('templates')}
            className="flex h-9 items-center gap-1 rounded-lg bg-blue-600 px-2.5 text-xs font-semibold text-white whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" /> Nova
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

      {/* Multi-page Carousel Strip (if more than 1 page or to add slide) */}
      {activeArt && (
        <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-studio-border bg-studio-rail px-3 py-1.5">
          {pages.map((p, idx) => {
            const active = p.id === activePageId;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => updateActiveArt((art) => selectArtPage(art, p.id), true)}
                className={`flex h-9 shrink-0 items-center rounded-md px-3 text-[11px] font-semibold whitespace-nowrap ${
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
            className="flex h-9 shrink-0 items-center gap-1 rounded-md border border-dashed border-studio-border px-3 text-[11px] font-medium text-studio-muted whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" /> Slide
          </button>
          {pages.length > 1 && activePageId && (
            <button
              type="button"
              onClick={() => updateActiveArt((art) => duplicateArtPage(art, activePageId), true)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-studio-border text-studio-muted"
              aria-label="Duplicar slide"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
          )}
          {pages.length > 1 && activePageId && (
            <button
              type="button"
              onClick={() => updateActiveArt((art) => deleteArtPage(art, activePageId), true)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-rose-500/30 text-rose-500"
              aria-label="Excluir slide"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Main Interactive Touch Stage */}
      <div
        className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-studio-bg p-3"
        onClick={() => setSelectedLayerId(null)}
      >
        {!activeArt ? (
          <div className="flex max-w-xs flex-col items-center gap-3 text-center">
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
            onPointerMove={handleStagePointerMove}
            onPointerUp={endLayerDrag}
            onPointerCancel={endLayerDrag}
            className="relative max-h-full max-w-full overflow-hidden rounded-xl border border-studio-border shadow-xl"
            style={{
              aspectRatio: `${activeFormatMeta.width} / ${activeFormatMeta.height}`,
              width: activeFormatMeta.ratio >= 1 ? '100%' : 'auto',
              height: activeFormatMeta.ratio < 1 ? '100%' : 'auto',
              touchAction: 'none',
            }}
          >
            <StudioArtCanvas
              art={activeArt}
              pixConfig={pixConfig}
              instagramConfig={instagramConfig}
              churchLogoId={churchLogoId}
              churchName={churchName}
              isPreview
              renderLayerOverlay={(layer) => {
                if (!layer.visible) return null;
                const isSelected = layer.id === selectedLayerId;
                return (
                  <div
                    onPointerDown={(e) => startLayerDrag(e, layer, 'move')}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedLayerId(layer.id);
                    }}
                    className={`absolute inset-0 ${
                      isSelected
                        ? 'ring-2 ring-blue-500 ring-offset-0'
                        : 'active:ring-1 active:ring-white/60'
                    }`}
                    style={{ touchAction: 'none' }}
                  >
                    {isSelected && !layer.locked && (
                      <button
                        type="button"
                        aria-label="Redimensionar camada"
                        onPointerDown={(e) => startLayerDrag(e, layer, 'resize')}
                        className="absolute -bottom-3.5 -right-3.5 flex h-10 w-10 items-center justify-center rounded-full"
                        style={{ touchAction: 'none' }}
                      >
                        <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-blue-600 shadow-lg">
                          <span className="h-2 w-2 rounded-sm bg-white" />
                        </span>
                      </button>
                    )}
                  </div>
                );
              }}
              stageOverlay={
                <>
                  {snapGuides.cx && (
                    <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-blue-400/90" />
                  )}
                  {snapGuides.cy && (
                    <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-blue-400/90" />
                  )}
                </>
              }
            />
          </div>
        )}
      </div>

      {/* Selected Layer Quick Strip */}
      {selectedLayer && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-studio-border bg-studio-elevated px-3 py-1.5">
          <span className="min-w-0 truncate text-xs font-semibold text-studio-text">
            {selectedLayer.name}
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSheet('edit')}
              className="flex h-10 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white"
            >
              <Sliders className="h-3.5 w-3.5" /> Editar
            </button>
            <button
              type="button"
              onClick={() => handleReorderLayer(selectedLayer.id, 'up')}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-studio-border bg-studio-surface"
              aria-label="Trazer para frente"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => handleReorderLayer(selectedLayer.id, 'down')}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-studio-border bg-studio-surface"
              aria-label="Enviar para trás"
            >
              <ArrowDown className="h-4 w-4" />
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
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-rose-500/35 bg-rose-500/10 text-rose-500"
              aria-label="Excluir camada"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Touch Studio Bottom Action Bar */}
      <div className="grid h-14 shrink-0 grid-cols-5 border-t border-studio-border bg-studio-panel">
        {(standaloneMode
          ? [
              { id: 'gallery' as const, label: 'Artes', icon: FolderOpen },
              { id: 'layers' as const, label: 'Camadas', icon: Layers },
              { id: 'edit' as const, label: 'Editar', icon: Sliders },
              { id: 'media' as const, label: 'Fundo/Foto', icon: ImageIcon },
              { id: 'brand' as const, label: 'Igreja', icon: Building2 },
            ]
          : [
              { id: 'gallery' as const, label: 'Artes', icon: FolderOpen },
              { id: 'layers' as const, label: 'Camadas', icon: Layers },
              { id: 'edit' as const, label: 'Editar', icon: Sliders },
              { id: 'media' as const, label: 'Fundo/Foto', icon: ImageIcon },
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
                if (item.id === 'media') setMediaTarget('bg');
                setSheet(active ? null : item.id);
              }}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                active ? 'text-blue-600 dark:text-blue-400' : 'text-studio-muted'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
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
              <h3 className="text-sm font-bold text-studio-text">
                {sheet === 'gallery' && (standaloneMode ? 'Minhas Artes' : 'Artes do PC')}
                {sheet === 'templates' && 'Nova arte ou template'}
                {sheet === 'layers' && 'Camadas da arte'}
                {sheet === 'edit' && (selectedLayer ? `Editar: ${selectedLayer.name}` : 'Propriedades da arte')}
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
                      onClick={() => setSheet('templates')}
                      className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white"
                    >
                      <Plus className="h-4 w-4" /> Nova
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
                      return (
                        <div
                          key={rec.id}
                          className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${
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
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="truncate text-sm font-semibold text-studio-text">
                              {rec.draft.name}
                            </div>
                            <div className="text-xs text-studio-muted">
                              {rec.draft.format} · {rec.draft.layers.length} camadas
                              {isPub ? ' · Publicada' : ' · Rascunho'}
                            </div>
                          </button>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDuplicateArt(rec)}
                              className="flex h-9 w-9 items-center justify-center rounded-lg border border-studio-border bg-studio-surface"
                              aria-label="Duplicar arte"
                            >
                              <Copy className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteArtId(rec.id)}
                              className="flex h-9 w-9 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-500"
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
                          className="h-9 flex-1 rounded-lg border border-studio-border bg-studio-surface text-xs font-semibold"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteArt(confirmDeleteArtId)}
                          className="h-9 flex-1 rounded-lg bg-rose-600 text-xs font-semibold text-white"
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
                <div className="space-y-4">
                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-studio-muted">Formato</span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {STUDIO_FORMAT_ORDER.map((fmt) => (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => setNewArtFormat(fmt)}
                          className={`h-10 rounded-xl border text-xs font-bold ${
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
                    onClick={() => handleCreateBlank(newArtFormat)}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-blue-500/50 bg-blue-600/10 text-sm font-semibold text-blue-600 dark:text-blue-400"
                  >
                    <Plus className="h-4 w-4" /> Criar arte em branco ({newArtFormat})
                  </button>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-studio-muted" />
                    <input
                      value={templateQuery}
                      onChange={(e) => setTemplateQuery(e.target.value)}
                      placeholder="Buscar template (aviso, pix, culto, agenda...)"
                      className="h-10 w-full rounded-xl border border-studio-border bg-studio-bg pl-9 pr-3 text-sm text-studio-text focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {filteredTemplates.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleCreateFromTemplate(tpl.id, newArtFormat)}
                        className="flex flex-col overflow-hidden rounded-xl border border-studio-border bg-studio-bg text-left"
                      >
                        <div
                          className="h-16 w-full"
                          style={{ background: tpl.previewBgCss }}
                        />
                        <div className="p-2">
                          <div className="truncate text-xs font-semibold text-studio-text">
                            {tpl.name}
                          </div>
                          <div className="truncate text-[11px] text-studio-muted">
                            {tpl.category}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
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
                              className="min-w-0 flex-1 text-left"
                            >
                              <div className="truncate text-xs font-semibold text-studio-text">
                                {layer.name}
                              </div>
                              <div className="text-[11px] text-studio-muted">{layer.kind}</div>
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

                      {(selectedLayer.kind === 'text' ||
                        selectedLayer.kind === 'badge' ||
                        selectedLayer.kind === 'countdown' ||
                        selectedLayer.kind === 'ticker') && (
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
                <div className="space-y-4">
                  <label className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-semibold text-white">
                    <Upload className="h-4 w-4" />
                    {standaloneMode
                      ? uploading
                        ? 'Salvando neste celular...'
                        : 'Escolher foto da galeria'
                      : uploading
                        ? 'Enviando para o PC...'
                        : 'Enviar foto deste celular'}
                    <input
                      type="file"
                      accept="image/*,video/*"
                      className="sr-only"
                      disabled={uploading}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadFromPhone(f);
                        e.currentTarget.value = '';
                      }}
                    />
                  </label>
                  {uploadError && <p className="text-xs text-rose-500">{uploadError}</p>}

                  {mediaTarget === 'bg' && (
                    <div className="space-y-3 rounded-xl border border-studio-border bg-studio-bg p-3">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-studio-muted">
                        <Palette className="h-3.5 w-3.5" /> Cor / Gradiente do fundo
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => updateBg({ kind: 'solid' }, true)}
                          className={`h-9 rounded-lg border text-xs font-semibold ${
                            activeArt.background.kind === 'solid'
                              ? 'border-blue-500 bg-blue-600 text-white'
                              : 'border-studio-border bg-studio-surface'
                          }`}
                        >
                          Sólido
                        </button>
                        <button
                          type="button"
                          onClick={() => updateBg({ kind: 'gradient' }, true)}
                          className={`h-9 rounded-lg border text-xs font-semibold ${
                            activeArt.background.kind === 'gradient'
                              ? 'border-blue-500 bg-blue-600 text-white'
                              : 'border-studio-border bg-studio-surface'
                          }`}
                        >
                          Gradiente
                        </button>
                        <button
                          type="button"
                          onClick={() => updateBg({ kind: 'theme' }, true)}
                          className={`h-9 rounded-lg border text-xs font-semibold ${
                            activeArt.background.kind === 'theme'
                              ? 'border-blue-500 bg-blue-600 text-white'
                              : 'border-studio-border bg-studio-surface'
                          }`}
                        >
                          Tema
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="color"
                          value={
                            activeArt.background.kind === 'solid'
                              ? activeArt.background.solidColor
                              : activeArt.background.gradientColors[0]
                          }
                          onChange={(e) => {
                            if (activeArt.background.kind === 'solid') {
                              updateBg({ solidColor: e.target.value });
                            } else {
                              updateBg({
                                gradientColors: [
                                  e.target.value,
                                  activeArt.background.gradientColors[1],
                                  activeArt.background.gradientColors[2],
                                ],
                              });
                            }
                          }}
                          className="h-10 w-full cursor-pointer rounded-lg border border-studio-border bg-studio-surface p-1"
                        />
                        {activeArt.background.kind === 'gradient' && (
                          <input
                            type="color"
                            value={activeArt.background.gradientColors[1]}
                            onChange={(e) =>
                              updateBg({
                                gradientColors: [
                                  activeArt.background.gradientColors[0],
                                  e.target.value,
                                  activeArt.background.gradientColors[2],
                                ],
                              })
                            }
                            className="h-10 w-full cursor-pointer rounded-lg border border-studio-border bg-studio-surface p-1"
                          />
                        )}
                      </div>
                      <label className="block space-y-1">
                        <span className="text-xs text-studio-muted">
                          Escurecer fundo ({Math.round(activeArt.background.scrimOpacity * 100)}%)
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={0.85}
                          step={0.05}
                          value={activeArt.background.scrimOpacity}
                          onChange={(e) => updateBg({ scrimOpacity: Number(e.target.value) })}
                          className="w-full"
                        />
                      </label>
                    </div>
                  )}

                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-studio-muted">
                      {standaloneMode
                        ? `Suas Fotos Salvas (${allMediaItems.length})`
                        : `Biblioteca do PC (${allMediaItems.length})`}
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {allMediaItems.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            if (mediaTarget === 'bg') {
                              updateBg({ kind: 'media', mediaId: m.id }, true);
                            } else if (selectedLayerId) {
                              updateLayer(
                                selectedLayerId,
                                (l) => ({ ...l, mediaId: m.id, mediaKind: m.kind }),
                                true
                              );
                            }
                            setSheet(null);
                          }}
                          className="flex flex-col overflow-hidden rounded-xl border border-studio-border bg-studio-bg text-left"
                        >
                          {standaloneMode ? (
                            <LocalMediaThumbnail
                              mediaId={m.id}
                              alt={m.name}
                              className="h-16 w-full bg-studio-elevated object-cover"
                            />
                          ) : (
                            <img
                              src={`/api/remote/media-thumb/${encodeURIComponent(m.id)}?pin=${encodeURIComponent(pin)}`}
                              alt={m.name}
                              loading="lazy"
                              className="h-16 w-full bg-studio-elevated object-cover"
                            />
                          )}
                          <span className="truncate px-1.5 py-1 text-[10px] font-medium text-studio-text">
                            {m.name}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {standaloneMode && (
                    <div className="space-y-2">
                      <span className="text-xs font-semibold text-studio-muted">
                        Fundos Prontos Offline ({Math.min(24, STUDIO_BACKGROUND_ASSETS.length)})
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        {STUDIO_BACKGROUND_ASSETS.slice(0, 24).map((asset) => (
                          <button
                            key={asset.id}
                            type="button"
                            onClick={() => {
                              if (mediaTarget === 'bg') {
                                updateBg({ kind: 'media', mediaId: asset.mediaId }, true);
                              } else if (selectedLayerId) {
                                updateLayer(
                                  selectedLayerId,
                                  (l) => ({ ...l, mediaId: asset.mediaId, mediaKind: 'image' }),
                                  true
                                );
                              }
                              setSheet(null);
                            }}
                            className="flex flex-col overflow-hidden rounded-xl border border-studio-border bg-studio-bg text-left"
                          >
                            <LocalMediaThumbnail
                              mediaId={asset.mediaId}
                              alt={asset.name}
                              className="h-16 w-full bg-studio-elevated object-cover"
                            />
                            <span className="truncate px-1.5 py-1 text-[10px] font-medium text-studio-text">
                              {asset.name}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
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
                          const dims = getStudioExportDimensions(activeArt.format, sc);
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
                        {exportingImage ? 'Gerando imagem...' : 'Compartilhar / Salvar no Celular'}
                      </button>

                      <button
                        type="button"
                        disabled={exportingImage}
                        onClick={() => void handleStandaloneImageExport('download')}
                        className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-studio-border bg-studio-bg text-xs font-semibold text-studio-text disabled:opacity-50"
                      >
                        <Download className="h-4 w-4" />
                        Baixar imagem direto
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
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
