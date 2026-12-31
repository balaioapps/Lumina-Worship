/**
 * Biblioteca Extensa 100% Fotográfica & Offline para o Estúdio de Artes e Projeção.
 *
 * Contém exclusivamente fotografias realistas em alta definição embutidas no app
 * (zero links externos, zero ilustrações vetoriais):
 * - 38 matrizes fotográficas HD originais (.jpg)
 * - Edições fotográficas com recorte focal e gradação cinematográfica
 *   (Original, Luz Dourada, Cinema Noturno, P&B Editorial e Close-up 4:5 / 9:16 / 1:1 / 16:9)
 * Total: 152 fotografias prontas 100% offline.
 */

import bgAdoracaoPalco from '../assets/images/bg_adoracao_palco_1797864749109.jpg';
import bgNaturezaCeu from '../assets/images/bg_natureza_ceu_1797864750692.jpg';
import bgEditorialPapel from '../assets/images/bg_editorial_papel_1797864752951.jpg';
import bgConferenciaJovens from '../assets/images/bg_conferencia_jovens_1797864751015.jpg';
import bgSantaCeia from '../assets/images/bg_santa_ceia_1797864751968.jpg';
import bgMinimalArco from '../assets/images/bg_minimal_arco_1797864752441.jpg';
import bgLouvorAzul from '../assets/images/bg_louvor_azul_telao_1797865305565.jpg';
import bgBibliaLuz from '../assets/images/bg_biblia_luz_cafe_1797865309251.jpg';
import bgBatismoAgua from '../assets/images/bg_batismo_agua_luz_1797865307107.jpg';
import bgMarmoreOuro from '../assets/images/bg_marmore_ouro_editorial_1797865307237.jpg';
import bgNoiteEstrelada from '../assets/images/bg_noite_estrelada_monte_1797865307551.jpg';
import bgEsmeraldaSeda from '../assets/images/bg_abstrato_esmeralda_seda_1797865306214.jpg';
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
// 6 novas fotografias realistas em alta definição
import cultoCongregacaoImg from '../assets/images/culto_congregacao_louvor_1797987448184.jpg';
import pregadorBibliaPulpitoImg from '../assets/images/pregador_biblia_pulpito_1797987448981.jpg';
import santaCeiaPaoVinhoImg from '../assets/images/santa_ceia_pao_vinho_1797987449394.jpg';
import conferenciaJovensPalcoImg from '../assets/images/conferencia_jovens_palco_1797987449671.jpg';
import batismoAguasDouradasImg from '../assets/images/batismo_aguas_douradas_1797987450026.jpg';
import cafeComunhaoIgrejaImg from '../assets/images/cafe_comunhao_igreja_1797987450344.jpg';
import type { PresentationMediaItem } from '../types/worship';

export const STUDIO_ASSET_PREFIX = 'asset:';

export type StudioAssetCategory =
  | 'adoracao'
  | 'natureza'
  | 'biblia'
  | 'editorial'
  | 'eventos'
  | 'sacro'
  | 'avisos'
  | 'texturas'
  | 'arquitetura';

export type StudioAssetRatio = '1:1' | '4:5' | '9:16' | '16:9';

export type StudioAssetKind = 'photo';

export const STUDIO_ASSET_CATEGORY_LABELS: Record<StudioAssetCategory, string> = {
  adoracao: 'Adoração & Palco',
  natureza: 'Natureza & Céu',
  biblia: 'Bíblia & Palavra',
  editorial: 'Editorial & Papel',
  eventos: 'Eventos & Jovens',
  sacro: 'Santa Ceia & Fé',
  avisos: 'Avisos & Redes',
  texturas: 'Texturas & Mármore',
  arquitetura: 'Arquitetura & Arcos',
};

export interface StudioBackgroundAsset {
  id: string;
  /** Identificador estável salvo em `StudioBackground.mediaId` ou `StudioLayer.mediaId` */
  mediaId: string;
  name: string;
  category: StudioAssetCategory;
  kind: StudioAssetKind;
  ratio: StudioAssetRatio;
  tags: string[];
  /** Escurecimento recomendado ao aplicar como fundo completo da arte */
  recommendedScrim: number;
  /** URL estática embutida offline (.jpg realista) */
  url: string;
  /** Filtro fotográfico cinematográfico opcional (CSS & Canvas 2D) */
  photoFilter?: string;
  /** Posicionamento focal do recorte fotográfico (ex: '50% 35%') */
  objectPosition?: string;
  /** Rótulo da edição fotográfica (Original, Luz Dourada, Cinema, P&B...) */
  edition?: string;
}

interface PhotoMasterInput {
  id: string;
  name: string;
  category: StudioAssetCategory;
  ratio: StudioAssetRatio;
  tags: string[];
  recommendedScrim: number;
  url: string;
  tone?: 'dark' | 'light';
  portrait?: boolean;
}

// ─────────────────────────────────────────────────────────────────────────────
// 38 Matrizes Fotográficas Originais em Alta Definição (embutidas 100% offline)
// ─────────────────────────────────────────────────────────────────────────────
const PHOTO_MASTERS: PhotoMasterInput[] = [
  {
    id: 'photo-adoracao-palco',
    name: 'Palco Dourado & Fumaça',
    category: 'adoracao',
    ratio: '16:9',
    tags: ['palco', 'adoracao', 'luz', 'feixes', 'culto', 'telao', 'ouro', 'louvor'],
    recommendedScrim: 0.25,
    url: bgAdoracaoPalco,
  },
  {
    id: 'photo-congregacao-louvor',
    name: 'Congregação em Adoração',
    category: 'adoracao',
    ratio: '16:9',
    tags: ['congregacao', 'igreja', 'maos levantadas', 'louvor', 'culto', 'adoracao', 'palco'],
    recommendedScrim: 0.3,
    url: cultoCongregacaoImg,
  },
  {
    id: 'photo-palco-violao-culto',
    name: 'Palco Acústico & Violão',
    category: 'adoracao',
    ratio: '16:9',
    tags: ['palco', 'violao', 'culto', 'acustico', 'louvor', 'adoracao', 'ambar', 'telao'],
    recommendedScrim: 0.24,
    url: palcoViolaoImg,
  },
  {
    id: 'photo-louvor-azul-telao',
    name: 'Palco Azul Royal & Ciano',
    category: 'adoracao',
    ratio: '16:9',
    tags: ['palco', 'azul', 'ciano', 'louvor', 'adoracao', 'telao', 'culto', 'led'],
    recommendedScrim: 0.22,
    url: bgLouvorAzul,
  },
  {
    id: 'photo-feixes-palco-led',
    name: 'Feixes de Palco & Fumaça',
    category: 'adoracao',
    ratio: '16:9',
    tags: ['palco', 'feixes', 'luz', 'culto', 'louvor', 'telao'],
    recommendedScrim: 0.24,
    url: bgStageRaysImg,
  },
  {
    id: 'photo-fogo-brasas',
    name: 'Fogo & Brasas do Altar',
    category: 'adoracao',
    ratio: '16:9',
    tags: ['fogo', 'brasas', 'avivamento', 'pentecostes', 'vigilia', 'telao'],
    recommendedScrim: 0.24,
    url: bgFireEmbersImg,
  },
  {
    id: 'photo-pregador-biblia-pulpito',
    name: 'Púlpito & Bíblia Aberta',
    category: 'biblia',
    ratio: '16:9',
    tags: ['pulpito', 'pregador', 'biblia', 'sermao', 'palavra', 'ensino', 'estudo'],
    recommendedScrim: 0.28,
    url: pregadorBibliaPulpitoImg,
  },
  {
    id: 'photo-biblia-luz-cafe',
    name: 'Bíblia & Luz da Manhã',
    category: 'biblia',
    ratio: '4:5',
    tags: ['biblia', 'linho', 'luz', 'devocional', 'versiculo', 'manha', 'feed'],
    recommendedScrim: 0.08,
    url: bgBibliaLuz,
    tone: 'light',
  },
  {
    id: 'photo-biblia-velas-leitura',
    name: 'Bíblia Aberta & Vela',
    category: 'biblia',
    ratio: '4:5',
    tags: ['biblia', 'vela', 'devocional', 'estudo', 'palavra', 'leitura', 'oracao'],
    recommendedScrim: 0.24,
    url: bibliaVelasImg,
  },
  {
    id: 'photo-biblia-luz-santuario',
    name: 'Bíblia · Luz no Santuário',
    category: 'biblia',
    ratio: '16:9',
    tags: ['biblia', 'santuario', 'pedra', 'feixe', 'sermao', 'telao'],
    recommendedScrim: 0.26,
    url: bibliaLuzSantuarioImg,
  },
  {
    id: 'photo-biblia-pergaminho',
    name: 'Bíblia · Pergaminho Editorial',
    category: 'biblia',
    ratio: '1:1',
    tags: ['biblia', 'pergaminho', 'sepia', 'textura', 'editorial', 'versiculo'],
    recommendedScrim: 0.22,
    url: bibliaPergaminhoImg,
  },
  {
    id: 'photo-biblia-vitral',
    name: 'Bíblia · Vitral da Palavra',
    category: 'biblia',
    ratio: '16:9',
    tags: ['biblia', 'vitral', 'catedral', 'palavra', 'sermao', 'telao'],
    recommendedScrim: 0.24,
    url: bibliaVitralImg,
  },
  {
    id: 'photo-biblia-carvalho',
    name: 'Bíblia · Carvalho & Bronze',
    category: 'biblia',
    ratio: '1:1',
    tags: ['biblia', 'carvalho', 'madeira', 'pulpito', 'bronze', 'versiculo'],
    recommendedScrim: 0.26,
    url: bibliaCarvalhoImg,
  },
  {
    id: 'photo-santa-ceia-mesa',
    name: 'Pão e Cálice da Ceia',
    category: 'sacro',
    ratio: '16:9',
    tags: ['santa ceia', 'pao', 'vinho', 'calice', 'comunhao', 'velas', 'mesa'],
    recommendedScrim: 0.28,
    url: santaCeiaPaoVinhoImg,
  },
  {
    id: 'photo-santa-ceia',
    name: 'Velas & Bokeh Solene',
    category: 'sacro',
    ratio: '16:9',
    tags: ['santa ceia', 'velas', 'bokeh', 'solene', 'vinho', 'ambar', 'culto', 'comunhao'],
    recommendedScrim: 0.28,
    url: bgSantaCeia,
  },
  {
    id: 'photo-cruz-gloria-dourada',
    name: 'Cruz de Glória Dourada',
    category: 'sacro',
    ratio: '16:9',
    tags: ['cruz', 'gloria', 'dourado', 'pascoa', 'adoracao', 'telao'],
    recommendedScrim: 0.24,
    url: crossGloriaDouradaImg,
  },
  {
    id: 'photo-cruz-calvario',
    name: 'Cruz no Calvário',
    category: 'sacro',
    ratio: '16:9',
    tags: ['cruz', 'calvario', 'santa ceia', 'vinho', 'sacrificio', 'telao'],
    recommendedScrim: 0.26,
    url: crossCalvarioImg,
  },
  {
    id: 'photo-cruz-azul-celestial',
    name: 'Cruz Azul Celestial',
    category: 'sacro',
    ratio: '16:9',
    tags: ['cruz', 'azul', 'ceu', 'culto', 'domingo', 'telao'],
    recommendedScrim: 0.24,
    url: crossAzulCelestialImg,
  },
  {
    id: 'photo-cruz-minimal-led',
    name: 'Cruz Minimalista LED',
    category: 'sacro',
    ratio: '1:1',
    tags: ['cruz', 'minimal', 'led', 'escuro', 'quadrado', 'pregacao'],
    recommendedScrim: 0.2,
    url: crossMinimalLedImg,
  },
  {
    id: 'photo-cruz-nuvens-vertical',
    name: 'Cruz & Nuvens Luminosas',
    category: 'sacro',
    ratio: '9:16',
    tags: ['cruz', 'nuvens', 'pascoa', 'santa ceia', 'fe', 'story', 'reels'],
    recommendedScrim: 0.22,
    url: cruzNuvensVerticalImg,
  },
  {
    id: 'photo-conferencia-jovens-feixes',
    name: 'Conferência Jovens & Palco LED',
    category: 'eventos',
    ratio: '9:16',
    tags: ['conferencia', 'jovens', 'retiro', 'multidao', 'palco', 'feixes', 'story'],
    recommendedScrim: 0.26,
    url: conferenciaJovensPalcoImg,
  },
  {
    id: 'photo-conferencia-jovens',
    name: 'Prisma Violeta & Palco',
    category: 'eventos',
    ratio: '9:16',
    tags: ['conferencia', 'jovens', 'violeta', 'azul', 'neon', 'story', 'reels', 'evento'],
    recommendedScrim: 0.22,
    url: bgConferenciaJovens,
  },
  {
    id: 'photo-batismo-rio-ouro',
    name: 'Rio do Batismo ao Entardecer',
    category: 'natureza',
    ratio: '9:16',
    tags: ['batismo', 'rio', 'agua', 'ouro', 'ar livre', 'natureza', 'story'],
    recommendedScrim: 0.22,
    url: batismoAguasDouradasImg,
  },
  {
    id: 'photo-batismo-agua-luz',
    name: 'Águas Cristalinas & Sol',
    category: 'natureza',
    ratio: '9:16',
    tags: ['agua', 'batismo', 'turquesa', 'luz', 'natureza', 'story', 'paz'],
    recommendedScrim: 0.16,
    url: bgBatismoAgua,
  },
  {
    id: 'photo-natureza-ceu',
    name: 'Amanhecer nas Montanhas',
    category: 'natureza',
    ratio: '4:5',
    tags: ['ceu', 'natureza', 'amanhecer', 'montanha', 'versiculo', 'paz', 'feed', 'instagram'],
    recommendedScrim: 0.18,
    url: bgNaturezaCeu,
  },
  {
    id: 'photo-noite-estrelada-monte',
    name: 'Noite Estrelada & Aurora',
    category: 'natureza',
    ratio: '16:9',
    tags: ['noite', 'estrelas', 'aurora', 'vigilia', 'oracao', 'montanha', 'telao'],
    recommendedScrim: 0.18,
    url: bgNoiteEstrelada,
  },
  {
    id: 'photo-natureza-cachoeira-luz',
    name: 'Cachoeira & Luz da Manhã',
    category: 'natureza',
    ratio: '9:16',
    tags: ['cachoeira', 'agua', 'floresta', 'natureza', 'criacao', 'story', 'salmos'],
    recommendedScrim: 0.22,
    url: naturezaCachoeiraImg,
  },
  {
    id: 'photo-oceano-por-sol',
    name: 'Oceano & Pôr do Sol',
    category: 'natureza',
    ratio: '16:9',
    tags: ['oceano', 'mar', 'por do sol', 'criacao', 'paz', 'telao', 'culto'],
    recommendedScrim: 0.22,
    url: oceanoPorSolImg,
  },
  {
    id: 'photo-trigo-colheita-ouro',
    name: 'Campos de Trigo & Colheita',
    category: 'natureza',
    ratio: '4:5',
    tags: ['trigo', 'colheita', 'gratidao', 'campo', 'dourado', 'dizimos', 'feed'],
    recommendedScrim: 0.2,
    url: trigoColheitaImg,
  },
  {
    id: 'photo-nuvens-gloria',
    name: 'Nuvens de Glória & Céu',
    category: 'natureza',
    ratio: '16:9',
    tags: ['nuvens', 'ceu', 'gloria', 'natureza', 'culto', 'telao'],
    recommendedScrim: 0.2,
    url: bgCloudsGloryImg,
  },
  {
    id: 'photo-aurora-neblina',
    name: 'Aurora & Névoa Celestial',
    category: 'natureza',
    ratio: '16:9',
    tags: ['aurora', 'neblina', 'ceu', 'louvor', 'adoracao', 'telao'],
    recommendedScrim: 0.18,
    url: bgAuroraMistImg,
  },
  {
    id: 'photo-estrelas-bokeh',
    name: 'Noite Estrelada & Bokeh',
    category: 'natureza',
    ratio: '1:1',
    tags: ['estrelas', 'bokeh', 'noite', 'vigilia', 'natal', 'quadrado'],
    recommendedScrim: 0.22,
    url: bgStarsBokehImg,
  },
  {
    id: 'photo-cafe-comunhao-igreja',
    name: 'Café & Comunhão dos Visitantes',
    category: 'avisos',
    ratio: '4:5',
    tags: ['cafe', 'visitantes', 'comunhao', 'boas-vindas', 'celula', 'aviso', 'acolhimento'],
    recommendedScrim: 0.08,
    url: cafeComunhaoIgrejaImg,
    tone: 'light',
  },
  {
    id: 'photo-editorial-papel',
    name: 'Papel Algodão & Oliveira',
    category: 'editorial',
    ratio: '4:5',
    tags: ['papel', 'linho', 'editorial', 'sombra', 'minimalista', 'versiculo', 'claro', 'instagram'],
    recommendedScrim: 0.05,
    url: bgEditorialPapel,
    tone: 'light',
  },
  {
    id: 'photo-minimal-arco',
    name: 'Arcos de Luz & Areia',
    category: 'arquitetura',
    ratio: '9:16',
    tags: ['arco', 'arquitetura', 'minimalista', 'areia', 'aviso', 'story', 'boas-vindas', 'claro'],
    recommendedScrim: 0.08,
    url: bgMinimalArco,
    tone: 'light',
  },
  {
    id: 'photo-marmore-ouro',
    name: 'Mármore Branco & Ouro',
    category: 'texturas',
    ratio: '4:5',
    tags: ['marmore', 'ouro', 'textura', 'luxo', 'claro', 'mulheres', 'convite', 'feed'],
    recommendedScrim: 0.04,
    url: bgMarmoreOuro,
    tone: 'light',
  },
  {
    id: 'photo-esmeralda-seda',
    name: 'Seda Esmeralda & Bronze',
    category: 'texturas',
    ratio: '9:16',
    tags: ['seda', 'esmeralda', 'verde', 'tecido', 'textura', 'elegante', 'story', 'conferencia'],
    recommendedScrim: 0.18,
    url: bgEsmeraldaSeda,
  },
  {
    id: 'photo-ondas-liquidas',
    name: 'Seda & Ondas Líquidas',
    category: 'texturas',
    ratio: '1:1',
    tags: ['seda', 'ondas', 'liquido', 'abstrato', 'textura', 'quadrado'],
    recommendedScrim: 0.2,
    url: bgLiquidWavesImg,
  },
  // 4 Cenários Fotográficos Realistas para Avisos & Contagens Animadas
  {
    id: 'photo-stage-dark-editorial',
    name: 'Palco Concreto Escuro Editorial',
    category: 'avisos',
    ratio: '16:9',
    tags: ['palco', 'concreto', 'escuro', 'editorial', 'aviso', 'contagem', 'realista'],
    recommendedScrim: 0.22,
    url: '/studio-realistic/stage-dark-editorial.jpg',
    tone: 'dark',
  },
  {
    id: 'photo-stage-gold-solemn',
    name: 'Veludo & Luz Âmbar Solene',
    category: 'avisos',
    ratio: '16:9',
    tags: ['veludo', 'ouro', 'dourado', 'solene', 'cerimonia', 'aviso', 'contagem', 'realista'],
    recommendedScrim: 0.2,
    url: '/studio-realistic/stage-gold-solemn.jpg',
    tone: 'dark',
  },
  {
    id: 'photo-stage-youth-urban',
    name: 'Estúdio Urbano Dramático',
    category: 'eventos',
    ratio: '16:9',
    tags: ['jovem', 'urbano', 'estudio', 'evento', 'palco', 'aviso', 'contagem', 'realista'],
    recommendedScrim: 0.22,
    url: '/studio-realistic/stage-youth-urban.jpg',
    tone: 'dark',
  },
  {
    id: 'photo-stage-light-minimal',
    name: 'Travertino Quente Minimalista',
    category: 'editorial',
    ratio: '16:9',
    tags: ['claro', 'travertino', 'pedra', 'minimalista', 'editorial', 'aviso', 'contagem', 'realista'],
    recommendedScrim: 0.04,
    url: '/studio-realistic/stage-light-minimal.jpg',
    tone: 'light',
  },
  // Fundos Fotográficos Reais de Seda Dourada (Contadores de Virada)
  {
    id: 'photo-ny-ivory-silk-bg',
    name: 'Seda Dourada · Marfim Vertical',
    category: 'texturas',
    ratio: '9:16',
    tags: ['seda', 'dourado', 'marfim', 'ano novo', 'virada', 'contagem', 'contador', 'realista'],
    recommendedScrim: 0,
    url: '/studio-realistic/ny-ivory-silk-bg.jpg',
    tone: 'light',
  },
  {
    id: 'photo-ny-dark-silk-bg',
    name: 'Seda Dourada · Ouro Noturno Vertical',
    category: 'texturas',
    ratio: '9:16',
    tags: ['seda', 'dourado', 'preto', 'veludo', 'ano novo', 'virada', 'contagem', 'contador', 'realista'],
    recommendedScrim: 0,
    url: '/studio-realistic/ny-dark-silk-bg.jpg',
    tone: 'dark',
  },
  {
    id: 'photo-ny-ivory-silk-wide',
    name: 'Seda Dourada · Marfim Widescreen',
    category: 'texturas',
    ratio: '16:9',
    tags: ['seda', 'dourado', 'marfim', 'ano novo', 'virada', 'contagem', 'contador', 'realista', 'telao'],
    recommendedScrim: 0,
    url: '/studio-realistic/ny-ivory-silk-wide.jpg',
    tone: 'light',
  },
  {
    id: 'photo-ny-dark-silk-wide',
    name: 'Seda Dourada · Ouro Noturno Widescreen',
    category: 'texturas',
    ratio: '16:9',
    tags: ['seda', 'dourado', 'preto', 'veludo', 'ano novo', 'virada', 'contagem', 'contador', 'realista', 'telao'],
    recommendedScrim: 0,
    url: '/studio-realistic/ny-dark-silk-wide.jpg',
    tone: 'dark',
  },
];

interface PhotoEditionSpec {
  key: string;
  label: string;
  filter: string;
  position: string;
  scrimDelta: number;
  targetCategory?: StudioAssetCategory;
}

const DARK_EDITIONS: PhotoEditionSpec[] = [
  {
    key: 'dourada',
    label: 'Luz Dourada',
    filter: 'contrast(1.08) saturate(1.24) sepia(0.16) brightness(0.96)',
    position: '35% 42%',
    scrimDelta: 0.02,
  },
  {
    key: 'cinema',
    label: 'Cinema Azul',
    filter: 'contrast(1.16) saturate(1.12) brightness(0.84) hue-rotate(-10deg)',
    position: '65% 45%',
    scrimDelta: -0.02,
  },
  {
    key: 'pb',
    label: 'P&B Editorial',
    filter: 'grayscale(0.94) contrast(1.2) brightness(0.92)',
    position: '50% 35%',
    scrimDelta: 0.02,
    targetCategory: 'editorial',
  },
];

const LIGHT_EDITIONS: PhotoEditionSpec[] = [
  {
    key: 'solar',
    label: 'Creme Solar',
    filter: 'contrast(1.04) saturate(1.12) sepia(0.1) brightness(1.02)',
    position: '40% 38%',
    scrimDelta: 0,
    targetCategory: 'editorial',
  },
  {
    key: 'suave',
    label: 'Foco Visitantes',
    filter: 'contrast(1.06) saturate(0.92) brightness(0.95)',
    position: '62% 52%',
    scrimDelta: 0.02,
    targetCategory: 'avisos',
  },
  {
    key: 'pb',
    label: 'Minimal P&B',
    filter: 'grayscale(0.92) contrast(1.12) brightness(0.98)',
    position: '50% 50%',
    scrimDelta: 0.02,
    targetCategory: 'arquitetura',
  },
];

const ALL_RATIOS: StudioAssetRatio[] = ['16:9', '4:5', '9:16', '1:1'];

function pickAlternateRatios(baseRatio: StudioAssetRatio): [StudioAssetRatio, StudioAssetRatio, StudioAssetRatio] {
  const others = ALL_RATIOS.filter((r) => r !== baseRatio);
  return [others[0], others[1], others[2]];
}

function buildPhotorealisticAssets(): StudioBackgroundAsset[] {
  const originals: StudioBackgroundAsset[] = PHOTO_MASTERS.map((m) => ({
    id: m.id,
    mediaId: `${STUDIO_ASSET_PREFIX}${m.id}`,
    name: m.name,
    category: m.category,
    kind: 'photo',
    ratio: m.ratio,
    tags: [...m.tags, 'foto', 'hd', 'realista', 'original'],
    recommendedScrim: m.recommendedScrim,
    url: m.url,
    objectPosition: m.portrait ? '50% 18%' : undefined,
    edition: 'Original',
  }));

  const curatedEditions: StudioBackgroundAsset[] = [];

  for (const master of PHOTO_MASTERS) {
    const specs = master.tone === 'light' ? LIGHT_EDITIONS : DARK_EDITIONS;
    const altRatios = pickAlternateRatios(master.ratio);

    specs.forEach((ed, idx) => {
      const cat =
        idx === 2 && ed.targetCategory && master.category !== 'sacro' && master.category !== 'biblia'
          ? ed.targetCategory
          : master.category;
      const editionId = `${master.id}-${ed.key}`;
      curatedEditions.push({
        id: editionId,
        mediaId: `${STUDIO_ASSET_PREFIX}${editionId}`,
        name: `${master.name} · ${ed.label}`,
        category: cat,
        kind: 'photo',
        ratio: altRatios[idx],
        tags: [
          ...master.tags,
          ed.label.toLowerCase(),
          'foto',
          'hd',
          'realista',
          cat,
        ],
        recommendedScrim: Math.max(0.02, Math.min(0.45, Number((master.recommendedScrim + ed.scrimDelta).toFixed(2)))),
        url: master.url,
        photoFilter: ed.filter,
        objectPosition: ed.position,
        edition: ed.label,
      });
    });
  }

  return [...originals, ...curatedEditions];
}

export const STUDIO_BACKGROUND_ASSETS: StudioBackgroundAsset[] = buildPhotorealisticAssets();

const ASSET_BY_MEDIA_ID = new Map<string, StudioBackgroundAsset>(
  STUDIO_BACKGROUND_ASSETS.map((a) => [a.mediaId, a])
);

const ASSET_BY_ID = new Map<string, StudioBackgroundAsset>(
  STUDIO_BACKGROUND_ASSETS.map((a) => [a.id, a])
);

export function isStudioAssetId(mediaId: string | null | undefined): boolean {
  return Boolean(mediaId && mediaId.startsWith(STUDIO_ASSET_PREFIX));
}

export function getStudioAssetById(
  idOrMediaId: string | null | undefined
): StudioBackgroundAsset | undefined {
  if (!idOrMediaId) return undefined;
  return ASSET_BY_MEDIA_ID.get(idOrMediaId) ?? ASSET_BY_ID.get(idOrMediaId);
}

export function isStaticPublicAssetPath(mediaId: string | null | undefined): mediaId is string {
  return Boolean(mediaId && (mediaId.startsWith('/assets/') || mediaId.startsWith('./assets/')));
}

export function resolvePublicAssetUrl(path: string): string {
  const rawBase =
    typeof import.meta !== 'undefined' && import.meta.env && typeof import.meta.env.BASE_URL === 'string'
      ? import.meta.env.BASE_URL
      : '/';
  const base = rawBase.replace(/\/+$/, '');
  if (path.startsWith('./assets/')) {
    return `${base}/${path.slice(2)}`;
  }
  if (path.startsWith('/assets/')) {
    return `${base}${path}`;
  }
  return path;
}

export function resolveStudioAssetUrl(mediaId: string | null | undefined): string | null {
  const asset = getStudioAssetById(mediaId);
  return asset ? asset.url : null;
}

export function studioAssetToPresentationItem(
  asset: StudioBackgroundAsset
): PresentationMediaItem {
  return {
    id: asset.mediaId,
    name: asset.name,
    kind: 'image',
    mimeType: 'image/jpeg',
    fit: 'cover',
    includeInCarousel: false,
    createdAt: 0,
  };
}
