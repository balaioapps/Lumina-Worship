/**
 * Biblioteca Completa de Fundos 100% Offline para o Estúdio de Artes.
 *
 * Contém:
 * - 6 fotografias editoriais em alta definição embutidas no app (zero links externos)
 * - 24 cenários ilustrados/editoriais escaláveis em SVG (4 por categoria)
 *
 * Todos os itens usam prefixo `asset:` em `mediaId` para funcionar tanto como
 * plano de fundo (`background.kind = 'media'`) quanto como camada de imagem
 * recortável com máscaras (círculo, arco, diamante), duotone, tintas e bordas.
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
import type { PresentationMediaItem } from '../types/worship';
import { buildGiantProceduralAssets } from './studioAssetPackGiant';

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

export type StudioAssetKind = 'photo' | 'illustration';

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
  /** Stable identifier stored in `StudioBackground.mediaId` or `StudioLayer.mediaId` */
  mediaId: string;
  name: string;
  category: StudioAssetCategory;
  kind: StudioAssetKind;
  ratio: StudioAssetRatio;
  tags: string[];
  /** Recommended scrim darkness when applied as full art background */
  recommendedScrim: number;
  /** Resolved static URL or inline SVG data URI */
  url: string;
}

const RATIO_VIEWBOX: Record<StudioAssetRatio, { w: number; h: number }> = {
  '1:1': { w: 900, h: 900 },
  '16:9': { w: 1280, h: 720 },
  '4:5': { w: 800, h: 1000 },
  '9:16': { w: 720, h: 1280 },
};

function svgToDataUri(ratio: StudioAssetRatio, body: string): string {
  const { w, h } = RATIO_VIEWBOX[ratio];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice">${body}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// 6 Fotografias Editoriais em Alta Definição (embutidas offline)
// ─────────────────────────────────────────────────────────────────────────────
const PHOTO_ASSETS: StudioBackgroundAsset[] = [
  {
    id: 'photo-adoracao-palco',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-adoracao-palco`,
    name: 'Palco Dourado & Fumaça',
    category: 'adoracao',
    kind: 'photo',
    ratio: '16:9',
    tags: ['palco', 'adoracao', 'luz', 'feixes', 'culto', 'telao', 'ouro', 'louvor'],
    recommendedScrim: 0.25,
    url: bgAdoracaoPalco,
  },
  {
    id: 'photo-natureza-ceu',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-natureza-ceu`,
    name: 'Amanhecer nas Montanhas',
    category: 'natureza',
    kind: 'photo',
    ratio: '4:5',
    tags: ['ceu', 'natureza', 'amanhecer', 'montanha', 'versiculo', 'paz', 'feed', 'instagram'],
    recommendedScrim: 0.18,
    url: bgNaturezaCeu,
  },
  {
    id: 'photo-editorial-papel',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-editorial-papel`,
    name: 'Papel Algodão & Oliveira',
    category: 'editorial',
    kind: 'photo',
    ratio: '4:5',
    tags: ['papel', 'linho', 'editorial', 'sombra', 'minimalista', 'versiculo', 'claro', 'instagram'],
    recommendedScrim: 0.05,
    url: bgEditorialPapel,
  },
  {
    id: 'photo-conferencia-jovens',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-conferencia-jovens`,
    name: 'Prisma Violeta & Palco',
    category: 'eventos',
    kind: 'photo',
    ratio: '9:16',
    tags: ['conferencia', 'jovens', 'violeta', 'azul', 'neon', 'story', 'reels', 'evento'],
    recommendedScrim: 0.22,
    url: bgConferenciaJovens,
  },
  {
    id: 'photo-santa-ceia',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-santa-ceia`,
    name: 'Velas & Bokeh Solene',
    category: 'sacro',
    kind: 'photo',
    ratio: '16:9',
    tags: ['santa ceia', 'velas', 'bokeh', 'solene', 'vinho', 'ambar', 'culto', 'comunhao'],
    recommendedScrim: 0.28,
    url: bgSantaCeia,
  },
  {
    id: 'photo-minimal-arco',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-minimal-arco`,
    name: 'Arcos de Luz & Areia',
    category: 'arquitetura',
    kind: 'photo',
    ratio: '9:16',
    tags: ['arco', 'arquitetura', 'minimalista', 'areia', 'aviso', 'story', 'boas-vindas', 'claro'],
    recommendedScrim: 0.08,
    url: bgMinimalArco,
  },
  {
    id: 'photo-louvor-azul-telao',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-louvor-azul-telao`,
    name: 'Palco Azul Royal & Ciano',
    category: 'adoracao',
    kind: 'photo',
    ratio: '16:9',
    tags: ['palco', 'azul', 'ciano', 'louvor', 'adoracao', 'telao', 'culto', 'led'],
    recommendedScrim: 0.22,
    url: bgLouvorAzul,
  },
  {
    id: 'photo-biblia-luz-cafe',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-biblia-luz-cafe`,
    name: 'Bíblia & Luz da Manhã',
    category: 'biblia',
    kind: 'photo',
    ratio: '4:5',
    tags: ['biblia', 'linho', 'luz', 'devocional', 'versiculo', 'manha', 'feed'],
    recommendedScrim: 0.06,
    url: bgBibliaLuz,
  },
  {
    id: 'photo-batismo-agua-luz',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-batismo-agua-luz`,
    name: 'Águas Cristalinas & Sol',
    category: 'natureza',
    kind: 'photo',
    ratio: '9:16',
    tags: ['agua', 'batismo', 'turquesa', 'luz', 'natureza', 'story', 'paz'],
    recommendedScrim: 0.16,
    url: bgBatismoAgua,
  },
  {
    id: 'photo-marmore-ouro',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-marmore-ouro`,
    name: 'Mármore Branco & Ouro',
    category: 'texturas',
    kind: 'photo',
    ratio: '4:5',
    tags: ['marmore', 'ouro', 'textura', 'luxo', 'claro', 'mulheres', 'convite', 'feed'],
    recommendedScrim: 0.02,
    url: bgMarmoreOuro,
  },
  {
    id: 'photo-noite-estrelada-monte',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-noite-estrelada-monte`,
    name: 'Noite Estrelada & Aurora',
    category: 'natureza',
    kind: 'photo',
    ratio: '16:9',
    tags: ['noite', 'estrelas', 'aurora', 'vigilia', 'oracao', 'montanha', 'telao'],
    recommendedScrim: 0.18,
    url: bgNoiteEstrelada,
  },
  {
    id: 'photo-esmeralda-seda',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-esmeralda-seda`,
    name: 'Seda Esmeralda & Bronze',
    category: 'texturas',
    kind: 'photo',
    ratio: '9:16',
    tags: ['seda', 'esmeralda', 'verde', 'tecido', 'textura', 'elegante', 'story', 'conferencia'],
    recommendedScrim: 0.18,
    url: bgEsmeraldaSeda,
  },
  // ── 6 Novas Fotografias Geradas (Culto, Palco, Natureza, Bíblia & Cruz) ──
  {
    id: 'photo-palco-violao-culto',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-palco-violao-culto`,
    name: 'Palco Acústico & Violão',
    category: 'adoracao',
    kind: 'photo',
    ratio: '16:9',
    tags: ['palco', 'violao', 'culto', 'acustico', 'louvor', 'adoracao', 'ambar', 'telao'],
    recommendedScrim: 0.24,
    url: palcoViolaoImg,
  },
  {
    id: 'photo-natureza-cachoeira-luz',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-natureza-cachoeira-luz`,
    name: 'Cachoeira & Luz da Manhã',
    category: 'natureza',
    kind: 'photo',
    ratio: '9:16',
    tags: ['cachoeira', 'agua', 'floresta', 'natureza', 'criacao', 'story', 'salmos'],
    recommendedScrim: 0.22,
    url: naturezaCachoeiraImg,
  },
  {
    id: 'photo-oceano-por-sol',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-oceano-por-sol`,
    name: 'Oceano & Pôr do Sol',
    category: 'natureza',
    kind: 'photo',
    ratio: '16:9',
    tags: ['oceano', 'mar', 'por do sol', 'criacao', 'paz', 'telao', 'culto'],
    recommendedScrim: 0.22,
    url: oceanoPorSolImg,
  },
  {
    id: 'photo-biblia-velas-leitura',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-biblia-velas-leitura`,
    name: 'Bíblia Aberta & Vela',
    category: 'biblia',
    kind: 'photo',
    ratio: '4:5',
    tags: ['biblia', 'vela', 'devocional', 'estudo', 'palavra', 'leitura', 'oracao'],
    recommendedScrim: 0.24,
    url: bibliaVelasImg,
  },
  {
    id: 'photo-trigo-colheita-ouro',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-trigo-colheita-ouro`,
    name: 'Campos de Trigo & Colheita',
    category: 'natureza',
    kind: 'photo',
    ratio: '4:5',
    tags: ['trigo', 'colheita', 'gratidao', 'campo', 'dourado', 'dizimos', 'feed'],
    recommendedScrim: 0.2,
    url: trigoColheitaImg,
  },
  {
    id: 'photo-cruz-nuvens-vertical',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-cruz-nuvens-vertical`,
    name: 'Cruz & Nuvens Luminosas',
    category: 'sacro',
    kind: 'photo',
    ratio: '9:16',
    tags: ['cruz', 'nuvens', 'pascoa', 'santa ceia', 'fe', 'story', 'reels'],
    recommendedScrim: 0.22,
    url: cruzNuvensVerticalImg,
  },
  // ── 14 Fotografias de Cenários Sacros, Bíblia e Atmosferas do Telão ───────
  {
    id: 'photo-cruz-gloria-dourada',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-cruz-gloria-dourada`,
    name: 'Cruz de Glória Dourada',
    category: 'sacro',
    kind: 'photo',
    ratio: '16:9',
    tags: ['cruz', 'gloria', 'dourado', 'pascoa', 'adoracao', 'telao'],
    recommendedScrim: 0.24,
    url: crossGloriaDouradaImg,
  },
  {
    id: 'photo-cruz-calvario',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-cruz-calvario`,
    name: 'Cruz no Calvário',
    category: 'sacro',
    kind: 'photo',
    ratio: '16:9',
    tags: ['cruz', 'calvario', 'santa ceia', 'vinho', 'sacrificio', 'telao'],
    recommendedScrim: 0.26,
    url: crossCalvarioImg,
  },
  {
    id: 'photo-cruz-azul-celestial',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-cruz-azul-celestial`,
    name: 'Cruz Azul Celestial',
    category: 'sacro',
    kind: 'photo',
    ratio: '16:9',
    tags: ['cruz', 'azul', 'ceu', 'culto', 'domingo', 'telao'],
    recommendedScrim: 0.24,
    url: crossAzulCelestialImg,
  },
  {
    id: 'photo-cruz-minimal-led',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-cruz-minimal-led`,
    name: 'Cruz Minimalista LED',
    category: 'sacro',
    kind: 'photo',
    ratio: '1:1',
    tags: ['cruz', 'minimal', 'led', 'escuro', 'quadrado', 'pregacao'],
    recommendedScrim: 0.18,
    url: crossMinimalLedImg,
  },
  {
    id: 'photo-biblia-luz-santuario',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-biblia-luz-santuario`,
    name: 'Bíblia · Luz no Santuário',
    category: 'biblia',
    kind: 'photo',
    ratio: '16:9',
    tags: ['biblia', 'santuario', 'pedra', 'feixe', 'sermao', 'telao'],
    recommendedScrim: 0.26,
    url: bibliaLuzSantuarioImg,
  },
  {
    id: 'photo-biblia-pergaminho',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-biblia-pergaminho`,
    name: 'Bíblia · Pergaminho Editorial',
    category: 'biblia',
    kind: 'photo',
    ratio: '1:1',
    tags: ['biblia', 'pergaminho', 'sepia', 'textura', 'editorial', 'versiculo'],
    recommendedScrim: 0.22,
    url: bibliaPergaminhoImg,
  },
  {
    id: 'photo-biblia-vitral',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-biblia-vitral`,
    name: 'Bíblia · Vitral da Palavra',
    category: 'biblia',
    kind: 'photo',
    ratio: '16:9',
    tags: ['biblia', 'vitral', 'catedral', 'palavra', 'sermao', 'telao'],
    recommendedScrim: 0.24,
    url: bibliaVitralImg,
  },
  {
    id: 'photo-biblia-carvalho',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-biblia-carvalho`,
    name: 'Bíblia · Carvalho & Bronze',
    category: 'biblia',
    kind: 'photo',
    ratio: '1:1',
    tags: ['biblia', 'carvalho', 'madeira', 'pulpito', 'bronze', 'versiculo'],
    recommendedScrim: 0.26,
    url: bibliaCarvalhoImg,
  },
  {
    id: 'photo-nuvens-gloria',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-nuvens-gloria`,
    name: 'Nuvens de Glória & Céu',
    category: 'natureza',
    kind: 'photo',
    ratio: '16:9',
    tags: ['nuvens', 'ceu', 'gloria', 'natureza', 'culto', 'telao'],
    recommendedScrim: 0.2,
    url: bgCloudsGloryImg,
  },
  {
    id: 'photo-fogo-brasas',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-fogo-brasas`,
    name: 'Fogo & Brasas do Altar',
    category: 'adoracao',
    kind: 'photo',
    ratio: '16:9',
    tags: ['fogo', 'brasas', 'avivamento', 'pentecostes', 'vigilia', 'telao'],
    recommendedScrim: 0.22,
    url: bgFireEmbersImg,
  },
  {
    id: 'photo-feixes-palco-led',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-feixes-palco-led`,
    name: 'Feixes de Palco & Fumaça',
    category: 'adoracao',
    kind: 'photo',
    ratio: '16:9',
    tags: ['palco', 'feixes', 'luz', 'culto', 'louvor', 'telao'],
    recommendedScrim: 0.22,
    url: bgStageRaysImg,
  },
  {
    id: 'photo-ondas-liquidas',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-ondas-liquidas`,
    name: 'Seda & Ondas Líquidas',
    category: 'texturas',
    kind: 'photo',
    ratio: '1:1',
    tags: ['seda', 'ondas', 'liquido', 'abstrato', 'textura', 'quadrado'],
    recommendedScrim: 0.2,
    url: bgLiquidWavesImg,
  },
  {
    id: 'photo-aurora-neblina',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-aurora-neblina`,
    name: 'Aurora & Névoa Celestial',
    category: 'natureza',
    kind: 'photo',
    ratio: '16:9',
    tags: ['aurora', 'neblina', 'ceu', 'louvor', 'adoracao', 'telao'],
    recommendedScrim: 0.18,
    url: bgAuroraMistImg,
  },
  {
    id: 'photo-estrelas-bokeh',
    mediaId: `${STUDIO_ASSET_PREFIX}photo-estrelas-bokeh`,
    name: 'Noite Estrelada & Bokeh',
    category: 'natureza',
    kind: 'photo',
    ratio: '1:1',
    tags: ['estrelas', 'bokeh', 'noite', 'vigilia', 'natal', 'quadrado'],
    recommendedScrim: 0.22,
    url: bgStarsBokehImg,
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// 24 Cenários Ilustrados & Editoriais Escaláveis (4 por categoria)
// ─────────────────────────────────────────────────────────────────────────────
const ILLUSTRATION_ASSETS: StudioBackgroundAsset[] = [
  // ── 1. ADORAÇÃO & PALCO (4) ────────────────────────────────────────────────
  {
    id: 'ill-ado-feixes-ambar',
    mediaId: `${STUDIO_ASSET_PREFIX}ill-ado-feixes-ambar`,
    name: 'Feixes de Glória Âmbar',
    category: 'adoracao',
    kind: 'illustration',
    ratio: '16:9',
    tags: ['feixes', 'palco', 'adoracao', 'ambar', 'dourado', 'luz', 'telao'],
    recommendedScrim: 0.15,
    url: svgToDataUri(
      '16:9',
      `<defs>
        <radialGradient id="g1" cx="50%" cy="85%" r="75%">
          <stop offset="0%" stop-color="#3b2610"/><stop offset="55%" stop-color="#140f0a"/><stop offset="100%" stop-color="#070605"/>
        </radialGradient>
        <linearGradient id="b1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fbbf24" stop-opacity="0.42"/><stop offset="100%" stop-color="#fbbf24" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="b2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#fde68a" stop-opacity="0.3"/><stop offset="100%" stop-color="#f59e0b" stop-opacity="0"/>
        </linearGradient>
        <filter id="blur1"><feGaussianBlur stdDeviation="24"/></filter>
      </defs>
      <rect width="1280" height="720" fill="url(#g1)"/>
      <g filter="url(#blur1)">
        <polygon points="110,0 260,0 640,720 340,720" fill="url(#b1)"/>
        <polygon points="1170,0 1020,0 640,720 940,720" fill="url(#b1)"/>
        <polygon points="480,0 800,0 920,720 360,720" fill="url(#b2)"/>
        <ellipse cx="640" cy="690" rx="460" ry="120" fill="#d97706" fill-opacity="0.22"/>
      </g>
      <g fill="#fde68a" fill-opacity="0.5">
        <circle cx="260" cy="180" r="2.2"/><circle cx="380" cy="290" r="1.6"/><circle cx="940" cy="220" r="2.5"/>
        <circle cx="810" cy="140" r="1.8"/><circle cx="520" cy="360" r="2"/><circle cx="1050" cy="340" r="1.5"/>
        <circle cx="200" cy="430" r="1.7"/><circle cx="710" cy="480" r="2.1"/>
      </g>`
    ),
  },
  {
    id: 'ill-ado-spotlight-azul',
    mediaId: `${STUDIO_ASSET_PREFIX}ill-ado-spotlight-azul`,
    name: 'Holofote Azul Noite',
    category: 'adoracao',
    kind: 'illustration',
    ratio: '16:9',
    tags: ['holofote', 'azul', 'palco', 'louvor', 'led', 'telao'],
    recommendedScrim: 0.12,
    url: svgToDataUri(
      '16:9',
      `<defs>
        <radialGradient id="g2" cx="50%" cy="15%" r="85%">
          <stop offset="0%" stop-color="#1e3a8a"/><stop offset="48%" stop-color="#0b1530"/><stop offset="100%" stop-color="#030712"/>
        </radialGradient>
        <filter id="blur2"><feGaussianBlur stdDeviation="30"/></filter>
      </defs>
      <rect width="1280" height="720" fill="url(#g2)"/>
      <g filter="url(#blur2)">
        <ellipse cx="640" cy="40" rx="340" ry="180" fill="#60a5fa" fill-opacity="0.38"/>
        <polygon points="440,0 840,0 1120,720 160,720" fill="#3b82f6" fill-opacity="0.16"/>
        <circle cx="220" cy="580" r="180" fill="#06b6d4" fill-opacity="0.18"/>
        <circle cx="1080" cy="560" r="200" fill="#6366f1" fill-opacity="0.22"/>
      </g>
      <g stroke="#93c5fd" stroke-opacity="0.14" fill="none">
        <circle cx="640" cy="360" r="240"/><circle cx="640" cy="360" r="380"/><circle cx="640" cy="360" r="520"/>
      </g>`
    ),
  },
  {
    id: 'ill-ado-cortina-luz',
    mediaId: `${STUDIO_ASSET_PREFIX}ill-ado-cortina-luz`,
    name: 'Cortina de Luz Vertical',
    category: 'adoracao',
    kind: 'illustration',
    ratio: '9:16',
    tags: ['luz', 'vertical', 'story', 'adoracao', 'palco', 'bokeh'],
    recommendedScrim: 0.12,
    url: svgToDataUri(
      '9:16',
      `<defs>
        <linearGradient id="g3" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1c1917"/><stop offset="45%" stop-color="#292524"/><stop offset="100%" stop-color="#0c0a09"/>
        </linearGradient>
        <linearGradient id="ray3" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.45"/><stop offset="70%" stop-color="#fbbf24" stop-opacity="0.06"/><stop offset="100%" stop-color="#000" stop-opacity="0"/>
        </linearGradient>
        <filter id="blur3"><feGaussianBlur stdDeviation="16"/></filter>
      </defs>
      <rect width="720" height="1280" fill="url(#g3)"/>
      <g filter="url(#blur3)">
        <rect x="60" y="0" width="90" height="980" fill="url(#ray3)"/>
        <rect x="210" y="0" width="130" height="1140" fill="url(#ray3)"/>
        <rect x="410" y="0" width="100" height="1040" fill="url(#ray3)"/>
        <rect x="570" y="0" width="85" height="900" fill="url(#ray3)"/>
        <circle cx="360" cy="180" r="210" fill="#fde68a" fill-opacity="0.22"/>
      </g>
      <g fill="#fef3c7" fill-opacity="0.4">
        <circle cx="150" cy="300" r="6"/><circle cx="580" cy="460" r="10"/><circle cx="240" cy="780" r="4"/>
        <circle cx="490" cy="920" r="7"/><circle cx="110" cy="1020" r="5"/><circle cx="640" cy="240" r="4"/>
      </g>`
    ),
  },
  {
    id: 'ill-ado-ondas-som',
    mediaId: `${STUDIO_ASSET_PREFIX}ill-ado-ondas-som`,
    name: 'Ondas de Louvor',
    category: 'adoracao',
    kind: 'illustration',
    ratio: '4:5',
    tags: ['louvor', 'ondas', 'musica', 'adoracao', 'feed', 'instagram'],
    recommendedScrim: 0.1,
    url: svgToDataUri(
      '4:5',
      `<defs>
        <linearGradient id="g4" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0f172a"/><stop offset="55%" stop-color="#1e1b4b"/><stop offset="100%" stop-color="#020617"/>
        </linearGradient>
        <linearGradient id="w4" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.45"/><stop offset="50%" stop-color="#a78bfa" stop-opacity="0.5"/><stop offset="100%" stop-color="#f59e0b" stop-opacity="0.45"/>
        </linearGradient>
        <filter id="blur4"><feGaussianBlur stdDeviation="28"/></filter>
      </defs>
      <rect width="800" height="1000" fill="url(#g4)"/>
      <circle cx="640" cy="190" r="220" fill="#7c3aed" fill-opacity="0.28" filter="url(#blur4)"/>
      <circle cx="140" cy="820" r="240" fill="#0284c7" fill-opacity="0.24" filter="url(#blur4)"/>
      <g fill="none" stroke="url(#w4)" stroke-width="2">
        <path d="M-40 620 C160 520, 320 720, 520 600 S760 520, 840 620" stroke-opacity="0.65"/>
        <path d="M-40 650 C160 550, 320 750, 520 630 S760 550, 840 650" stroke-opacity="0.5"/>
        <path d="M-40 680 C160 580, 320 780, 520 660 S760 580, 840 680" stroke-opacity="0.4"/>
        <path d="M-40 710 C160 610, 320 810, 520 690 S760 610, 840 710" stroke-opacity="0.3"/>
        <path d="M-40 740 C160 640, 320 840, 520 720 S760 640, 840 740" stroke-opacity="0.2"/>
        <path d="M-40 310 C190 210, 350 410, 560 280 S740 210, 840 310" stroke-opacity="0.35"/>
        <path d="M-40 340 C190 240, 350 440, 560 310 S740 240, 840 340" stroke-opacity="0.22"/>
      </g>`
    ),
  },

  // ── 2. NATUREZA & CÉU (4) ──────────────────────────────────────────────────
  {
    id: 'ill-nat-serra-aurora',
    mediaId: `${STUDIO_ASSET_PREFIX}ill-nat-serra-aurora`,
    name: 'Horizonte & Serra Dourada',
    category: 'natureza',
    kind: 'illustration',
    ratio: '4:5',
    tags: ['natureza', 'serra', 'montanha', 'aurora', 'versiculo', 'paz', 'feed'],
    recommendedScrim: 0.08,
    url: svgToDataUri(
      '4:5',
      `<defs>
        <linearGradient id="sky5" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#334155"/><stop offset="48%" stop-color="#cbd5e1"/><stop offset="76%" stop-color="#fde68a"/><stop offset="100%" stop-color="#fdba74"/>
        </linearGradient>
        <radialGradient id="sun5" cx="50%" cy="68%" r="34%">
          <stop offset="0%" stop-color="#fffbeb" stop-opacity="0.95"/><stop offset="50%" stop-color="#fde68a" stop-opacity="0.45"/><stop offset="100%" stop-color="#fde68a" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="800" height="1000" fill="url(#sky5)"/>
      <circle cx="400" cy="680" r="240" fill="url(#sun5)"/>
      <circle cx="400" cy="685" r="78" fill="#fffdf5" fill-opacity="0.92"/>
      <path d="M0 720 Q160 640 320 695 T640 660 T800 710 V1000 H0 Z" fill="#64748b" fill-opacity="0.55"/>
      <path d="M0 790 Q180 710 380 775 T800 735 V1000 H0 Z" fill="#334155" fill-opacity="0.8"/>
      <path d="M0 860 Q210 805 460 870 T800 830 V1000 H0 Z" fill="#0f172a"/>`
    ),
  },
  {
    id: 'ill-nat-mar-sereno',
    mediaId: `${STUDIO_ASSET_PREFIX}ill-nat-mar-sereno`,
    name: 'Mar Sereno & Sol',
    category: 'natureza',
    kind: 'illustration',
    ratio: '16:9',
    tags: ['mar', 'agua', 'batismo', 'horizonte', 'paz', 'telao'],
    recommendedScrim: 0.14,
    url: svgToDataUri(
      '16:9',
      `<defs>
        <linearGradient id="sky6" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0f2942"/><stop offset="55%" stop-color="#3b6e8c"/><stop offset="100%" stop-color="#f8d5a3"/>
        </linearGradient>
        <linearGradient id="sea6" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1e4963"/><stop offset="100%" stop-color="#071926"/>
        </linearGradient>
      </defs>
      <rect width="1280" height="460" fill="url(#sky6)"/>
      <circle cx="640" cy="435" r="110" fill="#fff7ed" fill-opacity="0.85"/>
      <rect y="450" width="1280" height="270" fill="url(#sea6)"/>
      <g fill="#fde68a" fill-opacity="0.32">
        <rect x="560" y="468" width="160" height="6" rx="3"/>
        <rect x="590" y="490" width="100" height="5" rx="2.5"/>
        <rect x="530" y="516" width="220" height="5" rx="2.5"/>
        <rect x="575" y="548" width="130" height="4" rx="2"/>
        <rect x="545" y="586" width="190" height="4" rx="2"/>
      </g>
      <path d="M0 520 Q320 500 640 520 T1280 515" fill="none" stroke="#93c5fd" stroke-opacity="0.22" stroke-width="2"/>
      <path d="M0 610 Q320 585 640 615 T1280 600" fill="none" stroke="#93c5fd" stroke-opacity="0.16" stroke-width="2"/>`
    ),
  },
  {
    id: 'ill-nat-ceu-estrelado',
    mediaId: `${STUDIO_ASSET_PREFIX}ill-nat-ceu-estrelado`,
    name: 'Noite Estrelada & Deserto',
    category: 'natureza',
    kind: 'illustration',
    ratio: '9:16',
    tags: ['noite', 'estrelas', 'vigilia', 'oracao', 'story', 'ceu'],
    recommendedScrim: 0.1,
    url: svgToDataUri(
      '9:16',
      `<defs>
        <linearGradient id="nt7" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#020617"/><stop offset="60%" stop-color="#0f172a"/><stop offset="85%" stop-color="#1e3a5f"/><stop offset="100%" stop-color="#334155"/>
        </linearGradient>
      </defs>
      <rect width="720" height="1280" fill="url(#nt7)"/>
      <circle cx="560" cy="210" r="56" fill="#fef9c3" fill-opacity="0.9"/>
      <circle cx="584" cy="196" r="50" fill="#060c1f"/>
      <g fill="#fef9c3">
        <circle cx="110" cy="120" r="2.2" opacity="0.9"/><circle cx="240" cy="80" r="1.6" opacity="0.7"/>
        <circle cx="390" cy="150" r="2.4" opacity="0.85"/><circle cx="180" cy="290" r="1.8" opacity="0.65"/>
        <circle cx="480" cy="340" r="2" opacity="0.7"/><circle cx="80" cy="410" r="1.5" opacity="0.8"/>
        <circle cx="310" cy="460" r="2.2" opacity="0.75"/><circle cx="630" cy="490" r="1.9" opacity="0.65"/>
        <circle cx="150" cy="610" r="1.4" opacity="0.6"/><circle cx="520" cy="660" r="2.1" opacity="0.75"/>
        <circle cx="260" cy="740" r="1.6" opacity="0.55"/><circle cx="610" cy="780" r="1.5" opacity="0.6"/>
        <circle cx="410" cy="240" r="3" opacity="0.95"/>
      </g>
      <path d="M0 1010 Q210 920 430 990 T720 960 V1280 H0 Z" fill="#0b1220"/>
      <path d="M0 1090 Q190 1030 460 1100 T720 1060 V1280 H0 Z" fill="#020617"/>`
    ),
  },
  {
    id: 'ill-nat-neblina-verde',
    mediaId: `${STUDIO_ASSET_PREFIX}ill-nat-neblina-verde`,
    name: 'Floresta & Neblina Suave',
    category: 'natureza',
    kind: 'illustration',
    ratio: '4:5',
    tags: ['floresta', 'verde', 'natureza', 'retiro', 'acampamento', 'paz'],
    recommendedScrim: 0.14,
    url: svgToDataUri(
      '4:5',
      `<defs>
        <linearGradient id="fg8" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#e7efe9"/><stop offset="45%" stop-color="#a7c4b5"/><stop offset="100%" stop-color="#1b3a32"/>
        </linearGradient>
      </defs>
      <rect width="800" height="1000" fill="url(#fg8)"/>
      <path d="M0 540 Q180 460 360 520 T800 490 V1000 H0 Z" fill="#6b9683" fill-opacity="0.45"/>
      <path d="M0 640 Q240 570 460 630 T800 595 V1000 H0 Z" fill="#3f6e5c" fill-opacity="0.68"/>
      <path d="M0 740 Q190 680 410 745 T800 710 V1000 H0 Z" fill="#234d3f" fill-opacity="0.88"/>
      <path d="M0 845 Q280 795 540 855 T800 825 V1000 H0 Z" fill="#0f2922"/>
      <circle cx="620" cy="210" r="140" fill="#ffffff" fill-opacity="0.3"/>`
    ),
  },

  // ── 3. EDITORIAL & PAPEL (4) ───────────────────────────────────────────────
  {
    id: 'ill-edi-creme-arco',
    mediaId: `${STUDIO_ASSET_PREFIX}ill-edi-creme-arco`,
    name: 'Editorial Creme & Arco',
    category: 'editorial',
    kind: 'illustration',
    ratio: '4:5',
    tags: ['editorial', 'creme', 'arco', 'minimalista', 'versiculo', 'claro', 'feed'],
    recommendedScrim: 0,
    url: svgToDataUri(
      '4:5',
      `<rect width="800" height="1000" fill="#f6f1e9"/>
      <path d="M90 920 V420 A310 310 0 0 1 710 420 V920 Z" fill="#ebe1d2"/>
      <path d="M126 920 V426 A274 274 0 0 1 674 426 V920" fill="none" stroke="#b99c74" stroke-width="1.8" stroke-opacity="0.7"/>
      <circle cx="400" cy="116" r="6" fill="#b99c74" fill-opacity="0.6"/>
      <line x1="150" y1="956" x2="650" y2="956" stroke="#b99c74" stroke-opacity="0.45" stroke-width="1.5"/>`
    ),
  },
  {
    id: 'ill-edi-papel-rasgado',
    mediaId: `${STUDIO_ASSET_PREFIX}ill-edi-papel-rasgado`,
    name: 'Colagem Papel Rasgado',
    category: 'editorial',
    kind: 'illustration',
    ratio: '4:5',
    tags: ['papel', 'rasgado', 'colagem', 'editorial', 'devocional', 'terracota'],
    recommendedScrim: 0,
    url: svgToDataUri(
      '4:5',
      `<rect width="800" height="1000" fill="#f4eee4"/>
      <path d="M0 0 H800 V210 L750 226 L690 202 L610 232 L540 208 L460 228 L390 198 L310 224 L230 204 L150 228 L75 206 L0 220 Z" fill="#c87b58" fill-opacity="0.88"/>
      <path d="M0 1000 V815 L65 796 L140 822 L220 794 L305 820 L380 790 L465 818 L550 794 L630 824 L710 798 L800 816 V1000 Z" fill="#2c3e35"/>
      <circle cx="660" cy="390" r="110" fill="#e5d9c5"/>
      <line x1="80" y1="290" x2="210" y2="290" stroke="#7c5c43" stroke-opacity="0.4" stroke-width="2"/>`
    ),
  },
  {
    id: 'ill-edi-terracota-formas',
    mediaId: `${STUDIO_ASSET_PREFIX}ill-edi-terracota-formas`,
    name: 'Formas Terracota & Areia',
    category: 'editorial',
    kind: 'illustration',
    ratio: '9:16',
    tags: ['terracota', 'areia', 'formas', 'abstrato', 'mulheres', 'story'],
    recommendedScrim: 0,
    url: svgToDataUri(
      '9:16',
      `<rect width="720" height="1280" fill="#efe6d8"/>
      <circle cx="110" cy="180" r="240" fill="#d9a68c" fill-opacity="0.6"/>
      <path d="M720 1280 H260 V860 A230 230 0 0 1 720 860 Z" fill="#b4654a" fill-opacity="0.85"/>
      <circle cx="580" cy="320" r="118" fill="none" stroke="#8b5e3c" stroke-width="2" stroke-opacity="0.5"/>
      <path d="M-20 760 C160 660, 260 900, 420 760" fill="none" stroke="#5c4033" stroke-width="2" stroke-opacity="0.35"/>`
    ),
  },
  {
    id: 'ill-edi-linhas-topo',
    mediaId: `${STUDIO_ASSET_PREFIX}ill-edi-linhas-topo`,
    name: 'Linhas Topográficas Sálvia',
    category: 'editorial',
    kind: 'illustration',
    ratio: '16:9',
    tags: ['topografia', 'linhas', 'salvia', 'editorial', 'minimalista', 'telao'],
    recommendedScrim: 0.05,
    url: svgToDataUri(
      '16:9',
      `<rect width="1280" height="720" fill="#1e2a26"/>
      <g fill="none" stroke="#9db5a9" stroke-opacity="0.22" stroke-width="1.8">
        <path d="M-60 220 C240 120, 420 340, 740 200 S1080 120, 1340 260"/>
        <path d="M-60 270 C240 170, 420 390, 740 250 S1080 170, 1340 310"/>
        <path d="M-60 320 C240 220, 420 440, 740 300 S1080 220, 1340 360"/>
        <path d="M-60 370 C240 270, 420 490, 740 350 S1080 270, 1340 410"/>
        <path d="M-60 420 C240 320, 420 540, 740 400 S1080 320, 1340 460"/>
        <path d="M-60 470 C240 370, 420 590, 740 450 S1080 370, 1340 510"/>
        <path d="M-60 520 C240 420, 420 640, 740 500 S1080 420, 1340 560"/>
      </g>
      <circle cx="1060" cy="180" r="140" fill="#c9b48a" fill-opacity="0.12"/>`
    ),
  },

  // ── 4. EVENTOS & JOVENS (4) ────────────────────────────────────────────────
  {
    id: 'ill-evt-grade-neon',
    mediaId: `${STUDIO_ASSET_PREFIX}ill-evt-grade-neon`,
    name: 'Grade Perspectiva Jovens',
    category: 'eventos',
    kind: 'illustration',
    ratio: '16:9',
    tags: ['jovens', 'grade', 'neon', 'conferencia', 'acampamento', 'evento'],
    recommendedScrim: 0.14,
    url: svgToDataUri(
      '16:9',
      `<defs>
        <linearGradient id="ev9" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#090d24"/><stop offset="55%" stop-color="#1e1042"/><stop offset="100%" stop-color="#3b0764"/>
        </linearGradient>
        <filter id="b9"><feGaussianBlur stdDeviation="40"/></filter>
      </defs>
      <rect width="1280" height="720" fill="url(#ev9)"/>
      <circle cx="280" cy="180" r="210" fill="#06b6d4" fill-opacity="0.28" filter="url(#b9)"/>
      <circle cx="1040" cy="520" r="240" fill="#ec4899" fill-opacity="0.28" filter="url(#b9)"/>
      <g stroke="#38bdf8" stroke-opacity="0.25" stroke-width="1.2">
        <line x1="0" y1="500" x2="1280" y2="500"/><line x1="0" y1="540" x2="1280" y2="540"/>
        <line x1="0" y1="590" x2="1280" y2="590"/><line x1="0" y1="650" x2="1280" y2="650"/>
        <line x1="640" y1="440" x2="120" y2="720"/><line x1="640" y1="440" x2="380" y2="720"/>
        <line x1="640" y1="440" x2="640" y2="720"/><line x1="640" y1="440" x2="900" y2="720"/>
        <line x1="640" y1="440" x2="1160" y2="720"/>
      </g>`
    ),
  },
  {
    id: 'ill-evt-confete-festa',
    mediaId: `${STUDIO_ASSET_PREFIX}ill-evt-confete-festa`,
    name: 'Celebração & Confetes',
    category: 'eventos',
    kind: 'illustration',
    ratio: '4:5',
    tags: ['festa', 'celebracao', 'aniversario', 'kids', 'familias', 'evento'],
    recommendedScrim: 0.05,
    url: svgToDataUri(
      '4:5',
      `<defs>
        <linearGradient id="ev10" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#172554"/><stop offset="60%" stop-color="#1e1b4b"/><stop offset="100%" stop-color="#312e81"/>
        </linearGradient>
      </defs>
      <rect width="800" height="1000" fill="url(#ev10)"/>
      <circle cx="680" cy="140" r="190" fill="#f59e0b" fill-opacity="0.24"/>
      <circle cx="110" cy="850" r="220" fill="#ec4899" fill-opacity="0.22"/>
      <g>
        <rect x="110" y="130" width="28" height="10" rx="5" fill="#fbbf24" transform="rotate(25 110 130)"/>
        <rect x="610" y="260" width="30" height="10" rx="5" fill="#38bdf8" transform="rotate(-32 610 260)"/>
        <rect x="190" y="800" width="26" height="9" rx="4.5" fill="#f472b6" transform="rotate(42 190 800)"/>
        <rect x="650" y="740" width="28" height="10" rx="5" fill="#34d399" transform="rotate(-18 650 740)"/>
        <circle cx="280" cy="210" r="8" fill="#fb7185"/><circle cx="520" cy="130" r="6" fill="#fde047"/>
        <circle cx="120" cy="490" r="7" fill="#38bdf8"/><circle cx="700" cy="510" r="9" fill="#a78bfa"/>
        <circle cx="460" cy="870" r="7" fill="#fbbf24"/><circle cx="690" cy="880" r="6" fill="#f472b6"/>
      </g>`
    ),
  },
  {
    id: 'ill-evt-gradiente-coral',
    mediaId: `${STUDIO_ASSET_PREFIX}ill-evt-gradiente-coral`,
    name: 'Energia Coral & Laranja',
    category: 'eventos',
    kind: 'illustration',
    ratio: '9:16',
    tags: ['coral', 'laranja', 'jovens', 'energia', 'story', 'reels'],
    recommendedScrim: 0.14,
    url: svgToDataUri(
      '9:16',
      `<defs>
        <linearGradient id="ev11" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#450a0a"/><stop offset="48%" stop-color="#9a3412"/><stop offset="100%" stop-color="#f97316"/>
        </linearGradient>
        <filter id="b11"><feGaussianBlur stdDeviation="36"/></filter>
      </defs>
      <rect width="720" height="1280" fill="url(#ev11)"/>
      <circle cx="160" cy="260" r="240" fill="#fbbf24" fill-opacity="0.34" filter="url(#b11)"/>
      <circle cx="600" cy="1020" r="280" fill="#db2777" fill-opacity="0.3" filter="url(#b11)"/>
      <g fill="none" stroke="#fff7ed" stroke-opacity="0.22" stroke-width="2">
        <rect x="64" y="84" width="592" height="1112" rx="40"/>
        <line x1="64" y1="184" x2="656" y2="184" stroke-opacity="0.16"/>
        <line x1="64" y1="1096" x2="656" y2="1096" stroke-opacity="0.16"/>
      </g>`
    ),
  },
  {
    id: 'ill-evt-diagonal-esporte',
    mediaId: `${STUDIO_ASSET_PREFIX}ill-evt-diagonal-esporte`,
    name: 'Faixas Diagonais Dinâmicas',
    category: 'eventos',
    kind: 'illustration',
    ratio: '4:5',
    tags: ['diagonais', 'dinamico', 'conferencia', 'jovens', 'retiro', 'feed'],
    recommendedScrim: 0.12,
    url: svgToDataUri(
      '4:5',
      `<rect width="800" height="1000" fill="#090d16"/>
      <polygon points="0,0 560,0 240,1000 0,1000" fill="#1d4ed8" fill-opacity="0.3"/>
      <polygon points="480,0 640,0 320,1000 160,1000" fill="#06b6d4" fill-opacity="0.22"/>
      <polygon points="620,0 800,0 480,1000 300,1000" fill="#7c3aed" fill-opacity="0.18"/>
      <line x1="480" y1="0" x2="160" y2="1000" stroke="#38bdf8" stroke-opacity="0.45" stroke-width="3"/>
      <line x1="560" y1="0" x2="240" y2="1000" stroke="#ffffff" stroke-opacity="0.16" stroke-width="1.5"/>`
    ),
  },

  // ── 5. SANTA CEIA & FÉ (4) ─────────────────────────────────────────────────
  {
    id: 'ill-sac-cruz-aurora',
    mediaId: `${STUDIO_ASSET_PREFIX}ill-sac-cruz-aurora`,
    name: 'Cruz ao Amanhecer',
    category: 'sacro',
    kind: 'illustration',
    ratio: '4:5',
    tags: ['cruz', 'pascoa', 'fe', 'versiculo', 'amanhecer', 'sacro', 'feed'],
    recommendedScrim: 0.16,
    url: svgToDataUri(
      '4:5',
      `<defs>
        <linearGradient id="sc13" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#18121e"/><stop offset="50%" stop-color="#582834"/><stop offset="82%" stop-color="#c27a3e"/><stop offset="100%" stop-color="#f6d594"/>
        </linearGradient>
        <radialGradient id="gl13" cx="50%" cy="68%" r="48%">
          <stop offset="0%" stop-color="#fffbeb" stop-opacity="0.72"/><stop offset="100%" stop-color="#fbbf24" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="800" height="1000" fill="url(#sc13)"/>
      <circle cx="400" cy="680" r="320" fill="url(#gl13)"/>
      <path d="M0 845 Q400 760 800 845 V1000 H0 Z" fill="#120b0d"/>
      <g fill="#120b0d">
        <rect x="387" y="540" width="26" height="270" rx="3"/>
        <rect x="315" y="618" width="170" height="24" rx="3"/>
      </g>`
    ),
  },
  {
    id: 'ill-sac-vinho-ouro',
    mediaId: `${STUDIO_ASSET_PREFIX}ill-sac-vinho-ouro`,
    name: 'Vinho & Ouro Solene',
    category: 'sacro',
    kind: 'illustration',
    ratio: '16:9',
    tags: ['santa ceia', 'vinho', 'ouro', 'solene', 'borda', 'telao'],
    recommendedScrim: 0.08,
    url: svgToDataUri(
      '16:9',
      `<defs>
        <radialGradient id="sc14" cx="50%" cy="50%" r="72%">
          <stop offset="0%" stop-color="#581c2b"/><stop offset="65%" stop-color="#2a0d16"/><stop offset="100%" stop-color="#110408"/>
        </radialGradient>
      </defs>
      <rect width="1280" height="720" fill="url(#sc14)"/>
      <rect x="44" y="40" width="1192" height="640" fill="none" stroke="#d4af37" stroke-opacity="0.45" stroke-width="2"/>
      <rect x="58" y="54" width="1164" height="612" fill="none" stroke="#d4af37" stroke-opacity="0.22" stroke-width="1"/>
      <circle cx="640" cy="40" r="10" fill="#d4af37" fill-opacity="0.8"/>
      <circle cx="640" cy="680" r="10" fill="#d4af37" fill-opacity="0.8"/>`
    ),
  },
  {
    id: 'ill-sac-vitral-sacro',
    mediaId: `${STUDIO_ASSET_PREFIX}ill-sac-vitral-sacro`,
    name: 'Rosácea Vitral Minimal',
    category: 'sacro',
    kind: 'illustration',
    ratio: '4:5',
    tags: ['vitral', 'catedral', 'sacro', 'fe', 'versiculo', 'dourado'],
    recommendedScrim: 0.14,
    url: svgToDataUri(
      '4:5',
      `<defs>
        <radialGradient id="sc15" cx="50%" cy="42%" r="68%">
          <stop offset="0%" stop-color="#1e3a5f"/><stop offset="60%" stop-color="#0d1b2a"/><stop offset="100%" stop-color="#050a12"/>
        </radialGradient>
      </defs>
      <rect width="800" height="1000" fill="url(#sc15)"/>
      <g stroke="#d4af37" stroke-opacity="0.28" fill="none" stroke-width="1.8" transform="translate(400, 420)">
        <circle r="290"/><circle r="245"/><circle r="180"/><circle r="110"/>
        <line x1="-290" y1="0" x2="290" y2="0"/><line x1="0" y1="-290" x2="0" y2="290"/>
        <line x1="-205" y1="-205" x2="205" y2="205"/><line x1="205" y1="-205" x2="-205" y2="205"/>
        <path d="M0 -245 Q60 -130 0 0 Q-60 -130 0 -245 Z" fill="#f59e0b" fill-opacity="0.06"/>
        <path d="M0 245 Q60 130 0 0 Q-60 130 0 245 Z" fill="#f59e0b" fill-opacity="0.06"/>
        <path d="M-245 0 Q-130 60 0 0 Q-130 -60 -245 0 Z" fill="#60a5fa" fill-opacity="0.06"/>
        <path d="M245 0 Q130 60 0 0 Q130 -60 245 0 Z" fill="#60a5fa" fill-opacity="0.06"/>
      </g>`
    ),
  },
  {
    id: 'ill-sac-arco-dourado',
    mediaId: `${STUDIO_ASSET_PREFIX}ill-sac-arco-dourado`,
    name: 'Santuário Arco & Luz',
    category: 'sacro',
    kind: 'illustration',
    ratio: '9:16',
    tags: ['arco', 'santuario', 'dourado', 'story', 'pascoa', 'ceia'],
    recommendedScrim: 0.14,
    url: svgToDataUri(
      '9:16',
      `<defs>
        <linearGradient id="sc16" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1c1917"/><stop offset="60%" stop-color="#292524"/><stop offset="100%" stop-color="#0c0a09"/>
        </linearGradient>
        <radialGradient id="gl16" cx="50%" cy="38%" r="45%">
          <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.32"/><stop offset="100%" stop-color="#f59e0b" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="720" height="1280" fill="url(#sc16)"/>
      <circle cx="360" cy="480" r="300" fill="url(#gl16)"/>
      <path d="M84 1180 V460 A276 276 0 0 1 636 460 V1180 Z" fill="none" stroke="#eab308" stroke-opacity="0.5" stroke-width="2.5"/>
      <path d="M110 1180 V466 A250 250 0 0 1 610 466 V1180" fill="none" stroke="#eab308" stroke-opacity="0.24" stroke-width="1.2"/>
      <path d="M360 110 V190 M326 144 H394" stroke="#facc15" stroke-width="3" stroke-linecap="round" stroke-opacity="0.8"/>`
    ),
  },

  // ── 6. AVISOS & REDES (4) ──────────────────────────────────────────────────
  {
    id: 'ill-avi-grid-moderno',
    mediaId: `${STUDIO_ASSET_PREFIX}ill-avi-grid-moderno`,
    name: 'Grade Suave Avisos',
    category: 'avisos',
    kind: 'illustration',
    ratio: '4:5',
    tags: ['aviso', 'grade', 'instagram', 'agenda', 'claro', 'feed'],
    recommendedScrim: 0,
    url: svgToDataUri(
      '4:5',
      `<defs>
        <pattern id="pg17" width="60" height="60" patternUnits="userSpaceOnUse">
          <path d="M 60 0 L 0 0 0 60" fill="none" stroke="#94a3b8" stroke-opacity="0.22" stroke-width="1"/>
        </pattern>
      </defs>
      <rect width="800" height="1000" fill="#f8fafc"/>
      <rect width="800" height="1000" fill="url(#pg17)"/>
      <circle cx="720" cy="120" r="190" fill="#3b82f6" fill-opacity="0.1"/>
      <circle cx="80" cy="880" r="220" fill="#0ea5e9" fill-opacity="0.1"/>
      <rect x="44" y="44" width="712" height="912" rx="28" fill="none" stroke="#0f172a" stroke-opacity="0.1" stroke-width="2"/>`
    ),
  },
  {
    id: 'ill-avi-card-escuro',
    mediaId: `${STUDIO_ASSET_PREFIX}ill-avi-card-escuro`,
    name: 'Painel Dark Tecnológico',
    category: 'avisos',
    kind: 'illustration',
    ratio: '16:9',
    tags: ['aviso', 'dark', 'tech', 'telao', 'pix', 'instagram'],
    recommendedScrim: 0.08,
    url: svgToDataUri(
      '16:9',
      `<defs>
        <linearGradient id="av18" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0b1120"/><stop offset="100%" stop-color="#111827"/>
        </linearGradient>
        <pattern id="pg18" width="48" height="48" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.4" fill="#64748b" fill-opacity="0.32"/>
        </pattern>
      </defs>
      <rect width="1280" height="720" fill="url(#av18)"/>
      <rect width="1280" height="720" fill="url(#pg18)"/>
      <rect x="0" y="0" width="1280" height="8" fill="#3b82f6"/>
      <rect x="0" y="712" width="1280" height="8" fill="#0ea5e9" fill-opacity="0.7"/>
      <circle cx="1120" cy="140" r="240" fill="#2563eb" fill-opacity="0.12"/>`
    ),
  },
  {
    id: 'ill-avi-moldura-story',
    mediaId: `${STUDIO_ASSET_PREFIX}ill-avi-moldura-story`,
    name: 'Story Moldura Elegante',
    category: 'avisos',
    kind: 'illustration',
    ratio: '9:16',
    tags: ['story', 'instagram', 'reels', 'aviso', 'boas-vindas', 'clean'],
    recommendedScrim: 0,
    url: svgToDataUri(
      '9:16',
      `<rect width="720" height="1280" fill="#f3f4f6"/>
      <rect x="38" y="48" width="644" height="1184" rx="36" fill="#ffffff" stroke="#d1d5db" stroke-width="2"/>
      <path d="M38 190 H682" stroke="#e5e7eb" stroke-width="1.5"/>
      <path d="M38 1090 H682" stroke="#e5e7eb" stroke-width="1.5"/>
      <circle cx="96" cy="118" r="10" fill="#2563eb" fill-opacity="0.85"/>
      <circle cx="128" cy="118" r="10" fill="#93c5fd"/>
      <rect x="240" y="1148" width="240" height="14" rx="7" fill="#e5e7eb"/>`
    ),
  },
  {
    id: 'ill-avi-azul-carrossel',
    mediaId: `${STUDIO_ASSET_PREFIX}ill-avi-azul-carrossel`,
    name: 'Azul Royal Carrossel',
    category: 'avisos',
    kind: 'illustration',
    ratio: '4:5',
    tags: ['carrossel', 'instagram', 'azul', 'aviso', 'feed', 'moderno'],
    recommendedScrim: 0.06,
    url: svgToDataUri(
      '4:5',
      `<defs>
        <linearGradient id="av20" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0f172a"/><stop offset="55%" stop-color="#1e3a8a"/><stop offset="100%" stop-color="#1d4ed8"/>
        </linearGradient>
      </defs>
      <rect width="800" height="1000" fill="url(#av20)"/>
      <circle cx="720" cy="880" r="280" fill="#38bdf8" fill-opacity="0.18"/>
      <circle cx="90" cy="110" r="200" fill="#6366f1" fill-opacity="0.22"/>
      <path d="M620 920 L660 880 L620 840" fill="none" stroke="#ffffff" stroke-opacity="0.32" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="60" y1="880" x2="540" y2="880" stroke="#ffffff" stroke-opacity="0.18" stroke-width="2"/>`
    ),
  },
];

export const STUDIO_BACKGROUND_ASSETS: StudioBackgroundAsset[] = [
  ...PHOTO_ASSETS,
  ...ILLUSTRATION_ASSETS,
  ...buildGiantProceduralAssets(),
];

const ASSET_BY_MEDIA_ID: Record<string, StudioBackgroundAsset> = Object.fromEntries(
  STUDIO_BACKGROUND_ASSETS.map((a) => [a.mediaId, a])
);

const ASSET_BY_ID: Record<string, StudioBackgroundAsset> = Object.fromEntries(
  STUDIO_BACKGROUND_ASSETS.map((a) => [a.id, a])
);

export function isStudioAssetId(mediaId: string | null | undefined): boolean {
  return Boolean(mediaId && mediaId.startsWith(STUDIO_ASSET_PREFIX));
}

export function getStudioAssetById(idOrMediaId: string | null | undefined): StudioBackgroundAsset | undefined {
  if (!idOrMediaId) return undefined;
  return ASSET_BY_MEDIA_ID[idOrMediaId] ?? ASSET_BY_ID[idOrMediaId];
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
    mimeType: asset.kind === 'photo' ? 'image/jpeg' : 'image/svg+xml',
    fit: 'cover',
    includeInCarousel: false,
    createdAt: 0,
  };
}

