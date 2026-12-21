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
  type BasicModeShortcutsConfig,
  type BasicModeTabsConfig,
} from '../../lib/basicModeConfig';
import type { OptionalModulesEnabled } from '../../lib/modulePrefs';

interface BasicModeSettingsPanelProps {
  config: BasicModeConfig;
  isBasicMode: boolean;
  onChange: (next: BasicModeConfig) => void;
  onSwitchToBasicMode: () => void;
  onSwitchToAdvancedMode?: () => void;
  modulesEnabled?: OptionalModulesEnabled;
}

interface ToggleOption<K extends string> {
  key: K;
  label: string;
  description: string;
  keys?: string[];
}

const TAB_OPTIONS: Array<ToggleOption<keyof BasicModeTabsConfig>> = [
  { key: 'songs', label: 'Músicas & Culto', description: 'Letras, lista de músicas e ordem do culto' },
  { key: 'bible', label: 'Bíblia Sagrada', description: 'Busca e projeção rápida de versículos' },
  { key: 'emet', label: 'Esboço Emet', description: 'Importação e projeção de esboços de pregação' },
  {
    key: 'studio',
    label: 'Estúdio de Artes',
    description: 'Criação e edição de artes/loops (artes já disponibilizadas continuam funcionando em Mídia & PIX)',
  },
  { key: 'notices', label: 'Avisos & Palco', description: 'Avisos, carrossel, contagem e recados ao palco' },
  { key: 'media', label: 'Mídia & PIX', description: 'Galeria de imagens/vídeos, slides PDF e PIX' },
  {
    key: 'instagramLive',
    label: 'Live Instagram (9:16)',
    description: 'Transmissão vertical para Instagram com câmera, áudio e sobreposições',
  },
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
    label: 'Atalho Live IG no topo',
    description: 'Botão rápido de Live Instagram na barra superior',
  },
  {
    key: 'quickSearch',
    label: 'Barra de Busca Rápida',
    description: 'Campo de pesquisa instantânea no topo do aplicativo',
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
  {
    key: 'modeSwitch',
    label: 'Botão Básico / Avançado no topo',
    description: 'Oculte para evitar troca acidental pelos voluntários (você ainda pode voltar aqui em Configurações)',
  },
  {
    key: 'themeToggle',
    label: 'Botão Claro / Escuro no topo',
    description: 'Atalho rápido de aparência na barra superior',
  },
  {
    key: 'sidebarCollapse',
    label: 'Recolher menu lateral',
    description: 'Botão para recolher/expandir a coluna esquerda de navegação',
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
    label: 'Botão de Busca e ajuda de atalhos no monitor',
    description: 'Botões de lupa e guia de teclas (?) na coluna direita ao vivo',
  },
  {
    key: 'lowerThirdAndAlerts',
    label: 'Rodapé (lower-third) e alerta ao palco',
    description: 'Faixa rápida de aviso/placa e envio de recados ao retorno',
  },
  {
    key: 'countdownAndPix',
    label: 'Contagem regressiva e PIX rápido',
    description: 'Atalhos de contagem e botão PIX no monitor',
  },
  {
    key: 'carouselControls',
    label: 'Controle do carrossel no monitor',
    description: 'Indicador e botão de parar carrossel quando ativo',
  },
  {
    key: 'dmxControls',
    label: 'Cenas rápidas DMX no monitor',
    description: 'Seletor de cena e blackout de iluminação na coluna direita',
  },
  {
    key: 'dmxAutomation',
    label: 'Automação automática de DMX',
    description: 'Sincroniza cenas com blackout, logo e abertura de músicas',
  },
];

const SHORTCUT_OPTIONS: Array<ToggleOption<keyof BasicModeShortcutsConfig>> = [
  {
    key: 'slideNavigation',
    keys: ['↑', '↓', 'PgUp', 'PgDn'],
    label: 'Avançar e voltar slides',
    description: 'Permite usar setas direcionais e Page Up / Page Down durante a projeção',
  },
  {
    key: 'projectorToggle',
    keys: ['F5'],
    label: 'Abrir / fechar Projetor',
    description: 'Liga ou desliga a janela do telão no segundo monitor pelo teclado',
  },
  {
    key: 'quickCommand',
    keys: ['Ctrl + K'],
    label: 'Busca Rápida Global',
    description: 'Abre o comando rápido de músicas, Bíblia e ações em qualquer tela',
  },
  {
    key: 'tabSwitching',
    keys: ['Alt + 1', 'Alt + 2'],
    label: 'Trocar entre Músicas e Bíblia',
    description: 'Atalhos rápidos para alternar entre as duas abas principais',
  },
  {
    key: 'jumpSlide',
    keys: ['1 – 9'],
    label: 'Saltar direto para slide 1 a 9',
    description: 'Pula instantaneamente para o slide numérico da projeção ativa',
  },
  {
    key: 'jumpSection',
    keys: ['Alt + 1–9'],
    label: 'Saltar para seção da música',
    description: 'Vai direto para Verso, Refrão ou Ponte da música aberta',
  },
  {
    key: 'blackout',
    keys: ['B'],
    label: 'Tela Preta (Blackout)',
    description: 'Escurece imediatamente o telão sem fechar a janela do projetor',
  },
  {
    key: 'clearText',
    keys: ['C'],
    label: 'Limpar Texto',
    description: 'Esconde somente as letras/versículos mantendo o fundo animado',
  },
  {
    key: 'logoMode',
    keys: ['L'],
    label: 'Tela de Logo / Espera',
    description: 'Alterna a tela de espera com a logomarca da igreja',
  },
  {
    key: 'pixOverlay',
    keys: ['P'],
    label: 'Projetar Ofertas / PIX',
    description: 'Envia a tela de dízimos e ofertas ao ar com uma tecla',
  },
  {
    key: 'shortcutsHelp',
    keys: ['?'],
    label: 'Abrir guia de atalhos',
    description: 'Mostra a janela de referência rápida com as teclas ativas',
  },
  {
    key: 'escapeClose',
    keys: ['Esc'],
    label: 'Fechar janelas e prévia expandida',
    description: 'Fecha modais ou sai do modo tela cheia local',
  },
];

function GroupQuickActions({
  enabled,
  total,
  onEnableAll,
  onDisableAll,
}: {
  enabled: number;
  total: number;
  onEnableAll: () => void;
  onDisableAll: () => void;
}) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      <button
        type="button"
        onClick={onEnableAll}
        disabled={enabled === total}
        className="text-[11px] font-medium text-blue-600 hover:underline disabled:cursor-not-allowed disabled:opacity-40 dark:text-blue-400"
      >
        Todos
      </button>
      <span className="text-studio-subtle" aria-hidden="true">
        ·
      </span>
      <button
        type="button"
        onClick={onDisableAll}
        disabled={enabled === 0}
        className="text-[11px] font-medium text-studio-muted hover:text-studio-text hover:underline disabled:cursor-not-allowed disabled:opacity-40"
      >
        Nenhum
      </button>
      <span className="ml-1 font-mono text-xs text-studio-muted tabular-nums">
        {enabled}/{total}
      </span>
    </div>
  );
}

export function BasicModeSettingsPanel({
  config,
  isBasicMode,
  onChange,
  onSwitchToBasicMode,
  onSwitchToAdvancedMode,
  modulesEnabled = { dmx: true, instagramLive: true, studio: true },
}: BasicModeSettingsPanelProps) {
  const activePresetId = detectBasicModePresetId(config);
  const counts = countBasicModeEnabled(config);
  const visibleTabOptions = TAB_OPTIONS.filter((opt) => {
    if (opt.key === 'dmx' && !modulesEnabled.dmx) return false;
    if (opt.key === 'instagramLive' && !modulesEnabled.instagramLive) return false;
    if (opt.key === 'studio' && !modulesEnabled.studio) return false;
    return true;
  });
  const visibleChromeOptions = CHROME_OPTIONS.filter((opt) => {
    if (opt.key === 'camera' && !modulesEnabled.instagramLive) return false;
    return true;
  });
  const visibleDirectorOptions = modulesEnabled.dmx
    ? DIRECTOR_OPTIONS
    : DIRECTOR_OPTIONS.filter((opt) => opt.key !== 'dmxControls' && opt.key !== 'dmxAutomation');
  const visibleTabEnabledCount = visibleTabOptions.filter((opt) => config.tabs[opt.key]).length;
  const visibleChromeEnabledCount = visibleChromeOptions.filter(
    (opt) => config.chrome[opt.key]
  ).length;
  const visibleDirectorEnabledCount = visibleDirectorOptions.filter(
    (opt) => config.director[opt.key]
  ).length;
  const visibleEditingEnabledCount = EDITING_OPTIONS.filter((opt) => config.editing[opt.key]).length;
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

  const setGroupAll = <G extends keyof BasicModeConfig>(group: G, value: boolean) => {
    const current = config[group];
    const nextGroup = { ...current };
    for (const k of Object.keys(current) as Array<keyof BasicModeConfig[G]>) {
      if (group === 'editing' && k === 'showChords') {
        nextGroup[k] = false as BasicModeConfig[G][typeof k];
        continue;
      }
      nextGroup[k] = value as BasicModeConfig[G][typeof k];
    }
    onChange({
      ...config,
      [group]: nextGroup,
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
            Escolha exatamente quais abas, botões, ferramentas e atalhos de teclado ficam liberados para operadores no Modo Básico. Fica salvo neste PC e acompanha o backup completo.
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

      {/* Mode context & live summary line */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-studio-border bg-studio-surface px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-studio-muted">
          <span className="font-semibold text-studio-text">{activePresetLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {counts.tabs.enabled}/{counts.tabs.total} abas
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {counts.chrome.enabled}/{counts.chrome.total} botões
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {visibleEditingEnabledCount}/{EDITING_OPTIONS.length} edição
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {counts.director.enabled}/{counts.director.total} monitor
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {counts.shortcuts.enabled}/{counts.shortcuts.total} atalhos
          </span>
        </div>

        {!isBasicMode ? (
          <button
            type="button"
            onClick={onSwitchToBasicMode}
            className="h-7 shrink-0 rounded-md border border-blue-500/40 bg-blue-600/10 px-2.5 text-xs font-medium text-blue-700 transition-colors hover:bg-blue-600/20 dark:text-blue-300 whitespace-nowrap"
          >
            Testar no Modo Básico
          </button>
        ) : (
          onSwitchToAdvancedMode && (
            <button
              type="button"
              onClick={onSwitchToAdvancedMode}
              className="h-7 shrink-0 rounded-md border border-studio-border bg-studio-elevated px-2.5 text-xs font-medium text-studio-text transition-colors hover:bg-studio-hover whitespace-nowrap"
            >
              Voltar ao Modo Avançado
            </button>
          )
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
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-studio-text">Abas do menu lateral</h2>
            <p className="mt-0.5 text-xs text-studio-muted">
              A aba Configurações permanece sempre visível para garantir acesso a estes ajustes.
            </p>
          </div>
          <GroupQuickActions
            enabled={visibleTabEnabledCount}
            total={visibleTabOptions.length}
            onEnableAll={() => setGroupAll('tabs', true)}
            onDisableAll={() => setGroupAll('tabs', false)}
          />
        </div>

        {noCoreTabsEnabled && (
          <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
            Músicas e Bíblia estão desmarcadas. Mesmo assim, a aba Configurações continuará acessível.
          </p>
        )}

        <div className="divide-y divide-studio-border-subtle rounded-xl border border-studio-border bg-studio-surface">
          {visibleTabOptions.map((opt) => (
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
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-studio-text">
              Botões das barras (lateral e topo)
            </h2>
            <p className="mt-0.5 text-xs text-studio-muted">
              O botão principal de projetar o telão permanece sempre visível.
            </p>
          </div>
          <GroupQuickActions
            enabled={visibleChromeEnabledCount}
            total={visibleChromeOptions.length}
            onEnableAll={() => setGroupAll('chrome', true)}
            onDisableAll={() => setGroupAll('chrome', false)}
          />
        </div>

        <div className="divide-y divide-studio-border-subtle rounded-xl border border-studio-border bg-studio-surface">
          {visibleChromeOptions.map((opt) => (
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

      {/* Group 3: Keyboard Shortcuts */}
      <section className="border-t border-studio-border-subtle pt-5 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-studio-text">Atalhos de teclado</h2>
            <p className="mt-0.5 text-xs text-studio-muted">
              Escolha quais teclas respondem no Modo Básico para evitar acionamentos acidentais durante o culto.
            </p>
          </div>
          <GroupQuickActions
            enabled={counts.shortcuts.enabled}
            total={counts.shortcuts.total}
            onEnableAll={() => setGroupAll('shortcuts', true)}
            onDisableAll={() => setGroupAll('shortcuts', false)}
          />
        </div>

        <div className="divide-y divide-studio-border-subtle rounded-xl border border-studio-border bg-studio-surface">
          {SHORTCUT_OPTIONS.map((opt) => (
            <label
              key={opt.key}
              className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-studio-hover"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-studio-text">{opt.label}</span>
                  {opt.keys && (
                    <span className="flex flex-wrap items-center gap-1">
                      {opt.keys.map((k) => (
                        <kbd
                          key={k}
                          className="rounded border border-studio-border bg-studio-bg px-1.5 py-0.5 font-mono text-[10px] font-semibold text-blue-700 dark:text-blue-300"
                        >
                          {k}
                        </kbd>
                      ))}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 text-[11px] text-studio-muted">{opt.description}</div>
              </div>
              <input
                type="checkbox"
                checked={config.shortcuts[opt.key]}
                onChange={() => toggleFlag('shortcuts', opt.key)}
                className="h-4 w-4 shrink-0 cursor-pointer rounded accent-blue-600"
              />
            </label>
          ))}
        </div>
      </section>

      {/* Group 4: Editing & Workspace Extras */}
      <section className="border-t border-studio-border-subtle pt-5 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-studio-text">Opções em Músicas e Bíblia</h2>
            <p className="mt-0.5 text-xs text-studio-muted">
              Libere ou proteja ferramentas de edição de slides, estilos visuais e traduções.
            </p>
          </div>
          <GroupQuickActions
            enabled={visibleEditingEnabledCount}
            total={EDITING_OPTIONS.length}
            onEnableAll={() => setGroupAll('editing', true)}
            onDisableAll={() => setGroupAll('editing', false)}
          />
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

      {/* Group 5: Live Director & DMX Automations */}
      <section className="border-t border-studio-border-subtle pt-5 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-studio-text">
              Painel do Monitor e automações
            </h2>
            <p className="mt-0.5 text-xs text-studio-muted">
              Define quais controles rápidos e automações aparecem na coluna direita ao vivo.
            </p>
          </div>
          <GroupQuickActions
            enabled={visibleDirectorEnabledCount}
            total={visibleDirectorOptions.length}
            onEnableAll={() => setGroupAll('director', true)}
            onDisableAll={() => setGroupAll('director', false)}
          />
        </div>

        <div className="divide-y divide-studio-border-subtle rounded-xl border border-studio-border bg-studio-surface">
          {visibleDirectorOptions.map((opt) => (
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
