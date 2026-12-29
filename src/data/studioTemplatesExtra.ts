// Pacote extra opcional de 102 modelos PSD convertidos (download sob demanda)
// Assets em: public/assets/studio-templates/packs/<slug>.zip
// Previews sob demanda em: public/assets/studio-templates/previews-extra/<slug>.webp

import type { StudioArt, StudioArtCategory, StudioFormat } from '../types/studio';
import type { StudioTemplateDef } from './studioTemplates';
import rawExtraArts from './studioTemplatesExtraData.json';

export const LUMINA_EXTRA_BASE_ARTS: StudioArt[] = rawExtraArts as unknown as StudioArt[];

function makeExtraId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function cloneExtraArt(baseId: string): StudioArt {
  const src = LUMINA_EXTRA_BASE_ARTS.find((a) => a.id === baseId) ?? LUMINA_EXTRA_BASE_ARTS[0];
  const cloned = JSON.parse(JSON.stringify(src)) as StudioArt;
  const now = Date.now();
  return {
    ...cloned,
    id: makeExtraId('art'),
    layers: cloned.layers.map((layer, idx) => ({
      ...layer,
      id: makeExtraId('ly'),
      zIndex: idx + 1,
    })),
    createdAt: now,
    updatedAt: now,
  };
}

interface ExtraPackTemplateMeta {
  id: string;
  packSlug: string;
  name: string;
  description: string;
  category: StudioArtCategory;
  accentColor: string;
  nativeFormat: StudioFormat;
  previewImageUrl: string;
  previewBgCss: string;
}

const EXTRA_TEMPLATE_META: ExtraPackTemplateMeta[] = [
  {
    "id": "pack-1-54",
    "packSlug": "1-54",
    "name": "Ame o Próximo — Culto Sábado 16h",
    "description": "Culto · 1:1 (1080×1080) · 8 camadas",
    "category": "culto",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-54.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-1-65",
    "packSlug": "1-65",
    "name": "Culto Todo Sábado às 20h",
    "description": "Culto · 1:1 (1080×1080) · 8 camadas",
    "category": "culto",
    "accentColor": "#1890F0",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-65.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #1890F044 100%)"
  },
  {
    "id": "pack-020",
    "packSlug": "020",
    "name": "Culto da Família — Domingo 19h",
    "description": "Culto · 1:1 (1080×1080) · 5 camadas",
    "category": "culto",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/020.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-041",
    "packSlug": "041",
    "name": "Culto de Domingo — 19h",
    "description": "Culto · 1:1 (1080×1080) · 4 camadas",
    "category": "culto",
    "accentColor": "#784830",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/041.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #78483044 100%)"
  },
  {
    "id": "pack-064",
    "packSlug": "064",
    "name": "Culto de Fé — Sexta 19h30",
    "description": "Culto · 1:1 (1080×1080) · 8 camadas",
    "category": "culto",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/064.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-047",
    "packSlug": "047",
    "name": "Culto de Louvor",
    "description": "Culto · 1:1 (1080×1080) · 5 camadas",
    "category": "culto",
    "accentColor": "#F03060",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/047.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #F0306044 100%)"
  },
  {
    "id": "pack-018",
    "packSlug": "018",
    "name": "Culto de Louvor — Sábado 20h",
    "description": "Culto · 1:1 (1080×1080) · 15 camadas",
    "category": "culto",
    "accentColor": "#18F0C0",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/018.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #18F0C044 100%)"
  },
  {
    "id": "pack-1-64",
    "packSlug": "1-64",
    "name": "Culto de Sábado — 19h30",
    "description": "Culto · 1:1 (1080×1080) · 11 camadas",
    "category": "culto",
    "accentColor": "#A89018",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-64.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #A8901844 100%)"
  },
  {
    "id": "pack-035",
    "packSlug": "035",
    "name": "Culto de Sábado — Cruz 20h",
    "description": "Culto · 1:1 (1080×1080) · 5 camadas",
    "category": "culto",
    "accentColor": "#F0D8C0",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/035.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #F0D8C044 100%)"
  },
  {
    "id": "pack-igreja-1",
    "packSlug": "igreja-1",
    "name": "Culto de Sábado — Todo Sábado 19h",
    "description": "Culto · 1:1 (1080×1080) · 18 camadas",
    "category": "culto",
    "accentColor": "#A83048",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/igreja-1.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #A8304844 100%)"
  },
  {
    "id": "pack-1-91",
    "packSlug": "1-91",
    "name": "Dia de Oração — Sábado 19h",
    "description": "Culto · 1:1 (1080×1080) · 9 camadas",
    "category": "culto",
    "accentColor": "#A84830",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-91.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #A8483044 100%)"
  },
  {
    "id": "pack-1-66",
    "packSlug": "1-66",
    "name": "Encontro de Domingo às 19h",
    "description": "Culto · 1:1 (1080×1080) · 9 camadas",
    "category": "culto",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-66.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-igreja-18",
    "packSlug": "igreja-18",
    "name": "Encontro de Sábado — 19h",
    "description": "Culto · 1:1 (1080×1080) · 9 camadas",
    "category": "culto",
    "accentColor": "#F09048",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/igreja-18.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #F0904844 100%)"
  },
  {
    "id": "pack-igreja-11",
    "packSlug": "igreja-11",
    "name": "Jesus é a Esperança — Encontro 19h",
    "description": "Culto · 1:1 (1080×1080) · 9 camadas",
    "category": "culto",
    "accentColor": "#603018",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/igreja-11.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #60301844 100%)"
  },
  {
    "id": "pack-igreja-19",
    "packSlug": "igreja-19",
    "name": "Cantor ao Vivo — Mais que Vencedor",
    "description": "Evento · 1:1 (1080×1080) · 18 camadas",
    "category": "evento",
    "accentColor": "#C018C0",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/igreja-19.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #C018C044 100%)"
  },
  {
    "id": "pack-038",
    "packSlug": "038",
    "name": "Conferência Conexão — Preletores",
    "description": "Evento · 1:1 (1080×1080) · 22 camadas",
    "category": "evento",
    "accentColor": "#C00018",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/038.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #C0001844 100%)"
  },
  {
    "id": "pack-igreja-8",
    "packSlug": "igreja-8",
    "name": "Dons Espirituais — 20 de Dezembro",
    "description": "Evento · 1:1 (1080×1080) · 16 camadas",
    "category": "evento",
    "accentColor": "#A89078",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/igreja-8.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #A8907844 100%)"
  },
  {
    "id": "pack-igreja-12",
    "packSlug": "igreja-12",
    "name": "Encontro com Deus — Palestra ao Vivo",
    "description": "Evento · 1:1 (1080×1080) · 10 camadas",
    "category": "evento",
    "accentColor": "#307860",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/igreja-12.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #30786044 100%)"
  },
  {
    "id": "pack-igreja-5",
    "packSlug": "igreja-5",
    "name": "Encontro com Deus — Presença",
    "description": "Evento · 1:1 (1080×1080) · 11 camadas",
    "category": "evento",
    "accentColor": "#FF7800",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/igreja-5.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #FF780044 100%)"
  },
  {
    "id": "pack-1-80",
    "packSlug": "1-80",
    "name": "Hoje Tem Arena — Evento Jovem",
    "description": "Evento · 1:1 (1080×1080) · 11 camadas",
    "category": "evento",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-80.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-1-55",
    "packSlug": "1-55",
    "name": "Lançamento Especial — 30 de Agosto",
    "description": "Evento · 1:1 (1080×1080) · 14 camadas",
    "category": "evento",
    "accentColor": "#F0D8C0",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-55.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #F0D8C044 100%)"
  },
  {
    "id": "pack-1-59",
    "packSlug": "1-59",
    "name": "Louvor na Praça — Evento Aberto",
    "description": "Evento · 1:1 (1080×1080) · 13 camadas",
    "category": "evento",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-59.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-igreja-17",
    "packSlug": "igreja-17",
    "name": "Noite de Louvor — Convidado Especial",
    "description": "Evento · 1:1 (1080×1080) · 11 camadas",
    "category": "evento",
    "accentColor": "#007890",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/igreja-17.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #00789044 100%)"
  },
  {
    "id": "pack-igreja-21",
    "packSlug": "igreja-21",
    "name": "Siga na Fé — Palestra ao Vivo",
    "description": "Evento · 1:1 (1080×1080) · 19 camadas",
    "category": "evento",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/igreja-21.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-1-81",
    "packSlug": "1-81",
    "name": "Culto Jovem — Toda Segunda 19h",
    "description": "Ministério · 1:1 (1080×1080) · 9 camadas",
    "category": "ministerio",
    "accentColor": "#D89078",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-81.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #D8907844 100%)"
  },
  {
    "id": "pack-092",
    "packSlug": "092",
    "name": "Culto de Jovens — Pregador",
    "description": "Ministério · 1:1 (1080×1080) · 20 camadas",
    "category": "ministerio",
    "accentColor": "#F03030",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/092.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #F0303044 100%)"
  },
  {
    "id": "pack-019",
    "packSlug": "019",
    "name": "Culto de Jovens — Sábado 20h (Branco)",
    "description": "Ministério · 1:1 (1080×1080) · 7 camadas",
    "category": "ministerio",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/019.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-0105",
    "packSlug": "0105",
    "name": "Voice Coach — Ministério de Louvor",
    "description": "Ministério · 1:1 (800×800) · 11 camadas",
    "category": "ministerio",
    "accentColor": "#601830",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/0105.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #60183044 100%)"
  },
  {
    "id": "pack-023",
    "packSlug": "023",
    "name": "Voz & Louvor — Treinamento",
    "description": "Ministério · 1:1 (800×800) · 14 camadas",
    "category": "ministerio",
    "accentColor": "#60A860",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/023.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #60A86044 100%)"
  },
  {
    "id": "pack-024",
    "packSlug": "024",
    "name": "Workshop Técnica Vocal — Louvor",
    "description": "Ministério · 1:1 (1080×1080) · 16 camadas",
    "category": "ministerio",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/024.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-071",
    "packSlug": "071",
    "name": "Agenda Aberta — Convite & Contato",
    "description": "Agenda · 1:1 (1080×1080) · 13 camadas",
    "category": "agenda",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/071.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-1-47",
    "packSlug": "1-47",
    "name": "Agenda RJ & SP — Programação",
    "description": "Agenda · 1:1 (1080×1080) · 14 camadas",
    "category": "agenda",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-47.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-097",
    "packSlug": "097",
    "name": "Agenda de Setembro — Conferências",
    "description": "Agenda · 1:1 (1080×1080) · 39 camadas",
    "category": "agenda",
    "accentColor": "#604818",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/097.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #60481844 100%)"
  },
  {
    "id": "pack-076",
    "packSlug": "076",
    "name": "Agendas Abertas — Coral",
    "description": "Agenda · 1:1 (1080×1080) · 12 camadas",
    "category": "agenda",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/076.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-021",
    "packSlug": "021",
    "name": "Agendas — Louvor e Palavra",
    "description": "Agenda · 1:1 (1080×1080) · 14 camadas",
    "category": "agenda",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/021.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-096",
    "packSlug": "096",
    "name": "Aviso & Logotipo — Escuro Editorial",
    "description": "Aviso · 1:1 (1080×1080) · 2 camadas",
    "category": "aviso",
    "accentColor": "#183060",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/096.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #18306044 100%)"
  },
  {
    "id": "pack-igreja-25",
    "packSlug": "igreja-25",
    "name": "Faça Sempre o Bem — Campanha",
    "description": "Aviso · 1:1 (1080×1080) · 14 camadas",
    "category": "aviso",
    "accentColor": "#7860C0",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/igreja-25.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #7860C044 100%)"
  },
  {
    "id": "pack-074",
    "packSlug": "074",
    "name": "Novas Estratégias & Propósito",
    "description": "Aviso · 1:1 (1080×1080) · 3 camadas",
    "category": "aviso",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/074.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-1-58",
    "packSlug": "1-58",
    "name": "Novembro Azul — Campanha de Saúde",
    "description": "Aviso · 1:1 (1080×1080) · 15 camadas",
    "category": "aviso",
    "accentColor": "#0078F0",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-58.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #0078F044 100%)"
  },
  {
    "id": "pack-igreja-3",
    "packSlug": "igreja-3",
    "name": "Se Liga! — Aviso Rápido",
    "description": "Aviso · 1:1 (1080×1080) · 11 camadas",
    "category": "aviso",
    "accentColor": "#D83060",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/igreja-3.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #D8306044 100%)"
  },
  {
    "id": "pack-083",
    "packSlug": "083",
    "name": "Culto em Casa — Comunhão",
    "description": "Boas-Vindas · 1:1 (2048×2048) · 23 camadas",
    "category": "boas-vindas",
    "accentColor": "#D8D8FF",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/083.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #D8D8FF44 100%)"
  },
  {
    "id": "pack-igreja-9",
    "packSlug": "igreja-9",
    "name": "A Salvação Está em Deus",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 13 camadas",
    "category": "versiculo",
    "accentColor": "#186090",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/igreja-9.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #18609044 100%)"
  },
  {
    "id": "pack-1-36",
    "packSlug": "1-36",
    "name": "Acredite em Deus",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 15 camadas",
    "category": "versiculo",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-36.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-1-63",
    "packSlug": "1-63",
    "name": "Alimente Sua Fé — Seus Medos Morrerão",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 8 camadas",
    "category": "versiculo",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-63.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-1-79",
    "packSlug": "1-79",
    "name": "Amar a Deus Acima de Todas as Coisas",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 8 camadas",
    "category": "versiculo",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-79.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-098",
    "packSlug": "098",
    "name": "Ame Como Ele Te Ama",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 7 camadas",
    "category": "versiculo",
    "accentColor": "#D8A878",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/098.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #D8A87844 100%)"
  },
  {
    "id": "pack-1-62",
    "packSlug": "1-62",
    "name": "Buscai Primeiro o Reino de Deus",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 12 camadas",
    "category": "versiculo",
    "accentColor": "#604830",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-62.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #60483044 100%)"
  },
  {
    "id": "pack-065",
    "packSlug": "065",
    "name": "Caminhada com Deus",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 5 camadas",
    "category": "versiculo",
    "accentColor": "#F0F0C0",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/065.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #F0F0C044 100%)"
  },
  {
    "id": "pack-1-90",
    "packSlug": "1-90",
    "name": "Confie e Deixe Deus Agir",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 12 camadas",
    "category": "versiculo",
    "accentColor": "#30A8D8",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-90.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #30A8D844 100%)"
  },
  {
    "id": "pack-1-76",
    "packSlug": "1-76",
    "name": "Confie em Deus",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 9 camadas",
    "category": "versiculo",
    "accentColor": "#F0C0A8",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-76.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #F0C0A844 100%)"
  },
  {
    "id": "pack-1-42",
    "packSlug": "1-42",
    "name": "Conheceis a Verdade e Ela Vos Libertará",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 13 camadas",
    "category": "versiculo",
    "accentColor": "#304878",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-42.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #30487844 100%)"
  },
  {
    "id": "pack-1-50",
    "packSlug": "1-50",
    "name": "Deixa Deus Cuidar de Tudo",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 11 camadas",
    "category": "versiculo",
    "accentColor": "#F0D8C0",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-50.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #F0D8C044 100%)"
  },
  {
    "id": "pack-igreja-24",
    "packSlug": "igreja-24",
    "name": "Deus Faz um Manancial no Deserto",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 9 camadas",
    "category": "versiculo",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/igreja-24.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-1-89",
    "packSlug": "1-89",
    "name": "Deus Sempre com Você",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 14 camadas",
    "category": "versiculo",
    "accentColor": "#306060",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-89.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #30606044 100%)"
  },
  {
    "id": "pack-1-68",
    "packSlug": "1-68",
    "name": "Deus Vê Onde Você Pode Chegar",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 11 camadas",
    "category": "versiculo",
    "accentColor": "#30A8C0",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-68.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #30A8C044 100%)"
  },
  {
    "id": "pack-1-84",
    "packSlug": "1-84",
    "name": "Deus é a Resposta",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 10 camadas",
    "category": "versiculo",
    "accentColor": "#D878F0",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-84.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #D878F044 100%)"
  },
  {
    "id": "pack-1-49",
    "packSlug": "1-49",
    "name": "Deus — Presença e Congresso",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 10 camadas",
    "category": "versiculo",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-49.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-060",
    "packSlug": "060",
    "name": "Ele Tem Poder — Fé",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 9 camadas",
    "category": "versiculo",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/060.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-066",
    "packSlug": "066",
    "name": "Ele Vive — Jesus é o Único Caminho",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 6 camadas",
    "category": "versiculo",
    "accentColor": "#C09060",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/066.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #C0906044 100%)"
  },
  {
    "id": "pack-0100",
    "packSlug": "0100",
    "name": "Entregue o Caminho a Ele",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 6 camadas",
    "category": "versiculo",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/0100.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-027",
    "packSlug": "027",
    "name": "Fé + Adoração = Milagre",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 21 camadas",
    "category": "versiculo",
    "accentColor": "#C0C090",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/027.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #C0C09044 100%)"
  },
  {
    "id": "pack-1-35",
    "packSlug": "1-35",
    "name": "Hoje Estarás Comigo no Paraíso",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 9 camadas",
    "category": "versiculo",
    "accentColor": "#FFD8D8",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-35.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #FFD8D844 100%)"
  },
  {
    "id": "pack-1-53",
    "packSlug": "1-53",
    "name": "Jesus Te Ama",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 12 camadas",
    "category": "versiculo",
    "accentColor": "#304860",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-53.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #30486044 100%)"
  },
  {
    "id": "pack-igreja-14",
    "packSlug": "igreja-14",
    "name": "Jesus é Rei — Reina Entre Nós",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 19 camadas",
    "category": "versiculo",
    "accentColor": "#601830",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/igreja-14.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #60183044 100%)"
  },
  {
    "id": "pack-1-43",
    "packSlug": "1-43",
    "name": "Jesus é Tudo Que Eu Preciso",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 9 camadas",
    "category": "versiculo",
    "accentColor": "#C0A890",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-43.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #C0A89044 100%)"
  },
  {
    "id": "pack-1-71",
    "packSlug": "1-71",
    "name": "Jesus é o Amor e o Guia",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 6 camadas",
    "category": "versiculo",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-71.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-1-51",
    "packSlug": "1-51",
    "name": "Jesus — A Paz que Nunca Vai Embora",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 19 camadas",
    "category": "versiculo",
    "accentColor": "#604830",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-51.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #60483044 100%)"
  },
  {
    "id": "pack-1-93",
    "packSlug": "1-93",
    "name": "Jesus — Acredite",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 10 camadas",
    "category": "versiculo",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-93.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-1-41",
    "packSlug": "1-41",
    "name": "Jesus — Rei dos Reis",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 12 camadas",
    "category": "versiculo",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-41.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-0104",
    "packSlug": "0104",
    "name": "Leão de Judá — Força & Fé",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 4 camadas",
    "category": "versiculo",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/0104.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-013",
    "packSlug": "013",
    "name": "Leão de Judá — Mensagem",
    "description": "Versículo & Frase · 1:1 (826×720) · 4 camadas",
    "category": "versiculo",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/013.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-1-46",
    "packSlug": "1-46",
    "name": "Mil Cairão ao Teu Lado (Salmos 91)",
    "description": "Versículo & Frase · 1:1 (1000×1000) · 9 camadas",
    "category": "versiculo",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-46.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-1-72",
    "packSlug": "1-72",
    "name": "Nada Vai Me Separar de Ti, Jesus",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 7 camadas",
    "category": "versiculo",
    "accentColor": "#00F0A8",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-72.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #00F0A844 100%)"
  },
  {
    "id": "pack-067",
    "packSlug": "067",
    "name": "Nas Mãos de Deus",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 3 camadas",
    "category": "versiculo",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/067.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-1-74",
    "packSlug": "1-74",
    "name": "Não Sou Nada — Deus é Tudo (Urbano)",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 6 camadas",
    "category": "versiculo",
    "accentColor": "#603030",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-74.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #60303044 100%)"
  },
  {
    "id": "pack-1-40",
    "packSlug": "1-40",
    "name": "Não Temas, Eu Venci o Mundo",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 17 camadas",
    "category": "versiculo",
    "accentColor": "#D8C090",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-40.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #D8C09044 100%)"
  },
  {
    "id": "pack-1-83",
    "packSlug": "1-83",
    "name": "O Amor de Deus é Maior",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 15 camadas",
    "category": "versiculo",
    "accentColor": "#A89078",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-83.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #A8907844 100%)"
  },
  {
    "id": "pack-1-37",
    "packSlug": "1-37",
    "name": "O Caminho da Perfeição é Deus",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 22 camadas",
    "category": "versiculo",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-37.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-igreja-22",
    "packSlug": "igreja-22",
    "name": "O Leme da Sua Vida — Deus no Controle",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 14 camadas",
    "category": "versiculo",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/igreja-22.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-1-75",
    "packSlug": "1-75",
    "name": "O Que é Impossível aos Homens é Possível a Deus",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 10 camadas",
    "category": "versiculo",
    "accentColor": "#604830",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-75.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #60483044 100%)"
  },
  {
    "id": "pack-1-86",
    "packSlug": "1-86",
    "name": "O Segredo é Ter Fé em Deus",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 10 camadas",
    "category": "versiculo",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-86.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-1-85",
    "packSlug": "1-85",
    "name": "Obrigado Deus por Me Abençoar",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 14 camadas",
    "category": "versiculo",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-85.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-1-61",
    "packSlug": "1-61",
    "name": "Ore — Deus Entende Você",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 10 camadas",
    "category": "versiculo",
    "accentColor": "#187878",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-61.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #18787844 100%)"
  },
  {
    "id": "pack-084",
    "packSlug": "084",
    "name": "Os Sonhos de Deus São Maiores",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 7 camadas",
    "category": "versiculo",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/084.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-1-38",
    "packSlug": "1-38",
    "name": "Pai, Perdoa-lhes — Cruz",
    "description": "Versículo & Frase · 1:1 (1000×1000) · 14 camadas",
    "category": "versiculo",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-38.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-0107",
    "packSlug": "0107",
    "name": "Paz na Guerra (Filipenses 4:7)",
    "description": "Versículo & Frase · 4:5 (1080×1436) · 6 camadas",
    "category": "versiculo",
    "accentColor": "#600000",
    "nativeFormat": "4:5",
    "previewImageUrl": "/assets/studio-templates/previews-extra/0107.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #60000044 100%)"
  },
  {
    "id": "pack-0102",
    "packSlug": "0102",
    "name": "Salmos 23:4 — Não Estou Só",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 6 camadas",
    "category": "versiculo",
    "accentColor": "#787848",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/0102.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #78784844 100%)"
  },
  {
    "id": "pack-075",
    "packSlug": "075",
    "name": "Seja Como um Leão — Foco",
    "description": "Versículo & Frase · 1:1 (1436×1436) · 8 camadas",
    "category": "versiculo",
    "accentColor": "#601800",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/075.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #60180044 100%)"
  },
  {
    "id": "pack-igreja-27",
    "packSlug": "igreja-27",
    "name": "Senhor, Acredito na Sua Palavra",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 21 camadas",
    "category": "versiculo",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/igreja-27.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-1-88",
    "packSlug": "1-88",
    "name": "Senhor, em Teu Amor Me Sustento",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 15 camadas",
    "category": "versiculo",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-88.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-069",
    "packSlug": "069",
    "name": "Somos o Povo da Cruz",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 9 camadas",
    "category": "versiculo",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/069.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-072",
    "packSlug": "072",
    "name": "Sonhe Alto — Palavra de Fé",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 7 camadas",
    "category": "versiculo",
    "accentColor": "#FFC0A8",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/072.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #FFC0A844 100%)"
  },
  {
    "id": "pack-1-48",
    "packSlug": "1-48",
    "name": "Sua Alegria em Cristo Derruba Inimigos",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 15 camadas",
    "category": "versiculo",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-48.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-1-69",
    "packSlug": "1-69",
    "name": "Só Jesus Salva",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 12 camadas",
    "category": "versiculo",
    "accentColor": "#303060",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-69.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #30306044 100%)"
  },
  {
    "id": "pack-igreja-23",
    "packSlug": "igreja-23",
    "name": "Te Amo Deus — Tu És Tudo",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 11 camadas",
    "category": "versiculo",
    "accentColor": "#604878",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/igreja-23.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #60487844 100%)"
  },
  {
    "id": "pack-1-77",
    "packSlug": "1-77",
    "name": "Trilhe o Caminho de Deus",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 10 camadas",
    "category": "versiculo",
    "accentColor": "#604830",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-77.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #60483044 100%)"
  },
  {
    "id": "pack-1-56",
    "packSlug": "1-56",
    "name": "Tudo Posso Naquele que Me Fortalece",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 14 camadas",
    "category": "versiculo",
    "accentColor": "#6090A8",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-56.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #6090A844 100%)"
  },
  {
    "id": "pack-1-82",
    "packSlug": "1-82",
    "name": "Tudo é Possível (Marcos 9:23)",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 14 camadas",
    "category": "versiculo",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-82.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-1-60",
    "packSlug": "1-60",
    "name": "Uma Esperança Eterna",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 8 camadas",
    "category": "versiculo",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-60.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-022",
    "packSlug": "022",
    "name": "Vida com Deus — Devocional",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 4 camadas",
    "category": "versiculo",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/022.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  },
  {
    "id": "pack-070",
    "packSlug": "070",
    "name": "Vida — Viver com Qualidade em Cristo",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 6 camadas",
    "category": "versiculo",
    "accentColor": "#A8F0C0",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/070.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #A8F0C044 100%)"
  },
  {
    "id": "pack-1-44",
    "packSlug": "1-44",
    "name": "É Preciso Confiar em Deus Sempre",
    "description": "Versículo & Frase · 1:1 (1080×1080) · 14 camadas",
    "category": "versiculo",
    "accentColor": "#3b82f6",
    "nativeFormat": "1:1",
    "previewImageUrl": "/assets/studio-templates/previews-extra/1-44.webp",
    "previewBgCss": "linear-gradient(135deg, #0b1120 0%, #3b82f644 100%)"
  }
];

export const STUDIO_EXTRA_PACK_SLUGS: string[] = EXTRA_TEMPLATE_META.map((meta) => meta.packSlug);

export const STUDIO_TEMPLATES_EXTRA: StudioTemplateDef[] = EXTRA_TEMPLATE_META.map((meta) => ({
  ...meta,
  tier: 'extra',
  build: (_format: StudioFormat): StudioArt => cloneExtraArt(meta.id),
}));
