import { useState, type ReactNode } from 'react';
import {
  AlignCenter,
  AlignHorizontalJustifyCenter,
  AlignLeft,
  AlignRight,
  AlignVerticalJustifyCenter,
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Building2,
  Check,
  Copy,
  Crosshair,
  Hand,
  History,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Loader2,
  Lock,
  Maximize2,
  Moon,
  Move,
  Paintbrush,
  Play,
  Plus,
  RotateCcw,
  Ruler,
  Shapes,
  Sparkles,
  Sun,
  Trash2,
  Type,
  Unlock,
  UserRound,
  Wand2,
} from 'lucide-react';
import type { StudioArt, StudioArtPage, StudioFormat, StudioLayer, StudioLayerKind } from '../../types/studio';
import type { StudioCutoutMode } from '../../lib/studioCutout';
import {
  loadAiCutoutQuality,
  resolveMediaSourceForProcessing,
  runAiBackgroundRemoval,
  saveAiCutoutQuality,
  type AiCutoutProgress,
  type AiCutoutQuality,
} from '../../lib/studioAiCutout';
import { StudioPrecisionNudgePad } from '../studio/StudioPrecisionNudgePad';
import { usePWAInstall } from '../../hooks/usePWAInstall';

export type CanvaAddTab = 'text' | 'speaker' | 'media' | 'elements' | 'background';
export type CanvaPositionTab = 'align' | 'nudge';

interface MobileAddSheetContentProps {
  initialTab?: CanvaAddTab;
  onAddLayer: (kind: StudioLayerKind) => void;
  onOpenSpeakerSwap: () => void;
  onOpenMediaForLayer: () => void;
  onOpenMediaForBg: () => void;
  onOpenElements: () => void;
  onOpenBgFx: () => void;
  onOpenQuickEdit: () => void;
}

export function MobileAddSheetContent({
  initialTab = 'text',
  onAddLayer,
  onOpenSpeakerSwap,
  onOpenMediaForLayer,
  onOpenMediaForBg,
  onOpenElements,
  onOpenBgFx,
  onOpenQuickEdit,
}: MobileAddSheetContentProps) {
  const [tab, setTab] = useState<CanvaAddTab>(initialTab);

  const tabs: Array<{ id: CanvaAddTab; label: string; icon: typeof Type }> = [
    { id: 'text', label: 'Texto', icon: Type },
    { id: 'speaker', label: 'Preletor', icon: UserRound },
    { id: 'media', label: 'Fotos', icon: ImageIcon },
    { id: 'elements', label: 'Elementos', icon: Shapes },
    { id: 'background', label: 'Fundo', icon: Sparkles },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-5 gap-1 rounded-2xl bg-studio-bg p-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl px-1 text-[11px] font-medium transition-colors ${
                active
                  ? 'bg-studio-surface text-blue-600 shadow-sm dark:text-blue-400'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate whitespace-nowrap">{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'text' && (
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => onAddLayer('text')}
            className="flex min-h-[56px] w-full items-center justify-between rounded-2xl bg-blue-600 px-4 text-left text-white transition-transform active:scale-[0.99]"
          >
            <div>
              <div className="text-sm font-bold">Adicionar Título ou Texto</div>
              <div className="text-xs text-blue-100">Cria uma caixa de texto pronta para digitar</div>
            </div>
            <Plus className="h-5 w-5 shrink-0" />
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onAddLayer('badge')}
              className="flex min-h-[60px] flex-col justify-center rounded-2xl border border-studio-border bg-studio-bg px-3.5 py-2.5 text-left hover:border-blue-500/60"
            >
              <span className="text-xs font-bold text-studio-text">Selo / Etiqueta</span>
              <span className="text-[11px] text-studio-muted">Ex.: Domingo · 19h</span>
            </button>
            <button
              type="button"
              onClick={() => onAddLayer('ticker')}
              className="flex min-h-[60px] flex-col justify-center rounded-2xl border border-studio-border bg-studio-bg px-3.5 py-2.5 text-left hover:border-blue-500/60"
            >
              <span className="text-xs font-bold text-studio-text">Faixa / Letreiro</span>
              <span className="text-[11px] text-studio-muted">Barra de destaque</span>
            </button>
            <button
              type="button"
              onClick={() => onAddLayer('agenda')}
              className="flex min-h-[60px] flex-col justify-center rounded-2xl border border-studio-border bg-studio-bg px-3.5 py-2.5 text-left hover:border-blue-500/60"
            >
              <span className="text-xs font-bold text-studio-text">Agenda de Cultos</span>
              <span className="text-[11px] text-studio-muted">Lista de horários</span>
            </button>
            <button
              type="button"
              onClick={onOpenQuickEdit}
              className="flex min-h-[60px] flex-col justify-center rounded-2xl border border-blue-500/35 bg-blue-600/10 px-3.5 py-2.5 text-left"
            >
              <span className="text-xs font-bold text-blue-500">Edição Rápida</span>
              <span className="text-[11px] text-studio-muted">Editar textos do flyer</span>
            </button>
          </div>
        </div>
      )}

      {tab === 'speaker' && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={onOpenSpeakerSwap}
            className="flex min-h-[68px] w-full items-center gap-3.5 rounded-2xl bg-blue-600 px-4 py-3 text-left text-white active:scale-[0.99]"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <UserRound className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold">Trocar Preletor no Flyer</div>
              <div className="text-xs text-blue-100">
                Foto, remover fundo, degradê na base e harmonização
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onAddLayer('image')}
            className="flex min-h-[52px] w-full items-center justify-between rounded-2xl border border-studio-border bg-studio-bg px-4 text-left text-studio-text"
          >
            <span className="text-xs font-semibold">Adicionar nova foto avulsa</span>
            <ImageIcon className="h-4 w-4 text-blue-500" />
          </button>
        </div>
      )}

      {tab === 'media' && (
        <div className="grid grid-cols-1 gap-2.5">
          <button
            type="button"
            onClick={onOpenMediaForLayer}
            className="flex min-h-[60px] items-center gap-3 rounded-2xl bg-blue-600 px-4 text-left text-white active:scale-[0.99]"
          >
            <ImageIcon className="h-5 w-5 shrink-0" />
            <div>
              <div className="text-sm font-bold">Inserir Foto ou Galeria</div>
              <div className="text-xs text-blue-100">Enviar do celular ou escolher foto salva</div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => onAddLayer('logo')}
            className="flex min-h-[54px] items-center justify-between rounded-2xl border border-studio-border bg-studio-bg px-4 text-left text-studio-text"
          >
            <div>
              <div className="text-xs font-bold">Logo da Igreja</div>
              <div className="text-[11px] text-studio-muted">Usa a marca configurada no app</div>
            </div>
            <Building2 className="h-4 w-4 text-blue-500" />
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onAddLayer('pix-qr')}
              className="flex min-h-[52px] items-center justify-center rounded-2xl border border-studio-border bg-studio-bg text-xs font-semibold text-studio-text"
            >
              QR Code PIX
            </button>
            <button
              type="button"
              onClick={() => onAddLayer('instagram-qr')}
              className="flex min-h-[52px] items-center justify-center rounded-2xl border border-studio-border bg-studio-bg text-xs font-semibold text-studio-text"
            >
              QR Instagram
            </button>
          </div>
        </div>
      )}

      {tab === 'elements' && (
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onOpenElements}
            className="flex min-h-[60px] w-full items-center gap-3 rounded-2xl bg-blue-600 px-4 text-left text-white active:scale-[0.99]"
          >
            <Shapes className="h-5 w-5 shrink-0" />
            <div>
              <div className="text-sm font-bold">Abrir Biblioteca de Elementos</div>
              <div className="text-xs text-blue-100">Figurinhas, luzes, flares, formas e ícones</div>
            </div>
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onAddLayer('shape')}
              className="flex min-h-[52px] items-center justify-center rounded-2xl border border-studio-border bg-studio-bg text-xs font-semibold text-studio-text"
            >
              Forma / Cartão
            </button>
            <button
              type="button"
              onClick={() => onAddLayer('countdown')}
              className="flex min-h-[52px] items-center justify-center rounded-2xl border border-studio-border bg-studio-bg text-xs font-semibold text-studio-text"
            >
              Contagem Regressiva
            </button>
          </div>
        </div>
      )}

      {tab === 'background' && (
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onOpenBgFx}
            className="flex min-h-[60px] w-full items-center gap-3 rounded-2xl bg-blue-600 px-4 text-left text-white active:scale-[0.99]"
          >
            <Sparkles className="h-5 w-5 shrink-0" />
            <div>
              <div className="text-sm font-bold">Fundos, Degradês & Atmosfera</div>
              <div className="text-xs text-blue-100">Cores, texturas, vinheta e desfoque do fundo</div>
            </div>
          </button>
          <button
            type="button"
            onClick={onOpenMediaForBg}
            className="flex min-h-[54px] w-full items-center justify-between rounded-2xl border border-studio-border bg-studio-bg px-4 text-left text-studio-text"
          >
            <span className="text-xs font-semibold">Escolher imagem de fundo da galeria</span>
            <ImageIcon className="h-4 w-4 text-blue-500" />
          </button>
        </div>
      )}
    </div>
  );
}

interface MobilePositionSheetContentProps {
  layer: StudioLayer;
  onAlign: (
    kind:
      | 'center-h'
      | 'center-v'
      | 'center-both'
      | 'align-left'
      | 'align-right'
      | 'align-top'
      | 'align-bottom'
  ) => void;
  onReorder: (dir: 'up' | 'down') => void;
  onOpenStackPicker: () => void;
  onToggleLock: () => void;
  onNudge: (dx: number, dy: number) => void;
  onScaleDelta: (deltaPct: number) => void;
  onRotateDelta: (deltaDeg: number) => void;
  onResetRotation: () => void;
}

export function MobilePositionSheetContent({
  layer,
  onAlign,
  onReorder,
  onOpenStackPicker,
  onToggleLock,
  onNudge,
  onScaleDelta,
  onRotateDelta,
  onResetRotation,
}: MobilePositionSheetContentProps) {
  const [tab, setTab] = useState<CanvaPositionTab>('align');

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-studio-bg p-1">
        <button
          type="button"
          onClick={() => setTab('align')}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-colors ${
            tab === 'align'
              ? 'bg-studio-surface text-blue-600 shadow-sm dark:text-blue-400'
              : 'text-studio-muted'
          }`}
        >
          <Crosshair className="h-4 w-4" /> Alinhar e Ordem
        </button>
        <button
          type="button"
          onClick={() => setTab('nudge')}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-colors ${
            tab === 'nudge'
              ? 'bg-studio-surface text-blue-600 shadow-sm dark:text-blue-400'
              : 'text-studio-muted'
          }`}
        >
          <Move className="h-4 w-4" /> Ajuste Fino
        </button>
      </div>

      {tab === 'align' ? (
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-studio-muted">Alinhar na página</div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => onAlign('align-left')}
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-bg text-xs font-semibold text-studio-text active:scale-[0.98]"
              >
                <AlignLeft className="h-4 w-4 text-blue-500" /> Esquerda
              </button>
              <button
                type="button"
                onClick={() => onAlign('center-h')}
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-bg text-xs font-semibold text-studio-text active:scale-[0.98]"
              >
                <AlignHorizontalJustifyCenter className="h-4 w-4 text-blue-500" /> Centro H
              </button>
              <button
                type="button"
                onClick={() => onAlign('align-right')}
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-bg text-xs font-semibold text-studio-text active:scale-[0.98]"
              >
                <AlignRight className="h-4 w-4 text-blue-500" /> Direita
              </button>
              <button
                type="button"
                onClick={() => onAlign('align-top')}
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-bg text-xs font-semibold text-studio-text active:scale-[0.98]"
              >
                <ArrowUp className="h-4 w-4 text-blue-500" /> Topo
              </button>
              <button
                type="button"
                onClick={() => onAlign('center-v')}
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-bg text-xs font-semibold text-studio-text active:scale-[0.98]"
              >
                <AlignVerticalJustifyCenter className="h-4 w-4 text-blue-500" /> Centro V
              </button>
              <button
                type="button"
                onClick={() => onAlign('align-bottom')}
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-bg text-xs font-semibold text-studio-text active:scale-[0.98]"
              >
                <ArrowDown className="h-4 w-4 text-blue-500" /> Base
              </button>
            </div>
            <button
              type="button"
              onClick={() => onAlign('center-both')}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600/15 text-xs font-semibold text-blue-500 active:scale-[0.99]"
            >
              <AlignCenter className="h-4 w-4" /> Centralizar exatamente no meio
            </button>
          </div>

          <div className="space-y-2 border-t border-studio-border pt-3">
            <div className="text-xs font-semibold text-studio-muted">Ordem e camadas</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onReorder('up')}
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-bg text-xs font-semibold text-studio-text"
              >
                <ArrowUp className="h-4 w-4 text-blue-500" /> Para frente
              </button>
              <button
                type="button"
                onClick={() => onReorder('down')}
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-bg text-xs font-semibold text-studio-text"
              >
                <ArrowDown className="h-4 w-4 text-blue-500" /> Para trás
              </button>
              <button
                type="button"
                onClick={onOpenStackPicker}
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-bg text-xs font-semibold text-studio-text"
              >
                <Layers className="h-4 w-4 text-blue-500" /> Sobreposição
              </button>
              <button
                type="button"
                onClick={onToggleLock}
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-bg text-xs font-semibold text-studio-text"
              >
                {layer.locked ? (
                  <>
                    <Unlock className="h-4 w-4 text-amber-500" /> Destravar
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4 text-studio-muted" /> Travar
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <StudioPrecisionNudgePad
          layer={layer}
          variant="mobile"
          onNudge={onNudge}
          onScaleDelta={onScaleDelta}
          onRotateDelta={onRotateDelta}
          onResetRotation={onResetRotation}
          onCenterH={() => onAlign('center-h')}
          onCenterV={() => onAlign('center-v')}
          onCenterBoth={() => onAlign('center-both')}
        />
      )}
    </div>
  );
}

interface MobileCutoutMaskSheetContentProps {
  layer: StudioLayer;
  onUpdateLayer: (updater: (l: StudioLayer) => StudioLayer) => void;
  onSetClipMask: (
    mask: 'none' | 'fade-bottom' | 'circle' | 'squircle' | 'arch' | 'diamond' | 'hexagon'
  ) => void;
  onOpenSpeakerSwap: () => void;
  onOpenCutoutBrush?: () => void;
}

export function MobileCutoutMaskSheetContent({
  layer,
  onUpdateLayer,
  onSetClipMask,
  onOpenSpeakerSwap,
  onOpenCutoutBrush,
}: MobileCutoutMaskSheetContentProps) {
  const [aiRunning, setAiRunning] = useState(false);
  const [aiProgress, setAiProgress] = useState<AiCutoutProgress | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiQuality, setAiQuality] = useState<AiCutoutQuality>(() => loadAiCutoutQuality());

  const activeMask = layer.style.clipMask || layer.imageMask || 'none';
  const cutoutEnabled = Boolean(layer.imageAutoCutout);
  const cutoutMode: StudioCutoutMode = layer.imageCutoutMode ?? 'auto-edge';

  const handleRunAiCutout = async () => {
    if (aiRunning) return;
    const srcMediaId = layer.imageOriginalMediaId ?? layer.mediaId;
    if (!srcMediaId) {
      setAiError('Esta camada não possui imagem carregada.');
      return;
    }
    setAiError(null);
    setAiRunning(true);
    setAiProgress({ stage: 'preparing', percent: 5, label: 'Preparando imagem...' });
    try {
      const source = await resolveMediaSourceForProcessing(srcMediaId);
      const result = await runAiBackgroundRemoval({
        source,
        layerName: layer.name,
        quality: aiQuality,
        onProgress: (p) => setAiProgress(p),
      });
      onUpdateLayer((prev) => ({
        ...prev,
        imageOriginalMediaId: prev.imageOriginalMediaId ?? prev.mediaId,
        mediaId: result.mediaId,
        imageCutoutApplied: true,
        imageAutoCutout: false,
      }));
      setAiProgress(null);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Falha ao remover o fundo com IA.');
      setAiProgress(null);
    } finally {
      setAiRunning(false);
    }
  };

  const handleRevertOriginal = () => {
    if (!layer.imageOriginalMediaId) return;
    onUpdateLayer((prev) => ({
      ...prev,
      mediaId: prev.imageOriginalMediaId ?? prev.mediaId,
      imageOriginalMediaId: undefined,
      imageCutoutApplied: false,
      imageAutoCutout: false,
      imageUpscaleFactor: undefined,
    }));
  };

  return (
    <div className="space-y-3.5">
      {/* Primary On-Device AI Background Removal */}
      <div className="space-y-2.5 rounded-2xl border border-studio-border bg-studio-bg p-3">
        <div>
          <div className="text-sm font-bold text-studio-text">Remover fundo com IA</div>
          <div className="text-xs text-studio-muted">
            Separa pessoa e cabelo · salvo 100% offline após o 1º uso
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-studio-border bg-studio-surface p-1">
          <button
            type="button"
            disabled={aiRunning}
            onClick={() => {
              setAiQuality('balanced');
              saveAiCutoutQuality('balanced');
            }}
            className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
              aiQuality === 'balanced'
                ? 'bg-blue-600/15 text-blue-500 ring-1 ring-blue-500/30'
                : 'text-studio-muted hover:text-studio-text'
            }`}
          >
            Equilibrada (FP16)
          </button>
          <button
            type="button"
            disabled={aiRunning}
            onClick={() => {
              setAiQuality('high');
              saveAiCutoutQuality('high');
            }}
            className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
              aiQuality === 'high'
                ? 'bg-blue-600 text-white'
                : 'text-studio-muted hover:text-studio-text'
            }`}
          >
            Máxima (FP32)
          </button>
        </div>

        <button
          type="button"
          disabled={aiRunning}
          onClick={handleRunAiCutout}
          className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition-colors active:bg-blue-700 disabled:opacity-60"
        >
          {aiRunning ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span className="truncate">{aiProgress?.label ?? 'Removendo fundo...'}</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              <span>
                {layer.imageCutoutApplied ? 'Refazer remover fundo' : 'Remover fundo com IA'}
              </span>
            </>
          )}
        </button>

        {aiProgress && (
          <div className="space-y-1">
            <div className="h-2 w-full overflow-hidden rounded-full bg-studio-surface">
              <div
                className="h-full rounded-full bg-blue-500 transition-[width] duration-200"
                style={{ width: `${Math.max(4, Math.min(100, aiProgress.percent))}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-studio-muted tabular-nums">
              <span className="truncate">{aiProgress.label}</span>
              <span>{Math.round(aiProgress.percent)}%</span>
            </div>
          </div>
        )}

        {aiError && (
          <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-500">
            {aiError}
          </p>
        )}

        <div className="flex gap-2">
          {onOpenCutoutBrush && (
            <button
              type="button"
              onClick={onOpenCutoutBrush}
              className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-surface px-3 text-xs font-semibold text-studio-text active:bg-studio-elevated"
            >
              <Paintbrush className="h-4 w-4" />
              <span>Ajustar com pincel</span>
            </button>
          )}
          {layer.imageOriginalMediaId && (
            <button
              type="button"
              onClick={handleRevertOriginal}
              className="flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-surface px-3 text-xs font-semibold text-studio-muted active:bg-studio-elevated"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Original</span>
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Classic Flood-Fill / Chroma Mode (good for solid logos) */}
      <details className="rounded-2xl border border-studio-border bg-studio-bg px-3 py-2.5">
        <summary className="flex min-h-[28px] cursor-pointer select-none items-center justify-between text-xs font-semibold text-studio-muted">
          <span>Modo rápido por cor / borda (logos)</span>
          <span className="text-[11px] font-normal">
            {cutoutEnabled ? 'Ativo' : 'Opcional'}
          </span>
        </summary>
        <div className="mt-3 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-studio-muted">Ativar remoção rápida</span>
            <button
              type="button"
              onClick={() =>
                onUpdateLayer((l) => {
                  const next = !l.imageAutoCutout;
                  return {
                    ...l,
                    imageAutoCutout: next,
                    imageCutoutMode: l.imageCutoutMode ?? 'auto-edge',
                    imageCutoutTolerance: l.imageCutoutTolerance ?? 28,
                    imageCutoutSoftness: l.imageCutoutSoftness ?? 2,
                    imageMask:
                      next && (!l.imageMask || l.imageMask === 'none') ? 'fade-bottom' : l.imageMask,
                  };
                })
              }
              className={`flex min-h-[40px] min-w-[78px] items-center justify-center rounded-xl px-3 text-xs font-bold transition-colors ${
                cutoutEnabled
                  ? 'bg-blue-600 text-white'
                  : 'border border-studio-border bg-studio-surface text-studio-text'
              }`}
            >
              {cutoutEnabled ? 'Ativo' : 'Ativar'}
            </button>
          </div>

          {cutoutEnabled && (
            <>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { id: 'auto-edge', label: 'Auto' },
                    { id: 'dark-stage', label: 'Escuro' },
                    { id: 'light-studio', label: 'Claro' },
                    { id: 'chroma', label: 'Cor' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onUpdateLayer((l) => ({ ...l, imageCutoutMode: m.id }))}
                    className={`min-h-[40px] rounded-xl text-xs font-semibold ${
                      cutoutMode === m.id
                        ? 'bg-blue-600 text-white'
                        : 'border border-studio-border bg-studio-surface text-studio-muted'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="text-studio-muted">Tolerância</span>
                    <span className="font-mono tabular-nums text-studio-text">
                      {Math.round(layer.imageCutoutTolerance ?? 28)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={8}
                    max={80}
                    step={1}
                    value={layer.imageCutoutTolerance ?? 28}
                    onChange={(e) =>
                      onUpdateLayer((l) => ({ ...l, imageCutoutTolerance: Number(e.target.value) }))
                    }
                    className="w-full accent-blue-500"
                  />
                </label>
                <label className="block">
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="text-studio-muted">Suavidade borda</span>
                    <span className="font-mono tabular-nums text-studio-text">
                      {layer.imageCutoutSoftness ?? 2}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={6}
                    step={1}
                    value={layer.imageCutoutSoftness ?? 2}
                    onChange={(e) =>
                      onUpdateLayer((l) => ({ ...l, imageCutoutSoftness: Number(e.target.value) }))
                    }
                    className="w-full accent-blue-500"
                  />
                </label>
              </div>
            </>
          )}
        </div>
      </details>

      <div className="space-y-2.5">
        <div className="text-xs font-semibold text-studio-muted">Máscara e degradê na base</div>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'none', label: 'Nenhum' },
              { id: 'fade-bottom', label: 'Degradê Base' },
              { id: 'circle', label: 'Círculo' },
              { id: 'squircle', label: 'Superelipse' },
              { id: 'arch', label: 'Arco' },
              { id: 'hexagon', label: 'Hexágono' },
            ] as const
          ).map((m) => {
            const active = activeMask === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSetClipMask(m.id)}
                className={`min-h-[44px] rounded-xl border px-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-blue-500 bg-blue-600 text-white'
                    : 'border-studio-border bg-studio-bg text-studio-text'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        {activeMask === 'fade-bottom' && (
          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-studio-border bg-studio-bg p-3">
            <label className="block">
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-studio-muted">Altura do corte</span>
                <span className="font-mono tabular-nums text-studio-text">
                  {Math.round(layer.imageFadeStart ?? 38)}%
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={85}
                step={1}
                value={layer.imageFadeStart ?? 38}
                onChange={(e) =>
                  onUpdateLayer((l) => ({ ...l, imageFadeStart: Number(e.target.value) }))
                }
                className="w-full accent-blue-500"
              />
            </label>
            <label className="block">
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-studio-muted">Suavidade</span>
                <span className="font-mono tabular-nums text-studio-text">
                  {Math.round(layer.imageFadeSoftness ?? 52)}%
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={75}
                step={1}
                value={layer.imageFadeSoftness ?? 52}
                onChange={(e) =>
                  onUpdateLayer((l) => ({ ...l, imageFadeSoftness: Number(e.target.value) }))
                }
                className="w-full accent-blue-500"
              />
            </label>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onOpenSpeakerSwap}
        className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-blue-500/40 bg-blue-600/12 text-xs font-semibold text-blue-500"
      >
        <UserRound className="h-4 w-4" /> Abrir assistente completo de Preletor
      </button>
    </div>
  );
}

interface MobileFormatPagesSheetContentProps {
  art: StudioArt;
  pages: StudioArtPage[];
  activePageId: string | null;
  showSafeZone: boolean;
  onConvertFormat: (format: StudioFormat) => void;
  onOpenMagicResize: () => void;
  onToggleSafeZone: () => void;
  onSelectPage: (pageId: string) => void;
  onAddPage: () => void;
  onDuplicatePage: () => void;
  onDeletePage: () => void;
}

export function MobileFormatPagesSheetContent({
  art,
  pages,
  activePageId,
  showSafeZone,
  onConvertFormat,
  onOpenMagicResize,
  onToggleSafeZone,
  onSelectPage,
  onAddPage,
  onDuplicatePage,
  onDeletePage,
}: MobileFormatPagesSheetContentProps) {
  const formats: Array<{ id: StudioFormat; title: string; dims: string }> = [
    { id: '4:5', title: 'Feed Instagram', dims: '4:5 · 1080×1350' },
    { id: '9:16', title: 'Story / Reels', dims: '9:16 · 1080×1920' },
    { id: '1:1', title: 'Quadrado', dims: '1:1 · 1080×1080' },
    { id: '16:9', title: 'Telão / Projeção', dims: '16:9 · 1920×1080' },
  ];

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <div className="text-xs font-semibold text-studio-muted">Formato da arte</div>
        <div className="grid grid-cols-2 gap-2">
          {formats.map((f) => {
            const active = art.format === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onConvertFormat(f.id)}
                className={`flex min-h-[58px] items-center justify-between rounded-2xl border px-3.5 py-2.5 text-left transition-colors ${
                  active
                    ? 'border-blue-500 bg-blue-600/15 text-studio-text'
                    : 'border-studio-border bg-studio-bg text-studio-text'
                }`}
              >
                <div>
                  <div className="text-xs font-bold">{f.title}</div>
                  <div className="text-[11px] text-studio-muted tabular-nums">{f.dims}</div>
                </div>
                {active && <Check className="h-4 w-4 shrink-0 text-blue-500" />}
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={onOpenMagicResize}
            className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-bg text-xs font-semibold text-studio-text"
          >
            <Maximize2 className="h-4 w-4 text-blue-500" /> Gerar Cópias
          </button>
          <button
            type="button"
            onClick={onToggleSafeZone}
            className={`flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold ${
              showSafeZone
                ? 'border-amber-500 bg-amber-500/15 text-amber-500'
                : 'border-studio-border bg-studio-bg text-studio-text'
            }`}
          >
            <Ruler className="h-4 w-4" /> {showSafeZone ? 'Ocultar Guias' : 'Zona Segura'}
          </button>
        </div>
      </div>

      <div className="space-y-2.5 border-t border-studio-border pt-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-studio-muted tabular-nums">
            Páginas / Carrossel · {pages.length} {pages.length === 1 ? 'slide' : 'slides'}
          </span>
          <button
            type="button"
            onClick={onAddPage}
            className="flex min-h-[38px] items-center gap-1 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" /> Novo slide
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {pages.map((p, idx) => {
            const active = p.id === activePageId;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPage(p.id)}
                className={`flex min-h-[46px] items-center justify-center rounded-xl border text-xs font-semibold tabular-nums ${
                  active
                    ? 'border-blue-500 bg-blue-600 text-white'
                    : 'border-studio-border bg-studio-bg text-studio-text'
                }`}
              >
                Slide {idx + 1}
              </button>
            );
          })}
        </div>

        {pages.length > 1 && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onDuplicatePage}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-bg text-xs font-semibold text-studio-text"
            >
              <Copy className="h-4 w-4" /> Duplicar slide
            </button>
            <button
              type="button"
              onClick={onDeletePage}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 text-xs font-semibold text-rose-500"
            >
              <Trash2 className="h-4 w-4" /> Excluir slide
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

interface MobileMoreSheetContentProps {
  artFormatLabel: string;
  pagesCount: number;
  stageZoom: number;
  stagePanMode: boolean;
  showSafeZone: boolean;
  standaloneMode: boolean;
  themeMode?: 'dark' | 'light';
  onToggleTheme?: () => void;
  installActionSlot?: ReactNode;
  onOpenFormatPages: () => void;
  onOpenSpeakerSwap: () => void;
  onOpenBrand: () => void;
  onOpenStyles: () => void;
  onOpenBgFx: () => void;
  onToggleStagePan: () => void;
  onToggleSafeZone: () => void;
  onOpenMagicResize: () => void;
  onOpenVersions?: () => void;
  onOpenSeries?: () => void;
  onSaveAsTemplate?: () => void;
  onOpenPlaylists: () => void;
}

export function MobileMoreSheetContent({
  artFormatLabel,
  pagesCount,
  stageZoom,
  stagePanMode,
  showSafeZone,
  standaloneMode,
  themeMode,
  onToggleTheme,
  installActionSlot,
  onOpenFormatPages,
  onOpenSpeakerSwap,
  onOpenBrand,
  onOpenStyles,
  onOpenBgFx,
  onToggleStagePan,
  onToggleSafeZone,
  onOpenMagicResize,
  onOpenVersions,
  onOpenSeries,
  onSaveAsTemplate,
  onOpenPlaylists,
}: MobileMoreSheetContentProps) {
  const { isInstalled } = usePWAInstall();
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="px-1 text-[11px] font-semibold uppercase tracking-wide text-studio-muted">
          Projeto
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onOpenFormatPages}
            className="flex min-h-[60px] flex-col justify-center gap-0.5 rounded-2xl border border-studio-border bg-studio-bg px-3.5 py-2.5 text-left transition-colors active:scale-[0.98]"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-studio-text">
              <LayoutGrid className="h-4 w-4 text-blue-500" /> Formato e Slides
            </div>
            <span className="text-[11px] text-studio-muted tabular-nums">
              {artFormatLabel} · {pagesCount} {pagesCount === 1 ? 'página' : 'páginas'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenMagicResize}
            className="flex min-h-[60px] flex-col justify-center gap-0.5 rounded-2xl border border-studio-border bg-studio-bg px-3.5 py-2.5 text-left transition-colors active:scale-[0.98]"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-studio-text">
              <Maximize2 className="h-4 w-4 text-blue-500" /> Cópias em Lote
            </div>
            <span className="text-[11px] text-studio-muted">Feed, Story e Telão</span>
          </button>

          {onOpenSeries && (
            <button
              type="button"
              onClick={onOpenSeries}
              className="flex min-h-[60px] flex-col justify-center gap-0.5 rounded-2xl border border-studio-border bg-studio-bg px-3.5 py-2.5 text-left transition-colors active:scale-[0.98]"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-studio-text">
                <Layers className="h-4 w-4 text-blue-500" /> Gerar Série
              </div>
              <span className="text-[11px] text-studio-muted">Vários títulos e datas</span>
            </button>
          )}

          {onOpenVersions && (
            <button
              type="button"
              onClick={onOpenVersions}
              className="flex min-h-[60px] flex-col justify-center gap-0.5 rounded-2xl border border-studio-border bg-studio-bg px-3.5 py-2.5 text-left transition-colors active:scale-[0.98]"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-studio-text">
                <History className="h-4 w-4 text-blue-500" /> Versões
              </div>
              <span className="text-[11px] text-studio-muted">Histórico visual offline</span>
            </button>
          )}

          {onSaveAsTemplate && (
            <button
              type="button"
              onClick={onSaveAsTemplate}
              className="flex min-h-[60px] flex-col justify-center gap-0.5 rounded-2xl border border-studio-border bg-studio-bg px-3.5 py-2.5 text-left transition-colors active:scale-[0.98]"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-studio-text">
                <BookmarkPlus className="h-4 w-4 text-blue-500" /> Salvar Modelo
              </div>
              <span className="text-[11px] text-studio-muted">Reutilizar depois</span>
            </button>
          )}

          {!standaloneMode && (
            <button
              type="button"
              onClick={onOpenPlaylists}
              className="flex min-h-[60px] flex-col justify-center gap-0.5 rounded-2xl border border-studio-border bg-studio-bg px-3.5 py-2.5 text-left transition-colors active:scale-[0.98]"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-studio-text">
                <Play className="h-4 w-4 text-blue-500" /> Loops 16:9
              </div>
              <span className="text-[11px] text-studio-muted">Carrosséis no telão</span>
            </button>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <div className="px-1 text-[11px] font-semibold uppercase tracking-wide text-studio-muted">
          Arte e Estilo
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onOpenSpeakerSwap}
            className="flex min-h-[60px] flex-col justify-center gap-0.5 rounded-2xl border border-studio-border bg-studio-bg px-3.5 py-2.5 text-left transition-colors active:scale-[0.98]"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-studio-text">
              <UserRound className="h-4 w-4 text-blue-500" /> Trocar Preletor
            </div>
            <span className="text-[11px] text-studio-muted">Foto, remover fundo e degradê</span>
          </button>

          <button
            type="button"
            onClick={onOpenBrand}
            className="flex min-h-[60px] flex-col justify-center gap-0.5 rounded-2xl border border-studio-border bg-studio-bg px-3.5 py-2.5 text-left transition-colors active:scale-[0.98]"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-studio-text">
              <Building2 className="h-4 w-4 text-blue-500" /> Dados da Igreja
            </div>
            <span className="text-[11px] text-studio-muted">Logo, cores, PIX e @IG</span>
          </button>

          <button
            type="button"
            onClick={onOpenStyles}
            className="flex min-h-[60px] flex-col justify-center gap-0.5 rounded-2xl border border-studio-border bg-studio-bg px-3.5 py-2.5 text-left transition-colors active:scale-[0.98]"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-studio-text">
              <Wand2 className="h-4 w-4 text-blue-500" /> Estilos 1-Toque
            </div>
            <span className="text-[11px] text-studio-muted">Paletas e fontes prontas</span>
          </button>

          <button
            type="button"
            onClick={onOpenBgFx}
            className="flex min-h-[60px] flex-col justify-center gap-0.5 rounded-2xl border border-studio-border bg-studio-bg px-3.5 py-2.5 text-left transition-colors active:scale-[0.98]"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-studio-text">
              <Sparkles className="h-4 w-4 text-blue-500" /> Fundo e Luz
            </div>
            <span className="text-[11px] text-studio-muted">Degradê, imagem e desfoque</span>
          </button>
        </div>
      </div>

      <div className="space-y-2">
        <div className="px-1 text-[11px] font-semibold uppercase tracking-wide text-studio-muted">
          Visualização
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onToggleStagePan}
            className={`flex min-h-[60px] flex-col justify-center gap-0.5 rounded-2xl border px-3.5 py-2.5 text-left transition-colors active:scale-[0.98] ${
              stagePanMode
                ? 'border-blue-500 bg-blue-600/15 text-blue-500'
                : 'border-studio-border bg-studio-bg text-studio-text'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-bold">
              <Hand className="h-4 w-4 text-blue-500" /> {stagePanMode ? 'Sair do Zoom' : 'Zoom / Mover'}
            </div>
            <span className="text-[11px] text-studio-muted tabular-nums">
              Atual: {Math.round(stageZoom * 100)}%
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleSafeZone}
            className={`flex min-h-[60px] flex-col justify-center gap-0.5 rounded-2xl border px-3.5 py-2.5 text-left transition-colors active:scale-[0.98] ${
              showSafeZone
                ? 'border-amber-500 bg-amber-500/15 text-amber-500'
                : 'border-studio-border bg-studio-bg text-studio-text'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-bold">
              <Ruler className="h-4 w-4" /> Zona Segura
            </div>
            <span className="text-[11px] text-studio-muted">
              {showSafeZone ? 'Guias visíveis' : 'Guias de margem'}
            </span>
          </button>

          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              className="flex min-h-[60px] flex-col justify-center gap-0.5 rounded-2xl border border-studio-border bg-studio-bg px-3.5 py-2.5 text-left transition-colors active:scale-[0.98]"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-studio-text">
                {themeMode === 'dark' ? (
                  <Sun className="h-4 w-4 text-amber-500" />
                ) : (
                  <Moon className="h-4 w-4 text-blue-500" />
                )}
                {themeMode === 'dark' ? 'Modo Claro' : 'Modo Escuro'}
              </div>
              <span className="text-[11px] text-studio-muted">Aparência do editor</span>
            </button>
          )}
        </div>
      </div>

      {installActionSlot && !isInstalled && (
        <div className="flex items-center justify-between rounded-2xl border border-studio-border bg-studio-bg px-3.5 py-2.5">
          <div>
            <div className="text-xs font-bold text-studio-text">Instalar no celular</div>
            <div className="text-[11px] text-studio-muted">Atalho offline na tela inicial</div>
          </div>
          {installActionSlot}
        </div>
      )}
    </div>
  );
}
