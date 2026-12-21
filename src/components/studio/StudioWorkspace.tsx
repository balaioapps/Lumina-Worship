import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Grid3x3,
  Layers,
  LayoutTemplate,
  Lock,
  Maximize2,
  Palette,
  Pause,
  Play,
  Plus,
  Redo2,
  Repeat,
  RotateCcw,
  Send,
  Shapes,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Unlock,
  X,
} from 'lucide-react';
import type { StudioFontPairing, StudioTextStylePreset } from '../../data/studioFonts';
import {
  STUDIO_TEMPLATES,
  convertArtFormat,
  createArtFromTemplate,
  createDefaultLayer,
  createGraphicLayer,
} from '../../data/studioTemplates';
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
  type StudioArtRecord,
  type StudioBackground,
  type StudioCatalogState,
  type StudioColorPalette,
  type StudioFontFamily,
  type StudioFormat,
  type StudioLayer,
  type StudioLayerKind,
  type StudioPlaylist,
  type StudioPlaylistRecord,
  type StudioTransition,
} from '../../types/studio';
import type {
  CustomMediaBg,
  InstagramConfig,
  PixOfferConfig,
  PresentationMediaItem,
} from '../../types/worship';
import { StudioArtCanvas } from './StudioArtCanvas';
import { StudioGalleryPanel } from './StudioGalleryPanel';
import { StudioInspector } from './StudioInspector';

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
}

type LeftTab = 'templates' | 'arts' | 'backgrounds' | 'text' | 'elements' | 'layers';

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
}: StudioWorkspaceProps) {
  const [section, setSection] = useState<'arts' | 'loops'>('arts');
  const [format, setFormat] = useState<StudioFormat>('16:9');
  const [editMode, setEditMode] = useState<'guided' | 'free'>('guided');
  const [leftTab, setLeftTab] = useState<LeftTab>(catalog.arts.length ? 'arts' : 'templates');
  const [selectedArtId, setSelectedArtId] = useState<string | null>(
    initialArtId ?? catalog.arts[0]?.id ?? null
  );
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(
    catalog.playlists[0]?.id ?? null
  );
  const [showSafeZone, setShowSafeZone] = useState(true);
  const [replayKey, setReplayKey] = useState(0);
  const [fullscreenPreview, setFullscreenPreview] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmUnpublishId, setConfirmUnpublishId] = useState<string | null>(null);

  // Undo / Redo for the active art draft
  const [historyPast, setHistoryPast] = useState<StudioArt[]>([]);
  const [historyFuture, setHistoryFuture] = useState<StudioArt[]>([]);

  // Loop preview player inside Estúdio
  const [loopPreviewIdx, setLoopPreviewIdx] = useState(0);
  const [loopPreviewPlaying, setLoopPreviewPlaying] = useState(true);
  const [loopElapsedMs, setLoopElapsedMs] = useState(0);

  // Drag / resize state
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    mode: 'move' | 'resize';
    handle?: 'nw' | 'ne' | 'sw' | 'se';
    layerId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    snapshot: StudioArt;
  } | null>(null);
  const [snapGuide, setSnapGuide] = useState<{ x?: number; y?: number } | null>(null);

  const flash = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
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
      setSelectedLayerId(null);
      setHistoryPast([]);
      setHistoryFuture([]);
      setLeftTab('arts');
    }
    onClearInitialArt?.();
  }, [initialArtId, catalog.arts, onClearInitialArt]);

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
          const nextDraft = updater(rec.draft);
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

      if (section === 'arts' && editMode === 'free' && selectedLayer && !selectedLayer.locked) {
        const step = e.shiftKey ? 2 : 0.5;
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          updateLayer(selectedLayer.id, (p) => ({ ...p, x: Math.max(-10, p.x - step) }));
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          updateLayer(selectedLayer.id, (p) => ({ ...p, x: Math.min(98, p.x + step) }));
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          updateLayer(selectedLayer.id, (p) => ({ ...p, y: Math.max(-10, p.y - step) }));
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          updateLayer(selectedLayer.id, (p) => ({ ...p, y: Math.min(98, p.y + step) }));
        } else if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault();
          updateActiveArt((prev) => ({
            ...prev,
            layers: prev.layers.filter((l) => l.id !== selectedLayer.id),
          }));
          setSelectedLayerId(null);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editMode, fullscreenPreview, handleRedo, handleUndo, section, selectedLayer, updateActiveArt, updateLayer]);

  // Pointer drag / resize listeners
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      const stage = stageRef.current;
      if (!drag || !stage) return;
      const rect = stage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const dxPct = ((e.clientX - drag.startX) / rect.width) * 100;
      const dyPct = ((e.clientY - drag.startY) / rect.height) * 100;

      if (drag.mode === 'move') {
        let nx = drag.origX + dxPct;
        let ny = drag.origY + dyPct;
        const centerX = nx + drag.origW / 2;
        const centerY = ny + drag.origH / 2;
        const nextSnap: { x?: number; y?: number } = {};
        if (Math.abs(centerX - 50) < 1.2) {
          nx = 50 - drag.origW / 2;
          nextSnap.x = 50;
        }
        if (Math.abs(centerY - 50) < 1.2) {
          ny = 50 - drag.origH / 2;
          nextSnap.y = 50;
        }
        setSnapGuide(nextSnap.x || nextSnap.y ? nextSnap : null);
        updateLayer(
          drag.layerId,
          (p) => ({
            ...p,
            x: Number(Math.max(-20, Math.min(98, nx)).toFixed(2)),
            y: Number(Math.max(-20, Math.min(98, ny)).toFixed(2)),
          }),
          false
        );
      } else if (drag.mode === 'resize' && drag.handle) {
        let nx = drag.origX;
        let ny = drag.origY;
        let nw = drag.origW;
        let nh = drag.origH;
        if (drag.handle.includes('e')) nw = Math.max(4, drag.origW + dxPct);
        if (drag.handle.includes('s')) nh = Math.max(2, drag.origH + dyPct);
        if (drag.handle.includes('w')) {
          const delta = Math.min(drag.origW - 4, dxPct);
          nx = drag.origX + delta;
          nw = drag.origW - delta;
        }
        if (drag.handle.includes('n')) {
          const delta = Math.min(drag.origH - 2, dyPct);
          ny = drag.origY + delta;
          nh = drag.origH - delta;
        }
        updateLayer(
          drag.layerId,
          (p) => ({
            ...p,
            x: Number(nx.toFixed(2)),
            y: Number(ny.toFixed(2)),
            width: Number(nw.toFixed(2)),
            height: Number(nh.toFixed(2)),
          }),
          false
        );
      }
    };

    const onUp = () => {
      const drag = dragRef.current;
      if (!drag) return;
      setHistoryPast((p) => [...p.slice(-29), drag.snapshot]);
      setHistoryFuture([]);
      dragRef.current = null;
      setSnapGuide(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [updateLayer]);

  const startDrag = (
    e: React.PointerEvent,
    layer: StudioLayer,
    mode: 'move' | 'resize',
    handle?: 'nw' | 'ne' | 'sw' | 'se'
  ) => {
    if (editMode !== 'free' || layer.locked || !activeArt) return;
    e.stopPropagation();
    setSelectedLayerId(layer.id);
    dragRef.current = {
      mode,
      handle,
      layerId: layer.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: layer.x,
      origY: layer.y,
      origW: layer.width,
      origH: layer.height,
      snapshot: activeArt,
    };
  };

  // Loop preview timer
  useEffect(() => {
    if (section !== 'loops' || !activePlaylist || !loopPreviewPlaying || activePlaylist.items.length === 0) {
      return;
    }
    const safeIdx = loopPreviewIdx % activePlaylist.items.length;
    const durMs = Math.max(2000, (activePlaylist.items[safeIdx]?.durationSec ?? 10) * 1000);
    const id = window.setInterval(() => {
      setLoopElapsedMs((prev) => {
        const next = prev + 100;
        if (next >= durMs) {
          setLoopPreviewIdx((i) => (i + 1) % activePlaylist.items.length);
          setReplayKey((k) => k + 1);
          return 0;
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [section, activePlaylist, loopPreviewIdx, loopPreviewPlaying]);

  const handleCreateFromTemplate = (templateId: string) => {
    const art = createArtFromTemplate(templateId, format);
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
    setSelectedArtId(record.id);
    setSelectedLayerId(null);
    setHistoryPast([]);
    setHistoryFuture([]);
    setReplayKey((k) => k + 1);
    setLeftTab('arts');
    flash(`Rascunho "${art.name}" criado.`);
  };

  const handleDuplicateArt = (rec: StudioArtRecord, targetFormat?: StudioFormat) => {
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
    setFormat(fmt);
    setSelectedArtId(nextRec.id);
    setSelectedLayerId(null);
    setHistoryPast([]);
    setHistoryFuture([]);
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
        : `"${rec.draft.name}" disponibilizada em ${rec.draft.format === '9:16' ? 'Live Instagram' : 'Mídia & Telas'}!`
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
      setSelectedLayerId(null);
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
    setSelectedLayerId(layer.id);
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
    setSelectedLayerId(layer.id);
    setEditMode('free');
    flash(`Vetor "${layer.name}" adicionado.`);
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
    setSelectedLayerId(created.id);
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
    setSelectedLayerId(copy.id);
  };

  const handleDeleteLayer = (layerId: string) => {
    updateActiveArt((prev) => ({
      ...prev,
      layers: prev.layers.filter((l) => l.id !== layerId),
    }));
    if (selectedLayerId === layerId) setSelectedLayerId(null);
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
    () => catalog.arts.filter((r) => r.draft.format === format),
    [catalog.arts, format]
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

  return (
    <div className="flex h-full min-h-0 flex-col bg-studio-bg text-studio-text">
      {/* Top Studio Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-studio-border bg-studio-rail px-4 py-2.5">
        <div className="flex items-center gap-3">
          <div className="flex items-center rounded-md border border-studio-border bg-studio-panel p-0.5">
            <button
              type="button"
              onClick={() => setSection('arts')}
              className={`rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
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
              className={`rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                section === 'loops'
                  ? 'bg-studio-surface text-studio-text shadow-sm'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              Loops ({catalog.playlists.length})
            </button>
          </div>

          <div className="flex items-center rounded-md border border-studio-border bg-studio-panel p-0.5">
            {(['16:9', '9:16'] as StudioFormat[]).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => {
                  setFormat(fmt);
                  if (section === 'arts') {
                    const match = catalog.arts.find((r) => r.draft.format === fmt);
                    if (match && activeArt?.format !== fmt) {
                      setSelectedArtId(match.id);
                      setSelectedLayerId(null);
                    }
                  }
                }}
                className={`rounded px-2.5 py-1 text-xs font-medium font-mono whitespace-nowrap ${
                  format === fmt
                    ? 'bg-blue-600 text-white'
                    : 'text-studio-muted hover:text-studio-text'
                }`}
              >
                {fmt === '16:9' ? '16:9 Telão' : '9:16 Vertical'}
              </button>
            ))}
          </div>

          {section === 'arts' && (
            <div className="flex items-center rounded-md border border-studio-border bg-studio-panel p-0.5">
              <button
                type="button"
                onClick={() => setEditMode('guided')}
                className={`rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                  editMode === 'guided'
                    ? 'bg-studio-surface text-studio-text shadow-sm'
                    : 'text-studio-muted hover:text-studio-text'
                }`}
              >
                Modo Guiado
              </button>
              <button
                type="button"
                onClick={() => setEditMode('free')}
                className={`rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                  editMode === 'free'
                    ? 'bg-studio-surface text-studio-text shadow-sm'
                    : 'text-studio-muted hover:text-studio-text'
                }`}
              >
                Modo Livre
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {section === 'arts' && activeArtRecord && (
            <>
              <button
                type="button"
                onClick={handleUndo}
                disabled={historyPast.length === 0}
                title="Desfazer (Ctrl+Z)"
                className="rounded-md border border-studio-border p-1.5 text-studio-muted hover:text-studio-text disabled:opacity-40"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={historyFuture.length === 0}
                title="Refazer (Ctrl+Y)"
                className="rounded-md border border-studio-border p-1.5 text-studio-muted hover:text-studio-text disabled:opacity-40"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowSafeZone((v) => !v)}
                title="Mostrar área segura"
                className={`rounded-md border p-1.5 ${
                  showSafeZone
                    ? 'border-blue-500/60 text-blue-500'
                    : 'border-studio-border text-studio-muted hover:text-studio-text'
                }`}
              >
                <Grid3x3 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setReplayKey((k) => k + 1)}
                className="flex items-center gap-1 rounded-md border border-studio-border px-2.5 py-1.5 text-xs font-medium text-studio-body whitespace-nowrap hover:border-blue-500 hover:text-studio-text"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Testar animação
              </button>
              <button
                type="button"
                onClick={() => {
                  setReplayKey((k) => k + 1);
                  setFullscreenPreview(true);
                }}
                title="Visualizar em tela cheia"
                className="rounded-md border border-studio-border p-1.5 text-studio-muted hover:border-blue-500 hover:text-studio-text"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>

              <span className="text-xs text-studio-muted whitespace-nowrap">
                {artIsPublished
                  ? artIsDirty
                    ? 'Alterações não publicadas'
                    : 'Disponível no programa'
                  : 'Rascunho'}
              </span>

              {artIsPublished && artIsDirty && (
                <button
                  type="button"
                  onClick={() => handleDiscardArt(activeArtRecord)}
                  className="rounded-md border border-studio-border px-2.5 py-1.5 text-xs font-medium text-studio-muted whitespace-nowrap hover:text-studio-text"
                >
                  Descartar
                </button>
              )}

              {artIsPublished && (
                confirmUnpublishId === activeArtRecord.id ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleUnpublishArt(activeArtRecord)}
                      className="rounded-md bg-amber-600 px-2.5 py-1.5 text-xs font-semibold text-white whitespace-nowrap"
                    >
                      Confirmar remoção
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmUnpublishId(null)}
                      className="rounded-md border border-studio-border p-1.5 text-studio-muted"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmUnpublishId(activeArtRecord.id)}
                    className="rounded-md border border-studio-border px-2.5 py-1.5 text-xs font-medium text-studio-muted whitespace-nowrap hover:border-amber-500/60 hover:text-amber-500"
                  >
                    Remover do programa
                  </button>
                )
              )}

              <button
                type="button"
                onClick={() => handlePublishArt(activeArtRecord)}
                className="flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap hover:bg-blue-500"
              >
                <Send className="h-3.5 w-3.5" />
                {artIsPublished
                  ? artIsDirty
                    ? 'Atualizar no programa'
                    : 'Republicar'
                  : 'Disponibilizar no programa'}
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
            <div className="grid grid-cols-6 gap-0.5 border-b border-studio-border p-1">
              {(
                [
                  { id: 'templates', label: 'Modelos', icon: LayoutTemplate },
                  { id: 'arts', label: 'Artes', icon: Sparkles },
                  { id: 'backgrounds', label: 'Fundos', icon: Palette },
                  { id: 'text', label: 'Texto', icon: Type },
                  { id: 'elements', label: 'Vetores', icon: Shapes },
                  { id: 'layers', label: 'Camadas', icon: Layers },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setLeftTab(id)}
                  className={`flex flex-col items-center gap-0.5 rounded px-0.5 py-1.5 text-[9.5px] font-medium transition-colors ${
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
                  onAddBlock={handleAddBlock}
                  onAddGraphic={handleAddGraphic}
                  onUploadMedia={onUploadMedia}
                />
              )}

              {leftTab === 'arts' && (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-studio-muted">
                      Minhas artes ({format})
                    </span>
                    <button
                      type="button"
                      onClick={() => setLeftTab('templates')}
                      className="text-[11px] font-medium text-blue-500 hover:underline"
                    >
                      + Nova de modelo
                    </button>
                  </div>

                  {filteredArts.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-studio-border p-4 text-center">
                      <p className="text-xs text-studio-muted">
                        Nenhuma arte {format} criada ainda.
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
                                setSelectedLayerId(null);
                                setHistoryPast([]);
                                setHistoryFuture([]);
                              }}
                              className="w-full text-left"
                            >
                              <div className="truncate text-xs font-semibold text-studio-text">
                                {rec.draft.name}
                              </div>
                              <div className="mt-0.5 text-[11px] text-studio-muted tabular-nums">
                                {STUDIO_CATEGORY_LABELS[rec.draft.category]} · {rec.draft.defaultDurationSec}s ·{' '}
                                {rec.published
                                  ? dirty
                                    ? 'Não publicado'
                                    : 'No programa'
                                  : 'Rascunho'}
                              </div>
                            </button>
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
                                onClick={() =>
                                  handleDuplicateArt(rec, rec.draft.format === '16:9' ? '9:16' : '16:9')
                                }
                                className="rounded px-1.5 py-1 text-[10px] font-mono text-studio-muted hover:bg-studio-hover hover:text-studio-text"
                                title="Converter cópia para o outro formato"
                              >
                                → {rec.draft.format === '16:9' ? '9:16' : '16:9'}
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
                  {[...activeArt.layers]
                    .sort((a, b) => b.zIndex - a.zIndex)
                    .map((ly) => {
                      const sel = ly.id === selectedLayerId;
                      return (
                        <div
                          key={ly.id}
                          onClick={() => {
                            setSelectedLayerId(ly.id);
                            setEditMode('free');
                          }}
                          className={`flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs ${
                            sel
                              ? 'border-blue-500 bg-blue-600/10 text-studio-text'
                              : 'border-studio-border bg-studio-surface text-studio-body hover:border-blue-500/40'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              updateLayer(ly.id, (p) => ({ ...p, visible: !p.visible }));
                            }}
                            className="text-studio-muted hover:text-studio-text"
                          >
                            {ly.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                          </button>
                          <span className="min-w-0 flex-1 truncate">{ly.name}</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              updateLayer(ly.id, (p) => ({ ...p, locked: !p.locked }));
                            }}
                            className="text-studio-muted hover:text-studio-text"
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
            className="flex min-w-0 flex-1 flex-col items-center justify-center overflow-auto bg-studio-bg p-6"
            onClick={() => setSelectedLayerId(null)}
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
              <div
                ref={stageRef}
                onClick={(e) => e.stopPropagation()}
                className={`relative overflow-hidden rounded-lg border border-studio-border bg-black shadow-2xl ${
                  activeArt.format === '9:16'
                    ? 'h-[min(78vh,740px)] aspect-[9/16]'
                    : 'w-full max-w-[960px] aspect-[16/9]'
                }`}
              >
                <StudioArtCanvas
                  art={activeArt}
                  pixConfig={pixConfig}
                  instagramConfig={instagramConfig}
                  churchLogoId={churchLogoId}
                  churchName={churchName}
                  replayKey={replayKey}
                  renderLayerOverlay={
                    editMode === 'free'
                      ? (layer) => {
                          const isSel = layer.id === selectedLayerId;
                          return (
                            <div
                              onPointerDown={(e) => startDrag(e, layer, 'move')}
                              className={`absolute inset-0 ${
                                layer.locked ? 'cursor-not-allowed' : 'cursor-move'
                              } ${
                                isSel
                                  ? 'ring-2 ring-blue-400'
                                  : 'hover:ring-1 hover:ring-white/50'
                              }`}
                            >
                              {isSel && !layer.locked && (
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
                                </>
                              )}
                            </div>
                          );
                        }
                      : undefined
                  }
                  stageOverlay={
                    <>
                      {showSafeZone && (
                        <div
                          className="absolute border border-dashed border-white/25"
                          style={
                            activeArt.format === '9:16'
                              ? { top: '12%', bottom: '18%', left: '6%', right: '10%' }
                              : { top: '6%', bottom: '6%', left: '5%', right: '5%' }
                          }
                        />
                      )}
                      {snapGuide?.x && (
                        <div className="absolute inset-y-0 left-1/2 w-px bg-blue-400/90" />
                      )}
                      {snapGuide?.y && (
                        <div className="absolute inset-x-0 top-1/2 h-px bg-blue-400/90" />
                      )}
                    </>
                  }
                />
              </div>
            )}
            {activeArt && (
              <div className="mt-3 flex items-center gap-2 text-xs text-studio-muted tabular-nums">
                <span>{activeArt.format}</span>
                <span>·</span>
                <span>{activeArt.layers.length} camadas</span>
                <span>·</span>
                <span>{activeArt.defaultDurationSec}s no loop</span>
                {editMode === 'free' && (
                  <>
                    <span>·</span>
                    <span>Arraste para mover · Setas ajustam · Del remove</span>
                  </>
                )}
              </div>
            )}
          </main>

          {/* Right Inspector */}
          <aside className="w-80 shrink-0 overflow-y-auto border-l border-studio-border bg-studio-panel">
            {activeArt ? (
              <StudioInspector
                art={activeArt}
                editMode={editMode}
                selectedLayer={selectedLayer}
                pixConfig={pixConfig}
                instagramConfig={instagramConfig}
                availableImages={availableImages}
                customMedia={customMedia}
                presentationMedia={presentationMedia}
                onUpdateArt={updateActiveArt}
                onUpdateLayer={updateLayer}
                onApplyPalette={handleApplyPalette}
                onDuplicateLayer={handleDuplicateLayer}
                onDeleteLayer={handleDeleteLayer}
                onMoveLayerZ={handleMoveLayerZ}
                onUploadMedia={onUploadMedia}
                onOpenGallery={(galleryTab) => setLeftTab(galleryTab)}
              />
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
                  className={`relative overflow-hidden rounded-lg border border-studio-border bg-black shadow-2xl ${
                    activePlaylist.format === '9:16'
                      ? 'h-[min(72vh,680px)] aspect-[9/16]'
                      : 'w-full max-w-[900px] aspect-[16/9]'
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
            className={`relative overflow-hidden rounded-lg border border-white/15 bg-black shadow-2xl ${
              activeArt.format === '9:16'
                ? 'h-[min(86vh,900px)] aspect-[9/16]'
                : 'w-full max-w-[1280px] aspect-[16/9]'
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
    </div>
  );
}
