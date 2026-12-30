import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  Check,
  Eraser,
  Eye,
  Hand,
  Loader2,
  Paintbrush,
  Redo2,
  RotateCcw,
  Sparkles,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  isAiCutoutModelCached,
  loadAiCutoutQuality,
  resolveMediaSourceForProcessing,
  runAiBackgroundRemoval,
  saveAiCutoutQuality,
  saveCutoutCanvasToMedia,
  type AiCutoutProgress,
  type AiCutoutQuality,
} from '../../lib/studioAiCutout';
import type { StudioLayer } from '../../types/studio';

type PreviewBackdrop = 'checker' | 'dark' | 'light' | 'accent';
type BrushTool = 'erase' | 'restore' | 'pan';

interface StudioCutoutBrushModalProps {
  open: boolean;
  layer: StudioLayer | null;
  onClose: () => void;
  onApply: (result: {
    mediaId: string;
    originalMediaId: string;
  }) => void;
  onRevertOriginal?: () => void;
}

const MAX_UNDO_STEPS = 14;
const MAX_EDITOR_EDGE = 1600;

function loadImage(source: Blob | string): Promise<{ img: HTMLImageElement; revoke?: () => void }> {
  return new Promise((resolve, reject) => {
    const isBlob = typeof source !== 'string';
    const url = isBlob ? URL.createObjectURL(source) : source;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () =>
      resolve({ img, revoke: isBlob ? () => URL.revokeObjectURL(url) : undefined });
    img.onerror = () => {
      if (isBlob) URL.revokeObjectURL(url);
      reject(new Error('Não foi possível abrir a foto para remover o fundo.'));
    };
    img.src = url;
  });
}

export function StudioCutoutBrushModal({
  open,
  layer,
  onClose,
  onApply,
  onRevertOriginal,
}: StudioCutoutBrushModalProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const originalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const tempCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const undoStackRef = useRef<ImageData[]>([]);
  const redoStackRef = useRef<ImageData[]>([]);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const lastDrawPointRef = useRef<{ x: number; y: number } | null>(null);
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);
  const panStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  const [tool, setTool] = useState<BrushTool>('erase');
  const [brushSize, setBrushSize] = useState(44);
  const [brushSoftness, setBrushSoftness] = useState(55);
  const [backdrop, setBackdrop] = useState<PreviewBackdrop>('checker');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [comparing, setComparing] = useState(false);

  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiProgress, setAiProgress] = useState<AiCutoutProgress | null>(null);
  const [modelCached, setModelCached] = useState<boolean | null>(null);
  const [aiQuality, setAiQuality] = useState<AiCutoutQuality>(() => loadAiCutoutQuality());
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [imgDims, setImgDims] = useState<{ w: number; h: number } | null>(null);
  const openRef = useRef<boolean>(open);
  openRef.current = open;

  const originalMediaId = layer?.imageOriginalMediaId ?? layer?.mediaId ?? null;

  const refreshHistoryFlags = () => {
    setCanUndo(undoStackRef.current.length > 0);
    setCanRedo(redoStackRef.current.length > 0);
  };

  const compositeDisplay = (showOriginalOnly = comparing) => {
    const disp = displayCanvasRef.current;
    const orig = originalCanvasRef.current;
    const mask = maskCanvasRef.current;
    if (!disp || !orig || !mask) return;
    const ctx = disp.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, disp.width, disp.height);
    if (showOriginalOnly) {
      ctx.drawImage(orig, 0, 0);
      return;
    }

    let tmp = tempCanvasRef.current;
    if (!tmp) {
      tmp = document.createElement('canvas');
      tempCanvasRef.current = tmp;
    }
    if (tmp.width !== orig.width || tmp.height !== orig.height) {
      tmp.width = orig.width;
      tmp.height = orig.height;
    }
    const tCtx = tmp.getContext('2d');
    if (!tCtx) return;
    tCtx.clearRect(0, 0, tmp.width, tmp.height);
    tCtx.globalCompositeOperation = 'source-over';
    tCtx.drawImage(orig, 0, 0);
    tCtx.globalCompositeOperation = 'destination-in';
    tCtx.drawImage(mask, 0, 0);
    tCtx.globalCompositeOperation = 'source-over';

    ctx.drawImage(tmp, 0, 0);
  };

  useEffect(() => {
    if (!open || !layer) return;
    let cancelled = false;
    let initRafId = 0;
    setErrorMsg(null);
    setAiProgress(null);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setComparing(false);
    setTool('erase');
    undoStackRef.current = [];
    redoStackRef.current = [];
    refreshHistoryFlags();

    void isAiCutoutModelCached().then((ok) => {
      if (!cancelled) setModelCached(ok);
    });

    const loadAll = async () => {
      setLoading(true);
      let origCanvas: HTMLCanvasElement | null = null;
      let maskCanvas: HTMLCanvasElement | null = null;
      try {
        const origId = layer.imageOriginalMediaId ?? layer.mediaId;
        if (!origId) throw new Error('Nenhuma foto vinculada a esta camada.');
        const origSrc = await resolveMediaSourceForProcessing(origId);
        const { img: origImg, revoke: revokeOrig } = await loadImage(origSrc);
        if (cancelled) {
          revokeOrig?.();
          return;
        }

        const natW = Math.max(1, origImg.naturalWidth || origImg.width || 1);
        const natH = Math.max(1, origImg.naturalHeight || origImg.height || 1);
        const scale = Math.min(1, MAX_EDITOR_EDGE / Math.max(natW, natH));
        const w = Math.max(1, Math.round(natW * scale));
        const h = Math.max(1, Math.round(natH * scale));

        origCanvas = document.createElement('canvas');
        origCanvas.width = w;
        origCanvas.height = h;
        const oCtx = origCanvas.getContext('2d');
        oCtx?.drawImage(origImg, 0, 0, w, h);
        revokeOrig?.();

        maskCanvas = document.createElement('canvas');
        maskCanvas.width = w;
        maskCanvas.height = h;
        const mCtx = maskCanvas.getContext('2d', { willReadFrequently: true });
        if (!mCtx) throw new Error('Contexto gráfico indisponível.');

        // If layer already holds a saved AI/brush transparent PNG, seed mask from its alpha
        if (layer.imageCutoutApplied && layer.mediaId && layer.mediaId !== origId) {
          try {
            const cutSrc = await resolveMediaSourceForProcessing(layer.mediaId);
            const { img: cutImg, revoke: revokeCut } = await loadImage(cutSrc);
            if (cancelled) {
              revokeCut?.();
              origCanvas.width = 0;
              origCanvas.height = 0;
              maskCanvas.width = 0;
              maskCanvas.height = 0;
              return;
            }
            mCtx.clearRect(0, 0, w, h);
            mCtx.drawImage(cutImg, 0, 0, w, h);
            revokeCut?.();
          } catch {
            mCtx.fillStyle = '#FFFFFF';
            mCtx.fillRect(0, 0, w, h);
          }
        } else {
          // Seed from original alpha (preserves existing transparency if PNG already had cutout)
          mCtx.drawImage(origCanvas, 0, 0);
        }

        // Convert mask canvas to pure white RGB keeping alpha intact so destination-in is crisp
        const mData = mCtx.getImageData(0, 0, w, h);
        const md = mData.data;
        for (let i = 0; i < md.length; i += 4) {
          md[i] = 255;
          md[i + 1] = 255;
          md[i + 2] = 255;
        }
        mCtx.putImageData(mData, 0, 0);

        if (cancelled) {
          origCanvas.width = 0;
          origCanvas.height = 0;
          maskCanvas.width = 0;
          maskCanvas.height = 0;
          return;
        }
        originalCanvasRef.current = origCanvas;
        maskCanvasRef.current = maskCanvas;
        setImgDims({ w, h });

        initRafId = window.requestAnimationFrame(() => {
          initRafId = 0;
          if (cancelled) return;
          const disp = displayCanvasRef.current;
          if (!disp) return;
          disp.width = w;
          disp.height = h;
          compositeDisplay(false);
        });
      } catch (err) {
        if (origCanvas && originalCanvasRef.current !== origCanvas) {
          origCanvas.width = 0;
          origCanvas.height = 0;
        }
        if (maskCanvas && maskCanvasRef.current !== maskCanvas) {
          maskCanvas.width = 0;
          maskCanvas.height = 0;
        }
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error ? err.message : 'Erro ao abrir a imagem para ajuste.'
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadAll();

    return () => {
      cancelled = true;
      if (initRafId) {
        window.cancelAnimationFrame(initRafId);
        initRafId = 0;
      }
      if (originalCanvasRef.current) {
        originalCanvasRef.current.width = 0;
        originalCanvasRef.current.height = 0;
        originalCanvasRef.current = null;
      }
      if (maskCanvasRef.current) {
        maskCanvasRef.current.width = 0;
        maskCanvasRef.current.height = 0;
        maskCanvasRef.current = null;
      }
      if (tempCanvasRef.current) {
        tempCanvasRef.current.width = 0;
        tempCanvasRef.current.height = 0;
        tempCanvasRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, layer?.id]);

  useEffect(() => {
    if (open && imgDims) {
      compositeDisplay(comparing);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comparing, imgDims, open]);

  if (!open || !layer) return null;

  const pushUndoSnapshot = () => {
    const mask = maskCanvasRef.current;
    if (!mask) return;
    const mCtx = mask.getContext('2d', { willReadFrequently: true });
    if (!mCtx) return;
    const snap = mCtx.getImageData(0, 0, mask.width, mask.height);
    undoStackRef.current.push(snap);
    if (undoStackRef.current.length > MAX_UNDO_STEPS) {
      undoStackRef.current.shift();
    }
    redoStackRef.current = [];
    refreshHistoryFlags();
  };

  const handleUndo = () => {
    const mask = maskCanvasRef.current;
    const snap = undoStackRef.current.pop();
    if (!mask || !snap) return;
    const mCtx = mask.getContext('2d', { willReadFrequently: true });
    if (!mCtx) return;
    redoStackRef.current.push(mCtx.getImageData(0, 0, mask.width, mask.height));
    mCtx.putImageData(snap, 0, 0);
    compositeDisplay(false);
    refreshHistoryFlags();
  };

  const handleRedo = () => {
    const mask = maskCanvasRef.current;
    const snap = redoStackRef.current.pop();
    if (!mask || !snap) return;
    const mCtx = mask.getContext('2d', { willReadFrequently: true });
    if (!mCtx) return;
    undoStackRef.current.push(mCtx.getImageData(0, 0, mask.width, mask.height));
    mCtx.putImageData(snap, 0, 0);
    compositeDisplay(false);
    refreshHistoryFlags();
  };

  const clientToCanvasPoint = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const disp = displayCanvasRef.current;
    if (!disp) return null;
    const rect = disp.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * disp.width,
      y: ((clientY - rect.top) / rect.height) * disp.height,
    };
  };

  const stampBrushAt = (
    mCtx: CanvasRenderingContext2D,
    x: number,
    y: number,
    mode: 'erase' | 'restore',
    radius: number,
    softness01: number
  ) => {
    const innerR = Math.max(0.5, radius * (1 - softness01 * 0.85));
    mCtx.save();
    mCtx.globalCompositeOperation = mode === 'erase' ? 'destination-out' : 'source-over';
    const grad = mCtx.createRadialGradient(x, y, innerR, x, y, radius);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    mCtx.fillStyle = grad;
    mCtx.beginPath();
    mCtx.arc(x, y, radius, 0, Math.PI * 2);
    mCtx.fill();
    mCtx.restore();
  };

  const strokeSegment = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const mask = maskCanvasRef.current;
    const disp = displayCanvasRef.current;
    if (!mask || !disp || tool === 'pan') return;
    const mCtx = mask.getContext('2d');
    if (!mCtx) return;

    const rect = disp.getBoundingClientRect();
    const pxScale = rect.width > 0 ? disp.width / rect.width : 1;
    const radius = Math.max(3, (brushSize * 0.5) * pxScale);
    const softness01 = Math.max(0, Math.min(1, brushSoftness / 100));

    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dist = Math.hypot(dx, dy);
    const step = Math.max(1.5, radius * 0.25);
    const steps = Math.max(1, Math.ceil(dist / step));

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      stampBrushAt(mCtx, from.x + dx * t, from.y + dy * t, tool, radius, softness01);
    }
    compositeDisplay(false);
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (loading || saving || aiBusy || comparing) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      pinchStartRef.current = {
        dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y),
        zoom,
      };
      lastDrawPointRef.current = null;
      return;
    }

    if (tool === 'pan') {
      panStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
      return;
    }

    const pt = clientToCanvasPoint(e.clientX, e.clientY);
    if (!pt) return;
    pushUndoSnapshot();
    lastDrawPointRef.current = pt;
    strokeSegment(pt, pt);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (pinchStartRef.current.dist > 10) {
        const nextZoom = Math.max(1, Math.min(4, pinchStartRef.current.zoom * (dist / pinchStartRef.current.dist)));
        setZoom(nextZoom);
      }
      return;
    }

    if (tool === 'pan' && panStartRef.current) {
      setPan({
        x: panStartRef.current.panX + (e.clientX - panStartRef.current.x),
        y: panStartRef.current.panY + (e.clientY - panStartRef.current.y),
      });
      return;
    }

    const pt = clientToCanvasPoint(e.clientX, e.clientY);
    if (!pt || !lastDrawPointRef.current) return;
    strokeSegment(lastDrawPointRef.current, pt);
    lastDrawPointRef.current = pt;
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (activePointersRef.current.size === 0) {
      lastDrawPointRef.current = null;
      panStartRef.current = null;
    }
  };

  const handleRunAiInsideModal = async () => {
    if (!originalMediaId || aiBusy || loading) return;
    setErrorMsg(null);
    setAiBusy(true);
    try {
      const origCanvas = originalCanvasRef.current;
      const maskCanvas = maskCanvasRef.current;
      if (!origCanvas || !maskCanvas) throw new Error('Imagem ainda está carregando.');

      const origSource = await resolveMediaSourceForProcessing(originalMediaId);
      const res = await runAiBackgroundRemoval({
        source: origSource,
        layerName: layer.name,
        quality: aiQuality,
        onProgress: (p) => {
          if (openRef.current) setAiProgress(p);
        },
      });
      if (!openRef.current || maskCanvasRef.current !== maskCanvas) return;

      const { img: aiImg, revoke } = await loadImage(res.blob);
      if (!openRef.current || maskCanvasRef.current !== maskCanvas) {
        revoke?.();
        return;
      }
      pushUndoSnapshot();
      const mCtx = maskCanvas.getContext('2d', { willReadFrequently: true });
      if (mCtx) {
        mCtx.clearRect(0, 0, maskCanvas.width, maskCanvas.height);
        mCtx.drawImage(aiImg, 0, 0, maskCanvas.width, maskCanvas.height);
        const mData = mCtx.getImageData(0, 0, maskCanvas.width, maskCanvas.height);
        const md = mData.data;
        for (let i = 0; i < md.length; i += 4) {
          md[i] = 255;
          md[i + 1] = 255;
          md[i + 2] = 255;
        }
        mCtx.putImageData(mData, 0, 0);
      }
      revoke?.();
      setModelCached(true);
      compositeDisplay(false);
    } catch (err) {
      if (openRef.current) {
        setErrorMsg(err instanceof Error ? err.message : 'Erro ao executar IA local.');
      }
    } finally {
      if (openRef.current) {
        setAiBusy(false);
        setAiProgress(null);
      }
    }
  };

  const handleSave = async () => {
    const orig = originalCanvasRef.current;
    const mask = maskCanvasRef.current;
    if (!orig || !mask || !originalMediaId || saving) return;

    setSaving(true);
    setErrorMsg(null);
    let out: HTMLCanvasElement | null = null;
    try {
      out = document.createElement('canvas');
      out.width = orig.width;
      out.height = orig.height;
      const ctx = out.getContext('2d');
      if (!ctx) throw new Error('Contexto gráfico indisponível.');
      ctx.drawImage(orig, 0, 0);
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(mask, 0, 0);
      ctx.globalCompositeOperation = 'source-over';

      const saved = await saveCutoutCanvasToMedia(out, `${layer.name} · Sem fundo`);
      if (!openRef.current) return;
      onApply({ mediaId: saved.mediaId, originalMediaId });
      onClose();
    } catch (err) {
      if (openRef.current) {
        setErrorMsg(err instanceof Error ? err.message : 'Não foi possível salvar a imagem sem fundo.');
      }
    } finally {
      if (out) {
        out.width = 0;
        out.height = 0;
      }
      if (openRef.current) setSaving(false);
    }
  };

  const backdropStyle =
    backdrop === 'checker'
      ? {
          backgroundImage:
            'linear-gradient(45deg, #27272a 25%, transparent 25%), linear-gradient(-45deg, #27272a 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #27272a 75%), linear-gradient(-45deg, transparent 75%, #27272a 75%)',
          backgroundSize: '20px 20px',
          backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
          backgroundColor: '#18181b',
        }
      : backdrop === 'light'
        ? { backgroundColor: '#f4f4f5' }
        : backdrop === 'accent'
          ? { backgroundColor: '#1d4ed8' }
          : { backgroundColor: '#09090b' };

  return (
    <div
      className="fixed inset-0 z-[140] flex flex-col bg-zinc-950 text-white sm:items-center sm:justify-center sm:bg-black/80 sm:p-5 sm:backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Ajustar remover fundo com IA e pincel"
    >
      <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-zinc-950 sm:h-[min(860px,92dvh)] sm:max-w-4xl sm:rounded-2xl sm:border sm:border-white/12 sm:shadow-2xl">
        {/* Compact Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 px-3 py-2.5 sm:px-4">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving || aiBusy}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white/80 hover:bg-white/10 disabled:opacity-40 sm:h-9 sm:w-9"
              aria-label="Fechar"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold">Remover fundo e Pincel</h2>
              <p className="truncate text-[11px] text-white/55">
                {modelCached ? 'IA salva offline no aparelho' : 'Modelo IA offline baixa na 1ª vez'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={!canUndo || aiBusy}
              aria-label="Desfazer"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/85 disabled:opacity-30 sm:h-9 sm:w-9"
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={!canRedo || aiBusy}
              aria-label="Refazer"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/85 disabled:opacity-30 sm:h-9 sm:w-9"
            >
              <Redo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={loading || saving || aiBusy}
              className="flex h-10 items-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-600 px-3.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40 sm:h-9"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              <span>Aplicar</span>
            </button>
          </div>
        </div>

        {/* Canvas Viewport */}
        <div
          ref={stageRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={backdropStyle}
          className={`relative flex min-h-0 flex-1 touch-none select-none items-center justify-center overflow-hidden ${
            tool === 'pan' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'
          }`}
        >
          {loading ? (
            <div className="flex flex-col items-center gap-2 text-xs text-white/75">
              <Loader2 className="h-6 w-6 animate-spin text-blue-400" />
              <span>Carregando foto...</span>
            </div>
          ) : (
            <canvas
              ref={displayCanvasRef}
              className="max-h-full max-w-full object-contain transition-transform duration-75"
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: 'center center',
              }}
            />
          )}

          {aiBusy && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-zinc-950/75 px-6 text-center backdrop-blur-xs">
              <Loader2 className="h-7 w-7 animate-spin text-blue-400" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-white">
                  {aiProgress?.label ?? 'Removendo fundo com IA...'}
                </p>
                <p className="tabular-nums text-xs text-white/60">
                  {aiProgress ? `${aiProgress.percent}%` : 'Aguarde alguns segundos'}
                </p>
              </div>
              <div className="h-1.5 w-52 overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-blue-500 transition-all duration-200"
                  style={{ width: `${Math.max(8, aiProgress?.percent ?? 12)}%` }}
                />
              </div>
            </div>
          )}

          {/* Top-left floating backdrop switcher */}
          <div className="absolute left-3 top-3 flex items-center gap-1 rounded-xl border border-white/12 bg-zinc-950/80 p-1 backdrop-blur-md">
            {(
              [
                { id: 'checker', label: 'Xadrez' },
                { id: 'dark', label: 'Escuro' },
                { id: 'light', label: 'Claro' },
                { id: 'accent', label: 'Azul' },
              ] as Array<{ id: PreviewBackdrop; label: string }>
            ).map((b) => (
              <button
                key={b.id}
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => setBackdrop(b.id)}
                className={`h-7 whitespace-nowrap rounded-lg px-2 text-[11px] font-medium transition-colors ${
                  backdrop === b.id ? 'bg-white text-zinc-950' : 'text-white/70 hover:text-white'
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>

          {/* Top-right Compare & Zoom */}
          <div className="absolute right-3 top-3 flex items-center gap-1 rounded-xl border border-white/12 bg-zinc-950/80 p-1 backdrop-blur-md">
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                setComparing(true);
              }}
              onPointerUp={() => setComparing(false)}
              onPointerLeave={() => setComparing(false)}
              aria-label="Segure para comparar original"
              title="Segure para ver original"
              className={`flex h-7 items-center gap-1 whitespace-nowrap rounded-lg px-2 text-[11px] font-medium ${
                comparing ? 'bg-blue-600 text-white' : 'text-white/80 hover:text-white'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Original</span>
            </button>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => {
                setZoom((z) => {
                  const next = Math.max(1, Number((z - 0.5).toFixed(1)));
                  if (next === 1) setPan({ x: 0, y: 0 });
                  return next;
                });
              }}
              aria-label="Diminuir zoom"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-white/80 hover:bg-white/10"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="w-10 text-center tabular-nums text-[11px] text-white/75">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => setZoom((z) => Math.min(4, Number((z + 0.5).toFixed(1))))}
              aria-label="Aumentar zoom"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-white/80 hover:bg-white/10"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Bottom Thumb-Zone Controls */}
        <div className="shrink-0 space-y-2.5 border-t border-white/10 bg-zinc-950 px-3 py-3 sm:px-4">
          {errorMsg && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/12 px-3 py-2 text-xs text-red-300">
              {errorMsg}
            </div>
          )}

          {/* Tool Bar Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 p-1">
              <button
                type="button"
                onClick={() => setTool('erase')}
                className={`flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors sm:h-9 ${
                  tool === 'erase' ? 'bg-blue-600 text-white' : 'text-white/75 hover:text-white'
                }`}
              >
                <Eraser className="h-3.5 w-3.5" />
                <span>Apagar</span>
              </button>
              <button
                type="button"
                onClick={() => setTool('restore')}
                className={`flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors sm:h-9 ${
                  tool === 'restore' ? 'bg-emerald-600 text-white' : 'text-white/75 hover:text-white'
                }`}
              >
                <Paintbrush className="h-3.5 w-3.5" />
                <span>Restaurar</span>
              </button>
              <button
                type="button"
                onClick={() => setTool('pan')}
                aria-label="Mover imagem"
                className={`flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold transition-colors sm:h-9 ${
                  tool === 'pan' ? 'bg-white text-zinc-950' : 'text-white/75 hover:text-white'
                }`}
              >
                <Hand className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Mover</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div className="flex items-center rounded-xl border border-white/10 bg-white/5 p-0.5">
                <button
                  type="button"
                  disabled={aiBusy}
                  onClick={() => {
                    setAiQuality('balanced');
                    saveAiCutoutQuality('balanced');
                    void isAiCutoutModelCached('balanced').then(setModelCached);
                  }}
                  title="Equilibrada (ISNet FP16 · rápida e nítida)"
                  className={`h-9 whitespace-nowrap rounded-lg px-2.5 text-[11px] font-semibold transition-colors sm:h-8 ${
                    aiQuality === 'balanced' ? 'bg-white/15 text-white' : 'text-white/60 hover:text-white'
                  }`}
                >
                  Equilibrada
                </button>
                <button
                  type="button"
                  disabled={aiBusy}
                  onClick={() => {
                    setAiQuality('high');
                    saveAiCutoutQuality('high');
                    void isAiCutoutModelCached('high').then(setModelCached);
                  }}
                  title="Máxima (ISNet FP32 · melhor para cabelo e retratos)"
                  className={`h-9 whitespace-nowrap rounded-lg px-2.5 text-[11px] font-semibold transition-colors sm:h-8 ${
                    aiQuality === 'high' ? 'bg-blue-600/40 text-blue-200' : 'text-white/60 hover:text-white'
                  }`}
                >
                  Máxima
                </button>
              </div>
              <button
                type="button"
                onClick={() => void handleRunAiInsideModal()}
                disabled={aiBusy || loading}
                className="flex h-10 items-center gap-1.5 whitespace-nowrap rounded-xl border border-blue-400/40 bg-blue-600/20 px-3 text-xs font-semibold text-blue-200 hover:bg-blue-600/30 disabled:opacity-40 sm:h-9"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Remover fundo</span>
              </button>
              {layer.imageOriginalMediaId && onRevertOriginal && (
                <button
                  type="button"
                  onClick={() => {
                    onRevertOriginal();
                    onClose();
                  }}
                  disabled={aiBusy || saving}
                  className="flex h-10 items-center gap-1 whitespace-nowrap rounded-xl border border-white/12 bg-white/5 px-2.5 text-xs font-medium text-white/80 hover:bg-white/10 sm:h-9"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Original</span>
                </button>
              )}
            </div>
          </div>

          {/* Sliders */}
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <div className="flex items-center justify-between text-[11px] text-white/70">
                <span>Tamanho</span>
                <span className="tabular-nums">{brushSize} px</span>
              </div>
              <input
                type="range"
                min={8}
                max={140}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="h-2 w-full accent-blue-500"
              />
            </label>
            <label className="block space-y-1">
              <div className="flex items-center justify-between text-[11px] text-white/70">
                <span>Suavidade</span>
                <span className="tabular-nums">{brushSoftness}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={brushSoftness}
                onChange={(e) => setBrushSoftness(Number(e.target.value))}
                className="h-2 w-full accent-blue-500"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
