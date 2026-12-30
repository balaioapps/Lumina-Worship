// Modelos base oficiais importados do pacote lumina-pack.v1
// Assets em: public/assets/studio-templates/<slug>/

import type { StudioArt, StudioArtCategory, StudioFormat } from '../types/studio';
import type { StudioTemplateDef } from './studioTemplates';
import rawPackArts from './studioTemplatesPackData.json';

export const LUMINA_PACK_BASE_ARTS: StudioArt[] = rawPackArts as unknown as StudioArt[];

function makePackId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function clonePackArt(baseId: string): StudioArt {
  const src = LUMINA_PACK_BASE_ARTS.find((a) => a.id === baseId) ?? LUMINA_PACK_BASE_ARTS[0];
  const cloned = JSON.parse(JSON.stringify(src)) as StudioArt;
  const now = Date.now();
  return {
    ...cloned,
    id: makePackId('art'),
    layers: cloned.layers.map((layer, idx) => ({
      ...layer,
      id: makePackId('ly'),
      zIndex: idx + 1,
    })),
    createdAt: now,
    updatedAt: now,
  };
}

interface PackTemplateMeta {
  id: string;
  name: string;
  description: string;
  category: StudioArtCategory;
  accentColor: string;
  nativeFormat: StudioFormat;
  previewImageUrl: string;
  previewBgCss: string;
}

const PACK_TEMPLATE_META: PackTemplateMeta[] = [
  {
    "id": "pack-2",
    "name": "Curadas para Curar",
    "description": "Conferência de Mulheres · 4:5 (1080×1350) · 20 camadas editáveis",
    "category": "evento",
    "accentColor": "#F090C0",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/2/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #F090C044 100%)"
  },
  {
    "id": "pack-flyer-gospel-live",
    "name": "Deus Poderoso",
    "description": "Culto Especial · 4:5 (1080×1350) · 19 camadas editáveis",
    "category": "culto",
    "accentColor": "#F5C451",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/flyer-gospel-live/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #F5C45144 100%)"
  },
  {
    "id": "pack-flyer-gospel-igreja-culto-da-virada-psd-feed-2",
    "name": "Culto da Virada",
    "description": "Ano Novo & Preletores · 4:5 (1080×1350) · 26 camadas editáveis",
    "category": "evento",
    "accentColor": "#D8C0A8",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/flyer-gospel-igreja-culto-da-virada-psd-feed-2/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #D8C0A844 100%)"
  },
  {
    "id": "pack-42-culto-das-rosas-pr-gedson",
    "name": "Culto das Rosas",
    "description": "Culto de Mulheres · 4:5 (1080×1350) · 16 camadas editáveis",
    "category": "culto",
    "accentColor": "#9333EA",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/42-culto-das-rosas-pr-gedson/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #9333EA44 100%)"
  },
  {
    "id": "pack-65-flyer-de-agendas-2024-josue-henrique",
    "name": "Agenda Anual — Escuro",
    "description": "Programação & Datas · 4:5 (1080×1350) · 32 camadas editáveis",
    "category": "agenda",
    "accentColor": "#487878",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/65-flyer-de-agendas-2024-josue-henrique/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #48787844 100%)"
  },
  {
    "id": "pack-41-flyer-de-agendas",
    "name": "Agenda de Agosto — Floral",
    "description": "Programação Mensal · 4:5 (1080×1350) · 28 camadas editáveis",
    "category": "agenda",
    "accentColor": "#A84830",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/41-flyer-de-agendas/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #A8483044 100%)"
  },
  {
    "id": "pack-36-agenda-fevereiro",
    "name": "Agenda de Fevereiro",
    "description": "Programação Mensal · 4:5 (1518×1898) · 29 camadas editáveis",
    "category": "agenda",
    "accentColor": "#183060",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/36-agenda-fevereiro/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #18306044 100%)"
  },
  {
    "id": "pack-agenda-agosto",
    "name": "Agenda Mensal — Azul",
    "description": "Datas e Locais · 4:5 (1080×1350) · 21 camadas editáveis",
    "category": "agenda",
    "accentColor": "#304860",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/agenda-agosto/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #30486044 100%)"
  },
  {
    "id": "pack-claudio",
    "name": "Agenda Semanal",
    "description": "Programação da Semana · 4:5 (1080×1350) · 18 camadas editáveis",
    "category": "agenda",
    "accentColor": "#604830",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/claudio/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #60483044 100%)"
  },
  {
    "id": "pack-fam1",
    "name": "Culto da Família — Laranja",
    "description": "Domingo 19h · 4:5 (1080×1350) · 18 camadas editáveis",
    "category": "culto",
    "accentColor": "#FF9030",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/fam1/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #FF903044 100%)"
  },
  {
    "id": "pack-007",
    "name": "Culto de Celebração",
    "description": "Domingo 19h · 4:5 (1080×1350) · 13 camadas editáveis",
    "category": "culto",
    "accentColor": "#18A8C0",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/007/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #18A8C044 100%)"
  },
  {
    "id": "pack-culto-domingo",
    "name": "Culto de Domingo — Minimalista",
    "description": "Encontro de Domingo · 4:5 (1080×1350) · 9 camadas editáveis",
    "category": "culto",
    "accentColor": "#304860",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/culto-domingo/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #30486044 100%)"
  },
  {
    "id": "pack-23-culto-de-doutrina",
    "name": "Culto de Doutrina",
    "description": "Sexta-feira 19h · 4:5 (1080×1350) · 12 camadas editáveis",
    "category": "culto",
    "accentColor": "#F04830",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/23-culto-de-doutrina/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #F0483044 100%)"
  },
  {
    "id": "pack-40-culto-de-louvor-e-adoracao-ad-viga",
    "name": "Culto de Louvor e Adoração",
    "description": "Noite de Adoração · 4:5 (1080×1350) · 22 camadas editáveis",
    "category": "culto",
    "accentColor": "#184890",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/40-culto-de-louvor-e-adoracao-ad-viga/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #18489044 100%)"
  },
  {
    "id": "pack-38-flyer-culto-de-missoes",
    "name": "Culto de Missões",
    "description": "Missões & Evangelismo · 4:5 (1080×1350) · 24 camadas editáveis",
    "category": "culto",
    "accentColor": "#90D860",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/38-flyer-culto-de-missoes/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #90D86044 100%)"
  },
  {
    "id": "pack-culto-quinta-feira-feed",
    "name": "Culto de Quinta-Feira",
    "description": "Feed Quadrado · 1:1 (1080×1080) · 20 camadas editáveis",
    "category": "culto",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/culto-quinta-feira-feed/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-60-domingo-da-familia",
    "name": "Domingo da Família",
    "description": "Culto da Família · 4:5 (1080×1350) · 15 camadas editáveis",
    "category": "culto",
    "accentColor": "#3b82f6",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/60-domingo-da-familia/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-005",
    "name": "Domingo Especial — Esperamos Você",
    "description": "Convite de Domingo · 4:5 (1080×1350) · 11 camadas editáveis",
    "category": "culto",
    "accentColor": "#48A8F0",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/005/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #48A8F044 100%)"
  },
  {
    "id": "pack-domingo-01-feed",
    "name": "Domingo às 19h — Ciano",
    "description": "Feed Quadrado · 1:1 (1080×1080) · 22 camadas editáveis",
    "category": "culto",
    "accentColor": "#18D8F0",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/domingo-01-feed/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #18D8F044 100%)"
  },
  {
    "id": "pack-domingo-23-feed",
    "name": "Domingo — Tipográfico",
    "description": "Feed Quadrado · 1:1 (1080×1080) · 16 camadas editáveis",
    "category": "culto",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/domingo-23-feed/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-3quarta-profetica-02-feed",
    "name": "Quarta Profética",
    "description": "Culto de Meio de Semana · 4:5 (1080×1350) · 22 camadas editáveis",
    "category": "culto",
    "accentColor": "#3b82f6",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/3quarta-profetica-02-feed/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-41-flyer-santa-ceia-ad-viga-vigario-geral",
    "name": "Santa Ceia do Senhor",
    "description": "Celebração da Ceia · 4:5 (1080×1350) · 22 camadas editáveis",
    "category": "culto",
    "accentColor": "#3b82f6",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/41-flyer-santa-ceia-ad-viga-vigario-geral/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-1vencendo-as-tentacoes-feed",
    "name": "Vencendo as Tentações",
    "description": "Presencial + Online · 4:5 (1080×1350) · 16 camadas editáveis",
    "category": "culto",
    "accentColor": "#D8A800",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/1vencendo-as-tentacoes-feed/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #D8A80044 100%)"
  },
  {
    "id": "pack-81-aniversario-de-84-anos-da-igreja-frankilin-feed",
    "name": "Aniversário da Igreja — Ações de Graças",
    "description": "Celebração Especial · 4:5 (1537×1920) · 27 camadas editáveis",
    "category": "evento",
    "accentColor": "#603018",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/81-aniversario-de-84-anos-da-igreja-frankilin-feed/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #60301844 100%)"
  },
  {
    "id": "pack-63-campanha-cura-ibvc-salvador",
    "name": "Campanha de Cura",
    "description": "3 Dias de Campanha · 4:5 (1080×1350) · 16 camadas editáveis",
    "category": "evento",
    "accentColor": "#3b82f6",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/63-campanha-cura-ibvc-salvador/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-7",
    "name": "Culto da Virada — 31 de Dezembro",
    "description": "Ano Novo · 4:5 (1080×1350) · 10 camadas editáveis",
    "category": "evento",
    "accentColor": "#003060",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/7/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #00306044 100%)"
  },
  {
    "id": "pack-culto-dos-empreendedores",
    "name": "Culto dos Empreendedores",
    "description": "Fé & Propósito · 4:5 (1080×1350) · 16 camadas editáveis",
    "category": "evento",
    "accentColor": "#303060",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/culto-dos-empreendedores/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #30306044 100%)"
  },
  {
    "id": "pack-fest-gospel",
    "name": "Festival Gospel",
    "description": "Grande Evento · 4:5 (1080×1350) · 38 camadas editáveis",
    "category": "evento",
    "accentColor": "#3b82f6",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/fest-gospel/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-12metanoia-andre-fernandes-feed",
    "name": "Metanoia — Renovados pela Palavra",
    "description": "Conferência & Palavra · 4:5 (1080×1350) · 21 camadas editáveis",
    "category": "evento",
    "accentColor": "#D8D800",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/12metanoia-andre-fernandes-feed/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #D8D80044 100%)"
  },
  {
    "id": "pack-19",
    "name": "O Ano da Profética",
    "description": "Culto Profético · 4:5 (1080×1350) · 18 camadas editáveis",
    "category": "evento",
    "accentColor": "#301860",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/19/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #30186044 100%)"
  },
  {
    "id": "pack-sobrenatural-de-deus",
    "name": "Sobrenatural de Deus",
    "description": "Conferência & Preletores · 4:5 (1080×1350) · 17 camadas editáveis",
    "category": "evento",
    "accentColor": "#604830",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/sobrenatural-de-deus/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #60483044 100%)"
  },
  {
    "id": "pack-44-celebracao-da-mulher",
    "name": "Celebração da Mulher",
    "description": "Culto de Mulheres · 4:5 (1200×1500) · 21 camadas editáveis",
    "category": "ministerio",
    "accentColor": "#3b82f6",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/44-celebracao-da-mulher/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-39-cha-de-mulheres",
    "name": "Chá de Mulheres",
    "description": "Encontro Feminino · 4:5 (1080×1350) · 47 camadas editáveis",
    "category": "ministerio",
    "accentColor": "#F0D8C0",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/39-cha-de-mulheres/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #F0D8C044 100%)"
  },
  {
    "id": "pack-62-conecta-jovem",
    "name": "Conecta Jovem",
    "description": "Encontro de Jovens · 4:5 (1800×2250) · 16 camadas editáveis",
    "category": "ministerio",
    "accentColor": "#3b82f6",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/62-conecta-jovem/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-23-pais-e-filhos",
    "name": "Culto de Crianças — Pais e Filhos",
    "description": "Ministério Infantil · 4:5 (1500×2000) · 12 camadas editáveis",
    "category": "ministerio",
    "accentColor": "#78C0F0",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/23-pais-e-filhos/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #78C0F044 100%)"
  },
  {
    "id": "pack-51-culto-de-homens",
    "name": "Culto de Homens",
    "description": "Encontro Masculino · 4:5 (1200×1500) · 16 camadas editáveis",
    "category": "ministerio",
    "accentColor": "#3b82f6",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/51-culto-de-homens/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-52-culto-de-jovens-jonas",
    "name": "Culto de Jovens — Hoje 19h",
    "description": "Ministério Jovem · 4:5 (1200×1500) · 18 camadas editáveis",
    "category": "ministerio",
    "accentColor": "#3b82f6",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/52-culto-de-jovens-jonas/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-rede-social-gospel-7",
    "name": "Culto Jovem — Quadrado",
    "description": "Feed Quadrado · 1:1 (1300×1300) · 19 camadas editáveis",
    "category": "ministerio",
    "accentColor": "#604830",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/rede-social-gospel-7/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #60483044 100%)"
  },
  {
    "id": "pack-culto-kids",
    "name": "Culto Kids",
    "description": "Ministério Infantil · 4:5 (1080×1350) · 14 camadas editáveis",
    "category": "ministerio",
    "accentColor": "#4800F0",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/culto-kids/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #4800F044 100%)"
  },
  {
    "id": "pack-kids",
    "name": "Culto Kids — 3D",
    "description": "Ministério Infantil · 4:5 (1080×1350) · 13 camadas editáveis",
    "category": "ministerio",
    "accentColor": "#6000D8",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/kids/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #6000D844 100%)"
  },
  {
    "id": "pack-escola-biblica-de-ferias",
    "name": "Escola Bíblica de Férias",
    "description": "Programação Infantil · 4:5 (1080×1350) · 10 camadas editáveis",
    "category": "ministerio",
    "accentColor": "#6000D8",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/escola-biblica-de-ferias/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #6000D844 100%)"
  },
  {
    "id": "pack-12sexta-jovem-feed",
    "name": "Sexta Jovem",
    "description": "Culto de Jovens · 4:5 (1080×1350) · 19 camadas editáveis",
    "category": "ministerio",
    "accentColor": "#3b82f6",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/12sexta-jovem-feed/preview.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  }
];

export const STUDIO_PACK_SLUGS: string[] = PACK_TEMPLATE_META.map((meta) =>
  meta.id.replace(/^pack-/, '')
);

export const STUDIO_TEMPLATES_PACK: StudioTemplateDef[] = PACK_TEMPLATE_META.map((meta) => ({
  ...meta,
  tier: 'principal',
  packSlug: meta.id.replace(/^pack-/, ''),
  build: (_format: StudioFormat): StudioArt => clonePackArt(meta.id),
}));
