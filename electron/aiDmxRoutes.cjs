'use strict';

const VALID_SECTIONS = new Set([
  'INTRO',
  'VERSO',
  'PRE_REFRAO',
  'REFRAO',
  'PONTE',
  'SOLO',
  'FINAL',
]);

const VALID_STYLES = new Set(['equilibrado', 'intimista', 'dinamico', 'celebracao']);

const STYLE_GUIDE = {
  equilibrado:
    'Equilíbrio clássico de culto moderno: transições suaves, altar natural, paleta coesa de 2 cores + branco quente.',
  intimista:
    'Clima recolhido, profundo e contemplativo: dimmers contidos (35%–78%), fades longos (2.2s–4.5s), cores frias/índigo/roxo/âmbar suave.',
  dinamico:
    'Arco dinâmico forte: contraste acentuado entre Verso (45%) e Refrão/Ponte (95%–100%), centerBack destacado, fades ágeis nos picos (0.8s–1.4s).',
  celebracao:
    'Atmosfera alegre e vibrante de louvor congregacional: dourado, âmbar, ciano, royal blue e branco luminoso, alta energia no Refrão e Ponte.',
};

function clamp255(v, fallback = 0) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(255, Math.round(n)));
}

function sanitizeRole(rc) {
  return {
    dimmer: clamp255(rc && rc.dimmer, 180),
    r: clamp255(rc && rc.r, 255),
    g: clamp255(rc && rc.g, 200),
    b: clamp255(rc && rc.b, 140),
    w: clamp255(rc && rc.w, 0),
  };
}

let cachedGenAiCtor = null;
async function loadGoogleGenAi() {
  if (cachedGenAiCtor) return cachedGenAiCtor;
  const mod = await import('@google/genai');
  if (!mod || !mod.GoogleGenAI) {
    throw new Error('SDK de IA indisponível neste ambiente.');
  }
  cachedGenAiCtor = mod.GoogleGenAI;
  return cachedGenAiCtor;
}

/**
 * Registers POST /api/ai/dmx-song-scenes on both Web (server.ts) and Desktop (electron/main.cjs).
 * Strictly enforces operator authentication and a sliding-window rate limit.
 */
function registerAiDmxRoutes(app, deps = {}) {
  const { isOperatorCaller } = deps;
  const rateBuckets = new Map();
  const RATE_WINDOW_MS = 60 * 1000;
  const RATE_MAX_REQUESTS = 12;

  app.post('/api/ai/dmx-song-scenes', async (req, res) => {
    // Enforce operator privilege so arbitrary LAN devices cannot burn AI quota
    if (typeof isOperatorCaller === 'function' && !isOperatorCaller(req)) {
      res.status(403).json({ error: 'Acesso restrito ao operador do Lumina.' });
      return;
    }

    const clientKey = String((req.socket && req.socket.remoteAddress) || 'local').replace(
      /^::ffff:/,
      ''
    );
    const now = Date.now();
    const bucket = rateBuckets.get(clientKey);
    if (bucket && bucket.resetAt > now) {
      if (bucket.count >= RATE_MAX_REQUESTS) {
        res.status(429).json({
          error: 'Muitas análises em sequência. Aguarde alguns segundos e tente novamente.',
        });
        return;
      }
      bucket.count += 1;
    } else {
      if (rateBuckets.size >= 200) {
        const oldest = rateBuckets.keys().next().value;
        if (oldest !== undefined) rateBuckets.delete(oldest);
      }
      rateBuckets.set(clientKey, { count: 1, resetAt: now + RATE_WINDOW_MS });
    }

    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(500).json({
          error: 'Chave de IA não configurada no servidor. Verifique Settings > Secrets.',
        });
        return;
      }

      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const song = body.song && typeof body.song === 'object' ? body.song : null;
      if (!song || !song.title || !String(song.title).trim()) {
        res.status(400).json({ error: 'Selecione uma música válida para analisar.' });
        return;
      }

      const requestedSections = Array.isArray(song.sections)
        ? song.sections
            .filter((s) => s && typeof s.key === 'string' && VALID_SECTIONS.has(s.key))
            .slice(0, 7)
        : [];
      const sections =
        requestedSections.length > 0
          ? requestedSections
          : [
              { key: 'VERSO', label: 'Verso', sampleLyrics: '' },
              { key: 'REFRAO', label: 'Refrão', sampleLyrics: '' },
              { key: 'FINAL', label: 'Final / Ministração', sampleLyrics: '' },
            ];

      const rawStyle = String(body.stylePreference || '');
      const stylePref = VALID_STYLES.has(rawStyle) ? rawStyle : 'equilibrado';

      const zoneSummary = Array.isArray(body.zones)
        ? body.zones
            .slice(0, 48)
            .map(
              (z) =>
                `- ${String((z && (z.name || z.id)) || 'Zona').slice(0, 60)} (grupo=${String(
                  (z && z.group) || '-'
                ).slice(0, 30)}, stageZone=${String((z && z.stageZone) || '-').slice(
                  0,
                  24
                )}, perfil=${String((z && z.profile) || '-').slice(0, 30)})`
            )
            .join('\n')
        : 'Palco padrão: Altar (RGB 3ch frente), Laterais Esq/Dir (7ch), Fundo (7ch).';

      const lyricsText = String(song.fullLyrics || '').slice(0, 3500);
      const sectionLines = sections
        .map(
          (s) =>
            `- ${s.key} (${String(s.label || s.key).slice(0, 40)}): "${String(
              s.sampleLyrics || ''
            ).slice(0, 260)}"`
        )
        .join('\n');

      const GoogleGenAI = await loadGoogleGenAi();
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const colorSchema = {
        type: 'object',
        properties: {
          dimmer: { type: 'integer', description: 'Intensidade 0 a 255' },
          r: { type: 'integer', description: 'Vermelho 0 a 255' },
          g: { type: 'integer', description: 'Verde 0 a 255' },
          b: { type: 'integer', description: 'Azul 0 a 255' },
          w: { type: 'integer', description: 'Branco 0 a 255 (use 0 em RGB puro)' },
        },
        required: ['dimmer', 'r', 'g', 'b', 'w'],
      };

      const systemInstruction = [
        'Você é um lighting designer sênior especializado em iluminação profissional de igrejas (padrão grandMA/ChamSys para cultos ao vivo e transmissão em câmera).',
        'Crie um projeto de iluminação DMX completo, coerente e cinematográfico para a música enviada, seguindo rigorosamente regras de operador profissional:',
        '1. ALTAR (luz frontal/key light): mantenha sempre rostos bonitos e naturais para olhos e câmeras (branco quente [255,220,160], âmbar suave [255,155,35], ou leve wash pastel). NUNCA deixe o altar em azul puro escuro, verde neon ou vermelho saturado que distorça tom de pele, salvo se o dimmer estiver bem baixo em momento recolhido.',
        '2. PROFUNDIDADE E CONTRASTE (2 cores complementares/análogas): separe visualmente ALTAR (frente) vs LATERAIS (esq/dir) vs FUNDO (back) vs CENTERBACK (centro do fundo para criar halo/simetria atrás do ministro).',
        '3. PROGRESSÃO EMOCIONAL POR SEÇÃO: respeite a narrativa teológica e musical da letra (cruz/arrependimento -> índigo/roxo/vinho profundo; graça/paz/esperança -> ciano/teal/azul celeste; majestade/glória/fogo -> âmbar/dourado/carmesim; celebração/ressurreição -> dourado/branco/royal blue).',
        '4. DINÂMICA REAL: INTRO (dimmer 30%-50%, fade 2.5-3.5s), VERSO (45%-65%, fade 2.0-3.0s), PRE_REFRAO (65%-82%, fade 1.4-2.2s), REFRAO (88%-100%, fade 0.7-1.4s), PONTE (mudança dramática marcante de cor/contraste coerente com a letra, fade 1.0-2.0s), SOLO (destaque em laterais/centerBack, fade 0.8-1.5s), FINAL (pousar suavemente em 30%-50% quente ou azul sereno, fade 3.0-4.8s).',
        '5. Nunca invente seções fora das solicitadas. Gere EXATAMENTE uma cena para cada sectionKey listado.',
        '6. Todos os valores de dimmer, r, g, b, w devem ser inteiros de 0 a 255. Para cores saturadas vibrantes, mantenha w=0. Em tons pastéis/brancos suaves no fundo/laterais use w entre 40 e 210.',
        '7. Os nomes das cenas devem ser curtos, elegantes e em português (ex.: "Verso · Índigo Íntimo", "Refrão · Ouro & Royal").',
        '8. Retorne estritamente JSON válido no schema fornecido.',
      ].join('\n');

      const prompt = [
        `MÚSICA: "${String(song.title).slice(0, 120)}"`,
        `ARTISTA: ${String(song.artist || 'Desconhecido').slice(0, 100)}`,
        `TOM: ${String(song.musicalKey || 'Não informado').slice(0, 20)} | BPM: ${
          song.bpm ? String(song.bpm).slice(0, 10) : 'Estimar pela letra/estilo'
        }`,
        `PREFERÊNCIA DE ESTILO: ${stylePref} — ${STYLE_GUIDE[stylePref]}`,
        '',
        'EQUIPAMENTO DE PALCO:',
        zoneSummary,
        '',
        'SEÇÕES PARA GERAR CENA (gere exatamente 1 cue para cada sectionKey):',
        sectionLines,
        '',
        'LETRA COMPLETA (referência emocional e teológica):',
        lyricsText || '(sem letra completa; baseie-se no título, artista e seções)',
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: prompt,
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              conceptTitle: {
                type: 'string',
                description: 'Título curto do conceito visual em português',
              },
              summary: {
                type: 'string',
                description:
                  'Explicação profissional em 2 frases sobre a paleta, contraste Altar/Fundo e arco dinâmico',
              },
              paletteHex: {
                type: 'array',
                items: { type: 'string' },
                description: '2 a 3 cores hexadecimais (#RRGGBB) principais da paleta',
              },
              estimatedMood: {
                type: 'string',
                description: 'Clima da música em 1 a 3 palavras (ex.: Adoração profunda, Júbilo vibrante)',
              },
              estimatedBpm: {
                type: 'integer',
                description: 'BPM estimado entre 55 e 160',
              },
              cues: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    sectionKey: {
                      type: 'string',
                      enum: ['INTRO', 'VERSO', 'PRE_REFRAO', 'REFRAO', 'PONTE', 'SOLO', 'FINAL'],
                    },
                    name: { type: 'string' },
                    description: { type: 'string' },
                    accentHex: { type: 'string', description: 'Hex #RRGGBB representativo' },
                    fadeSeconds: {
                      type: 'number',
                      description: 'Tempo de transição em segundos (0.4 a 5.0)',
                    },
                    masterDimmer: {
                      type: 'integer',
                      description: 'Dimmer master da cena (80 a 255)',
                    },
                    roleColors: {
                      type: 'object',
                      properties: {
                        altar: colorSchema,
                        leftSide: colorSchema,
                        rightSide: colorSchema,
                        back: colorSchema,
                        centerBack: colorSchema,
                      },
                      required: ['altar', 'leftSide', 'rightSide', 'back', 'centerBack'],
                    },
                  },
                  required: [
                    'sectionKey',
                    'name',
                    'description',
                    'accentHex',
                    'fadeSeconds',
                    'masterDimmer',
                    'roleColors',
                  ],
                },
              },
            },
            required: [
              'conceptTitle',
              'summary',
              'paletteHex',
              'estimatedMood',
              'estimatedBpm',
              'cues',
            ],
          },
        },
      });

      const rawText = interaction && interaction.output_text ? interaction.output_text.trim() : '';
      if (!rawText) {
        res.status(502).json({ error: 'A IA não retornou uma resposta válida. Tente novamente.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      const safeCues = (Array.isArray(parsed.cues) ? parsed.cues : [])
        .filter((c) => c && typeof c.sectionKey === 'string' && VALID_SECTIONS.has(c.sectionKey))
        .map((c) => {
          const rc = c.roleColors && typeof c.roleColors === 'object' ? c.roleColors : {};
          return {
            sectionKey: String(c.sectionKey),
            name: String(c.name || c.sectionKey).slice(0, 60),
            description: String(c.description || '').slice(0, 180),
            accentHex: /^#[0-9a-fA-F]{6}$/.test(String(c.accentHex || ''))
              ? String(c.accentHex)
              : '#2563EB',
            fadeSeconds: Math.max(0.4, Math.min(5, Number(c.fadeSeconds) || 1.8)),
            masterDimmer: Math.max(70, clamp255(c.masterDimmer, 220)),
            roleColors: {
              altar: sanitizeRole(rc.altar),
              leftSide: sanitizeRole(rc.leftSide),
              rightSide: sanitizeRole(rc.rightSide),
              back: sanitizeRole(rc.back),
              centerBack: sanitizeRole(rc.centerBack || rc.back),
            },
          };
        });

      if (safeCues.length === 0) {
        res.status(502).json({ error: 'A análise não produziu cenas válidas. Tente novamente.' });
        return;
      }

      res.json({
        conceptTitle: String(parsed.conceptTitle || song.title).slice(0, 80),
        summary: String(parsed.summary || '').slice(0, 420),
        paletteHex: (Array.isArray(parsed.paletteHex) ? parsed.paletteHex : [])
          .map((h) => String(h))
          .filter((h) => /^#[0-9a-fA-F]{6}$/.test(h))
          .slice(0, 4),
        estimatedMood: String(parsed.estimatedMood || 'Adoração').slice(0, 60),
        estimatedBpm: Math.max(50, Math.min(180, Number(parsed.estimatedBpm) || 72)),
        cues: safeCues,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const lower = msg.toLowerCase();
      if (lower.includes('403') || lower.includes('permission_denied') || lower.includes('api_key')) {
        res.status(403).json({
          error: 'Não foi possível autenticar com a IA. Verifique a chave em Settings > Secrets.',
        });
        return;
      }
      if (lower.includes('429') || lower.includes('resource_exhausted')) {
        res.status(429).json({
          error: 'Limite temporário de uso da IA atingido. Aguarde alguns instantes e tente novamente.',
        });
        return;
      }
      console.error('[ai/dmx-song-scenes] error:', msg);
      res.status(502).json({ error: 'Erro ao analisar a música e gerar cenas DMX.' });
    }
  });
}

module.exports = { registerAiDmxRoutes };
