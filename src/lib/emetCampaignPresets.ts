import type { EmetPcBlock, EmetPcSermon } from './emetStudioStore';

export type CampaignRecurrence = 'daily' | 'weekly' | 'manual';

export interface CampaignPreset {
  id: 'seven_fridays' | 'twelve_days' | 'three_day_congress' | 'seven_days_prayer';
  title: string;
  shortLabel: string;
  description: string;
  defaultDays: number;
  recurrence: CampaignRecurrence;
  suggestedTitle: string;
  suggestedBaseScripture: string;
  suggestedIntro: string;
  formatDayLabel: (index1Based: number) => string;
  sampleThemes: string[];
}

export const CAMPAIGN_PRESETS: CampaignPreset[] = [
  {
    id: 'seven_fridays',
    title: '7 Sextas-feiras de Campanha',
    shortLabel: '7 Sextas',
    description: 'Campanha semanal clássica com tema e ministrante por culto.',
    defaultDays: 7,
    recurrence: 'weekly',
    suggestedTitle: 'Campanha: 7 Sextas-feiras de Vitória',
    suggestedBaseScripture: 'Josué 6:1-20',
    suggestedIntro: 'Propósito semanal de 7 sextas-feiras em oração, Palavra e consagração da igreja.',
    formatDayLabel: (idx) => `${idx}ª Sexta-feira`,
    sampleThemes: [
      'Consagração e Alinhamento Espiritual',
      'Perseverança na Oração',
      'Restauração da Família e do Lar',
      'Fé que Vence o Medo',
      'Renovação no Espírito Santo',
      'Fidelidade nos Processos de Deus',
      'Queda das Muralhas e Colheita',
    ],
  },
  {
    id: 'twelve_days',
    title: '12 Dias de Plantio / Clamor',
    shortLabel: '12 Dias',
    description: 'Jornada diária de 12 dias (cada dia representando 1 mês do ano) com escala.',
    defaultDays: 12,
    recurrence: 'daily',
    suggestedTitle: 'Campanha: 12 Dias de Plantio e Clamor',
    suggestedBaseScripture: 'Salmos 126:5-6',
    suggestedIntro: 'Doze dias consecutivos consagrando cada mês do ano diante de Deus com a Palavra e intercessão.',
    formatDayLabel: (idx) => `Dia ${String(idx).padStart(2, '0')}`,
    sampleThemes: [
      'Primícias e Novos Começos (Mês 1)',
      'Coração Ensinável e Direção (Mês 2)',
      'Cura e Restauração Interior (Mês 3)',
      'Sabedoria nas Decisões (Mês 4)',
      'Proteção e Cobertura na Família (Mês 5)',
      'Firmeza nas Provações (Mês 6)',
      'Avivamento e Fome pela Palavra (Mês 7)',
      'Portas Abertas e Provisão (Mês 8)',
      'Frutos do Espírito no Caráter (Mês 9)',
      'Alegria e Força no Serviço (Mês 10)',
      'Gratidão e Generosidade (Mês 11)',
      'Colheita Abundante e Coroação (Mês 12)',
    ],
  },
  {
    id: 'three_day_congress',
    title: '3 Dias de Congresso / Conferência',
    shortLabel: '3 Dias',
    description: 'Estrutura compacta de abertura, plenária e encerramento com preletores.',
    defaultDays: 3,
    recurrence: 'daily',
    suggestedTitle: 'Congresso: 3 Dias de Avivamento',
    suggestedBaseScripture: 'Atos 2:1-17',
    suggestedIntro: 'Três dias de edificação bíblica, adoração e renovação espiritual para toda a igreja.',
    formatDayLabel: (idx) => `${idx}º Dia`,
    sampleThemes: [
      'Abertura · O Chamado para Este Tempo',
      'Edificação · Raízes Profundas na Palavra',
      'Encerramento · Enviados no Poder do Espírito',
    ],
  },
  {
    id: 'seven_days_prayer',
    title: '7 Dias de Oração / Cerco',
    shortLabel: '7 Dias',
    description: 'Semana completa de clamores e ministrações diárias com revezamento de pregadores.',
    defaultDays: 7,
    recurrence: 'daily',
    suggestedTitle: '7 Dias de Oração e Clamor',
    suggestedBaseScripture: '2 Crônicas 7:14',
    suggestedIntro: 'Semana de busca intensa, arrependimento e intercessão pela igreja e pelas famílias.',
    formatDayLabel: (idx) => `Dia ${idx}`,
    sampleThemes: [
      'Humildade e Arrependimento',
      'Oração que Move o Coração de Deus',
      'Cura Emocional e Restauração',
      'Unidade do Corpo de Cristo',
      'Firmeza nas Promessas',
      'Avivamento sobre a Juventude',
      'Ações de Graças e Envio',
    ],
  },
];

function addDaysToIso(startDateIso: string, daysToAdd: number): string {
  const m = startDateIso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + daysToAdd);
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}`;
}

export function isCampaignSermon(sermon: EmetPcSermon): boolean {
  if (sermon.isCampaignRosterMode) return true;
  return sermon.blocks.some(
    (b) =>
      Boolean(b.dayLabel?.trim()) ||
      Boolean(b.ministerName?.trim()) ||
      Boolean(b.scheduledDateLabel?.trim())
  );
}

export function buildCampaignBlocksFromPreset(
  preset: CampaignPreset,
  startDateIso: string,
  createId: (prefix: string) => string
): EmetPcBlock[] {
  const stepDays = preset.recurrence === 'weekly' ? 7 : preset.recurrence === 'daily' ? 1 : 0;
  const cover: EmetPcBlock = {
    id: createId('blk'),
    kind: 'cover',
    label: 'Capa',
    headline: preset.suggestedTitle,
    body: preset.suggestedIntro,
    bibleRefLabel: preset.suggestedBaseScripture,
  };

  const dayBlocks: EmetPcBlock[] = Array.from({ length: preset.defaultDays }, (_, i) => {
    const dayLabel = preset.formatDayLabel(i + 1);
    const theme = preset.sampleThemes[i] ?? `Ministração ${i + 1}`;
    const scheduledDateLabel =
      stepDays > 0 && startDateIso ? addDaysToIso(startDateIso, i * stepDays) : '';
    return {
      id: createId('blk'),
      kind: 'point',
      label: dayLabel,
      headline: theme,
      body: '',
      dayLabel,
      ministerName: '',
      scheduledDateLabel,
    };
  });

  return [cover, ...dayBlocks];
}
