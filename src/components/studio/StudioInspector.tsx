import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Copy,
  Lock,
  Plus,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import { THEME_PRESETS } from '../../data/themes';
import {
  STUDIO_CATEGORY_LABELS,
  STUDIO_COLOR_PALETTES,
  STUDIO_ENTRANCE_LABELS,
  STUDIO_FONT_LABELS,
  STUDIO_LOOP_LABELS,
  STUDIO_TRANSITION_LABELS,
  type StudioAgendaItem,
  type StudioArt,
  type StudioArtCategory,
  type StudioBackground,
  type StudioBgKind,
  type StudioEntranceAnim,
  type StudioFontFamily,
  type StudioLayer,
  type StudioLoopAnim,
  type StudioShapeVariant,
  type StudioTransition,
} from '../../types/studio';
import type {
  CustomMediaBg,
  InstagramConfig,
  PixOfferConfig,
  PresentationMediaItem,
} from '../../types/worship';

interface StudioInspectorProps {
  art: StudioArt;
  editMode: 'guided' | 'free';
  selectedLayer: StudioLayer | null;
  pixConfig: PixOfferConfig;
  instagramConfig: InstagramConfig;
  availableImages: Array<{ id: string; name: string; kind: 'image' | 'video' }>;
  onUpdateArt: (updater: (prev: StudioArt) => StudioArt) => void;
  onUpdateLayer: (layerId: string, updater: (prev: StudioLayer) => StudioLayer) => void;
  onDuplicateLayer: (layerId: string) => void;
  onDeleteLayer: (layerId: string) => void;
  onMoveLayerZ: (layerId: string, dir: 'up' | 'down') => void;
  onUploadMedia?: (files: FileList) => Promise<void>;
  customMedia: CustomMediaBg[];
  presentationMedia: PresentationMediaItem[];
}

function Label({ children }: { children: string }) {
  return (
    <label className="block text-[11px] font-medium text-studio-muted mb-1">
      {children}
    </label>
  );
}

const inputCls =
  'w-full rounded-md border border-studio-border bg-studio-surface px-2.5 py-1.5 text-xs text-studio-text outline-none focus:border-blue-500';
const selectCls =
  'w-full rounded-md border border-studio-border bg-studio-surface px-2 py-1.5 text-xs text-studio-text outline-none focus:border-blue-500';

export function StudioInspector({
  art,
  editMode,
  selectedLayer,
  pixConfig,
  instagramConfig,
  availableImages,
  onUpdateArt,
  onUpdateLayer,
  onDuplicateLayer,
  onDeleteLayer,
  onMoveLayerZ,
  onUploadMedia,
}: StudioInspectorProps) {
  const updateBg = (patch: Partial<StudioBackground>) => {
    onUpdateArt((prev) => ({
      ...prev,
      background: { ...prev.background, ...patch },
    }));
  };

  const applyPalette = (paletteId: string) => {
    const pal = STUDIO_COLOR_PALETTES.find((p) => p.id === paletteId);
    if (!pal) return;
    onUpdateArt((prev) => ({
      ...prev,
      accentColor: pal.accent,
      background: {
        ...prev.background,
        themeId: pal.themeId,
        gradientColors: pal.gradient,
        solidColor: pal.gradient[0],
      },
      layers: prev.layers.map((ly) => {
        if (ly.kind === 'badge') {
          return {
            ...ly,
            style: {
              ...ly.style,
              color: pal.muted,
              borderColor: pal.accent,
              bgColor: pal.accent,
            },
          };
        }
        if (ly.kind === 'shape' && ly.style.shapeVariant === 'line') {
          return { ...ly, style: { ...ly.style, bgColor: pal.accent } };
        }
        if (ly.kind === 'shape' && ly.style.shapeVariant === 'ring') {
          return { ...ly, style: { ...ly.style, borderColor: pal.accent } };
        }
        if (ly.kind === 'ticker') {
          return { ...ly, style: { ...ly.style, bgColor: pal.accent } };
        }
        if (ly.kind === 'agenda') {
          return { ...ly, style: { ...ly.style, accentColor: pal.accent } };
        }
        return ly;
      }),
    }));
  };

  const renderBackgroundControls = () => {
    const bg = art.background;
    return (
      <div className="space-y-3 border-t border-studio-border pt-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-studio-text">Fundo animado</span>
        </div>

        <div className="grid grid-cols-4 gap-1 rounded-md border border-studio-border bg-studio-panel p-0.5">
          {(
            [
              { id: 'theme', label: 'Tema' },
              { id: 'gradient', label: 'Degradê' },
              { id: 'solid', label: 'Cor' },
              { id: 'media', label: 'Mídia' },
            ] as Array<{ id: StudioBgKind; label: string }>
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => updateBg({ kind: opt.id })}
              className={`rounded px-1.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                bg.kind === opt.id
                  ? 'bg-blue-600 text-white'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {bg.kind === 'theme' && (
          <div>
            <Label>Tema animado (CMG / Efeitos)</Label>
            <select
              value={bg.themeId}
              onChange={(e) => updateBg({ themeId: e.target.value })}
              className={selectCls}
            >
              {THEME_PRESETS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {bg.kind === 'solid' && (
          <div>
            <Label>Cor de fundo</Label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={bg.solidColor}
                onChange={(e) => updateBg({ solidColor: e.target.value })}
                className="h-8 w-10 cursor-pointer rounded border border-studio-border bg-transparent"
              />
              <input
                type="text"
                value={bg.solidColor}
                onChange={(e) => updateBg({ solidColor: e.target.value })}
                className={`${inputCls} font-mono`}
              />
            </div>
          </div>
        )}

        {bg.kind === 'gradient' && (
          <div className="space-y-2">
            <div className="grid grid-cols-3 gap-2">
              {[0, 1, 2].map((idx) => (
                <div key={idx}>
                  <Label>{`Cor ${idx + 1}`}</Label>
                  <input
                    type="color"
                    value={bg.gradientColors[idx] ?? '#1d4ed8'}
                    onChange={(e) => {
                      const next: [string, string, string?] = [
                        bg.gradientColors[0],
                        bg.gradientColors[1],
                        bg.gradientColors[2] ?? bg.gradientColors[1],
                      ];
                      next[idx] = e.target.value;
                      updateBg({ gradientColors: next });
                    }}
                    className="h-8 w-full cursor-pointer rounded border border-studio-border bg-transparent"
                  />
                </div>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Estilo</Label>
                <select
                  value={bg.gradientStyle}
                  onChange={(e) =>
                    updateBg({ gradientStyle: e.target.value as 'linear' | 'radial' })
                  }
                  className={selectCls}
                >
                  <option value="linear">Linear</option>
                  <option value="radial">Radial</option>
                </select>
              </div>
              <div>
                <Label>{`Ângulo (${bg.gradientAngle}°)`}</Label>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={bg.gradientAngle}
                  onChange={(e) => updateBg({ gradientAngle: Number(e.target.value) })}
                  className="mt-2 w-full accent-blue-500"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs text-studio-body">
              <input
                type="checkbox"
                checked={bg.gradientAnimated}
                onChange={(e) => updateBg({ gradientAnimated: e.target.checked })}
                className="accent-blue-500"
              />
              Movimento contínuo suave
            </label>
          </div>
        )}

        {bg.kind === 'media' && (
          <div className="space-y-2">
            <div>
              <Label>Imagem ou vídeo da biblioteca</Label>
              <select
                value={bg.mediaId ?? ''}
                onChange={(e) => {
                  const chosen = availableImages.find((m) => m.id === e.target.value);
                  updateBg({
                    mediaId: chosen?.id ?? null,
                    mediaKind: chosen?.kind ?? 'image',
                  });
                }}
                className={selectCls}
              >
                <option value="">— Selecione uma mídia —</option>
                {availableImages.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.kind === 'video' ? '[Vídeo] ' : '[Img] '}
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            {onUploadMedia && (
              <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-md border border-dashed border-studio-border px-2.5 py-2 text-xs font-medium text-studio-body hover:border-blue-500 hover:text-studio-text">
                <Upload className="h-3.5 w-3.5" />
                Enviar imagem ou vídeo
                <input
                  type="file"
                  accept="image/*,video/*"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.length) void onUploadMedia(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <Label>{`Escurecer (${Math.round(bg.scrimOpacity * 100)}%)`}</Label>
            <input
              type="range"
              min={0}
              max={0.85}
              step={0.05}
              value={bg.scrimOpacity}
              onChange={(e) => updateBg({ scrimOpacity: Number(e.target.value) })}
              className="w-full accent-blue-500"
            />
          </div>
          <div>
            <Label>{`Desfoque (${bg.blurPx}px)`}</Label>
            <input
              type="range"
              min={0}
              max={20}
              step={1}
              value={bg.blurPx}
              onChange={(e) => updateBg({ blurPx: Number(e.target.value) })}
              className="w-full accent-blue-500"
            />
          </div>
        </div>
        {bg.kind === 'theme' && (
          <div>
            <Label>{`Velocidade do efeito (${bg.motionSpeed.toFixed(2)}x)`}</Label>
            <input
              type="range"
              min={0.25}
              max={2}
              step={0.05}
              value={bg.motionSpeed}
              onChange={(e) => updateBg({ motionSpeed: Number(e.target.value) })}
              className="w-full accent-blue-500"
            />
          </div>
        )}
      </div>
    );
  };

  const renderArtMetaControls = () => (
    <div className="space-y-3">
      <div>
        <Label>Nome da arte</Label>
        <input
          type="text"
          value={art.name}
          onChange={(e) => onUpdateArt((prev) => ({ ...prev, name: e.target.value }))}
          className={inputCls}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label>Categoria</Label>
          <select
            value={art.category}
            onChange={(e) =>
              onUpdateArt((prev) => ({ ...prev, category: e.target.value as StudioArtCategory }))
            }
            className={selectCls}
          >
            {(Object.keys(STUDIO_CATEGORY_LABELS) as StudioArtCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {STUDIO_CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label>Tempo no loop (s)</Label>
          <input
            type="number"
            min={3}
            max={600}
            value={art.defaultDurationSec}
            onChange={(e) =>
              onUpdateArt((prev) => ({
                ...prev,
                defaultDurationSec: Math.max(3, Math.min(600, Number(e.target.value) || 10)),
              }))
            }
            className={`${inputCls} font-mono tabular-nums`}
          />
        </div>
      </div>
      <div>
        <Label>Transição ao entrar no ar</Label>
        <select
          value={art.transition}
          onChange={(e) =>
            onUpdateArt((prev) => ({ ...prev, transition: e.target.value as StudioTransition }))
          }
          className={selectCls}
        >
          {(Object.keys(STUDIO_TRANSITION_LABELS) as StudioTransition[]).map((tr) => (
            <option key={tr} value={tr}>
              {STUDIO_TRANSITION_LABELS[tr]}
            </option>
          ))}
        </select>
      </div>
      <div>
        <Label>Paleta rápida</Label>
        <div className="grid grid-cols-3 gap-1.5">
          {STUDIO_COLOR_PALETTES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPalette(p.id)}
              className="flex items-center gap-1.5 rounded-md border border-studio-border bg-studio-surface px-2 py-1.5 text-[11px] text-studio-body hover:border-blue-500 hover:text-studio-text"
            >
              <span
                className="h-3 w-3 shrink-0 rounded-full"
                style={{ backgroundColor: p.accent }}
              />
              <span className="truncate">{p.name.split(' ')[0]}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const renderAgendaEditor = (layer: StudioLayer) => {
    const items = layer.agendaItems ?? [];
    const updateRow = (id: string, patch: Partial<StudioAgendaItem>) => {
      onUpdateLayer(layer.id, (prev) => ({
        ...prev,
        agendaItems: (prev.agendaItems ?? []).map((row) =>
          row.id === id ? { ...row, ...patch } : row
        ),
      }));
    };
    return (
      <div className="space-y-2">
        <div>
          <Label>Cabeçalho da agenda</Label>
          <input
            type="text"
            value={layer.agendaTitle ?? ''}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({ ...prev, agendaTitle: e.target.value }))
            }
            className={inputCls}
          />
        </div>
        <div className="space-y-1.5">
          {items.map((row) => (
            <div
              key={row.id}
              className="space-y-1 rounded-md border border-studio-border bg-studio-panel p-2"
            >
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={row.time}
                  placeholder="19H00"
                  onChange={(e) => updateRow(row.id, { time: e.target.value })}
                  className={`${inputCls} w-20 shrink-0 font-mono`}
                />
                <input
                  type="text"
                  value={row.label}
                  placeholder="Atividade"
                  onChange={(e) => updateRow(row.id, { label: e.target.value })}
                  className={inputCls}
                />
                <button
                  type="button"
                  onClick={() =>
                    onUpdateLayer(layer.id, (prev) => ({
                      ...prev,
                      agendaItems: (prev.agendaItems ?? []).filter((x) => x.id !== row.id),
                    }))
                  }
                  className="shrink-0 rounded p-1 text-studio-muted hover:text-red-500"
                  title="Remover item"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <input
                type="text"
                value={row.detail ?? ''}
                placeholder="Detalhe opcional"
                onChange={(e) => updateRow(row.id, { detail: e.target.value })}
                className={inputCls}
              />
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() =>
            onUpdateLayer(layer.id, (prev) => ({
              ...prev,
              agendaItems: [
                ...(prev.agendaItems ?? []),
                {
                  id: `ag-${Date.now().toString(36)}`,
                  time: '20H00',
                  label: 'Novo horário',
                  detail: '',
                },
              ],
            }))
          }
          className="flex w-full items-center justify-center gap-1 rounded-md border border-dashed border-studio-border px-2 py-1.5 text-xs font-medium text-studio-body hover:border-blue-500 hover:text-studio-text"
        >
          <Plus className="h-3.5 w-3.5" />
          Adicionar item
        </button>
      </div>
    );
  };

  const renderPixControls = (layer: StudioLayer) => {
    const useGlobal = layer.pixUseGlobal !== false;
    return (
      <div className="space-y-2">
        <label className="flex items-center gap-2 text-xs text-studio-body">
          <input
            type="checkbox"
            checked={useGlobal}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({ ...prev, pixUseGlobal: e.target.checked }))
            }
            className="accent-blue-500"
          />
          Usar chave PIX já configurada no Lumina
        </label>
        {useGlobal ? (
          <div className="rounded-md border border-studio-border bg-studio-panel px-2.5 py-2 text-[11px] text-studio-muted">
            {pixConfig.pixKey ? (
              <span>
                Chave ativa: <strong className="font-mono text-studio-text">{pixConfig.pixKey}</strong>
              </span>
            ) : (
              <span className="text-amber-500">
                Nenhuma chave PIX configurada em Mídia & Telas → PIX Oferta.
              </span>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <div>
              <Label>Chave PIX desta arte</Label>
              <input
                type="text"
                value={layer.pixKeyOverride ?? ''}
                onChange={(e) =>
                  onUpdateLayer(layer.id, (prev) => ({ ...prev, pixKeyOverride: e.target.value }))
                }
                placeholder="CPF, CNPJ, email ou celular"
                className={`${inputCls} font-mono`}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Favorecido</Label>
                <input
                  type="text"
                  value={layer.pixMerchantOverride ?? ''}
                  onChange={(e) =>
                    onUpdateLayer(layer.id, (prev) => ({
                      ...prev,
                      pixMerchantOverride: e.target.value,
                    }))
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <Label>Cidade</Label>
                <input
                  type="text"
                  value={layer.pixCityOverride ?? ''}
                  onChange={(e) =>
                    onUpdateLayer(layer.id, (prev) => ({
                      ...prev,
                      pixCityOverride: e.target.value,
                    }))
                  }
                  className={inputCls}
                />
              </div>
            </div>
          </div>
        )}
        <div>
          <Label>Legenda abaixo do QR</Label>
          <input
            type="text"
            value={layer.pixCaption ?? ''}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({ ...prev, pixCaption: e.target.value }))
            }
            className={inputCls}
          />
        </div>
        <label className="flex items-center gap-2 text-xs text-studio-body">
          <input
            type="checkbox"
            checked={Boolean(layer.pixShowKeyText)}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({ ...prev, pixShowKeyText: e.target.checked }))
            }
            className="accent-blue-500"
          />
          Mostrar texto da chave PIX
        </label>
      </div>
    );
  };

  const renderInstagramControls = (layer: StudioLayer) => {
    const useGlobal = layer.igUseGlobal !== false;
    return (
      <div className="space-y-2">
        <label className="flex items-center gap-2 text-xs text-studio-body">
          <input
            type="checkbox"
            checked={useGlobal}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({ ...prev, igUseGlobal: e.target.checked }))
            }
            className="accent-blue-500"
          />
          Usar @ já configurado no Lumina
        </label>
        {useGlobal ? (
          <div className="rounded-md border border-studio-border bg-studio-panel px-2.5 py-2 text-[11px] text-studio-muted">
            {instagramConfig.handle ? (
              <span>
                Perfil ativo:{' '}
                <strong className="font-mono text-studio-text">@{instagramConfig.handle.replace(/^@/, '')}</strong>
              </span>
            ) : (
              <span className="text-amber-500">
                Nenhum @ configurado em Mídia & Telas → Instagram.
              </span>
            )}
          </div>
        ) : (
          <div>
            <Label>@ do perfil nesta arte</Label>
            <input
              type="text"
              value={layer.igHandleOverride ?? ''}
              onChange={(e) =>
                onUpdateLayer(layer.id, (prev) => ({ ...prev, igHandleOverride: e.target.value }))
              }
              placeholder="@minhaigreja"
              className={`${inputCls} font-mono`}
            />
          </div>
        )}
        <div>
          <Label>Legenda abaixo do QR</Label>
          <input
            type="text"
            value={layer.igCaption ?? ''}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({ ...prev, igCaption: e.target.value }))
            }
            className={inputCls}
          />
        </div>
      </div>
    );
  };

  const renderCountdownControls = (layer: StudioLayer) => (
    <div className="space-y-2">
      <div>
        <Label>Modo de contagem</Label>
        <select
          value={layer.countdownMode ?? 'duration'}
          onChange={(e) =>
            onUpdateLayer(layer.id, (prev) => ({
              ...prev,
              countdownMode: e.target.value as 'duration' | 'target-time',
            }))
          }
          className={selectCls}
        >
          <option value="duration">Duração fixa (ex.: 5 min)</option>
          <option value="target-time">Horário alvo (ex.: 19:30)</option>
        </select>
      </div>
      {layer.countdownMode === 'target-time' ? (
        <div>
          <Label>Horário de início do culto</Label>
          <input
            type="time"
            value={layer.countdownTargetTime ?? '19:30'}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({ ...prev, countdownTargetTime: e.target.value }))
            }
            className={`${inputCls} font-mono tabular-nums`}
          />
        </div>
      ) : (
        <div>
          <Label>Duração em segundos</Label>
          <input
            type="number"
            min={10}
            max={7200}
            value={layer.countdownDurationSec ?? 300}
            onChange={(e) =>
              onUpdateLayer(layer.id, (prev) => ({
                ...prev,
                countdownDurationSec: Math.max(10, Number(e.target.value) || 300),
              }))
            }
            className={`${inputCls} font-mono tabular-nums`}
          />
        </div>
      )}
      <div>
        <Label>Texto ao zerar</Label>
        <input
          type="text"
          value={layer.countdownFinishText ?? ''}
          onChange={(e) =>
            onUpdateLayer(layer.id, (prev) => ({ ...prev, countdownFinishText: e.target.value }))
          }
          placeholder="SEJAM BEM-VINDOS!"
          className={inputCls}
        />
      </div>
    </div>
  );

  // ========================== MODO GUIADO ==========================
  if (editMode === 'guided') {
    const guidedLayers = art.layers
      .filter((ly) =>
        Boolean(ly.guidedRole) ||
        ly.kind === 'pix-qr' ||
        ly.kind === 'instagram-qr' ||
        ly.kind === 'countdown' ||
        ly.kind === 'agenda' ||
        ly.kind === 'ticker'
      )
      .sort((a, b) => a.y - b.y);

    return (
      <div className="space-y-4 p-4">
        <div>
          <h2 className="text-xs font-semibold text-studio-text">Edição rápida (Modo Guiado)</h2>
          <p className="mt-0.5 text-[11px] text-studio-muted">
            Altere textos, datas, QR Codes e fundo sem mexer no alinhamento.
          </p>
        </div>

        {renderArtMetaControls()}

        <div className="space-y-3 border-t border-studio-border pt-3">
          <span className="text-xs font-semibold text-studio-text">Campos da arte</span>
          {guidedLayers.length === 0 ? (
            <p className="text-xs text-studio-muted">
              Esta arte não possui campos guiados. Use o Modo Livre para editar camadas.
            </p>
          ) : (
            guidedLayers.map((ly) => (
              <div key={ly.id} className="space-y-1.5 border-b border-studio-border-subtle pb-3 last:border-b-0">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-studio-text">{ly.name}</span>
                  <label className="flex items-center gap-1 text-[11px] text-studio-muted">
                    <input
                      type="checkbox"
                      checked={ly.visible}
                      onChange={(e) =>
                        onUpdateLayer(ly.id, (prev) => ({ ...prev, visible: e.target.checked }))
                      }
                      className="accent-blue-500"
                    />
                    Mostrar
                  </label>
                </div>

                {(ly.kind === 'text' || ly.kind === 'badge' || ly.kind === 'ticker') && (
                  <textarea
                    rows={ly.kind === 'badge' ? 1 : 2}
                    value={ly.text ?? ''}
                    onChange={(e) =>
                      onUpdateLayer(ly.id, (prev) => ({ ...prev, text: e.target.value }))
                    }
                    className={`${inputCls} resize-y`}
                  />
                )}
                {ly.kind === 'pix-qr' && renderPixControls(ly)}
                {ly.kind === 'instagram-qr' && renderInstagramControls(ly)}
                {ly.kind === 'countdown' && renderCountdownControls(ly)}
                {ly.kind === 'agenda' && renderAgendaEditor(ly)}
              </div>
            ))
          )}
        </div>

        {renderBackgroundControls()}
      </div>
    );
  }

  // ========================== MODO LIVRE ==========================
  if (!selectedLayer) {
    return (
      <div className="space-y-4 p-4">
        <div>
          <h2 className="text-xs font-semibold text-studio-text">Arte e Fundo</h2>
          <p className="mt-0.5 text-[11px] text-studio-muted">
            Clique em uma camada no palco para ajustar posição, estilo e animações.
          </p>
        </div>
        {renderArtMetaControls()}
        {renderBackgroundControls()}
      </div>
    );
  }

  const ly = selectedLayer;
  const st = ly.style;
  const isTextLike = ly.kind === 'text' || ly.kind === 'badge' || ly.kind === 'ticker' || ly.kind === 'countdown';

  return (
    <div className="space-y-4 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <input
            type="text"
            value={ly.name}
            onChange={(e) => onUpdateLayer(ly.id, (prev) => ({ ...prev, name: e.target.value }))}
            className="w-full bg-transparent text-xs font-semibold text-studio-text outline-none focus:underline"
          />
          <div className="mt-0.5 text-[11px] text-studio-muted">Camada · {ly.kind}</div>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => onMoveLayerZ(ly.id, 'up')}
            className="rounded p-1 text-studio-muted hover:bg-studio-hover hover:text-studio-text"
            title="Trazer para frente"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onMoveLayerZ(ly.id, 'down')}
            className="rounded p-1 text-studio-muted hover:bg-studio-hover hover:text-studio-text"
            title="Enviar para trás"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onUpdateLayer(ly.id, (prev) => ({ ...prev, locked: !prev.locked }))}
            className="rounded p-1 text-studio-muted hover:bg-studio-hover hover:text-studio-text"
            title={ly.locked ? 'Desbloquear' : 'Bloquear'}
          >
            {ly.locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => onDuplicateLayer(ly.id)}
            className="rounded p-1 text-studio-muted hover:bg-studio-hover hover:text-studio-text"
            title="Duplicar camada"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteLayer(ly.id)}
            className="rounded p-1 text-studio-muted hover:bg-studio-hover hover:text-red-500"
            title="Excluir camada"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="space-y-2 border-t border-studio-border pt-3">
        <span className="text-[11px] font-semibold text-studio-text">Conteúdo</span>
        {(ly.kind === 'text' || ly.kind === 'badge' || ly.kind === 'ticker') && (
          <textarea
            rows={ly.kind === 'badge' ? 1 : 3}
            value={ly.text ?? ''}
            onChange={(e) => onUpdateLayer(ly.id, (prev) => ({ ...prev, text: e.target.value }))}
            className={`${inputCls} resize-y`}
          />
        )}
        {ly.kind === 'ticker' && (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label>{`Velocidade (${ly.tickerSpeedSec ?? 22}s)`}</Label>
              <input
                type="range"
                min={8}
                max={45}
                value={ly.tickerSpeedSec ?? 22}
                onChange={(e) =>
                  onUpdateLayer(ly.id, (prev) => ({
                    ...prev,
                    tickerSpeedSec: Number(e.target.value),
                  }))
                }
                className="w-full accent-blue-500"
              />
            </div>
            <div>
              <Label>Direção</Label>
              <select
                value={ly.tickerDirection ?? 'left'}
                onChange={(e) =>
                  onUpdateLayer(ly.id, (prev) => ({
                    ...prev,
                    tickerDirection: e.target.value as 'left' | 'right',
                  }))
                }
                className={selectCls}
              >
                <option value="left">Esquerda</option>
                <option value="right">Direita</option>
              </select>
            </div>
          </div>
        )}
        {(ly.kind === 'image' || ly.kind === 'video') && (
          <div className="space-y-2">
            <select
              value={ly.mediaId ?? ''}
              onChange={(e) => {
                const chosen = availableImages.find((m) => m.id === e.target.value);
                onUpdateLayer(ly.id, (prev) => ({
                  ...prev,
                  mediaId: chosen?.id ?? null,
                  mediaKind: chosen?.kind ?? prev.kind === 'video' ? 'video' : 'image',
                }));
              }}
              className={selectCls}
            >
              <option value="">— Selecione da biblioteca —</option>
              {availableImages.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.kind === 'video' ? '[Vídeo] ' : '[Img] '}
                  {m.name}
                </option>
              ))}
            </select>
            {onUploadMedia && (
              <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-md border border-dashed border-studio-border px-2.5 py-1.5 text-xs font-medium text-studio-body hover:border-blue-500">
                <Upload className="h-3.5 w-3.5" />
                Enviar mídia
                <input
                  type="file"
                  accept={ly.kind === 'video' ? 'video/*' : 'image/*'}
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.length) void onUploadMedia(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>
            )}
          </div>
        )}
        {ly.kind === 'shape' && (
          <div>
            <Label>Formato da forma</Label>
            <select
              value={st.shapeVariant ?? 'rect'}
              onChange={(e) =>
                onUpdateLayer(ly.id, (prev) => ({
                  ...prev,
                  style: { ...prev.style, shapeVariant: e.target.value as StudioShapeVariant },
                }))
              }
              className={selectCls}
            >
              <option value="rect">Retângulo / Cartão</option>
              <option value="circle">Círculo preenchido</option>
              <option value="ring">Aro / Moldura circular</option>
              <option value="line">Linha divisória</option>
            </select>
          </div>
        )}
        {ly.kind === 'pix-qr' && renderPixControls(ly)}
        {ly.kind === 'instagram-qr' && renderInstagramControls(ly)}
        {ly.kind === 'countdown' && renderCountdownControls(ly)}
        {ly.kind === 'agenda' && renderAgendaEditor(ly)}
      </div>

      {/* Geometry & Quick Align */}
      <div className="space-y-2 border-t border-studio-border pt-3">
        <span className="text-[11px] font-semibold text-studio-text">Posição e tamanho (%)</span>
        <div className="grid grid-cols-4 gap-1.5">
          {[
            { k: 'x', label: 'X' },
            { k: 'y', label: 'Y' },
            { k: 'width', label: 'L' },
            { k: 'height', label: 'A' },
          ].map(({ k, label }) => (
            <div key={k}>
              <Label>{label}</Label>
              <input
                type="number"
                step={0.5}
                value={Number(ly[k as 'x' | 'y' | 'width' | 'height'].toFixed(1))}
                onChange={(e) =>
                  onUpdateLayer(ly.id, (prev) => ({
                    ...prev,
                    [k]: Number(e.target.value) || 0,
                  }))
                }
                className={`${inputCls} px-1.5 text-center font-mono tabular-nums`}
              />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={() => onUpdateLayer(ly.id, (p) => ({ ...p, x: (100 - p.width) / 2 }))}
            className="rounded border border-studio-border py-1 text-[11px] text-studio-body hover:border-blue-500"
          >
            Centralizar H
          </button>
          <button
            type="button"
            onClick={() => onUpdateLayer(ly.id, (p) => ({ ...p, y: (100 - p.height) / 2 }))}
            className="rounded border border-studio-border py-1 text-[11px] text-studio-body hover:border-blue-500"
          >
            Centralizar V
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateLayer(ly.id, (p) => ({
                ...p,
                x: (100 - p.width) / 2,
                y: (100 - p.height) / 2,
              }))
            }
            className="rounded border border-studio-border py-1 text-[11px] text-studio-body hover:border-blue-500"
          >
            Centro total
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>{`Rotação (${ly.rotation}°)`}</Label>
            <input
              type="range"
              min={-180}
              max={180}
              value={ly.rotation}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({ ...p, rotation: Number(e.target.value) }))
              }
              className="w-full accent-blue-500"
            />
          </div>
          <div>
            <Label>{`Opacidade (${Math.round(ly.opacity * 100)}%)`}</Label>
            <input
              type="range"
              min={0.05}
              max={1}
              step={0.05}
              value={ly.opacity}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({ ...p, opacity: Number(e.target.value) }))
              }
              className="w-full accent-blue-500"
            />
          </div>
        </div>
      </div>

      {/* Typography */}
      {isTextLike && (
        <div className="space-y-2 border-t border-studio-border pt-3">
          <span className="text-[11px] font-semibold text-studio-text">Tipografia</span>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label>Fonte</Label>
              <select
                value={st.fontFamily ?? 'sans'}
                onChange={(e) =>
                  onUpdateLayer(ly.id, (p) => ({
                    ...p,
                    style: { ...p.style, fontFamily: e.target.value as StudioFontFamily },
                  }))
                }
                className={selectCls}
              >
                {(Object.keys(STUDIO_FONT_LABELS) as StudioFontFamily[]).map((f) => (
                  <option key={f} value={f}>
                    {STUDIO_FONT_LABELS[f]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>{`Tamanho (${(st.fontSizeCqw ?? 3).toFixed(1)})`}</Label>
              <input
                type="number"
                step={0.2}
                min={0.8}
                max={24}
                value={st.fontSizeCqw ?? 3}
                onChange={(e) =>
                  onUpdateLayer(ly.id, (p) => ({
                    ...p,
                    style: { ...p.style, fontSizeCqw: Math.max(0.8, Number(e.target.value) || 3) },
                  }))
                }
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={st.color ?? '#ffffff'}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  style: { ...p.style, color: e.target.value },
                }))
              }
              className="h-8 w-10 shrink-0 cursor-pointer rounded border border-studio-border bg-transparent"
            />
            <div className="flex flex-1 gap-1">
              {(
                [
                  { id: 'left', icon: AlignLeft },
                  { id: 'center', icon: AlignCenter },
                  { id: 'right', icon: AlignRight },
                ] as const
              ).map(({ id, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() =>
                    onUpdateLayer(ly.id, (p) => ({
                      ...p,
                      style: { ...p.style, textAlign: id },
                    }))
                  }
                  className={`flex flex-1 items-center justify-center rounded border py-1.5 ${
                    (st.textAlign ?? 'center') === id
                      ? 'border-blue-500 bg-blue-600/15 text-blue-500'
                      : 'border-studio-border text-studio-muted hover:text-studio-text'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-studio-body">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={Boolean(st.italic)}
                onChange={(e) =>
                  onUpdateLayer(ly.id, (p) => ({
                    ...p,
                    style: { ...p.style, italic: e.target.checked },
                  }))
                }
                className="accent-blue-500"
              />
              Itálico
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={Boolean(st.uppercase)}
                onChange={(e) =>
                  onUpdateLayer(ly.id, (p) => ({
                    ...p,
                    style: { ...p.style, uppercase: e.target.checked },
                  }))
                }
                className="accent-blue-500"
              />
              Maiúsculas
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={Boolean(st.textShadow)}
                onChange={(e) =>
                  onUpdateLayer(ly.id, (p) => ({
                    ...p,
                    style: { ...p.style, textShadow: e.target.checked },
                  }))
                }
                className="accent-blue-500"
              />
              Sombra
            </label>
          </div>
        </div>
      )}

      {/* Surface / Card */}
      <div className="space-y-2 border-t border-studio-border pt-3">
        <span className="text-[11px] font-semibold text-studio-text">Fundo, borda e canto</span>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>Cor de fundo</Label>
            <input
              type="color"
              value={st.bgColor && st.bgColor.startsWith('#') ? st.bgColor : '#0f172a'}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  style: { ...p.style, bgColor: e.target.value },
                }))
              }
              className="h-8 w-full cursor-pointer rounded border border-studio-border bg-transparent"
            />
          </div>
          <div>
            <Label>{`Opacidade fundo (${Math.round((st.bgOpacity ?? 0) * 100)}%)`}</Label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={st.bgOpacity ?? 0}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  style: { ...p.style, bgOpacity: Number(e.target.value) },
                }))
              }
              className="mt-2 w-full accent-blue-500"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>{`Borda (${st.borderWidth ?? 0}px)`}</Label>
            <input
              type="range"
              min={0}
              max={8}
              step={1}
              value={st.borderWidth ?? 0}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  style: { ...p.style, borderWidth: Number(e.target.value) },
                }))
              }
              className="w-full accent-blue-500"
            />
          </div>
          <div>
            <Label>{`Arredondar (${st.borderRadius ?? 0})`}</Label>
            <input
              type="range"
              min={0}
              max={120}
              step={2}
              value={st.borderRadius ?? 0}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  style: { ...p.style, borderRadius: Number(e.target.value) },
                }))
              }
              className="w-full accent-blue-500"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>Cor da borda</Label>
            <input
              type="color"
              value={st.borderColor && st.borderColor.startsWith('#') ? st.borderColor : '#60a5fa'}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  style: { ...p.style, borderColor: e.target.value },
                }))
              }
              className="h-8 w-full cursor-pointer rounded border border-studio-border bg-transparent"
            />
          </div>
          <div>
            <Label>{`Vidro / Blur (${st.backdropBlurPx ?? 0}px)`}</Label>
            <input
              type="range"
              min={0}
              max={24}
              step={2}
              value={st.backdropBlurPx ?? 0}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  style: { ...p.style, backdropBlurPx: Number(e.target.value) },
                }))
              }
              className="mt-2 w-full accent-blue-500"
            />
          </div>
        </div>
      </div>

      {/* Animations */}
      <div className="space-y-2 border-t border-studio-border pt-3">
        <span className="text-[11px] font-semibold text-studio-text">Animações</span>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>Entrada</Label>
            <select
              value={ly.anim.entrance}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  anim: { ...p.anim, entrance: e.target.value as StudioEntranceAnim },
                }))
              }
              className={selectCls}
            >
              {(Object.keys(STUDIO_ENTRANCE_LABELS) as StudioEntranceAnim[]).map((k) => (
                <option key={k} value={k}>
                  {STUDIO_ENTRANCE_LABELS[k]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label>Loop contínuo</Label>
            <select
              value={ly.anim.loop}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  anim: { ...p.anim, loop: e.target.value as StudioLoopAnim },
                }))
              }
              className={selectCls}
            >
              {(Object.keys(STUDIO_LOOP_LABELS) as StudioLoopAnim[]).map((k) => (
                <option key={k} value={k}>
                  {STUDIO_LOOP_LABELS[k]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>{`Atraso (${ly.anim.entranceDelayMs}ms)`}</Label>
            <input
              type="range"
              min={0}
              max={2000}
              step={50}
              value={ly.anim.entranceDelayMs}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  anim: { ...p.anim, entranceDelayMs: Number(e.target.value) },
                }))
              }
              className="w-full accent-blue-500"
            />
          </div>
          <div>
            <Label>{`Ciclo loop (${ly.anim.loopDurationSec.toFixed(1)}s)`}</Label>
            <input
              type="range"
              min={1.5}
              max={10}
              step={0.5}
              value={ly.anim.loopDurationSec}
              onChange={(e) =>
                onUpdateLayer(ly.id, (p) => ({
                  ...p,
                  anim: { ...p.anim, loopDurationSec: Number(e.target.value) },
                }))
              }
              className="w-full accent-blue-500"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
