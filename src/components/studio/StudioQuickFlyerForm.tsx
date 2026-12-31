import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  EyeOff,
  ImagePlus,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { useCustomMediaUrl } from '../../hooks/useCustomMediaUrl';
import { loadBrandKit, saveBrandKit } from '../../lib/studioBrandKit';
import {
  FLYER_GROUP_LABELS,
  analyzeFlyerQuickFields,
  applyChurchDataToArt,
  updateQuickFlyerTextLayer,
  type FlyerFieldGroup,
  type FlyerFieldSlot,
} from '../../lib/studioFlyerQuickEdit';
import { REALISTIC_DURATION_PRESETS_SEC } from '../../lib/studioRealisticMaterials';
import { ViradaShowControlCard } from '../operator/ViradaShowControlCard';
import type { StudioArt, StudioBrandKit, StudioLayer } from '../../types/studio';

interface StudioQuickFlyerFormProps {
  art: StudioArt;
  churchName?: string;
  onUpdateArt: (updater: (prev: StudioArt) => StudioArt) => void;
  onUpdateLayer: (layerId: string, updater: (prev: StudioLayer) => StudioLayer) => void;
  onOpenSpeakerSwap: (layerId: string) => void;
  onSelectLayer?: (layerId: string) => void;
  variant?: 'desktop' | 'mobile';
}

function SpeakerQuickCard({
  layer,
  onSwap,
  isMobile,
}: {
  layer: StudioLayer;
  onSwap: () => void;
  isMobile: boolean;
}) {
  const media = useCustomMediaUrl(layer.mediaId ?? null);
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-studio-border bg-studio-bg p-2.5">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-studio-border bg-studio-surface">
        {media.url ? (
          <img
            src={media.url}
            alt={layer.name}
            className="h-full w-full object-cover object-top"
          />
        ) : (
          <UserRound className="h-5 w-5 text-studio-muted" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-xs font-semibold text-studio-text">
          {layer.name || 'Foto do Preletor'}
        </div>
        <div className="mt-0.5 text-[11px] text-studio-muted">
          {layer.imageAutoCutout ? 'Sem fundo' : 'Retrato'} ·{' '}
          {(layer.style.clipMask || layer.imageMask) === 'fade-bottom'
            ? 'Degradê na base'
            : 'Sem degradê'}
        </div>
      </div>
      <button
        type="button"
        onClick={onSwap}
        className={`flex shrink-0 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-blue-500 active:scale-[0.98] whitespace-nowrap ${
          isMobile ? 'min-h-[44px]' : 'h-8'
        }`}
      >
        <ImagePlus className="h-3.5 w-3.5" />
        Trocar foto
      </button>
    </div>
  );
}

export function StudioQuickFlyerForm({
  art,
  churchName,
  onUpdateArt,
  onUpdateLayer,
  onOpenSpeakerSwap,
  onSelectLayer,
  variant = 'desktop',
}: StudioQuickFlyerFormProps) {
  const isMobile = variant === 'mobile';
  const [kit, setKit] = useState<StudioBrandKit>(() => {
    const loaded = loadBrandKit();
    if ((!loaded.brandName || loaded.brandName === 'Nossa Igreja') && churchName?.trim()) {
      return { ...loaded, brandName: churchName.trim() };
    }
    return loaded;
  });
  const [profileOpen, setProfileOpen] = useState(false);
  const [fillNotice, setFillNotice] = useState<string | null>(null);

  const analysis = useMemo(() => analyzeFlyerQuickFields(art), [art]);
  const countdownLayers = useMemo(
    () => art.layers.filter((l) => l.kind === 'countdown'),
    [art.layers]
  );
  const isPureCountdown =
    countdownLayers.length > 0 && !analysis.hasChurchSlots && !analysis.hasChurchPlaceholders;

  const groupedFields = useMemo(() => {
    const map = new Map<FlyerFieldGroup, FlyerFieldSlot[]>();
    for (const f of analysis.fields) {
      const list = map.get(f.group) ?? [];
      list.push(f);
      map.set(f.group, list);
    }
    return Array.from(map.entries());
  }, [analysis.fields]);

  const updateChurchProfile = (patch: Partial<StudioBrandKit>) => {
    setKit((prev) => {
      const next = { ...prev, ...patch, updatedAt: Date.now() };
      saveBrandKit(next);
      return next;
    });
  };

  const fillTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (fillTimerRef.current !== null) {
        window.clearTimeout(fillTimerRef.current);
      }
    };
  }, []);

  const handleApplyChurchData = () => {
    const hasAnyChurchValue = Boolean(
      kit.brandName?.trim() ||
        kit.churchAddress?.trim() ||
        kit.churchInstagram?.trim() ||
        kit.defaultSpeaker?.trim() ||
        kit.defaultTime?.trim()
    );
    if (!hasAnyChurchValue) {
      setProfileOpen(true);
      setFillNotice('Preencha os dados da igreja abaixo primeiro.');
      return;
    }

    const opts = {
      includeDefaultSpeaker: false,
      includeDefaultTime: false,
    };
    const previewRes = applyChurchDataToArt(art, kit, opts);
    if (previewRes.updatedCount > 0) {
      onUpdateArt((prev) => applyChurchDataToArt(prev, kit, opts).art);
    }

    setFillNotice(
      previewRes.updatedCount > 0
        ? `${previewRes.updatedCount} campo${previewRes.updatedCount > 1 ? 's' : ''} preenchido${previewRes.updatedCount > 1 ? 's' : ''} com os dados da igreja.`
        : 'Nenhum campo de igreja/endereço detectado neste modelo.'
    );
    if (fillTimerRef.current !== null) {
      window.clearTimeout(fillTimerRef.current);
    }
    fillTimerRef.current = window.setTimeout(() => {
      fillTimerRef.current = null;
      setFillNotice(null);
    }, 2600);
  };

  const inputCls = isMobile
    ? 'w-full rounded-xl border border-studio-border bg-studio-bg px-3 py-2.5 text-sm text-studio-text outline-none focus:border-blue-500'
    : 'w-full rounded-md border border-studio-border bg-studio-surface px-2.5 py-1.5 text-xs text-studio-text outline-none focus:border-blue-500';

  const btnMin = isMobile ? 'min-h-[44px]' : 'h-8';

  return (
    <div className="space-y-4">
      {/* Inline Custom Countdown Controls (Hora de término / Duração) */}
      {countdownLayers.map((cd) => {
        const mode = cd.countdownMode ?? 'target-time';
        const isClock = cd.countdownStyle === 'newyear-clock';
        return (
          <div
            key={cd.id}
            className="space-y-3 rounded-xl border border-studio-border bg-studio-surface p-3"
          >
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onSelectLayer?.(cd.id)}
                className="flex min-w-0 items-center gap-1.5 text-left text-xs font-semibold text-studio-text hover:text-blue-500"
              >
                <Clock className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                <span className="truncate">{cd.name || 'Contador regressivo'}</span>
              </button>
              <button
                type="button"
                aria-label={cd.visible ? 'Ocultar contador' : 'Mostrar contador'}
                onClick={() =>
                  onUpdateLayer(cd.id, (prev) => ({ ...prev, visible: !prev.visible }))
                }
                className={`flex shrink-0 items-center justify-center rounded-md text-studio-muted hover:text-studio-text ${
                  isMobile ? 'min-h-[36px] min-w-[36px]' : 'h-6 w-6'
                }`}
              >
                {cd.visible ? (
                  <Eye className="h-3.5 w-3.5" />
                ) : (
                  <EyeOff className="h-3.5 w-3.5 opacity-50" />
                )}
              </button>
            </div>

            {/* Mode Switch */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onUpdateLayer(cd.id, (prev) => ({
                    ...prev,
                    countdownMode: 'target-time',
                    countdownTargetTime: prev.countdownTargetTime || '00:00',
                  }))
                }
                className={`rounded-lg border px-2 text-[11px] font-semibold transition-colors ${btnMin} ${
                  mode === 'target-time'
                    ? 'border-blue-500 bg-blue-600/15 text-blue-600 dark:text-blue-400'
                    : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                }`}
              >
                Hora de término
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateLayer(cd.id, (prev) => ({
                    ...prev,
                    countdownMode: 'duration',
                    countdownDurationSec: prev.countdownDurationSec || 300,
                  }))
                }
                className={`rounded-lg border px-2 text-[11px] font-semibold transition-colors ${btnMin} ${
                  mode === 'duration'
                    ? 'border-blue-500 bg-blue-600/15 text-blue-600 dark:text-blue-400'
                    : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                }`}
              >
                Duração
              </button>
            </div>

            {mode === 'target-time' ? (
              <div className="space-y-2">
                <label className="block">
                  <span className="mb-1 block text-[11px] font-medium text-studio-muted">
                    Hora de término (conta automaticamente até este horário)
                  </span>
                  <input
                    type="time"
                    value={cd.countdownTargetTime ?? '00:00'}
                    onChange={(e) =>
                      onUpdateLayer(cd.id, (prev) => ({
                        ...prev,
                        countdownMode: 'target-time',
                        countdownTargetTime: e.target.value,
                      }))
                    }
                    className={`${inputCls} font-mono text-sm tabular-nums`}
                  />
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {['00:00', '22:00', '21:00', '19:30'].map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() =>
                        onUpdateLayer(cd.id, (prev) => ({
                          ...prev,
                          countdownMode: 'target-time',
                          countdownTargetTime: t,
                        }))
                      }
                      className={`rounded-lg border font-mono text-[11px] font-semibold tabular-nums transition-colors ${
                        isMobile ? 'min-h-[38px]' : 'h-7'
                      } ${
                        (cd.countdownTargetTime ?? '00:00') === t
                          ? 'border-amber-500/70 bg-amber-500/15 text-amber-600 dark:text-amber-300'
                          : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-1.5">
                {REALISTIC_DURATION_PRESETS_SEC.map((p) => (
                  <button
                    key={p.sec}
                    type="button"
                    onClick={() =>
                      onUpdateLayer(cd.id, (prev) => ({
                        ...prev,
                        countdownMode: 'duration',
                        countdownDurationSec: p.sec,
                      }))
                    }
                    className={`rounded-lg border px-1.5 text-[11px] font-semibold tabular-nums transition-colors ${
                      isMobile ? 'min-h-[38px]' : 'h-7'
                    } ${
                      (cd.countdownDurationSec ?? 300) === p.sec
                        ? 'border-amber-500/70 bg-amber-500/15 text-amber-600 dark:text-amber-300'
                        : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            )}

            <label className="block">
              <span className="mb-1 block text-[11px] font-medium text-studio-muted">
                Mensagem ao zerar
              </span>
              <input
                type="text"
                value={cd.countdownFinishText ?? ''}
                onChange={(e) =>
                  onUpdateLayer(cd.id, (prev) => ({
                    ...prev,
                    countdownFinishText: e.target.value,
                  }))
                }
                placeholder="Ex.: FELIZ ANO NOVO!"
                className={inputCls}
              />
            </label>

            {isClock && (
              <label className="flex cursor-pointer items-center justify-between gap-2 pt-0.5 text-xs text-studio-text">
                <span>Mostrar visor digital</span>
                <input
                  type="checkbox"
                  checked={cd.countdownShowDigital !== false}
                  onChange={(e) =>
                    onUpdateLayer(cd.id, (prev) => ({
                      ...prev,
                      countdownShowDigital: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-blue-600"
                />
              </label>
            )}
          </div>
        );
      })}

      {countdownLayers.length > 0 && <ViradaShowControlCard compact />}

      {/* Church Profile 1-Click Auto-Fill Card (hidden on pure countdown clocks) */}
      {!isPureCountdown && (
      <div className="rounded-xl border border-studio-border bg-studio-surface p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-studio-text">
              <Building2 className="h-3.5 w-3.5 text-blue-500 shrink-0" />
              <span className="truncate">
                {kit.brandName?.trim() || 'Dados da Igreja'}
              </span>
            </div>
            <div className="mt-0.5 truncate text-[11px] text-studio-muted">
              {[kit.churchAddress?.trim(), kit.churchInstagram?.trim()]
                .filter(Boolean)
                .join(' · ') || 'Salve endereço e @ para preencher flyers em 1 toque'}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setProfileOpen((v) => !v)}
            className={`flex shrink-0 items-center gap-1 rounded-lg border border-studio-border bg-studio-bg px-2.5 text-[11px] font-medium text-studio-muted hover:text-studio-text whitespace-nowrap ${
              isMobile ? 'min-h-[40px]' : 'h-7'
            }`}
          >
            {profileOpen ? 'Fechar' : 'Editar dados'}
            {profileOpen ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {(analysis.hasChurchSlots || analysis.hasChurchPlaceholders) && (
          <button
            type="button"
            onClick={handleApplyChurchData}
            className={`mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-blue-500 active:scale-[0.98] whitespace-nowrap ${btnMin}`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Preencher dados da igreja no flyer
          </button>
        )}

        {fillNotice && (
          <div className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-emerald-400">
            <Check className="h-3.5 w-3.5 shrink-0" />
            <span>{fillNotice}</span>
          </div>
        )}

        {profileOpen && (
          <div className="mt-3 space-y-2 border-t border-studio-border pt-3">
            <label className="block">
              <span className="mb-1 block text-[11px] font-medium text-studio-muted">
                Nome da igreja
              </span>
              <input
                type="text"
                value={kit.brandName ?? ''}
                onChange={(e) => updateChurchProfile({ brandName: e.target.value })}
                placeholder="Ex.: Igreja Batista Nova Vida"
                className={inputCls}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-medium text-studio-muted">
                Endereço padrão
              </span>
              <input
                type="text"
                value={kit.churchAddress ?? ''}
                onChange={(e) => updateChurchProfile({ churchAddress: e.target.value })}
                placeholder="Ex.: Av. Brasil, 1200 · Centro"
                className={inputCls}
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="mb-1 block text-[11px] font-medium text-studio-muted">
                  Instagram
                </span>
                <input
                  type="text"
                  value={kit.churchInstagram ?? ''}
                  onChange={(e) => updateChurchProfile({ churchInstagram: e.target.value })}
                  placeholder="@suaigreja"
                  className={inputCls}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] font-medium text-studio-muted">
                  Horário padrão
                </span>
                <input
                  type="text"
                  value={kit.defaultTime ?? ''}
                  onChange={(e) => updateChurchProfile({ defaultTime: e.target.value })}
                  placeholder="Domingo · 19h"
                  className={inputCls}
                />
              </label>
            </div>
          </div>
        )}
      </div>
      )}

      {/* Detected Speaker Photo Slots */}
      {analysis.speakers.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] text-studio-muted">
            <span className="font-semibold text-studio-text">Foto do Preletor</span>
            <span className="font-mono tabular-nums">
              {analysis.speakers.length}{' '}
              {analysis.speakers.length === 1 ? 'retrato' : 'retratos'}
            </span>
          </div>
          <div className="space-y-2">
            {analysis.speakers.map((slot) => (
              <SpeakerQuickCard
                key={slot.layerId}
                layer={slot.layer}
                isMobile={isMobile}
                onSwap={() => onOpenSpeakerSwap(slot.layerId)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Smart Grouped Flyer Text Fields */}
      {groupedFields.length === 0 ? (
        <div className="rounded-xl border border-studio-border bg-studio-surface p-4 text-center">
          <p className="text-xs font-medium text-studio-text">
            Nenhum campo de texto detectado nesta arte
          </p>
          <p className="mt-1 text-[11px] text-studio-muted">
            Adicione um texto ou use o modo livre para editar elementos visuais.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedFields.map(([group, slots]) => (
            <div key={group} className="space-y-2 border-t border-studio-border pt-3 first:border-t-0 first:pt-0">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-studio-text">
                  {FLYER_GROUP_LABELS[group]}
                </span>
                <span className="font-mono text-[11px] tabular-nums text-studio-muted">
                  {slots.length}
                </span>
              </div>

              <div className="space-y-2.5">
                {slots.map((slot) => {
                  const isMultiLine =
                    slot.currentText.includes('\n') || slot.currentText.length > 36;
                  return (
                    <div key={slot.layerId} className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectLayer?.(slot.layerId)}
                          className="truncate text-left text-[11px] font-medium text-studio-muted hover:text-studio-text"
                        >
                          {slot.label}
                          {slot.isPsdRasterText && (
                            <span className="ml-1.5 opacity-65">· PSD</span>
                          )}
                        </button>
                        <button
                          type="button"
                          aria-label={slot.layer.visible ? 'Ocultar campo' : 'Mostrar campo'}
                          onClick={() =>
                            onUpdateLayer(slot.layerId, (prev) => ({
                              ...prev,
                              visible: !prev.visible,
                            }))
                          }
                          className={`flex shrink-0 items-center justify-center rounded-md text-studio-muted hover:text-studio-text ${
                            isMobile ? 'min-h-[36px] min-w-[36px]' : 'h-6 w-6'
                          }`}
                        >
                          {slot.layer.visible ? (
                            <Eye className="h-3.5 w-3.5" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5 opacity-50" />
                          )}
                        </button>
                      </div>

                      {isMultiLine ? (
                        <textarea
                          rows={2}
                          value={slot.currentText}
                          onFocus={() => onSelectLayer?.(slot.layerId)}
                          onChange={(e) =>
                            onUpdateLayer(slot.layerId, (prev) =>
                              updateQuickFlyerTextLayer(prev, e.target.value)
                            )
                          }
                          className={`${inputCls} resize-y`}
                        />
                      ) : (
                        <input
                          type="text"
                          value={slot.currentText}
                          onFocus={() => onSelectLayer?.(slot.layerId)}
                          onChange={(e) =>
                            onUpdateLayer(slot.layerId, (prev) =>
                              updateQuickFlyerTextLayer(prev, e.target.value)
                            )
                          }
                          className={inputCls}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
