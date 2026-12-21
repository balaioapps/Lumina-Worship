import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  Copy,
  FileText,
  ListPlus,
  Loader2,
  Pencil,
  Play,
  Plus,
  QrCode,
  Quote,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Wifi,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import {
  EXTRA_BIBLE_TRANSLATIONS,
  PRIMARY_BIBLE_TRANSLATIONS,
} from '../../data/bibleTranslations';
import {
  EmetPdfParseError,
  parseEmetOutlinePdf,
  type EmetParseProgress,
} from '../../lib/emetPdfParser';
import type {
  BibleTranslation,
  EmetAuthorizedDevice,
  EmetBibleRef,
  EmetOutline,
  EmetOutlineBlock,
  EmetPairRequest,
} from '../../types/worship';
import type { LiveOutputState } from '../../types/worship';

interface EmetOutlineWorkspaceProps {
  outlines: EmetOutline[];
  selectedOutlineId: string | null;
  liveState: LiveOutputState;
  defaultTranslation: BibleTranslation;
  emetPendingRequests?: EmetPairRequest[];
  emetAuthorizedClients?: EmetAuthorizedDevice[];
  onAuthorizeEmet?: (requestId: string, approved: boolean) => void;
  onRevokeEmet?: (clientId: string) => void;
  onSelectOutline: (id: string) => void;
  onDraftParsed: (draft: EmetOutline) => void;
  onUpdateOutline: (outlineId: string, updater: (prev: EmetOutline) => EmetOutline) => void;
  onDeleteOutline: (outlineId: string) => void;
  onProjectOutlineBlock: (outline: EmetOutline, blockIndex: number) => void;
  onProjectBibleRef: (ref: EmetBibleRef, translation: BibleTranslation) => void;
  onAddOutlineToService: (outline: EmetOutline) => void;
  onGoToMediaSlides: () => void;
}

function getBlockKindTitle(kind: EmetOutlineBlock['kind']): string {
  switch (kind) {
    case 'cover':
      return 'Capa';
    case 'point':
      return 'Ponto';
    case 'quote':
      return 'Citação';
    case 'scripture':
      return 'Versículo';
  }
}

export function EmetOutlineWorkspace({
  outlines,
  selectedOutlineId,
  liveState,
  defaultTranslation,
  emetPendingRequests = [],
  emetAuthorizedClients = [],
  onAuthorizeEmet,
  onRevokeEmet,
  onSelectOutline,
  onDraftParsed,
  onUpdateOutline,
  onDeleteOutline,
  onProjectOutlineBlock,
  onProjectBibleRef,
  onAddOutlineToService,
  onGoToMediaSlides,
}: EmetOutlineWorkspaceProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [parsing, setParsing] = useState<EmetParseProgress | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isScannedError, setIsScannedError] = useState(false);
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [draftHeadline, setDraftHeadline] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [addingPoint, setAddingPoint] = useState(false);
  const [newPointTitle, setNewPointTitle] = useState('');
  const [newPointBody, setNewPointBody] = useState('');
  const [addedServiceFeedback, setAddedServiceFeedback] = useState(false);
  const [lanUrl, setLanUrl] = useState<string>('');
  const [copiedLan, setCopiedLan] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    void fetch('/api/emet/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { lanUrls?: string[] } | null) => {
        if (!active) return;
        const target = data?.lanUrls?.[0] || window.location.origin;
        setLanUrl(target);
        QRCode.toDataURL(target, { width: 300, margin: 1, errorCorrectionLevel: 'M' })
          .then((url) => {
            if (active) setQrCodeDataUrl(url);
          })
          .catch(() => {});
      })
      .catch(() => {
        if (active) {
          const fallback = window.location.origin;
          setLanUrl(fallback);
          QRCode.toDataURL(fallback, { width: 300, margin: 1, errorCorrectionLevel: 'M' })
            .then((url) => {
              if (active) setQrCodeDataUrl(url);
            })
            .catch(() => {});
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCopyLanUrl = () => {
    if (!lanUrl) return;
    void navigator.clipboard?.writeText(lanUrl);
    setCopiedLan(true);
    window.setTimeout(() => setCopiedLan(false), 1800);
  };

  const activeOutline =
    outlines.find((o) => o.id === selectedOutlineId) ?? outlines[0] ?? null;

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setErrorMsg('Selecione um arquivo PDF exportado do Emet (.pdf).');
      setIsScannedError(false);
      return;
    }

    setErrorMsg(null);
    setIsScannedError(false);
    setParsing({ current: 1, total: 1, label: 'Abrindo PDF do Emet...' });

    try {
      const parsed = await parseEmetOutlinePdf(file, defaultTranslation, (progress) => {
        setParsing(progress);
      });
      onDraftParsed(parsed);
    } catch (err) {
      if (err instanceof EmetPdfParseError) {
        setErrorMsg(err.message);
        setIsScannedError(err.code === 'NO_TEXT_LAYER');
      } else {
        setErrorMsg('Não foi possível ler este PDF. Verifique se o arquivo não está corrompido.');
        setIsScannedError(false);
      }
    } finally {
      setParsing(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const isBlockLive = (outline: EmetOutline, blockIndex: number): boolean => {
    const content = liveState.content;
    if (content.kind === 'outline') {
      return content.outlineId === outline.id && content.blockIndex === blockIndex;
    }
    if (content.kind === 'bible' && content.emetContext) {
      return (
        content.emetContext.outlineId === outline.id &&
        content.emetContext.blockIndex === blockIndex
      );
    }
    return false;
  };

  const isRefLive = (ref: EmetBibleRef): boolean => {
    const content = liveState.content;
    return (
      content.kind === 'bible' &&
      content.bookId === ref.bookId &&
      content.chapter === ref.chapter &&
      content.startVerse === ref.startVerse &&
      content.endVerse === ref.endVerse
    );
  };

  const startEditingBlock = (block: EmetOutlineBlock) => {
    setEditingBlockId(block.id);
    setDraftHeadline(block.headline);
    setDraftBody(block.body);
    setDraftNotes(block.stageNotes ?? '');
  };

  const saveEditingBlock = () => {
    if (!activeOutline || !editingBlockId) return;
    onUpdateOutline(activeOutline.id, (prev) => ({
      ...prev,
      updatedAt: Date.now(),
      blocks: prev.blocks.map((b) =>
        b.id === editingBlockId
          ? {
              ...b,
              headline: draftHeadline.trim() || b.headline,
              body: draftBody.trim(),
              stageNotes: draftNotes.trim() || undefined,
            }
          : b
      ),
    }));
    setEditingBlockId(null);
  };

  const handleAddManualPoint = () => {
    if (!activeOutline || !newPointTitle.trim()) return;
    const pointCount = activeOutline.blocks.filter((b) => b.kind === 'point').length + 1;
    const newBlock: EmetOutlineBlock = {
      id: `${activeOutline.id}-manual-${Date.now().toString(36)}`,
      kind: 'point',
      label: `Ponto ${String(pointCount).padStart(2, '0')}`,
      headline: newPointTitle.trim(),
      body: newPointBody.trim(),
    };
    onUpdateOutline(activeOutline.id, (prev) => ({
      ...prev,
      updatedAt: Date.now(),
      blocks: [...prev.blocks, newBlock],
    }));
    setNewPointTitle('');
    setNewPointBody('');
    setAddingPoint(false);
  };

  const handleRemoveBlock = (blockId: string) => {
    if (!activeOutline || activeOutline.blocks.length <= 1) return;
    onUpdateOutline(activeOutline.id, (prev) => ({
      ...prev,
      updatedAt: Date.now(),
      blocks: prev.blocks.filter((b) => b.id !== blockId),
    }));
  };

  const handleAddToServiceClick = (outline: EmetOutline) => {
    onAddOutlineToService(outline);
    setAddedServiceFeedback(true);
    window.setTimeout(() => setAddedServiceFeedback(false), 1800);
  };

  return (
    <div className="flex h-full min-w-0 flex-1 overflow-hidden bg-studio-bg">
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />

      {/* Left Column: Import Dropzone + Saved Emet Outlines + Cited Verses */}
      <aside className="flex w-[348px] shrink-0 flex-col overflow-hidden border-r border-studio-border bg-studio-rail">
        {/* Header & Dropzone */}
        <div className="border-b border-studio-border p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display-sans text-sm font-bold text-studio-text">Esboços do Emet</h2>
              <p className="text-xs text-studio-muted">
                Importe PDFs da Bíblia e Esboço 100% offline
              </p>
            </div>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              void handleFile(e.dataTransfer.files?.[0]);
            }}
            className={`rounded-lg border border-dashed p-3.5 transition-colors ${
              dragging
                ? 'border-blue-400 bg-blue-500/12'
                : 'border-studio-border bg-studio-surface hover:border-blue-500/60'
            }`}
          >
            {parsing ? (
              <div className="space-y-2 py-1">
                <div className="flex items-center gap-2 text-xs font-medium text-blue-700 dark:text-blue-300">
                  <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
                  <span className="truncate">{parsing.label}</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-studio-elevated">
                  <div
                    className="h-full bg-blue-500 transition-all duration-200"
                    style={{
                      width: `${Math.max(12, Math.round((parsing.current / Math.max(1, parsing.total)) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2.5 text-center">
                <p className="text-xs text-studio-muted">
                  Arraste o PDF do Emet aqui ou clique para escolher
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-blue-500 whitespace-nowrap"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Importar PDF do Emet
                </button>
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="mt-3 rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <div className="space-y-2">
                  <p>{errorMsg}</p>
                  {isScannedError && (
                    <button
                      type="button"
                      onClick={onGoToMediaSlides}
                      className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-500"
                    >
                      Abrir Slides em Imagem (Mídia & PIX)
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Saved Outlines Library */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-studio-border-subtle px-4 py-2.5">
            <span className="text-xs font-semibold text-studio-body">Biblioteca Salva</span>
            <span className="font-mono text-xs text-studio-subtle tabular-nums">
              {outlines.length}
            </span>
          </div>

          <div className="max-h-[42%] shrink-0 overflow-y-auto divide-y divide-studio-border-subtle">
            {outlines.length === 0 ? (
              <div className="px-4 py-6 text-xs text-studio-subtle">
                Nenhum esboço importado ainda. Envie um PDF gerado no Emet para começar.
              </div>
            ) : (
              outlines.map((outline) => {
                const selected = activeOutline?.id === outline.id;
                return (
                  <div
                    key={outline.id}
                    onClick={() => onSelectOutline(outline.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectOutline(outline.id);
                      }
                    }}
                    className={`flex cursor-pointer items-start justify-between gap-2 px-4 py-3 transition-colors ${
                      selected ? 'bg-studio-elevated' : 'hover:bg-studio-hover'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-sm font-semibold ${
                          selected ? 'text-studio-text' : 'text-studio-body'
                        }`}
                      >
                        {outline.title}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-studio-muted tabular-nums">
                        {outline.blocks.length} blocos · {outline.references.length} versículos ·{' '}
                        {outline.translation}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteOutline(outline.id);
                      }}
                      title="Excluir esboço"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-studio-subtle transition-colors hover:bg-studio-hover hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* Detected Bible References Quick Strip */}
          {activeOutline && (
            <div className="flex min-h-0 flex-1 flex-col border-t border-studio-border">
              <div className="flex items-center justify-between border-b border-studio-border-subtle px-4 py-2.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-studio-body">
                  <BookOpen className="h-3.5 w-3.5 text-blue-400" />
                  Versículos Citados
                </span>
                <span className="font-mono text-xs text-studio-subtle tabular-nums">
                  {activeOutline.references.length} · {activeOutline.translation}
                </span>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto divide-y divide-studio-border-subtle">
                {activeOutline.references.length === 0 ? (
                  <p className="px-4 py-5 text-xs text-studio-subtle">
                    Nenhuma referência bíblica automática encontrada neste PDF.
                  </p>
                ) : (
                  activeOutline.references.map((ref) => {
                    const live = isRefLive(ref);
                    return (
                      <button
                        key={ref.id}
                        type="button"
                        onClick={() => onProjectBibleRef(ref, activeOutline.translation)}
                        className={`flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left transition-colors ${
                          live
                            ? 'bg-blue-600/18 text-white'
                            : 'text-studio-body hover:bg-studio-hover hover:text-studio-text'
                        }`}
                      >
                        <span className="truncate text-xs font-semibold">{ref.label}</span>
                        <span
                          className={`shrink-0 text-[11px] font-medium ${
                            live ? 'text-blue-700 dark:text-blue-300' : 'text-studio-subtle'
                          }`}
                        >
                          {live ? 'No Ar' : 'Projetar'}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Same-Network Wi-Fi Bridge URL + Mandatory Authorization Status */}
        <div className="shrink-0 space-y-2.5 border-t border-studio-border bg-studio-panel px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-studio-body">
              <Wifi className="h-3.5 w-3.5 text-blue-400" />
              Conexão Wi-Fi com o Emet
            </span>
            <span className="text-[10px] text-blue-700 dark:text-blue-300">Auto-detecção UDP 37920</span>
          </div>
          <div className="flex items-center gap-1.5">
            <code className="min-w-0 flex-1 truncate rounded-md border border-studio-border-subtle bg-studio-bg px-2.5 py-1.5 font-mono text-[11px] text-blue-700 dark:text-blue-300">
              {lanUrl || 'Carregando endereço...'}
            </code>
            <button
              type="button"
              onClick={handleCopyLanUrl}
              disabled={!lanUrl}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-studio-border bg-studio-elevated px-2.5 py-1.5 text-[11px] font-medium text-studio-body transition-colors hover:border-blue-500/60 hover:text-studio-text disabled:opacity-50"
            >
              {copiedLan ? (
                <>
                  <Check className="h-3 w-3 text-blue-400" />
                  Copiado
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  Copiar
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              disabled={!lanUrl}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-studio-border bg-studio-elevated px-2.5 py-1.5 text-[11px] font-medium text-studio-body transition-colors hover:border-blue-500/60 hover:text-studio-text disabled:opacity-50"
              title="Abrir QR Code e diagnóstico de conexão com o Emet"
            >
              <QrCode className="h-3 w-3 text-blue-400" />
              QR / Ajuda
            </button>
          </div>

          {emetPendingRequests.length > 0 && onAuthorizeEmet && (
            <div className="space-y-1.5 rounded-md border border-blue-500/35 bg-blue-500/10 p-2">
              <p className="text-[11px] font-semibold text-blue-800 dark:text-blue-200">
                Aguardando sua autorização ({emetPendingRequests.length})
              </p>
              {emetPendingRequests.map((req) => (
                <div key={req.requestId} className="flex items-center justify-between gap-2 text-xs">
                  <span className="min-w-0 truncate text-studio-text">{req.deviceName}</span>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onAuthorizeEmet(req.requestId, true)}
                      className="rounded bg-blue-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-blue-500"
                    >
                      Autorizar
                    </button>
                    <button
                      type="button"
                      onClick={() => onAuthorizeEmet(req.requestId, false)}
                      title="Recusar"
                      className="rounded border border-studio-border bg-studio-surface p-1 text-studio-muted hover:text-red-700 dark:text-red-300"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="border-t border-studio-border-subtle pt-2">
            <div className="mb-1 flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-medium text-studio-muted">
                <ShieldCheck className="h-3.5 w-3.5 text-blue-400" />
                Dispositivos Autorizados
              </span>
              <span className="font-mono text-[10px] text-studio-subtle tabular-nums">
                {emetAuthorizedClients.length}
              </span>
            </div>
            {emetAuthorizedClients.length === 0 ? (
              <p className="text-[11px] leading-snug text-studio-subtle">
                Qualquer nova tentativa do Emet pedirá sua aprovação na tela.
              </p>
            ) : (
              <div className="max-h-24 space-y-1 overflow-y-auto">
                {emetAuthorizedClients.map((client) => (
                  <div
                    key={client.clientId}
                    className="flex items-center justify-between gap-2 rounded-md border border-studio-border-subtle bg-studio-bg px-2.5 py-1.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11px] font-medium text-studio-text">
                        {client.deviceName}
                      </p>
                      <p className="truncate font-mono text-[10px] text-studio-subtle">{client.ip}</p>
                    </div>
                    {onRevokeEmet && (
                      <button
                        type="button"
                        onClick={() => onRevokeEmet(client.clientId)}
                        className="shrink-0 rounded border border-studio-border px-2 py-0.5 text-[10px] font-medium text-studio-body transition-colors hover:border-red-500/50 hover:text-red-700 dark:text-red-300"
                      >
                        Revogar
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Right Column: Active Outline Cue Sequence */}
      <section className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {!activeOutline ? (
          <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
            <div className="max-w-md space-y-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-studio-border bg-studio-surface text-blue-400">
                <FileText className="h-6 w-6" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display-sans text-lg font-bold text-studio-text">
                  Traga seu esboço do Emet direto para o telão
                </h3>
                <p className="text-sm leading-relaxed text-studio-muted">
                  Envie o PDF de esboço e estudos bíblicos do Emet. O Lumina separa
                  automaticamente a capa, cada ponto da pregação, frases de destaque e todos os
                  versículos citados — prontos para projetar no tema da igreja e avançar pelas setas
                  ou pelo celular.
                </p>
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-500 whitespace-nowrap"
              >
                <Upload className="h-4 w-4" />
                Importar primeiro PDF do Emet
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Active Outline Header Bar */}
            <header className="flex flex-wrap items-center justify-between gap-4 border-b border-studio-border bg-studio-rail px-6 py-4">
              <div className="min-w-0 flex-1">
                <h1 className="font-display-sans text-lg font-bold text-studio-text truncate">
                  {activeOutline.title}
                </h1>
                <p className="mt-0.5 text-xs text-studio-muted truncate tabular-nums">
                  {[
                    activeOutline.baseScripture,
                    activeOutline.preacher,
                    activeOutline.dateLabel,
                    `${activeOutline.blocks.length} blocos`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Translation Segmented Selector */}
                <div className="flex items-center gap-0.5 rounded-lg border border-studio-border bg-studio-surface p-0.5">
                  {PRIMARY_BIBLE_TRANSLATIONS.map((tr) => (
                    <button
                      key={tr.id}
                      type="button"
                      title={tr.full}
                      onClick={() =>
                        onUpdateOutline(activeOutline.id, (prev) => ({
                          ...prev,
                          translation: tr.id,
                          updatedAt: Date.now(),
                          blocks: prev.blocks.map((b) =>
                            b.kind === 'scripture' && b.bibleRef
                              ? { ...b, body: `Projetar ${b.bibleRef.label} (${tr.id})` }
                              : b
                          ),
                        }))
                      }
                      className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        activeOutline.translation === tr.id
                          ? 'bg-blue-600 text-white'
                          : 'text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      {tr.label}
                    </button>
                  ))}
                  <select
                    value={
                      EXTRA_BIBLE_TRANSLATIONS.some((t) => t.id === activeOutline.translation)
                        ? activeOutline.translation
                        : ''
                    }
                    onChange={(e) => {
                      const nextTr = e.target.value as BibleTranslation;
                      if (!nextTr) return;
                      onUpdateOutline(activeOutline.id, (prev) => ({
                        ...prev,
                        translation: nextTr,
                        updatedAt: Date.now(),
                        blocks: prev.blocks.map((b) =>
                          b.kind === 'scripture' && b.bibleRef
                            ? { ...b, body: `Projetar ${b.bibleRef.label} (${nextTr})` }
                            : b
                        ),
                      }));
                    }}
                    aria-label="Mais traduções bíblicas"
                    className={`rounded-md px-1.5 py-1 text-[11px] font-semibold transition-colors focus:outline-none ${
                      EXTRA_BIBLE_TRANSLATIONS.some((t) => t.id === activeOutline.translation)
                        ? 'bg-blue-600 text-white'
                        : 'bg-transparent text-studio-muted hover:text-studio-text'
                    }`}
                  >
                    <option value="" className="bg-studio-panel text-studio-muted">
                      + Versões
                    </option>
                    {EXTRA_BIBLE_TRANSLATIONS.map((tr) => (
                      <option key={tr.id} value={tr.id} className="bg-studio-panel text-studio-text">
                        {tr.label} · {tr.full}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => handleAddToServiceClick(activeOutline)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-elevated px-3 text-xs font-medium text-studio-body transition-colors hover:bg-studio-hover hover:text-studio-text whitespace-nowrap"
                >
                  {addedServiceFeedback ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-blue-400" />
                      No Roteiro
                    </>
                  ) : (
                    <>
                      <ListPlus className="h-3.5 w-3.5 text-blue-400" />
                      Roteiro
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setAddingPoint((v) => !v)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-elevated px-3 text-xs font-medium text-studio-body transition-colors hover:bg-studio-hover hover:text-studio-text whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Novo Ponto
                </button>

                <button
                  type="button"
                  onClick={() => onProjectOutlineBlock(activeOutline, 0)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-blue-500 whitespace-nowrap"
                >
                  <Play className="h-3.5 w-3.5" />
                  Projetar Capa
                </button>
              </div>
            </header>

            {/* Quick Add Manual Point Drawer */}
            {addingPoint && (
              <div className="border-b border-studio-border bg-studio-rail px-6 py-4">
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <input
                    type="text"
                    value={newPointTitle}
                    onChange={(e) => setNewPointTitle(e.target.value)}
                    placeholder="Título do ponto (ex: A graça transforma o coração)"
                    className="flex-1 rounded-lg border border-studio-border bg-studio-elevated px-3 py-2 text-sm text-studio-text outline-none focus:border-blue-500"
                  />
                  <input
                    type="text"
                    value={newPointBody}
                    onChange={(e) => setNewPointBody(e.target.value)}
                    placeholder="Frase complementar opcional"
                    className="flex-1 rounded-lg border border-studio-border bg-studio-elevated px-3 py-2 text-sm text-studio-body outline-none focus:border-blue-500"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleAddManualPoint}
                      disabled={!newPointTitle.trim()}
                      className="h-9 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-40 whitespace-nowrap"
                    >
                      Adicionar
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddingPoint(false)}
                      className="h-9 rounded-lg border border-studio-border bg-studio-elevated px-3 text-xs text-studio-muted hover:text-studio-text whitespace-nowrap"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Ordered Blocks List */}
            <div className="min-h-0 flex-1 overflow-y-auto p-6">
              <div className="mb-3 flex items-center justify-between text-xs text-studio-muted">
                <span>
                  Clique em qualquer bloco para projetar ao vivo · Use as setas ↑/↓ ou o controle
                  remoto no celular para avançar pontos e versículos em sequência
                </span>
              </div>

              <div className="space-y-2.5">
                {activeOutline.blocks.map((block, index) => {
                  const live = isBlockLive(activeOutline, index);
                  const isEditing = editingBlockId === block.id;

                  return (
                    <div
                      key={block.id}
                      onClick={() => {
                        if (!isEditing) onProjectOutlineBlock(activeOutline, index);
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (!isEditing && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          onProjectOutlineBlock(activeOutline, index);
                        }
                      }}
                      className={`group rounded-lg border p-4 transition-colors ${
                        live
                          ? 'border-blue-500 bg-blue-600/14'
                          : 'border-studio-border bg-studio-surface hover:border-studio-border hover:bg-studio-elevated'
                      } ${isEditing ? 'cursor-default' : 'cursor-pointer'}`}
                    >
                      {isEditing ? (
                        <div
                          className="space-y-2.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="text"
                            value={draftHeadline}
                            onChange={(e) => setDraftHeadline(e.target.value)}
                            className="w-full rounded-md border border-studio-border bg-studio-rail px-3 py-2 text-sm font-semibold text-studio-text outline-none focus:border-blue-500"
                          />
                          <textarea
                            rows={2}
                            value={draftBody}
                            onChange={(e) => setDraftBody(e.target.value)}
                            placeholder="Texto complementar para o telão (opcional)"
                            className="w-full resize-none rounded-md border border-studio-border bg-studio-rail px-3 py-2 text-xs text-studio-body outline-none focus:border-blue-500"
                          />
                          <textarea
                            rows={2}
                            value={draftNotes}
                            onChange={(e) => setDraftNotes(e.target.value)}
                            placeholder="Notas exclusivas para a Tela de Palco (opcional)"
                            className="w-full resize-none rounded-md border border-studio-border bg-studio-rail px-3 py-2 text-xs text-studio-muted outline-none focus:border-blue-500"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingBlockId(null)}
                              className="rounded-md border border-studio-border bg-studio-elevated px-3 py-1.5 text-xs text-studio-muted hover:text-studio-text"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={saveEditingBlock}
                              className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
                            >
                              Salvar Alterações
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-mono font-semibold text-studio-muted tabular-nums">
                                {String(index + 1).padStart(2, '0')}
                              </span>
                              <span className="text-studio-subtle">·</span>
                              <span className="inline-flex items-center gap-1 font-medium text-blue-400">
                                {block.kind === 'scripture' ? (
                                  <BookOpen className="h-3.5 w-3.5" />
                                ) : block.kind === 'quote' ? (
                                  <Quote className="h-3.5 w-3.5" />
                                ) : block.kind === 'cover' ? (
                                  <Sparkles className="h-3.5 w-3.5" />
                                ) : (
                                  <FileText className="h-3.5 w-3.5" />
                                )}
                                {getBlockKindTitle(block.kind)}
                              </span>
                              <span className="text-studio-subtle">·</span>
                              <span className="truncate text-studio-muted">{block.label}</span>
                              {live && (
                                <>
                                  <span className="text-studio-subtle">·</span>
                                  <span className="font-semibold text-blue-700 dark:text-blue-300">No Ar</span>
                                </>
                              )}
                            </div>

                            <h3 className="text-[15px] font-semibold leading-snug text-studio-text">
                              {block.headline}
                            </h3>

                            {block.body && (
                              <p className="text-xs leading-relaxed text-studio-muted">
                                {block.body}
                              </p>
                            )}

                            {block.stageNotes && (
                              <p className="pt-1 text-[11px] leading-relaxed text-studio-subtle">
                                Palco: {block.stageNotes}
                              </p>
                            )}
                          </div>

                          <div
                            className="flex shrink-0 items-center gap-1 opacity-75 transition-opacity group-hover:opacity-100"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {block.kind !== 'scripture' && (
                              <button
                                type="button"
                                onClick={() => startEditingBlock(block)}
                                title="Editar texto"
                                className="flex h-8 w-8 items-center justify-center rounded-md border border-studio-border bg-studio-elevated text-studio-muted hover:text-studio-text"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {activeOutline.blocks.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveBlock(block.id)}
                                title="Remover bloco"
                                className="flex h-8 w-8 items-center justify-center rounded-md border border-studio-border bg-studio-elevated text-studio-muted hover:border-red-500/40 hover:text-red-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </section>

      {showQrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl border border-studio-border bg-studio-panel p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wifi className="h-5 w-5 text-blue-400" />
                <h3 className="text-sm font-semibold text-studio-text">
                  Conexão Wi-Fi com o App Emet
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="rounded-lg p-1 text-studio-muted hover:bg-studio-surface hover:text-studio-text"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="flex flex-col items-center justify-center rounded-lg border border-studio-border-subtle bg-white p-4">
                {qrCodeDataUrl ? (
                  <img src={qrCodeDataUrl} alt="QR Code Emet" className="h-44 w-44" />
                ) : (
                  <div className="flex h-44 w-44 items-center justify-center text-xs text-slate-500">
                    Gerando QR Code...
                  </div>
                )}
                <span className="mt-2 font-mono text-xs font-semibold text-slate-900 selection:bg-blue-200">
                  {lanUrl}
                </span>
              </div>

              <div className="space-y-2 rounded-lg border border-studio-border-subtle bg-studio-bg p-3 text-xs leading-relaxed text-studio-muted">
                <p className="font-semibold text-studio-text">
                  Não achou automaticamente pelo celular?
                </p>
                <ul className="list-disc space-y-1.5 pl-4">
                  <li>
                    <strong className="text-studio-body">Mesma rede Wi-Fi:</strong> O celular e este PC precisam estar conectados exatamente no mesmo roteador (evite dados móveis 4G/5G ou Wi-Fi de Visitantes).
                  </li>
                  <li>
                    <strong className="text-studio-body">Firewall do Windows:</strong> Se a rede estiver definida como "Rede Pública", o Windows bloqueia conexões de entrada. Altere o Wi-Fi para "Rede Privada" ou libere o Lumina no Windows Defender.
                  </li>
                  <li>
                    <strong className="text-studio-body">Conexão direta ou QR Code:</strong> Se o roteador tiver isolamento de AP ativo, a descoberta UDP é bloqueada. Digite o endereço acima no Emet ou aponte a câmera pro QR Code.
                  </li>
                </ul>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCopyLanUrl}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-studio-border bg-studio-elevated px-3 py-1.5 text-xs font-medium text-studio-text hover:bg-studio-surface"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copiedLan ? 'Copiado!' : 'Copiar Endereço'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowQrModal(false)}
                  className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
