import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  Image as ImageIcon,
  Instagram,
  Layers,
  Lightbulb,
  ListMusic,
  Megaphone,
  Moon,
  Music,
  Palette,
  Play,
  Plus,
  QrCode,
  Radio,
  Search,
  Settings,
  Sun,
  Timer,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { THEME_PRESETS } from '../../data/themes';
import { matchSongByQuery } from '../../lib/songSearch';
import { parseRawLyricsToSlides } from '../../lib/typographyEngine';
import type { StudioCatalogState } from '../../types/studio';
import type {
  DmxDriverMode,
  DmxFixtureProfile,
  DmxLightingConfig,
  DmxZone,
  EmetOutline,
  EmetOutlineBlock,
  InstagramConfig,
  LyricVerticalPosition,
  NoticeCategory,
  NoticeItem,
  PixOfferConfig,
  ProjectionSettings,
  RemoteCommandPayload,
  RemoteSnapshot,
  RemoteWorkspaceLibrarySlice,
  RemoteWorkspaceMediaSlice,
  RemoteWorkspaceOperationsSlice,
  RemoteWorkspaceSettingsSlice,
  ScheduleRoster,
  ServiceItem,
  Song,
  TeamMember,
  TeamRole,
  ThemePreset,
  TypographyStyle,
  WorshipService,
} from '../../types/worship';
import { MEDIA_TEAM_ROLES } from '../operator/EscalasWorkspace';
import { RemoteDmxTab } from './RemoteDmxTab';
import { RemoteEscalasTab } from './RemoteEscalasTab';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

interface ConfirmBarProps {
  message: string;
  onCancel: () => void;
  onConfirm: () => void;
}

function ConfirmBar({ message, onCancel, onConfirm }: ConfirmBarProps) {
  return (
    <div className="space-y-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3">
      <p className="text-xs font-semibold text-rose-600 dark:text-rose-300">{message}</p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="h-9 flex-1 rounded-lg border border-studio-border bg-studio-surface text-xs font-semibold"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="h-9 flex-1 rounded-lg bg-rose-600 text-xs font-semibold text-white"
        >
          Confirmar exclusão
        </button>
      </div>
    </div>
  );
}

/* ─────────────────────────── 1. CULTO / SERVICE ─────────────────────────── */
export function MobileServiceModule({
  snapshot,
  library,
  studioCatalog,
  media,
  onSendCommand,
  onOptimisticLibrary,
}: {
  snapshot: RemoteSnapshot | null;
  library: RemoteWorkspaceLibrarySlice;
  studioCatalog: StudioCatalogState;
  media: RemoteWorkspaceMediaSlice;
  onSendCommand: (cmd: RemoteCommandPayload) => void | Promise<void>;
  onOptimisticLibrary: (u: (prev: RemoteWorkspaceLibrarySlice) => RemoteWorkspaceLibrarySlice) => void;
}) {
  const [newSvcName, setNewSvcName] = useState('');
  const [showAddItem, setShowAddItem] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [addKind, setAddKind] = useState<'song' | 'outline' | 'media' | 'studio-art' | 'pix'>('song');

  const activeService =
    library.services.find((s) => s.id === library.activeServiceId) ?? library.services[0] ?? null;

  const handleCreateService = () => {
    const name = newSvcName.trim();
    if (!name) return;
    const svc: WorshipService = {
      id: makeId('svc'),
      name,
      date: new Date().toISOString().slice(0, 10),
      items: [],
      updatedAt: Date.now(),
    };
    onOptimisticLibrary((prev) => ({
      ...prev,
      activeServiceId: svc.id,
      services: [svc, ...prev.services],
    }));
    void onSendCommand({ action: 'UPSERT_SERVICE', service: svc });
    void onSendCommand({ action: 'SELECT_SERVICE', serviceId: svc.id });
    setNewSvcName('');
  };

  const handleAddItem = (item: ServiceItem) => {
    if (!activeService) return;
    onOptimisticLibrary((prev) => ({
      ...prev,
      services: prev.services.map((s) =>
        s.id === activeService.id ? { ...s, items: [...s.items, item], updatedAt: Date.now() } : s
      ),
    }));
    void onSendCommand({ action: 'ADD_SERVICE_ITEM', serviceId: activeService.id, item });
    setShowAddItem(false);
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto p-3 pb-6">
      {/* Live Quick Strip */}
      <div className="rounded-2xl border border-studio-border bg-studio-surface p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              No Telão Agora
            </div>
            <div className="truncate text-sm font-bold text-studio-text">
              {snapshot?.title || 'Aguardando conteúdo'}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => void onSendCommand({ action: 'PREV' })}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-studio-border bg-studio-bg"
              aria-label="Slide anterior"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => void onSendCommand({ action: 'NEXT' })}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white"
              aria-label="Próximo slide"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => void onSendCommand({ action: 'TOGGLE_BLACKOUT' })}
            className={`h-9 rounded-xl border text-xs font-semibold ${
              snapshot?.blackout
                ? 'border-rose-500 bg-rose-600 text-white'
                : 'border-studio-border bg-studio-bg text-studio-body'
            }`}
          >
            Tela Preta
          </button>
          <button
            type="button"
            onClick={() => void onSendCommand({ action: 'TOGGLE_CLEAR' })}
            className={`h-9 rounded-xl border text-xs font-semibold ${
              snapshot?.clearText
                ? 'border-amber-500 bg-amber-600 text-white'
                : 'border-studio-border bg-studio-bg text-studio-body'
            }`}
          >
            Limpar Letra
          </button>
          <button
            type="button"
            onClick={() => void onSendCommand({ action: 'TOGGLE_LOGO' })}
            className={`h-9 rounded-xl border text-xs font-semibold ${
              snapshot?.logoMode
                ? 'border-blue-500 bg-blue-600 text-white'
                : 'border-studio-border bg-studio-bg text-studio-body'
            }`}
          >
            Logo
          </button>
        </div>
      </div>

      {/* Service Selector & Creator */}
      <div className="rounded-2xl border border-studio-border bg-studio-surface p-3 space-y-2.5">
        <div className="flex items-center gap-2">
          <select
            value={activeService?.id ?? ''}
            onChange={(e) => {
              const id = e.target.value;
              onOptimisticLibrary((prev) => ({ ...prev, activeServiceId: id }));
              void onSendCommand({ action: 'SELECT_SERVICE', serviceId: id });
            }}
            className="h-10 min-w-0 flex-1 rounded-xl border border-studio-border bg-studio-bg px-3 text-sm font-semibold text-studio-text"
          >
            {library.services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.date})
              </option>
            ))}
          </select>
          {activeService && (
            <button
              type="button"
              onClick={() => setConfirmDeleteId(activeService.id)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-500"
              aria-label="Excluir culto"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
        {confirmDeleteId && (
          <ConfirmBar
            message="Excluir este culto do PC?"
            onCancel={() => setConfirmDeleteId(null)}
            onConfirm={() => {
              onOptimisticLibrary((prev) => ({
                ...prev,
                services: prev.services.filter((s) => s.id !== confirmDeleteId),
              }));
              void onSendCommand({ action: 'DELETE_SERVICE', serviceId: confirmDeleteId });
              setConfirmDeleteId(null);
            }}
          />
        )}
        <div className="flex gap-2">
          <input
            value={newSvcName}
            onChange={(e) => setNewSvcName(e.target.value)}
            placeholder="Nome do novo culto..."
            className="h-10 flex-1 rounded-xl border border-studio-border bg-studio-bg px-3 text-sm text-studio-text"
          />
          <button
            type="button"
            onClick={handleCreateService}
            className="flex h-10 shrink-0 items-center gap-1 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" /> Criar
          </button>
        </div>
      </div>

      {/* Service Order Items */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-studio-muted">
            Ordem do culto ({activeService?.items.length ?? 0})
          </h3>
          {activeService && (
            <button
              type="button"
              onClick={() => setShowAddItem((v) => !v)}
              className="flex h-8 items-center gap-1 rounded-lg bg-blue-600 px-2.5 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Adicionar item
            </button>
          )}
        </div>

        {showAddItem && activeService && (
          <div className="rounded-2xl border border-blue-500/40 bg-studio-surface p-3 space-y-2.5">
            <div className="flex gap-1 overflow-x-auto">
              {(
                [
                  { id: 'song', label: 'Música' },
                  { id: 'outline', label: 'Esboço' },
                  { id: 'media', label: 'Mídia' },
                  { id: 'studio-art', label: 'Arte' },
                  { id: 'pix', label: 'PIX' },
                ] as const
              ).map((k) => (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setAddKind(k.id)}
                  className={`h-8 shrink-0 rounded-lg px-2.5 text-xs font-semibold ${
                    addKind === k.id
                      ? 'bg-blue-600 text-white'
                      : 'border border-studio-border bg-studio-bg text-studio-muted'
                  }`}
                >
                  {k.label}
                </button>
              ))}
            </div>
            <div className="max-h-48 space-y-1 overflow-y-auto">
              {addKind === 'song' &&
                library.songs.map((song) => (
                  <button
                    key={song.id}
                    type="button"
                    onClick={() =>
                      handleAddItem({
                        id: makeId('item'),
                        type: 'song',
                        refId: song.id,
                        label: song.title,
                        subtitle: song.artist,
                      })
                    }
                    className="flex w-full items-center justify-between rounded-xl border border-studio-border bg-studio-bg px-3 py-2 text-left text-xs font-medium"
                  >
                    <span className="truncate">{song.title}</span>
                    <Plus className="h-3.5 w-3.5 shrink-0 text-blue-500" />
                  </button>
                ))}
              {addKind === 'outline' &&
                library.emetOutlines.map((out) => (
                  <button
                    key={out.id}
                    type="button"
                    onClick={() =>
                      handleAddItem({
                        id: makeId('item'),
                        type: 'outline',
                        refId: out.id,
                        label: out.title,
                        subtitle: out.preacher,
                      })
                    }
                    className="flex w-full items-center justify-between rounded-xl border border-studio-border bg-studio-bg px-3 py-2 text-left text-xs font-medium"
                  >
                    <span className="truncate">{out.title}</span>
                    <Plus className="h-3.5 w-3.5 shrink-0 text-blue-500" />
                  </button>
                ))}
              {addKind === 'media' &&
                media.presentationMedia.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() =>
                      handleAddItem({
                        id: makeId('item'),
                        type: 'media',
                        refId: m.id,
                        mediaId: m.id,
                        label: m.name,
                        subtitle: m.kind,
                      })
                    }
                    className="flex w-full items-center justify-between rounded-xl border border-studio-border bg-studio-bg px-3 py-2 text-left text-xs font-medium"
                  >
                    <span className="truncate">{m.name}</span>
                    <Plus className="h-3.5 w-3.5 shrink-0 text-blue-500" />
                  </button>
                ))}
              {addKind === 'studio-art' &&
                studioCatalog.arts.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() =>
                      handleAddItem({
                        id: makeId('item'),
                        type: 'studio-art',
                        refId: a.id,
                        label: a.draft.name,
                        subtitle: a.draft.format,
                      })
                    }
                    className="flex w-full items-center justify-between rounded-xl border border-studio-border bg-studio-bg px-3 py-2 text-left text-xs font-medium"
                  >
                    <span className="truncate">{a.draft.name}</span>
                    <Plus className="h-3.5 w-3.5 shrink-0 text-blue-500" />
                  </button>
                ))}
              {addKind === 'pix' && (
                <button
                  type="button"
                  onClick={() =>
                    handleAddItem({
                      id: makeId('item'),
                      type: 'pix',
                      refId: 'pix',
                      label: 'PIX / Oferta',
                    })
                  }
                  className="flex w-full items-center justify-between rounded-xl border border-studio-border bg-studio-bg px-3 py-2 text-left text-xs font-medium"
                >
                  <span>Adicionar Tela PIX / Oferta</span>
                  <Plus className="h-3.5 w-3.5 shrink-0 text-blue-500" />
                </button>
              )}
            </div>
          </div>
        )}

        {activeService?.items.map((item, idx) => (
          <div
            key={item.id}
            className="flex items-center gap-2 rounded-xl border border-studio-border bg-studio-surface p-2.5"
          >
            <button
              type="button"
              onClick={() => void onSendCommand({ action: 'ACTIVATE_SERVICE_ITEM', itemId: item.id })}
              className="min-w-0 flex-1 text-left"
            >
              <div className="truncate text-sm font-semibold text-studio-text">{item.label}</div>
              <div className="text-xs text-studio-muted">
                {item.type}
                {item.subtitle ? ` · ${item.subtitle}` : ''}
              </div>
            </button>
            <button
              type="button"
              disabled={idx === 0}
              onClick={() => {
                onOptimisticLibrary((prev) => ({
                  ...prev,
                  services: prev.services.map((s) => {
                    if (s.id !== activeService.id || idx === 0) return s;
                    const next = [...s.items];
                    [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                    return { ...s, items: next };
                  }),
                }));
                void onSendCommand({
                  action: 'MOVE_SERVICE_ITEM',
                  serviceId: activeService.id,
                  itemId: item.id,
                  direction: 'up',
                });
              }}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-studio-border bg-studio-bg disabled:opacity-40"
              aria-label="Mover para cima"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={idx === activeService.items.length - 1}
              onClick={() => {
                onOptimisticLibrary((prev) => ({
                  ...prev,
                  services: prev.services.map((s) => {
                    if (s.id !== activeService.id || idx >= s.items.length - 1) return s;
                    const next = [...s.items];
                    [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                    return { ...s, items: next };
                  }),
                }));
                void onSendCommand({
                  action: 'MOVE_SERVICE_ITEM',
                  serviceId: activeService.id,
                  itemId: item.id,
                  direction: 'down',
                });
              }}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-studio-border bg-studio-bg disabled:opacity-40"
              aria-label="Mover para baixo"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                onOptimisticLibrary((prev) => ({
                  ...prev,
                  services: prev.services.map((s) =>
                    s.id === activeService.id
                      ? { ...s, items: s.items.filter((i) => i.id !== item.id) }
                      : s
                  ),
                }));
                void onSendCommand({
                  action: 'REMOVE_SERVICE_ITEM',
                  serviceId: activeService.id,
                  itemId: item.id,
                });
              }}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-500"
              aria-label="Remover item"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─────────────────────────── 2. MÚSICAS CRUD ─────────────────────────── */
export function MobileSongsModule({
  library,
  onSendCommand,
  onOptimisticLibrary,
}: {
  library: RemoteWorkspaceLibrarySlice;
  onSendCommand: (cmd: RemoteCommandPayload) => void | Promise<void>;
  onOptimisticLibrary: (u: (prev: RemoteWorkspaceLibrarySlice) => RemoteWorkspaceLibrarySlice) => void;
}) {
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Song | null>(null);
  const [lyricsText, setLyricsText] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredMatches = useMemo(() => {
    const hasQuery = Boolean(query.trim());
    const out: Array<{
      song: Song;
      score: number;
      matchedBy: 'title' | 'artist' | 'lyrics';
      matchedSnippet?: string;
    }> = [];
    for (const s of library.songs) {
      if (!hasQuery) {
        out.push({ song: s, score: 1, matchedBy: 'title' });
        continue;
      }
      const res = matchSongByQuery(s, query);
      if (res.matched) {
        out.push({
          song: s,
          score: res.score,
          matchedBy: res.matchedBy,
          matchedSnippet: res.matchedSnippet,
        });
      }
    }
    return hasQuery ? out.sort((a, b) => b.score - a.score) : out;
  }, [library.songs, query]);

  const openEditor = (song?: Song) => {
    if (song) {
      setEditing(song);
      setLyricsText(song.sourceLyrics || song.slides.map((sl) => sl.text).join('\n\n'));
    } else {
      setEditing({
        id: makeId('song'),
        title: '',
        artist: '',
        musicalKey: '',
        slides: [],
        updatedAt: Date.now(),
      });
      setLyricsText('');
    }
  };

  const handleSave = () => {
    if (!editing || !editing.title.trim()) return;
    const slides = parseRawLyricsToSlides(lyricsText, {
      density: editing.slideDensity ?? 'grouped',
    });
    const saved: Song = {
      ...editing,
      title: editing.title.trim(),
      artist: editing.artist.trim(),
      sourceLyrics: lyricsText,
      slides: slides.length > 0 ? slides : [{ id: makeId('sl'), text: editing.title.trim() }],
      updatedAt: Date.now(),
    };
    onOptimisticLibrary((prev) => ({
      ...prev,
      songs: prev.songs.some((s) => s.id === saved.id)
        ? prev.songs.map((s) => (s.id === saved.id ? saved : s))
        : [saved, ...prev.songs],
    }));
    void onSendCommand({ action: 'UPSERT_SONG', song: saved });
    setEditing(null);
  };

  if (editing) {
    return (
      <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto p-3 pb-8">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-studio-text">
            {library.songs.some((s) => s.id === editing.id) ? 'Editar música' : 'Nova música'}
          </h3>
          <button
            type="button"
            onClick={() => setEditing(null)}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-studio-border"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <input
          value={editing.title}
          onChange={(e) => setEditing({ ...editing, title: e.target.value })}
          placeholder="Título da música"
          className="h-11 rounded-xl border border-studio-border bg-studio-surface px-3 text-sm text-studio-text"
        />
        <div className="grid grid-cols-3 gap-2">
          <input
            value={editing.artist}
            onChange={(e) => setEditing({ ...editing, artist: e.target.value })}
            placeholder="Artista / Ministério"
            className="col-span-2 h-11 rounded-xl border border-studio-border bg-studio-surface px-3 text-sm text-studio-text"
          />
          <input
            value={editing.musicalKey ?? ''}
            onChange={(e) => setEditing({ ...editing, musicalKey: e.target.value })}
            placeholder="Tom (G)"
            className="h-11 rounded-xl border border-studio-border bg-studio-surface px-3 text-sm text-studio-text"
          />
        </div>
        <textarea
          rows={12}
          value={lyricsText}
          onChange={(e) => setLyricsText(e.target.value)}
          placeholder="Cole a letra (separe estrofes com linha em branco)..."
          className="flex-1 rounded-xl border border-studio-border bg-studio-surface p-3 text-sm leading-relaxed text-studio-text"
        />
        <button
          type="button"
          onClick={handleSave}
          className="flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-semibold text-white"
        >
          <Check className="h-4 w-4" /> Salvar música no PC
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 p-3">
      <div className="flex shrink-0 gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-studio-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar música, cantor ou trecho..."
            className="h-10 w-full rounded-xl border border-studio-border bg-studio-surface pl-9 pr-3 text-sm text-studio-text"
          />
        </div>
        <button
          type="button"
          onClick={() => openEditor()}
          className="flex h-10 shrink-0 items-center gap-1 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white"
        >
          <Plus className="h-4 w-4" /> Nova
        </button>
      </div>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pb-6">
        {confirmDeleteId && (
          <ConfirmBar
            message="Excluir esta música permanentemente do PC?"
            onCancel={() => setConfirmDeleteId(null)}
            onConfirm={() => {
              onOptimisticLibrary((prev) => ({
                ...prev,
                songs: prev.songs.filter((s) => s.id !== confirmDeleteId),
              }));
              void onSendCommand({ action: 'DELETE_SONG', songId: confirmDeleteId });
              setConfirmDeleteId(null);
            }}
          />
        )}
        {filteredMatches.map(({ song, matchedBy, matchedSnippet }) => (
          <div
            key={song.id}
            className="flex items-center gap-2 rounded-xl border border-studio-border bg-studio-surface p-3"
          >
            <button
              type="button"
              onClick={() => void onSendCommand({ action: 'PROJECT_SONG', songId: song.id, slideIndex: 0 })}
              className="min-w-0 flex-1 text-left"
            >
              <div className="truncate text-sm font-semibold text-studio-text">{song.title}</div>
              <div className="truncate text-xs text-studio-muted">
                {song.artist || 'Sem artista'}
                {song.musicalKey ? ` · Tom ${song.musicalKey}` : ''} · {song.slides.length} slides
              </div>
              {matchedBy === 'lyrics' && matchedSnippet && query.trim() && (
                <div className="mt-0.5 truncate text-[11px] italic text-blue-600 dark:text-blue-400">
                  “{matchedSnippet}”
                </div>
              )}
            </button>
            <button
              type="button"
              onClick={() => openEditor(song)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-studio-border bg-studio-bg"
              aria-label="Editar música"
            >
              <Edit3 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteId(song.id)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-500"
              aria-label="Excluir música"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─────────────────────────── 3. ESBOÇO EMET CRUD ─────────────────────────── */
export function MobileOutlinesModule({
  library,
  onSendCommand,
  onOptimisticLibrary,
}: {
  library: RemoteWorkspaceLibrarySlice;
  onSendCommand: (cmd: RemoteCommandPayload) => void | Promise<void>;
  onOptimisticLibrary: (u: (prev: RemoteWorkspaceLibrarySlice) => RemoteWorkspaceLibrarySlice) => void;
}) {
  const [editing, setEditing] = useState<EmetOutline | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const openEditor = (outline?: EmetOutline) => {
    if (outline) {
      setEditing(JSON.parse(JSON.stringify(outline)) as EmetOutline);
    } else {
      setEditing({
        id: makeId('out'),
        fileName: 'esboco-celular.emet',
        title: '',
        preacher: '',
        baseScripture: '',
        translation: 'NVI',
        references: [],
        blocks: [
          {
            id: makeId('blk'),
            kind: 'point',
            label: 'Ponto 1',
            headline: 'Introdução',
            body: '',
          },
        ],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    }
  };

  const handleSave = () => {
    if (!editing || !editing.title.trim()) return;
    const saved: EmetOutline = { ...editing, updatedAt: Date.now() };
    onOptimisticLibrary((prev) => ({
      ...prev,
      emetOutlines: prev.emetOutlines.some((o) => o.id === saved.id)
        ? prev.emetOutlines.map((o) => (o.id === saved.id ? saved : o))
        : [saved, ...prev.emetOutlines],
    }));
    void onSendCommand({ action: 'UPSERT_OUTLINE', outline: saved });
    setEditing(null);
  };

  if (editing) {
    return (
      <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto p-3 pb-8">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-studio-text">Esboço Emet</h3>
          <button
            type="button"
            onClick={() => setEditing(null)}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-studio-border"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <input
          value={editing.title}
          onChange={(e) => setEditing({ ...editing, title: e.target.value })}
          placeholder="Título da mensagem"
          className="h-11 rounded-xl border border-studio-border bg-studio-surface px-3 text-sm"
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            value={editing.preacher}
            onChange={(e) => setEditing({ ...editing, preacher: e.target.value })}
            placeholder="Pregador"
            className="h-10 rounded-xl border border-studio-border bg-studio-surface px-3 text-sm"
          />
          <input
            value={editing.baseScripture}
            onChange={(e) => setEditing({ ...editing, baseScripture: e.target.value })}
            placeholder="Texto base"
            className="h-10 rounded-xl border border-studio-border bg-studio-surface px-3 text-sm"
          />
        </div>
        <div className="space-y-2">
          {editing.blocks.map((blk, i) => (
            <div key={blk.id} className="space-y-2 rounded-xl border border-studio-border bg-studio-surface p-3">
              <div className="flex items-center gap-2">
                <input
                  value={blk.headline}
                  onChange={(e) => {
                    const next = [...editing.blocks];
                    next[i] = { ...blk, headline: e.target.value };
                    setEditing({ ...editing, blocks: next });
                  }}
                  placeholder={`Título do bloco ${i + 1}`}
                  className="h-9 flex-1 rounded-lg border border-studio-border bg-studio-bg px-2.5 text-xs font-semibold"
                />
                <button
                  type="button"
                  onClick={() =>
                    setEditing({
                      ...editing,
                      blocks: editing.blocks.filter((b) => b.id !== blk.id),
                    })
                  }
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-rose-500/30 text-rose-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <textarea
                rows={3}
                value={blk.body}
                onChange={(e) => {
                  const next = [...editing.blocks];
                  next[i] = { ...blk, body: e.target.value };
                  setEditing({ ...editing, blocks: next });
                }}
                placeholder="Conteúdo do bloco..."
                className="w-full rounded-lg border border-studio-border bg-studio-bg p-2.5 text-xs"
              />
            </div>
          ))}
          <button
            type="button"
            onClick={() => {
              const blk: EmetOutlineBlock = {
                id: makeId('blk'),
                kind: 'point',
                label: `Ponto ${editing.blocks.length + 1}`,
                headline: '',
                body: '',
              };
              setEditing({ ...editing, blocks: [...editing.blocks, blk] });
            }}
            className="flex h-10 w-full items-center justify-center gap-1 rounded-xl border border-dashed border-studio-border text-xs font-semibold text-studio-muted"
          >
            <Plus className="h-3.5 w-3.5" /> Adicionar bloco
          </button>
        </div>
        <button
          type="button"
          onClick={handleSave}
          className="flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-semibold text-white"
        >
          <Check className="h-4 w-4" /> Salvar esboço no PC
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto p-3 pb-6">
      <button
        type="button"
        onClick={() => openEditor()}
        className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-semibold text-white"
      >
        <Plus className="h-4 w-4" /> Novo esboço
      </button>
      {confirmDeleteId && (
        <ConfirmBar
          message="Excluir este esboço do PC?"
          onCancel={() => setConfirmDeleteId(null)}
          onConfirm={() => {
            onOptimisticLibrary((prev) => ({
              ...prev,
              emetOutlines: prev.emetOutlines.filter((o) => o.id !== confirmDeleteId),
            }));
            void onSendCommand({ action: 'DELETE_OUTLINE', outlineId: confirmDeleteId });
            setConfirmDeleteId(null);
          }}
        />
      )}
      {library.emetOutlines.map((out) => (
        <div
          key={out.id}
          className="space-y-2 rounded-2xl border border-studio-border bg-studio-surface p-3"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-studio-text">{out.title}</div>
              <div className="text-xs text-studio-muted">
                {out.preacher || 'Sem pregador'} · {out.blocks.length} blocos
              </div>
            </div>
            <div className="flex shrink-0 gap-1">
              <button
                type="button"
                onClick={() => openEditor(out)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-studio-border bg-studio-bg"
              >
                <Edit3 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteId(out.id)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-rose-500/30 text-rose-500"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="flex gap-1.5 overflow-x-auto">
            {out.blocks.map((b, idx) => (
              <button
                key={b.id}
                type="button"
                onClick={() =>
                  void onSendCommand({
                    action: 'PROJECT_OUTLINE',
                    outlineId: out.id,
                    blockIndex: idx,
                  })
                }
                className="h-8 shrink-0 rounded-lg border border-studio-border bg-studio-bg px-2.5 text-xs font-medium whitespace-nowrap"
              >
                {idx + 1}. {b.headline || b.label}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ─────────────────────────── 4. AVISOS & PALCO ─────────────────────────── */
export function MobileNoticesModule({
  operations,
  onSendCommand,
  onOptimisticOps,
}: {
  operations: RemoteWorkspaceOperationsSlice;
  onSendCommand: (cmd: RemoteCommandPayload) => void | Promise<void>;
  onOptimisticOps: (u: (prev: RemoteWorkspaceOperationsSlice) => RemoteWorkspaceOperationsSlice) => void;
}) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<NoticeCategory>('geral');
  const [alertText, setAlertText] = useState('');
  const [countdownMin, setCountdownMin] = useState(5);
  const [timerMin, setTimerMin] = useState(30);

  const handleSaveNotice = () => {
    if (!title.trim() && !body.trim()) return;
    const notice: NoticeItem = {
      id: makeId('not'),
      title: title.trim() || 'Aviso',
      body: body.trim(),
      category,
      updatedAt: Date.now(),
    };
    onOptimisticOps((prev) => ({ ...prev, notices: [notice, ...prev.notices] }));
    void onSendCommand({ action: 'UPSERT_NOTICE', notice });
    setTitle('');
    setBody('');
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto p-3 pb-6">
      {/* Stage Alert */}
      <div className="space-y-2 rounded-2xl border border-studio-border bg-studio-surface p-3">
        <div className="flex items-center gap-1.5 text-xs font-bold text-studio-text">
          <Bell className="h-4 w-4 text-amber-500" /> Alerta no Retorno de Palco
        </div>
        <div className="flex gap-2">
          <input
            value={alertText}
            onChange={(e) => setAlertText(e.target.value)}
            placeholder="Ex: Faltam 5 min..."
            className="h-10 flex-1 rounded-xl border border-studio-border bg-studio-bg px-3 text-sm"
          />
          <button
            type="button"
            onClick={() => void onSendCommand({ action: 'SEND_STAGE_ALERT', message: alertText || null, target: 'all' })}
            className="h-10 shrink-0 rounded-xl bg-amber-600 px-3 text-xs font-semibold text-white"
          >
            Enviar
          </button>
          <button
            type="button"
            onClick={() => {
              setAlertText('');
              void onSendCommand({ action: 'SEND_STAGE_ALERT', message: null });
            }}
            className="h-10 shrink-0 rounded-xl border border-studio-border bg-studio-bg px-2.5 text-xs font-semibold"
          >
            Limpar
          </button>
        </div>
      </div>

      {/* Countdown & Preacher Timer */}
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-2 rounded-2xl border border-studio-border bg-studio-surface p-3">
          <div className="flex items-center gap-1.5 text-xs font-bold">
            <Clock className="h-4 w-4 text-blue-500" /> Contagem
          </div>
          <input
            type="number"
            min={1}
            max={60}
            value={countdownMin}
            onChange={(e) => setCountdownMin(Number(e.target.value))}
            className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-2.5 text-sm"
          />
          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => void onSendCommand({ action: 'SET_COUNTDOWN', active: true, minutes: countdownMin })}
              className="h-8 rounded-lg bg-blue-600 text-[11px] font-semibold text-white"
            >
              Iniciar
            </button>
            <button
              type="button"
              onClick={() => void onSendCommand({ action: 'SET_COUNTDOWN', active: false })}
              className="h-8 rounded-lg border border-studio-border bg-studio-bg text-[11px] font-semibold"
            >
              Parar
            </button>
          </div>
        </div>
        <div className="space-y-2 rounded-2xl border border-studio-border bg-studio-surface p-3">
          <div className="flex items-center gap-1.5 text-xs font-bold">
            <Timer className="h-4 w-4 text-emerald-500" /> Cronômetro
          </div>
          <input
            type="number"
            min={1}
            max={120}
            value={timerMin}
            onChange={(e) => setTimerMin(Number(e.target.value))}
            className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-2.5 text-sm"
          />
          <div className="grid grid-cols-3 gap-1">
            <button
              type="button"
              onClick={() => void onSendCommand({ action: 'PREACHER_TIMER', op: 'start', minutes: timerMin })}
              className="h-8 rounded-lg bg-emerald-600 text-[11px] font-semibold text-white"
            >
              Play
            </button>
            <button
              type="button"
              onClick={() => void onSendCommand({ action: 'PREACHER_TIMER', op: 'pause' })}
              className="h-8 rounded-lg border border-studio-border bg-studio-bg text-[11px] font-semibold"
            >
              Pausa
            </button>
            <button
              type="button"
              onClick={() => void onSendCommand({ action: 'PREACHER_TIMER', op: 'reset' })}
              className="h-8 rounded-lg border border-studio-border bg-studio-bg text-[11px] font-semibold"
            >
              Zerar
            </button>
          </div>
        </div>
      </div>

      {/* Create Notice */}
      <div className="space-y-2 rounded-2xl border border-studio-border bg-studio-surface p-3">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold">
            <Megaphone className="h-4 w-4 text-blue-500" /> Novo aviso
          </span>
          <button
            type="button"
            onClick={() => void onSendCommand({ action: 'TOGGLE_CAROUSEL' })}
            className="h-7 rounded-lg border border-studio-border bg-studio-bg px-2.5 text-[11px] font-semibold"
          >
            Alternar Carrossel
          </button>
        </div>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Título do aviso"
          className="h-10 w-full rounded-xl border border-studio-border bg-studio-bg px-3 text-sm"
        />
        <textarea
          rows={2}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Texto do aviso..."
          className="w-full rounded-xl border border-studio-border bg-studio-bg p-2.5 text-sm"
        />
        <div className="flex gap-2">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as NoticeCategory)}
            className="h-10 rounded-xl border border-studio-border bg-studio-bg px-2.5 text-xs"
          >
            <option value="geral">Geral</option>
            <option value="agenda">Agenda</option>
            <option value="oferta">Oferta</option>
            <option value="estacionamento">Estacionamento</option>
          </select>
          <button
            type="button"
            onClick={handleSaveNotice}
            className="h-10 flex-1 rounded-xl bg-blue-600 text-xs font-semibold text-white"
          >
            Salvar aviso no PC
          </button>
        </div>
      </div>

      {/* Notices List */}
      {operations.notices.map((n) => (
        <div
          key={n.id}
          className="space-y-2 rounded-2xl border border-studio-border bg-studio-surface p-3"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-studio-text">{n.title}</div>
              <div className="line-clamp-2 text-xs text-studio-muted">{n.body}</div>
            </div>
            <button
              type="button"
              onClick={() => {
                onOptimisticOps((prev) => ({
                  ...prev,
                  notices: prev.notices.filter((x) => x.id !== n.id),
                }));
                void onSendCommand({ action: 'DELETE_NOTICE', noticeId: n.id });
              }}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-rose-500/30 text-rose-500"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => void onSendCommand({ action: 'PROJECT_NOTICE', noticeId: n.id })}
              className="h-9 rounded-lg bg-blue-600 text-xs font-semibold text-white"
            >
              Tela cheia
            </button>
            <button
              type="button"
              onClick={() =>
                void onSendCommand({
                  action: 'SET_LOWER_THIRD',
                  notice: { title: n.title, body: n.body, category: n.category },
                })
              }
              className="h-9 rounded-lg border border-studio-border bg-studio-bg text-xs font-semibold"
            >
              Rodapé
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ─────────────────────────── 5. MÍDIA, PIX & INSTA ─────────────────────────── */
export function MobileMediaModule({
  pin,
  media,
  onSendCommand,
  onOptimisticMedia,
}: {
  pin: string;
  media: RemoteWorkspaceMediaSlice;
  onSendCommand: (cmd: RemoteCommandPayload) => void | Promise<void>;
  onOptimisticMedia: (u: (prev: RemoteWorkspaceMediaSlice) => RemoteWorkspaceMediaSlice) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [pix, setPix] = useState<PixOfferConfig>(media.pixConfig);
  const [ig, setIg] = useState<InstagramConfig>(media.instagramConfig);
  const [savedTag, setSavedTag] = useState<string | null>(null);

  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      const params = new URLSearchParams({
        pin,
        fileName: file.name || 'midia-celular',
        target: 'presentation',
      });
      await fetch(`/api/remote/media/upload?${params.toString()}`, {
        method: 'POST',
        headers: {
          'Content-Type': file.type || 'application/octet-stream',
        },
        body: file,
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto p-3 pb-6">
      <label className="flex h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 text-sm font-semibold text-white">
        <Upload className="h-4 w-4" />
        {uploading ? 'Enviando para o PC...' : 'Enviar foto/vídeo do celular'}
        <input
          type="file"
          accept="image/*,video/*"
          className="sr-only"
          disabled={uploading}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleUpload(f);
            e.currentTarget.value = '';
          }}
        />
      </label>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => void onSendCommand({ action: 'PROJECT_PIX' })}
          className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-surface text-xs font-semibold"
        >
          <QrCode className="h-4 w-4 text-emerald-500" /> Projetar PIX
        </button>
        <button
          type="button"
          onClick={() => void onSendCommand({ action: 'PROJECT_INSTAGRAM' })}
          className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-studio-border bg-studio-surface text-xs font-semibold"
        >
          <Instagram className="h-4 w-4 text-pink-500" /> Projetar Insta
        </button>
      </div>

      {/* Media Grid */}
      <div className="space-y-2">
        <span className="text-xs font-bold uppercase tracking-wider text-studio-muted">
          Mídias no PC ({media.presentationMedia.length})
        </span>
        <div className="grid grid-cols-2 gap-2">
          {media.presentationMedia.map((m) => (
            <div
              key={m.id}
              className="overflow-hidden rounded-xl border border-studio-border bg-studio-surface"
            >
              <button
                type="button"
                onClick={() => void onSendCommand({ action: 'PROJECT_MEDIA', mediaId: m.id })}
                className="block w-full text-left"
              >
                <img
                  src={`/api/remote/media-thumb/${encodeURIComponent(m.id)}?pin=${encodeURIComponent(pin)}`}
                  alt={m.name}
                  loading="lazy"
                  className="h-24 w-full bg-studio-elevated object-cover"
                />
              </button>
              <div className="flex items-center justify-between gap-1 p-2">
                <span className="truncate text-xs font-medium">{m.name}</span>
                <button
                  type="button"
                  onClick={() => {
                    onOptimisticMedia((prev) => ({
                      ...prev,
                      presentationMedia: prev.presentationMedia.filter((x) => x.id !== m.id),
                    }));
                    void onSendCommand({ action: 'DELETE_MEDIA', mediaId: m.id, kind: 'presentation' });
                  }}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* PIX Config */}
      <div className="space-y-2 rounded-2xl border border-studio-border bg-studio-surface p-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold">
          <QrCode className="h-4 w-4 text-emerald-500" /> Configuração PIX
        </span>
        <input
          value={pix.pixKey}
          onChange={(e) => setPix({ ...pix, pixKey: e.target.value })}
          placeholder="Chave PIX"
          className="h-10 w-full rounded-xl border border-studio-border bg-studio-bg px-3 text-sm"
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            value={pix.merchantName}
            onChange={(e) => setPix({ ...pix, merchantName: e.target.value })}
            placeholder="Beneficiário"
            className="h-10 rounded-xl border border-studio-border bg-studio-bg px-3 text-sm"
          />
          <input
            value={pix.merchantCity}
            onChange={(e) => setPix({ ...pix, merchantCity: e.target.value })}
            placeholder="Cidade"
            className="h-10 rounded-xl border border-studio-border bg-studio-bg px-3 text-sm"
          />
        </div>
        <button
          type="button"
          onClick={() => {
            onOptimisticMedia((prev) => ({ ...prev, pixConfig: pix }));
            void onSendCommand({ action: 'UPDATE_PIX_CONFIG', config: pix });
            setSavedTag('pix');
            window.setTimeout(() => setSavedTag(null), 1500);
          }}
          className="h-10 w-full rounded-xl bg-emerald-600 text-xs font-semibold text-white"
        >
          {savedTag === 'pix' ? 'PIX salvo no PC!' : 'Salvar PIX'}
        </button>
      </div>

      {/* Instagram Config */}
      <div className="space-y-2 rounded-2xl border border-studio-border bg-studio-surface p-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold">
          <Instagram className="h-4 w-4 text-pink-500" /> Instagram da Igreja
        </span>
        <input
          value={ig.handle}
          onChange={(e) => setIg({ ...ig, handle: e.target.value })}
          placeholder="@suaigreja"
          className="h-10 w-full rounded-xl border border-studio-border bg-studio-bg px-3 text-sm"
        />
        <button
          type="button"
          onClick={() => {
            onOptimisticMedia((prev) => ({ ...prev, instagramConfig: ig }));
            void onSendCommand({ action: 'UPDATE_INSTAGRAM_CONFIG', config: ig });
            setSavedTag('ig');
            window.setTimeout(() => setSavedTag(null), 1500);
          }}
          className="h-10 w-full rounded-xl bg-pink-600 text-xs font-semibold text-white"
        >
          {savedTag === 'ig' ? 'Instagram salvo no PC!' : 'Salvar Instagram'}
        </button>
      </div>
    </div>
  );
}

/* ─────────────────────────── 6. TEMAS & FUNDOS ─────────────────────────── */
export function MobileThemesModule({
  media,
  settings,
  onSendCommand,
  onOptimisticMedia,
  onOptimisticSettings,
}: {
  media: RemoteWorkspaceMediaSlice;
  settings: RemoteWorkspaceSettingsSlice;
  onSendCommand: (cmd: RemoteCommandPayload) => void | Promise<void>;
  onOptimisticMedia: (u: (prev: RemoteWorkspaceMediaSlice) => RemoteWorkspaceMediaSlice) => void;
  onOptimisticSettings: (u: (prev: RemoteWorkspaceSettingsSlice) => RemoteWorkspaceSettingsSlice) => void;
}) {
  const proj = settings.projectionSettings;
  const [newName, setNewName] = useState('');
  const [baseColor, setBaseColor] = useState('#091124');
  const [glowColor, setGlowColor] = useState('#2563eb');

  const updateProj = (patch: Partial<ProjectionSettings>) => {
    onOptimisticSettings((prev) => ({
      ...prev,
      projectionSettings: { ...prev.projectionSettings, ...patch },
    }));
    void onSendCommand({ action: 'UPDATE_FULL_SETTINGS', patch });
  };

  const handleCreateCustomTheme = () => {
    if (!newName.trim()) return;
    const theme: ThemePreset = {
      id: makeId('theme'),
      name: newName.trim(),
      description: 'Criado pelo celular',
      effect: 'aurora',
      baseColor,
      midColor: baseColor,
      glowColor,
      accentColor: glowColor,
      cloudOpacity: 0.55,
      vignetteStrength: 0.45,
    };
    onOptimisticMedia((prev) => ({ ...prev, customThemes: [theme, ...prev.customThemes] }));
    void onSendCommand({ action: 'UPSERT_CUSTOM_THEME', theme });
    setNewName('');
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto p-3 pb-6">
      <div className="space-y-3 rounded-2xl border border-studio-border bg-studio-surface p-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold">
          <Palette className="h-4 w-4 text-blue-500" /> Tipografia & Posição
        </span>
        <label className="block space-y-1">
          <span className="text-xs text-studio-muted">
            Tamanho da letra ({Math.round(proj.fontScale * 100)}%)
          </span>
          <input
            type="range"
            min={0.65}
            max={1.6}
            step={0.05}
            value={proj.fontScale}
            onChange={(e) => updateProj({ fontScale: Number(e.target.value) })}
            className="w-full"
          />
        </label>
        <div className="grid grid-cols-3 gap-1.5">
          {(['top', 'center', 'bottom'] as LyricVerticalPosition[]).map((pos) => (
            <button
              key={pos}
              type="button"
              onClick={() => updateProj({ verticalPosition: pos })}
              className={`h-9 rounded-lg border text-xs font-semibold ${
                proj.verticalPosition === pos
                  ? 'border-blue-500 bg-blue-600 text-white'
                  : 'border-studio-border bg-studio-bg'
              }`}
            >
              {pos === 'top' ? 'Topo' : pos === 'center' ? 'Centro' : 'Base'}
            </button>
          ))}
        </div>
        <select
          value={proj.typographyStyle}
          onChange={(e) => updateProj({ typographyStyle: e.target.value as TypographyStyle })}
          className="h-10 w-full rounded-xl border border-studio-border bg-studio-bg px-3 text-sm"
        >
          <option value="editorial">Editorial</option>
          <option value="bold">Impacto Bold</option>
          <option value="minimal">Minimal</option>
          <option value="cinema">Cinema</option>
          <option value="classic">Clássico</option>
          <option value="highlight">Destaque</option>
        </select>
      </div>

      {/* Create Custom Theme */}
      <div className="space-y-2 rounded-2xl border border-studio-border bg-studio-surface p-3">
        <span className="text-xs font-bold">Criar tema personalizado</span>
        <div className="flex gap-2">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nome do tema"
            className="h-10 flex-1 rounded-xl border border-studio-border bg-studio-bg px-3 text-sm"
          />
          <input
            type="color"
            value={baseColor}
            onChange={(e) => setBaseColor(e.target.value)}
            className="h-10 w-10 rounded-lg border border-studio-border bg-studio-bg p-1"
          />
          <input
            type="color"
            value={glowColor}
            onChange={(e) => setGlowColor(e.target.value)}
            className="h-10 w-10 rounded-lg border border-studio-border bg-studio-bg p-1"
          />
        </div>
        <button
          type="button"
          onClick={handleCreateCustomTheme}
          className="h-9 w-full rounded-xl bg-blue-600 text-xs font-semibold text-white"
        >
          Salvar tema no PC
        </button>
      </div>

      {media.customThemes.length > 0 && (
        <div className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-studio-muted">
            Temas personalizados
          </span>
          <div className="grid grid-cols-2 gap-2">
            {media.customThemes.map((t) => (
              <div key={t.id} className="overflow-hidden rounded-xl border border-studio-border bg-studio-surface">
                <button
                  type="button"
                  onClick={() => updateProj({ themeId: t.id })}
                  className="block h-12 w-full"
                  style={{
                    background: `linear-gradient(135deg, ${t.baseColor}, ${t.glowColor})`,
                  }}
                />
                <div className="flex items-center justify-between px-2 py-1.5">
                  <span className="truncate text-xs font-medium">{t.name}</span>
                  <button
                    type="button"
                    onClick={() => {
                      onOptimisticMedia((prev) => ({
                        ...prev,
                        customThemes: prev.customThemes.filter((x) => x.id !== t.id),
                      }));
                      void onSendCommand({ action: 'DELETE_CUSTOM_THEME', themeId: t.id });
                    }}
                    className="text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <span className="text-xs font-bold uppercase tracking-wider text-studio-muted">
          Temas integrados (Letras)
        </span>
        <div className="grid grid-cols-2 gap-2">
          {THEME_PRESETS.slice(0, 24).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => updateProj({ themeId: t.id })}
              className={`overflow-hidden rounded-xl border text-left ${
                proj.themeId === t.id ? 'border-blue-500 ring-2 ring-blue-500/40' : 'border-studio-border'
              }`}
            >
              <div
                className="h-12 w-full"
                style={{
                  background: `linear-gradient(135deg, ${t.baseColor}, ${t.glowColor})`,
                }}
              />
              <div className="truncate bg-studio-surface px-2 py-1.5 text-xs font-medium">
                {t.name}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────── 7. ESCALAS CRUD ─────────────────────────── */
export function MobileEscalasModule({
  snapshot,
  operations,
  onSendCommand,
  onOptimisticOps,
}: {
  snapshot: RemoteSnapshot | null;
  operations: RemoteWorkspaceOperationsSlice;
  onSendCommand: (cmd: RemoteCommandPayload) => void | Promise<void>;
  onOptimisticOps: (u: (prev: RemoteWorkspaceOperationsSlice) => RemoteWorkspaceOperationsSlice) => void;
}) {
  const [mode, setMode] = useState<'view' | 'team' | 'rosters'>('view');
  const [memberName, setMemberName] = useState('');
  const [memberPhone, setMemberPhone] = useState('');
  const [memberRole, setMemberRole] = useState<TeamRole>('Projeção');
  const [rosterTitle, setRosterTitle] = useState('');

  return (
    <div className="flex h-full min-h-0 flex-col gap-2 p-3">
      <div className="grid shrink-0 grid-cols-3 gap-1 rounded-xl border border-studio-border bg-studio-surface p-1">
        {(
          [
            { id: 'view', label: 'Escalas' },
            { id: 'team', label: 'Equipe' },
            { id: 'rosters', label: 'Nova' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setMode(t.id)}
            className={`h-9 rounded-lg text-xs font-semibold ${
              mode === t.id ? 'bg-blue-600 text-white' : 'text-studio-muted'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {mode === 'view' && (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <RemoteEscalasTab snapshot={snapshot} onSendCommand={onSendCommand} />
        </div>
      )}

      {mode === 'team' && (
        <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto pb-6">
          <div className="space-y-2 rounded-2xl border border-studio-border bg-studio-surface p-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold">
              <UserPlus className="h-4 w-4 text-blue-500" /> Adicionar voluntário
            </span>
            <input
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
              placeholder="Nome completo"
              className="h-10 w-full rounded-xl border border-studio-border bg-studio-bg px-3 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                value={memberPhone}
                onChange={(e) => setMemberPhone(e.target.value)}
                placeholder="WhatsApp"
                className="h-10 rounded-xl border border-studio-border bg-studio-bg px-3 text-sm"
              />
              <select
                value={memberRole}
                onChange={(e) => setMemberRole(e.target.value as TeamRole)}
                className="h-10 rounded-xl border border-studio-border bg-studio-bg px-2 text-xs"
              >
                {MEDIA_TEAM_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!memberName.trim()) return;
                const member: TeamMember = {
                  id: makeId('mem'),
                  name: memberName.trim(),
                  phone: memberPhone.trim(),
                  roles: [memberRole],
                };
                onOptimisticOps((prev) => ({
                  ...prev,
                  teamMembers: [...prev.teamMembers, member],
                }));
                void onSendCommand({ action: 'UPSERT_TEAM_MEMBER', member });
                setMemberName('');
                setMemberPhone('');
              }}
              className="h-10 w-full rounded-xl bg-blue-600 text-xs font-semibold text-white"
            >
              Salvar voluntário
            </button>
          </div>

          {operations.teamMembers.map((m) => (
            <div
              key={m.id}
              className="flex items-center justify-between rounded-xl border border-studio-border bg-studio-surface p-3"
            >
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold">{m.name}</div>
                <div className="truncate text-xs text-studio-muted">
                  {m.roles.join(' · ')}
                  {m.phone ? ` · ${m.phone}` : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onOptimisticOps((prev) => ({
                    ...prev,
                    teamMembers: prev.teamMembers.filter((x) => x.id !== m.id),
                  }));
                  void onSendCommand({ action: 'DELETE_TEAM_MEMBER', memberId: m.id });
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-500/30 text-rose-500"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {mode === 'rosters' && (
        <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto pb-6">
          <div className="flex gap-2">
            <input
              value={rosterTitle}
              onChange={(e) => setRosterTitle(e.target.value)}
              placeholder="Ex: Escala Maio 2026"
              className="h-10 flex-1 rounded-xl border border-studio-border bg-studio-surface px-3 text-sm"
            />
            <button
              type="button"
              onClick={() => {
                if (!rosterTitle.trim()) return;
                const now = Date.now();
                const roster: ScheduleRoster = {
                  id: makeId('ros'),
                  title: rosterTitle.trim(),
                  days: [
                    {
                      id: makeId('day'),
                      date: new Date().toISOString().slice(0, 10),
                      serviceName: 'Culto',
                      assignments: {},
                    },
                  ],
                  createdAt: now,
                  updatedAt: now,
                };
                onOptimisticOps((prev) => ({
                  ...prev,
                  scheduleRosters: [roster, ...prev.scheduleRosters],
                }));
                void onSendCommand({ action: 'UPSERT_SCHEDULE_ROSTER', roster });
                setRosterTitle('');
              }}
              className="h-10 shrink-0 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white"
            >
              Criar
            </button>
          </div>
          {operations.scheduleRosters.map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between rounded-xl border border-studio-border bg-studio-surface p-3"
            >
              <div>
                <div className="text-sm font-semibold">{r.title}</div>
                <div className="text-xs text-studio-muted">{r.days.length} cultos</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onOptimisticOps((prev) => ({
                    ...prev,
                    scheduleRosters: prev.scheduleRosters.filter((x) => x.id !== r.id),
                  }));
                  void onSendCommand({ action: 'DELETE_SCHEDULE_ROSTER', rosterId: r.id });
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-500/30 text-rose-500"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────── 8. DMX COMPLETO ─────────────────────────── */
export function MobileDmxModule({
  snapshot,
  operations,
  onSendCommand,
  onOptimisticOps,
}: {
  snapshot: RemoteSnapshot | null;
  operations: RemoteWorkspaceOperationsSlice;
  onSendCommand: (cmd: RemoteCommandPayload) => void | Promise<void>;
  onOptimisticOps: (u: (prev: RemoteWorkspaceOperationsSlice) => RemoteWorkspaceOperationsSlice) => void;
}) {
  const [view, setView] = useState<'mesa' | 'config'>('mesa');
  const [zoneName, setZoneName] = useState('');
  const [zoneAddr, setZoneAddr] = useState(1);
  const [zoneProfile, setZoneProfile] = useState<DmxFixtureProfile>('rgbw-4ch');
  const dmx = operations.dmxConfig;

  const updateDmx = (patch: Partial<DmxLightingConfig>) => {
    onOptimisticOps((prev) => ({ ...prev, dmxConfig: { ...prev.dmxConfig, ...patch } }));
    void onSendCommand({ action: 'DMX_UPDATE_CONFIG', patch });
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-2 p-3">
      <div className="grid shrink-0 grid-cols-2 gap-1 rounded-xl border border-studio-border bg-studio-surface p-1">
        <button
          type="button"
          onClick={() => setView('mesa')}
          className={`h-9 rounded-lg text-xs font-semibold ${
            view === 'mesa' ? 'bg-blue-600 text-white' : 'text-studio-muted'
          }`}
        >
          Mesa Ao Vivo
        </button>
        <button
          type="button"
          onClick={() => setView('config')}
          className={`h-9 rounded-lg text-xs font-semibold ${
            view === 'config' ? 'bg-blue-600 text-white' : 'text-studio-muted'
          }`}
        >
          Zonas & Driver
        </button>
      </div>

      {view === 'mesa' ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <RemoteDmxTab snapshot={snapshot} onSendCommand={onSendCommand} />
        </div>
      ) : (
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pb-6">
          <div className="space-y-2 rounded-2xl border border-studio-border bg-studio-surface p-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold">
              <Lightbulb className="h-4 w-4 text-amber-500" /> Driver DMX no PC
            </span>
            <select
              value={dmx.driverMode}
              onChange={(e) => updateDmx({ driverMode: e.target.value as DmxDriverMode })}
              className="h-10 w-full rounded-xl border border-studio-border bg-studio-bg px-3 text-sm"
            >
              <option value="simulation">Simulação</option>
              <option value="open-dmx-ftdi">Open DMX USB (FTDI)</option>
              <option value="enttec-pro">ENTTEC DMX USB Pro</option>
            </select>
          </div>

          <div className="space-y-2 rounded-2xl border border-studio-border bg-studio-surface p-3">
            <span className="text-xs font-bold">Adicionar refletor / zona</span>
            <input
              value={zoneName}
              onChange={(e) => setZoneName(e.target.value)}
              placeholder="Nome (ex: Par LED Altar 1)"
              className="h-10 w-full rounded-xl border border-studio-border bg-studio-bg px-3 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={1}
                max={
                  zoneProfile === 'rgb-3ch'
                    ? 510
                    : zoneProfile === 'rgbw-4ch'
                      ? 509
                      : zoneProfile === 'dimmer-rgbw-5ch'
                        ? 508
                        : 506
                }
                value={zoneAddr}
                onChange={(e) => setZoneAddr(Number(e.target.value) || 1)}
                placeholder="Endereço"
                className="h-10 rounded-xl border border-studio-border bg-studio-bg px-3 text-sm"
              />
              <select
                value={zoneProfile}
                onChange={(e) => setZoneProfile(e.target.value as DmxFixtureProfile)}
                className="h-10 rounded-xl border border-studio-border bg-studio-bg px-2 text-xs"
              >
                <option value="rgb-3ch">RGB 3ch</option>
                <option value="rgbw-4ch">RGBW 4ch</option>
                <option value="dimmer-rgbw-5ch">D+RGBW 5ch</option>
                <option value="dimmer-rgb-00-strobe-7ch">D+RGB+00+Strobe 7ch</option>
                <option value="par-7ch">PAR 7ch</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!zoneName.trim()) return;
                const chCount =
                  zoneProfile === 'rgb-3ch'
                    ? 3
                    : zoneProfile === 'rgbw-4ch'
                      ? 4
                      : zoneProfile === 'dimmer-rgbw-5ch'
                        ? 5
                        : 7;
                const zone: DmxZone = {
                  id: makeId('zone'),
                  name: zoneName.trim(),
                  startAddress: Math.max(1, Math.min(513 - chCount, Math.round(zoneAddr || 1))),
                  profile: zoneProfile,
                  enabled: true,
                };
                updateDmx({
                  zones: [...dmx.zones, zone],
                  liveValues: {
                    ...dmx.liveValues,
                    [zone.id]: { dimmer: 220, r: 255, g: 200, b: 120, w: 150, strobe: 0 },
                  },
                });
                setZoneName('');
                setZoneAddr((prev) => Math.min(512, prev + chCount));
              }}
              className="h-10 w-full rounded-xl bg-blue-600 text-xs font-semibold text-white"
            >
              Adicionar zona
            </button>
          </div>

          {dmx.zones.map((z) => (
            <div
              key={z.id}
              className="flex items-center justify-between rounded-xl border border-studio-border bg-studio-surface p-3"
            >
              <div>
                <div className="text-sm font-semibold">{z.name}</div>
                <div className="text-xs text-studio-muted">
                  Canal {z.startAddress} · {z.profile}
                </div>
              </div>
              <button
                type="button"
                onClick={() => updateDmx({ zones: dmx.zones.filter((x) => x.id !== z.id) })}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-500/30 text-rose-500"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────── 9. CONFIGURAÇÕES ─────────────────────────── */
export function MobileSettingsModule({
  settings,
  theme,
  onToggleTheme,
  onSendCommand,
  onOptimisticSettings,
}: {
  settings: RemoteWorkspaceSettingsSlice;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onSendCommand: (cmd: RemoteCommandPayload) => void | Promise<void>;
  onOptimisticSettings: (u: (prev: RemoteWorkspaceSettingsSlice) => RemoteWorkspaceSettingsSlice) => void;
}) {
  const [churchName, setChurchName] = useState(settings.projectionSettings.churchName || '');
  const [rtmpUrl, setRtmpUrl] = useState(settings.instagramLiveConfig?.rtmpUrl || '');
  const [streamKey, setStreamKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [savedTag, setSavedTag] = useState<string | null>(null);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto p-3 pb-8">
      <div className="space-y-2 rounded-2xl border border-studio-border bg-studio-surface p-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold">
          <Settings className="h-4 w-4 text-blue-500" /> Identidade da Igreja no PC
        </span>
        <input
          value={churchName}
          onChange={(e) => setChurchName(e.target.value)}
          placeholder="Nome da igreja"
          className="h-10 w-full rounded-xl border border-studio-border bg-studio-bg px-3 text-sm"
        />
        <button
          type="button"
          onClick={() => {
            onOptimisticSettings((prev) => ({
              ...prev,
              projectionSettings: { ...prev.projectionSettings, churchName },
            }));
            void onSendCommand({ action: 'UPDATE_FULL_SETTINGS', patch: { churchName } });
            setSavedTag('church');
            window.setTimeout(() => setSavedTag(null), 1500);
          }}
          className="h-10 w-full rounded-xl bg-blue-600 text-xs font-semibold text-white"
        >
          {savedTag === 'church' ? 'Salvo no PC!' : 'Salvar nome da igreja'}
        </button>
      </div>

      <div className="flex items-center justify-between rounded-2xl border border-studio-border bg-studio-surface p-3">
        <div>
          <div className="text-sm font-semibold">Modo do Operador no PC</div>
          <div className="text-xs text-studio-muted">
            Atual: {settings.isBasicMode ? 'Básico' : 'Avançado'}
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            const next = !settings.isBasicMode;
            onOptimisticSettings((prev) => ({ ...prev, isBasicMode: next }));
            void onSendCommand({ action: 'TOGGLE_BASIC_MODE', isBasicMode: next });
          }}
          className="h-9 rounded-xl border border-studio-border bg-studio-bg px-3 text-xs font-semibold"
        >
          Alternar
        </button>
      </div>

      <div className="space-y-2 rounded-2xl border border-studio-border bg-studio-surface p-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold">
          <Radio className="h-4 w-4 text-pink-500" /> Live Instagram (RTMPS no PC)
        </span>
        <input
          value={rtmpUrl}
          onChange={(e) => setRtmpUrl(e.target.value)}
          placeholder="rtmps://live-upload.instagram.com:443/rtmp/"
          className="h-10 w-full rounded-xl border border-studio-border bg-studio-bg px-3 font-mono text-xs"
        />
        <div className="relative">
          <input
            type={showKey ? 'text' : 'password'}
            value={streamKey}
            onChange={(e) => setStreamKey(e.target.value)}
            placeholder={
              settings.instagramLiveConfig?.hasStreamKey
                ? `Chave atual (••••${settings.instagramLiveConfig.streamKeyLast4})`
                : 'Nova chave do Instagram'
            }
            className="h-10 w-full rounded-xl border border-studio-border bg-studio-bg pl-3 pr-10 font-mono text-xs"
          />
          <button
            type="button"
            onClick={() => setShowKey((v) => !v)}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-studio-muted"
          >
            {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        <button
          type="button"
          onClick={() => {
            const patch: { rtmpUrl?: string; streamKey?: string } = {};
            if (rtmpUrl.trim()) patch.rtmpUrl = rtmpUrl.trim();
            if (streamKey.trim()) patch.streamKey = streamKey.trim();
            void onSendCommand({ action: 'IG_LIVE_UPDATE_CONFIG', patch });
            setStreamKey('');
            setSavedTag('rtmp');
            window.setTimeout(() => setSavedTag(null), 1500);
          }}
          className="h-10 w-full rounded-xl bg-pink-600 text-xs font-semibold text-white"
        >
          {savedTag === 'rtmp' ? 'Atualizado no PC!' : 'Salvar RTMPS no PC'}
        </button>
      </div>

      <div className="flex items-center justify-between rounded-2xl border border-studio-border bg-studio-surface p-3">
        <div>
          <div className="text-sm font-semibold">Aparência neste celular</div>
          <div className="text-xs text-studio-muted">
            {theme === 'dark' ? 'Tema escuro ativo' : 'Tema claro ativo'}
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          className="flex h-10 items-center gap-1.5 rounded-xl border border-studio-border bg-studio-bg px-3 text-xs font-semibold"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-blue-600" />}
          {theme === 'dark' ? 'Claro' : 'Escuro'}
        </button>
      </div>
    </div>
  );
}
