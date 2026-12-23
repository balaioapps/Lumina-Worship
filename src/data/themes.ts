import type {
  BackgroundEffect,
  LiveContent,
  ProjectionSettings,
  ThemePreset,
  ThemeTopicCategory,
} from '../types/worship';
import crossGloriaDouradaImg from '../assets/images/cross_gloria_dourada_1797799955847.jpg';
import crossCalvarioImg from '../assets/images/cross_calvario_1797799956594.jpg';
import crossAzulCelestialImg from '../assets/images/cross_azul_celestial_1797799959239.jpg';
import crossMinimalLedImg from '../assets/images/cross_minimal_led_clean.jpg';
import bgCloudsGloryImg from '../assets/images/bg_clouds_glory_1797861481034.jpg';
import bgFireEmbersImg from '../assets/images/bg_fire_embers_1797861482107.jpg';
import bgStageRaysImg from '../assets/images/bg_stage_rays_1797861484668.jpg';
import bgLiquidWavesImg from '../assets/images/bg_liquid_waves_1797861482581.jpg';
import bgAuroraMistImg from '../assets/images/bg_aurora_mist_1797861484251.jpg';
import bgStarsBokehImg from '../assets/images/bg_stars_bokeh_1797861482664.jpg';
import bgAdoracaoPalcoImg from '../assets/images/bg_adoracao_palco_1797864749109.jpg';
import bgLouvorAzulImg from '../assets/images/bg_louvor_azul_telao_1797865305565.jpg';
import bgNaturezaCeuImg from '../assets/images/bg_natureza_ceu_1797864750692.jpg';
import bgBatismoAguaImg from '../assets/images/bg_batismo_agua_luz_1797865307107.jpg';
import bgNoiteEstreladaImg from '../assets/images/bg_noite_estrelada_monte_1797865307551.jpg';
import bgSantaCeiaImg from '../assets/images/bg_santa_ceia_1797864751968.jpg';
import bibliaPergaminhoImg from '../assets/images/biblia_pergaminho_editorial_1797881428010.jpg';
import bibliaLuzSantuarioImg from '../assets/images/biblia_luz_santuario_1797881428212.jpg';
import bibliaVitralImg from '../assets/images/biblia_vitral_palavra_1797881428780.jpg';
import bibliaCarvalhoImg from '../assets/images/biblia_carvalho_ouro_1797881430391.jpg';
import palcoViolaoImg from '../assets/images/palco_violao_culto_1797986755124.jpg';
import naturezaCachoeiraImg from '../assets/images/natureza_cachoeira_luz_1797986755865.jpg';
import oceanoPorSolImg from '../assets/images/oceano_por_sol_1797986756029.jpg';
import bibliaVelasImg from '../assets/images/biblia_velas_leitura_1797986756156.jpg';
import trigoColheitaImg from '../assets/images/trigo_colheita_ouro_1797986757175.jpg';
import cruzNuvensVerticalImg from '../assets/images/cruz_nuvens_vertical_1797986768394.jpg';

export type BackgroundFilterKey = 'all' | 'cmg' | 'bible' | BackgroundEffect;
export type ThemeTopicFilterKey = 'all' | ThemeTopicCategory;

export const DEFAULT_BIBLE_THEME_ID = 'biblia-luz-santuario';

export const THEME_TOPIC_LABELS: { id: ThemeTopicFilterKey; label: string }[] = [
  { id: 'all', label: 'Todos os temas' },
  { id: 'culto', label: 'Culto & Palco' },
  { id: 'natureza', label: 'Natureza & Criação' },
  { id: 'biblia', label: 'Bíblia & Palavra' },
  { id: 'sacro', label: 'Cruz & Ceia' },
  { id: 'fogo', label: 'Fogo & Avivamento' },
  { id: 'aurora', label: 'Aurora & Céus' },
  { id: 'jovens', label: 'Jovens & Conferência' },
];

export const BACKGROUND_EFFECT_LABELS: { id: BackgroundFilterKey; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'cmg', label: 'Estilo CMG' },
  { id: 'bible', label: 'Bíblia (Sóbrios)' },
  { id: 'cross', label: 'Cruz' },
  { id: 'fire', label: 'Fogo' },
  { id: 'clouds', label: 'Nuvens' },
  { id: 'prism', label: 'Vidro Canelado' },
  { id: 'liquid', label: 'Líquido' },
  { id: 'halo', label: 'Halo' },
  { id: 'topo', label: 'Topográfico' },
  { id: 'mosaic', label: 'Vitral' },
  { id: 'rays', label: 'Raios' },
  { id: 'particles', label: 'Partículas' },
  { id: 'aurora', label: 'Aurora' },
  { id: 'starfield', label: 'Estrelas' },
  { id: 'geometric', label: 'Geométrico' },
  { id: 'fog', label: 'Névoa' },
];

export const THEME_PRESETS: ThemePreset[] = [
  // =========================================================================
  // COLEÇÃO CHURCH MOTION GRAPHICS (CMG) — 24 Fundos Nativos em 60fps
  // =========================================================================

  // 1. Cruz & Glória (4 fundos)
  {
    id: 'cmg-cruz-gloria-dourada',
    name: 'Cruz de Glória Dourada',
    description: 'Cruz luminosa com feixes volumétricos em ouro e âmbar para adoração e Páscoa.',
    effect: 'cross',
    collection: 'cmg',
    baseColor: '#0e0802',
    midColor: '#452406',
    glowColor: '#d97706',
    accentColor: '#fde68a',
    cloudOpacity: 0.62,
    vignetteStrength: 0.72,
    backdropImageUrl: crossGloriaDouradaImg,
  },
  {
    id: 'cmg-cruz-calvario',
    name: 'Cruz no Calvário',
    description: 'Cruz radiante sobre vinho carmesim e bruma dourada para Santa Ceia e momentos solenes.',
    effect: 'cross',
    collection: 'cmg',
    baseColor: '#120306',
    midColor: '#4f0f1e',
    glowColor: '#be123c',
    accentColor: '#fcd34d',
    cloudOpacity: 0.68,
    vignetteStrength: 0.76,
    backdropImageUrl: crossCalvarioImg,
  },
  {
    id: 'cmg-cruz-azul-celestial',
    name: 'Cruz Azul Celestial',
    description: 'Cruz atmosférica em azul royal e raios safira para cultos de domingo e louvor.',
    effect: 'cross',
    collection: 'cmg',
    baseColor: '#020714',
    midColor: '#0d2b63',
    glowColor: '#2563eb',
    accentColor: '#93c5fd',
    cloudOpacity: 0.6,
    vignetteStrength: 0.7,
    backdropImageUrl: crossAzulCelestialImg,
  },
  {
    id: 'cmg-cruz-minimal-led',
    name: 'Cruz Minimalista LED',
    description: 'Cruz sutil em linhas de luz prateada sobre ardósia escura para painel LED e pregação.',
    effect: 'cross',
    collection: 'cmg',
    baseColor: '#06080c',
    midColor: '#192231',
    glowColor: '#64748b',
    accentColor: '#e2e8f0',
    cloudOpacity: 0.45,
    vignetteStrength: 0.74,
    backdropImageUrl: crossMinimalLedImg,
  },

  // 2. Fogo & Avivamento (3 fundos)
  {
    id: 'cmg-fogo-espirito',
    name: 'Fogo do Espírito',
    description: 'Chamas suaves e brasas luminosas em âmbar e ouro vivo para Pentecostes e avivamento.',
    effect: 'fire',
    collection: 'cmg',
    baseColor: '#120502',
    midColor: '#5c1d07',
    glowColor: '#ea580c',
    accentColor: '#fde047',
    cloudOpacity: 0.62,
    vignetteStrength: 0.72,
    backdropImageUrl: bgFireEmbersImg,
  },
  {
    id: 'cmg-sarca-ardente',
    name: 'Sarça Ardente',
    description: 'Brasas profundas em cobre, rubi e ouro sobre fundo escuro para vigílias e clamor.',
    effect: 'fire',
    collection: 'cmg',
    baseColor: '#140405',
    midColor: '#611216',
    glowColor: '#dc2626',
    accentColor: '#fdba74',
    cloudOpacity: 0.65,
    vignetteStrength: 0.75,
    backdropImageUrl: bgFireEmbersImg,
  },
  {
    id: 'cmg-chama-azul-altar',
    name: 'Chama Azul do Altar',
    description: 'Chamas etéreas em azul cobalto e fagulhas brancas para cultos jovens e conferências.',
    effect: 'fire',
    collection: 'cmg',
    baseColor: '#020817',
    midColor: '#0c2f6e',
    glowColor: '#0284c7',
    accentColor: '#bae6fd',
    cloudOpacity: 0.56,
    vignetteStrength: 0.7,
    backdropImageUrl: bgFireEmbersImg,
  },

  // 3. Nuvens & Céu de Glória (3 fundos)
  {
    id: 'cmg-nuvens-manha',
    name: 'Nuvens da Manhã',
    description: 'Camadas de nuvens celestiais iluminadas por dourado suave e azul sereno.',
    effect: 'clouds',
    collection: 'cmg',
    baseColor: '#071324',
    midColor: '#1c406b',
    glowColor: '#38bdf8',
    accentColor: '#fde68a',
    cloudOpacity: 0.72,
    vignetteStrength: 0.62,
    backdropImageUrl: bgCloudsGloryImg,
  },
  {
    id: 'cmg-trono-nuvens',
    name: 'Trono nas Nuvens',
    description: 'Nuvens volumétricas profundas em índigo e feixes prateados para adoração contemplativa.',
    effect: 'clouds',
    collection: 'cmg',
    baseColor: '#050614',
    midColor: '#1e1b4b',
    glowColor: '#4f46e5',
    accentColor: '#cbd5e1',
    cloudOpacity: 0.74,
    vignetteStrength: 0.68,
    backdropImageUrl: bgCloudsGloryImg,
  },
  {
    id: 'cmg-por-do-sol-graca',
    name: 'Pôr do Sol da Graça',
    description: 'Nuvens crepusculares em violeta, coral quente e ouro para cultos da noite.',
    effect: 'clouds',
    collection: 'cmg',
    baseColor: '#140814',
    midColor: '#4c1d4b',
    glowColor: '#e11d48',
    accentColor: '#fbbf24',
    cloudOpacity: 0.72,
    vignetteStrength: 0.68,
    backdropImageUrl: bgCloudsGloryImg,
  },

  // 4. Vidro Canelado & Prisma (3 fundos)
  {
    id: 'cmg-vidro-canelado-ambar',
    name: 'Vidro Canelado Âmbar',
    description: 'Colunas de vidro canelado refratando feixes quentes de ouro e bronze no estilo CMG.',
    effect: 'prism',
    collection: 'cmg',
    baseColor: '#110903',
    midColor: '#4a2508',
    glowColor: '#f59e0b',
    accentColor: '#fef08a',
    cloudOpacity: 0.58,
    vignetteStrength: 0.68,
    backdropImageUrl: bgStageRaysImg,
  },
  {
    id: 'cmg-prisma-safira',
    name: 'Prisma Safira',
    description: 'Refração vertical em vidro fosco com luzes azul royal e ciano para abertura e louvor.',
    effect: 'prism',
    collection: 'cmg',
    baseColor: '#020817',
    midColor: '#0e3266',
    glowColor: '#0ea5e9',
    accentColor: '#7dd3fc',
    cloudOpacity: 0.56,
    vignetteStrength: 0.66,
    backdropImageUrl: bgStageRaysImg,
  },
  {
    id: 'cmg-catedral-refratada',
    name: 'Catedral Refratada',
    description: 'Vidro canelado em ameixa profundo e luz rosé suave para Santa Ceia e oração.',
    effect: 'prism',
    collection: 'cmg',
    baseColor: '#100514',
    midColor: '#3f1545',
    glowColor: '#c026d3',
    accentColor: '#f9a8d4',
    cloudOpacity: 0.6,
    vignetteStrength: 0.7,
    backdropImageUrl: bgStageRaysImg,
  },

  // 5. Fluxo Líquido & Seda (3 fundos)
  {
    id: 'cmg-seda-liquida-dourada',
    name: 'Seda Líquida Dourada',
    description: 'Fitas fluidas sedosas em ouro e obsidiana com reflexos suaves para celebração.',
    effect: 'liquid',
    collection: 'cmg',
    baseColor: '#0d0904',
    midColor: '#422a08',
    glowColor: '#eab308',
    accentColor: '#fef3c7',
    cloudOpacity: 0.54,
    vignetteStrength: 0.66,
    backdropImageUrl: bgLiquidWavesImg,
  },
  {
    id: 'cmg-mare-de-graca',
    name: 'Maré de Graça',
    description: 'Ondas líquidas em azul petróleo, safira e esmeralda simbolizando águas vivas.',
    effect: 'liquid',
    collection: 'cmg',
    baseColor: '#021017',
    midColor: '#0c3e4d',
    glowColor: '#06b6d4',
    accentColor: '#6ee7b7',
    cloudOpacity: 0.58,
    vignetteStrength: 0.64,
    backdropImageUrl: bgLiquidWavesImg,
  },
  {
    id: 'cmg-vinho-ouro-fluido',
    name: 'Vinho & Ouro Fluido',
    description: 'Véus líquidos em bordô profundo e champanhe dourado para Santa Ceia e Páscoa.',
    effect: 'liquid',
    collection: 'cmg',
    baseColor: '#140408',
    midColor: '#521024',
    glowColor: '#e11d48',
    accentColor: '#fde68a',
    cloudOpacity: 0.6,
    vignetteStrength: 0.7,
    backdropImageUrl: bgLiquidWavesImg,
  },

  // 6. Halo & Luz Anamórfica (3 fundos)
  {
    id: 'cmg-horizonte-anamorfico',
    name: 'Horizonte Anamórfico',
    description: 'Halo luminoso suave com reflexo horizontal cinematográfico em âmbar e azul noturno.',
    effect: 'halo',
    collection: 'cmg',
    baseColor: '#050812',
    midColor: '#1d2842',
    glowColor: '#f59e0b',
    accentColor: '#fef3c7',
    cloudOpacity: 0.52,
    vignetteStrength: 0.72,
    backdropImageUrl: bgStageRaysImg,
  },
  {
    id: 'cmg-alvorada-graca',
    name: 'Alvorada da Graça',
    description: 'Halo crepuscular em cobre suave e índigo profundo para oração e leitura bíblica.',
    effect: 'halo',
    collection: 'cmg',
    baseColor: '#0a0714',
    midColor: '#2d1c45',
    glowColor: '#fb7185',
    accentColor: '#fed7aa',
    cloudOpacity: 0.55,
    vignetteStrength: 0.7,
    backdropImageUrl: bgCloudsGloryImg,
  },
  {
    id: 'cmg-coroa-de-luz',
    name: 'Coroa de Luz',
    description: 'Anéis radiantes serenos em azul profundo e prata estelar para adoração solene.',
    effect: 'halo',
    collection: 'cmg',
    baseColor: '#030816',
    midColor: '#0f2757',
    glowColor: '#3b82f6',
    accentColor: '#e0f2fe',
    cloudOpacity: 0.54,
    vignetteStrength: 0.72,
    backdropImageUrl: bgStageRaysImg,
  },

  // 7. Ondas Topográficas (3 fundos)
  {
    id: 'cmg-montanhas-de-luz',
    name: 'Montanhas de Luz',
    description: 'Curvas topográficas luminosas em azul cobalto e gelo para conferências e jovens.',
    effect: 'topo',
    collection: 'cmg',
    baseColor: '#030814',
    midColor: '#0e2859',
    glowColor: '#2563eb',
    accentColor: '#93c5fd',
    cloudOpacity: 0.46,
    vignetteStrength: 0.68,
    backdropImageUrl: bgAuroraMistImg,
  },
  {
    id: 'cmg-brisa-espirito',
    name: 'Brisa do Espírito',
    description: 'Relevos topográficos fluidos em esmeralda e azul petróleo para cultos contemporâneos.',
    effect: 'topo',
    collection: 'cmg',
    baseColor: '#02120f',
    midColor: '#0a3d35',
    glowColor: '#10b981',
    accentColor: '#99f6e4',
    cloudOpacity: 0.48,
    vignetteStrength: 0.66,
    backdropImageUrl: bgLiquidWavesImg,
  },
  {
    id: 'cmg-horizonte-avivamento',
    name: 'Horizonte de Avivamento',
    description: 'Ondas topográficas em índigo profundo com linhas douradas para aberturas e congressos.',
    effect: 'topo',
    collection: 'cmg',
    baseColor: '#070617',
    midColor: '#231b59',
    glowColor: '#6366f1',
    accentColor: '#fcd34d',
    cloudOpacity: 0.48,
    vignetteStrength: 0.7,
    backdropImageUrl: bgAuroraMistImg,
  },

  // 8. Vitral & Mosaico Luminoso (2 fundos)
  {
    id: 'cmg-vitral-contemporaneo',
    name: 'Vitral Contemporâneo',
    description: 'Facetas translúcidas de catedral em azul royal e ouro respirando suavemente.',
    effect: 'mosaic',
    collection: 'cmg',
    baseColor: '#040917',
    midColor: '#142c5c',
    glowColor: '#3b82f6',
    accentColor: '#fcd34d',
    cloudOpacity: 0.54,
    vignetteStrength: 0.7,
    backdropImageUrl: bgAuroraMistImg,
  },
  {
    id: 'cmg-jubileu-dourado',
    name: 'Jubileu Dourado',
    description: 'Mosaico luminoso em âmbar, bronze e bokeh dourado para celebrações especiais.',
    effect: 'mosaic',
    collection: 'cmg',
    baseColor: '#120a03',
    midColor: '#472809',
    glowColor: '#f59e0b',
    accentColor: '#fef08a',
    cloudOpacity: 0.56,
    vignetteStrength: 0.7,
    backdropImageUrl: bgFireEmbersImg,
  },

  // =========================================================================
  // TEMAS CLÁSSICOS & ORIGINAIS DO LUMINA WORSHIP (preservados 100%)
  // =========================================================================
  {
    id: 'celestial-aurora',
    name: 'Celestial Aurora Pro',
    description: 'Ondas fluidas em ciano brilhante e azul profundo para cultos contemporâneos.',
    effect: 'aurora',
    baseColor: '#020617',
    midColor: '#0369a1',
    glowColor: '#06b6d4',
    accentColor: '#38bdf8',
    cloudOpacity: 0.72,
    vignetteStrength: 0.65,
    backdropImageUrl: bgAuroraMistImg,
  },
  {
    id: 'golden-worship',
    name: 'Adoração Dourada',
    description: 'Raios âmbar aquecidos e partículas solares para momentos de louvor.',
    effect: 'rays',
    baseColor: '#170f02',
    midColor: '#78350f',
    glowColor: '#f59e0b',
    accentColor: '#fde68a',
    cloudOpacity: 0.68,
    vignetteStrength: 0.7,
    backdropImageUrl: bgStageRaysImg,
  },
  {
    id: 'neon-grace',
    name: 'Graça Neon',
    description: 'Malha geométrica em azul elétrico e púrpura para cultos dinâmicos.',
    effect: 'geometric',
    baseColor: '#030712',
    midColor: '#3b0764',
    glowColor: '#8b5cf6',
    accentColor: '#c4b5fd',
    cloudOpacity: 0.65,
    vignetteStrength: 0.68,
    backdropImageUrl: bgStageRaysImg,
  },
  {
    id: 'midnight-cathedral',
    name: 'Catedral da Meia-Noite',
    description: 'Névoa profunda aveludada em tons de ameixa e prata estelar.',
    effect: 'fog',
    baseColor: '#0f0518',
    midColor: '#3b1853',
    glowColor: '#a855f7',
    accentColor: '#e9d5ff',
    cloudOpacity: 0.75,
    vignetteStrength: 0.76,
    backdropImageUrl: bgCloudsGloryImg,
  },
  {
    id: 'minimalist-clean',
    name: 'Minimalista Clássico',
    description: 'Fundo escuro profundo de alto contraste com foco total na leitura.',
    effect: 'particles',
    baseColor: '#090a0f',
    midColor: '#1e2230',
    glowColor: '#64748b',
    accentColor: '#f8fafc',
    cloudOpacity: 0.4,
    vignetteStrength: 0.6,
    backdropImageUrl: bgStarsBokehImg,
  },
  // Raios de luz e feixes de palco
  {
    id: 'santuario-de-luz',
    name: 'Santuário de Luz',
    description: 'Raios de luz âmbar dourados e partículas flutuantes para adoração profunda.',
    effect: 'rays',
    baseColor: '#100a02',
    midColor: '#4a2606',
    glowColor: '#f59e0b',
    accentColor: '#fde68a',
    cloudOpacity: 0.65,
    vignetteStrength: 0.68,
    backdropImageUrl: bgStageRaysImg,
  },
  {
    id: 'ceia-veludo',
    name: 'Ceia de Veludo Dourado',
    description: 'Vinho profundo aveludado e luz dourada solene para a Santa Ceia.',
    effect: 'fog',
    baseColor: '#120406',
    midColor: '#4a0f1d',
    glowColor: '#e11d48',
    accentColor: '#fcd34d',
    cloudOpacity: 0.72,
    vignetteStrength: 0.74,
    backdropImageUrl: bgLiquidWavesImg,
  },
  {
    id: 'gloria-royal',
    name: 'Glória Azul Royal',
    description: 'Feixes de palco azul royal e safira para abertura e adoração.',
    effect: 'rays',
    baseColor: '#030816',
    midColor: '#0d255e',
    glowColor: '#2563eb',
    accentColor: '#60a5fa',
    cloudOpacity: 0.62,
    vignetteStrength: 0.64,
    backdropImageUrl: bgStageRaysImg,
  },
  {
    id: 'feixes-dourados',
    name: 'Feixes Dourados',
    description: 'Raios de luz quente âmbar e ouro para celebração e louvor.',
    effect: 'rays',
    baseColor: '#120a03',
    midColor: '#422408',
    glowColor: '#d97706',
    accentColor: '#fbbf24',
    cloudOpacity: 0.58,
    vignetteStrength: 0.66,
    backdropImageUrl: bgStageRaysImg,
  },

  // Partículas e brilhos flutuantes
  {
    id: 'poeira-de-luz',
    name: 'Poeira de Luz',
    description: 'Partículas luminosas flutuando suavemente em azul celeste.',
    effect: 'particles',
    baseColor: '#040a17',
    midColor: '#0f2d59',
    glowColor: '#3b82f6',
    accentColor: '#93c5fd',
    cloudOpacity: 0.54,
    vignetteStrength: 0.66,
    backdropImageUrl: bgStarsBokehImg,
  },
  {
    id: 'brasas-vivas',
    name: 'Brasas Vivas',
    description: 'Fagulhas douradas subindo lentamente em clima de adoração.',
    effect: 'particles',
    baseColor: '#140804',
    midColor: '#4a1c0b',
    glowColor: '#ea580c',
    accentColor: '#fdba74',
    cloudOpacity: 0.54,
    vignetteStrength: 0.7,
    backdropImageUrl: bgFireEmbersImg,
  },

  // Ondas de aurora e seda fluida
  {
    id: 'aurora-celestial',
    name: 'Aurora Celestial',
    description: 'Ondas fluidas de luz azul royal e ciano em movimento contínuo.',
    effect: 'aurora',
    baseColor: '#030917',
    midColor: '#0c2c5e',
    glowColor: '#0ea5e9',
    accentColor: '#38bdf8',
    cloudOpacity: 0.52,
    vignetteStrength: 0.62,
    backdropImageUrl: bgAuroraMistImg,
  },
  {
    id: 'seda-violeta',
    name: 'Seda Violeta',
    description: 'Cortinas sedosas índigo e azul profundo para ministração.',
    effect: 'aurora',
    baseColor: '#080618',
    midColor: '#241b5e',
    glowColor: '#6366f1',
    accentColor: '#a5b4fc',
    cloudOpacity: 0.54,
    vignetteStrength: 0.66,
    backdropImageUrl: bgLiquidWavesImg,
  },

  // Céu estrelado e nebulosa suave
  {
    id: 'constelacao-adoracao',
    name: 'Constelação',
    description: 'Céu estrelado cintilante com nebulosa azul profunda.',
    effect: 'starfield',
    baseColor: '#020612',
    midColor: '#0b224a',
    glowColor: '#2563eb',
    accentColor: '#93c5fd',
    cloudOpacity: 0.56,
    vignetteStrength: 0.68,
    backdropImageUrl: bgStarsBokehImg,
  },
  {
    id: 'noite-infinita',
    name: 'Noite Infinita',
    description: 'Estrelas suaves sobre nebulosa índigo para vigílias e oração.',
    effect: 'starfield',
    baseColor: '#050513',
    midColor: '#1c1845',
    glowColor: '#4f46e5',
    accentColor: '#c7d2fe',
    cloudOpacity: 0.54,
    vignetteStrength: 0.7,
    backdropImageUrl: bgStarsBokehImg,
  },

  // Linhas geométricas modernas para jovens
  {
    id: 'pulso-jovem',
    name: 'Pulso Jovem',
    description: 'Malha geométrica moderna em azul elétrico para cultos jovens.',
    effect: 'geometric',
    baseColor: '#030714',
    midColor: '#0e2454',
    glowColor: '#2563eb',
    accentColor: '#60a5fa',
    cloudOpacity: 0.45,
    vignetteStrength: 0.66,
    backdropImageUrl: bgStageRaysImg,
  },
  {
    id: 'horizonte-prisma',
    name: 'Horizonte Prisma',
    description: 'Linhas vetoriais contemporâneas em azul cobalto e índigo.',
    effect: 'geometric',
    baseColor: '#060717',
    midColor: '#1d1f59',
    glowColor: '#4f46e5',
    accentColor: '#818cf8',
    cloudOpacity: 0.46,
    vignetteStrength: 0.68,
    backdropImageUrl: bgAuroraMistImg,
  },

  // Névoa volumétrica clássica (todos os presets existentes preservados)
  {
    id: 'oceano-profundo',
    name: 'Oceano Profundo',
    description: 'Bruma safira e azul abissal para momentos de adoração.',
    effect: 'fog',
    baseColor: '#030c18',
    midColor: '#0c2c4d',
    glowColor: '#1e6b9e',
    accentColor: '#38bdf8',
    cloudOpacity: 0.74,
    vignetteStrength: 0.66,
    backdropImageUrl: bgLiquidWavesImg,
  },
  {
    id: 'brasa-dourada',
    name: 'Brasa Dourada',
    description: 'Âmbar quente e bronze profundo para cultos intimistas.',
    effect: 'fog',
    baseColor: '#140b04',
    midColor: '#45220a',
    glowColor: '#b4621a',
    accentColor: '#f59e0b',
    cloudOpacity: 0.7,
    vignetteStrength: 0.68,
    backdropImageUrl: bgFireEmbersImg,
  },
  {
    id: 'noite-adoracao',
    name: 'Noite de Adoração',
    description: 'Ardósia noturna e fumaça prateada de alto contraste.',
    effect: 'fog',
    baseColor: '#07090d',
    midColor: '#1a2230',
    glowColor: '#4b5c75',
    accentColor: '#cbd5e1',
    cloudOpacity: 0.68,
    vignetteStrength: 0.72,
    backdropImageUrl: bgCloudsGloryImg,
  },
  {
    id: 'carmesim-solene',
    name: 'Carmesim Solene',
    description: 'Vinho profundo e mogno para Ceia e momentos solenes.',
    effect: 'fog',
    baseColor: '#140508',
    midColor: '#47121d',
    glowColor: '#9b233a',
    accentColor: '#fb7185',
    cloudOpacity: 0.68,
    vignetteStrength: 0.7,
    backdropImageUrl: bgLiquidWavesImg,
  },
  {
    id: 'esmeralda-sagrada',
    name: 'Esmeralda Sagrada',
    description: 'Névoa esmeralda volumétrica com contraste cinematográfico.',
    effect: 'fog',
    baseColor: '#03130e',
    midColor: '#0b3d2d',
    glowColor: '#1f8a65',
    accentColor: '#34d399',
    cloudOpacity: 0.78,
    vignetteStrength: 0.62,
    backdropImageUrl: bgAuroraMistImg,
  },
  {
    id: 'puro-minimal',
    name: 'Puro Minimal',
    description: 'Preto fosco sólido para painéis de LED de altíssimo contraste.',
    effect: 'fog',
    baseColor: '#050709',
    midColor: '#080b0f',
    glowColor: '#111827',
    accentColor: '#60a5fa',
    cloudOpacity: 0.16,
    vignetteStrength: 0.4,
    minimal: true,
    backdropImageUrl: bgStarsBokehImg,
  },

  // =========================================================================
  // COLEÇÃO BÍBLIA SAGRADA — Sóbrios e Editoriais para Leitura Contínua
  // =========================================================================
  {
    id: 'biblia-luz-santuario',
    name: 'Luz no Santuário',
    description: 'Pedra escura de santuário com facho dourado sereno para leitura bíblica solene.',
    effect: 'rays',
    collection: 'bible',
    baseColor: '#0b0907',
    midColor: '#2d2215',
    glowColor: '#a17a3a',
    accentColor: '#f5deb3',
    cloudOpacity: 0.34,
    vignetteStrength: 0.78,
    backdropImageUrl: bibliaLuzSantuarioImg,
  },
  {
    id: 'biblia-pergaminho-editorial',
    name: 'Pergaminho Editorial',
    description: 'Textura sépia envelhecida com vinheta suave e contraste editorial de alta leitura.',
    effect: 'fog',
    collection: 'bible',
    baseColor: '#110c07',
    midColor: '#3a2818',
    glowColor: '#8c6639',
    accentColor: '#ead8b8',
    cloudOpacity: 0.32,
    vignetteStrength: 0.8,
    backdropImageUrl: bibliaPergaminhoImg,
  },
  {
    id: 'biblia-vitral-palavra',
    name: 'Vitral da Palavra',
    description: 'Vitral arquitetônico em azul ardósia noturno com brilho âmbar discreto nas bordas.',
    effect: 'mosaic',
    collection: 'bible',
    baseColor: '#060b14',
    midColor: '#17253a',
    glowColor: '#5b7fa6',
    accentColor: '#f3d19c',
    cloudOpacity: 0.34,
    vignetteStrength: 0.78,
    backdropImageUrl: bibliaVitralImg,
  },
  {
    id: 'biblia-carvalho-ouro',
    name: 'Carvalho & Bronze',
    description: 'Madeira nobre escura com luz bronze escovada inspirada em púlpito clássico.',
    effect: 'fog',
    collection: 'bible',
    baseColor: '#0c0805',
    midColor: '#2e1e12',
    glowColor: '#8d6435',
    accentColor: '#ebd6b3',
    cloudOpacity: 0.3,
    vignetteStrength: 0.82,
    backdropImageUrl: bibliaCarvalhoImg,
  },
  {
    id: 'biblia-ardosia-leitura',
    name: 'Ardósia de Leitura',
    description: 'Ardósia escura limpa e minimalista para foco máximo em passagens bíblicas extensas.',
    effect: 'fog',
    collection: 'bible',
    baseColor: '#070a0f',
    midColor: '#131a24',
    glowColor: '#334155',
    accentColor: '#e2e8f0',
    cloudOpacity: 0.22,
    vignetteStrength: 0.72,
    minimal: true,
    backdropImageUrl: bibliaLuzSantuarioImg,
  },
  {
    id: 'biblia-linho-ambar',
    name: 'Linho & Âmbar',
    description: 'Luz quente difusa sobre linho escuro acetinado para sermões expositivos.',
    effect: 'halo',
    collection: 'bible',
    baseColor: '#100c08',
    midColor: '#332518',
    glowColor: '#926d42',
    accentColor: '#f2dfc2',
    cloudOpacity: 0.32,
    vignetteStrength: 0.76,
    backdropImageUrl: bibliaPergaminhoImg,
  },
  {
    id: 'biblia-sepia-classica',
    name: 'Sépia Clássica',
    description: 'Feixe clássico âmbar suave sobre fundo sépia profundo sem distrações.',
    effect: 'rays',
    collection: 'bible',
    baseColor: '#0f0b07',
    midColor: '#382616',
    glowColor: '#8f6736',
    accentColor: '#f5e2c4',
    cloudOpacity: 0.3,
    vignetteStrength: 0.78,
    backdropImageUrl: bibliaCarvalhoImg,
  },
  {
    id: 'biblia-crepusculo-sereno',
    name: 'Crepúsculo Sereno',
    description: 'Horizonte índigo-ardósia calmo e equilibrado para leituras e pregações à noite.',
    effect: 'clouds',
    collection: 'bible',
    baseColor: '#060a13',
    midColor: '#162338',
    glowColor: '#476489',
    accentColor: '#dbe7f6',
    cloudOpacity: 0.36,
    vignetteStrength: 0.76,
    backdropImageUrl: bibliaVitralImg,
  },

  // =========================================================================
  // COLEÇÃO LOOPS CINEMATOGRÁFICOS 60fps — Palco, Natureza, Bíblia & Solene
  // =========================================================================
  {
    id: 'loop-palco-violao-ambar',
    name: 'Palco Acústico & Violão',
    description: 'Loop atmosférico em palco intimista com violão e feixes âmbar 100% offline.',
    effect: 'rays',
    collection: 'cmg',
    topic: 'culto',
    tags: ['palco', 'violao', 'acustico', 'culto', 'louvor', 'intimista', 'ambar'],
    preserveColor: true,
    baseColor: '#120904',
    midColor: '#4c260a',
    glowColor: '#d97706',
    accentColor: '#fde68a',
    cloudOpacity: 0.42,
    vignetteStrength: 0.72,
    backdropImageUrl: palcoViolaoImg,
  },
  {
    id: 'loop-louvor-azul-led',
    name: 'Louvor Azul & LED',
    description: 'Loop de palco com iluminação azul royal e feixes de ciano para abertura e louvor.',
    effect: 'rays',
    collection: 'cmg',
    topic: 'culto',
    tags: ['palco', 'azul', 'led', 'louvor', 'culto', 'telao', 'abertura'],
    preserveColor: true,
    baseColor: '#030816',
    midColor: '#0c275e',
    glowColor: '#0ea5e9',
    accentColor: '#bae6fd',
    cloudOpacity: 0.44,
    vignetteStrength: 0.68,
    backdropImageUrl: bgLouvorAzulImg,
  },
  {
    id: 'loop-adoracao-palco-dourado',
    name: 'Palco Dourado ao Vivo',
    description: 'Feixes quentes de palco e névoa suave dourada respirando em 60fps.',
    effect: 'halo',
    collection: 'cmg',
    topic: 'culto',
    tags: ['palco', 'adoracao', 'dourado', 'fumaca', 'culto', 'oracao'],
    preserveColor: true,
    baseColor: '#110a04',
    midColor: '#422509',
    glowColor: '#f59e0b',
    accentColor: '#fef3c7',
    cloudOpacity: 0.46,
    vignetteStrength: 0.7,
    backdropImageUrl: bgAdoracaoPalcoImg,
  },
  {
    id: 'loop-oceano-crepusculo',
    name: 'Oceano ao Crepúsculo',
    description: 'Ondas serenas ao entardecer em dourado e coral para momentos de paz e adoração.',
    effect: 'liquid',
    collection: 'cmg',
    topic: 'natureza',
    tags: ['oceano', 'mar', 'por do sol', 'natureza', 'paz', 'aguas', 'louvor'],
    preserveColor: true,
    baseColor: '#12080d',
    midColor: '#4d222e',
    glowColor: '#fb923c',
    accentColor: '#fde68a',
    cloudOpacity: 0.4,
    vignetteStrength: 0.66,
    backdropImageUrl: oceanoPorSolImg,
  },
  {
    id: 'loop-aguas-batismo',
    name: 'Águas Cristalinas',
    description: 'Reflexos solares em águas turquesas para batismos, renovo e louvor suave.',
    effect: 'liquid',
    collection: 'cmg',
    topic: 'natureza',
    tags: ['agua', 'batismo', 'turquesa', 'rio', 'natureza', 'espirito'],
    preserveColor: true,
    baseColor: '#031318',
    midColor: '#0b4452',
    glowColor: '#06b6d4',
    accentColor: '#a5f3fc',
    cloudOpacity: 0.42,
    vignetteStrength: 0.64,
    backdropImageUrl: bgBatismoAguaImg,
  },
  {
    id: 'loop-cachoeira-manha',
    name: 'Cachoeira & Raios da Manhã',
    description: 'Cachoeira na floresta banhada por raios matinais e névoa orgânica em movimento.',
    effect: 'fog',
    collection: 'cmg',
    topic: 'natureza',
    tags: ['cachoeira', 'floresta', 'manha', 'natureza', 'criacao', 'paz'],
    preserveColor: true,
    baseColor: '#04120c',
    midColor: '#103c2a',
    glowColor: '#10b981',
    accentColor: '#fde68a',
    cloudOpacity: 0.42,
    vignetteStrength: 0.68,
    backdropImageUrl: naturezaCachoeiraImg,
  },
  {
    id: 'loop-colheita-dourada',
    name: 'Colheita Dourada',
    description: 'Campo de trigo ao pôr do sol em tons de âmbar para missões, primícias e gratidão.',
    effect: 'halo',
    collection: 'cmg',
    topic: 'natureza',
    tags: ['trigo', 'colheita', 'missoes', 'gratidao', 'campo', 'dourado'],
    preserveColor: true,
    baseColor: '#150d04',
    midColor: '#52340a',
    glowColor: '#f59e0b',
    accentColor: '#fef08a',
    cloudOpacity: 0.4,
    vignetteStrength: 0.68,
    backdropImageUrl: trigoColheitaImg,
  },
  {
    id: 'loop-aurora-montanhas',
    name: 'Amanhecer nas Montanhas',
    description: 'Montanhas sob céu dourado e névoa matinal em movimento contínuo para meditação.',
    effect: 'clouds',
    collection: 'cmg',
    topic: 'aurora',
    tags: ['montanha', 'amanhecer', 'ceu', 'natureza', 'nuvens', 'alvorada'],
    preserveColor: true,
    baseColor: '#08101c',
    midColor: '#1e3454',
    glowColor: '#f59e0b',
    accentColor: '#fde68a',
    cloudOpacity: 0.44,
    vignetteStrength: 0.66,
    backdropImageUrl: bgNaturezaCeuImg,
  },
  {
    id: 'loop-noite-vigilia',
    name: 'Noite Estrelada no Monte',
    description: 'Céu estrelado com aurora esmeralda sobre silhueta de montanhas para vigílias.',
    effect: 'starfield',
    collection: 'cmg',
    topic: 'aurora',
    tags: ['noite', 'estrelas', 'aurora', 'vigilia', 'oracao', 'monte'],
    preserveColor: true,
    baseColor: '#020812',
    midColor: '#0a253b',
    glowColor: '#10b981',
    accentColor: '#99f6e4',
    cloudOpacity: 0.42,
    vignetteStrength: 0.72,
    backdropImageUrl: bgNoiteEstreladaImg,
  },
  {
    id: 'biblia-velas-leitura',
    name: 'Palavra & Luz de Velas',
    description: 'Bíblia aberta sobre carvalho à luz suave de velas para leituras e pregação.',
    effect: 'halo',
    collection: 'bible',
    topic: 'biblia',
    tags: ['biblia', 'velas', 'leitura', 'pregacao', 'carvalho', 'palavra'],
    preserveColor: true,
    baseColor: '#110a05',
    midColor: '#3a2210',
    glowColor: '#d97706',
    accentColor: '#fde68a',
    cloudOpacity: 0.3,
    vignetteStrength: 0.8,
    backdropImageUrl: bibliaVelasImg,
  },
  {
    id: 'loop-cruz-nuvens-gloria',
    name: 'Cruz & Céu em Glória',
    description: 'Silhueta da cruz no monte com nuvens dramáticas iluminadas para Páscoa e adoração.',
    effect: 'cross',
    collection: 'cmg',
    topic: 'sacro',
    tags: ['cruz', 'nuvens', 'pascoa', 'calvario', 'gloria', 'sacro'],
    preserveColor: true,
    baseColor: '#0d0914',
    midColor: '#33223d',
    glowColor: '#f59e0b',
    accentColor: '#fde68a',
    cloudOpacity: 0.46,
    vignetteStrength: 0.74,
    backdropImageUrl: cruzNuvensVerticalImg,
  },
  {
    id: 'loop-ceia-velas-solene',
    name: 'Santa Ceia & Velas',
    description: 'Atmosfera cálida com bokeh e velas solenes para Santa Ceia, oração e comunhão.',
    effect: 'fog',
    collection: 'cmg',
    topic: 'sacro',
    tags: ['santa ceia', 'velas', 'comunhao', 'vinho', 'bokeh', 'solene'],
    preserveColor: true,
    baseColor: '#140606',
    midColor: '#4a1b12',
    glowColor: '#f59e0b',
    accentColor: '#fed7aa',
    cloudOpacity: 0.44,
    vignetteStrength: 0.74,
    backdropImageUrl: bgSantaCeiaImg,
  },
];

// Legacy preset aliases for full backward compatibility with saved songs
const LEGACY_PRESETS: Record<string, ThemePreset> = {
  'ceu-indigo': {
    id: 'ceu-indigo',
    name: 'Céu de Índigo',
    description: 'Índigo profundo com nuances suaves para vigílias e jovens.',
    effect: 'fog',
    baseColor: '#080716',
    midColor: '#231d52',
    glowColor: '#4e42a6',
    accentColor: '#818cf8',
    cloudOpacity: 0.72,
    vignetteStrength: 0.68,
    backdropImageUrl: bgStarsBokehImg,
  },
  'alvorada-suave': {
    id: 'alvorada-suave',
    name: 'Alvorada Suave',
    description: 'Verde musgo escuro com brilho dourado sereno.',
    effect: 'fog',
    baseColor: '#09100a',
    midColor: '#273a25',
    glowColor: '#7a7f3a',
    accentColor: '#d9f99d',
    cloudOpacity: 0.66,
    vignetteStrength: 0.66,
    backdropImageUrl: bgCloudsGloryImg,
  },
};

export function getThemeById(id: string): ThemePreset {
  return THEME_PRESETS.find((t) => t.id === id) ?? LEGACY_PRESETS[id] ?? THEME_PRESETS[0];
}

export function getBibleThemePresets(): ThemePreset[] {
  return THEME_PRESETS.filter((t) => t.collection === 'bible');
}

export function matchesBackgroundFilter(
  preset: ThemePreset,
  filter: BackgroundFilterKey
): boolean {
  if (filter === 'all') return true;
  if (filter === 'cmg') return preset.collection === 'cmg';
  if (filter === 'bible') return preset.collection === 'bible';
  return preset.effect === filter;
}

export function getThemeTopic(preset: ThemePreset): ThemeTopicCategory {
  if (preset.topic) return preset.topic;
  if (preset.collection === 'bible') return 'biblia';
  if (preset.effect === 'cross') return 'sacro';
  if (preset.effect === 'fire') return 'fogo';
  if (preset.effect === 'geometric' || preset.effect === 'topo') return 'jovens';
  if (preset.effect === 'aurora' || preset.effect === 'clouds' || preset.effect === 'starfield') {
    return 'aurora';
  }
  if (preset.effect === 'liquid') return 'natureza';
  if (preset.id.includes('ceia') || preset.id.includes('vinho') || preset.id.includes('catedral')) {
    return 'sacro';
  }
  return 'culto';
}

function normalizeThemeQuery(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function matchesThemeFilterAndSearch(
  preset: ThemePreset,
  options: {
    filter?: BackgroundFilterKey;
    topic?: ThemeTopicFilterKey;
    query?: string;
  }
): boolean {
  if (options.filter && !matchesBackgroundFilter(preset, options.filter)) {
    return false;
  }
  if (options.topic && options.topic !== 'all' && getThemeTopic(preset) !== options.topic) {
    return false;
  }
  const q = normalizeThemeQuery((options.query ?? '').trim());
  if (!q) return true;
  const hay = normalizeThemeQuery(
    `${preset.name} ${preset.description} ${preset.effect} ${getThemeTopic(preset)} ${(preset.tags ?? []).join(' ')}`
  );
  return hay.includes(q);
}

export function resolveActiveProjectionThemeId(
  settings: Pick<ProjectionSettings, 'themeId' | 'bibleThemeId'>,
  contentKind: LiveContent['kind'],
  options?: { logoMode?: boolean; countdownActive?: boolean }
): string {
  if (contentKind === 'bible' && !options?.logoMode && !options?.countdownActive) {
    return settings.bibleThemeId || DEFAULT_BIBLE_THEME_ID;
  }
  return settings.themeId;
}

export function resolveActiveProjectionCustomMediaId(
  settings: Pick<ProjectionSettings, 'customMediaId' | 'bibleCustomMediaId'>,
  contentKind: LiveContent['kind'],
  options?: { logoMode?: boolean; countdownActive?: boolean }
): string | null {
  if (contentKind === 'bible' && !options?.logoMode && !options?.countdownActive) {
    return settings.bibleCustomMediaId ?? null;
  }
  return settings.customMediaId ?? null;
}
