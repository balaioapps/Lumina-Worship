import type {
  StudioBackground,
  StudioColorPalette,
  StudioOverlayEffectId,
  StudioTextureId,
} from '../types/studio';

// ─── 84+ Offline Gradient & 4-Point Mesh Background Presets ──────────────────

export type StudioBgCategory =
  | 'adoracao'
  | 'conferencia'
  | 'ouro'
  | 'solene'
  | 'minimal'
  | 'claro'
  | 'natureza'
  | 'festas';

export const STUDIO_BG_CATEGORY_LABELS: Record<StudioBgCategory, string> = {
  adoracao: 'Adoração & Culto',
  conferencia: 'Conferência & Jovens',
  ouro: 'Ouro & Glória',
  solene: 'Santa Ceia & Solene',
  minimal: 'Minimalista LED',
  claro: 'Editorial Claro',
  natureza: 'Aurora & Natureza',
  festas: 'Festas & Datas',
};

export interface StudioGradientPreset {
  id: string;
  name: string;
  category: StudioBgCategory;
  kind: 'gradient' | 'mesh';
  style: 'linear' | 'radial' | 'conic';
  angle: number;
  colors: [string, string, string?];
  meshColors?: [string, string, string, string];
  animated?: boolean;
  tags: string[];
}

export const STUDIO_GRADIENT_PRESETS: StudioGradientPreset[] = [
  // Adoração & Culto (12)
  { id: 'bg-celestial', name: 'Azul Celestial', category: 'adoracao', kind: 'gradient', style: 'linear', angle: 135, colors: ['#040917', '#0e2954', '#1d4ed8'], animated: true, tags: ['azul', 'noite', 'culto'] },
  { id: 'bg-trono-azul', name: 'Trono de Graça', category: 'adoracao', kind: 'mesh', style: 'linear', angle: 135, colors: ['#050b1c', '#1e3a8a', '#312e81'], meshColors: ['#0b132b', '#1d4ed8', '#4338ca', '#0f172a'], animated: true, tags: ['mesh', 'azul', 'indigo'] },
  { id: 'bg-noite-sagrada', name: 'Noite Sagrada', category: 'adoracao', kind: 'gradient', style: 'radial', angle: 135, colors: ['#1e1b4b', '#0f172a', '#020617'], animated: false, tags: ['indigo', 'profundo'] },
  { id: 'bg-adoracao-violeta', name: 'Adoração Violeta', category: 'adoracao', kind: 'mesh', style: 'linear', angle: 145, colors: ['#140826', '#4c1d95', '#7e22ce'], meshColors: ['#1e1036', '#6d28d9', '#a21caf', '#0f172a'], animated: true, tags: ['roxo', 'violeta', 'louvor'] },
  { id: 'bg-presenca-suave', name: 'Presença Suave', category: 'adoracao', kind: 'gradient', style: 'linear', angle: 150, colors: ['#071426', '#164e63', '#0e7490'], animated: true, tags: ['petroleo', 'ciano', 'paz'] },
  { id: 'bg-ceus-abertos', name: 'Céus Abertos', category: 'adoracao', kind: 'mesh', style: 'linear', angle: 130, colors: ['#0a192f', '#1d4ed8', '#38bdf8'], meshColors: ['#082f49', '#0284c7', '#6366f1', '#0f172a'], animated: true, tags: ['ceu', 'azul', 'claro'] },
  { id: 'bg-oracao-profunda', name: 'Oração Profunda', category: 'adoracao', kind: 'gradient', style: 'linear', angle: 165, colors: ['#090617', '#2e1065', '#4c1d95'], animated: false, tags: ['roxo', 'vigilia', 'oracao'] },
  { id: 'bg-rio-de-vida', name: 'Rio de Vida', category: 'adoracao', kind: 'gradient', style: 'linear', angle: 120, colors: ['#04151f', '#0f4c5c', '#2ec4b6'], animated: true, tags: ['agua', 'batismo', 'turquesa'] },
  { id: 'bg-luz-da-manha', name: 'Luz da Manhã', category: 'adoracao', kind: 'mesh', style: 'linear', angle: 135, colors: ['#1e1b4b', '#4338ca', '#f59e0b'], meshColors: ['#1e1b4b', '#3730a3', '#d97706', '#0f172a'], animated: true, tags: ['amanhecer', 'esperanca'] },
  { id: 'bg-indigo-vela', name: 'Índigo & Vela', category: 'adoracao', kind: 'gradient', style: 'radial', angle: 135, colors: ['#312e81', '#1e1b4b', '#09090b'], animated: false, tags: ['indigo', 'solene'] },
  { id: 'bg-horizonte-fe', name: 'Horizonte de Fé', category: 'adoracao', kind: 'gradient', style: 'linear', angle: 180, colors: ['#020617', '#172554', '#1e40af'], animated: false, tags: ['horizonte', 'azul'] },
  { id: 'bg-espirito-vento', name: 'Vento do Espírito', category: 'adoracao', kind: 'gradient', style: 'conic', angle: 45, colors: ['#0f172a', '#1d4ed8', '#0891b2'], animated: true, tags: ['conico', 'dinamico', 'azul'] },

  // Conferência & Jovens (12)
  { id: 'bg-neon-palco', name: 'Neon Palco', category: 'conferencia', kind: 'mesh', style: 'linear', angle: 135, colors: ['#09051a', '#7c3aed', '#ec4899'], meshColors: ['#0f0728', '#7c3aed', '#ec4899', '#06b6d4'], animated: true, tags: ['neon', 'jovens', 'conferencia'] },
  { id: 'bg-cyber-worship', name: 'Cyber Worship', category: 'conferencia', kind: 'mesh', style: 'linear', angle: 125, colors: ['#030712', '#2563eb', '#06b6d4'], meshColors: ['#020617', '#3b82f6', '#06b6d4', '#9333ea'], animated: true, tags: ['cyber', 'azul', 'roxo'] },
  { id: 'bg-fogo-avivamento', name: 'Fogo Avivamento', category: 'conferencia', kind: 'gradient', style: 'linear', angle: 135, colors: ['#1a0502', '#9a3412', '#f97316'], animated: true, tags: ['fogo', 'laranja', 'pentecostes'] },
  { id: 'bg-pulso-magenta', name: 'Pulso Magenta', category: 'conferencia', kind: 'gradient', style: 'linear', angle: 135, colors: ['#18051c', '#86198f', '#ec4899'], animated: true, tags: ['magenta', 'rosa', 'jovens'] },
  { id: 'bg-energia-lima', name: 'Energia Lima', category: 'conferencia', kind: 'mesh', style: 'linear', angle: 140, colors: ['#04140c', '#065f46', '#84cc16'], meshColors: ['#052e16', '#15803d', '#84cc16', '#0f172a'], animated: true, tags: ['verde', 'lima', 'acampamento'] },
  { id: 'bg-sunset-arena', name: 'Sunset Arena', category: 'conferencia', kind: 'mesh', style: 'linear', angle: 130, colors: ['#1f0812', '#be123c', '#f59e0b'], meshColors: ['#1c0a17', '#e11d48', '#f59e0b', '#4c1d95'], animated: true, tags: ['por-do-sol', 'congresso'] },
  { id: 'bg-eletrico-azul', name: 'Elétrico Azul', category: 'conferencia', kind: 'gradient', style: 'linear', angle: 115, colors: ['#020617', '#1d4ed8', '#22d3ee'], animated: true, tags: ['eletrico', 'ciano'] },
  { id: 'bg-lava-viva', name: 'Lava Viva', category: 'conferencia', kind: 'mesh', style: 'linear', angle: 145, colors: ['#180404', '#dc2626', '#fbbf24'], meshColors: ['#220404', '#dc2626', '#f97316', '#7c2d12'], animated: true, tags: ['vermelho', 'quente', 'fogo'] },
  { id: 'bg-prism-jovem', name: 'Prisma Jovem', category: 'conferencia', kind: 'gradient', style: 'conic', angle: 90, colors: ['#1e1b4b', '#db2777', '#0891b2'], animated: true, tags: ['prisma', 'colorido'] },
  { id: 'bg-ultravioleta', name: 'Ultravioleta', category: 'conferencia', kind: 'gradient', style: 'radial', angle: 135, colors: ['#6d28d9', '#2e1065', '#090514'], animated: false, tags: ['roxo', 'palco'] },
  { id: 'bg-instagram-vivo', name: 'Social Gradiente', category: 'conferencia', kind: 'gradient', style: 'linear', angle: 135, colors: ['#4c1d95', '#db2777', '#f59e0b'], animated: true, tags: ['instagram', 'social'] },
  { id: 'bg-turbo-ciano', name: 'Turbo Ciano', category: 'conferencia', kind: 'gradient', style: 'linear', angle: 160, colors: ['#042f2e', '#0d9488', '#38bdf8'], animated: true, tags: ['ciano', 'turquesa'] },

  // Ouro & Glória (10)
  { id: 'bg-gloria-dourada', name: 'Glória Dourada', category: 'ouro', kind: 'gradient', style: 'linear', angle: 135, colors: ['#120a02', '#452406', '#92400e'], animated: true, tags: ['ouro', 'gloria', 'culto'] },
  { id: 'bg-coroa-real', name: 'Coroa Real', category: 'ouro', kind: 'mesh', style: 'linear', angle: 135, colors: ['#140d03', '#78350f', '#d97706'], meshColors: ['#1c1104', '#92400e', '#f59e0b', '#0c0a09'], animated: true, tags: ['ouro', 'real', 'rei'] },
  { id: 'bg-ambar-sacro', name: 'Âmbar Sacro', category: 'ouro', kind: 'gradient', style: 'radial', angle: 135, colors: ['#78350f', '#291504', '#0c0702'], animated: false, tags: ['ambar', 'quente'] },
  { id: 'bg-ouro-noite', name: 'Ouro & Noite', category: 'ouro', kind: 'mesh', style: 'linear', angle: 135, colors: ['#09090b', '#1c1917', '#b45309'], meshColors: ['#09090b', '#292524', '#d97706', '#451a03'], animated: true, tags: ['preto', 'ouro', 'luxo'] },
  { id: 'bg-cobre-nobre', name: 'Cobre Nobre', category: 'ouro', kind: 'gradient', style: 'linear', angle: 145, colors: ['#170904', '#6c2a12', '#c2410c'], animated: false, tags: ['cobre', 'bronze'] },
  { id: 'bg-champagne-escuro', name: 'Champagne Escuro', category: 'ouro', kind: 'gradient', style: 'linear', angle: 130, colors: ['#1c1917', '#44403c', '#a16207'], animated: false, tags: ['champagne', 'casais'] },
  { id: 'bg-luz-shekinah', name: 'Luz Shekinah', category: 'ouro', kind: 'gradient', style: 'radial', angle: 135, colors: ['#b45309', '#451a03', '#0c0a09'], animated: true, tags: ['shekinah', 'ouro'] },
  { id: 'bg-trigo-colheita', name: 'Colheita Dourada', category: 'ouro', kind: 'gradient', style: 'linear', angle: 155, colors: ['#1a1305', '#713f12', '#ca8a04'], animated: false, tags: ['colheita', 'gratidao'] },
  { id: 'bg-bronze-veludo', name: 'Veludo Bronze', category: 'ouro', kind: 'mesh', style: 'linear', angle: 135, colors: ['#190e08', '#572710', '#a16207'], meshColors: ['#1c1008', '#7c2d12', '#ca8a04', '#18181b'], animated: true, tags: ['veludo', 'bronze'] },
  { id: 'bg-templo-ouro', name: 'Templo de Ouro', category: 'ouro', kind: 'gradient', style: 'conic', angle: 180, colors: ['#1c1104', '#92400e', '#451a03'], animated: true, tags: ['templo', 'dourado'] },

  // Santa Ceia & Solene (10)
  { id: 'bg-vinho-calvario', name: 'Vinho do Calvário', category: 'solene', kind: 'gradient', style: 'linear', angle: 145, colors: ['#140307', '#4c0519', '#881337'], animated: false, tags: ['vinho', 'santa-ceia', 'pascoa'] },
  { id: 'bg-carmesim-sacro', name: 'Carmesim Sacro', category: 'solene', kind: 'mesh', style: 'linear', angle: 135, colors: ['#180409', '#7f1d1d', '#9f1239'], meshColors: ['#1c0309', '#881337', '#b45309', '#09090b'], animated: true, tags: ['carmesim', 'cruz', 'ceia'] },
  { id: 'bg-sangue-graca', name: 'Graça & Aliança', category: 'solene', kind: 'gradient', style: 'radial', angle: 135, colors: ['#7f1d1d', '#2d060d', '#090305'], animated: false, tags: ['vermelho', 'escuro', 'solene'] },
  { id: 'bg-purpura-real', name: 'Púrpura Real', category: 'solene', kind: 'gradient', style: 'linear', angle: 150, colors: ['#14051a', '#3b0764', '#701a75'], animated: false, tags: ['purpura', 'quaresma', 'pascoa'] },
  { id: 'bg-bordo-ouro', name: 'Bordô & Ouro', category: 'solene', kind: 'mesh', style: 'linear', angle: 140, colors: ['#1a050b', '#6b1027', '#92400e'], meshColors: ['#24050e', '#881337', '#ca8a04', '#0c0a09'], animated: true, tags: ['bordo', 'ouro', 'ceia'] },
  { id: 'bg-getsemani', name: 'Getsêmani', category: 'solene', kind: 'gradient', style: 'linear', angle: 165, colors: ['#070b0d', '#1b2a2f', '#334155'], animated: false, tags: ['oliveira', 'oracao', 'jejum'] },
  { id: 'bg-veludo-vinho', name: 'Veludo Vinho', category: 'solene', kind: 'gradient', style: 'linear', angle: 120, colors: ['#22040c', '#581c37', '#31102f'], animated: false, tags: ['vinho', 'elegante'] },
  { id: 'bg-terracota-sagrada', name: 'Terracota Sagrada', category: 'solene', kind: 'gradient', style: 'linear', angle: 140, colors: ['#1c0c08', '#6b2717', '#9a3412'], animated: false, tags: ['terracota', 'terra'] },
  { id: 'bg-noite-silenciosa', name: 'Noite Silenciosa', category: 'solene', kind: 'gradient', style: 'radial', angle: 135, colors: ['#1e293b', '#0f172a', '#020617'], animated: false, tags: ['silencio', 'jejum'] },
  { id: 'bg-madeira-cruz', name: 'Madeira & Luz', category: 'solene', kind: 'gradient', style: 'linear', angle: 135, colors: ['#140d09', '#3e2723', '#5d4037'], animated: false, tags: ['madeira', 'cruz', 'marrom'] },

  // Minimalista LED (10)
  { id: 'bg-led-carbono', name: 'Carbono LED', category: 'minimal', kind: 'gradient', style: 'linear', angle: 145, colors: ['#05070a', '#111827', '#1f2937'], animated: false, tags: ['preto', 'led', 'minimal'] },
  { id: 'bg-obsidian', name: 'Obsidiana Pura', category: 'minimal', kind: 'gradient', style: 'radial', angle: 135, colors: ['#27272a', '#09090b', '#000000'], animated: false, tags: ['preto', 'telao', 'alto-contraste'] },
  { id: 'bg-ardosia-pro', name: 'Ardósia Pro', category: 'minimal', kind: 'gradient', style: 'linear', angle: 135, colors: ['#0b1120', '#1e293b', '#334155'], animated: false, tags: ['cinza', 'moderno'] },
  { id: 'bg-grafite-frio', name: 'Grafite Frio', category: 'minimal', kind: 'mesh', style: 'linear', angle: 135, colors: ['#090d16', '#1e293b', '#475569'], meshColors: ['#020617', '#1e293b', '#334155', '#0f172a'], animated: false, tags: ['grafite', 'limpo'] },
  { id: 'bg-chumbo-elegante', name: 'Chumbo Elegante', category: 'minimal', kind: 'gradient', style: 'linear', angle: 180, colors: ['#18181b', '#27272a', '#09090b'], animated: false, tags: ['chumbo', 'neutro'] },
  { id: 'bg-noite-titaneo', name: 'Titânio Escuro', category: 'minimal', kind: 'gradient', style: 'linear', angle: 120, colors: ['#0c0a09', '#292524', '#44403c'], animated: false, tags: ['titanio', 'quente'] },
  { id: 'bg-azul-noite-clean', name: 'Azul Meia-Noite', category: 'minimal', kind: 'gradient', style: 'linear', angle: 155, colors: ['#030712', '#0f172a', '#172554'], animated: false, tags: ['meia-noite', 'discreto'] },
  { id: 'bg-sombra-esmeralda', name: 'Sombra Esmeralda', category: 'minimal', kind: 'gradient', style: 'radial', angle: 135, colors: ['#064e3b', '#051914', '#020806'], animated: false, tags: ['verde', 'escuro', 'pix'] },
  { id: 'bg-mono-studio', name: 'Mono Estúdio', category: 'minimal', kind: 'gradient', style: 'linear', angle: 135, colors: ['#111111', '#262626', '#0a0a0a'], animated: false, tags: ['preto', 'branco'] },
  { id: 'bg-foco-central', name: 'Foco Central LED', category: 'minimal', kind: 'gradient', style: 'radial', angle: 135, colors: ['#334155', '#0f172a', '#020617'], animated: false, tags: ['foco', 'palco'] },

  // Editorial Claro (10)
  { id: 'bg-pergaminho', name: 'Pergaminho Suave', category: 'claro', kind: 'gradient', style: 'linear', angle: 145, colors: ['#faf7f2', '#f3ead8', '#e7d8be'], animated: false, tags: ['claro', 'papel', 'bege', 'versiculo'] },
  { id: 'bg-marfim-puro', name: 'Marfim Editorial', category: 'claro', kind: 'gradient', style: 'linear', angle: 135, colors: ['#ffffff', '#f8fafc', '#e2e8f0'], animated: false, tags: ['branco', 'limpo', 'claro'] },
  { id: 'bg-aurora-pastel', name: 'Manhã Pastel', category: 'claro', kind: 'mesh', style: 'linear', angle: 135, colors: ['#fff7ed', '#fce7f3', '#e0f2fe'], meshColors: ['#fffbeb', '#fbcfe8', '#bae6fd', '#f8fafc'], animated: true, tags: ['pastel', 'mulheres', 'claro'] },
  { id: 'bg-rosa-petala', name: 'Rosa Pétala', category: 'claro', kind: 'gradient', style: 'linear', angle: 135, colors: ['#fff1f2', '#ffe4e6', '#fecdd3'], animated: false, tags: ['rosa', 'mulheres', 'claro'] },
  { id: 'bg-ceu-claro', name: 'Céu de Domingo', category: 'claro', kind: 'gradient', style: 'linear', angle: 160, colors: ['#f0f9ff', '#e0f2fe', '#bae6fd'], animated: false, tags: ['azul', 'claro', 'batismo'] },
  { id: 'bg-salvia-suave', name: 'Sálvia & Paz', category: 'claro', kind: 'gradient', style: 'linear', angle: 140, colors: ['#f0fdf4', '#dcfce7', '#bbf7d0'], animated: false, tags: ['verde', 'salvia', 'claro'] },
  { id: 'bg-areia-quente', name: 'Areia & Sol', category: 'claro', kind: 'gradient', style: 'linear', angle: 135, colors: ['#fffbeb', '#fef3c7', '#fde68a'], animated: false, tags: ['areia', 'quente', 'claro'] },
  { id: 'bg-lavanda-clara', name: 'Lavanda Clara', category: 'claro', kind: 'gradient', style: 'linear', angle: 135, colors: ['#faf5ff', '#f3e8ff', '#e9d5ff'], animated: false, tags: ['lilas', 'claro', 'mulheres'] },
  { id: 'bg-creme-linho', name: 'Creme Linho', category: 'claro', kind: 'gradient', style: 'radial', angle: 135, colors: ['#fffdf9', '#f5f0e6', '#e6dcc8'], animated: false, tags: ['linho', 'editorial'] },
  { id: 'bg-pessego-suave', name: 'Pêssego Suave', category: 'claro', kind: 'mesh', style: 'linear', angle: 135, colors: ['#fff7ed', '#ffedd5', '#fed7aa'], meshColors: ['#fffbeb', '#fed7aa', '#fecdd3', '#ffffff'], animated: false, tags: ['pessego', 'boas-vindas'] },

  // Aurora & Natureza (10)
  { id: 'bg-aurora-esmeralda', name: 'Aurora Esmeralda', category: 'natureza', kind: 'mesh', style: 'linear', angle: 135, colors: ['#02130f', '#065f46', '#10b981'], meshColors: ['#022c22', '#059669', '#0ea5e9', '#041214'], animated: true, tags: ['aurora', 'verde', 'natureza'] },
  { id: 'bg-floresta-retiro', name: 'Floresta do Retiro', category: 'natureza', kind: 'gradient', style: 'linear', angle: 150, colors: ['#05140c', '#14532d', '#166534'], animated: false, tags: ['floresta', 'retiro', 'verde'] },
  { id: 'bg-oceano-profundo', name: 'Oceano Profundo', category: 'natureza', kind: 'gradient', style: 'linear', angle: 165, colors: ['#020c1b', '#0c4a6e', '#0284c7'], animated: true, tags: ['mar', 'oceano', 'azul'] },
  { id: 'bg-montanha-neblina', name: 'Montanha & Neblina', category: 'natureza', kind: 'gradient', style: 'linear', angle: 180, colors: ['#0f172a', '#334155', '#64748b'], animated: false, tags: ['montanha', 'retiro'] },
  { id: 'bg-deserto-crep', name: 'Crepúsculo no Deserto', category: 'natureza', kind: 'gradient', style: 'linear', angle: 170, colors: ['#1c1124', '#7c2d12', '#d97706'], animated: false, tags: ['deserto', 'por-do-sol'] },
  { id: 'bg-jardim-oliveira', name: 'Jardim das Oliveiras', category: 'natureza', kind: 'gradient', style: 'linear', angle: 135, colors: ['#11180b', '#365314', '#4d7c0f'], animated: false, tags: ['oliveira', 'verde'] },
  { id: 'bg-aurora-boreal', name: 'Aurora Boreal', category: 'natureza', kind: 'mesh', style: 'linear', angle: 135, colors: ['#030712', '#0d9488', '#6366f1'], meshColors: ['#04121d', '#14b8a6', '#4f46e5', '#064e3b'], animated: true, tags: ['aurora', 'ceu', 'noite'] },
  { id: 'bg-alvorada-rosa', name: 'Alvorada', category: 'natureza', kind: 'gradient', style: 'linear', angle: 180, colors: ['#1e1b4b', '#831843', '#fb923c'], animated: true, tags: ['alvorada', 'manha'] },
  { id: 'bg-laguna-turquesa', name: 'Águas Tranquilas', category: 'natureza', kind: 'gradient', style: 'linear', angle: 135, colors: ['#042f2e', '#0f766e', '#2dd4bf'], animated: true, tags: ['aguas', 'salmo23', 'paz'] },
  { id: 'bg-campo-dourado', name: 'Campo ao Entardecer', category: 'natureza', kind: 'gradient', style: 'linear', angle: 145, colors: ['#1a1608', '#5c4b14', '#a16207'], animated: false, tags: ['campo', 'quente'] },

  // Festas & Datas (10)
  { id: 'bg-natal-veludo', name: 'Natal Veludo', category: 'festas', kind: 'mesh', style: 'linear', angle: 135, colors: ['#1a0406', '#7f1d1d', '#14532d'], meshColors: ['#450a0a', '#991b1b', '#166534', '#92400e'], animated: true, tags: ['natal', 'cantata', 'vermelho', 'verde'] },
  { id: 'bg-natal-noite-estrela', name: 'Noite de Belém', category: 'festas', kind: 'mesh', style: 'linear', angle: 135, colors: ['#04091b', '#1e3a8a', '#b45309'], meshColors: ['#020617', '#1d4ed8', '#d97706', '#0f172a'], animated: true, tags: ['natal', 'estrela', 'azul', 'ouro'] },
  { id: 'bg-pascoa-ressurreicao', name: 'Manhã da Ressurreição', category: 'festas', kind: 'mesh', style: 'linear', angle: 140, colors: ['#1e1028', '#9f1239', '#f59e0b'], meshColors: ['#2e1065', '#be123c', '#fbbf24', '#1e1b4b'], animated: true, tags: ['pascoa', 'ressurreicao'] },
  { id: 'bg-ano-novo-ouro', name: 'Virada & Celebração', category: 'festas', kind: 'mesh', style: 'linear', angle: 135, colors: ['#09090b', '#78350f', '#fbbf24'], meshColors: ['#09090b', '#a16207', '#fde047', '#1e1b4b'], animated: true, tags: ['virada', 'ano-novo', 'festa'] },
  { id: 'bg-kids-arcoiris', name: 'Alegria Kids', category: 'festas', kind: 'mesh', style: 'linear', angle: 135, colors: ['#1e3a8a', '#0ea5e9', '#facc15'], meshColors: ['#2563eb', '#06b6d4', '#facc15', '#ec4899'], animated: true, tags: ['infantil', 'kids', 'colorido'] },
  { id: 'bg-casais-romance', name: 'Jantar de Casais', category: 'festas', kind: 'mesh', style: 'linear', angle: 140, colors: ['#1f0711', '#831843', '#be185d'], meshColors: ['#250614', '#9d174d', '#d97706', '#180510'], animated: true, tags: ['casais', 'amor', 'jantar'] },
  { id: 'bg-aniversario-igreja', name: 'Aniversário da Igreja', category: 'festas', kind: 'mesh', style: 'linear', angle: 135, colors: ['#0b1026', '#1d4ed8', '#f59e0b'], meshColors: ['#0f172a', '#2563eb', '#f59e0b', '#7c3aed'], animated: true, tags: ['aniversario', 'festa', 'jubileu'] },
  { id: 'bg-missoes-globo', name: 'Missões & Nações', category: 'festas', kind: 'gradient', style: 'linear', angle: 135, colors: ['#041526', '#0f4c81', '#0d9488'], animated: true, tags: ['missoes', 'mundo', 'evangelismo'] },
  { id: 'bg-familia-aconchego', name: 'Mês da Família', category: 'festas', kind: 'gradient', style: 'linear', angle: 140, colors: ['#1f120b', '#7c3a1d', '#d97706'], animated: false, tags: ['familia', 'lar', 'acolhedor'] },
  { id: 'bg-primavera-mulheres', name: 'Florescer (Mulheres)', category: 'festas', kind: 'mesh', style: 'linear', angle: 135, colors: ['#2c0b1e', '#9d174d', '#f472b6'], meshColors: ['#3b0724', '#be185d', '#fb923c', '#4c1d95'], animated: true, tags: ['mulheres', 'flores', 'cha'] },
];

// ─── 36 Crisp Inline SVG Patterns (100% Offline, Vector-Sharp at 4K) ──────────

export interface StudioPatternPreset {
  id: string;
  name: string;
  category: 'geometrico' | 'sacro' | 'editorial' | 'palco';
  tileSize: number;
  /** SVG inner markup using `currentColor` (replaced dynamically by patternColor) */
  svgBody: string;
}

export const STUDIO_PATTERNS: StudioPatternPreset[] = [
  { id: 'none', name: 'Sem padrão', category: 'geometrico', tileSize: 40, svgBody: '' },
  { id: 'pat-grid-fine', name: 'Grade Fina', category: 'geometrico', tileSize: 40, svgBody: '<path d="M40 0H0v40" fill="none" stroke="currentColor" stroke-width="1"/>' },
  { id: 'pat-grid-bold', name: 'Grade Arquitetura', category: 'geometrico', tileSize: 60, svgBody: '<path d="M60 0H0v60" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M30 0v60M0 30h60" fill="none" stroke="currentColor" stroke-width="0.5" opacity="0.45"/>' },
  { id: 'pat-dots', name: 'Pontos Minimal', category: 'geometrico', tileSize: 24, svgBody: '<circle cx="12" cy="12" r="1.8" fill="currentColor"/>' },
  { id: 'pat-dots-dense', name: 'Malha LED', category: 'palco', tileSize: 14, svgBody: '<circle cx="7" cy="7" r="1.4" fill="currentColor"/>' },
  { id: 'pat-halftone', name: 'Meio-Tom Pôster', category: 'palco', tileSize: 28, svgBody: '<circle cx="7" cy="7" r="2.6" fill="currentColor"/><circle cx="21" cy="21" r="1.6" fill="currentColor" opacity="0.6"/>' },
  { id: 'pat-diag-lines', name: 'Diagonais Finas', category: 'geometrico', tileSize: 20, svgBody: '<path d="M-5 5l10-10M0 20L20 0M15 25l10-10" stroke="currentColor" stroke-width="1"/>' },
  { id: 'pat-diag-wide', name: 'Faixas Diagonais', category: 'palco', tileSize: 36, svgBody: '<path d="M-9 9l18-18M0 36L36 0M27 45l18-18" stroke="currentColor" stroke-width="3" opacity="0.7"/>' },
  { id: 'pat-crosshatch', name: 'Trama Cruzada', category: 'editorial', tileSize: 28, svgBody: '<path d="M0 0l28 28M28 0L0 28" stroke="currentColor" stroke-width="0.9"/>' },
  { id: 'pat-chevron', name: 'Chevron', category: 'geometrico', tileSize: 40, svgBody: '<path d="M0 20l20-16 20 16M0 40l20-16 20 16" fill="none" stroke="currentColor" stroke-width="1.3"/>' },
  { id: 'pat-waves', name: 'Ondas Suaves', category: 'editorial', tileSize: 48, svgBody: '<path d="M0 24c12-10 12-10 24 0s12 10 24 0" fill="none" stroke="currentColor" stroke-width="1.2"/>' },
  { id: 'pat-topo', name: 'Linhas Topográficas', category: 'editorial', tileSize: 64, svgBody: '<path d="M0 16c16-8 24 8 40 0s16-8 24 0M0 40c14 10 28-10 44 0s12 8 20 0M0 58c20-6 30 6 64-2" fill="none" stroke="currentColor" stroke-width="1"/>' },
  { id: 'pat-hex', name: 'Hexágonos', category: 'geometrico', tileSize: 48, svgBody: '<polygon points="24,2 44,13 44,35 24,46 4,35 4,13" fill="none" stroke="currentColor" stroke-width="1.1"/>' },
  { id: 'pat-diamonds', name: 'Losangos', category: 'geometrico', tileSize: 36, svgBody: '<polygon points="18,2 34,18 18,34 2,18" fill="none" stroke="currentColor" stroke-width="1.1"/>' },
  { id: 'pat-diamond-fill', name: 'Mosaico Losango', category: 'editorial', tileSize: 32, svgBody: '<polygon points="16,4 28,16 16,28 4,16" fill="currentColor" opacity="0.28"/><polygon points="16,4 28,16 16,28 4,16" fill="none" stroke="currentColor" stroke-width="0.9"/>' },
  { id: 'pat-plus', name: 'Sinais de Mais', category: 'geometrico', tileSize: 32, svgBody: '<path d="M16 10v12M10 16h12" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>' },
  { id: 'pat-cross-subtle', name: 'Cruz Sutil', category: 'sacro', tileSize: 48, svgBody: '<path d="M24 10v28M15 19h18" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>' },
  { id: 'pat-cross-lattice', name: 'Treliça Sacra', category: 'sacro', tileSize: 56, svgBody: '<path d="M28 8v40M16 20h24" stroke="currentColor" stroke-width="1.2"/><circle cx="28" cy="20" r="12" fill="none" stroke="currentColor" stroke-width="0.7" opacity="0.5"/>' },
  { id: 'pat-cathedral-arch', name: 'Arcos de Catedral', category: 'sacro', tileSize: 56, svgBody: '<path d="M4 56V26C4 12 28 4 28 4s24 8 24 22v30" fill="none" stroke="currentColor" stroke-width="1.2"/>' },
  { id: 'pat-stained-glass', name: 'Vitral Geométrico', category: 'sacro', tileSize: 60, svgBody: '<path d="M0 0l60 60M60 0L0 60M30 0v60M0 30h60" stroke="currentColor" stroke-width="0.8"/><circle cx="30" cy="30" r="14" fill="none" stroke="currentColor" stroke-width="1.1"/>' },
  { id: 'pat-sacred-quatrefoil', name: 'Quatrefoil Sacro', category: 'sacro', tileSize: 52, svgBody: '<circle cx="26" cy="14" r="9" fill="none" stroke="currentColor" stroke-width="1"/><circle cx="26" cy="38" r="9" fill="none" stroke="currentColor" stroke-width="1"/><circle cx="14" cy="26" r="9" fill="none" stroke="currentColor" stroke-width="1"/><circle cx="38" cy="26" r="9" fill="none" stroke="currentColor" stroke-width="1"/>' },
  { id: 'pat-stars', name: 'Estrelas de Belém', category: 'sacro', tileSize: 56, svgBody: '<path d="M28 10l3 15 15 3-15 3-3 15-3-15-15-3 15-3z" fill="currentColor" opacity="0.65"/>' },
  { id: 'pat-constellation', name: 'Constelação', category: 'sacro', tileSize: 72, svgBody: '<circle cx="12" cy="16" r="1.8" fill="currentColor"/><circle cx="52" cy="24" r="1.5" fill="currentColor"/><circle cx="32" cy="56" r="2" fill="currentColor"/><path d="M12 16L52 24L32 56Z" fill="none" stroke="currentColor" stroke-width="0.6" opacity="0.5"/>' },
  { id: 'pat-sunburst', name: 'Raios Solares', category: 'sacro', tileSize: 64, svgBody: '<circle cx="32" cy="32" r="5" fill="none" stroke="currentColor" stroke-width="1"/><path d="M32 6v14M32 44v14M6 32h14M44 32h14M14 14l9 9M41 41l9 9M50 14l-9 9M23 41l-9 9" stroke="currentColor" stroke-width="1"/>' },
  { id: 'pat-circles-overlap', name: 'Círculos Entrelaçados', category: 'editorial', tileSize: 48, svgBody: '<circle cx="24" cy="24" r="22" fill="none" stroke="currentColor" stroke-width="0.9"/>' },
  { id: 'pat-scales', name: 'Escamas Art Déco', category: 'editorial', tileSize: 44, svgBody: '<path d="M0 44a22 22 0 0 1 44 0M-22 22a22 22 0 0 1 44 0M22 22a22 22 0 0 1 44 0" fill="none" stroke="currentColor" stroke-width="1.1"/>' },
  { id: 'pat-artdeco-fan', name: 'Leques Dourados', category: 'editorial', tileSize: 56, svgBody: '<path d="M0 56a28 28 0 0 1 56 0M8 56a20 20 0 0 1 40 0M16 56a12 12 0 0 1 24 0M28 28v28" fill="none" stroke="currentColor" stroke-width="1"/>' },
  { id: 'pat-triangles', name: 'Triângulos', category: 'geometrico', tileSize: 40, svgBody: '<polygon points="20,4 38,36 2,36" fill="none" stroke="currentColor" stroke-width="1.1"/>' },
  { id: 'pat-bricks', name: 'Tijolos Modernos', category: 'geometrico', tileSize: 48, svgBody: '<path d="M0 12h48M0 36h48M24 0v12M0 12v24M48 12v24M24 36v12" fill="none" stroke="currentColor" stroke-width="1"/>' },
  { id: 'pat-stripes-v', name: 'Listras Verticais', category: 'palco', tileSize: 20, svgBody: '<line x1="10" y1="0" x2="10" y2="20" stroke="currentColor" stroke-width="1.2"/>' },
  { id: 'pat-stripes-h', name: 'Linhas Horizontais', category: 'palco', tileSize: 16, svgBody: '<line x1="0" y1="8" x2="16" y2="8" stroke="currentColor" stroke-width="1"/>' },
  { id: 'pat-checker', name: 'Xadrez Suave', category: 'palco', tileSize: 32, svgBody: '<rect x="0" y="0" width="16" height="16" fill="currentColor" opacity="0.28"/><rect x="16" y="16" width="16" height="16" fill="currentColor" opacity="0.28"/>' },
  { id: 'pat-zigzag', name: 'Zigue-Zague Palco', category: 'palco', tileSize: 36, svgBody: '<polyline points="0,24 9,12 18,24 27,12 36,24" fill="none" stroke="currentColor" stroke-width="1.4"/>' },
  { id: 'pat-brackets', name: 'Cantoneiras Tech', category: 'palco', tileSize: 44, svgBody: '<path d="M6 14V6h8M38 14V6h-8M6 30v8h8M38 30v8h-8" fill="none" stroke="currentColor" stroke-width="1.2"/>' },
  { id: 'pat-circuit', name: 'Circuito LED', category: 'palco', tileSize: 56, svgBody: '<path d="M0 28h18l8-10h14l8 10h8M28 0v12M28 44v12" fill="none" stroke="currentColor" stroke-width="1"/><circle cx="18" cy="28" r="2.2" fill="currentColor"/><circle cx="40" cy="18" r="2.2" fill="currentColor"/>' },
  { id: 'pat-leaves', name: 'Folhas & Paz', category: 'editorial', tileSize: 56, svgBody: '<path d="M14 42C14 24 28 14 42 14c0 14-10 28-28 28z" fill="none" stroke="currentColor" stroke-width="1.1"/><path d="M14 42L42 14" stroke="currentColor" stroke-width="0.8"/>' },
];

export function buildPatternDataUri(patternId: string | undefined, color = '#ffffff'): { uri: string; tileSize: number } | null {
  if (!patternId || patternId === 'none') return null;
  const preset = STUDIO_PATTERNS.find((p) => p.id === patternId);
  if (!preset || !preset.svgBody) return null;
  const body = preset.svgBody.replace(/currentColor/g, color);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${preset.tileSize}" height="${preset.tileSize}" viewBox="0 0 ${preset.tileSize} ${preset.tileSize}">${body}</svg>`;
  return {
    uri: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`,
    tileSize: preset.tileSize,
  };
}

// ─── 16 Animated Atmosphere / Light / Particle Overlays ──────────────────────

export interface StudioOverlayEffectMeta {
  id: StudioOverlayEffectId;
  name: string;
  description: string;
  defaultColor: string;
}

export const STUDIO_OVERLAY_EFFECTS: StudioOverlayEffectMeta[] = [
  { id: 'none', name: 'Nenhum', description: 'Fundo limpo sem sobreposição', defaultColor: '#ffffff' },
  { id: 'gold-dust', name: 'Poeira Dourada', description: 'Partículas luminosas flutuando', defaultColor: '#fbbf24' },
  { id: 'bokeh-soft', name: 'Bokeh Suave', description: 'Esferas desfocadas de palco', defaultColor: '#fde68a' },
  { id: 'top-rays', name: 'Raios do Topo', description: 'Feixes celestiais descendo', defaultColor: '#fef3c7' },
  { id: 'side-beam', name: 'Feixe Lateral', description: 'Luz diagonal cinematográfica', defaultColor: '#60a5fa' },
  { id: 'center-halo', name: 'Halo Central', description: 'Brilho radial atrás do título', defaultColor: '#f59e0b' },
  { id: 'bottom-stage-glow', name: 'Brilho de Palco', description: 'Uplight suave na base', defaultColor: '#3b82f6' },
  { id: 'twinkling-stars', name: 'Estrelas Cintilantes', description: 'Céu estrelado suave', defaultColor: '#ffffff' },
  { id: 'embers', name: 'Brasas & Fogo', description: 'Faíscas subindo devagar', defaultColor: '#fb923c' },
  { id: 'snow-petals', name: 'Neve / Pétalas', description: 'Flocos descendo em paz', defaultColor: '#ffffff' },
  { id: 'aurora-veil', name: 'Véu de Aurora', description: 'Faixa translúcida ondulante', defaultColor: '#34d399' },
  { id: 'floating-orbs', name: 'Orbes Luminosos', description: 'Esferas etéreas lentas', defaultColor: '#a78bfa' },
  { id: 'lens-flares', name: 'Flares Laterais', description: 'Brilho anamórfico de lente', defaultColor: '#38bdf8' },
  { id: 'prism-leak', name: 'Vazamento de Luz', description: 'Light leak quente de cinema', defaultColor: '#f43f5e' },
  { id: 'sacred-glory', name: 'Glória Radial', description: 'Raios sutis ao redor do centro', defaultColor: '#fde047' },
  { id: 'spotlight-duo', name: 'Refletores Duplos', description: 'Dois feixes cruzados de palco', defaultColor: '#60a5fa' },
];

export type StudioFrontEffectId = NonNullable<StudioBackground['frontEffect']>;

export interface StudioFrontEffectMeta {
  id: StudioFrontEffectId;
  name: string;
  description: string;
  defaultColor: string;
}

export const STUDIO_FRONT_EFFECTS: StudioFrontEffectMeta[] = [
  { id: 'none', name: 'Nenhum', description: 'Sem atmosfera frontal', defaultColor: '#ffffff' },
  { id: 'stage-smoke', name: 'Fumaça de Palco', description: 'Névoa iluminada na base sobre retratos', defaultColor: '#e2e8f0' },
  { id: 'embers', name: 'Brasas Frontais', description: 'Faíscas quentes passando à frente', defaultColor: '#fb923c' },
  { id: 'gold-dust', name: 'Poeira Dourada', description: 'Partículas de glória à frente', defaultColor: '#fbbf24' },
  { id: 'twinkling-stars', name: 'Estrelas Cintilantes', description: 'Brilhos pontuais sobre a arte', defaultColor: '#bae6fd' },
  { id: 'lens-flares', name: 'Flare Frontal', description: 'Clarão óptico à frente das fotos', defaultColor: '#38bdf8' },
];

// ─── 10 Surface Textures (Procedural 100% Offline) ───────────────────────────

export interface StudioTextureMeta {
  id: StudioTextureId;
  name: string;
}

export const STUDIO_TEXTURES: StudioTextureMeta[] = [
  { id: 'none', name: 'Sem textura' },
  { id: 'film-grain', name: 'Grão de Cinema' },
  { id: 'editorial-paper', name: 'Papel Editorial' },
  { id: 'linen', name: 'Linho Fino' },
  { id: 'concrete', name: 'Concreto Suave' },
  { id: 'analog-noise', name: 'Ruído Analógico' },
  { id: 'led-scanline', name: 'Scanline LED' },
  { id: 'dot-mesh', name: 'Tela Pontilhada' },
  { id: 'brushed-metal', name: 'Metal Escovado' },
  { id: 'canvas-weave', name: 'Tela de Pintura' },
];

// ─── 64 Harmonic One-Click Color Palettes ────────────────────────────────────

export const STUDIO_COLOR_PALETTES_PRO: StudioColorPalette[] = [
  // Adoração & Culto (10)
  { id: 'noite-azul', name: 'Azul Celestial', category: 'adoracao', accent: '#60a5fa', gradient: ['#050b18', '#0d2552', '#173e82'], text: '#f8fafc', muted: '#cbd5e1', themeId: 'cmg-cruz-azul-celestial' },
  { id: 'pal-trono-indigo', name: 'Trono Índigo', category: 'adoracao', accent: '#818cf8', gradient: ['#09071a', '#1e1b4b', '#3730a3'], text: '#f8fafc', muted: '#c7d2fe', themeId: 'cmg-cruz-azul-celestial' },
  { id: 'pal-louvor-violeta', name: 'Louvor Violeta', category: 'adoracao', accent: '#c084fc', gradient: ['#110622', '#3b0764', '#6b21a8'], text: '#faf5ff', muted: '#e9d5ff', themeId: 'cmg-cruz-azul-celestial' },
  { id: 'pal-ceu-aberto', name: 'Céu Aberto', category: 'adoracao', accent: '#38bdf8', gradient: ['#041325', '#0c4a6e', '#0369a1'], text: '#f0f9ff', muted: '#bae6fd', themeId: 'cmg-cruz-azul-celestial' },
  { id: 'pal-rio-vivo', name: 'Rio de Vida', category: 'adoracao', accent: '#2dd4bf', gradient: ['#031518', '#115e59', '#0f766e'], text: '#f0fdfa', muted: '#99f6e4', themeId: 'aurora-esmeralda' },
  { id: 'pal-safira-real', name: 'Safira Real', category: 'adoracao', accent: '#93c5fd', gradient: ['#030816', '#172554', '#1e40af'], text: '#eff6ff', muted: '#bfdbfe', themeId: 'cmg-cruz-azul-celestial' },
  { id: 'pal-oracao-serena', name: 'Oração Serena', category: 'adoracao', accent: '#a5b4fc', gradient: ['#0b0f1e', '#1e293b', '#312e81'], text: '#f8fafc', muted: '#cbd5e1', themeId: 'cmg-cruz-azul-celestial' },
  { id: 'pal-presenca-petroleo', name: 'Petróleo & Luz', category: 'adoracao', accent: '#22d3ee', gradient: ['#05131a', '#164e63', '#0e7490'], text: '#ecfeff', muted: '#a5f3fc', themeId: 'aurora-esmeralda' },
  { id: 'pal-alvorada-azul', name: 'Alvorada', category: 'adoracao', accent: '#fbbf24', gradient: ['#0f172a', '#1e3a8a', '#b45309'], text: '#fffbeb', muted: '#fde68a', themeId: 'cmg-cruz-gloria-dourada' },
  { id: 'pal-noite-graca', name: 'Noite de Graça', category: 'adoracao', accent: '#f0abfc', gradient: ['#13061f', '#4a044e', '#701a75'], text: '#fdf4ff', muted: '#f5d0fe', themeId: 'cmg-cruz-azul-celestial' },

  // Ouro & Glória (8)
  { id: 'ouro-gloria', name: 'Ouro & Âmbar', category: 'ouro', accent: '#fbbf24', gradient: ['#120a03', '#3b2106', '#6b3b09'], text: '#fffbeb', muted: '#fde68a', themeId: 'cmg-cruz-gloria-dourada' },
  { id: 'pal-coroa-dourada', name: 'Coroa Dourada', category: 'ouro', accent: '#facc15', gradient: ['#0f0a02', '#422006', '#854d0e'], text: '#fefce8', muted: '#fef08a', themeId: 'cmg-cruz-gloria-dourada' },
  { id: 'pal-ouro-preto', name: 'Ouro & Ônix', category: 'ouro', accent: '#eab308', gradient: ['#09090b', '#1c1917', '#713f12'], text: '#fefce8', muted: '#fde047', themeId: 'cmg-cruz-gloria-dourada' },
  { id: 'pal-champagne', name: 'Champagne Nobre', category: 'ouro', accent: '#fde68a', gradient: ['#1c1917', '#44403c', '#78350f'], text: '#fffbeb', muted: '#e7e5e4', themeId: 'cmg-cruz-gloria-dourada' },
  { id: 'pal-cobre-quente', name: 'Cobre Real', category: 'ouro', accent: '#fb923c', gradient: ['#190a04', '#6c2a12', '#9a3412'], text: '#fff7ed', muted: '#fed7aa', themeId: 'cmg-fogo-espirito' },
  { id: 'pal-mel-colheita', name: 'Colheita & Mel', category: 'ouro', accent: '#f59e0b', gradient: ['#181004', '#5c3409', '#b45309'], text: '#fffbeb', muted: '#fcd34d', themeId: 'cmg-cruz-gloria-dourada' },
  { id: 'pal-bronze-antigo', name: 'Bronze Antigo', category: 'ouro', accent: '#d6a46c', gradient: ['#140d07', '#3b2615', '#6b4226'], text: '#fef3c7', muted: '#e7d5be', themeId: 'cmg-cruz-gloria-dourada' },
  { id: 'pal-ouro-royal-blue', name: 'Azul & Ouro Real', category: 'ouro', accent: '#fbbf24', gradient: ['#060d24', '#172554', '#78350f'], text: '#fffbeb', muted: '#dbeafe', themeId: 'cmg-cruz-azul-celestial' },

  // Conferência & Jovens (10)
  { id: 'fogo-vivo', name: 'Fogo & Cobre', category: 'conferencia', accent: '#fb923c', gradient: ['#140602', '#521a06', '#9a3412'], text: '#fff7ed', muted: '#fed7aa', themeId: 'cmg-fogo-espirito' },
  { id: 'pal-neon-cyber', name: 'Cyber Neon', category: 'conferencia', accent: '#22d3ee', gradient: ['#050517', '#1e1b4b', '#0e7490'], text: '#f0f9ff', muted: '#a5f3fc', themeId: 'cmg-cruz-azul-celestial' },
  { id: 'pal-pulso-rosa', name: 'Pulso Magenta', category: 'conferencia', accent: '#f472b6', gradient: ['#18041c', '#701a75', '#be185d'], text: '#fdf2f8', muted: '#fbcfe8', themeId: 'cmg-cruz-calvario' },
  { id: 'pal-jovem-roxo-ciano', name: 'Roxo & Ciano', category: 'conferencia', accent: '#38bdf8', gradient: ['#0e0724', '#5b21b6', '#0284c7'], text: '#f8fafc', muted: '#bae6fd', themeId: 'cmg-cruz-azul-celestial' },
  { id: 'pal-acamp-lima', name: 'Acampamento Lima', category: 'conferencia', accent: '#a3e635', gradient: ['#06170b', '#14532d', '#3f6212'], text: '#f7fee7', muted: '#d9f99d', themeId: 'aurora-esmeralda' },
  { id: 'pal-lava-pentecostes', name: 'Chama Pentecostes', category: 'conferencia', accent: '#f97316', gradient: ['#1a0404', '#991b1b', '#ea580c'], text: '#fff7ed', muted: '#fecaca', themeId: 'cmg-fogo-espirito' },
  { id: 'pal-social-ig', name: 'Instagram Vibe', category: 'conferencia', accent: '#fb7185', gradient: ['#2e1065', '#be185d', '#d97706'], text: '#fff1f2', muted: '#fde68a', themeId: 'cmg-cruz-calvario' },
  { id: 'pal-arena-amarelo', name: 'Arena Amarelo', category: 'conferencia', accent: '#facc15', gradient: ['#09090b', '#18181b', '#27272a'], text: '#fefce8', muted: '#e4e4e7', themeId: 'cmg-cruz-minimal-led' },
  { id: 'pal-eletrico-azul', name: 'Elétrico Azul', category: 'conferencia', accent: '#60a5fa', gradient: ['#020617', '#1d4ed8', '#2563eb'], text: '#ffffff', muted: '#bfdbfe', themeId: 'cmg-cruz-azul-celestial' },
  { id: 'pal-coral-vivo', name: 'Coral Vivo', category: 'conferencia', accent: '#fb7185', gradient: ['#1f0910', '#9f1239', '#ea580c'], text: '#fff1f2', muted: '#fecdd3', themeId: 'cmg-fogo-espirito' },

  // Santa Ceia & Solene (8)
  { id: 'carmesim', name: 'Vinho & Luz', category: 'solene', accent: '#fb7185', gradient: ['#140307', '#4c0d1f', '#7f1d35'], text: '#fff1f2', muted: '#fecdd3', themeId: 'cmg-cruz-calvario' },
  { id: 'pal-ceia-ouro', name: 'Ceia & Ouro', category: 'solene', accent: '#fbbf24', gradient: ['#1a0409', '#5e0b1d', '#78350f'], text: '#fffbeb', muted: '#fecdd3', themeId: 'cmg-cruz-calvario' },
  { id: 'pal-purpura-cruz', name: 'Púrpura da Cruz', category: 'solene', accent: '#d8b4fe', gradient: ['#12051b', '#3b0764', '#581c87'], text: '#faf5ff', muted: '#e9d5ff', themeId: 'cmg-cruz-calvario' },
  { id: 'pal-rubi-profundo', name: 'Rubi Profundo', category: 'solene', accent: '#fda4af', gradient: ['#190306', '#6b0f1a', '#991b1b'], text: '#fff1f2', muted: '#fecaca', themeId: 'cmg-cruz-calvario' },
  { id: 'pal-madeira-cruz', name: 'Madeira & Esperança', category: 'solene', accent: '#f59e0b', gradient: ['#140d09', '#3e2723', '#5d4037'], text: '#fef3c7', muted: '#d7ccc8', themeId: 'cmg-cruz-gloria-dourada' },
  { id: 'pal-jejum-cinza', name: 'Jejum & Silêncio', category: 'solene', accent: '#cbd5e1', gradient: ['#090d14', '#1e293b', '#334155'], text: '#f8fafc', muted: '#94a3b8', themeId: 'cmg-cruz-minimal-led' },
  { id: 'pal-terracota', name: 'Terracota', category: 'solene', accent: '#fdba74', gradient: ['#1c0b07', '#6c2718', '#9a3412'], text: '#fff7ed', muted: '#fed7aa', themeId: 'cmg-fogo-espirito' },
  { id: 'pal-bordo-veludo', name: 'Bordô Veludo', category: 'solene', accent: '#f9a8d4', gradient: ['#1b0510', '#500724', '#831843'], text: '#fdf2f8', muted: '#fbcfe8', themeId: 'cmg-cruz-calvario' },

  // Minimalista LED (8)
  { id: 'ardosia-led', name: 'Minimal LED', category: 'minimal', accent: '#e2e8f0', gradient: ['#070a0f', '#141c28', '#243244'], text: '#f8fafc', muted: '#cbd5e1', themeId: 'cmg-cruz-minimal-led' },
  { id: 'pal-preto-puro', name: 'Preto Puro LED', category: 'minimal', accent: '#ffffff', gradient: ['#000000', '#0a0a0a', '#171717'], text: '#ffffff', muted: '#a1a1aa', themeId: 'cmg-cruz-minimal-led' },
  { id: 'pal-carbono-azul', name: 'Carbono & Azul', category: 'minimal', accent: '#3b82f6', gradient: ['#05070b', '#111827', '#1e293b'], text: '#f8fafc', muted: '#94a3b8', themeId: 'cmg-cruz-minimal-led' },
  { id: 'pal-carbono-verde', name: 'Carbono & PIX', category: 'minimal', accent: '#10b981', gradient: ['#050908', '#111c19', '#1c2b27'], text: '#ecfdf5', muted: '#a7f3d0', themeId: 'cmg-cruz-minimal-led' },
  { id: 'pal-titanio', name: 'Titânio Quente', category: 'minimal', accent: '#e7e5e4', gradient: ['#0c0a09', '#1c1917', '#292524'], text: '#fafaf9', muted: '#a8a29e', themeId: 'cmg-cruz-minimal-led' },
  { id: 'pal-grafite-ouro', name: 'Grafite & Ouro', category: 'minimal', accent: '#fbbf24', gradient: ['#09090b', '#18181b', '#27272a'], text: '#fafafa', muted: '#d4d4d8', themeId: 'cmg-cruz-minimal-led' },
  { id: 'pal-grafite-vermelho', name: 'Grafite & Ao Vivo', category: 'minimal', accent: '#ef4444', gradient: ['#09090b', '#18181b', '#27272a'], text: '#ffffff', muted: '#d4d4d8', themeId: 'cmg-cruz-minimal-led' },
  { id: 'pal-noite-prata', name: 'Prata & Noite', category: 'minimal', accent: '#94a3b8', gradient: ['#020617', '#0f172a', '#1e293b'], text: '#f8fafc', muted: '#cbd5e1', themeId: 'cmg-cruz-minimal-led' },

  // Editorial Claro (8)
  { id: 'pal-pergaminho', name: 'Pergaminho', category: 'claro', accent: '#92400e', gradient: ['#faf7f2', '#f3ead8', '#e7d8be'], text: '#1c1917', muted: '#57534e', themeId: 'cmg-cruz-gloria-dourada' },
  { id: 'pal-marfim-limpo', name: 'Marfim Limpo', category: 'claro', accent: '#1d4ed8', gradient: ['#ffffff', '#f8fafc', '#e2e8f0'], text: '#0f172a', muted: '#475569', themeId: 'cmg-cruz-minimal-led' },
  { id: 'pal-rosa-cha', name: 'Chá de Mulheres', category: 'claro', accent: '#be185d', gradient: ['#fff1f2', '#ffe4e6', '#fecdd3'], text: '#4c0519', muted: '#881337', themeId: 'cmg-cruz-calvario' },
  { id: 'pal-salvia-clara', name: 'Sálvia & Paz', category: 'claro', accent: '#15803d', gradient: ['#f0fdf4', '#dcfce7', '#bbf7d0'], text: '#052e16', muted: '#166534', themeId: 'aurora-esmeralda' },
  { id: 'pal-ceu-claro', name: 'Manhã de Paz', category: 'claro', accent: '#0369a1', gradient: ['#f0f9ff', '#e0f2fe', '#bae6fd'], text: '#0c4a6e', muted: '#075985', themeId: 'cmg-cruz-azul-celestial' },
  { id: 'pal-lavanda-suave', name: 'Lavanda Editorial', category: 'claro', accent: '#7e22ce', gradient: ['#faf5ff', '#f3e8ff', '#e9d5ff'], text: '#3b0764', muted: '#6b21a8', themeId: 'cmg-cruz-azul-celestial' },
  { id: 'pal-areia-sol', name: 'Areia & Sol', category: 'claro', accent: '#b45309', gradient: ['#fffbeb', '#fef3c7', '#fde68a'], text: '#451a03', muted: '#78350f', themeId: 'cmg-cruz-gloria-dourada' },
  { id: 'pal-creme-oliva', name: 'Creme & Oliva', category: 'claro', accent: '#4d7c0f', gradient: ['#fefce8', '#f5f5dc', '#e5e7c8'], text: '#1a2e05', muted: '#3f6212', themeId: 'aurora-esmeralda' },

  // Aurora & Natureza (6)
  { id: 'esmeralda', name: 'Esmeralda', category: 'natureza', accent: '#34d399', gradient: ['#03110d', '#063729', '#0a5a42'], text: '#ecfdf5', muted: '#a7f3d0', themeId: 'aurora-esmeralda' },
  { id: 'pal-floresta', name: 'Floresta Retiro', category: 'natureza', accent: '#4ade80', gradient: ['#05150c', '#14532d', '#166534'], text: '#f0fdf4', muted: '#bbf7d0', themeId: 'aurora-esmeralda' },
  { id: 'pal-oceano', name: 'Águas Profundas', category: 'natureza', accent: '#38bdf8', gradient: ['#031020', '#0c4a6e', '#0369a1'], text: '#f0f9ff', muted: '#bae6fd', themeId: 'cmg-cruz-azul-celestial' },
  { id: 'pal-oliveira', name: 'Monte das Oliveiras', category: 'natureza', accent: '#a3e635', gradient: ['#0f1708', '#365314', '#4d7c0f'], text: '#f7fee7', muted: '#d9f99d', themeId: 'aurora-esmeralda' },
  { id: 'pal-aurora-norte', name: 'Aurora Boreal', category: 'natureza', accent: '#2dd4bf', gradient: ['#030b14', '#115e59', '#3730a3'], text: '#f0fdfa', muted: '#99f6e4', themeId: 'aurora-esmeralda' },
  { id: 'pal-deserto-ouro', name: 'Deserto ao Entardecer', category: 'natureza', accent: '#fb923c', gradient: ['#1c1018', '#7c2d12', '#c2410c'], text: '#fff7ed', muted: '#fed7aa', themeId: 'cmg-fogo-espirito' },

  // Festas & Datas (6)
  { id: 'pal-natal-classico', name: 'Natal Clássico', category: 'festas', accent: '#fbbf24', gradient: ['#1b0406', '#7f1d1d', '#14532d'], text: '#fffbeb', muted: '#fecaca', themeId: 'cmg-cruz-calvario' },
  { id: 'pal-pascoa-gloria', name: 'Páscoa Glória', category: 'festas', accent: '#fbbf24', gradient: ['#1b0a24', '#881337', '#b45309'], text: '#fffbeb', muted: '#fde68a', themeId: 'cmg-cruz-gloria-dourada' },
  { id: 'pal-virada', name: 'Ano Novo', category: 'festas', accent: '#fde047', gradient: ['#070914', '#1e293b', '#854d0e'], text: '#fefce8', muted: '#fde68a', themeId: 'cmg-cruz-gloria-dourada' },
  { id: 'pal-kids-alegre', name: 'Alegria Kids', category: 'festas', accent: '#facc15', gradient: ['#1e3a8a', '#0284c7', '#2563eb'], text: '#ffffff', muted: '#fde047', themeId: 'cmg-cruz-azul-celestial' },
  { id: 'pal-casais-amor', name: 'Noite de Casais', category: 'festas', accent: '#fda4af', gradient: ['#1d050f', '#831843', '#9f1239'], text: '#fff1f2', muted: '#fbcfe8', themeId: 'cmg-cruz-calvario' },
  { id: 'pal-missoes', name: 'Missões & Nações', category: 'festas', accent: '#34d399', gradient: ['#041424', '#0f4c81', '#0d9488'], text: '#f0fdfa', muted: '#99f6e4', themeId: 'aurora-esmeralda' },
];
