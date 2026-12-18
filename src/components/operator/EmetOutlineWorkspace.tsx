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
  Quote,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Wifi,
  X,
} from 'lucide-react';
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

  useEffect(() => {
    let active = true;
    void fetch('/api/emet/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { lanUrls?: string[] } | null) => {
        if (!active) return;
        const primary = data?.lanUrls?.[0];
        setLanUrl(primary || window.location.origin);
      })
      .catch(() => {
        if (active) setLanUrl(window.location.origin);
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
    <div className="flex h-full min-w-0 flex-1 overflow-hidden bg-[#090C10]">
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />

      {/* Left Column: Import Dropzone + Saved Emet Outlines + Cited Verses */}
      <aside className="flex w-[348px] shrink-0 flex-col overflow-hidden border-r border-[#222B36] bg-[#0B0F14]">
        {/* Header & Dropzone */}
        <div className="border-b border-[#222B36] p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display-sans text-sm font-bold text-white">Esboços do Emet</h2>
              <p className="text-xs text-[#8A96A6]">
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
                : 'border-[#2B3645] bg-[#10151D] hover:border-blue-500/60'
            }`}
          >
            {parsing ? (
              <div className="space-y-2 py-1">
                <div className="flex items-center gap-2 text-xs font-medium text-blue-300">
                  <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
                  <span className="truncate">{parsing.label}</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1C2430]">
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
                <p className="text-xs text-[#94A3B8]">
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
            <div className="mt-3 rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-200">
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
          <div className="flex items-center justify-between border-b border-[#1A222C] px-4 py-2.5">
            <span className="text-xs font-semibold text-[#CBD5E1]">Biblioteca Salva</span>
            <span className="font-mono text-xs text-[#64748B] tabular-nums">
              {outlines.length}
            </span>
          </div>

          <div className="max-h-[42%] shrink-0 overflow-y-auto divide-y divide-[#18202B]">
            {outlines.length === 0 ? (
              <div className="px-4 py-6 text-xs text-[#64748B]">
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
                      selected ? 'bg-[#151D28]' : 'hover:bg-[#10161F]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-sm font-semibold ${
                          selected ? 'text-white' : 'text-[#CBD5E1]'
                        }`}
                      >
                        {outline.title}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-[#7D8A9C] tabular-nums">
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
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#64748B] transition-colors hover:bg-[#1E2632] hover:text-red-400"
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
            <div className="flex min-h-0 flex-1 flex-col border-t border-[#222B36]">
              <div className="flex items-center justify-between border-b border-[#1A222C] px-4 py-2.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#CBD5E1]">
                  <BookOpen className="h-3.5 w-3.5 text-blue-400" />
                  Versículos Citados
                </span>
                <span className="font-mono text-xs text-[#64748B] tabular-nums">
                  {activeOutline.references.length} · {activeOutline.translation}
                </span>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto divide-y divide-[#161D27]">
                {activeOutline.references.length === 0 ? (
                  <p className="px-4 py-5 text-xs text-[#64748B]">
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
                            : 'text-[#CBD5E1] hover:bg-[#121822] hover:text-white'
                        }`}
                      >
                        <span className="truncate text-xs font-semibold">{ref.label}</span>
                        <span
                          className={`shrink-0 text-[11px] font-medium ${
                            live ? 'text-blue-300' : 'text-[#64748B]'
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
        <div className="shrink-0 space-y-2.5 border-t border-[#222B36] bg-[#0D1219] px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#CBD5E1]">
              <Wifi className="h-3.5 w-3.5 text-blue-400" />
              Conexão Wi-Fi com o Emet
            </span>
            <span className="text-[10px] text-blue-300">Auto-detecção UDP 37920</span>
          </div>
          <div className="flex items-center gap-1.5">
            <code className="min-w-0 flex-1 truncate rounded-md border border-[#1E2733] bg-[#090C10] px-2.5 py-1.5 font-mono text-[11px] text-blue-300">
              {lanUrl || 'Carregando endereço...'}
            </code>
            <button
              type="button"
              onClick={handleCopyLanUrl}
              disabled={!lanUrl}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#263140] bg-[#141B25] px-2.5 py-1.5 text-[11px] font-medium text-[#CBD5E1] transition-colors hover:border-blue-500/60 hover:text-white disabled:opacity-50"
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
          </div>

          {emetPendingRequests.length > 0 && onAuthorizeEmet && (
            <div className="space-y-1.5 rounded-md border border-blue-500/35 bg-blue-500/10 p-2">
              <p className="text-[11px] font-semibold text-blue-200">
                Aguardando sua autorização ({emetPendingRequests.length})
              </p>
              {emetPendingRequests.map((req) => (
                <div key={req.requestId} className="flex items-center justify-between gap-2 text-xs">
                  <span className="min-w-0 truncate text-white">{req.deviceName}</span>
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
                      className="rounded border border-[#2A3441] bg-[#11161E] p-1 text-[#94A3B8] hover:text-red-300"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="border-t border-[#1A222C] pt-2">
            <div className="mb-1 flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#94A3B8]">
                <ShieldCheck className="h-3.5 w-3.5 text-blue-400" />
                Dispositivos Autorizados
              </span>
              <span className="font-mono text-[10px] text-[#64748B] tabular-nums">
                {emetAuthorizedClients.length}
              </span>
            </div>
            {emetAuthorizedClients.length === 0 ? (
              <p className="text-[11px] leading-snug text-[#64748B]">
                Qualquer nova tentativa do Emet pedirá sua aprovação na tela.
              </p>
            ) : (
              <div className="max-h-24 space-y-1 overflow-y-auto">
                {emetAuthorizedClients.map((client) => (
                  <div
                    key={client.clientId}
                    className="flex items-center justify-between gap-2 rounded-md border border-[#1E2733] bg-[#090C10] px-2.5 py-1.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11px] font-medium text-white">
                        {client.deviceName}
                      </p>
                      <p className="truncate font-mono text-[10px] text-[#64748B]">{client.ip}</p>
                    </div>
                    {onRevokeEmet && (
                      <button
                        type="button"
                        onClick={() => onRevokeEmet(client.clientId)}
                        className="shrink-0 rounded border border-[#2A3441] px-2 py-0.5 text-[10px] font-medium text-[#CBD5E1] transition-colors hover:border-red-500/50 hover:text-red-300"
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
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#222B36] bg-[#111720] text-blue-400">
                <FileText className="h-6 w-6" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display-sans text-lg font-bold text-white">
                  Traga seu esboço do Emet direto para o telão
                </h3>
                <p className="text-sm leading-relaxed text-[#8A96A6]">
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
            <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#222B36] bg-[#0B0F14] px-6 py-4">
              <div className="min-w-0 flex-1">
                <h1 className="font-display-sans text-lg font-bold text-white truncate">
                  {activeOutline.title}
                </h1>
                <p className="mt-0.5 text-xs text-[#8A96A6] truncate tabular-nums">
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
                <div className="flex items-center gap-0.5 rounded-lg border border-[#222B36] bg-[#11161E] p-0.5">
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
                          : 'text-[#8A96A6] hover:text-white'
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
                        : 'bg-transparent text-[#8A96A6] hover:text-white'
                    }`}
                  >
                    <option value="" className="bg-[#0D1117] text-[#94A3B8]">
                      + Versões
                    </option>
                    {EXTRA_BIBLE_TRANSLATIONS.map((tr) => (
                      <option key={tr.id} value={tr.id} className="bg-[#0D1117] text-white">
                        {tr.label} · {tr.full}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => handleAddToServiceClick(activeOutline)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#222B36] bg-[#121821] px-3 text-xs font-medium text-[#CBD5E1] transition-colors hover:bg-[#19212E] hover:text-white whitespace-nowrap"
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
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#222B36] bg-[#121821] px-3 text-xs font-medium text-[#CBD5E1] transition-colors hover:bg-[#19212E] hover:text-white whitespace-nowrap"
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
              <div className="border-b border-[#222B36] bg-[#0E141C] px-6 py-4">
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <input
                    type="text"
                    value={newPointTitle}
                    onChange={(e) => setNewPointTitle(e.target.value)}
                    placeholder="Título do ponto (ex: A graça transforma o coração)"
                    className="flex-1 rounded-lg border border-[#222B36] bg-[#121821] px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
                  />
                  <input
                    type="text"
                    value={newPointBody}
                    onChange={(e) => setNewPointBody(e.target.value)}
                    placeholder="Frase complementar opcional"
                    className="flex-1 rounded-lg border border-[#222B36] bg-[#121821] px-3 py-2 text-sm text-[#CBD5E1] outline-none focus:border-blue-500"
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
                      className="h-9 rounded-lg border border-[#222B36] bg-[#131A23] px-3 text-xs text-[#94A3B8] hover:text-white whitespace-nowrap"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Ordered Blocks List */}
            <div className="min-h-0 flex-1 overflow-y-auto p-6">
              <div className="mb-3 flex items-center justify-between text-xs text-[#7D8A9C]">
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
                          : 'border-[#222B36] bg-[#10151D] hover:border-[#334155] hover:bg-[#141B25]'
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
                            className="w-full rounded-md border border-[#2B3645] bg-[#0B0F14] px-3 py-2 text-sm font-semibold text-white outline-none focus:border-blue-500"
                          />
                          <textarea
                            rows={2}
                            value={draftBody}
                            onChange={(e) => setDraftBody(e.target.value)}
                            placeholder="Texto complementar para o telão (opcional)"
                            className="w-full resize-none rounded-md border border-[#2B3645] bg-[#0B0F14] px-3 py-2 text-xs text-[#CBD5E1] outline-none focus:border-blue-500"
                          />
                          <textarea
                            rows={2}
                            value={draftNotes}
                            onChange={(e) => setDraftNotes(e.target.value)}
                            placeholder="Notas exclusivas para a Tela de Palco (opcional)"
                            className="w-full resize-none rounded-md border border-[#2B3645] bg-[#0B0F14] px-3 py-2 text-xs text-[#94A3B8] outline-none focus:border-blue-500"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingBlockId(null)}
                              className="rounded-md border border-[#222B36] bg-[#131A23] px-3 py-1.5 text-xs text-[#94A3B8] hover:text-white"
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
                              <span className="font-mono font-semibold text-[#94A3B8] tabular-nums">
                                {String(index + 1).padStart(2, '0')}
                              </span>
                              <span className="text-[#334155]">·</span>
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
                              <span className="text-[#334155]">·</span>
                              <span className="truncate text-[#8A96A6]">{block.label}</span>
                              {live && (
                                <>
                                  <span className="text-[#334155]">·</span>
                                  <span className="font-semibold text-blue-300">No Ar</span>
                                </>
                              )}
                            </div>

                            <h3 className="text-[15px] font-semibold leading-snug text-white">
                              {block.headline}
                            </h3>

                            {block.body && (
                              <p className="text-xs leading-relaxed text-[#94A3B8]">
                                {block.body}
                              </p>
                            )}

                            {block.stageNotes && (
                              <p className="pt-1 text-[11px] leading-relaxed text-[#64748B]">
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
                                className="flex h-8 w-8 items-center justify-center rounded-md border border-[#222B36] bg-[#131A23] text-[#94A3B8] hover:text-white"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {activeOutline.blocks.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveBlock(block.id)}
                                title="Remover bloco"
                                className="flex h-8 w-8 items-center justify-center rounded-md border border-[#222B36] bg-[#131A23] text-[#94A3B8] hover:border-red-500/40 hover:text-red-400"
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
    </div>
  );
}
