import type {
  DmxCustomColorPad,
  DmxFixtureProfile,
  DmxFlashButton,
  DmxGroupCalibration,
  DmxLightingConfig,
  DmxRgbwValues,
  DmxScene,
  DmxZone,
} from '../types/worship';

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
  Laterais: { label: 'Laterais', r: 1.0, g: 1.0, b: 1.0, w: 1.0 },
  Fundo: { label: 'Fundo', r: 1.0, g: 1.0, b: 1.0, w: 1.0 },
};

export const LUZDMX_STAGE_V1_COLOR_PADS: DmxCustomColorPad[] = [
  { id: 'pad-0', label: 'Branco', hex: '#FFE1A5', r: 255, g: 225, b: 165, w: 175 },
  { id: 'pad-1', label: 'Âmbar', hex: '#FF960F', r: 255, g: 150, b: 15, w: 30 },
  { id: 'pad-2', label: 'Vermelho', hex: '#FF1216', r: 255, g: 18, b: 22, w: 0 },
  { id: 'pad-3', label: 'Magenta', hex: '#F014D2', r: 240, g: 20, b: 210, w: 0 },
  { id: 'pad-4', label: 'Roxo', hex: '#7D1CFF', r: 125, g: 28, b: 255, w: 0 },
  { id: 'pad-5', label: 'Azul', hex: '#1450FF', r: 20, g: 80, b: 255, w: 0 },
  { id: 'pad-6', label: 'Ciano', hex: '#00DCFF', r: 0, g: 220, b: 255, w: 0 },
];

export const DEFAULT_DMX_FLASH_BUTTONS: DmxFlashButton[] = [
  {
    id: 'flash-altar-branco',
    label: 'Altar Branco',
    accentHex: '#FDE68A',
    targetScope: 'group:altar',
    r: 255,
    g: 225,
    b: 165,
    w: 175,
    dimmer: 255,
    strobe: 0,
    fadeInSeconds: 0.15,
    fadeOutSeconds: 0.45,
  },
  {
    id: 'flash-palco-branco',
    label: 'Palco Branco',
    accentHex: '#F8FAFC',
    targetScope: 'all',
    r: 255,
    g: 235,
    b: 195,
    w: 200,
    dimmer: 255,
    strobe: 0,
    fadeInSeconds: 0.1,
    fadeOutSeconds: 0.45,
  },
  {
    id: 'flash-azul-cheio',
    label: 'Azul Cheio',
    accentHex: '#2563EB',
    targetScope: 'all',
    r: 20,
    g: 80,
    b: 255,
    w: 0,
    dimmer: 255,
    strobe: 0,
    fadeInSeconds: 0.12,
    fadeOutSeconds: 0.4,
  },
  {
    id: 'flash-ambar-quente',
    label: 'Âmbar Quente',
    accentHex: '#F59E0B',
    targetScope: 'all',
    r: 255,
    g: 150,
    b: 15,
    w: 30,
    dimmer: 255,
    strobe: 0,
    fadeInSeconds: 0.15,
    fadeOutSeconds: 0.45,
  },
  {
    id: 'flash-estrobo-suave',
    label: 'Estrobo Suave',
    accentHex: '#38BDF8',
    targetScope: 'group:u-surround',
    r: 220,
    g: 235,
    b: 255,
    w: 0,
    dimmer: 255,
    strobe: 145,
    fadeInSeconds: 0,
    fadeOutSeconds: 0.15,
  },
];

/**
 * Palco padrão Luz DMX Stage v1 (14 refletores · Universo 1 · CH 1 até CH 183 · Interface SL3000 Sour Light Open DMX):
 * - Altar (RGB 3ch, R=25%): Altar 1 & 4 em CH 1–3; Altar 2 & 3 em CH 17–19
 * - Laterais Esq 1–3 (7ch): CH 33, 49, 65
 * - Fundo 1–4 (7ch): CH 81, 97, 113, 129
 * - Laterais Dir 1–3 (7ch): CH 145, 161, 177 (até CH 183)
 */
export const LUZDMX_STAGE_V1_ZONES: DmxZone[] = [
  {
    id: '127',
    name: 'Altar 1 (Esq)',
    group: 'Altar',
    stageZone: 'ALTAR',
    startAddress: 1,
    profile: 'rgb-3ch',
    enabled: true,
    position: { x: 0.25, y: 0.84 },
  },
  {
    id: '128',
    name: 'Altar 2 (Centro Esq)',
    group: 'Altar',
    stageZone: 'ALTAR',
    startAddress: 17,
    profile: 'rgb-3ch',
    enabled: true,
    position: { x: 0.41, y: 0.84 },
  },
  {
    id: '129',
    name: 'Altar 3 (Centro Dir)',
    group: 'Altar',
    stageZone: 'ALTAR',
    startAddress: 17,
    profile: 'rgb-3ch',
    enabled: true,
    position: { x: 0.59, y: 0.84 },
  },
  {
    id: '130',
    name: 'Altar 4 (Dir)',
    group: 'Altar',
    stageZone: 'ALTAR',
    startAddress: 1,
    profile: 'rgb-3ch',
    enabled: true,
    position: { x: 0.75, y: 0.84 },
  },
  {
    id: '131',
    name: 'Lateral Esq 1',
    group: 'Laterais',
    stageZone: 'LEFT_SIDE',
    startAddress: 33,
    profile: 'dimmer-rgb-00-strobe-7ch',
    enabled: true,
    position: { x: 0.12, y: 0.72 },
  },
  {
    id: '132',
    name: 'Lateral Esq 2',
    group: 'Laterais',
    stageZone: 'LEFT_SIDE',
    startAddress: 49,
    profile: 'dimmer-rgb-00-strobe-7ch',
    enabled: true,
    position: { x: 0.12, y: 0.5 },
  },
  {
    id: '133',
    name: 'Lateral Esq 3',
    group: 'Laterais',
    stageZone: 'LEFT_SIDE',
    startAddress: 65,
    profile: 'dimmer-rgb-00-strobe-7ch',
    enabled: true,
    position: { x: 0.12, y: 0.28 },
  },
  {
    id: '134',
    name: 'Fundo 1',
    group: 'Fundo',
    stageZone: 'BACK',
    startAddress: 81,
    profile: 'dimmer-rgb-00-strobe-7ch',
    enabled: true,
    position: { x: 0.24, y: 0.14 },
  },
  {
    id: '135',
    name: 'Fundo 2',
    group: 'Fundo',
    stageZone: 'BACK',
    startAddress: 97,
    profile: 'dimmer-rgb-00-strobe-7ch',
    enabled: true,
    position: { x: 0.41, y: 0.14 },
  },
  {
    id: '136',
    name: 'Fundo 3',
    group: 'Fundo',
    stageZone: 'BACK',
    startAddress: 113,
    profile: 'dimmer-rgb-00-strobe-7ch',
    enabled: true,
    position: { x: 0.59, y: 0.14 },
  },
  {
    id: '137',
    name: 'Fundo 4',
    group: 'Fundo',
    stageZone: 'BACK',
    startAddress: 129,
    profile: 'dimmer-rgb-00-strobe-7ch',
    enabled: true,
    position: { x: 0.76, y: 0.14 },
  },
  {
    id: '138',
    name: 'Lateral Dir 1',
    group: 'Laterais',
    stageZone: 'RIGHT_SIDE',
    startAddress: 145,
    profile: 'dimmer-rgb-00-strobe-7ch',
    enabled: true,
    position: { x: 0.88, y: 0.28 },
  },
  {
    id: '139',
    name: 'Lateral Dir 2',
    group: 'Laterais',
    stageZone: 'RIGHT_SIDE',
    startAddress: 161,
    profile: 'dimmer-rgb-00-strobe-7ch',
    enabled: true,
    position: { x: 0.88, y: 0.5 },
  },
  {
    id: '140',
    name: 'Lateral Dir 3',
    group: 'Laterais',
    stageZone: 'RIGHT_SIDE',
    startAddress: 177,
    profile: 'dimmer-rgb-00-strobe-7ch',
    enabled: true,
    position: { x: 0.88, y: 0.72 },
  },
];

export const DEFAULT_DMX_ZONES: DmxZone[] = LUZDMX_STAGE_V1_ZONES;

export const EMPTY_RGBW_VALUES: DmxRgbwValues = {
  dimmer: 0,
  r: 0,
  g: 0,
  b: 0,
  w: 0,
  strobe: 0,
};

function isAltarFixture(zone: DmxZone): boolean {
  return (
    zone.stageZone?.toUpperCase() === 'ALTAR' ||
    (zone.group?.trim().toLowerCase() ?? '') === 'altar'
  );
}

function buildZonesMap(
  zones: DmxZone[],
  altarVals: DmxRgbwValues,
  surroundVals: DmxRgbwValues
): Record<string, DmxRgbwValues> {
  return Object.fromEntries(
    zones.map((z) => [
      z.id,
      isAltarFixture(z) ? { ...altarVals } : { ...surroundVals },
    ])
  );
}

export const DEFAULT_DMX_SCENES: DmxScene[] = [
  {
    id: 'scene-recepcao',
    name: 'Entrada / Recepção',
    description: 'Branco quente acolhedor no altar e surround âmbar suave',
    accentHex: '#F59E0B',
    fadeSeconds: 2.0,
    masterDimmer: 215,
    builtin: true,
    zones: buildZonesMap(
      LUZDMX_STAGE_V1_ZONES,
      { dimmer: 225, r: 255, g: 225, b: 165, w: 0, strobe: 0 },
      { dimmer: 165, r: 255, g: 150, b: 15, w: 0, strobe: 0 }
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
      LUZDMX_STAGE_V1_ZONES,
      { dimmer: 255, r: 255, g: 150, b: 15, w: 0, strobe: 0 },
      { dimmer: 240, r: 20, g: 80, b: 255, w: 0, strobe: 0 }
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
      LUZDMX_STAGE_V1_ZONES,
      { dimmer: 195, r: 95, g: 155, b: 255, w: 0, strobe: 0 },
      { dimmer: 245, r: 20, g: 80, b: 255, w: 0, strobe: 0 }
    ),
  },
  {
    id: 'scene-palavra',
    name: 'Palavra / Púlpito',
    description: 'Altar branco limpo (calibrado) com laterais e fundo discretos',
    accentHex: '#E2E8F0',
    fadeSeconds: 1.5,
    masterDimmer: 240,
    builtin: true,
    zones: buildZonesMap(
      LUZDMX_STAGE_V1_ZONES,
      { dimmer: 255, r: 255, g: 225, b: 165, w: 0, strobe: 0 },
      { dimmer: 110, r: 20, g: 80, b: 255, w: 0, strobe: 0 }
    ),
  },
  {
    id: 'scene-oracao',
    name: 'Oração Suave',
    description: 'Clima íntimo em roxo e índigo para oração e ministração',
    accentHex: '#7D1CFF',
    fadeSeconds: 3.0,
    masterDimmer: 155,
    builtin: true,
    zones: buildZonesMap(
      LUZDMX_STAGE_V1_ZONES,
      { dimmer: 130, r: 125, g: 28, b: 255, w: 0, strobe: 0 },
      { dimmer: 165, r: 125, g: 28, b: 255, w: 0, strobe: 0 }
    ),
  },
  {
    id: 'scene-apelo',
    name: 'Apelo Âmbar',
    description: 'Clima íntimo em dourado quente com palco recolhido',
    accentHex: '#D97706',
    fadeSeconds: 2.5,
    masterDimmer: 185,
    builtin: true,
    zones: buildZonesMap(
      LUZDMX_STAGE_V1_ZONES,
      { dimmer: 170, r: 255, g: 225, b: 165, w: 0, strobe: 0 },
      { dimmer: 175, r: 255, g: 150, b: 15, w: 0, strobe: 0 }
    ),
  },
  {
    id: 'scene-azul-branco',
    name: 'Azul & Branco',
    description: '2 cores: altar em branco limpo com laterais e fundo em azul royal',
    accentHex: '#3B82F6',
    fadeSeconds: 1.5,
    masterDimmer: 255,
    builtin: true,
    zones: buildZonesMap(
      LUZDMX_STAGE_V1_ZONES,
      { dimmer: 255, r: 255, g: 225, b: 165, w: 0, strobe: 0 },
      { dimmer: 255, r: 20, g: 80, b: 255, w: 0, strobe: 0 }
    ),
  },
  {
    id: 'scene-so-altar-branco',
    name: 'Só Altar Branco',
    description: 'Somente o altar aceso em branco quente; laterais e fundo apagados',
    accentHex: '#F8FAFC',
    fadeSeconds: 1.2,
    masterDimmer: 255,
    builtin: true,
    zones: buildZonesMap(
      LUZDMX_STAGE_V1_ZONES,
      { dimmer: 255, r: 255, g: 225, b: 165, w: 0, strobe: 0 },
      { dimmer: 0, r: 0, g: 0, b: 0, w: 0, strobe: 0 }
    ),
  },
];

export function createLuzDmxStageV1Preset(base?: Partial<DmxLightingConfig>): DmxLightingConfig {
  const zones = LUZDMX_STAGE_V1_ZONES.map((z) => ({
    ...z,
    ...(z.position ? { position: { ...z.position } } : {}),
  }));
  const scenes: DmxScene[] = DEFAULT_DMX_SCENES.map((sc) => ({
    ...sc,
    zones: Object.fromEntries(
      Object.entries(sc.zones).map(([k, v]) => [k, { ...v }])
    ),
  }));

  const initialScene = scenes[0];
  return {
    formatVersion: 'luzdmx_stage_v1',
    universe: 1,
    driverMode: base?.driverMode ?? 'open-dmx-ftdi',
    blackout: false,
    masterDimmer: initialScene.masterDimmer,
    activeSceneId: initialScene.id,
    fadeSeconds: initialScene.fadeSeconds,
    chaseTransitionSeconds: base?.chaseTransitionSeconds ?? 1.5,
    chasePaused: false,
    autoCycle: base?.autoCycle ?? {
      enabled: false,
      mode: 'scenes',
      intervalSeconds: 15,
      itemIds: [],
      paused: false,
      nextSwitchAt: null,
    },
    flashButtons: base?.flashButtons?.length
      ? base.flashButtons.map((b) => ({ ...b }))
      : DEFAULT_DMX_FLASH_BUTTONS.map((b) => ({ ...b })),
    syncWithBlackout: base?.syncWithBlackout ?? false,
    logoSceneId: base?.logoSceneId ?? 'scene-recepcao',
    bibleSceneId: base?.bibleSceneId ?? null,
    sermonSceneId: base?.sermonSceneId ?? null,
    noticeSceneId: base?.noticeSceneId ?? null,
    zones,
    scenes,
    liveValues: Object.fromEntries(
      Object.entries(initialScene.zones).map(([k, v]) => [k, { ...v }])
    ),
    chases: base?.chases?.length
      ? base.chases
      : [
          {
            id: 'chase-rainbow',
            name: 'Ciclo de Cores (Rainbow)',
            speedBpm: 8,
            cycleSeconds: 8,
            holdSeconds: 1,
            minBrightness: 25,
            maxBrightness: 100,
            direction: 'normal',
            effect: 'rainbow',
            active: false,
          },
          {
            id: 'chase-pulse',
            name: 'Pulso Crescente',
            speedBpm: 15,
            cycleSeconds: 4,
            holdSeconds: 0.5,
            minBrightness: 22,
            maxBrightness: 100,
            direction: 'normal',
            effect: 'pulse',
            active: false,
          },
          {
            id: 'chase-wave',
            name: 'Onda entre Zonas',
            speedBpm: 15,
            cycleSeconds: 4,
            holdSeconds: 0,
            minBrightness: 35,
            maxBrightness: 100,
            direction: 'normal',
            effect: 'wave',
            active: false,
          },
          {
            id: 'chase-azul-branco',
            name: '2 Cores: Azul & Branco',
            speedBpm: 15,
            cycleSeconds: 4,
            holdSeconds: 1.5,
            minBrightness: 40,
            maxBrightness: 100,
            direction: 'normal',
            effect: 'wave',
            primaryColor: { r: 20, g: 80, b: 255 },
            secondaryColor: { r: 255, g: 225, b: 165 },
            targetScope: 'all',
            active: false,
          },
        ],
    activeChaseId: null,
    rgbCalibration: { r: 255, g: 255, b: 255, w: 255 },
    groupCalibrations: Object.fromEntries(
      Object.entries(LUZDMX_STAGE_V1_GROUP_CALIBRATIONS).map(([k, v]) => [k, { ...v }])
    ),
    customColorPads: base?.customColorPads?.length
      ? base.customColorPads.map((p) => ({ ...p }))
      : LUZDMX_STAGE_V1_COLOR_PADS.map((p) => ({ ...p })),
    midiEnabled: base?.midiEnabled ?? false,
    midiMappings: base?.midiMappings ?? {},
  };
}

export function createDefaultDmxConfig(): DmxLightingConfig {
  return createLuzDmxStageV1Preset({ driverMode: 'open-dmx-ftdi' });
}
