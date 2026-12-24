import type { StudioArt, StudioFormat } from '../types/studio';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createBlankStudioArt(format: StudioFormat): StudioArt {
  const now = Date.now();
  return {
    id: makeId('art'),
    name: `Nova arte ${format}`,
    category: 'aviso',
    format,
    accentColor: '#3b82f6',
    background: {
      kind: 'gradient',
      themeId: 'aurora-royal',
      solidColor: '#0b1220',
      gradientColors: ['#091224', '#16356b', '#0b1220'],
      gradientAngle: 135,
      gradientStyle: 'linear',
      gradientAnimated: false,
      mediaId: null,
      scrimOpacity: 0.25,
      blurPx: 0,
      motionSpeed: 0.85,
    },
    layers: [
      {
        id: makeId('layer'),
        name: 'Título Principal',
        kind: 'text',
        x: 10,
        y: 36,
        width: 80,
        height: 22,
        rotation: 0,
        opacity: 1,
        zIndex: 1,
        visible: true,
        locked: false,
        text: 'Seu título aqui',
        style: {
          fontFamily: 'montserrat',
          fontWeight: 700,
          fontSizeCqw: format === '9:16' ? 7.5 : 5.5,
          textAlign: 'center',
          color: '#ffffff',
          textShadow: true,
          lineHeight: 1.15,
        },
        anim: {
          entrance: 'fade',
          entranceDelayMs: 0,
          entranceDurationMs: 550,
          loop: 'none',
          loopDurationSec: 4,
        },
      },
    ],
    defaultDurationSec: 8,
    transition: 'fade',
    createdAt: now,
    updatedAt: now,
  };
}
