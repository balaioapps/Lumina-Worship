/**
 * Gerador Procedural 100% Offline de 180 Cenários & Fundos Editoriais em Alta Definição.
 *
 * Cada item combina um de 12 arquétipos visuais distintos (feixes de palco, bokeh,
 * arcos arquitetônicos, montanhas em camadas, ondas de seda, papel rasgado, vitral sacro,
 * grade de conferência, manchas orgânicas, reflexo no mar, listras editoriais e molduras
 * de card/carrossel) com paletas curadas de igreja/editorial e formatos variados.
 *
 * 100% vetorial (data:image/svg+xml) — carrega instantaneamente, sem internet e com
 * nitidez perfeita em exportação 1×, 2× Ultra-HD e carrossel.
 */

import type {
  StudioAssetCategory,
  StudioAssetRatio,
  StudioBackgroundAsset,
} from './studioAssetPack';

export const STUDIO_EXTRA_ASSET_CATEGORY_LABELS: Record<
  'texturas' | 'arquitetura',
  string
> = {
  texturas: 'Texturas & Mármore',
  arquitetura: 'Arquitetura & Arcos',
};

const RATIO_DIM: Record<StudioAssetRatio, { w: number; h: number }> = {
  '1:1': { w: 900, h: 900 },
  '4:5': { w: 800, h: 1000 },
  '9:16': { w: 720, h: 1280 },
  '16:9': { w: 1280, h: 720 },
};

function encodeSvg(ratio: StudioAssetRatio, body: string): string {
  const { w, h } = RATIO_DIM[ratio];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice">${body}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

// Deterministic pseudo-random helper so IDs/visuals are stable across renders
function prng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

interface PaletteSpec {
  name: string;
  bg1: string;
  bg2: string;
  bg3: string;
  accent: string;
  accent2: string;
  scrim: number;
  tags: string[];
}

const CATEGORY_PALETTES: Record<StudioAssetCategory, PaletteSpec[]> = {
  adoracao: [
    { name: 'Ouro Celestial', bg1: '#0a0806', bg2: '#2d1c0c', bg3: '#5a3410', accent: '#fbbf24', accent2: '#fde68a', scrim: 0.14, tags: ['ouro', 'palco', 'adoracao'] },
    { name: 'Azul Santuário', bg1: '#040914', bg2: '#0f2554', bg3: '#1e3a8a', accent: '#38bdf8', accent2: '#93c5fd', scrim: 0.14, tags: ['azul', 'louvor', 'led'] },
    { name: 'Violeta Glória', bg1: '#0b0517', bg2: '#2b1055', bg3: '#581c87', accent: '#c084fc', accent2: '#f0abfc', scrim: 0.14, tags: ['violeta', 'roxo', 'culto'] },
    { name: 'Âmbar Profundo', bg1: '#0d0704', bg2: '#3b1d0b', bg3: '#7c2d12', accent: '#fb923c', accent2: '#fed7aa', scrim: 0.14, tags: ['ambar', 'quente', 'palco'] },
    { name: 'Ciano Atmosfera', bg1: '#031117', bg2: '#083344', bg3: '#155e75', accent: '#22d3ee', accent2: '#a5f3fc', scrim: 0.12, tags: ['ciano', 'agua', 'louvor'] },
    { name: 'Obsidiana & Prata', bg1: '#09090b', bg2: '#18181b', bg3: '#27272a', accent: '#e4e4e7', accent2: '#a1a1aa', scrim: 0.12, tags: ['preto', 'prata', 'minimal'] },
    { name: 'Rubi & Chama', bg1: '#140508', bg2: '#4c0519', bg3: '#881337', accent: '#fb7185', accent2: '#fecdd3', scrim: 0.14, tags: ['rubi', 'avivamento', 'fogo'] },
    { name: 'Esmeralda Noite', bg1: '#03120e', bg2: '#064e3b', bg3: '#065f46', accent: '#34d399', accent2: '#a7f3d0', scrim: 0.12, tags: ['verde', 'esmeralda', 'esperanca'] },
  ],
  natureza: [
    { name: 'Amanhecer Pêssego', bg1: '#334155', bg2: '#94a3b8', bg3: '#fed7aa', accent: '#fff7ed', accent2: '#fdba74', scrim: 0.08, tags: ['amanhecer', 'ceu', 'paz'] },
    { name: 'Brisa Atlântica', bg1: '#0b2545', bg2: '#1e6091', bg3: '#76c893', accent: '#e0fbfc', accent2: '#99d98c', scrim: 0.1, tags: ['mar', 'brisa', 'batismo'] },
    { name: 'Vale Esmeralda', bg1: '#d8e9e0', bg2: '#6b9a84', bg3: '#1e4234', accent: '#f4f8f5', accent2: '#a7c4b5', scrim: 0.08, tags: ['floresta', 'verde', 'retiro'] },
    { name: 'Entardecer Dourado', bg1: '#1f162b', bg2: '#7c3252', bg3: '#e9965d', accent: '#fef3c7', accent2: '#f59e0b', scrim: 0.1, tags: ['por do sol', 'dourado', 'monte'] },
    { name: 'Céu de Inverno', bg1: '#1e293b', bg2: '#64748b', bg3: '#e2e8f0', accent: '#ffffff', accent2: '#cbd5e1', scrim: 0.08, tags: ['nuvens', 'inverno', 'sereno'] },
    { name: 'Areia & Deserto', bg1: '#fef3c7', bg2: '#d6a26f', bg3: '#7c4a26', accent: '#fffbeb', accent2: '#f59e0b', scrim: 0.05, tags: ['deserto', 'areia', 'duna'] },
    { name: 'Noite Aurora', bg1: '#020617', bg2: '#0f2942', bg3: '#115e59', accent: '#5eead4', accent2: '#93c5fd', scrim: 0.12, tags: ['aurora', 'noite', 'vigilia'] },
    { name: 'Lavanda & Neblina', bg1: '#312e81', bg2: '#818cf8', bg3: '#e0e7ff', accent: '#ffffff', accent2: '#c4b5fd', scrim: 0.08, tags: ['lavanda', 'neblina', 'manha'] },
  ],
  editorial: [
    { name: 'Creme & Terracota', bg1: '#f7f1e8', bg2: '#e9dcc9', bg3: '#c87b58', accent: '#8c4b2f', accent2: '#d9a68c', scrim: 0, tags: ['creme', 'terracota', 'editorial'] },
    { name: 'Linho & Sálvia', bg1: '#f4f6f2', bg2: '#dce4d8', bg3: '#7c947d', accent: '#4a604b', accent2: '#b3c4b2', scrim: 0, tags: ['linho', 'salvia', 'claro'] },
    { name: 'Alabastro & Ouro', bg1: '#faf8f4', bg2: '#ece5d8', bg3: '#c5a059', accent: '#8c6d31', accent2: '#e2cba0', scrim: 0, tags: ['branco', 'ouro', 'versiculo'] },
    { name: 'Rosa Seco & Areia', bg1: '#faf3f0', bg2: '#ebd5cc', bg3: '#b97a72', accent: '#7e4842', accent2: '#d9aca6', scrim: 0, tags: ['rosa', 'mulheres', 'delicado'] },
    { name: 'Papel Kraft & Café', bg1: '#efe4d3', bg2: '#d4bea0', bg3: '#6f4e37', accent: '#3d2817', accent2: '#a47e5b', scrim: 0, tags: ['kraft', 'cafe', 'vintage'] },
    { name: 'Carvão & Champagne', bg1: '#18181b', bg2: '#27272a', bg3: '#3f3f46', accent: '#e7cfa0', accent2: '#a1a1aa', scrim: 0.06, tags: ['escuro', 'champagne', 'luxo'] },
    { name: 'Azul Pó & Gesso', bg1: '#f2f5f8', bg2: '#d4e0ec', bg3: '#4a6b8c', accent: '#1e3a5f', accent2: '#9cb8d4', scrim: 0, tags: ['azul', 'gesso', 'clean'] },
    { name: 'Verde Musgo & Creme', bg1: '#f5f1ea', bg2: '#dcd5c7', bg3: '#334d3e', accent: '#1d3025', accent2: '#89a392', scrim: 0, tags: ['musgo', 'editorial', 'homens'] },
  ],
  eventos: [
    { name: 'Neon Ciber Violeta', bg1: '#070716', bg2: '#1e1042', bg3: '#581c87', accent: '#22d3ee', accent2: '#ec4899', scrim: 0.14, tags: ['neon', 'jovens', 'conferencia'] },
    { name: 'Coral & Fúcsia', bg1: '#3b0764', bg2: '#9d174d', bg3: '#f97316', accent: '#fde047', accent2: '#fbcfe8', scrim: 0.12, tags: ['coral', 'festa', 'energia'] },
    { name: 'Elétrico Azul & Lima', bg1: '#020617', bg2: '#1d4ed8', bg3: '#0f766e', accent: '#a3e635', accent2: '#38bdf8', scrim: 0.12, tags: ['eletrico', 'retiro', 'jovens'] },
    { name: 'Sunset Festival', bg1: '#450a0a', bg2: '#b91c1c', bg3: '#f59e0b', accent: '#fef08a', accent2: '#fb7185', scrim: 0.12, tags: ['sunset', 'verao', 'acampamento'] },
    { name: 'Grafite & Laranja', bg1: '#09090b', bg2: '#1f2937', bg3: '#ea580c', accent: '#fb923c', accent2: '#f4f4f5', scrim: 0.1, tags: ['laranja', 'dinamico', 'evento'] },
    { name: 'Turquesa & Índigo', bg1: '#0c1026', bg2: '#1e3a8a', bg3: '#0d9488', accent: '#5eead4', accent2: '#818cf8', scrim: 0.12, tags: ['turquesa', 'congresso', 'moderno'] },
    { name: 'Magenta Palco', bg1: '#14031b', bg2: '#4a044e', bg3: '#be185d', accent: '#f472b6', accent2: '#fde68a', scrim: 0.12, tags: ['magenta', 'juventude', 'noite'] },
    { name: 'Kids Céu & Sol', bg1: '#0ea5e9', bg2: '#38bdf8', bg3: '#fde047', accent: '#ffffff', accent2: '#fb923c', scrim: 0.04, tags: ['kids', 'infantil', 'alegre'] },
  ],
  sacro: [
    { name: 'Vinho & Ouro Real', bg1: '#14040a', bg2: '#3f0e1f', bg3: '#6b1c35', accent: '#d4af37', accent2: '#f5e1a4', scrim: 0.1, tags: ['santa ceia', 'vinho', 'ouro'] },
    { name: 'Púrpura Quaresma', bg1: '#0f0618', bg2: '#2e1047', bg3: '#4c1d73', accent: '#e9d5ff', accent2: '#d4af37', scrim: 0.1, tags: ['pascoa', 'purpura', 'solene'] },
    { name: 'Noite de Belém', bg1: '#030817', bg2: '#0f2347', bg3: '#1e3a5f', accent: '#fbbf24', accent2: '#fef3c7', scrim: 0.12, tags: ['natal', 'estrela', 'belem'] },
    { name: 'Bronze & Mogno', bg1: '#120b07', bg2: '#2f1c11', bg3: '#52311f', accent: '#d9a066', accent2: '#f3d5b5', scrim: 0.1, tags: ['bronze', 'ceia', 'madeira'] },
    { name: 'Verde Oliveira Sacro', bg1: '#09120e', bg2: '#1a2e25', bg3: '#2c4a3b', accent: '#d4af37', accent2: '#cfe0d5', scrim: 0.1, tags: ['oliveira', 'paz', 'ramos'] },
    { name: 'Marfim & Dourado', bg1: '#fbf8f1', bg2: '#eee4cf', bg3: '#c8a65a', accent: '#6d5022', accent2: '#a8843f', scrim: 0, tags: ['marfim', 'casamento', 'sacro'] },
    { name: 'Catedral Cinza & Luz', bg1: '#0c0d10', bg2: '#23262e', bg3: '#3f4554', accent: '#fde68a', accent2: '#cbd5e1', scrim: 0.1, tags: ['catedral', 'solene', 'culto'] },
    { name: 'Aurora Ressurreição', bg1: '#1e1625', bg2: '#6b2d47', bg3: '#d98a4e', accent: '#fffbeb', accent2: '#fcd34d', scrim: 0.1, tags: ['pascoa', 'ressurreicao', 'cruz'] },
  ],
  avisos: [
    { name: 'Branco Studio Azul', bg1: '#f8fafc', bg2: '#e2e8f0', bg3: '#2563eb', accent: '#1d4ed8', accent2: '#93c5fd', scrim: 0, tags: ['aviso', 'azul', 'clean'] },
    { name: 'Dark Slate Tech', bg1: '#0b1120', bg2: '#1e293b', bg3: '#334155', accent: '#38bdf8', accent2: '#94a3b8', scrim: 0.06, tags: ['dark', 'pix', 'aviso'] },
    { name: 'Menta & Grafite', bg1: '#f0fdf9', bg2: '#ccfbf1', bg3: '#0f766e', accent: '#115e59', accent2: '#5eead4', scrim: 0, tags: ['menta', 'agenda', 'instagram'] },
    { name: 'Pêssego Social', bg1: '#fff7ed', bg2: '#ffedd5', bg3: '#ea580c', accent: '#9a3412', accent2: '#fdba74', scrim: 0, tags: ['pessego', 'story', 'boas-vindas'] },
    { name: 'Índigo Carrossel', bg1: '#0f172a', bg2: '#1e1b4b', bg3: '#4338ca', accent: '#818cf8', accent2: '#e0e7ff', scrim: 0.06, tags: ['carrossel', 'instagram', 'indigo'] },
    { name: 'Areia Minimalista', bg1: '#faf6f0', bg2: '#eae0d2', bg3: '#292524', accent: '#57534e', accent2: '#c8b6a0', scrim: 0, tags: ['areia', 'minimal', 'recado'] },
    { name: 'Preto & Dourado', bg1: '#09090b', bg2: '#18181b', bg3: '#ca8a04', accent: '#facc15', accent2: '#fef08a', scrim: 0.08, tags: ['preto', 'dourado', 'destaque'] },
    { name: 'Rosa Pastel Feed', bg1: '#fdf2f8', bg2: '#fce7f3', bg3: '#be185d', accent: '#831843', accent2: '#f9a8d4', scrim: 0, tags: ['rosa', 'feed', 'mulheres'] },
  ],
  texturas: [
    { name: 'Mármore Branco & Cinza', bg1: '#f8fafc', bg2: '#e2e8f0', bg3: '#94a3b8', accent: '#64748b', accent2: '#cbd5e1', scrim: 0, tags: ['marmore', 'pedra', 'textura'] },
    { name: 'Travertino Quente', bg1: '#f3ede2', bg2: '#dfd2be', bg3: '#b8a082', accent: '#876f53', accent2: '#e7dfd0', scrim: 0, tags: ['travertino', 'bege', 'textura'] },
    { name: 'Ardósia Negra', bg1: '#0f1115', bg2: '#1e222a', bg3: '#374151', accent: '#9ca3af', accent2: '#4b5563', scrim: 0.08, tags: ['ardosia', 'preto', 'pedra'] },
    { name: 'Aquarela Azul', bg1: '#f0f7ff', bg2: '#bae6fd', bg3: '#1d4ed8', accent: '#0284c7', accent2: '#e0f2fe', scrim: 0, tags: ['aquarela', 'azul', 'papel'] },
    { name: 'Terracota Gesso', bg1: '#f4e8e1', bg2: '#dfb8a3', bg3: '#9c5236', accent: '#7c3d26', accent2: '#edd5c8', scrim: 0, tags: ['terracota', 'gesso', 'parede'] },
    { name: 'Seda Esmeralda', bg1: '#06201a', bg2: '#0f4c3d', bg3: '#1e6b56', accent: '#6ee7b7', accent2: '#d4af37', scrim: 0.08, tags: ['seda', 'verde', 'tecido'] },
    { name: 'Ouro Escovado', bg1: '#241a08', bg2: '#573e12', bg3: '#a17624', accent: '#fde68a', accent2: '#d97706', scrim: 0.08, tags: ['ouro', 'metal', 'textura'] },
    { name: 'Papel Sálvia', bg1: '#edf2ee', bg2: '#cdd8cf', bg3: '#68826e', accent: '#3d5242', accent2: '#e0e8e2', scrim: 0, tags: ['papel', 'salvia', 'organico'] },
  ],
  arquitetura: [
    { name: 'Arco Areia', bg1: '#f5efe6', bg2: '#e3d5c3', bg3: '#b99c7c', accent: '#7d6347', accent2: '#fffaf3', scrim: 0, tags: ['arco', 'areia', 'arquitetura'] },
    { name: 'Catedral Gótica', bg1: '#0d1117', bg2: '#1f2937', bg3: '#4b5563', accent: '#e5e7eb', accent2: '#d4af37', scrim: 0.08, tags: ['catedral', 'arco', 'sacro'] },
    { name: 'Concreto & Sol', bg1: '#ecebea', bg2: '#cfccc7', bg3: '#6b6760', accent: '#ffffff', accent2: '#3f3d39', scrim: 0, tags: ['concreto', 'luz', 'minimal'] },
    { name: 'Terracota Mediterrâneo', bg1: '#f6e7dc', bg2: '#d99e7c', bg3: '#8f4729', accent: '#fff4ec', accent2: '#b86844', scrim: 0, tags: ['mediterraneo', 'arco', 'quente'] },
    { name: 'Azul Marinho Clássico', bg1: '#0b1628', bg2: '#162d4e', bg3: '#264d82', accent: '#d4af37', accent2: '#93c5fd', scrim: 0.08, tags: ['marinho', 'colunas', 'elegante'] },
    { name: 'Gesso Alabastro', bg1: '#f9f7f4', bg2: '#e9e3db', bg3: '#c8bfb3', accent: '#8e8477', accent2: '#ffffff', scrim: 0, tags: ['gesso', 'claro', 'minimal'] },
    { name: 'Oliva & Pedra', bg1: '#f0efe8', bg2: '#c9cab8', bg3: '#555d47', accent: '#2f3526', accent2: '#e6e5d8', scrim: 0, tags: ['oliva', 'pedra', 'editorial'] },
    { name: 'Âmbar & Bronze', bg1: '#1a110a', bg2: '#382213', bg3: '#6b4226', accent: '#f0c987', accent2: '#b8834d', scrim: 0.08, tags: ['ambar', 'bronze', 'santuario'] },
  ],
  biblia: [
    { name: 'Pergaminho & Bronze', bg1: '#140f0a', bg2: '#2c1f14', bg3: '#4a3420', accent: '#e5c99b', accent2: '#c29b61', scrim: 0.1, tags: ['biblia', 'pergaminho', 'leitura'] },
    { name: 'Santuário Carvalho', bg1: '#0d0906', bg2: '#261a10', bg3: '#3f2c1b', accent: '#f5deb3', accent2: '#a67b46', scrim: 0.12, tags: ['biblia', 'carvalho', 'sermao'] },
    { name: 'Ardósia da Palavra', bg1: '#070a0f', bg2: '#111827', bg3: '#1e293b', accent: '#e2e8f0', accent2: '#94a3b8', scrim: 0.1, tags: ['biblia', 'ardosia', 'pregação'] },
    { name: 'Vitral Noturno', bg1: '#060c18', bg2: '#13243f', bg3: '#213f6b', accent: '#fcd34d', accent2: '#93c5fd', scrim: 0.12, tags: ['biblia', 'vitral', 'palavra'] },
    { name: 'Linho Devocional', bg1: '#f5efe6', bg2: '#e5d9c8', bg3: '#7a5f42', accent: '#4a3824', accent2: '#c4a67c', scrim: 0, tags: ['biblia', 'devocional', 'linho'] },
    { name: 'Candelabro Âmbar', bg1: '#110a04', bg2: '#331e09', bg3: '#613911', accent: '#fde68a', accent2: '#f59e0b', scrim: 0.12, tags: ['biblia', 'vela', 'oracao'] },
    { name: 'Verde Salmos', bg1: '#07120e', bg2: '#122e24', bg3: '#1e4a3a', accent: '#d9f99d', accent2: '#86efac', scrim: 0.1, tags: ['biblia', 'salmos', 'estudo'] },
    { name: 'Papiro Antigo', bg1: '#efe4d0', bg2: '#d9c5a3', bg3: '#876840', accent: '#3e2d18', accent2: '#b38f59', scrim: 0, tags: ['biblia', 'papiro', 'antigo'] },
  ],
};

function renderArchetype(
  archetypeIdx: number,
  ratio: StudioAssetRatio,
  p: PaletteSpec,
  seed: number
): string {
  const { w, h } = RATIO_DIM[ratio];
  const r = prng(seed);
  const id = `g${seed}`;

  switch (archetypeIdx % 12) {
    case 0: // Feixes de palco / Spotlights
      return `<defs>
        <radialGradient id="${id}b" cx="50%" cy="85%" r="85%"><stop offset="0%" stop-color="${p.bg3}"/><stop offset="55%" stop-color="${p.bg2}"/><stop offset="100%" stop-color="${p.bg1}"/></radialGradient>
        <linearGradient id="${id}r" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${p.accent}" stop-opacity="0.42"/><stop offset="100%" stop-color="${p.accent}" stop-opacity="0"/></linearGradient>
        <filter id="${id}f"><feGaussianBlur stdDeviation="24"/></filter>
      </defs>
      <rect width="${w}" height="${h}" fill="url(#${id}b)"/>
      <g filter="url(#${id}f)">
        <polygon points="${w * 0.08},0 ${w * 0.24},0 ${w * 0.56},${h} ${w * 0.26},${h}" fill="url(#${id}r)"/>
        <polygon points="${w * 0.92},0 ${w * 0.76},0 ${w * 0.44},${h} ${w * 0.74},${h}" fill="url(#${id}r)"/>
        <ellipse cx="${w / 2}" cy="${h * 0.08}" rx="${w * 0.28}" ry="${h * 0.12}" fill="${p.accent2}" fill-opacity="0.24"/>
      </g>`;

    case 1: { // Bokeh & poeira luminosa
      const dots = Array.from({ length: 18 }, () => {
        const cx = Math.round(r() * w);
        const cy = Math.round(r() * h);
        const rad = Math.round(10 + r() * Math.min(w, h) * 0.09);
        const op = (0.06 + r() * 0.22).toFixed(2);
        const col = r() > 0.45 ? p.accent : p.accent2;
        return `<circle cx="${cx}" cy="${cy}" r="${rad}" fill="${col}" fill-opacity="${op}"/>`;
      }).join('');
      return `<defs>
        <linearGradient id="${id}b" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${p.bg1}"/><stop offset="55%" stop-color="${p.bg2}"/><stop offset="100%" stop-color="${p.bg3}"/></linearGradient>
        <filter id="${id}f"><feGaussianBlur stdDeviation="12"/></filter>
      </defs>
      <rect width="${w}" height="${h}" fill="url(#${id}b)"/>
      <g filter="url(#${id}f)">${dots}</g>`;
    }

    case 2: // Arcos arquitetônicos & sombra
      return `<defs>
        <linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${p.bg1}"/><stop offset="100%" stop-color="${p.bg2}"/></linearGradient>
      </defs>
      <rect width="${w}" height="${h}" fill="url(#${id}b)"/>
      <path d="M${w * 0.14} ${h * 0.94} V${h * 0.42} A${w * 0.36} ${w * 0.36} 0 0 1 ${w * 0.86} ${h * 0.42} V${h * 0.94} Z" fill="${p.bg3}" fill-opacity="0.34"/>
      <path d="M${w * 0.19} ${h * 0.94} V${h * 0.43} A${w * 0.31} ${w * 0.31} 0 0 1 ${w * 0.81} ${h * 0.43} V${h * 0.94}" fill="none" stroke="${p.accent}" stroke-opacity="0.55" stroke-width="2"/>
      <polygon points="0,${h * 0.18} ${w * 0.65},${h * 0.56} ${w * 0.4},${h * 0.95} 0,${h * 0.7}" fill="${p.accent2}" fill-opacity="0.14"/>`;

    case 3: // Montanhas em camadas & sol
      return `<defs>
        <linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${p.bg1}"/><stop offset="56%" stop-color="${p.bg2}"/><stop offset="100%" stop-color="${p.bg3}"/></linearGradient>
      </defs>
      <rect width="${w}" height="${h}" fill="url(#${id}b)"/>
      <circle cx="${Math.round(w * (0.3 + r() * 0.4))}" cy="${Math.round(h * 0.58)}" r="${Math.round(Math.min(w, h) * 0.13)}" fill="${p.accent}" fill-opacity="0.82"/>
      <path d="M0 ${h * 0.68} Q${w * 0.25} ${h * 0.58} ${w * 0.5} ${h * 0.66} T${w} ${h * 0.63} V${h} H0 Z" fill="${p.bg2}" fill-opacity="0.65"/>
      <path d="M0 ${h * 0.77} Q${w * 0.28} ${h * 0.69} ${w * 0.58} ${h * 0.77} T${w} ${h * 0.72} V${h} H0 Z" fill="${p.bg3}" fill-opacity="0.82"/>
      <path d="M0 ${h * 0.87} Q${w * 0.35} ${h * 0.8} ${w * 0.72} ${h * 0.88} T${w} ${h * 0.84} V${h} H0 Z" fill="${p.bg1}" fill-opacity="0.9"/>`;

    case 4: // Ondas fluidas de seda
      return `<defs>
        <linearGradient id="${id}b" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${p.bg1}"/><stop offset="55%" stop-color="${p.bg2}"/><stop offset="100%" stop-color="${p.bg3}"/></linearGradient>
      </defs>
      <rect width="${w}" height="${h}" fill="url(#${id}b)"/>
      <path d="M0 ${h * 0.22} C${w * 0.3} ${h * 0.08}, ${w * 0.7} ${h * 0.36}, ${w} ${h * 0.18} V0 H0 Z" fill="${p.accent}" fill-opacity="0.16"/>
      <path d="M0 ${h * 0.72} C${w * 0.28} ${h * 0.56}, ${w * 0.68} ${h * 0.86}, ${w} ${h * 0.68} V${h} H0 Z" fill="${p.accent2}" fill-opacity="0.18"/>
      <g fill="none" stroke="${p.accent}" stroke-opacity="0.32" stroke-width="2">
        <path d="M-20 ${h * 0.55} C${w * 0.28} ${h * 0.42}, ${w * 0.62} ${h * 0.68}, ${w + 20} ${h * 0.5}"/>
        <path d="M-20 ${h * 0.6} C${w * 0.28} ${h * 0.47}, ${w * 0.62} ${h * 0.73}, ${w + 20} ${h * 0.55}" stroke-opacity="0.22"/>
        <path d="M-20 ${h * 0.65} C${w * 0.28} ${h * 0.52}, ${w * 0.62} ${h * 0.78}, ${w + 20} ${h * 0.6}" stroke-opacity="0.14"/>
      </g>`;

    case 5: // Colagem de papel rasgado & círculo solar
      return `<rect width="${w}" height="${h}" fill="${p.bg1}"/>
      <path d="M0 0 H${w} V${h * 0.19} L${w * 0.88} ${h * 0.21} L${w * 0.74} ${h * 0.18} L${w * 0.6} ${h * 0.21} L${w * 0.46} ${h * 0.18} L${w * 0.32} ${h * 0.21} L${w * 0.16} ${h * 0.18} L0 ${h * 0.2} Z" fill="${p.bg3}" fill-opacity="0.82"/>
      <path d="M0 ${h} V${h * 0.82} L${w * 0.14} ${h * 0.8} L${w * 0.28} ${h * 0.83} L${w * 0.44} ${h * 0.8} L${w * 0.6} ${h * 0.83} L${w * 0.76} ${h * 0.8} L${w * 0.9} ${h * 0.82} L${w} ${h * 0.8} V${h} Z" fill="${p.bg2}"/>
      <circle cx="${Math.round(w * 0.76)}" cy="${Math.round(h * 0.36)}" r="${Math.round(Math.min(w, h) * 0.14)}" fill="${p.accent}" fill-opacity="0.32"/>`;

    case 6: // Geometria sacra / rosácea & halos
      return `<defs>
        <radialGradient id="${id}b" cx="50%" cy="46%" r="72%"><stop offset="0%" stop-color="${p.bg3}"/><stop offset="55%" stop-color="${p.bg2}"/><stop offset="100%" stop-color="${p.bg1}"/></radialGradient>
      </defs>
      <rect width="${w}" height="${h}" fill="url(#${id}b)"/>
      <g transform="translate(${w / 2}, ${h / 2})" fill="none" stroke="${p.accent}" stroke-opacity="0.28">
        <circle r="${Math.min(w, h) * 0.16}" stroke-width="1.5"/>
        <circle r="${Math.min(w, h) * 0.28}" stroke-width="1.4" stroke-dasharray="6 6"/>
        <circle r="${Math.min(w, h) * 0.4}" stroke-width="1.8"/>
        <circle r="${Math.min(w, h) * 0.48}" stroke-width="1" stroke-opacity="0.18"/>
        <line x1="0" y1="${-Math.min(w, h) * 0.44}" x2="0" y2="${Math.min(w, h) * 0.44}" stroke-width="1.2"/>
        <line x1="${-Math.min(w, h) * 0.44}" y1="0" x2="${Math.min(w, h) * 0.44}" y2="0" stroke-width="1.2"/>
      </g>`;

    case 7: // Grade perspectiva conferência & prisma
      return `<defs>
        <linearGradient id="${id}b" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${p.bg1}"/><stop offset="55%" stop-color="${p.bg2}"/><stop offset="100%" stop-color="${p.bg3}"/></linearGradient>
        <filter id="${id}f"><feGaussianBlur stdDeviation="36"/></filter>
      </defs>
      <rect width="${w}" height="${h}" fill="url(#${id}b)"/>
      <circle cx="${w * 0.22}" cy="${h * 0.24}" r="${Math.min(w, h) * 0.26}" fill="${p.accent}" fill-opacity="0.26" filter="url(#${id}f)"/>
      <circle cx="${w * 0.8}" cy="${h * 0.72}" r="${Math.min(w, h) * 0.28}" fill="${p.accent2}" fill-opacity="0.24" filter="url(#${id}f)"/>
      <g stroke="${p.accent}" stroke-opacity="0.22" stroke-width="1.2">
        <line x1="0" y1="${h * 0.66}" x2="${w}" y2="${h * 0.66}"/>
        <line x1="0" y1="${h * 0.74}" x2="${w}" y2="${h * 0.74}"/>
        <line x1="0" y1="${h * 0.84}" x2="${w}" y2="${h * 0.84}"/>
        <line x1="${w / 2}" y1="${h * 0.56}" x2="${w * 0.05}" y2="${h}"/>
        <line x1="${w / 2}" y1="${h * 0.56}" x2="${w * 0.3}" y2="${h}"/>
        <line x1="${w / 2}" y1="${h * 0.56}" x2="${w * 0.5}" y2="${h}"/>
        <line x1="${w / 2}" y1="${h * 0.56}" x2="${w * 0.7}" y2="${h}"/>
        <line x1="${w / 2}" y1="${h * 0.56}" x2="${w * 0.95}" y2="${h}"/>
      </g>`;

    case 8: // Manchas orgânicas (blobs) & moldura fina
      return `<rect width="${w}" height="${h}" fill="${p.bg1}"/>
      <ellipse cx="${w * 0.14}" cy="${h * 0.16}" rx="${w * 0.34}" ry="${h * 0.24}" fill="${p.bg2}" fill-opacity="0.82" transform="rotate(-18 ${w * 0.14} ${h * 0.16})"/>
      <ellipse cx="${w * 0.86}" cy="${h * 0.86}" rx="${w * 0.38}" ry="${h * 0.26}" fill="${p.bg3}" fill-opacity="0.72" transform="rotate(22 ${w * 0.86} ${h * 0.86})"/>
      <rect x="${w * 0.06}" y="${h * 0.05}" width="${w * 0.88}" height="${h * 0.9}" rx="18" fill="none" stroke="${p.accent}" stroke-opacity="0.34" stroke-width="1.8"/>`;

    case 9: // Mármore / Veios minerais sutis
      return `<defs>
        <linearGradient id="${id}b" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${p.bg1}"/><stop offset="50%" stop-color="${p.bg2}"/><stop offset="100%" stop-color="${p.bg1}"/></linearGradient>
        <filter id="${id}f"><feGaussianBlur stdDeviation="2"/></filter>
      </defs>
      <rect width="${w}" height="${h}" fill="url(#${id}b)"/>
      <g fill="none" stroke="${p.accent}" stroke-linecap="round" filter="url(#${id}f)">
        <path d="M-20 ${h * 0.22} Q${w * 0.25} ${h * 0.3} ${w * 0.52} ${h * 0.18} T${w + 20} ${h * 0.32}" stroke-opacity="0.32" stroke-width="3"/>
        <path d="M-20 ${h * 0.58} Q${w * 0.3} ${h * 0.48} ${w * 0.6} ${h * 0.62} T${w + 20} ${h * 0.52}" stroke-opacity="0.24" stroke-width="2.2"/>
        <path d="M-20 ${h * 0.82} Q${w * 0.38} ${h * 0.72} ${w * 0.72} ${h * 0.86} T${w + 20} ${h * 0.76}" stroke-opacity="0.2" stroke-width="1.6"/>
        <path d="M${w * 0.12} -20 Q${w * 0.22} ${h * 0.45} ${w * 0.5} ${h * 0.52} T${w * 0.88} ${h + 20}" stroke="${p.bg3}" stroke-opacity="0.28" stroke-width="4"/>
      </g>`;

    case 10: // Faixas diagonais dinâmicas
      return `<defs>
        <linearGradient id="${id}b" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${p.bg1}"/><stop offset="100%" stop-color="${p.bg2}"/></linearGradient>
      </defs>
      <rect width="${w}" height="${h}" fill="url(#${id}b)"/>
      <polygon points="0,0 ${w * 0.55},0 ${w * 0.18},${h} 0,${h}" fill="${p.bg3}" fill-opacity="0.45"/>
      <polygon points="${w * 0.52},0 ${w * 0.66},0 ${w * 0.28},${h} ${w * 0.14},${h}" fill="${p.accent}" fill-opacity="0.18"/>
      <line x1="${w * 0.66}" y1="0" x2="${w * 0.28}" y2="${h}" stroke="${p.accent2}" stroke-opacity="0.42" stroke-width="2.5"/>`;

    default: // Card editorial & grade pontilhada
      return `<defs>
        <pattern id="${id}pt" width="44" height="44" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.4" fill="${p.accent}" fill-opacity="0.26"/>
        </pattern>
      </defs>
      <rect width="${w}" height="${h}" fill="${p.bg1}"/>
      <rect width="${w}" height="${h}" fill="url(#${id}pt)"/>
      <rect x="${w * 0.06}" y="${h * 0.06}" width="${w * 0.88}" height="${h * 0.88}" rx="28" fill="${p.bg2}" fill-opacity="0.32" stroke="${p.accent}" stroke-opacity="0.28" stroke-width="1.8"/>
      <circle cx="${w * 0.85}" cy="${h * 0.14}" r="${Math.min(w, h) * 0.16}" fill="${p.bg3}" fill-opacity="0.18"/>`;
  }
}

const ARCHETYPE_NAMES = [
  'Feixes de Palco',
  'Bokeh Suave',
  'Arco & Sombra',
  'Montanhas & Sol',
  'Ondas de Seda',
  'Papel Rasgado',
  'Halos Sacros',
  'Grade Prisma',
  'Formas Orgânicas',
  'Mármore & Veios',
  'Faixas Diagonais',
  'Grid Editorial',
];

// Choose 3 best archetypes per category so every category feels authentically curated
const CATEGORY_ARCHETYPES: Record<StudioAssetCategory, number[]> = {
  adoracao: [0, 1, 4],
  natureza: [3, 4, 1],
  editorial: [5, 8, 11],
  eventos: [7, 10, 1],
  sacro: [6, 2, 0],
  avisos: [11, 8, 10],
  texturas: [9, 5, 8],
  arquitetura: [2, 11, 9],
  biblia: [5, 6, 11],
};

const RATIOS_CYCLE: StudioAssetRatio[] = ['4:5', '9:16', '16:9', '1:1'];

export function buildGiantProceduralAssets(): StudioBackgroundAsset[] {
  const out: StudioBackgroundAsset[] = [];
  let seed = 1001;

  // 8 categories × 8 palettes × 3 archetypes = 192 unique scenes
  (Object.keys(CATEGORY_PALETTES) as StudioAssetCategory[]).forEach((cat) => {
    const palettes = CATEGORY_PALETTES[cat];
    const archetypes = CATEGORY_ARCHETYPES[cat];

    palettes.forEach((pal, pIdx) => {
      archetypes.forEach((archIdx, aIdx) => {
        const ratio = RATIOS_CYCLE[(pIdx + aIdx) % RATIOS_CYCLE.length];
        const id = `gen-${cat}-${pIdx}-${archIdx}`;
        const url = encodeSvg(ratio, renderArchetype(archIdx, ratio, pal, seed));
        seed += 17;

        out.push({
          id,
          mediaId: `asset:${id}`,
          name: `${ARCHETYPE_NAMES[archIdx]} · ${pal.name}`,
          category: cat,
          kind: 'illustration',
          ratio,
          tags: [
            ...pal.tags,
            ARCHETYPE_NAMES[archIdx].toLowerCase(),
            cat,
            ratio,
          ],
          recommendedScrim: pal.scrim,
          url,
        });
      });
    });
  });

  return out;
}
