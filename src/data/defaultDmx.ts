import type {
  DmxFixtureProfile,
  DmxGroupCalibration,
  DmxLightingConfig,
  DmxRgbwValues,
  DmxScene,
  DmxZone,
} from '../types/worship';

export const DEFAULT_DMX_ZONES: DmxZone[] = [
  {
    id: 'zone-front',
    name: 'Palco Frente',
    startAddress: 1,
    profile: 'dimmer-rgbw-5ch',
    enabled: true,
  },
  {
    id: 'zone-back',
    name: 'Contra-Luz',
    startAddress: 9,
    profile: 'dimmer-rgbw-5ch',
    enabled: true,
  },
  {
    id: 'zone-pulpit',
    name: 'Púlpito',
    startAddress: 17,
    profile: 'dimmer-rgbw-5ch',
    enabled: true,
  },
  {
    id: 'zone-wall',
    name: 'Fundo LED',
    startAddress: 25,
    profile: 'rgbw-4ch',
    enabled: true,
  },
];

export const DMX_PROFILE_CHANNEL_COUNT: Record<DmxFixtureProfile, number> = {
  'rgb-3ch': 3,
  'rgbw-4ch': 4,
  'dimmer-rgbw-5ch': 5,
  'dimmer-rgb-00-strobe-7ch': 7,
  'par-7ch': 7,
};

export const DMX_PROFILE_LABELS: Record<DmxFixtureProfile, string> = {
  'rgb-3ch': '3ch (RGB)',
  'rgbw-4ch': '4ch (RGBW)',
  'dimmer-rgbw-5ch': '5ch (Dimmer + RGBW)',
  'dimmer-rgb-00-strobe-7ch': '7ch (Dimmer + RGB + 0 + 0 + Strobe)',
  'par-7ch': '7ch PAR LED (Dim + RGBW + Strobe/Macro)',
};

export const DMX_PROFILE_MD_LABELS: Record<DmxFixtureProfile, string> = {
  'rgb-3ch': '3ch (RGB)',
  'rgbw-4ch': '4ch (RGBW)',
  'dimmer-rgbw-5ch': '5ch (Dimmer + RGBW)',
  'dimmer-rgb-00-strobe-7ch': '7ch (Dimmer + RGB + 0 + 0 + Strobe)',
  'par-7ch': '7ch (PAR LED Strobe)',
};

export const LUZDMX_STAGE_V1_GROUP_CALIBRATIONS: Record<string, DmxGroupCalibration> = {
  altar: { label: 'Altar', r: 0.25, g: 1.0, b: 1.0, w: 1.0 },
  uSurround: { label: 'Laterais / Fundo (U-Surround)', r: 1.0, g: 1.0, b: 1.0, w: 1.0 },
};

/**
 * 14-fixture Luz DMX Stage v1 layout (Universo 1 · CH 1 até CH 183).
 * Inclui compartilhamento intencional de endereços no Altar:
 * - Altar 1 e Altar 4 em CH 1
 * - Altar 2 e Altar 3 em CH 17
 * E endereços espaçados de 16 em 16: CH 1, 17, 33, 49, 65, 81, 97, 113, 129, 145, 161, 177.
 */
export const LUZDMX_STAGE_V1_ZONES: DmxZone[] = [
  { id: 'altar-1', name: 'Altar 1', startAddress: 1, profile: 'dimmer-rgb-00-strobe-7ch', enabled: true, group: 'altar' },
  { id: 'altar-2', name: 'Altar 2', startAddress: 17, profile: 'dimmer-rgb-00-strobe-7ch', enabled: true, group: 'altar' },
  { id: 'altar-3', name: 'Altar 3', startAddress: 17, profile: 'dimmer-rgb-00-strobe-7ch', enabled: true, group: 'altar' },
  { id: 'altar-4', name: 'Altar 4', startAddress: 1, profile: 'dimmer-rgb-00-strobe-7ch', enabled: true, group: 'altar' },
  { id: 'lateral-esq-1', name: 'Lateral Esq 1', startAddress: 33, profile: 'dimmer-rgb-00-strobe-7ch', enabled: true, group: 'uSurround' },
  { id: 'lateral-esq-2', name: 'Lateral Esq 2', startAddress: 49, profile: 'dimmer-rgb-00-strobe-7ch', enabled: true, group: 'uSurround' },
  { id: 'lateral-esq-3', name: 'Lateral Esq 3', startAddress: 65, profile: 'dimmer-rgb-00-strobe-7ch', enabled: true, group: 'uSurround' },
  { id: 'lateral-esq-4', name: 'Lateral Esq 4', startAddress: 81, profile: 'dimmer-rgb-00-strobe-7ch', enabled: true, group: 'uSurround' },
  { id: 'fundo-1', name: 'Fundo 1', startAddress: 97, profile: 'dimmer-rgb-00-strobe-7ch', enabled: true, group: 'uSurround' },
  { id: 'fundo-2', name: 'Fundo 2', startAddress: 113, profile: 'dimmer-rgb-00-strobe-7ch', enabled: true, group: 'uSurround' },
  { id: 'lateral-dir-4', name: 'Lateral Dir 4', startAddress: 129, profile: 'dimmer-rgb-00-strobe-7ch', enabled: true, group: 'uSurround' },
  { id: 'lateral-dir-3', name: 'Lateral Dir 3', startAddress: 145, profile: 'dimmer-rgb-00-strobe-7ch', enabled: true, group: 'uSurround' },
  { id: 'lateral-dir-2', name: 'Lateral Dir 2', startAddress: 161, profile: 'dimmer-rgb-00-strobe-7ch', enabled: true, group: 'uSurround' },
  { id: 'lateral-dir-1', name: 'Lateral Dir 1', startAddress: 177, profile: 'dimmer-rgb-00-strobe-7ch', enabled: true, group: 'uSurround' },
];

export const DEFAULT_DMX_SCENES: DmxScene[] = [
  {
    id: 'scene-recepcao',
    name: 'Entrada / Recepção',
    description: 'Branco quente acolhedor para chegada da igreja',
    accentHex: '#F59E0B',
    fadeSeconds: 2.0,
    masterDimmer: 215,
    builtin: true,
    zones: {
      'zone-front': { dimmer: 220, r: 255, g: 195, b: 110, w: 220, strobe: 0 },
      'zone-back': { dimmer: 165, r: 255, g: 160, b: 60, w: 80, strobe: 0 },
      'zone-pulpit': { dimmer: 180, r: 255, g: 215, b: 140, w: 200, strobe: 0 },
      'zone-wall': { dimmer: 170, r: 245, g: 150, b: 40, w: 90, strobe: 0 },
    },
  },
  {
    id: 'scene-louvor',
    name: 'Louvor Quente',
    description: 'Âmbar vibrante e contra-luz azul real para celebração',
    accentHex: '#EA580C',
    fadeSeconds: 1.2,
    masterDimmer: 255,
    builtin: true,
    zones: {
      'zone-front': { dimmer: 245, r: 255, g: 170, b: 50, w: 180, strobe: 0 },
      'zone-back': { dimmer: 255, r: 25, g: 95, b: 255, w: 0, strobe: 0 },
      'zone-pulpit': { dimmer: 210, r: 255, g: 205, b: 130, w: 180, strobe: 0 },
      'zone-wall': { dimmer: 240, r: 255, g: 90, b: 10, w: 0, strobe: 0 },
    },
  },
  {
    id: 'scene-adoracao',
    name: 'Adoração Azul',
    description: 'Azul profundo e branco suave para momentos de adoração',
    accentHex: '#2563EB',
    fadeSeconds: 2.5,
    masterDimmer: 230,
    builtin: true,
    zones: {
      'zone-front': { dimmer: 185, r: 60, g: 120, b: 255, w: 110, strobe: 0 },
      'zone-back': { dimmer: 255, r: 20, g: 80, b: 255, w: 0, strobe: 0 },
      'zone-pulpit': { dimmer: 150, r: 120, g: 175, b: 255, w: 120, strobe: 0 },
      'zone-wall': { dimmer: 235, r: 15, g: 75, b: 255, w: 0, strobe: 0 },
    },
  },
  {
    id: 'scene-palavra',
    name: 'Palavra / Púlpito',
    description: 'Foco branco limpo no púlpito com fundo discreto',
    accentHex: '#E2E8F0',
    fadeSeconds: 1.5,
    masterDimmer: 240,
    builtin: true,
    zones: {
      'zone-front': { dimmer: 190, r: 255, g: 240, b: 210, w: 235, strobe: 0 },
      'zone-back': { dimmer: 110, r: 35, g: 90, b: 220, w: 0, strobe: 0 },
      'zone-pulpit': { dimmer: 255, r: 255, g: 245, b: 225, w: 255, strobe: 0 },
      'zone-wall': { dimmer: 125, r: 20, g: 60, b: 185, w: 25, strobe: 0 },
    },
  },
  {
    id: 'scene-oracao',
    name: 'Oração Suave',
    description: 'Baixa intensidade índigo para oração e ministração',
    accentHex: '#6366F1',
    fadeSeconds: 3.0,
    masterDimmer: 150,
    builtin: true,
    zones: {
      'zone-front': { dimmer: 100, r: 80, g: 65, b: 220, w: 35, strobe: 0 },
      'zone-back': { dimmer: 175, r: 95, g: 45, b: 255, w: 0, strobe: 0 },
      'zone-pulpit': { dimmer: 110, r: 140, g: 130, b: 230, w: 65, strobe: 0 },
      'zone-wall': { dimmer: 165, r: 70, g: 30, b: 215, w: 0, strobe: 0 },
    },
  },
  {
    id: 'scene-apelo',
    name: 'Apelo Âmbar',
    description: 'Clima íntimo em dourado quente com palco recolhido',
    accentHex: '#D97706',
    fadeSeconds: 2.5,
    masterDimmer: 185,
    builtin: true,
    zones: {
      'zone-front': { dimmer: 125, r: 255, g: 145, b: 30, w: 50, strobe: 0 },
      'zone-back': { dimmer: 180, r: 245, g: 110, b: 10, w: 0, strobe: 0 },
      'zone-pulpit': { dimmer: 195, r: 255, g: 195, b: 95, w: 140, strobe: 0 },
      'zone-wall': { dimmer: 160, r: 215, g: 85, b: 5, w: 0, strobe: 0 },
    },
  },
];

export const EMPTY_RGBW_VALUES: DmxRgbwValues = {
  dimmer: 0,
  r: 0,
  g: 0,
  b: 0,
  w: 0,
  strobe: 0,
};

function buildZonesMap(
  zones: DmxZone[],
  altarVals: DmxRgbwValues,
  surroundVals: DmxRgbwValues
): Record<string, DmxRgbwValues> {
  return Object.fromEntries(
    zones.map((z) => [
      z.id,
      z.group === 'altar' ? { ...altarVals } : { ...surroundVals },
    ])
  );
}

export function createLuzDmxStageV1Preset(base?: Partial<DmxLightingConfig>): DmxLightingConfig {
  const zones = LUZDMX_STAGE_V1_ZONES.map((z) => ({ ...z }));
  const scenes: DmxScene[] = [
    {
      id: 'scene-recepcao',
      name: 'Entrada / Recepção',
      description: 'Branco quente acolhedor no altar e surround suave',
      accentHex: '#F59E0B',
      fadeSeconds: 2.0,
      masterDimmer: 215,
      builtin: true,
      zones: buildZonesMap(
        zones,
        { dimmer: 225, r: 255, g: 210, b: 130, w: 0, strobe: 0 },
        { dimmer: 170, r: 255, g: 165, b: 65, w: 0, strobe: 0 }
      ),
    },
    {
      id: 'scene-louvor',
      name: 'Louvor Quente',
      description: 'Altar âmbar vibrante com laterais e fundo azul royal',
      accentHex: '#EA580C',
      fadeSeconds: 1.2,
      masterDimmer: 255,
      builtin: true,
      zones: buildZonesMap(
        zones,
        { dimmer: 255, r: 255, g: 165, b: 45, w: 0, strobe: 0 },
        { dimmer: 240, r: 20, g: 90, b: 255, w: 0, strobe: 0 }
      ),
    },
    {
      id: 'scene-adoracao',
      name: 'Adoração Azul',
      description: 'Azul profundo imersivo com destaque suave no altar',
      accentHex: '#2563EB',
      fadeSeconds: 2.5,
      masterDimmer: 230,
      builtin: true,
      zones: buildZonesMap(
        zones,
        { dimmer: 190, r: 80, g: 145, b: 255, w: 0, strobe: 0 },
        { dimmer: 245, r: 15, g: 70, b: 255, w: 0, strobe: 0 }
      ),
    },
    {
      id: 'scene-palavra',
      name: 'Palavra / Púlpito',
      description: 'Altar branco limpo (calibrado) com surround discreto',
      accentHex: '#E2E8F0',
      fadeSeconds: 1.5,
      masterDimmer: 240,
      builtin: true,
      zones: buildZonesMap(
        zones,
        { dimmer: 255, r: 255, g: 245, b: 230, w: 0, strobe: 0 },
        { dimmer: 115, r: 30, g: 75, b: 205, w: 0, strobe: 0 }
      ),
    },
    {
      id: 'scene-oracao',
      name: 'Oração Suave',
      description: 'Clima íntimo em índigo e lilás',
      accentHex: '#6366F1',
      fadeSeconds: 3.0,
      masterDimmer: 155,
      builtin: true,
      zones: buildZonesMap(
        zones,
        { dimmer: 120, r: 120, g: 90, b: 235, w: 0, strobe: 0 },
        { dimmer: 165, r: 75, g: 35, b: 230, w: 0, strobe: 0 }
      ),
    },
  ];

  const initialScene = scenes[0];
  return {
    formatVersion: 'luzdmx_stage_v1',
    universe: 1,
    driverMode: base?.driverMode ?? 'simulation',
    blackout: false,
    masterDimmer: initialScene.masterDimmer,
    activeSceneId: initialScene.id,
    fadeSeconds: initialScene.fadeSeconds,
    syncWithBlackout: base?.syncWithBlackout ?? false,
    logoSceneId: 'scene-recepcao',
    zones,
    scenes,
    liveValues: Object.fromEntries(
      Object.entries(initialScene.zones).map(([k, v]) => [k, { ...v }])
    ),
    chases: base?.chases?.length
      ? base.chases
      : [
          { id: 'chase-rainbow', name: 'Ciclo de Cores (Rainbow)', speedBpm: 90, effect: 'rainbow', active: false },
          { id: 'chase-pulse', name: 'Pulso Crescente (Swelldown)', speedBpm: 72, effect: 'pulse', active: false },
          { id: 'chase-wave', name: 'Onda entre Zonas (Wave)', speedBpm: 110, effect: 'wave', active: false },
        ],
    activeChaseId: null,
    rgbCalibration: { r: 255, g: 255, b: 255, w: 255 },
    groupCalibrations: Object.fromEntries(
      Object.entries(LUZDMX_STAGE_V1_GROUP_CALIBRATIONS).map(([k, v]) => [k, { ...v }])
    ),
    customColorPads: base?.customColorPads ? base.customColorPads.map((p) => ({ ...p })) : [],
    midiEnabled: base?.midiEnabled ?? false,
    midiMappings: base?.midiMappings ?? {},
  };
}

export function createDefaultDmxConfig(): DmxLightingConfig {
  const initialScene = DEFAULT_DMX_SCENES[0];
  return {
    formatVersion: 'luzdmx_stage_v1',
    universe: 1,
    driverMode: 'simulation',
    blackout: false,
    masterDimmer: initialScene.masterDimmer,
    activeSceneId: initialScene.id,
    fadeSeconds: 1.5,
    syncWithBlackout: false,
    logoSceneId: 'scene-recepcao',
    zones: DEFAULT_DMX_ZONES.map((z) => ({ ...z })),
    scenes: DEFAULT_DMX_SCENES.map((sc) => ({
      ...sc,
      zones: Object.fromEntries(
        Object.entries(sc.zones).map(([k, v]) => [k, { ...v }])
      ),
    })),
    liveValues: Object.fromEntries(
      Object.entries(initialScene.zones).map(([k, v]) => [k, { ...v }])
    ),
    chases: [
      { id: 'chase-rainbow', name: 'Ciclo de Cores (Rainbow)', speedBpm: 90, effect: 'rainbow', active: false },
      { id: 'chase-pulse', name: 'Pulso Crescente (Swelldown)', speedBpm: 72, effect: 'pulse', active: false },
      { id: 'chase-wave', name: 'Onda entre Zonas (Wave)', speedBpm: 110, effect: 'wave', active: false },
    ],
    activeChaseId: null,
    rgbCalibration: { r: 255, g: 255, b: 255, w: 255 },
    groupCalibrations: {},
    customColorPads: [],
    midiEnabled: false,
    midiMappings: {},
  };
}
