import { useEffect, useState } from 'react';
import { Check, History, Loader2, Pencil, RotateCcw, Save, Trash2, X } from 'lucide-react';
import {
  deleteArtVersion,
  listArtVersions,
  renameArtVersion,
  restoreArtVersionWithSafetyBackup,
  saveArtVersion,
  type ArtVersionOrigin,
  type StudioArtVersionEntry,
} from '../../lib/studioVersionHistory';
import type { StudioArt } from '../../types/studio';

interface StudioVersionHistoryPanelProps {
  art: StudioArt;
  variant?: 'desktop' | 'mobile';
  onRestoreArt: (restored: StudioArt) => void;
  onClose?: () => void;
}

const ORIGIN_LABELS: Record<ArtVersionOrigin, string> = {
  manual: 'Manual',
  export: 'Antes de exportar',
  resize: 'Antes de redimensionar',
  'restore-backup': 'Cópia de segurança',
};

function formatDateTime(ts: number): string {
  try {
    return new Date(ts).toLocaleString('pt-BR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function StudioVersionHistoryPanel({
  art,
  variant = 'desktop',
  onRestoreArt,
  onClose,
}: StudioVersionHistoryPanelProps) {
  const [versions, setVersions] = useState<StudioArtVersionEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [newLabel, setNewLabel] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingLabel, setEditingLabel] = useState('');

  const isMobile = variant === 'mobile';
  const btnMinH = isMobile ? 'min-h-[44px]' : 'h-8';

  const refresh = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await listArtVersions(art.id);
      setVersions(list);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Não foi possível carregar as versões locais.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, [art.id]);

  const handleSaveCheckpoint = async () => {
    if (saving) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await saveArtVersion(art, {
        origin: 'manual',
        label: newLabel.trim() || `Versão ${versions.length + 1}`,
      });
      setNewLabel('');
      await refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao salvar versão no aparelho.');
    } finally {
      setSaving(false);
    }
  };

  const handleRestore = async (entry: StudioArtVersionEntry) => {
    setRestoringId(entry.id);
    setErrorMsg(null);
    try {
      const restored = await restoreArtVersionWithSafetyBackup(art, entry);
      onRestoreArt(restored);
      await refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao restaurar versão.');
    } finally {
      setRestoringId(null);
    }
  };

  const handleCommitRename = async (versionId: string) => {
    if (!editingLabel.trim()) {
      setEditingId(null);
      return;
    }
    try {
      await renameArtVersion(versionId, editingLabel.trim());
      setEditingId(null);
      await refresh();
    } catch {
      setErrorMsg('Não foi possível renomear a versão.');
    }
  };

  const handleDelete = async (versionId: string) => {
    try {
      await deleteArtVersion(versionId);
      setVersions((prev) => prev.filter((v) => v.id !== versionId));
    } catch {
      setErrorMsg('Erro ao excluir versão.');
    }
  };

  return (
    <div className="flex h-full flex-col gap-3">
      {!isMobile && (
        <div className="flex items-center justify-between border-b border-studio-border pb-2.5">
          <div className="min-w-0">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-studio-text">
              <History className="h-4 w-4 shrink-0 text-blue-500" />
              <span className="truncate">Histórico de versões</span>
            </h3>
            <p className="text-[11px] text-studio-muted tabular-nums">
              {versions.length} de 20 salvas · offline no aparelho
            </p>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar histórico"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-studio-muted hover:bg-studio-elevated hover:text-studio-text"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      <div className="flex gap-2">
        <input
          type="text"
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void handleSaveCheckpoint();
          }}
          placeholder="Ex.: Aprovada, Antes do ajuste..."
          className={`min-w-0 flex-1 rounded-xl border border-studio-border bg-studio-bg px-3 text-xs text-studio-text outline-none placeholder:text-studio-muted focus:border-blue-500 ${
            isMobile ? 'min-h-[44px]' : 'h-9'
          }`}
        />
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSaveCheckpoint()}
          className={`flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-60 ${
            isMobile ? 'min-h-[44px]' : 'h-9'
          }`}
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          <span>Salvar</span>
        </button>
      </div>

      {errorMsg && (
        <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-500">
          {errorMsg}
        </p>
      )}

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-0.5">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-studio-muted">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Carregando versões...</span>
          </div>
        ) : versions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-studio-border bg-studio-bg/60 px-4 py-8 text-center">
            <History className="mx-auto mb-2 h-6 w-6 text-studio-muted" />
            <p className="text-xs font-medium text-studio-text">Nenhuma versão salva ainda</p>
            <p className="mt-1 text-[11px] text-studio-muted">
              Salve um ponto acima para poder voltar a qualquer momento, mesmo offline.
            </p>
          </div>
        ) : (
          versions.map((v) => {
            const isEditing = editingId === v.id;
            const isRestoring = restoringId === v.id;
            return (
              <div
                key={v.id}
                className="flex items-center gap-2.5 rounded-2xl border border-studio-border bg-studio-bg p-2"
              >
                <div className="flex h-14 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-studio-border bg-studio-surface">
                  {v.thumbnailDataUrl ? (
                    <img
                      src={v.thumbnailDataUrl}
                      alt={v.label}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <History className="h-4 w-4 text-studio-muted" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  {isEditing ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        autoFocus
                        value={editingLabel}
                        onChange={(e) => setEditingLabel(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') void handleCommitRename(v.id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        className="h-7 min-w-0 flex-1 rounded-md border border-blue-500 bg-studio-surface px-2 text-xs text-studio-text outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => void handleCommitRename(v.id)}
                        aria-label="Confirmar nome"
                        className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-600 text-white"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="truncate text-xs font-semibold text-studio-text">{v.label}</div>
                  )}
                  <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] text-studio-muted tabular-nums">
                    <span>{ORIGIN_LABELS[v.origin]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDateTime(v.createdAt)}</span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={isRestoring}
                    onClick={() => void handleRestore(v)}
                    className={`flex items-center gap-1 whitespace-nowrap rounded-lg border border-studio-border bg-studio-surface px-2.5 text-[11px] font-semibold text-studio-text hover:border-blue-500 hover:text-blue-500 disabled:opacity-50 ${btnMinH}`}
                    title="Restaurar esta versão (cria cópia de segurança antes)"
                  >
                    {isRestoring ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RotateCcw className="h-3.5 w-3.5" />
                    )}
                    <span className="hidden sm:inline">Restaurar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(v.id);
                      setEditingLabel(v.label);
                    }}
                    aria-label="Renomear versão"
                    className={`flex w-8 items-center justify-center rounded-lg text-studio-muted hover:bg-studio-elevated hover:text-studio-text ${btnMinH}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(v.id)}
                    aria-label="Excluir versão"
                    className={`flex w-8 items-center justify-center rounded-lg text-studio-muted hover:bg-red-500/10 hover:text-red-500 ${btnMinH}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <p className="text-[11px] text-studio-muted">
        Ao restaurar, o estado atual é salvo automaticamente como cópia de segurança.
      </p>
    </div>
  );
}
