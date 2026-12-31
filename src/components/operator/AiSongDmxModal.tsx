import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Lightbulb,
  Loader2,
  Play,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  DMX_SECTION_LABELS,
  buildZoneValuesFromRoleColors,
  extractSongSectionsForAi,
  materializeAiCueToScene,
  type DmxAiSongPlan,
  type DmxAiStylePreference,
} from '../../lib/dmxSongCue';
import { resolveZoneCalibration } from '../../lib/dmxUsbDriver';
import type {
  DmxLightingConfig,
  DmxRgbwValues,
  DmxScene,
  DmxZone,
  Song,
} from '../../types/worship';

interface AiSongDmxModalProps {
  open: boolean;
  songs: Song[];
  initialSongId?: string | null;
  dmxConfig: DmxLightingConfig;
  onClose: () => void;
  onPreviewLive: (
    zoneValues: Record<string, DmxRgbwValues>,
    fadeSeconds: number,
    masterDimmer: number
  ) => void;
  onApplyPlan: (payload: {
    songId: string;
    scenes: DmxScene[];
    sectionScenes: Record<string, string>;
    defaultSceneId: string;
    summary: string;
    estimatedBpm?: number;
  }) => void;
  onClearSongAiScenes: (songId: string) => void;
}

const STYLE_OPTIONS: Array<{
  id: DmxAiStylePreference;
  label: string;
  desc: string;
}> = [
  { id: 'equilibrado', label: 'Equilibrado', desc: 'Padrão culto moderno' },
  { id: 'intimista', label: 'Intimista', desc: 'Suave e profundo' },
  { id: 'dinamico', label: 'Dinâmico', desc: 'Alto contraste' },
  { id: 'celebracao', label: 'Celebração', desc: 'Energia e júbilo' },
];

function computeFixtureCss(
  vals: DmxRgbwValues | undefined,
  cal: { r: number; g: number; b: number; w: number }
): string {
  if (!vals || vals.dimmer <= 2) return 'rgb(20, 24, 34)';
  const f = Math.max(0, Math.min(1, vals.dimmer / 255));
  const r = Math.min(255, Math.round((vals.r * cal.r + vals.w * cal.r * 0.85) * f));
  const g = Math.min(255, Math.round((vals.g * cal.g + vals.w * cal.g * 0.82) * f));
  const b = Math.min(255, Math.round((vals.b * cal.b + vals.w * cal.b * 0.72) * f));
  return `rgb(${r}, ${g}, ${b})`;
}

function MiniStagePreview({
  zones,
  values,
  config,
}: {
  zones: DmxZone[];
  values: Record<string, DmxRgbwValues>;
  config: DmxLightingConfig;
}) {
  return (
    <div className="relative h-24 w-full overflow-hidden rounded-lg border border-studio-border-subtle bg-[#070A11]">
      <div className="pointer-events-none absolute inset-x-4 bottom-1 h-4 rounded-full bg-white/[0.03] blur-md" />
      <span className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 text-[9px] font-medium uppercase tracking-widest text-studio-subtle/60">
        Frente / Altar
      </span>
      {zones
        .filter((z) => z.enabled)
        .map((z) => {
          const cal = resolveZoneCalibration(z, config.rgbCalibration, config.groupCalibrations);
          const color = computeFixtureCss(values[z.id], cal);
          const vals = values[z.id];
          const intensity = vals ? vals.dimmer / 255 : 0;
          const left = `${Math.round((z.position?.x ?? 0.5) * 100)}%`;
          const top = `${Math.round((z.position?.y ?? 0.5) * 100)}%`;
          return (
            <span
              key={z.id}
              title={`${z.name} · ${Math.round(intensity * 100)}%`}
              className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/25"
              style={{
                left,
                top,
                backgroundColor: color,
                boxShadow:
                  intensity > 0.08 ? `0 0 ${Math.round(8 + intensity * 12)}px ${color}` : 'none',
              }}
            />
          );
        })}
    </div>
  );
}

export function AiSongDmxModal({
  open,
  songs,
  initialSongId,
  dmxConfig,
  onClose,
  onPreviewLive,
  onApplyPlan,
  onClearSongAiScenes,
}: AiSongDmxModalProps) {
  const [selectedSongId, setSelectedSongId] = useState<string>('');
  const [stylePref, setStylePref] = useState<DmxAiStylePreference>('equilibrado');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [plan, setPlan] = useState<DmxAiSongPlan | null>(null);
  const [previewingKey, setPreviewingKey] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const preferred =
      (initialSongId && songs.some((s) => s.id === initialSongId) ? initialSongId : '') ||
      songs[0]?.id ||
      '';
    setSelectedSongId(preferred);
    setError(null);
    setPlan(null);
    setPreviewingKey(null);
  }, [open, initialSongId, songs]);

  const song = useMemo(
    () => songs.find((s) => s.id === selectedSongId) ?? null,
    [songs, selectedSongId]
  );

  const detectedSections = useMemo(
    () => (song ? extractSongSectionsForAi(song) : []),
    [song]
  );

  if (!open) return null;

  const handleAnalyze = async () => {
    if (!song) return;
    setLoading(true);
    setError(null);
    setPreviewingKey(null);
    try {
      const fullLyrics = song.slides
        .map((sl) => (sl.section ? `[${sl.section}]\n${sl.text}` : sl.text))
        .join('\n\n')
        .slice(0, 3500);

      const res = await fetch('/api/ai/dmx-song-scenes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          song: {
            id: song.id,
            title: song.title,
            artist: song.artist,
            musicalKey: song.musicalKey,
            bpm: song.bpm,
            sections: detectedSections,
            fullLyrics,
          },
          zones: dmxConfig.zones
            .filter((z) => z.enabled)
            .map((z) => ({
              id: z.id,
              name: z.name,
              group: z.group,
              stageZone: z.stageZone,
              profile: z.profile,
              position: z.position,
            })),
          stylePreference: stylePref,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || 'Não foi possível analisar a música agora.');
        return;
      }
      setPlan(data as DmxAiSongPlan);
    } catch {
      setError('Sem conexão com o servidor para gerar as cenas. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const handleApply = () => {
    if (!song || !plan || plan.cues.length === 0) return;
    const materialized: DmxScene[] = [];
    const sectionScenes: Record<string, string> = {};
    for (const cue of plan.cues) {
      const sc = materializeAiCueToScene(song, cue, dmxConfig.zones);
      materialized.push(sc);
      sectionScenes[cue.sectionKey] = sc.id;
    }
    const defaultSceneId =
      sectionScenes.INTRO ||
      sectionScenes.VERSO ||
      materialized[0].id;

    onApplyPlan({
      songId: song.id,
      scenes: materialized,
      sectionScenes,
      defaultSceneId,
      summary: plan.summary,
      estimatedBpm: song.bpm ? undefined : plan.estimatedBpm,
    });
    onClose();
  };

  const hasExistingAiCues = Boolean(
    song?.dmxSectionScenes && Object.keys(song.dmxSectionScenes).length > 0
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Criar cenas DMX com IA"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-studio-border bg-studio-panel shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-studio-border bg-studio-rail px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-studio-text">
                Designer de Iluminação IA
              </h2>
              <p className="text-xs text-studio-muted">
                Analisa letra, clima, tom e estrutura da música para criar cenas por seção como um operador profissional
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-studio-muted transition hover:bg-studio-surface hover:text-studio-text"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Controls */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-[1.2fr_1fr]">
            <div className="space-y-2">
              <label className="text-xs font-medium text-studio-muted">
                Música para analisar
              </label>
              <select
                value={selectedSongId}
                onChange={(e) => {
                  setSelectedSongId(e.target.value);
                  setPlan(null);
                  setError(null);
                }}
                className="h-10 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-sm text-studio-text focus:border-amber-500 focus:outline-none"
              >
                {songs.length === 0 && <option value="">Nenhuma música cadastrada</option>}
                {songs.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                    {s.artist ? ` — ${s.artist}` : ''}
                    {s.musicalKey ? ` (${s.musicalKey})` : ''}
                  </option>
                ))}
              </select>

              {song && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-studio-muted">
                  <span>{detectedSections.length} seções detectadas:</span>
                  <span className="text-studio-body">
                    {detectedSections.map((s) => s.label).join(' · ')}
                  </span>
                  {song.bpm && (
                    <span className="font-mono text-amber-400 tabular-nums">{song.bpm} BPM</span>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-studio-muted">
                Direção artística
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {STYLE_OPTIONS.map((opt) => {
                  const active = stylePref === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setStylePref(opt.id)}
                      className={`rounded-lg border px-2.5 py-1.5 text-left transition ${
                        active
                          ? 'border-amber-500/70 bg-amber-500/15 text-amber-200'
                          : 'border-studio-border bg-studio-bg text-studio-body hover:bg-studio-surface'
                      }`}
                    >
                      <div className="text-xs font-semibold leading-tight">{opt.label}</div>
                      <div className="text-[10px] text-studio-muted">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={!song || loading}
              onClick={handleAnalyze}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-amber-500 px-4 text-sm font-semibold text-black transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analisando música e desenhando palco…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  {plan ? 'Gerar nova proposta' : 'Analisar e Criar Cenas'}
                </>
              )}
            </button>

            {song && hasExistingAiCues && (
              <button
                type="button"
                onClick={() => {
                  onClearSongAiScenes(song.id);
                  setPlan(null);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-500/35 bg-red-500/10 px-3 text-xs font-medium text-red-300 transition hover:bg-red-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remover cenas IA desta música
              </button>
            )}
          </div>

          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          {/* Existing AI summary hint when no new plan yet */}
          {!plan && song?.dmxAiSummary && (
            <div className="rounded-xl border border-studio-border-subtle bg-studio-bg p-3.5 text-xs text-studio-muted">
              <div className="mb-1 flex items-center gap-1.5 font-semibold text-amber-300">
                <Lightbulb className="h-3.5 w-3.5" />
                Projeto atual vinculado à música
              </div>
              <p className="leading-relaxed text-studio-body">{song.dmxAiSummary}</p>
            </div>
          )}

          {/* Generated Plan Preview */}
          {plan && (
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.06] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-amber-200">{plan.conceptTitle}</h3>
                    <p className="mt-1 max-w-2xl text-xs leading-relaxed text-studio-body">
                      {plan.summary}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5">
                      {plan.paletteHex.map((hex, i) => (
                        <span
                          key={`${hex}-${i}`}
                          title={hex}
                          className="h-5 w-5 rounded-full border border-white/25"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <div className="text-right text-[11px] text-studio-muted">
                      <div className="font-medium text-studio-text">{plan.estimatedMood}</div>
                      {plan.estimatedBpm && (
                        <div className="font-mono tabular-nums">~{plan.estimatedBpm} BPM</div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {plan.cues.map((cue) => {
                  const zoneVals = buildZoneValuesFromRoleColors(dmxConfig.zones, cue.roleColors);
                  const isPreviewing = previewingKey === cue.sectionKey;
                  const pct = Math.round((cue.masterDimmer / 255) * 100);
                  return (
                    <div
                      key={cue.sectionKey}
                      className={`flex flex-col justify-between gap-2.5 rounded-xl border p-3 transition ${
                        isPreviewing
                          ? 'border-amber-400/70 bg-amber-500/10'
                          : 'border-studio-border bg-studio-bg'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider"
                            style={{ color: cue.accentHex }}
                          >
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: cue.accentHex }}
                            />
                            {DMX_SECTION_LABELS[cue.sectionKey]}
                          </span>
                          <span className="font-mono text-[10px] text-studio-muted tabular-nums">
                            {pct}% · fade {cue.fadeSeconds.toFixed(1)}s
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-studio-text">{cue.name}</div>
                        <MiniStagePreview
                          zones={dmxConfig.zones}
                          values={zoneVals}
                          config={dmxConfig}
                        />
                        <p className="text-[11px] leading-snug text-studio-muted">
                          {cue.description}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setPreviewingKey(cue.sectionKey);
                          onPreviewLive(zoneVals, cue.fadeSeconds, cue.masterDimmer);
                        }}
                        className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-studio-border bg-studio-surface text-xs font-medium text-studio-body transition hover:border-amber-500/60 hover:text-amber-200"
                      >
                        <Play className="h-3 w-3" />
                        {isPreviewing ? 'Testando no palco' : 'Testar no palco'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-studio-border bg-studio-rail px-5 py-3.5">
          <span className="text-[11px] text-studio-muted">
            Ao salvar, as luzes trocam automaticamente quando você avança de seção (Verso → Refrão → Ponte → Final).
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-studio-border bg-studio-surface px-3.5 text-xs font-medium text-studio-body transition hover:bg-studio-bg"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={!plan || plan.cues.length === 0}
              onClick={handleApply}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-500 px-4 text-xs font-semibold text-black transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Check className="h-3.5 w-3.5" />
              Salvar e Vincular à Música
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
