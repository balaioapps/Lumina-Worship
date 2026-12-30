import { useEffect, useMemo, useState } from 'react';
import { FolderPlus, Layers, X } from 'lucide-react';
import {
  STUDIO_FOLDER_COLORS,
  createStudioFolder,
  loadStudioFolders,
  saveStudioFolders,
  type StudioFolder,
} from '../../lib/studioLibrary';
import { STUDIO_FORMATS, STUDIO_FORMAT_ORDER } from '../../lib/studioFormats';
import { generateArtSeriesBatch } from '../../lib/studioSeriesGenerator';
import type { StudioArt, StudioArtRecord, StudioFormat } from '../../types/studio';

interface StudioSeriesGeneratorModalProps {
  open: boolean;
  baseArt: StudioArt | null;
  folders?: StudioFolder[];
  onClose: () => void;
  onFolderCreated?: (folder: StudioFolder) => void;
  onGenerated: (records: StudioArtRecord[], folder: StudioFolder | null) => void;
}

export function StudioSeriesGeneratorModal({
  open,
  baseArt,
  folders: foldersProp,
  onClose,
  onFolderCreated,
  onGenerated,
}: StudioSeriesGeneratorModalProps) {
  const [linesText, setLinesText] = useState(
    'Domingo da Família | 04 de Maio · 19h\nNoite de Adoração | 11 de Maio · 19h\nCulto de Jovens | 18 de Maio · 19h'
  );
  const [formats, setFormats] = useState<StudioFormat[]>(baseArt ? [baseArt.format] : ['4:5']);
  const [folderMode, setFolderMode] = useState<'new' | 'existing' | 'none'>('new');
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderColor, setNewFolderColor] = useState<string>(STUDIO_FOLDER_COLORS[0]);
  const [existingFolderId, setExistingFolderId] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const availableFolders = useMemo(() => {
    if (foldersProp) return foldersProp;
    return loadStudioFolders();
  }, [foldersProp, open]);

  useEffect(() => {
    if (open && baseArt) {
      setFormats([baseArt.format]);
      setErrorMsg(null);
    }
  }, [open, baseArt?.id, baseArt?.format]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !baseArt) return null;

  const parsedEntries = linesText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const effectiveFormats = formats.length > 0 ? formats : [baseArt.format];
  const estimatedCount = Math.min(24, Math.max(1, parsedEntries.length) * effectiveFormats.length);

  const toggleFormat = (fmt: StudioFormat) => {
    setFormats((prev) => {
      if (prev.includes(fmt)) {
        return prev.length > 1 ? prev.filter((f) => f !== fmt) : prev;
      }
      return [...prev, fmt];
    });
  };

  const handleGenerate = () => {
    if (parsedEntries.length === 0) {
      setErrorMsg('Digite pelo menos uma linha de título ou tema.');
      return;
    }
    setErrorMsg(null);

    let chosenFolder: StudioFolder | null = null;
    if (folderMode === 'new') {
      const folderName = newFolderName.trim() || `Série · ${baseArt.name}`;
      chosenFolder = createStudioFolder(folderName, newFolderColor);
      if (onFolderCreated) {
        onFolderCreated(chosenFolder);
      } else {
        const current = loadStudioFolders();
        saveStudioFolders([chosenFolder, ...current]);
      }
    } else if (folderMode === 'existing' && availableFolders.length > 0) {
      const chosenId = existingFolderId || availableFolders[0].id;
      chosenFolder = availableFolders.find((f) => f.id === chosenId) ?? null;
    }

    const records = generateArtSeriesBatch({
      baseArt,
      entries: parsedEntries,
      formats: effectiveFormats,
      folderId: chosenFolder?.id ?? null,
    });

    onGenerated(records, chosenFolder);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[140] flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-studio-border bg-studio-surface text-studio-text shadow-2xl sm:rounded-2xl"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-studio-border px-4 py-3">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-sm font-bold text-studio-text">
              <Layers className="h-4 w-4 shrink-0 text-blue-500" />
              <span className="truncate">Gerar série em lote</span>
            </h2>
            <p className="truncate text-[11px] text-studio-muted">
              Base: {baseArt.name} · 100% offline
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-studio-muted hover:bg-studio-elevated hover:text-studio-text"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-studio-text">
              Títulos e datas (1 arte por linha)
            </label>
            <p className="text-[11px] text-studio-muted">
              Use <span className="font-mono">|</span> para separar o título principal do subtítulo ou data.
            </p>
            <textarea
              rows={5}
              value={linesText}
              onChange={(e) => setLinesText(e.target.value)}
              placeholder={'Culto da Família | Domingo · 19h\nNoite de Oração | Quarta · 20h'}
              className="w-full rounded-xl border border-studio-border bg-studio-bg px-3 py-2.5 text-xs leading-relaxed text-studio-text outline-none focus:border-blue-500"
            />
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-studio-text">Formatos gerados</div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {STUDIO_FORMAT_ORDER.map((fmt) => {
                const active = formats.includes(fmt);
                const meta = STUDIO_FORMATS[fmt];
                return (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => toggleFormat(fmt)}
                    className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl border px-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-blue-500 bg-blue-600/15 text-blue-500'
                        : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                    }`}
                  >
                    <span className="whitespace-nowrap tabular-nums">{meta.shortLabel}</span>
                    <span className="text-[10px] font-normal opacity-80">
                      {fmt === '4:5'
                        ? 'Feed'
                        : fmt === '1:1'
                          ? 'Quadrado'
                          : fmt === '9:16'
                            ? 'Story'
                            : 'Telão'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-studio-text">
              <FolderPlus className="h-3.5 w-3.5 text-studio-muted" />
              <span>Organizar na pasta</span>
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-studio-bg p-1">
              {(
                [
                  { id: 'new', label: 'Nova pasta' },
                  { id: 'existing', label: 'Existente' },
                  { id: 'none', label: 'Sem pasta' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={opt.id === 'existing' && availableFolders.length === 0}
                  onClick={() => setFolderMode(opt.id)}
                  className={`min-h-[38px] whitespace-nowrap rounded-lg text-xs font-medium transition-colors disabled:opacity-40 ${
                    folderMode === opt.id
                      ? 'bg-studio-surface text-studio-text shadow-sm'
                      : 'text-studio-muted hover:text-studio-text'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {folderMode === 'new' && (
              <div className="space-y-2 pt-1">
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder={`Série · ${baseArt.name}`}
                  className="min-h-[42px] w-full rounded-xl border border-studio-border bg-studio-bg px-3 text-xs text-studio-text outline-none focus:border-blue-500"
                />
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-studio-muted">Cor:</span>
                  {STUDIO_FOLDER_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setNewFolderColor(hex)}
                      className={`h-6 w-6 rounded-full border-2 transition-transform ${
                        newFolderColor === hex ? 'scale-110 border-white ring-2 ring-blue-500' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={`Cor ${hex}`}
                    />
                  ))}
                </div>
              </div>
            )}

            {folderMode === 'existing' && availableFolders.length > 0 && (
              <select
                value={existingFolderId || availableFolders[0].id}
                onChange={(e) => setExistingFolderId(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-studio-border bg-studio-bg px-3 text-xs text-studio-text outline-none focus:border-blue-500"
              >
                {availableFolders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {errorMsg && (
            <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-500">
              {errorMsg}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-studio-border bg-studio-surface px-4 py-3">
          <span className="text-xs text-studio-muted tabular-nums">
            {estimatedCount} {estimatedCount === 1 ? 'arte' : 'artes'}
            {parsedEntries.length > 0 && effectiveFormats.length > 1
              ? ` · ${parsedEntries.length} × ${effectiveFormats.length} formatos`
              : ''}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] whitespace-nowrap rounded-xl border border-studio-border bg-studio-bg px-4 text-xs font-medium text-studio-text"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleGenerate}
              className="min-h-[44px] whitespace-nowrap rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500"
            >
              Gerar série
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
