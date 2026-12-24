import { useEffect, useRef, useState } from 'react';
import { Check, Image as ImageIcon, Palette, Sparkles, Type } from 'lucide-react';
import { STUDIO_FONTS, resolveStudioFontCss } from '../../data/studioFonts';
import { useCustomMediaUrl } from '../../hooks/useCustomMediaUrl';
import {
  loadBrandKit,
  saveBrandKit,
  type BrandKitApplyScope,
} from '../../lib/studioBrandKit';
import type { StudioBrandKit, StudioFontFamily } from '../../types/studio';

interface StudioBrandKitPanelProps {
  churchLogoId: string | null;
  churchName?: string;
  hasActiveArt: boolean;
  onApplyBrandKit: (kit: StudioBrandKit, scope: BrandKitApplyScope) => void;
  onApplyChurchData?: (kit: StudioBrandKit) => void;
  onInsertBrandLogo: () => void;
}

const COLOR_FIELDS: Array<{
  key: 'primaryColor' | 'secondaryColor' | 'accentColor' | 'textColor' | 'mutedTextColor';
  label: string;
  hint: string;
}> = [
  { key: 'primaryColor', label: 'Primária (Fundo)', hint: 'Base dos degradês' },
  { key: 'secondaryColor', label: 'Secundária', hint: 'Tom de apoio' },
  { key: 'accentColor', label: 'Destaque', hint: 'Selos, linhas e detalhes' },
  { key: 'textColor', label: 'Texto Principal', hint: 'Títulos e chamadas' },
  { key: 'mutedTextColor', label: 'Texto Secundário', hint: 'Subtítulos e rodapé' },
];

const PRESET_BRANDS: Array<{
  name: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  textColor: string;
  mutedTextColor: string;
}> = [
  {
    name: 'Ouro & Noite',
    primaryColor: '#090d16',
    secondaryColor: '#1e293b',
    accentColor: '#fbbf24',
    textColor: '#ffffff',
    mutedTextColor: '#cbd5e1',
  },
  {
    name: 'Azul Real',
    primaryColor: '#081226',
    secondaryColor: '#1d4ed8',
    accentColor: '#38bdf8',
    textColor: '#ffffff',
    mutedTextColor: '#bfdbfe',
  },
  {
    name: 'Sálvia Claro',
    primaryColor: '#f5f2eb',
    secondaryColor: '#e4ddd0',
    accentColor: '#3f6212',
    textColor: '#1c1917',
    mutedTextColor: '#57534e',
  },
  {
    name: 'Vinho Solene',
    primaryColor: '#1c0a12',
    secondaryColor: '#6b1d34',
    accentColor: '#f59e0b',
    textColor: '#fff7ed',
    mutedTextColor: '#fecdd3',
  },
];

export function StudioBrandKitPanel({
  churchLogoId,
  churchName,
  hasActiveArt,
  onApplyBrandKit,
  onApplyChurchData,
  onInsertBrandLogo,
}: StudioBrandKitPanelProps) {
  const [kit, setKit] = useState<StudioBrandKit>(() => {
    const loaded = loadBrandKit();
    if ((!loaded.brandName || loaded.brandName === 'Nossa Igreja') && churchName?.trim()) {
      return { ...loaded, brandName: churchName.trim() };
    }
    return loaded;
  });
  const [savedPing, setSavedPing] = useState(false);
  const savedPingTimerRef = useRef<number | null>(null);
  const logoMedia = useCustomMediaUrl(churchLogoId);

  useEffect(() => {
    saveBrandKit(kit);
  }, [kit]);

  useEffect(() => {
    return () => {
      if (savedPingTimerRef.current !== null) {
        window.clearTimeout(savedPingTimerRef.current);
        savedPingTimerRef.current = null;
      }
    };
  }, []);

  const updateKit = (patch: Partial<StudioBrandKit>) => {
    setKit((prev) => {
      const next = { ...prev, ...patch, updatedAt: Date.now() };
      return next;
    });
    setSavedPing(true);
    if (savedPingTimerRef.current !== null) {
      window.clearTimeout(savedPingTimerRef.current);
    }
    savedPingTimerRef.current = window.setTimeout(() => {
      savedPingTimerRef.current = null;
      setSavedPing(false);
    }, 1200);
  };

  return (
    <div className="space-y-3">
      {/* Header card */}
      <div className="rounded-xl border border-studio-border bg-studio-surface p-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold text-studio-text">Kit de Marca da Igreja</h3>
            <p className="mt-0.5 text-[10px] leading-snug text-studio-muted">
              Salve a identidade visual e aplique em qualquer arte com 1 clique.
            </p>
          </div>
          {savedPing && (
            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-500">
              <Check className="h-2.5 w-2.5" /> Salvo
            </span>
          )}
        </div>

        {/* Church profile fields */}
        <div className="mt-3 space-y-2">
          <label className="block">
            <span className="text-[11px] font-medium text-studio-muted">
              Nome da igreja / ministério
            </span>
            <input
              type="text"
              value={kit.brandName}
              onChange={(e) => updateKit({ brandName: e.target.value })}
              placeholder="Ex: Igreja Videira"
              className="mt-1 w-full rounded-md border border-studio-border bg-studio-bg px-2.5 py-1.5 text-xs text-studio-text outline-none focus:border-blue-500"
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-medium text-studio-muted">
              Endereço padrão
            </span>
            <input
              type="text"
              value={kit.churchAddress ?? ''}
              onChange={(e) => updateKit({ churchAddress: e.target.value })}
              placeholder="Ex: Av. Brasil, 1200 · Centro"
              className="mt-1 w-full rounded-md border border-studio-border bg-studio-bg px-2.5 py-1.5 text-xs text-studio-text outline-none focus:border-blue-500"
            />
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            <label className="block">
              <span className="text-[11px] font-medium text-studio-muted">Instagram</span>
              <input
                type="text"
                value={kit.churchInstagram ?? ''}
                onChange={(e) => updateKit({ churchInstagram: e.target.value })}
                placeholder="@suaigreja"
                className="mt-1 w-full rounded-md border border-studio-border bg-studio-bg px-2 py-1.5 text-xs text-studio-text outline-none focus:border-blue-500"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-medium text-studio-muted">Horário padrão</span>
              <input
                type="text"
                value={kit.defaultTime ?? ''}
                onChange={(e) => updateKit({ defaultTime: e.target.value })}
                placeholder="Dom · 19h"
                className="mt-1 w-full rounded-md border border-studio-border bg-studio-bg px-2 py-1.5 text-xs text-studio-text outline-none focus:border-blue-500"
              />
            </label>
          </div>
          {onApplyChurchData && (
            <button
              type="button"
              disabled={!hasActiveArt}
              onClick={() => onApplyChurchData(kit)}
              className="flex w-full items-center justify-center gap-1.5 rounded-md border border-blue-500/40 bg-blue-600/15 px-2.5 py-1.5 text-[11px] font-semibold text-blue-500 transition-colors hover:bg-blue-600/25 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Check className="h-3.5 w-3.5" />
              Preencher dados da igreja no flyer
            </button>
          )}
        </div>

        {/* Visual palette strip preview */}
        <div className="mt-2.5 flex h-7 overflow-hidden rounded-lg border border-studio-border">
          <div className="flex-1" style={{ backgroundColor: kit.primaryColor }} title="Primária" />
          <div className="flex-1" style={{ backgroundColor: kit.secondaryColor }} title="Secundária" />
          <div className="flex-1" style={{ backgroundColor: kit.accentColor }} title="Destaque" />
          <div className="w-8" style={{ backgroundColor: kit.textColor }} title="Texto" />
          <div className="w-8" style={{ backgroundColor: kit.mutedTextColor }} title="Secundário" />
        </div>

        {/* Quick brand presets */}
        <div className="mt-2.5">
          <span className="text-[10px] font-medium text-studio-muted">Sugestões rápidas</span>
          <div className="mt-1 grid grid-cols-2 gap-1.5">
            {PRESET_BRANDS.map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() =>
                  updateKit({
                    primaryColor: p.primaryColor,
                    secondaryColor: p.secondaryColor,
                    accentColor: p.accentColor,
                    textColor: p.textColor,
                    mutedTextColor: p.mutedTextColor,
                  })
                }
                className="flex items-center gap-1.5 rounded-md border border-studio-border bg-studio-bg px-2 py-1 text-left transition-colors hover:border-blue-500"
              >
                <span className="flex h-3.5 w-7 shrink-0 overflow-hidden rounded border border-white/15">
                  <span className="flex-1" style={{ backgroundColor: p.primaryColor }} />
                  <span className="flex-1" style={{ backgroundColor: p.secondaryColor }} />
                  <span className="flex-1" style={{ backgroundColor: p.accentColor }} />
                </span>
                <span className="truncate text-[10px] font-medium text-studio-text">{p.name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Selective apply actions */}
      <div className="rounded-xl border border-blue-500/30 bg-blue-500/5 p-3">
        <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
          Aplicar na arte aberta
        </div>
        <button
          type="button"
          disabled={!hasActiveArt}
          onClick={() => onApplyBrandKit(kit, 'all')}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Aplicar marca completa
        </button>
        <div className="mt-1.5 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={!hasActiveArt}
            onClick={() => onApplyBrandKit(kit, 'colors')}
            className="flex items-center justify-center gap-1 rounded-md border border-studio-border bg-studio-surface px-2 py-1.5 text-[11px] font-medium text-studio-text transition-colors hover:border-blue-500 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Palette className="h-3 w-3 text-blue-500" />
            Só cores
          </button>
          <button
            type="button"
            disabled={!hasActiveArt}
            onClick={() => onApplyBrandKit(kit, 'fonts')}
            className="flex items-center justify-center gap-1 rounded-md border border-studio-border bg-studio-surface px-2 py-1.5 text-[11px] font-medium text-studio-text transition-colors hover:border-blue-500 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Type className="h-3 w-3 text-blue-500" />
            Só fontes
          </button>
        </div>
      </div>

      {/* Colors */}
      <div className="rounded-xl border border-studio-border bg-studio-surface p-3">
        <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-studio-muted">
          Paleta de 5 cores
        </div>
        <div className="space-y-2">
          {COLOR_FIELDS.map(({ key, label, hint }) => (
            <div key={key} className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-studio-text">{label}</div>
                <div className="text-[9px] text-studio-muted">{hint}</div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="font-mono text-[10px] uppercase text-studio-muted">
                  {kit[key]}
                </span>
                <input
                  type="color"
                  value={kit[key]}
                  onChange={(e) => updateKit({ [key]: e.target.value })}
                  className="h-7 w-8 cursor-pointer rounded border border-studio-border bg-transparent p-0.5"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Fonts */}
      <div className="rounded-xl border border-studio-border bg-studio-surface p-3">
        <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-studio-muted">
          Tipografia oficial
        </div>
        <div className="space-y-2.5">
          {(
            [
              { key: 'headlineFont', label: 'Fonte de Título', sample: 'NOITE DE LOUVOR' },
              { key: 'subtitleFont', label: 'Fonte de Subtítulo', sample: 'Domingo às 19h · Entrada franca' },
              { key: 'badgeFont', label: 'Fonte de Selo / Rodapé', sample: 'CONVIDADO ESPECIAL' },
            ] as const
          ).map(({ key, label, sample }) => (
            <label key={key} className="block">
              <span className="text-[10px] font-medium text-studio-muted">{label}</span>
              <select
                value={kit[key]}
                onChange={(e) =>
                  updateKit({ [key]: e.target.value as StudioFontFamily })
                }
                className="mt-1 w-full rounded-md border border-studio-border bg-studio-bg px-2 py-1.5 text-xs text-studio-text outline-none focus:border-blue-500"
              >
                {STUDIO_FONTS.map((font) => (
                  <option key={font.id} value={font.id}>
                    {font.label}
                  </option>
                ))}
              </select>
              <div
                className="mt-1 truncate rounded bg-studio-bg px-2 py-1 text-xs text-studio-text/90"
                style={{ fontFamily: resolveStudioFontCss(kit[key]) }}
              >
                {sample}
              </div>
            </label>
          ))}
        </div>
      </div>

      {/* Church Logo integration */}
      <div className="rounded-xl border border-studio-border bg-studio-surface p-3">
        <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-studio-muted">
          Logo da Igreja
        </div>
        <div className="flex items-center gap-2.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-studio-border bg-studio-bg">
            {logoMedia.url ? (
              <img
                src={logoMedia.url}
                alt="Logo da igreja"
                className="h-full w-full object-contain p-1"
              />
            ) : (
              <ImageIcon className="h-5 w-5 text-studio-muted/70" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[11px] font-semibold text-studio-text">
              {logoMedia.url ? 'Logo conectada' : 'Sem logo configurada'}
            </div>
            <div className="text-[10px] leading-tight text-studio-muted">
              {logoMedia.url
                ? 'Sincronizada com as configurações gerais.'
                : 'Configure em Configurações → Logo da Igreja.'}
            </div>
          </div>
        </div>
        <button
          type="button"
          disabled={!hasActiveArt}
          onClick={onInsertBrandLogo}
          className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-md border border-studio-border bg-studio-bg px-2.5 py-1.5 text-[11px] font-medium text-studio-text transition-colors hover:border-blue-500 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <ImageIcon className="h-3.5 w-3.5 text-blue-500" />
          Inserir logo na arte
        </button>
      </div>
    </div>
  );
}
