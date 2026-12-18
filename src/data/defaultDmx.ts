import type {
  DmxFixtureProfile,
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
  'rgbw-4ch': 4,
  'dimmer-rgbw-5ch': 5,
  'par-7ch': 7,
};

export const DMX_PROFILE_LABELS: Record<DmxFixtureProfile, string> = {
  'rgbw-4ch': '4ch (R · G · B · W)',
  'dimmer-rgbw-5ch': '5ch (Dimmer · R · G · B · W)',
  'par-7ch': '7ch PAR LED (Dim + RGBW + Strobe/Macro)',
};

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
      'zone-front': { dimmer: 220, r: 255, g: 195, b: 110, w: 220 },
      'zone-back': { dimmer: 165, r: 255, g: 160, b: 60, w: 80 },
      'zone-pulpit': { dimmer: 180, r: 255, g: 215, b: 140, w: 200 },
      'zone-wall': { dimmer: 170, r: 245, g: 150, b: 40, w: 90 },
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
      'zone-front': { dimmer: 245, r: 255, g: 170, b: 50, w: 180 },
      'zone-back': { dimmer: 255, r: 25, g: 95, b: 255, w: 0 },
      'zone-pulpit': { dimmer: 210, r: 255, g: 205, b: 130, w: 180 },
      'zone-wall': { dimmer: 240, r: 255, g: 90, b: 10, w: 0 },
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
      'zone-front': { dimmer: 185, r: 60, g: 120, b: 255, w: 110 },
      'zone-back': { dimmer: 255, r: 20, g: 80, b: 255, w: 0 },
      'zone-pulpit': { dimmer: 150, r: 120, g: 175, b: 255, w: 120 },
      'zone-wall': { dimmer: 235, r: 15, g: 75, b: 255, w: 0 },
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
      'zone-front': { dimmer: 190, r: 255, g: 240, b: 210, w: 235 },
      'zone-back': { dimmer: 110, r: 35, g: 90, b: 220, w: 0 },
      'zone-pulpit': { dimmer: 255, r: 255, g: 245, b: 225, w: 255 },
      'zone-wall': { dimmer: 125, r: 20, g: 60, b: 185, w: 25 },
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
      'zone-front': { dimmer: 100, r: 80, g: 65, b: 220, w: 35 },
      'zone-back': { dimmer: 175, r: 95, g: 45, b: 255, w: 0 },
      'zone-pulpit': { dimmer: 110, r: 140, g: 130, b: 230, w: 65 },
      'zone-wall': { dimmer: 165, r: 70, g: 30, b: 215, w: 0 },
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
      'zone-front': { dimmer: 125, r: 255, g: 145, b: 30, w: 50 },
      'zone-back': { dimmer: 180, r: 245, g: 110, b: 10, w: 0 },
      'zone-pulpit': { dimmer: 195, r: 255, g: 195, b: 95, w: 140 },
      'zone-wall': { dimmer: 160, r: 215, g: 85, b: 5, w: 0 },
    },
  },
];

export const EMPTY_RGBW_VALUES: DmxRgbwValues = {
  dimmer: 0,
  r: 0,
  g: 0,
  b: 0,
  w: 0,
};

export function createDefaultDmxConfig(): DmxLightingConfig {
  const initialScene = DEFAULT_DMX_SCENES[0];
  return {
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
    midiEnabled: false,
    midiMappings: {},
  };
}
