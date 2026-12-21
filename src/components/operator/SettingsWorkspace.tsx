import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Blocks,
  BookOpen,
  Check,
  Church,
  Copy,
  DatabaseBackup,
  Film,
  FolderArchive,
  HardDrive,
  Image as ImageIcon,
  Instagram,
  Keyboard,
  Lightbulb,
  Music,
  Palette,
  Power,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Upload,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import type { UiPreferences } from '../../hooks/useUiPreferences';
import type { BasicModeConfig } from '../../lib/basicModeConfig';
import type {
  ModuleStartupMode,
  OptionalModuleId,
  OptionalModulesEnabled,
  OptionalModulesPrefs,
} from '../../lib/modulePrefs';
import type { DesktopUpdateState } from '../../types/desktop';
import type { EmetAuthorizedDevice, EmetPairRequest } from '../../types/worship';
import { BasicModeSettingsPanel } from './BasicModeSettingsPanel';
import {
  AppearanceSettingsPanel,
  EmetSettingsPanel,
  RemoteDevicesSettingsPanel,
  ShortcutsSettingsPanel,
  SystemStorageSettingsPanel,
} from './SettingsSubPanels';
import {
  createBackupArchive,
  DEFAULT_BACKUP_SELECTION,
  estimateBackupSummary,
  formatBytes,
  inspectBackupFile,
  restoreBackupArchive,
  triggerBlobDownload,
  type BackupCategoryKey,
  type BackupCategorySelection,
  type BackupInventorySummary,
  type BackupProgress,
  type BackupRestoreMode,
  type InspectedBackupArchive,
  type LiveWorkspaceBackupSnapshot,
  type RestoredBackupResult,
} from '../../lib/backupArchive';

export interface IncomingBackupSseEvent {
  sessionId: string;
  mode: 'send' | 'receive';
  status: string;
  fileName?: string;
  fileSize?: number;
  downloadCount?: number;
  receivedBytes?: number;
  error?: string;
  eventSeq: number;
}

interface ActiveWifiSession {
  sessionId: string;
  hostToken: string;
  mode: 'send' | 'receive';
  code: string;
  expiresAt: number;
  fileName: string;
  lanUrls: string[];
  status: string;
  downloadCount: number;
  receivedBytes: number;
  fileSize: number;
}

interface SettingsWorkspaceProps {
  snapshot: LiveWorkspaceBackupSnapshot;
  onApplyRestoredBackup: (result: RestoredBackupResult) => void;
  onUpdateChurchInfo: (patch: {
    churchName?: string;
    churchSubtitle?: string;
    showChurchNameWithLogo?: boolean;
  }) => void;
  lastBackupEvent: IncomingBackupSseEvent | null;
  basicModeConfig: BasicModeConfig;
  isBasicMode: boolean;
  onUpdateBasicModeConfig: (next: BasicModeConfig) => void;
  onSwitchToBasicMode: () => void;
  onSwitchToAdvancedMode?: () => void;
  uiPrefs: UiPreferences;
  isFullscreen: boolean;
  onUpdateUiPrefs: (patch: Partial<UiPreferences>) => void;
  onResetLayout: () => void;
  onToggleFullscreen: () => void;
  emetPendingRequests: EmetPairRequest[];
  emetAuthorizedClients: EmetAuthorizedDevice[];
  onAuthorizeEmet: (requestId: string, approved: boolean) => Promise<void>;
  onRevokeEmet: (clientId: string) => Promise<void>;
  onOpenRemoteModal: () => void;
  desktopUpdateState: DesktopUpdateState | null;
  onDesktopUpdateState: (state: DesktopUpdateState) => void;
  modulesEnabled: OptionalModulesEnabled;
  modulesPrefs: OptionalModulesPrefs;
  onToggleModuleEnabled: (id: OptionalModuleId, enabled: boolean) => void;
  onChangeModuleStartupMode: (id: OptionalModuleId, mode: ModuleStartupMode) => void;
  onOpenModuleTab?: (id: OptionalModuleId) => void;
  canOpenModuleTab?: Partial<Record<OptionalModuleId, boolean>>;
  studioCounts?: { arts: number; playlists: number };
  initialSection?: SettingsSection;
  onOpenOnboarding?: () => void;
  onOpenWhatsNew?: () => void;
}

export type SettingsSection =
  | 'church'
  | 'appearance'
  | 'basic-mode'
  | 'modules'
  | 'emet'
  | 'shortcuts'
  | 'remote'
  | 'backup'
  | 'system';
type WifiMode = 'send' | 'receive';

const CATEGORY_META: Array<{
  key: BackupCategoryKey;
  label: string;
  description: string;
  icon: typeof Music;
}> = [
  {
    key: 'core',
    label: 'Músicas, cultos, avisos, PIX e Emet PC',
    description: 'Letras, setlists, avisos, PIX, esboços, séries, agenda, caderno de estudo e Modo Básico',
    icon: Music,
  },
  {
    key: 'escalas',
    label: 'Equipe e escalas de mídia',
    description: 'Cadastro de voluntários e escalas salvas',
    icon: Users,
  },
  {
    key: 'dmx',
    label: 'Iluminação DMX',
    description: 'Patch, cenas, calibrações, chases, cores rápidas e mapeamentos MIDI',
    icon: Lightbulb,
  },
  {
    key: 'favorites',
    label: 'Favoritos',
    description: 'Músicas, temas, fundos, versículos e tipografias favoritadas',
    icon: Star,
  },
  {
    key: 'imagesAndDocs',
    label: 'Imagens, logo e decks PDF',
    description: 'Fundos de imagem, flyers da galeria, logo da igreja e slides de pregação',
    icon: ImageIcon,
  },
  {
    key: 'videos',
    label: 'Vídeos pesados',
    description: 'Vídeos de fundo em loop e vídeos da galeria de apresentação',
    icon: Film,
  },
];

function formatCountdown(msLeft: number): string {
  const totalSec = Math.max(0, Math.floor(msLeft / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function SettingsWorkspace({
  snapshot,
  onApplyRestoredBackup,
  onUpdateChurchInfo,
  lastBackupEvent,
  basicModeConfig,
  isBasicMode,
  onUpdateBasicModeConfig,
  onSwitchToBasicMode,
  onSwitchToAdvancedMode,
  uiPrefs,
  isFullscreen,
  onUpdateUiPrefs,
  onResetLayout,
  onToggleFullscreen,
  emetPendingRequests,
  emetAuthorizedClients,
  onAuthorizeEmet,
  onRevokeEmet,
  onOpenRemoteModal,
  desktopUpdateState,
  onDesktopUpdateState,
  modulesEnabled,
  modulesPrefs,
  onToggleModuleEnabled,
  onChangeModuleStartupMode,
  onOpenModuleTab,
  canOpenModuleTab,
  studioCounts = { arts: 0, playlists: 0 },
  initialSection = 'backup',
  onOpenOnboarding,
  onOpenWhatsNew,
}: SettingsWorkspaceProps) {
  const [section, setSection] = useState<SettingsSection>(initialSection);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);
  const [selection, setSelection] = useState<BackupCategorySelection>(DEFAULT_BACKUP_SELECTION);
  const [summary, setSummary] = useState<BackupInventorySummary | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(true);

  const [progress, setProgress] = useState<BackupProgress | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // Restore review state
  const [inspected, setInspected] = useState<InspectedBackupArchive | null>(null);
  const [restoreMode, setRestoreMode] = useState<BackupRestoreMode>('merge');
  const [preserveLocalDmxDriver, setPreserveLocalDmxDriver] = useState(true);
  const [preserveUnincludedVideos, setPreserveUnincludedVideos] = useState(true);
  const [confirmingReplace, setConfirmingReplace] = useState(false);
  const [restoring, setRestoring] = useState(false);

  // Wi-Fi transfer state
  const [wifiMode, setWifiMode] = useState<WifiMode>('send');
  const [wifiSession, setWifiSession] = useState<ActiveWifiSession | null>(null);
  const [selectedLanUrlIdx, setSelectedLanUrlIdx] = useState(0);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'url' | 'code' | null>(null);
  const [startingWifi, setStartingWifi] = useState(false);
  const [nowTick, setNowTick] = useState(Date.now());
  const downloadedReceivedRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Church info local form synced with props
  const [churchNameInput, setChurchNameInput] = useState(snapshot.churchSettings.churchName);
  const [churchSubtitleInput, setChurchSubtitleInput] = useState(
    snapshot.churchSettings.churchSubtitle
  );
  const [showNameWithLogo, setShowNameWithLogo] = useState(
    snapshot.churchSettings.showChurchNameWithLogo
  );
  const [churchSaved, setChurchSaved] = useState(false);

  useEffect(() => {
    setChurchNameInput(snapshot.churchSettings.churchName);
    setChurchSubtitleInput(snapshot.churchSettings.churchSubtitle);
    setShowNameWithLogo(snapshot.churchSettings.showChurchNameWithLogo);
  }, [
    snapshot.churchSettings.churchName,
    snapshot.churchSettings.churchSubtitle,
    snapshot.churchSettings.showChurchNameWithLogo,
  ]);

  const refreshSummary = useCallback(async () => {
    setLoadingSummary(true);
    try {
      const next = await estimateBackupSummary(snapshot);
      setSummary(next);
    } finally {
      setLoadingSummary(false);
    }
  }, [snapshot]);

  useEffect(() => {
    void refreshSummary();
  }, [refreshSummary]);

  // Countdown tick while a Wi-Fi session is active
  useEffect(() => {
    if (!wifiSession) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowTick(now);
      if (now >= wifiSession.expiresAt) {
        setWifiSession(null);
        setQrDataUrl(null);
        setFeedback({
          kind: 'error',
          text: 'O link de transferência Wi-Fi expirou. Gere um novo quando precisar.',
        });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [wifiSession]);

  // Generate QR code for currently selected LAN URL
  const activeShareUrl = useMemo(() => {
    if (!wifiSession) return '';
    if (wifiSession.lanUrls.length > 0) {
      return wifiSession.lanUrls[selectedLanUrlIdx] ?? wifiSession.lanUrls[0];
    }
    return `${window.location.origin}/backup-transfer/${wifiSession.sessionId}`;
  }, [wifiSession, selectedLanUrlIdx]);

  useEffect(() => {
    if (!activeShareUrl) {
      setQrDataUrl(null);
      return;
    }
    let cancelled = false;
    void QRCode.toDataURL(activeShareUrl, {
      margin: 1,
      width: 180,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [activeShareUrl]);

  const handleLoadBackupBlob = useCallback(async (blob: Blob, fileName: string) => {
    setFeedback(null);
    setConfirmingReplace(false);
    setProgress({
      stage: 'reading',
      label: 'Analisando conteúdo do backup...',
      current: 0,
      total: 1,
      percent: 25,
    });
    try {
      const result = await inspectBackupFile(blob, fileName);
      setInspected(result);
      setRestoreMode('merge');
      setProgress(null);
    } catch (err) {
      setProgress(null);
      setFeedback({
        kind: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Não foi possível ler o arquivo de backup selecionado.',
      });
    }
  }, []);

  // React to SSE events for active Wi-Fi transfer session
  useEffect(() => {
    if (!lastBackupEvent || !wifiSession) return;
    if (lastBackupEvent.sessionId !== wifiSession.sessionId) return;

    setWifiSession((prev) =>
      prev && prev.sessionId === lastBackupEvent.sessionId
        ? {
            ...prev,
            status: lastBackupEvent.status,
            downloadCount: lastBackupEvent.downloadCount ?? prev.downloadCount,
            receivedBytes: lastBackupEvent.receivedBytes ?? prev.receivedBytes,
            fileSize: lastBackupEvent.fileSize ?? prev.fileSize,
            fileName: lastBackupEvent.fileName ?? prev.fileName,
          }
        : prev
    );

    if (
      lastBackupEvent.status === 'ready' &&
      wifiSession.mode === 'receive' &&
      downloadedReceivedRef.current !== lastBackupEvent.sessionId
    ) {
      downloadedReceivedRef.current = lastBackupEvent.sessionId;
      const sid = wifiSession.sessionId;
      const token = wifiSession.hostToken;
      const fileName = lastBackupEvent.fileName || 'backup-recebido.lumina.zip';
      setProgress({
        stage: 'downloading',
        label: 'Recebimento concluído! Abrindo resumo para restaurar...',
        current: 1,
        total: 1,
        percent: 70,
      });
      void fetch(`/api/backup/session/${encodeURIComponent(sid)}/download?hostToken=${encodeURIComponent(token)}`)
        .then(async (resp) => {
          if (!resp.ok) throw new Error('Falha ao carregar o arquivo recebido.');
          const blob = await resp.blob();
          await handleLoadBackupBlob(blob, fileName);
          // Cleanup temp file on server right after pulling into memory
          void fetch(`/api/backup/session/${encodeURIComponent(sid)}`, {
            method: 'DELETE',
            headers: { 'X-Host-Token': token },
          }).catch(() => {});
          setWifiSession(null);
        })
        .catch((err) => {
          setProgress(null);
          setFeedback({
            kind: 'error',
            text: err instanceof Error ? err.message : 'Erro ao abrir backup recebido.',
          });
        });
    } else if (lastBackupEvent.status === 'locked') {
      setWifiSession(null);
      setFeedback({
        kind: 'error',
        text: 'Sessão encerrada após várias tentativas incorretas de código.',
      });
    } else if (lastBackupEvent.status === 'expired') {
      setWifiSession(null);
    }
  }, [lastBackupEvent, wifiSession, handleLoadBackupBlob]);

  const categorySizes: Record<BackupCategoryKey, number> = useMemo(() => {
    if (!summary) {
      return {
        core: 0,
        escalas: 0,
        dmx: 0,
        favorites: 0,
        imagesAndDocs: 0,
        videos: 0,
      };
    }
    return {
      core: summary.sizes.coreBytes,
      escalas: summary.sizes.escalasBytes,
      dmx: summary.sizes.dmxBytes,
      favorites: summary.sizes.favoritesBytes,
      imagesAndDocs: summary.sizes.imagesAndDocsBytes,
      videos: summary.sizes.videosBytes,
    };
  }, [summary]);

  const totalSelectedBytes = useMemo(() => {
    return (Object.keys(selection) as BackupCategoryKey[]).reduce(
      (acc, key) => acc + (selection[key] ? categorySizes[key] : 0),
      0
    );
  }, [selection, categorySizes]);

  const hasAnySelected = Object.values(selection).some(Boolean);

  const toggleCategory = (key: BackupCategoryKey) => {
    setSelection((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleExportDownload = async () => {
    if (!hasAnySelected) return;
    setFeedback(null);
    try {
      const { blob, fileName, manifest } = await createBackupArchive(
        snapshot,
        selection,
        setProgress
      );
      triggerBlobDownload(blob, fileName);
      setFeedback({
        kind: 'success',
        text: `Backup salvo: ${fileName} (${formatBytes(manifest.sizes.totalBytes)}).`,
      });
      window.setTimeout(() => setProgress(null), 1500);
    } catch (err) {
      setProgress(null);
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Erro ao gerar o arquivo de backup.',
      });
    }
  };

  const handleCancelWifiSession = async () => {
    if (!wifiSession) return;
    const { sessionId, hostToken } = wifiSession;
    setWifiSession(null);
    setQrDataUrl(null);
    setProgress(null);
    downloadedReceivedRef.current = null;
    try {
      await fetch(`/api/backup/session/${encodeURIComponent(sessionId)}`, {
        method: 'DELETE',
        headers: { 'X-Host-Token': hostToken },
      });
    } catch {
      // ignore
    }
  };

  const handleStartWifiSend = async () => {
    if (!hasAnySelected) return;
    setFeedback(null);
    setStartingWifi(true);
    try {
      if (wifiSession) await handleCancelWifiSession();
      const { blob, fileName } = await createBackupArchive(snapshot, selection, setProgress);
      const sessionResp = await fetch('/api/backup/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'send', fileName }),
      });
      if (!sessionResp.ok) {
        throw new Error('Não foi possível abrir o link na rede local.');
      }
      const created = (await sessionResp.json()) as {
        sessionId: string;
        hostToken: string;
        code: string;
        expiresAt: number;
        fileName: string;
        lanUrls: string[];
      };

      setProgress({
        stage: 'uploading',
        label: 'Preparando arquivo para envio na rede Wi-Fi...',
        current: 0,
        total: blob.size,
        percent: 5,
      });

      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open(
          'POST',
          `/api/backup/session/${encodeURIComponent(created.sessionId)}/upload?hostToken=${encodeURIComponent(
            created.hostToken
          )}&fileName=${encodeURIComponent(fileName)}`
        );
        xhr.setRequestHeader('Content-Type', 'application/octet-stream');
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable && ev.total > 0) {
            const pct = Math.round((ev.loaded / ev.total) * 100);
            setProgress({
              stage: 'uploading',
              label: `Preparando compartilhamento: ${pct}%`,
              current: ev.loaded,
              total: ev.total,
              percent: pct,
            });
          }
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) resolve();
          else reject(new Error('Falha ao preparar o arquivo para a rede Wi-Fi.'));
        };
        xhr.onerror = () => reject(new Error('Erro de rede ao preparar transferência.'));
        xhr.send(blob);
      });

      setSelectedLanUrlIdx(0);
      setWifiSession({
        sessionId: created.sessionId,
        hostToken: created.hostToken,
        mode: 'send',
        code: created.code,
        expiresAt: created.expiresAt,
        fileName: created.fileName,
        lanUrls: created.lanUrls,
        status: 'ready',
        downloadCount: 0,
        receivedBytes: blob.size,
        fileSize: blob.size,
      });
      setProgress(null);
    } catch (err) {
      setProgress(null);
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Erro ao iniciar envio pela rede Wi-Fi.',
      });
    } finally {
      setStartingWifi(false);
    }
  };

  const handleStartWifiReceive = async () => {
    setFeedback(null);
    setStartingWifi(true);
    downloadedReceivedRef.current = null;
    try {
      if (wifiSession) await handleCancelWifiSession();
      const sessionResp = await fetch('/api/backup/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'receive' }),
      });
      if (!sessionResp.ok) {
        throw new Error('Não foi possível ativar o modo receptor na rede local.');
      }
      const created = (await sessionResp.json()) as {
        sessionId: string;
        hostToken: string;
        code: string;
        expiresAt: number;
        fileName: string;
        lanUrls: string[];
      };
      setSelectedLanUrlIdx(0);
      setWifiSession({
        sessionId: created.sessionId,
        hostToken: created.hostToken,
        mode: 'receive',
        code: created.code,
        expiresAt: created.expiresAt,
        fileName: created.fileName,
        lanUrls: created.lanUrls,
        status: 'waiting_upload',
        downloadCount: 0,
        receivedBytes: 0,
        fileSize: 0,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Erro ao ativar recebimento pela rede Wi-Fi.',
      });
    } finally {
      setStartingWifi(false);
    }
  };

  const handleCopy = (value: string, key: 'url' | 'code') => {
    void navigator.clipboard.writeText(value);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleExecuteRestore = async () => {
    if (!inspected) return;
    if (restoreMode === 'replace' && !confirmingReplace) {
      setConfirmingReplace(true);
      return;
    }
    setRestoring(true);
    setFeedback(null);
    try {
      const result = await restoreBackupArchive(
        inspected,
        snapshot,
        {
          mode: restoreMode,
          preserveLocalDmxDriver,
          preserveUnincludedVideos,
        },
        setProgress
      );
      onApplyRestoredBackup(result);
      setInspected(null);
      setConfirmingReplace(false);
      setFeedback({ kind: 'success', text: result.summaryText });
      window.setTimeout(() => setProgress(null), 1500);
    } catch (err) {
      setProgress(null);
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Falha ao restaurar o backup.',
      });
    } finally {
      setRestoring(false);
    }
  };

  const handleSaveChurchInfo = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateChurchInfo({
      churchName: churchNameInput.trim() || 'Lumina Worship',
      churchSubtitle: churchSubtitleInput.trim() || 'BEM-VINDOS',
      showChurchNameWithLogo: showNameWithLogo,
    });
    setChurchSaved(true);
    window.setTimeout(() => setChurchSaved(false), 2000);
  };

  const categoryDetailLabel = (key: BackupCategoryKey): string => {
    if (!summary) return 'Calculando...';
    const c = summary.counts;
    switch (key) {
      case 'core':
        return `${c.songs} músicas · ${c.services} cultos · ${c.notices} avisos · ${c.emetOutlines} esboços`;
      case 'escalas':
        return `${c.teamMembers} voluntários · ${c.scheduleRosters} escalas`;
      case 'dmx':
        return `${c.dmxZones} refletores · ${c.dmxScenes} cenas`;
      case 'favorites':
        return `${c.favoritesTotal} itens favoritados`;
      case 'imagesAndDocs': {
        const imgs = c.customBgImages + c.presentationImages;
        const extra = c.hasLogo ? ' · logo' : '';
        return `${imgs} imagens · ${c.sermonDecks} decks PDF (${c.sermonSlides} slides)${extra}`;
      }
      case 'videos':
        return `${c.customBgVideos + c.presentationVideos} vídeos`;
    }
  };

  const busy = Boolean(progress && progress.stage !== 'done') || startingWifi || restoring;

  const hasUpdateReady =
    desktopUpdateState?.status === 'available' || desktopUpdateState?.status === 'downloaded';

  const navGroups: Array<{
    label: string;
    items: Array<{
      id: SettingsSection;
      label: string;
      icon: typeof DatabaseBackup;
      badgeCount?: number;
      showDot?: boolean;
    }>;
  }> = [
    {
      label: 'Igreja e Interface',
      items: [
        { id: 'church', label: 'Geral e igreja', icon: Church },
        { id: 'appearance', label: 'Aparência', icon: Palette },
        { id: 'basic-mode', label: 'Modo Básico', icon: SlidersHorizontal },
        { id: 'modules', label: 'Módulos', icon: Blocks },
      ],
    },
    {
      label: 'Estudo e Operação',
      items: [
        { id: 'emet', label: 'Emet PC e Bíblia', icon: BookOpen },
        { id: 'shortcuts', label: 'Atalhos e guia rápido', icon: Keyboard },
      ],
    },
    {
      label: 'Segurança e Dados',
      items: [
        {
          id: 'remote',
          label: 'Dispositivos remotos',
          icon: ShieldCheck,
          badgeCount: emetPendingRequests.length,
        },
        { id: 'backup', label: 'Backup e transferência', icon: DatabaseBackup },
        {
          id: 'system',
          label: 'Sistema e armazenamento',
          icon: HardDrive,
          showDot: hasUpdateReady,
        },
      ],
    },
  ];

  return (
    <div className="flex h-full min-h-0 flex-1 overflow-hidden bg-studio-bg">
      {/* Internal Grouped Category Sidebar */}
      <aside className="flex w-60 shrink-0 flex-col border-r border-studio-border bg-studio-rail p-4">
        <div className="mb-4 px-2">
          <h2 className="text-sm font-semibold text-studio-text">Configurações</h2>
          <p className="mt-0.5 text-xs text-studio-muted">Preferências e manutenção</p>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto">
          {navGroups.map((group) => (
            <div key={group.label} className="space-y-1">
              <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-studio-subtle">
                {group.label}
              </div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSection(item.id)}
                    className={`flex h-9 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-left text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-studio-elevated text-blue-700 dark:text-blue-300'
                        : 'text-studio-body hover:bg-studio-hover hover:text-studio-text'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badgeCount && item.badgeCount > 0 ? (
                      <span className="font-mono text-[11px] font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                        {item.badgeCount}
                      </span>
                    ) : item.showDot ? (
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500"
                        title="Atualização disponível"
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="mt-3 border-t border-studio-border-subtle pt-3 px-2">
          <p className="text-[11px] leading-relaxed text-studio-subtle">
            Preferências de aparência e leitura são salvas neste computador.
          </p>
        </div>
      </aside>

      {/* Main Settings Content Viewport */}
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6 lg:px-10">
        <div className="mx-auto max-w-4xl space-y-6">
          {section === 'backup' && (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-studio-border pb-4">
                <div>
                  <h1 className="text-lg font-semibold text-studio-text">
                    Backup e transferência entre computadores
                  </h1>
                  <p className="mt-1 text-xs text-studio-muted">
                    Leve músicas, cultos, avisos, PIX, escalas, iluminação DMX e mídias em um único pacote ou direto pela rede Wi-Fi local, sem pendrive.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void refreshSummary()}
                  disabled={loadingSummary}
                  className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-surface px-3 text-xs font-medium text-studio-body transition-colors hover:bg-studio-elevated hover:text-studio-text disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingSummary ? 'animate-spin' : ''}`} />
                  Recalcular
                </button>
              </div>

              {/* Global Feedback Banner */}
              {feedback && (
                <div
                  className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
                    feedback.kind === 'success'
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
                      : 'border-rose-500/40 bg-rose-500/10 text-rose-900 dark:text-rose-200'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {feedback.kind === 'success' ? (
                      <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                    )}
                    <span>{feedback.text}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFeedback(null)}
                    aria-label="Fechar aviso"
                    className="rounded p-1 hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* Live Progress Bar */}
              {progress && (
                <div className="rounded-xl border border-blue-500/40 bg-blue-500/10 p-4 space-y-2">
                  <div className="flex items-center justify-between gap-3 text-xs font-medium text-studio-text">
                    <span className="truncate">{progress.label}</span>
                    <span className="font-mono tabular-nums text-blue-700 dark:text-blue-300">
                      {progress.percent}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-studio-bg">
                    <div
                      className="h-full bg-blue-600 transition-[width] duration-150"
                      style={{ width: `${Math.max(2, progress.percent)}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Restore Review Panel (shown when file selected or received over Wi-Fi) */}
              {inspected && (
                <section className="rounded-xl border border-blue-500/50 bg-studio-surface p-5 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-studio-border-subtle pb-4">
                    <div>
                      <h2 className="text-sm font-semibold text-studio-text">
                        Revisar backup antes de restaurar
                      </h2>
                      <p className="mt-0.5 text-xs text-studio-muted">
                        <span>{inspected.fileName}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono tabular-nums">
                          {formatBytes(inspected.fileSize)}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>
                          {new Date(inspected.manifest.createdAt).toLocaleString('pt-BR')}
                        </span>
                        {inspected.sourceKind === 'legacy-json' && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span>Formato antigo JSON</span>
                          </>
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={restoring}
                      onClick={() => {
                        setInspected(null);
                        setConfirmingReplace(false);
                      }}
                      className="flex h-8 items-center gap-1 rounded-lg border border-studio-border bg-studio-bg px-2.5 text-xs text-studio-muted hover:text-studio-text disabled:opacity-50"
                    >
                      <X className="h-3.5 w-3.5" />
                      Cancelar
                    </button>
                  </div>

                  {/* Compact summary grid */}
                  <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                    <div className="border-b border-studio-border-subtle pb-2">
                      <div className="text-studio-muted">Músicas</div>
                      <div className="mt-0.5 font-mono text-base font-semibold text-studio-text tabular-nums">
                        {inspected.manifest.counts.songs}
                      </div>
                    </div>
                    <div className="border-b border-studio-border-subtle pb-2">
                      <div className="text-studio-muted">Cultos e avisos</div>
                      <div className="mt-0.5 font-mono text-base font-semibold text-studio-text tabular-nums">
                        {inspected.manifest.counts.services} / {inspected.manifest.counts.notices}
                      </div>
                    </div>
                    <div className="border-b border-studio-border-subtle pb-2">
                      <div className="text-studio-muted">DMX e escalas</div>
                      <div className="mt-0.5 font-mono text-base font-semibold text-studio-text tabular-nums">
                        {inspected.manifest.counts.dmxScenes} / {inspected.manifest.counts.scheduleRosters}
                      </div>
                    </div>
                    <div className="border-b border-studio-border-subtle pb-2">
                      <div className="text-studio-muted">Mídias no pacote</div>
                      <div className="mt-0.5 font-mono text-base font-semibold text-studio-text tabular-nums">
                        {inspected.manifest.media.length}{' '}
                        <span className="text-[11px] font-normal text-studio-muted">
                          ({formatBytes(
                            inspected.manifest.sizes.imagesAndDocsBytes +
                              inspected.manifest.sizes.videosBytes
                          )})
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Merge vs Replace choice */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                        restoreMode === 'merge'
                          ? 'border-blue-500 bg-studio-elevated'
                          : 'border-studio-border bg-studio-bg hover:bg-studio-panel'
                      }`}
                    >
                      <input
                        type="radio"
                        name="restore-mode"
                        checked={restoreMode === 'merge'}
                        onChange={() => {
                          setRestoreMode('merge');
                          setConfirmingReplace(false);
                        }}
                        className="mt-0.5 accent-blue-600"
                      />
                      <div>
                        <div className="text-xs font-semibold text-studio-text">
                          Mesclar com os dados atuais
                        </div>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-studio-muted">
                          Adiciona músicas, escalas, cenas e mídias novas sem apagar o que já existe neste computador.
                        </p>
                      </div>
                    </label>

                    <label
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                        restoreMode === 'replace'
                          ? 'border-amber-500 bg-studio-elevated'
                          : 'border-studio-border bg-studio-bg hover:bg-studio-panel'
                      }`}
                    >
                      <input
                        type="radio"
                        name="restore-mode"
                        checked={restoreMode === 'replace'}
                        onChange={() => {
                          setRestoreMode('replace');
                          setConfirmingReplace(false);
                        }}
                        className="mt-0.5 accent-amber-500"
                      />
                      <div>
                        <div className="text-xs font-semibold text-studio-text">
                          Substituir tudo
                        </div>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-studio-muted">
                          Deixa este computador igual ao backup recebido nas categorias incluídas no pacote.
                        </p>
                      </div>
                    </label>
                  </div>

                  {/* Safety options */}
                  <div className="space-y-2 text-xs text-studio-body">
                    {inspected.manifest.categories.dmx && (
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          checked={preserveLocalDmxDriver}
                          onChange={(e) => setPreserveLocalDmxDriver(e.target.checked)}
                          className="h-4 w-4 rounded accent-blue-600"
                        />
                        <span>Manter configuração de driver USB-DMX deste computador</span>
                      </label>
                    )}
                    {restoreMode === 'replace' && !inspected.manifest.categories.videos && (
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          checked={preserveUnincludedVideos}
                          onChange={(e) => setPreserveUnincludedVideos(e.target.checked)}
                          className="h-4 w-4 rounded accent-blue-600"
                        />
                        <span>
                          Manter os vídeos já salvos neste computador (este backup não contém vídeos)
                        </span>
                      </label>
                    )}
                  </div>

                  {confirmingReplace && restoreMode === 'replace' && (
                    <div className="flex items-center gap-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />
                      <span>
                        Confirme para substituir os dados atuais deste computador pelo conteúdo do backup.
                      </span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-studio-border-subtle pt-4">
                    <button
                      type="button"
                      disabled={restoring}
                      onClick={() => {
                        setInspected(null);
                        setConfirmingReplace(false);
                      }}
                      className="h-9 rounded-lg border border-studio-border bg-studio-bg px-4 text-xs font-medium text-studio-body hover:bg-studio-elevated disabled:opacity-50"
                    >
                      Voltar
                    </button>
                    <button
                      type="button"
                      disabled={restoring}
                      onClick={() => void handleExecuteRestore()}
                      className={`flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold text-white transition-colors disabled:opacity-50 ${
                        restoreMode === 'replace' && confirmingReplace
                          ? 'bg-amber-600 hover:bg-amber-500'
                          : 'bg-blue-600 hover:bg-blue-500'
                      }`}
                    >
                      <Check className="h-4 w-4" />
                      {restoring
                        ? 'Restaurando...'
                        : restoreMode === 'replace' && confirmingReplace
                          ? 'Confirmar substituição'
                          : restoreMode === 'replace'
                            ? 'Substituir dados agora'
                            : 'Mesclar backup agora'}
                    </button>
                  </div>
                </section>
              )}

              {/* Content Selection Table */}
              <section className="rounded-xl border border-studio-border bg-studio-surface">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-studio-border-subtle px-5 py-4">
                  <div>
                    <h2 className="text-sm font-semibold text-studio-text">
                      O que incluir no backup
                    </h2>
                    <p className="mt-0.5 text-xs text-studio-muted">
                      Tudo vem marcado por padrão. Desmarque vídeos pesados se quiser um envio mais rápido.
                    </p>
                  </div>
                  {summary && summary.sizes.videosBytes > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setSelection((prev) => ({ ...prev, videos: !prev.videos }))
                      }
                      className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-bg px-3 text-xs font-medium text-studio-body transition-colors hover:bg-studio-elevated hover:text-studio-text"
                    >
                      <Film className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                      {selection.videos ? 'Desmarcar vídeos pesados' : 'Incluir vídeos'}
                    </button>
                  )}
                </div>

                <div className="divide-y divide-studio-border-subtle">
                  {CATEGORY_META.map((cat) => {
                    const Icon = cat.icon;
                    const checked = selection[cat.key];
                    const sizeBytes = categorySizes[cat.key];
                    return (
                      <label
                        key={cat.key}
                        className="flex cursor-pointer items-center justify-between gap-4 px-5 py-3 transition-colors hover:bg-studio-panel"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleCategory(cat.key)}
                            className="h-4 w-4 shrink-0 rounded accent-blue-600"
                          />
                          <Icon className="h-4 w-4 shrink-0 text-studio-muted" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-studio-text">
                              {cat.label}
                            </div>
                            <div className="truncate text-[11px] text-studio-muted">
                              {categoryDetailLabel(cat.key)}
                            </div>
                          </div>
                        </div>
                        <span className="shrink-0 font-mono text-xs text-studio-muted tabular-nums">
                          {loadingSummary ? '—' : formatBytes(sizeBytes)}
                        </span>
                      </label>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-studio-border-subtle bg-studio-panel px-5 py-3.5">
                  <div className="flex items-center gap-2 text-xs text-studio-muted">
                    <HardDrive className="h-4 w-4" />
                    <span>Tamanho estimado do pacote:</span>
                    <span className="font-mono font-semibold text-studio-text tabular-nums">
                      {loadingSummary ? '—' : formatBytes(totalSelectedBytes)}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={!hasAnySelected || busy}
                    onClick={() => void handleExportDownload()}
                    className="flex h-9 items-center gap-2 whitespace-nowrap rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-50"
                  >
                    <FolderArchive className="h-4 w-4" />
                    Gerar arquivo de backup
                  </button>
                </div>
              </section>

              {/* Two-column Transfer Methods: Wi-Fi Direct vs Restore File */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {/* Wi-Fi Local Transfer Card */}
                <section className="flex flex-col rounded-xl border border-studio-border bg-studio-surface p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Wifi className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                      <h2 className="text-sm font-semibold text-studio-text">
                        Transferir pela rede Wi-Fi
                      </h2>
                    </div>
                    <div className="flex items-center gap-0.5 rounded-lg border border-studio-border bg-studio-bg p-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (wifiSession && wifiSession.mode !== 'send') {
                            void handleCancelWifiSession();
                          }
                          setWifiMode('send');
                        }}
                        className={`h-7 rounded-md px-2.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                          wifiMode === 'send'
                            ? 'bg-studio-elevated text-studio-text'
                            : 'text-studio-muted hover:text-studio-text'
                        }`}
                      >
                        Enviar deste PC
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (wifiSession && wifiSession.mode !== 'receive') {
                            void handleCancelWifiSession();
                          }
                          setWifiMode('receive');
                        }}
                        className={`h-7 rounded-md px-2.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                          wifiMode === 'receive'
                            ? 'bg-studio-elevated text-studio-text'
                            : 'text-studio-muted hover:text-studio-text'
                        }`}
                      >
                        Receber neste PC
                      </button>
                    </div>
                  </div>

                  {!wifiSession ? (
                    <div className="flex flex-1 flex-col justify-between gap-4">
                      <p className="text-xs leading-relaxed text-studio-muted">
                        {wifiMode === 'send'
                          ? 'Gera um link temporário com código de 6 dígitos na rede local. No outro computador, basta abrir o link no navegador para baixar o backup completo.'
                          : 'Ativa um código de 6 dígitos neste computador. No outro computador, abra o link exibido e envie o arquivo .lumina.zip — a restauração abre aqui automaticamente.'}
                      </p>
                      <button
                        type="button"
                        disabled={busy || (wifiMode === 'send' && !hasAnySelected)}
                        onClick={() =>
                          void (wifiMode === 'send'
                            ? handleStartWifiSend()
                            : handleStartWifiReceive())
                        }
                        className="flex h-9 w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-studio-border bg-studio-elevated px-4 text-xs font-semibold text-studio-text transition-colors hover:bg-studio-hover disabled:opacity-50"
                      >
                        {wifiMode === 'send' ? (
                          <>
                            <ArrowUpFromLine className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                            {startingWifi ? 'Preparando link...' : 'Abrir link para envio na rede'}
                          </>
                        ) : (
                          <>
                            <ArrowDownToLine className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                            {startingWifi ? 'Ativando...' : 'Ativar recebimento nesta rede'}
                          </>
                        )}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center gap-4">
                        {qrDataUrl && (
                          <img
                            src={qrDataUrl}
                            alt="QR Code para abrir link de transferência na rede Wi-Fi"
                            className="h-28 w-28 shrink-0 rounded-lg border border-studio-border bg-white p-1"
                          />
                        )}
                        <div className="min-w-0 flex-1 space-y-2">
                          <div>
                            <div className="text-[11px] text-studio-muted">Código de 6 dígitos</div>
                            <div className="mt-0.5 flex items-center gap-2">
                              <span className="font-mono text-2xl font-bold tracking-[0.2em] text-studio-text tabular-nums">
                                {wifiSession.code}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopy(wifiSession.code, 'code')}
                                aria-label="Copiar código"
                                className="rounded p-1.5 text-studio-muted hover:bg-studio-elevated hover:text-studio-text"
                              >
                                {copiedKey === 'code' ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                          </div>
                          <div className="text-[11px] text-studio-muted font-mono tabular-nums">
                            Expira em {formatCountdown(wifiSession.expiresAt - nowTick)}
                            {wifiSession.mode === 'send' && wifiSession.downloadCount > 0
                              ? ` · ${wifiSession.downloadCount} download(s)`
                              : ''}
                            {wifiSession.mode === 'receive' && wifiSession.status === 'uploading'
                              ? ` · Recebendo ${formatBytes(wifiSession.receivedBytes)}`
                              : ''}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] text-studio-muted">
                          <span>Endereço na rede local</span>
                          {wifiSession.lanUrls.length > 1 && (
                            <select
                              value={selectedLanUrlIdx}
                              onChange={(e) => setSelectedLanUrlIdx(Number(e.target.value))}
                              className="rounded border border-studio-border bg-studio-bg px-1.5 py-0.5 text-[10px] text-studio-text"
                            >
                              {wifiSession.lanUrls.map((url, idx) => (
                                <option key={url} value={idx}>
                                  Rede {idx + 1}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            readOnly
                            value={activeShareUrl}
                            className="h-9 min-w-0 flex-1 rounded-lg border border-studio-border bg-studio-bg px-3 font-mono text-[11px] text-studio-body focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleCopy(activeShareUrl, 'url')}
                            className="flex h-9 shrink-0 items-center gap-1 rounded-lg border border-studio-border bg-studio-bg px-3 text-xs font-medium text-studio-body hover:bg-studio-elevated"
                          >
                            {copiedKey === 'url' ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-500" />
                                Copiado
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                Copiar
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between border-t border-studio-border-subtle pt-3">
                        <span className="text-[11px] text-studio-muted">
                          {wifiSession.mode === 'send'
                            ? `Pronto para baixar (${formatBytes(wifiSession.fileSize)})`
                            : 'Aguardando envio do outro computador...'}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCancelWifiSession()}
                          className="h-8 rounded-lg border border-studio-border bg-studio-bg px-3 text-xs font-medium text-studio-body hover:border-rose-500/50 hover:text-rose-600 dark:hover:text-rose-400"
                        >
                          Encerrar link
                        </button>
                      </div>
                    </div>
                  )}
                </section>

                {/* Restore From File Card */}
                <section className="flex flex-col rounded-xl border border-studio-border bg-studio-surface p-5 space-y-4">
                  <div className="flex items-center gap-2">
                    <Upload className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <h2 className="text-sm font-semibold text-studio-text">
                      Restaurar de um arquivo
                    </h2>
                  </div>

                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingFile(true);
                    }}
                    onDragLeave={() => setIsDraggingFile(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDraggingFile(false);
                      const file = e.dataTransfer.files?.[0];
                      if (file) {
                        void handleLoadBackupBlob(file, file.name);
                      }
                    }}
                    className={`flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed px-4 py-8 text-center transition-colors ${
                      isDraggingFile
                        ? 'border-blue-500 bg-blue-500/10'
                        : 'border-studio-border bg-studio-bg'
                    }`}
                  >
                    <FolderArchive className="h-8 w-8 text-studio-subtle" />
                    <p className="mt-3 text-xs font-medium text-studio-text">
                      Arraste seu arquivo .lumina.zip aqui
                    </p>
                    <p className="mt-1 text-[11px] text-studio-muted">
                      Também aceita backups antigos no formato .json
                    </p>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => fileInputRef.current?.click()}
                      className="mt-4 flex h-9 items-center gap-2 whitespace-nowrap rounded-lg border border-studio-border bg-studio-surface px-4 text-xs font-semibold text-studio-text transition-colors hover:bg-studio-elevated disabled:opacity-50"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Selecionar arquivo
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".zip,.json"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          void handleLoadBackupBlob(file, file.name);
                          e.target.value = '';
                        }
                      }}
                    />
                  </div>
                </section>
              </div>
            </>
          )}

          {section === 'basic-mode' && (
            <BasicModeSettingsPanel
              config={basicModeConfig}
              isBasicMode={isBasicMode}
              onChange={onUpdateBasicModeConfig}
              onSwitchToBasicMode={onSwitchToBasicMode}
              onSwitchToAdvancedMode={onSwitchToAdvancedMode}
              modulesEnabled={modulesEnabled}
            />
          )}

          {section === 'modules' && (
            <>
              <div className="border-b border-studio-border pb-4">
                <h1 className="text-lg font-semibold text-studio-text">Módulos opcionais</h1>
                <p className="mt-1 text-xs text-studio-muted">
                  Ligue ou desligue recursos independentes para deixar o Lumina mais leve e manter a interface focada no que sua igreja utiliza.
                </p>
              </div>

              <div className="space-y-4">
                {(
                  [
                    {
                      id: 'dmx' as OptionalModuleId,
                      title: 'Iluminação DMX',
                      openLabel: 'Abrir DMX',
                      icon: Lightbulb,
                      accentClass:
                        'border-blue-500/40 bg-blue-600/12 text-blue-600 dark:text-blue-400',
                      activeDescription:
                        'Console DMX, cenas rápidas no monitor, vínculos nas músicas e controle pelo celular estão ativos.',
                      inactiveDescription:
                        'Módulo totalmente parado em segundo plano. A aba DMX, os botões no monitor, os vínculos nas músicas e a aba no celular ficam ocultos até você ativar novamente.',
                      footerNote: `Seus ${snapshot.dmxConfig.zones.length} refletores, ${snapshot.dmxConfig.scenes.length} cenas e ${snapshot.dmxConfig.chases.length} efeitos salvos ficam sempre preservados — nada é apagado ao desligar.`,
                    },
                    {
                      id: 'instagramLive' as OptionalModuleId,
                      title: 'Live Instagram (9:16)',
                      openLabel: 'Abrir Live IG',
                      icon: Instagram,
                      accentClass:
                        'border-pink-500/40 bg-pink-600/12 text-pink-600 dark:text-pink-400',
                      activeDescription:
                        'Estúdio vertical 9:16, captura de câmera/áudio, transmissão RTMPS e retorno no celular estão ativos.',
                      inactiveDescription:
                        'Módulo totalmente parado em segundo plano (sem prévia de câmera, áudio ou WebRTC). A aba Live Instagram, o atalho no topo e a aba no celular ficam ocultos até você ativar.',
                      footerNote:
                        'Sua chave de transmissão, preferências de áudio, atraso (lip-sync) e sobreposições continuam salvos — nada é perdido ao desligar.',
                    },
                    {
                      id: 'studio' as OptionalModuleId,
                      title: 'Estúdio de Artes',
                      openLabel: 'Abrir Estúdio',
                      icon: Sparkles,
                      accentClass:
                        'border-violet-500/40 bg-violet-600/12 text-violet-600 dark:text-violet-400',
                      activeDescription:
                        'Editor de avisos e cartazes animados, loops em sequência e telas disponibilizadas em Mídia & PIX estão ativos.',
                      inactiveDescription:
                        'Módulo parado em segundo plano. A aba Estúdio, os loops automáticos e os painéis de artes do Estúdio em Mídia & PIX e Live IG ficam ocultos até você ativar.',
                      footerNote: `Suas ${studioCounts.arts} artes e ${studioCounts.playlists} sequências em loop salvas continuam preservadas — tudo volta intacto ao ativar novamente.`,
                    },
                  ] as const
                ).map((mod) => {
                  const enabled = modulesEnabled[mod.id];
                  const pref = modulesPrefs[mod.id];
                  const Icon = mod.icon;
                  const canOpen = Boolean(enabled && onOpenModuleTab && canOpenModuleTab?.[mod.id] !== false);
                  return (
                    <section
                      key={mod.id}
                      className="rounded-xl border border-studio-border bg-studio-surface p-5 space-y-5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="flex min-w-0 flex-1 items-start gap-3">
                          <div
                            className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                              enabled
                                ? mod.accentClass
                                : 'border-studio-border bg-studio-bg text-studio-muted'
                            }`}
                          >
                            <Icon className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h2 className="text-sm font-semibold text-studio-text">
                                {mod.title}
                              </h2>
                              <span
                                className={`text-[11px] font-semibold ${
                                  enabled
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-studio-muted'
                                }`}
                              >
                                {enabled ? '· Ativado' : '· Desligado'}
                              </span>
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-studio-muted">
                              {enabled ? mod.activeDescription : mod.inactiveDescription}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {canOpen && onOpenModuleTab && (
                            <button
                              type="button"
                              onClick={() => onOpenModuleTab(mod.id)}
                              className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-bg px-3 text-xs font-medium text-studio-body transition-colors hover:bg-studio-elevated hover:text-studio-text"
                            >
                              <Icon className="h-3.5 w-3.5" />
                              {mod.openLabel}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onToggleModuleEnabled(mod.id, !enabled)}
                            className={`flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                              enabled
                                ? 'border border-studio-border bg-studio-bg text-studio-text hover:border-rose-500/50 hover:bg-rose-600/10 hover:text-rose-600 dark:hover:text-rose-300'
                                : 'bg-blue-600 text-white hover:bg-blue-500'
                            }`}
                          >
                            <Power className="h-3.5 w-3.5" />
                            {enabled ? 'Desligar módulo' : 'Ativar módulo'}
                          </button>
                        </div>
                      </div>

                      <div className="border-t border-studio-border-subtle pt-4 space-y-3">
                        <div>
                          <h3 className="text-xs font-semibold text-studio-text">
                            Comportamento ao abrir o Lumina
                          </h3>
                          <p className="mt-0.5 text-[11px] text-studio-muted">
                            Escolha se este módulo deve iniciar automaticamente ou apenas quando você ativar manualmente.
                          </p>
                        </div>

                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          {(
                            [
                              {
                                id: 'remember' as ModuleStartupMode,
                                title: 'Lembrar última escolha',
                                description:
                                  'Mantém ligado ou desligado conforme ficou na última vez em que o programa foi fechado.',
                              },
                              {
                                id: 'always-on' as ModuleStartupMode,
                                title: 'Sempre iniciar ativado',
                                description:
                                  'Carrega este módulo automaticamente toda vez que o Lumina for aberto.',
                              },
                              {
                                id: 'manual' as ModuleStartupMode,
                                title: 'Sempre iniciar desligado',
                                description:
                                  'Abre sempre desligado para máxima leveza e só entra em operação quando você ativar aqui.',
                              },
                            ] as const
                          ).map((option) => {
                            const selected = pref.startupMode === option.id;
                            return (
                              <button
                                key={option.id}
                                type="button"
                                onClick={() => onChangeModuleStartupMode(mod.id, option.id)}
                                className={`flex flex-col items-start rounded-xl border p-3 text-left transition-colors ${
                                  selected
                                    ? 'border-blue-500/70 bg-blue-600/10'
                                    : 'border-studio-border bg-studio-bg hover:bg-studio-elevated'
                                }`}
                              >
                                <div className="flex w-full items-center justify-between gap-2">
                                  <span
                                    className={`text-xs font-semibold ${
                                      selected
                                        ? 'text-blue-700 dark:text-blue-300'
                                        : 'text-studio-text'
                                    }`}
                                  >
                                    {option.title}
                                  </span>
                                  {selected && (
                                    <Check className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                                  )}
                                </div>
                                <p className="mt-1 text-[11px] leading-relaxed text-studio-muted">
                                  {option.description}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="border-t border-studio-border-subtle pt-3 text-[11px] text-studio-muted">
                        {mod.footerNote}
                      </div>
                    </section>
                  );
                })}
              </div>
            </>
          )}

          {section === 'church' && (
            <>
              <div className="border-b border-studio-border pb-4">
                <h1 className="text-lg font-semibold text-studio-text">Geral e igreja</h1>
                <p className="mt-1 text-xs text-studio-muted">
                  Identidade exibida na tela de espera e incluída automaticamente nos seus backups completos.
                </p>
              </div>

              <form
                onSubmit={handleSaveChurchInfo}
                className="rounded-xl border border-studio-border bg-studio-surface p-5 space-y-4"
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-studio-body">
                      Nome da igreja
                    </label>
                    <input
                      type="text"
                      value={churchNameInput}
                      onChange={(e) => setChurchNameInput(e.target.value)}
                      placeholder="Ex.: Igreja Batista Central"
                      className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-studio-body">
                      Subtítulo da tela de espera
                    </label>
                    <input
                      type="text"
                      value={churchSubtitleInput}
                      onChange={(e) => setChurchSubtitleInput(e.target.value)}
                      placeholder="Ex.: BEM-VINDOS"
                      className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-xs text-studio-body">
                  <input
                    type="checkbox"
                    checked={showNameWithLogo}
                    onChange={(e) => setShowNameWithLogo(e.target.checked)}
                    className="h-4 w-4 rounded accent-blue-600"
                  />
                  <span>Exibir o nome da igreja junto com o logo na tela de espera</span>
                </label>

                <div className="flex items-center justify-end gap-3 border-t border-studio-border-subtle pt-4">
                  {churchSaved && (
                    <span className="flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      <Check className="h-3.5 w-3.5" />
                      Salvo
                    </span>
                  )}
                  <button
                    type="submit"
                    className="h-9 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
                  >
                    Salvar alterações
                  </button>
                </div>
              </form>

              {onOpenOnboarding && (
                <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-studio-border bg-studio-surface p-5">
                  <div className="min-w-0 max-w-lg">
                    <h2 className="text-sm font-semibold text-studio-text">
                      Assistente de configuração inicial
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-studio-muted">
                      Revise nome, logo, modo de operação (Básico ou Completo) e teste de monitores
                      em um passo a passo guiado.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenOnboarding}
                    className="inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-studio-border bg-studio-bg px-3.5 text-xs font-medium text-studio-text transition-colors hover:bg-studio-elevated"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Abrir assistente
                  </button>
                </section>
              )}
            </>
          )}

          {section === 'appearance' && (
            <AppearanceSettingsPanel
              prefs={uiPrefs}
              isFullscreen={isFullscreen}
              onUpdatePrefs={onUpdateUiPrefs}
              onResetLayout={onResetLayout}
              onToggleFullscreen={onToggleFullscreen}
            />
          )}

          {section === 'emet' && <EmetSettingsPanel />}

          {section === 'shortcuts' && <ShortcutsSettingsPanel />}

          {section === 'remote' && (
            <RemoteDevicesSettingsPanel
              pendingRequests={emetPendingRequests}
              authorizedClients={emetAuthorizedClients}
              onAuthorize={onAuthorizeEmet}
              onRevoke={onRevokeEmet}
              onOpenRemoteModal={onOpenRemoteModal}
            />
          )}

          {section === 'system' && (
            <SystemStorageSettingsPanel
              summary={summary}
              loadingSummary={loadingSummary}
              onRefreshSummary={refreshSummary}
              desktopUpdateState={desktopUpdateState}
              onDesktopUpdateState={onDesktopUpdateState}
              onOpenWhatsNew={onOpenWhatsNew}
            />
          )}
        </div>
      </div>
    </div>
  );
}
