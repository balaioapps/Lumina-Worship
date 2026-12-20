import { Check, Lock, RotateCcw } from 'lucide-react';
import {
  BASIC_MODE_PRESETS,
  cloneBasicModeConfig,
  countBasicModeEnabled,
  DEFAULT_BASIC_MODE_CONFIG,
  detectBasicModePresetId,
  type BasicModeChromeConfig,
  type BasicModeConfig,
  type BasicModeDirectorConfig,
  type BasicModeEditingConfig,
  type BasicModeTabsConfig,
} from '../../lib/basicModeConfig';

interface BasicModeSettingsPanelProps {
  config: BasicModeConfig;
  isBasicMode: boolean;
  onChange: (next: BasicModeConfig) => void;
  onSwitchToBasicMode: () => void;
}

interface ToggleOption<K extends string> {
  key: K;
  label: string;
  description: string;
}

const TAB_OPTIONS: Array<ToggleOption<keyof BasicModeTabsConfig>> = [
  { key: 'songs', label: 'Músicas & Culto', description: 'Letras, lista de músicas e ordem do culto' },
  { key: 'bible', label: 'Bíblia Sagrada', description: 'Busca e projeção rápida de versículos' },
  { key: 'emet', label: 'Esboço Emet', description: 'Importação e projeção de esboços de pregação' },
  { key: 'notices', label: 'Avisos & Palco', description: 'Avisos, carrossel, contagem e recados ao palco' },
  { key: 'media', label: 'Mídia & PIX', description: 'Galeria de imagens/vídeos, slides PDF e PIX' },
  { key: 'themes', label: 'Temas & Fundos', description: 'Fundos animados, logo e estilos de texto' },
  { key: 'escalas', label: 'Escalas de Mídia', description: 'Voluntários e escalas da equipe' },
  { key: 'dmx', label: 'Iluminação DMX', description: 'Console, cenas e controle dos refletores' },
];

const CHROME_OPTIONS: Array<ToggleOption<keyof BasicModeChromeConfig>> = [
  {
    key: 'onlineSearch',
    label: 'Buscar Letras Online',
    description: 'Atalho na barra lateral para pesquisar e importar letras',
  },
  {
    key: 'remoteControl',
    label: 'Controle Remoto',
    description: 'QR Code e pareamento do celular na barra lateral',
  },
  {
    key: 'camera',
    label: 'Câmera ao Vivo',
    description: 'Botão de câmera no cabeçalho superior',
  },
  {
    key: 'quickSearch',
    label: 'Busca Rápida (Ctrl+K)',
    description: 'Pesquisa instantânea de músicas e versículos no topo',
  },
  {
    key: 'stageOutput',
    label: 'Retorno de Palco',
    description: 'Controle da tela de retorno dos músicos (desktop e navegador)',
  },
  {
    key: 'updates',
    label: 'Atualizações do aplicativo',
    description: 'Botão de atualização no app desktop mesmo sem versão nova',
  },
  {
    key: 'emetPcButton',
    label: 'Alternar para Emet PC',
    description: 'Atalho discreto no rodapé da barra lateral para abrir a Bíblia de Estudo',
  },
];

const EDITING_OPTIONS: Array<ToggleOption<keyof BasicModeEditingConfig>> = [
  {
    key: 'importAndBackup',
    label: 'Importar e Backup rápido',
    description: 'Atalhos de importação em lote e backup na lista de músicas',
  },
  {
    key: 'serviceDuplicateShare',
    label: 'Duplicar e compartilhar roteiro',
    description: 'Duplicar culto, copiar para WhatsApp e imprimir PDF',
  },
  {
    key: 'songVisualBar',
    label: 'Fundo e fonte por música',
    description: 'Barra para vincular tema, vídeo e tipografia a cada música',
  },
  {
    key: 'slideEditing',
    label: 'Reordenar, duplicar e excluir slides',
    description: 'Arrastar slides para mudar ordem e remover/duplicar estrofes',
  },
  {
    key: 'showChords',
    label: 'Exibir cifras nos slides',
    description: 'Mostra a linha de acordes acima da letra na lista de slides',
  },
  {
    key: 'slideInspector',
    label: 'Inspetor de estilo do slide',
    description: 'Destaque itálico palavra por palavra e alinhamento por slide',
  },
  {
    key: 'bibleCompareAndSplit',
    label: 'Dividir versículos e 2 traduções',
    description: 'Paginação automática de textos longos e comparação lado a lado',
  },
  {
    key: 'bibleOffline',
    label: 'Gerenciador de Bíblia Offline',
    description: 'Botão para baixar e gerenciar traduções sem internet',
  },
];

const DIRECTOR_OPTIONS: Array<ToggleOption<keyof BasicModeDirectorConfig>> = [
  {
    key: 'quickSearchAndShortcuts',
    label: 'Busca rápida e ajuda de atalhos (?)',
    description: 'Atalho Ctrl+K e modal com a lista de teclas no monitor',
  },
  {
    key: 'lowerThirdAndAlerts',
    label: 'Rodapé (lower-third) e alerta ao palco',
    description: 'Faixa rápida de aviso/placa e envio de recados ao retorno',
  },
  {
    key: 'countdownAndPix',
    label: 'Contagem regressiva e PIX rápido',
    description: 'Atalhos de contagem e botão PIX (P) no monitor',
  },
  {
    key: 'carouselControls',
    label: 'Controle do carrossel no monitor',
    description: 'Indicador e botão de parar carrossel quando ativo',
  },
  {
    key: 'dmxControls',
    label: 'Cenas rápidas DMX no monitor',
    description: 'Seletor de cena, blackout e atalhos numéricos 1–9',
  },
  {
    key: 'dmxAutomation',
    label: 'Automação automática de DMX',
    description: 'Sincroniza cenas com blackout, logo e abertura de músicas',
  },
];

export function BasicModeSettingsPanel({
  config,
  isBasicMode,
  onChange,
  onSwitchToBasicMode,
}: BasicModeSettingsPanelProps) {
  const activePresetId = detectBasicModePresetId(config);
  const counts = countBasicModeEnabled(config);
  const isDefault = activePresetId === 'essential';
  const noCoreTabsEnabled = !config.tabs.songs && !config.tabs.bible;

  const toggleFlag = <G extends keyof BasicModeConfig>(
    group: G,
    key: keyof BasicModeConfig[G]
  ) => {
    onChange({
      ...config,
      [group]: {
        ...config[group],
        [key]: !config[group][key],
      },
    });
  };

  const activePresetLabel =
    activePresetId === 'custom'
      ? 'Personalizado'
      : (BASIC_MODE_PRESETS.find((p) => p.id === activePresetId)?.name ?? 'Personalizado');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-studio-border pb-4">
        <div>
          <h1 className="text-lg font-semibold text-studio-text">Personalizar Modo Básico</h1>
          <p className="mt-1 text-xs text-studio-muted">
            Escolha exatamente quais abas, botões e ferramentas ficam visíveis para operadores no Modo Básico. Fica salvo neste PC e acompanha o backup completo.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onChange(cloneBasicModeConfig(DEFAULT_BASIC_MODE_CONFIG))}
          disabled={isDefault}
          className="flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-surface px-3 text-xs font-medium text-studio-body transition-colors hover:bg-studio-elevated hover:text-studio-text disabled:cursor-not-allowed disabled:opacity-45"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Restaurar padrão
        </button>
      </div>

      {/* Mode context & live summary line (unboxed metadata with tabular figures) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-studio-border bg-studio-surface px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-studio-muted">
          <span className="font-semibold text-studio-text">{activePresetLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {counts.tabs.enabled} de {counts.tabs.total} abas
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {counts.chrome.enabled} de {counts.chrome.total} botões
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {counts.editing.enabled} de {counts.editing.total} edição
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {counts.director.enabled} de {counts.director.total} monitor
          </span>
        </div>

        {!isBasicMode && (
          <button
            type="button"
            onClick={onSwitchToBasicMode}
            className="h-7 shrink-0 rounded-md border border-blue-500/40 bg-blue-600/10 px-2.5 text-xs font-medium text-blue-700 transition-colors hover:bg-blue-600/20 dark:text-blue-300 whitespace-nowrap"
          >
            Testar no Modo Básico
          </button>
        )}
      </div>

      {/* Ready-made Presets */}
      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-studio-text">Perfis prontos</h2>
          <p className="mt-0.5 text-xs text-studio-muted">
            Comece com uma combinação rápida e depois ajuste qualquer item manualmente abaixo.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
          {BASIC_MODE_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChange(cloneBasicModeConfig(preset.config))}
                aria-pressed={active}
                className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                  active
                    ? 'border-blue-500/70 bg-blue-600/10 text-studio-text'
                    : 'border-studio-border bg-studio-surface text-studio-body hover:bg-studio-elevated hover:text-studio-text'
                }`}
              >
                <div className="min-w-0">
                  <div
                    className={`text-xs font-semibold ${
                      active ? 'text-blue-700 dark:text-blue-300' : 'text-studio-text'
                    }`}
                  >
                    {preset.name}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-studio-muted">
                    {preset.description}
                  </p>
                </div>
                {active && (
                  <Check
                    className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Group 1: Sidebar Tabs */}
      <section className="border-t border-studio-border-subtle pt-5 space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-studio-text">Abas do menu lateral</h2>
            <p className="mt-0.5 text-xs text-studio-muted">
              A aba Configurações permanece sempre visível para garantir acesso a estes ajustes.
            </p>
          </div>
          <span className="shrink-0 font-mono text-xs text-studio-muted tabular-nums">
            {counts.tabs.enabled}/{counts.tabs.total}
          </span>
        </div>

        {noCoreTabsEnabled && (
          <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
            Músicas e Bíblia estão desmarcadas. Mesmo assim, a aba Configurações continuará acessível.
          </p>
        )}

        <div className="divide-y divide-studio-border-subtle rounded-xl border border-studio-border bg-studio-surface">
          {TAB_OPTIONS.map((opt) => (
            <label
              key={opt.key}
              className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-studio-hover"
            >
              <div className="min-w-0">
                <div className="text-xs font-medium text-studio-text">{opt.label}</div>
                <div className="mt-0.5 text-[11px] text-studio-muted">{opt.description}</div>
              </div>
              <input
                type="checkbox"
                checked={config.tabs[opt.key]}
                onChange={() => toggleFlag('tabs', opt.key)}
                className="h-4 w-4 shrink-0 cursor-pointer rounded accent-blue-600"
              />
            </label>
          ))}
          <div className="flex items-center justify-between gap-4 px-4 py-3 opacity-80">
            <div className="min-w-0">
              <div className="text-xs font-medium text-studio-text">Configurações</div>
              <div className="mt-0.5 text-[11px] text-studio-muted">
                Mantida ativa para evitar bloqueio acidental da personalização e backups
              </div>
            </div>
            <span className="flex shrink-0 items-center gap-1 text-[11px] font-medium text-studio-muted whitespace-nowrap">
              <Lock className="h-3 w-3" aria-hidden="true" />
              Sempre visível
            </span>
          </div>
        </div>
      </section>

      {/* Group 2: Chrome Buttons */}
      <section className="border-t border-studio-border-subtle pt-5 space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-studio-text">
              Botões das barras (lateral e topo)
            </h2>
            <p className="mt-0.5 text-xs text-studio-muted">
              O botão principal de projetar o telão (F5) permanece sempre visível.
            </p>
          </div>
          <span className="shrink-0 font-mono text-xs text-studio-muted tabular-nums">
            {counts.chrome.enabled}/{counts.chrome.total}
          </span>
        </div>

        <div className="divide-y divide-studio-border-subtle rounded-xl border border-studio-border bg-studio-surface">
          {CHROME_OPTIONS.map((opt) => (
            <label
              key={opt.key}
              className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-studio-hover"
            >
              <div className="min-w-0">
                <div className="text-xs font-medium text-studio-text">{opt.label}</div>
                <div className="mt-0.5 text-[11px] text-studio-muted">{opt.description}</div>
              </div>
              <input
                type="checkbox"
                checked={config.chrome[opt.key]}
                onChange={() => toggleFlag('chrome', opt.key)}
                className="h-4 w-4 shrink-0 cursor-pointer rounded accent-blue-600"
              />
            </label>
          ))}
        </div>
      </section>

      {/* Group 3: Editing & Workspace Extras */}
      <section className="border-t border-studio-border-subtle pt-5 space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-studio-text">Opções em Músicas e Bíblia</h2>
            <p className="mt-0.5 text-xs text-studio-muted">
              Libere ou proteja ferramentas de edição de slides, cifras, estilos e traduções.
            </p>
          </div>
          <span className="shrink-0 font-mono text-xs text-studio-muted tabular-nums">
            {counts.editing.enabled}/{counts.editing.total}
          </span>
        </div>

        <div className="divide-y divide-studio-border-subtle rounded-xl border border-studio-border bg-studio-surface">
          {EDITING_OPTIONS.map((opt) => (
            <label
              key={opt.key}
              className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-studio-hover"
            >
              <div className="min-w-0">
                <div className="text-xs font-medium text-studio-text">{opt.label}</div>
                <div className="mt-0.5 text-[11px] text-studio-muted">{opt.description}</div>
              </div>
              <input
                type="checkbox"
                checked={config.editing[opt.key]}
                onChange={() => toggleFlag('editing', opt.key)}
                className="h-4 w-4 shrink-0 cursor-pointer rounded accent-blue-600"
              />
            </label>
          ))}
        </div>
      </section>

      {/* Group 4: Live Director & DMX Automations */}
      <section className="border-t border-studio-border-subtle pt-5 space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-studio-text">
              Painel do Monitor e automações
            </h2>
            <p className="mt-0.5 text-xs text-studio-muted">
              Define quais controles rápidos e atalhos aparecem na coluna direita ao vivo.
            </p>
          </div>
          <span className="shrink-0 font-mono text-xs text-studio-muted tabular-nums">
            {counts.director.enabled}/{counts.director.total}
          </span>
        </div>

        <div className="divide-y divide-studio-border-subtle rounded-xl border border-studio-border bg-studio-surface">
          {DIRECTOR_OPTIONS.map((opt) => (
            <label
              key={opt.key}
              className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-studio-hover"
            >
              <div className="min-w-0">
                <div className="text-xs font-medium text-studio-text">{opt.label}</div>
                <div className="mt-0.5 text-[11px] text-studio-muted">{opt.description}</div>
              </div>
              <input
                type="checkbox"
                checked={config.director[opt.key]}
                onChange={() => toggleFlag('director', opt.key)}
                className="h-4 w-4 shrink-0 cursor-pointer rounded accent-blue-600"
              />
            </label>
          ))}
        </div>
      </section>
    </div>
  );
}
