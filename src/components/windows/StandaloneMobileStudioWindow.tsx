import { useCallback, useEffect, useMemo, useState } from 'react';
import { Moon, Sun, Trash2, Upload } from 'lucide-react';
import { useCustomMediaUrl } from '../../hooks/useCustomMediaUrl';
import { useUiPreferences } from '../../hooks/useUiPreferences';
import {
  INSTAGRAM_CONFIG_STORAGE_KEY,
  PIX_CONFIG_STORAGE_KEY,
  loadInstagramConfig,
  loadLiveState,
  loadPixConfig,
  saveInstagramConfig,
  savePixConfig,
} from '../../lib/liveSync';
import {
  deleteChurchLogoFile,
  loadCustomMediaMeta,
  loadPresentationMediaMeta,
  saveChurchLogoFile,
  saveCustomMediaFile,
  savePresentationMediaFile,
} from '../../lib/mediaStorage';
import { loadBrandKit, saveBrandKit } from '../../lib/studioBrandKit';
import {
  STUDIO_STORAGE_KEY,
  loadStudioCatalog,
  saveStudioCatalog,
} from '../../lib/studioStore';
import { scheduleOfflineTemplatesWarmup } from '../../lib/studioTemplateBundleLoader';
import type {
  StudioArtRecord,
  StudioBrandKit,
  StudioCatalogState,
  StudioLiveLoopState,
} from '../../types/studio';
import type {
  CustomMediaBg,
  InstagramConfig,
  PixOfferConfig,
  PresentationMediaItem,
  RemoteCommandPayload,
} from '../../types/worship';
import { OfflineIndicator } from '../pwa/OfflineIndicator';
import { PWAInstallButton } from '../pwa/PWAInstallButton';
import { MobileStudioTouch } from '../remote/MobileStudioTouch';

const MOBILE_CHURCH_NAME_KEY = 'lumina_studio_mobile_church_name_v1';
const MOBILE_CHURCH_LOGO_KEY = 'lumina_studio_mobile_church_logo_v1';

const IDLE_LOOP_STATE: StudioLiveLoopState = {
  active: false,
  paused: false,
  playlistId: null,
  playlistName: '',
  format: '16:9',
  currentIndex: 0,
  totalItems: 0,
  slideStartedAt: 0,
  durationSec: 8,
};

function readInitialChurchName(): string {
  try {
    const saved = window.localStorage.getItem(MOBILE_CHURCH_NAME_KEY);
    if (saved && saved.trim()) return saved;
    const live = loadLiveState();
    return live.settings.churchName || 'Nossa Igreja';
  } catch {
    return 'Nossa Igreja';
  }
}

function readInitialChurchLogoId(): string | null {
  try {
    const saved = window.localStorage.getItem(MOBILE_CHURCH_LOGO_KEY);
    if (saved !== null) return saved || null;
    const live = loadLiveState();
    return live.settings.churchLogoId || null;
  } catch {
    return null;
  }
}

export function StandaloneMobileStudioWindow() {
  const { prefs, toggleTheme } = useUiPreferences();
  const [catalog, setCatalog] = useState<StudioCatalogState>(() => loadStudioCatalog());
  const [customMedia, setCustomMedia] = useState<CustomMediaBg[]>(() => loadCustomMediaMeta());
  const [presentationMedia, setPresentationMedia] = useState<PresentationMediaItem[]>(() =>
    loadPresentationMediaMeta()
  );
  const [pixConfig, setPixConfig] = useState<PixOfferConfig>(() => loadPixConfig());
  const [instagramConfig, setInstagramConfig] = useState<InstagramConfig>(() =>
    loadInstagramConfig()
  );
  const [churchName, setChurchName] = useState<string>(() => readInitialChurchName());
  const [churchLogoId, setChurchLogoId] = useState<string | null>(() => readInitialChurchLogoId());
  const [brandKit, setBrandKit] = useState<StudioBrandKit>(() => loadBrandKit());

  const logoPreview = useCustomMediaUrl(churchLogoId);
  const studioIconSrc = `${import.meta.env.BASE_URL}studio-icon-192.png`;

  useEffect(() => {
    document.title = 'Lumina Studio — Criador de Artes';
    scheduleOfflineTemplatesWarmup();
  }, []);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STUDIO_STORAGE_KEY) {
        setCatalog(loadStudioCatalog());
      } else if (e.key === PIX_CONFIG_STORAGE_KEY) {
        setPixConfig(loadPixConfig());
      } else if (e.key === INSTAGRAM_CONFIG_STORAGE_KEY) {
        setInstagramConfig(loadInstagramConfig());
      } else if (e.key === MOBILE_CHURCH_NAME_KEY && e.newValue) {
        setChurchName(e.newValue);
      } else if (e.key === MOBILE_CHURCH_LOGO_KEY) {
        setChurchLogoId(e.newValue || null);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const handleOptimisticCatalog = useCallback(
    (updater: (prev: StudioCatalogState) => StudioCatalogState) => {
      setCatalog((prev) => {
        const next = updater(prev);
        saveStudioCatalog(next);
        return next;
      });
    },
    []
  );

  const handleSendCommand = useCallback(async (_cmd: RemoteCommandPayload) => {
    // Local standalone mode already persists everything synchronously via handleOptimisticCatalog.
  }, []);

  const handleLocalUploadMedia = useCallback(
    async (
      file: File,
      target: 'bg' | 'layer'
    ): Promise<{ id: string; kind: 'image' | 'video' } | null> => {
      if (target === 'bg') {
        const saved = await saveCustomMediaFile(file);
        setCustomMedia(loadCustomMediaMeta());
        return { id: saved.id, kind: saved.kind };
      }
      const saved = await savePresentationMediaFile(file);
      setPresentationMedia(loadPresentationMediaMeta());
      return { id: saved.id, kind: saved.kind };
    },
    []
  );

  const handleImportArtRecord = useCallback((record: StudioArtRecord) => {
    setCatalog((prev) => {
      const next: StudioCatalogState = {
        ...prev,
        arts: [record, ...prev.arts.filter((a) => a.id !== record.id)],
      };
      saveStudioCatalog(next);
      return next;
    });
    setCustomMedia(loadCustomMediaMeta());
    setPresentationMedia(loadPresentationMediaMeta());
  }, []);

  const handleChurchNameChange = useCallback((val: string) => {
    setChurchName(val);
    try {
      window.localStorage.setItem(MOBILE_CHURCH_NAME_KEY, val);
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleLogoUpload = useCallback(
    async (file: File) => {
      const nextId = await saveChurchLogoFile(file, churchLogoId);
      setChurchLogoId(nextId);
      try {
        window.localStorage.setItem(MOBILE_CHURCH_LOGO_KEY, nextId);
      } catch {
        // ignore storage errors
      }
    },
    [churchLogoId]
  );

  const handleRemoveLogo = useCallback(async () => {
    if (!churchLogoId) return;
    await deleteChurchLogoFile(churchLogoId);
    setChurchLogoId(null);
    try {
      window.localStorage.setItem(MOBILE_CHURCH_LOGO_KEY, '');
    } catch {
      // ignore storage errors
    }
  }, [churchLogoId]);

  const updateBrandKit = useCallback((patch: Partial<StudioBrandKit>) => {
    setBrandKit((prev) => {
      const next = { ...prev, ...patch, updatedAt: Date.now() };
      saveBrandKit(next);
      return next;
    });
  }, []);

  const updatePix = useCallback((patch: Partial<PixOfferConfig>) => {
    setPixConfig((prev) => {
      const next = { ...prev, ...patch };
      savePixConfig(next);
      return next;
    });
  }, []);

  const updateInstagram = useCallback((patch: Partial<InstagramConfig>) => {
    setInstagramConfig((prev) => {
      const next = { ...prev, ...patch };
      saveInstagramConfig(next);
      return next;
    });
  }, []);

  const brandPanelContent = useMemo(
    () => (
      <div className="space-y-4">
        <div className="space-y-1.5">
          <span className="text-xs font-semibold text-studio-muted">Nome da Igreja</span>
          <input
            value={churchName}
            onChange={(e) => {
              handleChurchNameChange(e.target.value);
              updateBrandKit({ brandName: e.target.value });
            }}
            placeholder="Ex.: Igreja Batista Central"
            className="h-11 w-full rounded-xl border border-studio-border bg-studio-bg px-3 text-sm text-studio-text"
          />
        </div>

        <div className="space-y-2.5 rounded-xl border border-studio-border bg-studio-bg p-3">
          <span className="text-xs font-semibold text-studio-muted">
            Paleta de Cores da Igreja (Estilos 1-Toque)
          </span>
          <div className="grid grid-cols-4 gap-2">
            {(
              [
                { key: 'primaryColor', label: 'Fundo' },
                { key: 'secondaryColor', label: 'Apoio' },
                { key: 'accentColor', label: 'Destaque' },
                { key: 'textColor', label: 'Texto' },
              ] as const
            ).map((f) => (
              <label key={f.key} className="space-y-1 text-center">
                <input
                  type="color"
                  value={brandKit[f.key]}
                  onChange={(e) => updateBrandKit({ [f.key]: e.target.value })}
                  className="h-11 w-full cursor-pointer rounded-xl border border-studio-border bg-studio-surface p-1"
                />
                <span className="block text-[10px] font-medium text-studio-muted">{f.label}</span>
              </label>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { name: 'Ouro & Noite', p: '#090d16', s: '#1e293b', a: '#fbbf24', t: '#ffffff' },
                { name: 'Azul Real', p: '#081226', s: '#1d4ed8', a: '#38bdf8', t: '#ffffff' },
                { name: 'Sálvia Claro', p: '#f5f2eb', s: '#e4ddd0', a: '#3f6212', t: '#1c1917' },
                { name: 'Vinho Solene', p: '#1c0a12', s: '#6b1d34', a: '#f59e0b', t: '#fff7ed' },
              ] as const
            ).map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() =>
                  updateBrandKit({
                    primaryColor: preset.p,
                    secondaryColor: preset.s,
                    accentColor: preset.a,
                    textColor: preset.t,
                  })
                }
                className="flex h-10 items-center gap-2 rounded-xl border border-studio-border bg-studio-surface px-2.5 text-left"
              >
                <span className="flex h-4 w-7 shrink-0 overflow-hidden rounded border border-white/15">
                  <span className="flex-1" style={{ backgroundColor: preset.p }} />
                  <span className="flex-1" style={{ backgroundColor: preset.s }} />
                  <span className="flex-1" style={{ backgroundColor: preset.a }} />
                </span>
                <span className="truncate text-[11px] font-semibold text-studio-text">
                  {preset.name}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2 rounded-xl border border-studio-border bg-studio-bg p-3">
          <span className="text-xs font-semibold text-studio-muted">Logo da Igreja</span>
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-studio-border bg-studio-surface">
              {logoPreview.url ? (
                <img
                  src={logoPreview.url}
                  alt="Logo da igreja"
                  className="h-full w-full object-contain p-1"
                />
              ) : (
                <span className="text-[10px] font-medium text-studio-muted">Sem logo</span>
              )}
            </div>
            <div className="flex flex-1 flex-wrap gap-2">
              <label className="flex h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white">
                <Upload className="h-3.5 w-3.5" /> Escolher logo
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleLogoUpload(f);
                    e.currentTarget.value = '';
                  }}
                />
              </label>
              {churchLogoId && (
                <button
                  type="button"
                  onClick={() => void handleRemoveLogo()}
                  aria-label="Remover logo"
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-rose-500/35 bg-rose-500/10 text-rose-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-2.5 rounded-xl border border-studio-border bg-studio-bg p-3">
          <span className="text-xs font-semibold text-studio-muted">
            Dados para templates de Dízimos & Ofertas (PIX QR)
          </span>
          <input
            value={pixConfig.pixKey}
            onChange={(e) => updatePix({ pixKey: e.target.value })}
            placeholder="Chave PIX (CNPJ, e-mail, telefone ou aleatória)"
            className="h-11 w-full rounded-xl border border-studio-border bg-studio-surface px-3 text-sm text-studio-text"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              value={pixConfig.merchantName}
              onChange={(e) => updatePix({ merchantName: e.target.value })}
              placeholder="Recebedor"
              className="h-11 w-full rounded-xl border border-studio-border bg-studio-surface px-3 text-sm text-studio-text"
            />
            <input
              value={pixConfig.merchantCity}
              onChange={(e) => updatePix({ merchantCity: e.target.value })}
              placeholder="Cidade"
              className="h-11 w-full rounded-xl border border-studio-border bg-studio-surface px-3 text-sm text-studio-text"
            />
          </div>
        </div>

        <div className="space-y-1.5 rounded-xl border border-studio-border bg-studio-bg p-3">
          <span className="text-xs font-semibold text-studio-muted">
            Instagram da Igreja (QR Instagram)
          </span>
          <input
            value={instagramConfig.handle}
            onChange={(e) => updateInstagram({ handle: e.target.value })}
            placeholder="@igreja"
            className="h-11 w-full rounded-xl border border-studio-border bg-studio-surface px-3 text-sm text-studio-text"
          />
        </div>
      </div>
    ),
    [
      brandKit,
      churchLogoId,
      churchName,
      handleChurchNameChange,
      handleLogoUpload,
      handleRemoveLogo,
      instagramConfig.handle,
      logoPreview.url,
      pixConfig.merchantCity,
      pixConfig.pixKey,
      pixConfig.merchantName,
      updateBrandKit,
      updateInstagram,
      updatePix,
    ]
  );

  const [hasActiveArt, setHasActiveArt] = useState<boolean>(true);

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-studio-bg text-studio-text">
      <OfflineIndicator />

      {!hasActiveArt && (
        <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-studio-border bg-studio-rail px-3">
          <div className="flex min-w-0 items-center gap-2">
            <img
              src={studioIconSrc}
              alt="Lumina Studio"
              className="h-7 w-7 shrink-0 rounded-lg border border-studio-border object-cover"
            />
            <span className="truncate text-sm font-bold leading-tight text-studio-text">
              Lumina Studio
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <PWAInstallButton compact showFallbackGuide />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={prefs.theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text"
            >
              {prefs.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>
      )}

      <div className="min-h-0 flex-1 overflow-hidden">
        <MobileStudioTouch
          pin=""
          catalog={catalog}
          activeArt916Id={null}
          activeArt916AsOverlay={false}
          loopState={IDLE_LOOP_STATE}
          customMedia={customMedia}
          presentationMedia={presentationMedia}
          pixConfig={pixConfig}
          instagramConfig={instagramConfig}
          churchName={churchName}
          churchLogoId={churchLogoId}
          onSendCommand={handleSendCommand}
          onOptimisticCatalog={handleOptimisticCatalog}
          standaloneMode
          onLocalUploadMedia={handleLocalUploadMedia}
          onImportArtRecord={handleImportArtRecord}
          brandPanelContent={brandPanelContent}
          themeMode={prefs.theme}
          onToggleTheme={toggleTheme}
          installActionSlot={<PWAInstallButton compact showFallbackGuide />}
          onActiveArtChange={setHasActiveArt}
        />
      </div>
    </div>
  );
}
