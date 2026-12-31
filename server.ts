import express from 'express';
import type { Request, Response } from 'express';
import crypto from 'node:crypto';
import dgram from 'node:dgram';
import http from 'node:http';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import selfsigned from 'selfsigned';
import { GoogleGenAI } from '@google/genai';

const require = createRequire(import.meta.url);
const { registerBackupTransferRoutes } = require('./electron/backupTransferRoutes.cjs') as {
  registerBackupTransferRoutes: (
    app: express.Express,
    deps: {
      getPort: () => number;
      getLanUrls: (port: number, protocol?: 'http' | 'https') => string[];
      operatorStreams: Set<Response>;
      sendSse: (res: Response, event: string, data: unknown) => void;
    }
  ) => void;
};
const { registerRemoteMediaRoutes } = require('./electron/remoteMediaRoutes.cjs') as {
  registerRemoteMediaRoutes: (
    app: express.Express,
    deps: {
      getRemotePin: () => string;
      operatorStreams: Set<Response>;
      sendSse: (res: Response, event: string, data: unknown) => void;
      verifyRemotePin?: (req: Request, providedPin: string) => { ok: boolean; rateLimited: boolean };
    }
  ) => void;
};
const { registerSongSearchRoutes } = require('./electron/songSearchRoutes.cjs') as {
  registerSongSearchRoutes: (
    app: express.Express,
    options?: {
      extractCifraViaHiddenWindow?: (url: string) => Promise<{ musicalKey: string; chordSheet: string } | null>;
    }
  ) => void;
};

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const SUPPORTED_BIBLE_TRANSLATIONS = new Set([
  'NVI',
  'ARA',
  'NTLH',
  'ACF',
  'ARC',
  'NVT',
  'NAA',
  'KJA',
  'A21',
  'NBV',
  'VFL',
  'MSG',
  'TB',
  'OL',
  'CNBB',
]);

const TRANSLATION_ALIASES: Record<string, string> = {
  NVIPT: 'NVI',
  ACF11: 'ACF',
  ARC09: 'ARC',
  BKJ: 'KJA',
  BKJ1611: 'KJA',
  ALM21: 'A21',
  AS21: 'A21',
  NBV07: 'NBV',
  MENS: 'MSG',
  TB10: 'TB',
};

function normalizeTranslationParam(raw: unknown): string {
  const key = String(raw ?? '').trim().toUpperCase();
  return TRANSLATION_ALIASES[key] || key;
}

const TRANSLATION_SLUGS: Record<string, string> = {
  ARA: 'ARA',
  NTLH: 'NTLH',
  ACF: 'ACF11',
  ARC: 'ARC09',
  NVT: 'NVT',
  NAA: 'NAA',
  KJA: 'KJA',
  A21: 'ALM21',
  NBV: 'NBV07',
  VFL: 'VFL',
  MSG: 'MENS',
  TB: 'TB10',
  OL: 'OL',
  CNBB: 'CNBB',
};

const JSON_BIBLE_URLS: Record<string, string> = {
  NVI: 'https://raw.githubusercontent.com/thiagobodruk/biblia/master/json/nvi.json',
  ACF: 'https://raw.githubusercontent.com/thiagobodruk/biblia/master/json/acf.json',
};

interface CachedEntry<T> {
  data: T;
  expiresAt: number;
}

interface JsonBibleBook {
  abbrev: string;
  name?: string;
  chapters: string[][];
}

const bibleChapterCache = new Map<string, CachedEntry<unknown>>();
const CACHE_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours
const MAX_BIBLE_CACHE_ENTRIES = 400;

function setBoundedCache<T>(
  cache: Map<string, CachedEntry<T>>,
  key: string,
  entry: CachedEntry<T>,
  maxSize: number
) {
  if (cache.size >= maxSize && !cache.has(key)) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) cache.delete(oldestKey);
  }
  cache.set(key, entry);
}

const jsonBiblePromises = new Map<string, Promise<JsonBibleBook[]>>();

async function getJsonBibleBooks(translation: 'NVI' | 'ACF'): Promise<JsonBibleBook[]> {
  const existing = jsonBiblePromises.get(translation);
  if (existing) return existing;

  const loader = (async () => {
    const url = JSON_BIBLE_URLS[translation];
    const resp = await fetchWithTimeout(
      url,
      { 'User-Agent': 'LuminaWorship/1.0', Accept: 'application/json' },
      15000
    );
    if (!resp.ok) {
      jsonBiblePromises.delete(translation);
      throw new Error(`Falha ao baixar base ${translation}.`);
    }
    const rawText = (await resp.text()).replace(/^\uFEFF/, '');
    const parsed = JSON.parse(rawText) as JsonBibleBook[];
    if (!Array.isArray(parsed) || parsed.length < 66) {
      jsonBiblePromises.delete(translation);
      throw new Error(`Base ${translation} inválida.`);
    }
    return parsed;
  })().catch((err) => {
    jsonBiblePromises.delete(translation);
    throw err;
  });

  jsonBiblePromises.set(translation, loader);
  return loader;
}

function stripHtml(raw: string): string {
  return raw
    .replace(/<S>\d+<\/S>/gi, '')
    .replace(/<sup[^>]*>[\s\S]*?<\/sup>/gi, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+([.,;:!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeSearch(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

async function fetchWithTimeout(url: string, headers: Record<string, string>, timeoutMs = 9000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { headers, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req: Request, res: Response, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(), payment=(), usb=()');
    next();
  });
  const defaultJsonParser = express.json({ limit: '2mb' });
  app.use((req: Request, res: Response, next) => {
    if (req.path === '/api/remote/workspace') {
      next();
      return;
    }
    defaultJsonParser(req, res, next);
  });

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  // Unified Song & Chord Search Proxy (Cifra Club primary + snippet resolver + LRCLIB secondary)
  registerSongSearchRoutes(app);

  // AI Professional Worship Lighting Designer: analyzes song structure, mood, lyrics, key, BPM & stage rig
  app.post('/api/ai/dmx-song-scenes', async (req: Request, res: Response) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(500).json({
          error: 'Chave de IA não configurada no servidor. Verifique Settings > Secrets.',
        });
        return;
      }

      const body = req.body as {
        song?: {
          id?: string;
          title?: string;
          artist?: string;
          musicalKey?: string;
          bpm?: number;
          sections?: Array<{ key?: string; label?: string; sampleLyrics?: string; slideCount?: number }>;
          fullLyrics?: string;
        };
        zones?: Array<{
          id?: string;
          name?: string;
          group?: string;
          stageZone?: string;
          profile?: string;
          position?: { x?: number; y?: number };
        }>;
        stylePreference?: string;
      };

      const song = body?.song;
      if (!song || !song.title || !String(song.title).trim()) {
        res.status(400).json({ error: 'Selecione uma música válida para analisar.' });
        return;
      }

      const validSections = new Set(['INTRO', 'VERSO', 'PRE_REFRAO', 'REFRAO', 'PONTE', 'SOLO', 'FINAL']);
      const requestedSections = Array.isArray(song.sections)
        ? song.sections
            .filter((s) => s && typeof s.key === 'string' && validSections.has(s.key))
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

      const stylePref = ['equilibrado', 'intimista', 'dinamico', 'celebracao'].includes(
        String(body?.stylePreference)
      )
        ? String(body?.stylePreference)
        : 'equilibrado';

      const styleGuide: Record<string, string> = {
        equilibrado: 'Equilíbrio clássico de culto moderno: transições suaves, altar natural, paleta coesa de 2 cores + branco quente.',
        intimista: 'Clima recolhido, profundo e contemplativo: dimmers contidos (35%–78%), fades longos (2.2s–4.5s), cores frias/índigo/roxo/âmbar suave.',
        dinamico: 'Arco dinâmico forte: contraste acentuado entre Verso (45%) e Refrão/Ponte (95%–100%), centerBack destacado, fades ágeis nos picos (0.8s–1.4s).',
        celebracao: 'Atmosfera alegre e vibrante de louvor congregacional: dourado, âmbar, ciano, royal blue e branco luminoso, alta energia no Refrão e Ponte.',
      };

      const zoneSummary = Array.isArray(body?.zones)
        ? body.zones
            .slice(0, 48)
            .map(
              (z) =>
                `- ${z.name ?? z.id} (grupo=${z.group ?? '-'}, stageZone=${z.stageZone ?? '-'}, perfil=${z.profile ?? '-'})`
            )
            .join('\n')
        : 'Palco padrão: Altar (RGB 3ch frente), Laterais Esq/Dir (7ch), Fundo (7ch).';

      const lyricsText = String(song.fullLyrics ?? '').slice(0, 3500);
      const sectionLines = sections
        .map((s) => `- ${s.key} (${s.label ?? s.key}): "${String(s.sampleLyrics ?? '').slice(0, 260)}"`)
        .join('\n');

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
        `MÚSICA: "${song.title}"`,
        `ARTISTA: ${song.artist || 'Desconhecido'}`,
        `TOM: ${song.musicalKey || 'Não informado'} | BPM: ${song.bpm ? String(song.bpm) : 'Estimar pela letra/estilo'}`,
        `PREFERÊNCIA DE ESTILO: ${stylePref} — ${styleGuide[stylePref]}`,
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
                description: 'Explicação profissional em 2 frases sobre a paleta, contraste Altar/Fundo e arco dinâmico',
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
                    fadeSeconds: { type: 'number', description: 'Tempo de transição em segundos (0.4 a 5.0)' },
                    masterDimmer: { type: 'integer', description: 'Dimmer master da cena (80 a 255)' },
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
            required: ['conceptTitle', 'summary', 'paletteHex', 'estimatedMood', 'estimatedBpm', 'cues'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'A IA não retornou uma resposta válida. Tente novamente.' });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        conceptTitle?: string;
        summary?: string;
        paletteHex?: string[];
        estimatedMood?: string;
        estimatedBpm?: number;
        cues?: Array<{
          sectionKey?: string;
          name?: string;
          description?: string;
          accentHex?: string;
          fadeSeconds?: number;
          masterDimmer?: number;
          roleColors?: Record<string, { dimmer?: number; r?: number; g?: number; b?: number; w?: number }>;
        }>;
      };

      const clamp255 = (v: unknown, fallback = 0) => {
        const n = Number(v);
        if (!Number.isFinite(n)) return fallback;
        return Math.max(0, Math.min(255, Math.round(n)));
      };
      const sanitizeRole = (rc?: { dimmer?: number; r?: number; g?: number; b?: number; w?: number }) => ({
        dimmer: clamp255(rc?.dimmer, 180),
        r: clamp255(rc?.r, 255),
        g: clamp255(rc?.g, 200),
        b: clamp255(rc?.b, 140),
        w: clamp255(rc?.w, 0),
      });

      const safeCues = (Array.isArray(parsed.cues) ? parsed.cues : [])
        .filter((c) => c && typeof c.sectionKey === 'string' && validSections.has(c.sectionKey))
        .map((c) => ({
          sectionKey: String(c.sectionKey),
          name: String(c.name ?? c.sectionKey).slice(0, 60),
          description: String(c.description ?? '').slice(0, 180),
          accentHex: /^#[0-9a-fA-F]{6}$/.test(String(c.accentHex ?? ''))
            ? String(c.accentHex)
            : '#2563EB',
          fadeSeconds: Math.max(0.4, Math.min(5, Number(c.fadeSeconds) || 1.8)),
          masterDimmer: Math.max(70, clamp255(c.masterDimmer, 220)),
          roleColors: {
            altar: sanitizeRole(c.roleColors?.altar),
            leftSide: sanitizeRole(c.roleColors?.leftSide),
            rightSide: sanitizeRole(c.roleColors?.rightSide),
            back: sanitizeRole(c.roleColors?.back),
            centerBack: sanitizeRole(c.roleColors?.centerBack ?? c.roleColors?.back),
          },
        }));

      if (safeCues.length === 0) {
        res.status(502).json({ error: 'A análise não produziu cenas válidas. Tente novamente.' });
        return;
      }

      res.json({
        conceptTitle: String(parsed.conceptTitle ?? song.title).slice(0, 80),
        summary: String(parsed.summary ?? '').slice(0, 420),
        paletteHex: (Array.isArray(parsed.paletteHex) ? parsed.paletteHex : [])
          .map((h) => String(h))
          .filter((h) => /^#[0-9a-fA-F]{6}$/.test(h))
          .slice(0, 4),
        estimatedMood: String(parsed.estimatedMood ?? 'Adoração').slice(0, 60),
        estimatedBpm: Math.max(50, Math.min(180, Number(parsed.estimatedBpm) || 72)),
        cues: safeCues,
      });
    } catch (err: unknown) {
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

  // Bible Chapter Proxy across 15 Portuguese translations
  app.get('/api/bible/chapter/:translation/:bookId/:chapter', async (req: Request, res: Response) => {
    const translation = normalizeTranslationParam(req.params.translation);
    const bookId = Number(req.params.bookId);
    const chapter = Number(req.params.chapter);

    if (
      !SUPPORTED_BIBLE_TRANSLATIONS.has(translation) ||
      !Number.isInteger(bookId) ||
      bookId < 1 ||
      bookId > 66 ||
      !Number.isInteger(chapter) ||
      chapter < 1 ||
      chapter > 150
    ) {
      res.status(400).json({ error: 'Parâmetros bíblicos inválidos.' });
      return;
    }

    if (translation === 'NVI' || translation === 'ACF') {
      try {
        const books = await getJsonBibleBooks(translation);
        const book = books[bookId - 1];
        const chVerses = book?.chapters?.[chapter - 1];
        if (!chVerses) {
          res.status(404).json({ error: `Capítulo não encontrado na tradução ${translation}.` });
          return;
        }
        const verses = chVerses.map((text, idx) => ({
          verse: idx + 1,
          text: text.trim(),
        }));
        res.json({ translation, bookId, chapter, verses, cached: true });
        return;
      } catch {
        // For ACF, gracefully fall through to bolls.life ACF11 if GitHub JSON is unreachable
        if (translation === 'NVI') {
          res.status(504).json({ error: 'Não foi possível carregar a tradução NVI no momento.' });
          return;
        }
      }
    }

    const slug = TRANSLATION_SLUGS[translation];
    const cacheKey = `${translation}:${bookId}:${chapter}`;
    const cached = bibleChapterCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({ translation, bookId, chapter, verses: cached.data, cached: true });
      return;
    }

    try {
      const url = `https://bolls.life/get-chapter/${slug}/${bookId}/${chapter}/`;
      const upstream = await fetchWithTimeout(url, {
        'User-Agent': 'LuminaWorship/1.0',
        Accept: 'application/json',
      });

      if (!upstream.ok) {
        res.status(502).json({ error: 'Não foi possível carregar este capítulo no servidor bíblico.' });
        return;
      }

      const rawVerses = (await upstream.json()) as Array<{
        verse?: number;
        text?: string;
      }>;

      const verses = rawVerses
        .filter((v) => typeof v.verse === 'number' && typeof v.text === 'string')
        .map((v) => ({
          verse: v.verse as number,
          text: stripHtml(v.text as string),
        }))
        .sort((a, b) => a.verse - b.verse);

      setBoundedCache(
        bibleChapterCache,
        cacheKey,
        { data: verses, expiresAt: Date.now() + CACHE_TTL_MS },
        MAX_BIBLE_CACHE_ENTRIES
      );

      res.json({ translation, bookId, chapter, verses, cached: false });
    } catch {
      res.status(504).json({ error: 'Sem resposta do servidor bíblico. Usando acervo offline quando disponível.' });
    }
  });

  // Chapter count per canonical book (1..66) for batch offline downloads
  const BOOK_CHAPTER_COUNTS = [
    50, 40, 27, 36, 34, 24, 21, 4, 31, 24, 22, 25, 29, 36, 10, 13, 10, 42, 150, 31,
    12, 8, 66, 52, 5, 48, 12, 14, 3, 9, 1, 4, 7, 3, 3, 3, 2, 14, 4,
    28, 16, 24, 21, 28, 16, 16, 13, 6, 6, 4, 4, 5, 3, 6, 4, 3, 1, 13, 5, 5,
    3, 5, 1, 1, 1, 22,
  ];

  // Download entire 66-book Bible in one request (NVI / ACF)
  app.get('/api/bible/bundle/:translation', async (req: Request, res: Response) => {
    const translation = normalizeTranslationParam(req.params.translation);
    if (translation !== 'NVI' && translation !== 'ACF') {
      res.status(404).json({ error: 'Pacote único disponível apenas para NVI e ACF. Use /api/bible/book.' });
      return;
    }

    try {
      const rawBooks = await getJsonBibleBooks(translation);
      const books = rawBooks.slice(0, 66).map((book, bIdx) => ({
        bookId: bIdx + 1,
        chapters: (book.chapters || []).map((chVerses, cIdx) => ({
          chapter: cIdx + 1,
          verses: (chVerses || []).map((text, vIdx) => ({
            verse: vIdx + 1,
            text: String(text).trim(),
          })),
        })),
      }));
      res.json({ translation, totalBooks: books.length, books });
    } catch {
      res.status(504).json({ error: `Não foi possível baixar o pacote completo de ${translation}.` });
    }
  });

  // Download all chapters of a single book in parallel batches (for all 15 translations)
  app.get('/api/bible/book/:translation/:bookId', async (req: Request, res: Response) => {
    const translation = normalizeTranslationParam(req.params.translation);
    const bookId = Number(req.params.bookId);

    if (!SUPPORTED_BIBLE_TRANSLATIONS.has(translation) || !Number.isInteger(bookId) || bookId < 1 || bookId > 66) {
      res.status(400).json({ error: 'Parâmetros inválidos para download de livro.' });
      return;
    }

    if (translation === 'NVI' || translation === 'ACF') {
      try {
        const rawBooks = await getJsonBibleBooks(translation);
        const book = rawBooks[bookId - 1];
        const chapters: Record<number, Array<{ verse: number; text: string }>> = {};
        (book?.chapters ?? []).forEach((chVerses, cIdx) => {
          chapters[cIdx + 1] = chVerses.map((text, vIdx) => ({
            verse: vIdx + 1,
            text: String(text).trim(),
          }));
        });
        res.json({ translation, bookId, totalChapters: Object.keys(chapters).length, chapters });
        return;
      } catch {
        if (translation === 'NVI') {
          res.status(504).json({ error: 'Falha ao carregar livro da tradução NVI.' });
          return;
        }
      }
    }

    const slug = TRANSLATION_SLUGS[translation];
    const totalChapters = BOOK_CHAPTER_COUNTS[bookId - 1] ?? 1;
    const chapters: Record<number, Array<{ verse: number; text: string }>> = {};
    const CONCURRENCY = 6;

    try {
      for (let start = 1; start <= totalChapters; start += CONCURRENCY) {
        const batchNums: number[] = [];
        for (let c = start; c < start + CONCURRENCY && c <= totalChapters; c++) {
          batchNums.push(c);
        }

        await Promise.all(
          batchNums.map(async (chapter) => {
            const cacheKey = `${translation}:${bookId}:${chapter}`;
            const cached = bibleChapterCache.get(cacheKey);
            if (cached && cached.expiresAt > Date.now()) {
              chapters[chapter] = cached.data as Array<{ verse: number; text: string }>;
              return;
            }

            const url = `https://bolls.life/get-chapter/${slug}/${bookId}/${chapter}/`;
            const upstream = await fetchWithTimeout(
              url,
              { 'User-Agent': 'LuminaWorship/1.0', Accept: 'application/json' },
              12000
            );
            if (!upstream.ok) {
              throw new Error(`HTTP ${upstream.status} em ${translation} ${bookId}:${chapter}`);
            }
            const rawVerses = (await upstream.json()) as Array<{ verse?: number; text?: string }>;
            const verses = rawVerses
              .filter((v) => typeof v.verse === 'number' && typeof v.text === 'string')
              .map((v) => ({ verse: v.verse as number, text: stripHtml(v.text as string) }))
              .sort((a, b) => a.verse - b.verse);

            setBoundedCache(
              bibleChapterCache,
              cacheKey,
              { data: verses, expiresAt: Date.now() + CACHE_TTL_MS },
              MAX_BIBLE_CACHE_ENTRIES
            );
            chapters[chapter] = verses;
          })
        );
      }

      res.json({ translation, bookId, totalChapters, chapters });
    } catch {
      res.status(502).json({
        error: `Falha ao baixar ${translation} (livro ${bookId}). Tente novamente em instantes.`,
      });
    }
  });

  // Bible Keyword Search Proxy across 15 Portuguese translations
  app.get('/api/bible/search/:translation', async (req: Request, res: Response) => {
    const translation = normalizeTranslationParam(req.params.translation);
    const q = String(req.query.q ?? '').trim().slice(0, 120);

    if (!SUPPORTED_BIBLE_TRANSLATIONS.has(translation) || q.length < 3) {
      res.status(400).json({ error: 'Digite ao menos 3 caracteres para pesquisar na Bíblia.' });
      return;
    }

    if (translation === 'NVI' || translation === 'ACF') {
      try {
        const books = await getJsonBibleBooks(translation);
        const needle = normalizeSearch(q);
        const results: Array<{ bookId: number; chapter: number; verse: number; text: string }> = [];

        outer: for (let bIdx = 0; bIdx < books.length; bIdx++) {
          const chapters = books[bIdx].chapters;
          for (let cIdx = 0; cIdx < chapters.length; cIdx++) {
            const verses = chapters[cIdx];
            for (let vIdx = 0; vIdx < verses.length; vIdx++) {
              const text = verses[vIdx];
              if (normalizeSearch(text).includes(needle)) {
                results.push({
                  bookId: bIdx + 1,
                  chapter: cIdx + 1,
                  verse: vIdx + 1,
                  text: text.trim(),
                });
                if (results.length >= 60) break outer;
              }
            }
          }
        }

        res.json({ translation, results });
        return;
      } catch {
        if (translation === 'NVI') {
          res.status(504).json({ error: 'Não foi possível pesquisar na tradução NVI no momento.' });
          return;
        }
      }
    }

    const slug = TRANSLATION_SLUGS[translation];
    try {
      const url = `https://bolls.life/v2/find/${slug}?search=${encodeURIComponent(q)}&limit=60`;
      const upstream = await fetchWithTimeout(url, {
        'User-Agent': 'LuminaWorship/1.0',
        Accept: 'application/json',
      });

      if (!upstream.ok) {
        res.status(502).json({ error: 'Busca bíblica online indisponível no momento.' });
        return;
      }

      const payload = (await upstream.json()) as
        | { results?: Array<{ book?: number; chapter?: number; verse?: number; text?: string }> }
        | Array<{ book?: number; chapter?: number; verse?: number; text?: string }>;

      const list = Array.isArray(payload) ? payload : payload.results ?? [];
      const results = list
        .filter((r) => typeof r.book === 'number' && typeof r.chapter === 'number' && typeof r.verse === 'number')
        .slice(0, 30)
        .map((r) => ({
          bookId: r.book as number,
          chapter: r.chapter as number,
          verse: r.verse as number,
          text: stripHtml(String(r.text ?? '')),
        }));

      res.json({ translation, results });
    } catch {
      res.status(504).json({ error: 'Tempo esgotado na busca bíblica.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Wi-Fi Mobile Remote Control (Real-Time SSE + PIN + LAN IP Detection)
  // ---------------------------------------------------------------------------
  let remotePin = String(crypto.randomInt(1000, 10000));
  const emetOperatorSecret = crypto.randomBytes(16).toString('hex');
  const IS_CLOUD_HOSTED = Boolean(process.env.K_SERVICE);

  const safeEqualSecret = (a: string, b: string): boolean => {
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  };

  const isLoopbackSocket = (req: Request): boolean => {
    const addr = String(req.socket?.remoteAddress ?? '');
    return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
  };

  // Enforce operator privilege: local loopback on LAN deployments; same-origin non-remote tab on Cloud Run
  const isOperatorCaller = (req: Request): boolean => {
    const providedOpKey = String(req.headers['x-operator-key'] ?? '').trim();
    if (providedOpKey && safeEqualSecret(providedOpKey, emetOperatorSecret)) {
      return true;
    }
    if (isLoopbackSocket(req)) {
      const referer = String(req.headers.referer ?? '');
      if (/[?&]mode=(remote|stage)\b/i.test(referer)) return false;
      return true;
    }
    if (!IS_CLOUD_HOSTED) {
      return false;
    }
    const referer = String(req.headers.referer ?? '');
    if (/[?&]mode=(remote|stage)\b/i.test(referer)) {
      return false;
    }
    const secFetchSite = String(req.headers['sec-fetch-site'] ?? '').toLowerCase();
    if (secFetchSite === 'same-origin') {
      return true;
    }
    const origin = String(req.headers.origin ?? '');
    const host = String(req.headers.host ?? '');
    if (origin && host) {
      try {
        return new URL(origin).host === host;
      } catch {
        return false;
      }
    }
    return false;
  };

  // Sliding-window PIN brute-force rate limiter (max 15 invalid attempts / 5 min per IP)
  const PIN_WINDOW_MS = 5 * 60 * 1000;
  const PIN_MAX_FAILURES = 15;
  const pinFailuresByIp = new Map<string, { count: number; resetAt: number }>();

  const getRateLimitKey = (req: Request): string => {
    const raw = IS_CLOUD_HOSTED
      ? String(req.headers['x-forwarded-for'] ?? req.socket?.remoteAddress ?? 'unknown').split(',')[0]
      : String(req.socket?.remoteAddress ?? 'unknown');
    return raw.replace(/^::ffff:/, '').trim() || 'unknown';
  };

  const verifyRemotePin = (req: Request, providedPin: string): { ok: boolean; rateLimited: boolean } => {
    const key = getRateLimitKey(req);
    const now = Date.now();
    const record = pinFailuresByIp.get(key);
    if (record && record.resetAt > now && record.count >= PIN_MAX_FAILURES) {
      return { ok: false, rateLimited: true };
    }
    if (safeEqualSecret(providedPin, remotePin)) {
      pinFailuresByIp.delete(key);
      return { ok: true, rateLimited: false };
    }
    if (!record || record.resetAt <= now) {
      if (pinFailuresByIp.size >= 500) {
        const oldest = pinFailuresByIp.keys().next().value;
        if (oldest !== undefined) pinFailuresByIp.delete(oldest);
      }
      pinFailuresByIp.set(key, { count: 1, resetAt: now + PIN_WINDOW_MS });
    } else {
      record.count += 1;
    }
    return { ok: false, rateLimited: false };
  };

  let latestRemoteSnapshot: unknown = null;
  let latestStagePayload: unknown = null;
  let boundHttpsPort: number | null = null;
  const operatorStreams = new Set<Response>();
  const remoteStreams = new Set<Response>();
  const advancedRemoteStreams = new Set<Response>();
  const stageStreams = new Set<Response>();
  const MAX_OPERATOR_STREAMS = 8;
  const MAX_REMOTE_STREAMS = 32;
  const MAX_STAGE_STREAMS = 24;
  const MAX_MJPEG_CLIENTS = 24;
  const ALLOWED_RTC_SIGNAL_TYPES = new Set(['offer', 'answer', 'ice', 'viewer_join']);
  const WORKSPACE_SLICES = new Set(['library', 'media', 'studio', 'operations', 'settings']);
  const latestWorkspaceSlices: Record<string, { data: unknown; version: number; updatedAt: number }> = {};

  const sendSse = (res: Response, event: string, data: unknown): boolean => {
    if (res.writableEnded || res.destroyed) return false;
    try {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      return true;
    } catch {
      return false;
    }
  };

  const broadcastToPool = (
    pool: Set<Response>,
    event: string,
    data: unknown,
    onRemoved?: () => void
  ) => {
    let removed = false;
    for (const client of Array.from(pool)) {
      if (!sendSse(client, event, data)) {
        pool.delete(client);
        advancedRemoteStreams.delete(client);
        removed = true;
      }
    }
    if (removed && onRemoved) {
      onRemoved();
    }
  };

  const broadcastPresence = () => {
    const payload = { connectedRemotes: remoteStreams.size };
    broadcastToPool(operatorStreams, 'presence', payload);
  };

  const broadcastStagePresence = () => {
    const payload = { connectedStageScreens: stageStreams.size };
    broadcastToPool(operatorStreams, 'stage_presence', payload);
  };

  const getLanIpv4Addresses = (preferredSubnet?: string | null): string[] => {
    interface RankedIp {
      ip: string;
      score: number;
    }
    const ranked: RankedIp[] = [];
    const nets = os.networkInterfaces();
    for (const [ifaceName, ifaceList] of Object.entries(nets)) {
      if (!ifaceList) continue;
      const lowerName = ifaceName.toLowerCase();
      const isVirtual =
        lowerName.includes('vethernet') ||
        lowerName.includes('virtualbox') ||
        lowerName.includes('vmware') ||
        lowerName.includes('wsl') ||
        lowerName.includes('docker') ||
        lowerName.includes('bluetooth') ||
        lowerName.includes('tailscale') ||
        lowerName.includes('zerotier');
      const isWifiOrEth =
        lowerName.includes('wi-fi') ||
        lowerName.includes('wifi') ||
        lowerName.includes('wlan') ||
        lowerName.includes('wireless') ||
        lowerName.includes('ethernet') ||
        lowerName.includes('eth') ||
        lowerName.includes('en');

      for (const addr of ifaceList) {
        if (addr.family !== 'IPv4' || addr.internal) continue;
        const ip = addr.address;
        const parts = ip.split('.').map(Number);
        if (parts.length !== 4) continue;
        const [a, b] = parts;
        // Strictly exclude APIPA / link-local (169.254.x.x), 0.0.0.0 and multicast/reserved (blocked by Emet)
        if (a === 0 || (a === 169 && b === 254) || a >= 224) continue;

        let score = 50;
        // Prioritize standard home/church private Wi-Fi networks (192.168.x.x, 10.x.x.x, 172.16-31.x.x)
        if (a === 192 && b === 168) score += 40;
        else if (a === 10) score += 35;
        else if (a === 172 && b >= 16 && b <= 31) score += 30;

        if (isWifiOrEth) score += 20;
        if (isVirtual) score -= 40;

        if (preferredSubnet && ip.startsWith(preferredSubnet)) {
          score += 100;
        }
        if (!ranked.some((r) => r.ip === ip)) {
          ranked.push({ ip, score });
        }
      }
    }
    ranked.sort((a, b) => b.score - a.score);
    return ranked.map((r) => r.ip);
  };

  const getLanUrls = (
    port: number,
    protocol: 'http' | 'https' = 'http',
    preferredSubnet?: string | null
  ): string[] => getLanIpv4Addresses(preferredSubnet).map((ip) => `${protocol}://${ip}:${port}`);

  app.get('/api/remote/info', (req: Request, res: Response) => {
    const operatorAllowed = isOperatorCaller(req);
    if (operatorAllowed) {
      res.json({
        pin: remotePin,
        port: PORT,
        lanUrls: getLanUrls(PORT, 'http'),
        httpsPort: boundHttpsPort,
        httpsLanUrls: boundHttpsPort ? getLanUrls(boundHttpsPort, 'https') : [],
        connectedRemotes: remoteStreams.size,
        connectedStageScreens: stageStreams.size,
      });
      return;
    }

    const suppliedPin = String(req.query.pin ?? req.headers['x-lumina-pin'] ?? '');
    if (suppliedPin) {
      const check = verifyRemotePin(req, suppliedPin);
      if (check.rateLimited) {
        res.status(429).json({ error: 'Muitas tentativas de PIN. Aguarde alguns minutos.' });
        return;
      }
      if (check.ok) {
        res.json({
          port: PORT,
          lanUrls: getLanUrls(PORT, 'http'),
          httpsPort: boundHttpsPort,
          httpsLanUrls: boundHttpsPort ? getLanUrls(boundHttpsPort, 'https') : [],
          connectedRemotes: remoteStreams.size,
          connectedStageScreens: stageStreams.size,
        });
        return;
      }
    }

    res.status(403).json({ error: 'Acesso restrito ao operador do Lumina.' });
  });

  app.post('/api/remote/pin/rotate', (req: Request, res: Response) => {
    if (!isOperatorCaller(req)) {
      res.status(403).json({ error: 'Apenas o operador pode gerar um novo PIN.' });
      return;
    }
    remotePin = String(crypto.randomInt(1000, 10000));
    const disconnected = new Set<Response>([...remoteStreams, ...advancedRemoteStreams]);
    for (const client of disconnected) {
      sendSse(client, 'auth_error', { reason: 'pin_rotated' });
      try {
        client.end();
      } catch {
        // already closed
      }
    }
    remoteStreams.clear();
    advancedRemoteStreams.clear();
    broadcastPresence();
    res.json({ pin: remotePin });
  });

  app.get('/api/remote/events', (req: Request, res: Response) => {
    const role = String(req.query.role ?? 'remote');
    const pin = String(req.query.pin ?? '');

    if (role === 'operator') {
      if (!isOperatorCaller(req)) {
        res.status(403).json({ error: 'Acesso restrito ao operador do Lumina.' });
        return;
      }
      if (operatorStreams.size >= MAX_OPERATOR_STREAMS) {
        res.status(503).json({ error: 'Limite de sessões do operador atingido.' });
        return;
      }
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    if (role !== 'operator') {
      const check = verifyRemotePin(req, pin);
      if (!check.ok) {
        sendSse(res, 'auth_error', { reason: check.rateLimited ? 'rate_limited' : 'invalid_pin' });
        res.end();
        return;
      }
      if (remoteStreams.size >= MAX_REMOTE_STREAMS) {
        sendSse(res, 'auth_error', { reason: 'too_many_clients' });
        res.end();
        return;
      }
    }

    const mode = String(req.query.mode ?? 'control');
    const pool = role === 'operator' ? operatorStreams : remoteStreams;
    pool.add(res);
    if (role !== 'operator' && mode === 'advanced') {
      advancedRemoteStreams.add(res);
    }

    if (role !== 'operator') {
      sendSse(res, 'snapshot', latestRemoteSnapshot);
      if (mode === 'advanced') {
        sendSse(res, 'workspace_sync', { slices: latestWorkspaceSlices });
      }
      broadcastPresence();
    } else {
      sendSse(res, 'operator_pin', { pin: remotePin });
      sendSse(res, 'presence', { connectedRemotes: remoteStreams.size });
      sendSse(res, 'stage_presence', { connectedStageScreens: stageStreams.size });
      sendSse(res, 'camera_status', getCameraStatusPayload());
      sendSse(res, 'emet_auth_state', buildEmetAuthSnapshot());
    }

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      clearInterval(heartbeat);
      const removedFromPool = pool.delete(res);
      advancedRemoteStreams.delete(res);
      if (role !== 'operator' && removedFromPool) {
        broadcastPresence();
      }
    };

    const heartbeat = setInterval(() => {
      if (res.writableEnded || res.destroyed) {
        cleanup();
        return;
      }
      try {
        res.write(': ping\n\n');
      } catch {
        cleanup();
      }
    }, 20000);

    req.on('close', cleanup);
    res.on('error', cleanup);
  });

  app.post('/api/remote/state', (req: Request, res: Response) => {
    if (!isOperatorCaller(req)) {
      res.status(403).json({ error: 'Acesso restrito ao operador do Lumina.' });
      return;
    }
    if (req.body !== null && req.body !== undefined && typeof req.body !== 'object') {
      res.status(400).json({ error: 'Snapshot inválido.' });
      return;
    }
    latestRemoteSnapshot = req.body ?? null;
    broadcastToPool(remoteStreams, 'snapshot', latestRemoteSnapshot, broadcastPresence);
    res.json({ ok: true, connectedRemotes: remoteStreams.size });
  });

  app.post('/api/remote/workspace', express.json({ limit: '10mb' }), (req: Request, res: Response) => {
    if (!isOperatorCaller(req)) {
      res.status(403).json({ error: 'Acesso restrito ao operador do Lumina.' });
      return;
    }
    const body = (req.body ?? {}) as { slice?: string; data?: unknown; version?: number };
    const slice = String(body.slice ?? '');
    if (!WORKSPACE_SLICES.has(slice)) {
      res.status(400).json({ error: 'Fatia de estado inválida.' });
      return;
    }
    const prevVersion = latestWorkspaceSlices[slice]?.version ?? 0;
    const nextVersion = typeof body.version === 'number' && Number.isFinite(body.version)
      ? Math.max(prevVersion + 1, Math.round(body.version))
      : prevVersion + 1;
    const entry = { data: body.data ?? null, version: nextVersion, updatedAt: Date.now() };
    latestWorkspaceSlices[slice] = entry;
    let removedRemote = false;
    for (const client of Array.from(advancedRemoteStreams)) {
      if (!sendSse(client, 'workspace_delta', { slice, ...entry })) {
        advancedRemoteStreams.delete(client);
        if (remoteStreams.delete(client)) removedRemote = true;
      }
    }
    if (removedRemote) {
      broadcastPresence();
    }
    res.json({ ok: true, slice, version: nextVersion, advancedClients: advancedRemoteStreams.size });
  });

  app.get('/api/remote/workspace', (req: Request, res: Response) => {
    const pin = String(req.query.pin ?? req.headers['x-lumina-pin'] ?? '');
    const check = verifyRemotePin(req, pin);
    if (!check.ok && !isOperatorCaller(req)) {
      res
        .status(check.rateLimited ? 429 : 401)
        .json({ error: check.rateLimited ? 'Muitas tentativas de PIN.' : 'PIN inválido.' });
      return;
    }
    const reqSlice = String(req.query.slice ?? '');
    if (reqSlice) {
      if (!WORKSPACE_SLICES.has(reqSlice)) {
        res.status(400).json({ error: 'Fatia inválida.' });
        return;
      }
      res.json({ slice: reqSlice, entry: latestWorkspaceSlices[reqSlice] ?? null });
      return;
    }
    res.json({ slices: latestWorkspaceSlices });
  });

  // Read-only LAN SSE Hub for External Stage Return Screens (Musicians, Pulpit, General)
  app.get('/api/stage/events', (req: Request, res: Response) => {
    if (stageStreams.size >= MAX_STAGE_STREAMS) {
      res.status(503).json({ error: 'Limite de telas de retorno atingido.' });
      return;
    }
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    stageStreams.add(res);
    if (latestStagePayload) {
      sendSse(res, 'stage_payload', latestStagePayload);
    }
    broadcastStagePresence();

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      clearInterval(heartbeat);
      if (stageStreams.delete(res)) {
        broadcastStagePresence();
      }
    };

    const heartbeat = setInterval(() => {
      if (res.writableEnded || res.destroyed) {
        cleanup();
        return;
      }
      try {
        res.write(': ping\n\n');
      } catch {
        cleanup();
      }
    }, 20000);

    req.on('close', cleanup);
    res.on('error', cleanup);
  });

  app.post('/api/stage/state', (req: Request, res: Response) => {
    if (!isOperatorCaller(req)) {
      res.status(403).json({ error: 'Acesso restrito ao operador do Lumina.' });
      return;
    }
    const body = req.body;
    if (!body || typeof body !== 'object' || !('liveState' in body)) {
      res.status(400).json({ error: 'Payload de retorno de palco inválido.' });
      return;
    }
    latestStagePayload = body;
    broadcastToPool(stageStreams, 'stage_payload', latestStagePayload, broadcastStagePresence);
    res.json({ ok: true, connectedStageScreens: stageStreams.size });
  });

  // Musician-driven global song transposition (strictly validated & rate-limited)
  const stageTransposeRateMap = new Map<string, { count: number; resetAt: number }>();
  const SAFE_SONG_ID_RE = /^[A-Za-z0-9._:-]{1,120}$/;

  app.post('/api/stage/transpose', (req: Request, res: Response) => {
    const rawPin = String(req.headers['x-lumina-pin'] ?? req.query.pin ?? '').trim();
    const secFetchSite = String(req.headers['sec-fetch-site'] ?? '').toLowerCase();
    const origin = String(req.headers.origin ?? '');
    const host = String(req.headers.host ?? '');
    let sameOrigin = secFetchSite === 'same-origin';
    if (!sameOrigin && origin && host) {
      try {
        sameOrigin = new URL(origin).host === host;
      } catch {
        sameOrigin = false;
      }
    }
    const remoteAddr = String(req.socket?.remoteAddress ?? '').replace(/^::ffff:/, '');
    const isPrivateLan =
      !IS_CLOUD_HOSTED &&
      (/^(10\.|192\.168\.|127\.|172\.(1[6-9]|2\d|3[01])\.)/.test(remoteAddr) || remoteAddr === '::1');
    const pinAllowed = rawPin ? verifyRemotePin(req, rawPin).ok : false;
    if (!isOperatorCaller(req) && !pinAllowed && !isPrivateLan && !sameOrigin) {
      res.status(403).json({ error: 'Acesso não autorizado para alterar o tom.' });
      return;
    }

    const ipKey = getRateLimitKey(req);
    const now = Date.now();
    const bucket = stageTransposeRateMap.get(ipKey);
    if (bucket && bucket.resetAt > now && bucket.count >= 90) {
      res.status(429).json({ error: 'Muitas alterações de tom em sequência. Aguarde um instante.' });
      return;
    }
    if (!bucket || bucket.resetAt <= now) {
      if (stageTransposeRateMap.size >= 200) {
        const oldest = stageTransposeRateMap.keys().next().value;
        if (oldest !== undefined) stageTransposeRateMap.delete(oldest);
      }
      stageTransposeRateMap.set(ipKey, { count: 1, resetAt: now + 60_000 });
    } else {
      bucket.count += 1;
    }

    const body = (req.body ?? {}) as {
      songId?: unknown;
      semitones?: unknown;
      preferFlats?: unknown;
    };
    const songId = typeof body.songId === 'string' ? body.songId.trim() : '';
    const semitones = Number(body.semitones);
    const preferFlats = typeof body.preferFlats === 'boolean' ? body.preferFlats : undefined;

    if (
      !SAFE_SONG_ID_RE.test(songId) ||
      !Number.isInteger(semitones) ||
      semitones < -11 ||
      semitones > 11
    ) {
      res.status(400).json({ error: 'Parâmetros de transposição inválidos.' });
      return;
    }

    const payload = { songId, semitones, ...(preferFlats !== undefined ? { preferFlats } : {}) };
    broadcastToPool(operatorStreams, 'stage_transpose', payload);
    res.json({ ok: true, ...payload });
  });

  // Stage-driven auto-listen toggle (strictly authorized, validated & rate-limited)
  const stageAutoListenRateMap = new Map<string, { count: number; resetAt: number }>();

  app.post('/api/stage/auto-listen', (req: Request, res: Response) => {
    const rawPin = String(req.headers['x-lumina-pin'] ?? req.query.pin ?? '').trim();
    const secFetchSite = String(req.headers['sec-fetch-site'] ?? '').toLowerCase();
    const origin = String(req.headers.origin ?? '');
    const host = String(req.headers.host ?? '');
    let sameOrigin = secFetchSite === 'same-origin';
    if (!sameOrigin && origin && host) {
      try {
        sameOrigin = new URL(origin).host === host;
      } catch {
        sameOrigin = false;
      }
    }
    const remoteAddr = String(req.socket?.remoteAddress ?? '').replace(/^::ffff:/, '');
    const isPrivateLan =
      !IS_CLOUD_HOSTED &&
      (/^(10\.|192\.168\.|127\.|172\.(1[6-9]|2\d|3[01])\.)/.test(remoteAddr) || remoteAddr === '::1');
    const pinAllowed = rawPin ? verifyRemotePin(req, rawPin).ok : false;
    if (!isOperatorCaller(req) && !pinAllowed && !isPrivateLan && !sameOrigin) {
      res.status(403).json({ error: 'Acesso não autorizado para controlar a escuta automática.' });
      return;
    }

    const ipKey = getRateLimitKey(req);
    const now = Date.now();
    const bucket = stageAutoListenRateMap.get(ipKey);
    if (bucket && bucket.resetAt > now && bucket.count >= 60) {
      res.status(429).json({ error: 'Muitos comandos de escuta em sequência. Aguarde um instante.' });
      return;
    }
    if (!bucket || bucket.resetAt <= now) {
      if (stageAutoListenRateMap.size >= 200) {
        const oldest = stageAutoListenRateMap.keys().next().value;
        if (oldest !== undefined) stageAutoListenRateMap.delete(oldest);
      }
      stageAutoListenRateMap.set(ipKey, { count: 1, resetAt: now + 60_000 });
    } else {
      bucket.count += 1;
    }

    const body = (req.body ?? {}) as { enabled?: unknown; toggle?: unknown };
    const enabled = typeof body.enabled === 'boolean' ? body.enabled : undefined;
    const toggle = typeof body.toggle === 'boolean' ? body.toggle : undefined;
    if (enabled === undefined && toggle === undefined) {
      res.status(400).json({ error: 'Parâmetros inválidos para escuta automática.' });
      return;
    }

    const payload = {
      ...(enabled !== undefined ? { enabled } : {}),
      ...(toggle !== undefined ? { toggle } : {}),
    };
    broadcastToPool(operatorStreams, 'stage_auto_listen', payload);
    res.json({ ok: true, ...payload });
  });

  // Stage-driven suggested-verse action (preview / project / dismiss)
  const stageVerseActionRateMap = new Map<string, { count: number; resetAt: number }>();

  app.post('/api/stage/verse-action', (req: Request, res: Response) => {
    const rawPin = String(req.headers['x-lumina-pin'] ?? req.query.pin ?? '').trim();
    const secFetchSite = String(req.headers['sec-fetch-site'] ?? '').toLowerCase();
    const origin = String(req.headers.origin ?? '');
    const host = String(req.headers.host ?? '');
    let sameOrigin = secFetchSite === 'same-origin';
    if (!sameOrigin && origin && host) {
      try {
        sameOrigin = new URL(origin).host === host;
      } catch {
        sameOrigin = false;
      }
    }
    const remoteAddr = String(req.socket?.remoteAddress ?? '').replace(/^::ffff:/, '');
    const isPrivateLan =
      !IS_CLOUD_HOSTED &&
      (/^(10\.|192\.168\.|127\.|172\.(1[6-9]|2\d|3[01])\.)/.test(remoteAddr) || remoteAddr === '::1');
    const pinAllowed = rawPin ? verifyRemotePin(req, rawPin).ok : false;
    if (!isOperatorCaller(req) && !pinAllowed && !isPrivateLan && !sameOrigin) {
      res.status(403).json({ error: 'Acesso não autorizado para acionar versículos.' });
      return;
    }

    const ipKey = getRateLimitKey(req);
    const now = Date.now();
    const bucket = stageVerseActionRateMap.get(ipKey);
    if (bucket && bucket.resetAt > now && bucket.count >= 60) {
      res.status(429).json({ error: 'Muitas ações de versículo em sequência. Aguarde um instante.' });
      return;
    }
    if (!bucket || bucket.resetAt <= now) {
      if (stageVerseActionRateMap.size >= 200) {
        const oldest = stageVerseActionRateMap.keys().next().value;
        if (oldest !== undefined) stageVerseActionRateMap.delete(oldest);
      }
      stageVerseActionRateMap.set(ipKey, { count: 1, resetAt: now + 60_000 });
    } else {
      bucket.count += 1;
    }

    const body = (req.body ?? {}) as {
      action?: unknown;
      verse?: {
        id?: unknown;
        bookId?: unknown;
        chapter?: unknown;
        startVerse?: unknown;
        endVerse?: unknown;
        translation?: unknown;
        sourceTranslation?: unknown;
        text?: unknown;
      };
    };
    const action = body.action;
    if (action !== 'preview' && action !== 'project' && action !== 'dismiss') {
      res.status(400).json({ error: 'Ação de versículo inválida.' });
      return;
    }

    let safeVerse:
      | {
          id?: string;
          bookId: number;
          chapter: number;
          startVerse: number;
          endVerse?: number;
          translation: string;
          sourceTranslation?: string;
          text?: string;
        }
      | undefined;

    if (action !== 'dismiss') {
      const v = body.verse;
      const bookId = Number(v?.bookId);
      const chapter = Number(v?.chapter);
      const startVerse = Number(v?.startVerse);
      const endVerse = v?.endVerse !== undefined ? Number(v.endVerse) : undefined;
      if (
        !Number.isInteger(bookId) ||
        bookId < 1 ||
        bookId > 66 ||
        !Number.isInteger(chapter) ||
        chapter < 1 ||
        chapter > 150 ||
        !Number.isInteger(startVerse) ||
        startVerse < 1 ||
        startVerse > 200
      ) {
        res.status(400).json({ error: 'Referência bíblica inválida.' });
        return;
      }
      const allowedTrans = new Set(['NVI', 'NVT', 'ARA', 'ARC', 'ACF', 'KJA', 'NAA', 'NTLH', 'KJF', 'AA']);
      const tr = typeof v?.translation === 'string' && allowedTrans.has(v.translation) ? v.translation : 'NVI';
      const srcTr =
        typeof v?.sourceTranslation === 'string' && allowedTrans.has(v.sourceTranslation)
          ? v.sourceTranslation
          : undefined;
      safeVerse = {
        ...(typeof v?.id === 'string' && v.id.length <= 80 ? { id: v.id } : {}),
        bookId,
        chapter,
        startVerse,
        ...(endVerse && Number.isInteger(endVerse) && endVerse >= startVerse && endVerse <= 200
          ? { endVerse }
          : {}),
        translation: tr,
        ...(srcTr ? { sourceTranslation: srcTr } : {}),
        ...(typeof v?.text === 'string' && v.text.length <= 2400 ? { text: v.text } : {}),
      };
    } else if (typeof body.verse?.id === 'string' && body.verse.id.length <= 80) {
      safeVerse = {
        id: body.verse.id,
        bookId: 1,
        chapter: 1,
        startVerse: 1,
        translation: 'NVI',
      };
    }

    const payload = { action, ...(safeVerse ? { verse: safeVerse } : {}) };
    broadcastToPool(operatorStreams, 'stage_verse_action', payload);
    res.json({ ok: true, ...payload });
  });

  app.post('/api/remote/command', (req: Request, res: Response) => {
    const { pin, command } = (req.body ?? {}) as { pin?: string; command?: { action?: string; index?: number } };
    const check = verifyRemotePin(req, String(pin ?? ''));
    if (!check.ok) {
      res
        .status(check.rateLimited ? 429 : 401)
        .json({ error: check.rateLimited ? 'Muitas tentativas de PIN. Aguarde alguns minutos.' : 'PIN inválido.' });
      return;
    }
    const allowed = new Set([
      'NEXT',
      'PREV',
      'JUMP',
      'TOGGLE_BLACKOUT',
      'TOGGLE_CLEAR',
      'TOGGLE_LOGO',
      'CLEAR_LIVE',
      'SET_AUTO_LISTEN',
      'TOGGLE_AUTO_LISTEN',
      'OPEN_SUGGESTED_VERSE',
      'PROJECT_SUGGESTED_VERSE',
      'DISMISS_SUGGESTED_VERSE',
      'SELECT_SERVICE',
      'ACTIVATE_SERVICE_ITEM',
      'NEXT_SERVICE_ITEM',
      'PROJECT_SONG',
      'IMPORT_AND_PROJECT_SONG',
      'PROJECT_BIBLE',
      'TOGGLE_AUTO_SPLIT',
      'PROJECT_OUTLINE',
      'PROJECT_SERMON_SLIDE',
      'PROJECT_MEDIA',
      'MEDIA_CONTROL',
      'PROJECT_PIX',
      'PROJECT_INSTAGRAM',
      'PROJECT_NOTICE',
      'SET_LOWER_THIRD',
      'TOGGLE_CAROUSEL',
      'SET_COUNTDOWN',
      'PREACHER_TIMER',
      'SEND_STAGE_ALERT',
      'SET_LIVE_CAMERA',
      'IG_LIVE_UPDATE_CONFIG',
      'IG_LIVE_START',
      'IG_LIVE_STOP',
      'UPDATE_SETTINGS',
      'DMX_TRIGGER_SCENE',
      'DMX_TOGGLE_BLACKOUT',
      'DMX_SET_MASTER',
      'DMX_SET_FADE',
      'DMX_SET_CHASE_TRANSITION',
      'DMX_TOGGLE_CHASE_PAUSE',
      'DMX_SET_AUTO_CYCLE',
      'DMX_AUTO_CYCLE_STEP',
      'DMX_SET_SCOPE_COLOR',
      'DMX_SAVE_SCENE',
      'DMX_UPDATE_SCENE',
      'DMX_DUPLICATE_SCENE',
      'DMX_REORDER_SCENE',
      'DMX_FLASH_HOLD',
      'DMX_FLASH_RELEASE',
      'DMX_SAVE_FLASH_BUTTONS',
      'DMX_DELETE_SCENE',
      'DMX_TOGGLE_CHASE',
      'DMX_SAVE_CHASE',
      'DMX_DELETE_CHASE',
      'DMX_SET_AUTOMATION',
      'DMX_UPDATE_CONFIG',
      'ESCALAS_TOGGLE_ASSIGNMENT',
      'UPSERT_TEAM_MEMBER',
      'DELETE_TEAM_MEMBER',
      'UPSERT_SCHEDULE_ROSTER',
      'DELETE_SCHEDULE_ROSTER',
      'UPSERT_SONG',
      'DELETE_SONG',
      'UPSERT_SERVICE',
      'DELETE_SERVICE',
      'ADD_SERVICE_ITEM',
      'REMOVE_SERVICE_ITEM',
      'MOVE_SERVICE_ITEM',
      'UPSERT_OUTLINE',
      'DELETE_OUTLINE',
      'UPSERT_NOTICE',
      'DELETE_NOTICE',
      'DELETE_MEDIA',
      'UPDATE_PIX_CONFIG',
      'UPDATE_INSTAGRAM_CONFIG',
      'UPSERT_CUSTOM_THEME',
      'DELETE_CUSTOM_THEME',
      'STUDIO_UPSERT_ART',
      'STUDIO_DELETE_ART',
      'STUDIO_PUBLISH_ART',
      'STUDIO_UNPUBLISH_ART',
      'STUDIO_UPSERT_PLAYLIST',
      'STUDIO_DELETE_PLAYLIST',
      'STUDIO_PROJECT_ART',
      'STUDIO_SET_ART_916',
      'STUDIO_TOGGLE_LOOP',
      'STUDIO_UPDATE_BRAND_KIT',
      'UPDATE_FULL_SETTINGS',
      'TOGGLE_BASIC_MODE',
    ]);
    if (!command || typeof command.action !== 'string' || !allowed.has(command.action)) {
      res.status(400).json({ error: 'Comando inválido.' });
      return;
    }
    broadcastToPool(operatorStreams, 'command', command);
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // Live Camera Multi-Slot Relay (PC Webcam + Celular 1 + Celular 2)
  // ---------------------------------------------------------------------------
  type CameraSlotId = 'local' | 'remote-1' | 'remote-2';
  const CAMERA_SLOT_IDS: CameraSlotId[] = ['remote-1', 'remote-2', 'local'];

  interface CameraSlotMeta {
    active: boolean;
    source: CameraSlotId;
    label: string;
    hasAudio: boolean;
    updatedAt: number;
    frameSeq: number;
  }
  interface RtcBroadcasterInfo {
    sessionId: string;
    source: CameraSlotId;
    label: string;
    hasAudio: boolean;
    updatedAt: number;
  }
  interface RtcSignalMessage {
    from?: string;
    sessionId?: string;
    type: string;
    payload: unknown;
  }
  interface CameraSlotState {
    latestFrame: Buffer | null;
    streamClients: Set<Response>;
    meta: CameraSlotMeta;
    rtcBroadcaster: RtcBroadcasterInfo | null;
    rtcToBroadcaster: RtcSignalMessage[];
    rtcToViewer: Map<string, RtcSignalMessage[]>;
    rtcViewerSeen: Map<string, number>;
  }

  const normalizeCameraSlot = (raw: unknown, fallback: CameraSlotId = 'remote-1'): CameraSlotId => {
    if (raw === 'local') return 'local';
    if (raw === 'remote-2') return 'remote-2';
    if (raw === 'remote-1' || raw === 'remote') return 'remote-1';
    return fallback;
  };

  const defaultLabelForSlot = (slot: CameraSlotId): string => {
    if (slot === 'local') return 'Câmera do PC';
    if (slot === 'remote-2') return 'Celular 2 (Wi-Fi)';
    return 'Celular 1 (Wi-Fi)';
  };

  const makeSlotState = (slot: CameraSlotId): CameraSlotState => ({
    latestFrame: null,
    streamClients: new Set<Response>(),
    meta: {
      active: false,
      source: slot,
      label: '',
      hasAudio: false,
      updatedAt: 0,
      frameSeq: 0,
    },
    rtcBroadcaster: null,
    rtcToBroadcaster: [],
    rtcToViewer: new Map<string, RtcSignalMessage[]>(),
    rtcViewerSeen: new Map<string, number>(),
  });

  const cameraSlots: Record<CameraSlotId, CameraSlotState> = {
    'remote-1': makeSlotState('remote-1'),
    'remote-2': makeSlotState('remote-2'),
    local: makeSlotState('local'),
  };
  const legacyCameraStreamClients = new Set<Response>();
  let pruneIgPreviewState: (() => void) | null = null;

  const clearSlotRtc = (slotState: CameraSlotState) => {
    slotState.rtcBroadcaster = null;
    slotState.rtcToBroadcaster = [];
    slotState.rtcToViewer.clear();
    slotState.rtcViewerSeen.clear();
  };

  const pruneStaleRtcViewers = (slotState: CameraSlotState) => {
    if (slotState.rtcViewerSeen.size === 0) return;
    const now = Date.now();
    for (const [vid, ts] of slotState.rtcViewerSeen.entries()) {
      if (now - ts > 15000) {
        slotState.rtcViewerSeen.delete(vid);
        slotState.rtcToViewer.delete(vid);
      }
    }
  };

  const getActiveRtcBroadcasterForSlot = (slot: CameraSlotId): RtcBroadcasterInfo | null => {
    const slotState = cameraSlots[slot];
    if (slotState.rtcBroadcaster && Date.now() - slotState.rtcBroadcaster.updatedAt > 12000) {
      clearSlotRtc(slotState);
    }
    return slotState.rtcBroadcaster;
  };

  const findSlotBySessionId = (sessionId: string): CameraSlotId | null => {
    if (!sessionId) return null;
    for (const id of CAMERA_SLOT_IDS) {
      const b = getActiveRtcBroadcasterForSlot(id);
      if (b && b.sessionId === sessionId) return id;
    }
    return null;
  };

  const refreshSlotStaleness = (slot: CameraSlotId): boolean => {
    const slotState = cameraSlots[slot];
    const rtc = getActiveRtcBroadcasterForSlot(slot);
    if (slotState.meta.active && !rtc && Date.now() - slotState.meta.updatedAt > 6000) {
      slotState.meta.active = false;
      slotState.meta.hasAudio = false;
      slotState.latestFrame = null;
      return true;
    }
    if (!slotState.meta.active && slotState.latestFrame) {
      slotState.latestFrame = null;
    }
    return false;
  };

  const pickPrimaryActiveSlot = (): CameraSlotId | null => {
    for (const id of CAMERA_SLOT_IDS) {
      refreshSlotStaleness(id);
      if (cameraSlots[id].meta.active) return id;
    }
    return null;
  };

  const getCameraStatusPayload = () => {
    for (const id of CAMERA_SLOT_IDS) {
      refreshSlotStaleness(id);
    }
    const primaryId = pickPrimaryActiveSlot();
    const primaryMeta = primaryId ? cameraSlots[primaryId].meta : cameraSlots['remote-1'].meta;
    const legacySource: 'remote' | 'local' = primaryMeta.source === 'local' ? 'local' : 'remote';
    return {
      active: primaryId !== null,
      source: legacySource,
      label: primaryId ? primaryMeta.label : '',
      hasAudio: primaryId ? Boolean(primaryMeta.hasAudio) : false,
      updatedAt: primaryId ? primaryMeta.updatedAt : 0,
      frameSeq: primaryId ? primaryMeta.frameSeq : 0,
      slots: {
        'remote-1': { ...cameraSlots['remote-1'].meta },
        'remote-2': { ...cameraSlots['remote-2'].meta },
        local: { ...cameraSlots.local.meta },
      },
    };
  };

  const broadcastCameraStatus = () => {
    const payload = getCameraStatusPayload();
    broadcastToPool(operatorStreams, 'camera_status', payload);
  };

  const cameraStaleTimer = setInterval(() => {
    let changed = false;
    for (const id of CAMERA_SLOT_IDS) {
      if (refreshSlotStaleness(id)) changed = true;
      pruneStaleRtcViewers(cameraSlots[id]);
    }
    pruneIgPreviewState?.();
    if (changed) {
      broadcastCameraStatus();
    }
  }, 3000);
  cameraStaleTimer.unref?.();

  const MJPEG_CRLF = Buffer.from('\r\n');

  const writeMjpegFrame = (client: Response, frame: Buffer) => {
    const header = Buffer.from(
      `--lumina-frame\r\nContent-Type: image/jpeg\r\nContent-Length: ${frame.length}\r\n\r\n`
    );
    client.write(Buffer.concat([header, frame, MJPEG_CRLF]));
  };

  const fanoutMjpegFrame = (clients: Set<Response>, frame: Buffer) => {
    for (const client of clients) {
      try {
        if (client.writableEnded || client.destroyed) {
          clients.delete(client);
          continue;
        }
        // Drop frame for congested/slow clients so they always jump to the latest live frame
        if (client.writableLength > 0) {
          continue;
        }
        writeMjpegFrame(client, frame);
      } catch {
        clients.delete(client);
      }
    }
  };

  app.post(
    '/api/camera/frame',
    express.raw({
      type: ['image/jpeg', 'image/webp', 'application/octet-stream'],
      limit: '2mb',
    }),
    (req: Request, res: Response) => {
      const slot = normalizeCameraSlot(req.query.slot ?? req.query.source, 'remote-1');
      if (slot === 'local') {
        if (!isOperatorCaller(req)) {
          res.status(403).json({ error: 'Apenas o operador pode enviar câmera local.' });
          return;
        }
      } else {
        const check = verifyRemotePin(req, String(req.query.pin ?? ''));
        if (!check.ok) {
          res.status(check.rateLimited ? 429 : 401).json({ error: 'PIN inválido.' });
          return;
        }
      }
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'Frame inválido.' });
        return;
      }

      const slotState = cameraSlots[slot];
      const label = String(req.query.label ?? defaultLabelForSlot(slot)).slice(0, 64);
      const changedMeta = !slotState.meta.active || slotState.meta.label !== label;

      slotState.latestFrame = req.body;
      slotState.meta = {
        active: true,
        source: slot,
        label,
        hasAudio: Boolean(slotState.meta.hasAudio),
        updatedAt: Date.now(),
        frameSeq: slotState.meta.frameSeq + 1,
      };

      fanoutMjpegFrame(slotState.streamClients, req.body);
      if (pickPrimaryActiveSlot() === slot) {
        fanoutMjpegFrame(legacyCameraStreamClients, req.body);
      }

      if (changedMeta) {
        broadcastCameraStatus();
      }

      const legacyListeners =
        pickPrimaryActiveSlot() === slot ? legacyCameraStreamClients.size : 0;
      res.json({ ok: true, slot, mjpegListeners: slotState.streamClients.size + legacyListeners });
    }
  );

  app.post('/api/camera/stop', (req: Request, res: Response) => {
    const rawSource = req.query.slot ?? req.query.source;
    const explicitSlot =
      rawSource === 'local' || rawSource === 'remote' || rawSource === 'remote-1' || rawSource === 'remote-2'
        ? normalizeCameraSlot(rawSource)
        : null;

    if (explicitSlot === 'remote-1' || explicitSlot === 'remote-2') {
      const check = verifyRemotePin(req, String(req.query.pin ?? ''));
      if (!check.ok) {
        res.status(check.rateLimited ? 429 : 401).json({ error: 'PIN inválido.' });
        return;
      }
    } else if (!isOperatorCaller(req)) {
      res.status(403).json({ error: 'Apenas o operador pode encerrar a câmera local.' });
      return;
    }

    const targets = explicitSlot ? [explicitSlot] : CAMERA_SLOT_IDS;
    let changed = false;
    for (const id of targets) {
      const slotState = cameraSlots[id];
      if (slotState.meta.active || slotState.latestFrame || slotState.rtcBroadcaster) {
        slotState.meta.active = false;
        slotState.meta.hasAudio = false;
        slotState.latestFrame = null;
        clearSlotRtc(slotState);
        changed = true;
      }
    }
    if (changed) {
      broadcastCameraStatus();
    }
    res.json({ ok: true });
  });

  const isAuthorizedCameraOrOperator = (
    req: Request,
    explicitPin?: string
  ): { ok: boolean; rateLimited: boolean } => {
    if (isOperatorCaller(req)) return { ok: true, rateLimited: false };
    const candidatePin = String(
      explicitPin ?? req.query.pin ?? req.headers['x-lumina-pin'] ?? ''
    ).trim();
    if (candidatePin) {
      return verifyRemotePin(req, candidatePin);
    }
    return { ok: false, rateLimited: false };
  };

  app.get('/api/camera/status', (req: Request, res: Response) => {
    const auth = isAuthorizedCameraOrOperator(req);
    if (!auth.ok) {
      res.status(auth.rateLimited ? 429 : 401).json({ error: 'Acesso à câmera requer operador ou PIN válido.' });
      return;
    }
    res.json(getCameraStatusPayload());
  });

  app.get('/api/camera/latest.jpg', (req: Request, res: Response) => {
    const auth = isAuthorizedCameraOrOperator(req);
    if (!auth.ok) {
      res.status(auth.rateLimited ? 429 : 401).json({ error: 'Acesso à câmera requer operador ou PIN válido.' });
      return;
    }
    const rawSlot = req.query.slot ?? req.query.source;
    const targetSlot = rawSlot
      ? normalizeCameraSlot(rawSlot)
      : pickPrimaryActiveSlot();
    if (!targetSlot) {
      res.status(404).end();
      return;
    }
    refreshSlotStaleness(targetSlot);
    const slotState = cameraSlots[targetSlot];
    if (!slotState.latestFrame || !slotState.meta.active) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.send(slotState.latestFrame);
  });

  app.get('/api/camera/stream', (req: Request, res: Response) => {
    const auth = isAuthorizedCameraOrOperator(req);
    if (!auth.ok) {
      res.status(auth.rateLimited ? 429 : 401).json({ error: 'Acesso à câmera requer operador ou PIN válido.' });
      return;
    }
    const rawSlot = req.query.slot ?? req.query.source;
    const targetPool = rawSlot
      ? cameraSlots[normalizeCameraSlot(rawSlot)].streamClients
      : legacyCameraStreamClients;
    if (targetPool.size >= MAX_MJPEG_CLIENTS) {
      res.status(503).json({ error: 'Limite de visualizações simultâneas de câmera atingido.' });
      return;
    }

    req.socket?.setNoDelay?.(true);
    res.socket?.setNoDelay?.(true);
    res.setHeader('Content-Type', 'multipart/x-mixed-replace; boundary=lumina-frame');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const detach = () => {
      targetPool.delete(res);
    };

    if (rawSlot) {
      const slot = normalizeCameraSlot(rawSlot);
      const slotState = cameraSlots[slot];
      slotState.streamClients.add(res);
      refreshSlotStaleness(slot);
      if (slotState.latestFrame && slotState.meta.active) {
        try {
          writeMjpegFrame(res, slotState.latestFrame);
        } catch {
          detach();
          return;
        }
      }
      req.on('close', detach);
      res.on('error', detach);
      return;
    }

    legacyCameraStreamClients.add(res);
    const primaryId = pickPrimaryActiveSlot();
    if (primaryId && cameraSlots[primaryId].latestFrame) {
      try {
        writeMjpegFrame(res, cameraSlots[primaryId].latestFrame!);
      } catch {
        detach();
        return;
      }
    }
    req.on('close', detach);
    res.on('error', detach);
  });

  app.post('/api/camera/rtc/broadcaster', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const slot = normalizeCameraSlot(body.slot ?? body.source, 'remote-1');
    if (slot === 'local') {
      if (!isOperatorCaller(req)) {
        res.status(403).json({ error: 'Apenas o operador pode transmitir câmera local.' });
        return;
      }
    } else {
      const check = verifyRemotePin(req, String(body.pin ?? ''));
      if (!check.ok) {
        res.status(check.rateLimited ? 429 : 401).json({ error: 'PIN inválido.' });
        return;
      }
    }
    const sessionId = String(body.sessionId ?? '').slice(0, 64);
    if (!sessionId) {
      res.status(400).json({ error: 'sessionId obrigatório.' });
      return;
    }
    const label = String(body.label ?? defaultLabelForSlot(slot)).slice(0, 64);
    const hasAudio = Boolean(body.hasAudio);
    const slotState = cameraSlots[slot];

    if (slotState.rtcBroadcaster?.sessionId !== sessionId) {
      slotState.rtcToBroadcaster = [];
      slotState.rtcToViewer.clear();
    }
    slotState.rtcBroadcaster = { sessionId, source: slot, label, hasAudio, updatedAt: Date.now() };

    const changedMeta =
      !slotState.meta.active ||
      slotState.meta.label !== label ||
      slotState.meta.hasAudio !== hasAudio;
    slotState.meta = {
      active: true,
      source: slot,
      label,
      hasAudio,
      updatedAt: Date.now(),
      frameSeq: slotState.meta.frameSeq + 1,
    };
    if (changedMeta) {
      broadcastCameraStatus();
    }

    const legacyListeners = pickPrimaryActiveSlot() === slot ? legacyCameraStreamClients.size : 0;
    res.json({ ok: true, slot, mjpegListeners: slotState.streamClients.size + legacyListeners });
  });

  app.post('/api/camera/rtc/stop', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const sessionId = String(body.sessionId ?? '');
    const rawSlot = body.slot ?? body.source;
    const matchedBySession = findSlotBySessionId(sessionId);
    const explicitSlot =
      rawSlot === 'local' || rawSlot === 'remote' || rawSlot === 'remote-1' || rawSlot === 'remote-2'
        ? normalizeCameraSlot(rawSlot)
        : matchedBySession;

    const rawPin = String(body.pin ?? '');
    let pinOk = false;
    if (rawPin) {
      const check = verifyRemotePin(req, rawPin);
      if (check.rateLimited) {
        res.status(429).json({ error: 'Muitas tentativas de PIN. Aguarde alguns minutos.' });
        return;
      }
      pinOk = check.ok;
    }
    const matchesActiveSession = Boolean(matchedBySession);
    if (!isOperatorCaller(req) && !pinOk && !matchesActiveSession) {
      res.status(403).json({ error: 'Não autorizado.' });
      return;
    }

    const targets = explicitSlot ? [explicitSlot] : CAMERA_SLOT_IDS;
    let changed = false;
    for (const id of targets) {
      const slotState = cameraSlots[id];
      if (!sessionId || slotState.rtcBroadcaster?.sessionId === sessionId) {
        if (slotState.rtcBroadcaster) {
          clearSlotRtc(slotState);
          changed = true;
        }
        if (slotState.meta.active && !slotState.latestFrame) {
          slotState.meta.active = false;
          slotState.meta.hasAudio = false;
          changed = true;
        }
      }
    }
    if (changed) {
      broadcastCameraStatus();
    }
    res.json({ ok: true });
  });

  app.post('/api/camera/rtc/viewer-join', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const auth = isAuthorizedCameraOrOperator(req, String(body.pin ?? ''));
    if (!auth.ok) {
      res.status(auth.rateLimited ? 429 : 401).json({ error: 'Acesso à câmera requer operador ou PIN válido.' });
      return;
    }
    const viewerId = String(body.viewerId ?? '').slice(0, 64);
    if (!viewerId) {
      res.status(400).json({ error: 'viewerId obrigatório.' });
      return;
    }
    const rawSlot = body.slot ?? body.source;
    let targetSlot: CameraSlotId | null = null;
    if (rawSlot) {
      targetSlot = normalizeCameraSlot(rawSlot);
    } else {
      targetSlot = pickPrimaryActiveSlot() ?? 'remote-1';
    }
    const active = getActiveRtcBroadcasterForSlot(targetSlot);
    if (!active) {
      res.json({ ok: true, broadcaster: null });
      return;
    }
    const slotState = cameraSlots[targetSlot];
    if (slotState.rtcToViewer.size >= 64 && !slotState.rtcToViewer.has(viewerId)) {
      const oldest = slotState.rtcToViewer.keys().next().value;
      if (oldest !== undefined) {
        slotState.rtcToViewer.delete(oldest);
        slotState.rtcViewerSeen.delete(oldest);
      }
    }
    slotState.rtcViewerSeen.set(viewerId, Date.now());
    slotState.rtcToViewer.set(viewerId, []);
    slotState.rtcToBroadcaster.push({ from: viewerId, type: 'viewer_join', payload: null });
    if (slotState.rtcToBroadcaster.length > 200) slotState.rtcToBroadcaster.shift();
    res.json({
      ok: true,
      broadcaster: { sessionId: active.sessionId, source: active.source, label: active.label },
    });
  });

  app.post('/api/camera/rtc/signal', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const role = body.role === 'broadcaster' ? 'broadcaster' : 'viewer';
    const sessionId = String(body.sessionId ?? '').slice(0, 64);
    const viewerId = String(body.viewerId ?? '').slice(0, 64);
    const type = String(body.type ?? '').slice(0, 32);
    const payload = body.payload ?? null;
    if (!viewerId || !ALLOWED_RTC_SIGNAL_TYPES.has(type)) {
      res.status(400).json({ error: 'Sinal inválido.' });
      return;
    }

    const rawSlot = body.slot ?? body.source;
    const slot: CameraSlotId =
      findSlotBySessionId(sessionId) ??
      (rawSlot ? normalizeCameraSlot(rawSlot) : 'remote-1');
    const slotState = cameraSlots[slot];
    const active = getActiveRtcBroadcasterForSlot(slot);

    if (role === 'broadcaster') {
      if (!active || active.sessionId !== sessionId) {
        res.status(403).json({ error: 'Sessão de transmissão inválida.' });
        return;
      }
      if (slotState.rtcToViewer.size >= 64 && !slotState.rtcToViewer.has(viewerId)) {
        const oldest = slotState.rtcToViewer.keys().next().value;
        if (oldest !== undefined) {
          slotState.rtcToViewer.delete(oldest);
          slotState.rtcViewerSeen.delete(oldest);
        }
      }
      const queue = slotState.rtcToViewer.get(viewerId) ?? [];
      queue.push({ sessionId, type, payload });
      if (queue.length > 120) queue.shift();
      slotState.rtcToViewer.set(viewerId, queue);
      slotState.rtcViewerSeen.set(viewerId, Date.now());
    } else if (active && (!sessionId || active.sessionId === sessionId)) {
      const auth = isAuthorizedCameraOrOperator(req, String(body.pin ?? ''));
      if (!auth.ok) {
        res.status(auth.rateLimited ? 429 : 401).json({ error: 'Acesso à câmera requer operador ou PIN válido.' });
        return;
      }
      slotState.rtcViewerSeen.set(viewerId, Date.now());
      slotState.rtcToBroadcaster.push({ from: viewerId, type, payload });
      if (slotState.rtcToBroadcaster.length > 200) slotState.rtcToBroadcaster.shift();
    }
    res.json({ ok: true });
  });

  app.get('/api/camera/rtc/poll', (req: Request, res: Response) => {
    const role = req.query.role === 'broadcaster' ? 'broadcaster' : 'viewer';
    const rawSlot = req.query.slot ?? req.query.source;

    if (role === 'broadcaster') {
      const sessionId = String(req.query.sessionId ?? '');
      const slot =
        findSlotBySessionId(sessionId) ??
        (rawSlot ? normalizeCameraSlot(rawSlot) : 'remote-1');
      const slotState = cameraSlots[slot];
      const active = getActiveRtcBroadcasterForSlot(slot);
      if (active && active.sessionId === sessionId) {
        active.updatedAt = Date.now();
        const wasActive = slotState.meta.active;
        const audioChanged = slotState.meta.hasAudio !== active.hasAudio;
        slotState.meta.active = true;
        slotState.meta.source = active.source;
        slotState.meta.label = active.label;
        slotState.meta.hasAudio = active.hasAudio;
        slotState.meta.updatedAt = Date.now();
        if (!wasActive || audioChanged) broadcastCameraStatus();

        const messages = slotState.rtcToBroadcaster;
        slotState.rtcToBroadcaster = [];
        const legacyListeners =
          pickPrimaryActiveSlot() === slot ? legacyCameraStreamClients.size : 0;
        res.json({ messages, mjpegListeners: slotState.streamClients.size + legacyListeners });
        return;
      }
      res.json({ messages: [], mjpegListeners: 0 });
      return;
    }

    const auth = isAuthorizedCameraOrOperator(req);
    if (!auth.ok) {
      res.status(auth.rateLimited ? 429 : 401).json({ error: 'Acesso à câmera requer operador ou PIN válido.' });
      return;
    }
    const targetSlot: CameraSlotId = rawSlot
      ? normalizeCameraSlot(rawSlot)
      : (pickPrimaryActiveSlot() ?? 'remote-1');
    const slotState = cameraSlots[targetSlot];
    const active = getActiveRtcBroadcasterForSlot(targetSlot);
    const viewerId = String(req.query.viewerId ?? '').slice(0, 64);
    if (viewerId && slotState.rtcToViewer.has(viewerId)) {
      slotState.rtcViewerSeen.set(viewerId, Date.now());
    }
    const messages = slotState.rtcToViewer.get(viewerId) ?? [];
    if (messages.length > 0) {
      slotState.rtcToViewer.set(viewerId, []);
    }
    res.json({
      messages,
      broadcaster: active
        ? { sessionId: active.sessionId, source: active.source, label: active.label }
        : null,
    });
  });

  // ---------------------------------------------------------------------------
  // PC -> Phone 9:16 Live Return Preview Relay (dedicated WebRTC + tiny JPEG fallback)
  // ---------------------------------------------------------------------------
  let igPreviewBroadcaster: { sessionId: string; source: 'local'; label: string; updatedAt: number } | null = null;
  let igPreviewToBroadcaster: Array<{ from: string; type: string; payload: unknown }> = [];
  const igPreviewToViewer = new Map<string, Array<{ sessionId: string; type: string; payload: unknown }>>();
  const igPreviewViewerSeen = new Map<string, number>();
  let latestIgPreviewFrame: Buffer | null = null;

  const getActiveIgPreviewBroadcaster = () => {
    if (igPreviewBroadcaster && Date.now() - igPreviewBroadcaster.updatedAt > 12000) {
      igPreviewBroadcaster = null;
      igPreviewToBroadcaster = [];
      igPreviewToViewer.clear();
      latestIgPreviewFrame = null;
    }
    return igPreviewBroadcaster;
  };

  const countActiveIgPreviewViewers = () => {
    const now = Date.now();
    for (const [vid, ts] of igPreviewViewerSeen.entries()) {
      if (now - ts > 4500) {
        igPreviewViewerSeen.delete(vid);
        igPreviewToViewer.delete(vid);
      }
    }
    return igPreviewViewerSeen.size;
  };

  pruneIgPreviewState = () => {
    getActiveIgPreviewBroadcaster();
    countActiveIgPreviewViewers();
    if (!igPreviewBroadcaster && igPreviewViewerSeen.size === 0 && latestIgPreviewFrame) {
      latestIgPreviewFrame = null;
    }
  };

  app.post(
    '/api/ig-preview/frame',
    express.raw({
      type: ['image/jpeg', 'image/webp', 'application/octet-stream'],
      limit: '512kb',
    }),
    (req: Request, res: Response) => {
      if (!isOperatorCaller(req)) {
        res.status(403).json({ error: 'Apenas o operador pode enviar prévia.' });
        return;
      }
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'Frame inválido.' });
        return;
      }
      latestIgPreviewFrame = req.body;
      res.json({ ok: true, activeViewers: countActiveIgPreviewViewers() });
    }
  );

  app.get('/api/ig-preview/latest.jpg', (req: Request, res: Response) => {
    const check = verifyRemotePin(req, String(req.query.pin ?? ''));
    if (!check.ok) {
      res.status(check.rateLimited ? 429 : 401).json({ error: 'PIN inválido.' });
      return;
    }
    if (!latestIgPreviewFrame) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.send(latestIgPreviewFrame);
  });

  app.post('/api/ig-preview/rtc/broadcaster', (req: Request, res: Response) => {
    if (!isOperatorCaller(req)) {
      res.status(403).json({ error: 'Apenas o operador pode transmitir prévia.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const sessionId = String(body.sessionId ?? '').slice(0, 64);
    if (!sessionId) {
      res.status(400).json({ error: 'sessionId obrigatório.' });
      return;
    }
    if (!igPreviewBroadcaster || igPreviewBroadcaster.sessionId !== sessionId) {
      igPreviewToBroadcaster = [];
      igPreviewToViewer.clear();
    }
    igPreviewBroadcaster = {
      sessionId,
      source: 'local',
      label: String(body.label ?? 'Prévia Live IG').slice(0, 64),
      updatedAt: Date.now(),
    };
    res.json({ ok: true, mjpegListeners: 0, activeViewers: countActiveIgPreviewViewers() });
  });

  app.post('/api/ig-preview/rtc/stop', (req: Request, res: Response) => {
    if (!isOperatorCaller(req)) {
      res.status(403).json({ error: 'Apenas o operador pode encerrar prévia.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const sessionId = String(body.sessionId ?? '');
    if (!sessionId || igPreviewBroadcaster?.sessionId === sessionId) {
      igPreviewBroadcaster = null;
      igPreviewToBroadcaster = [];
      igPreviewToViewer.clear();
      latestIgPreviewFrame = null;
    }
    res.json({ ok: true });
  });

  app.post('/api/ig-preview/rtc/viewer-join', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const check = verifyRemotePin(req, String(body.pin ?? ''));
    if (!check.ok) {
      res.status(check.rateLimited ? 429 : 401).json({ error: 'PIN inválido.' });
      return;
    }
    const viewerId = String(body.viewerId ?? '').slice(0, 64);
    if (!viewerId) {
      res.status(400).json({ error: 'viewerId obrigatório.' });
      return;
    }
    if (igPreviewViewerSeen.size >= 64 && !igPreviewViewerSeen.has(viewerId)) {
      const oldest = igPreviewViewerSeen.keys().next().value;
      if (oldest !== undefined) {
        igPreviewViewerSeen.delete(oldest);
        igPreviewToViewer.delete(oldest);
      }
    }
    igPreviewViewerSeen.set(viewerId, Date.now());
    const active = getActiveIgPreviewBroadcaster();
    if (!active) {
      res.json({ ok: true, broadcaster: null });
      return;
    }
    igPreviewToViewer.set(viewerId, []);
    igPreviewToBroadcaster.push({ from: viewerId, type: 'viewer_join', payload: null });
    if (igPreviewToBroadcaster.length > 200) igPreviewToBroadcaster.shift();
    res.json({
      ok: true,
      broadcaster: { sessionId: active.sessionId, source: active.source, label: active.label },
    });
  });

  app.post('/api/ig-preview/rtc/signal', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const role = body.role === 'broadcaster' ? 'broadcaster' : 'viewer';
    if (role === 'broadcaster') {
      if (!isOperatorCaller(req)) {
        res.status(403).json({ error: 'Apenas o operador pode sinalizar prévia.' });
        return;
      }
    } else {
      const check = verifyRemotePin(req, String(body.pin ?? ''));
      if (!check.ok) {
        res.status(check.rateLimited ? 429 : 401).json({ error: 'PIN inválido.' });
        return;
      }
    }
    const sessionId = String(body.sessionId ?? '').slice(0, 64);
    const viewerId = String(body.viewerId ?? '').slice(0, 64);
    const type = String(body.type ?? '').slice(0, 32);
    const payload = body.payload !== undefined ? body.payload : null;
    if (!viewerId || !ALLOWED_RTC_SIGNAL_TYPES.has(type)) {
      res.status(400).json({ error: 'Sinal inválido.' });
      return;
    }

    if (role === 'broadcaster') {
      const queue = igPreviewToViewer.get(viewerId) ?? [];
      queue.push({ sessionId, type, payload });
      if (queue.length > 120) queue.shift();
      igPreviewToViewer.set(viewerId, queue);
    } else {
      igPreviewViewerSeen.set(viewerId, Date.now());
      const active = getActiveIgPreviewBroadcaster();
      if (active && (!sessionId || active.sessionId === sessionId)) {
        igPreviewToBroadcaster.push({ from: viewerId, type, payload });
        if (igPreviewToBroadcaster.length > 200) igPreviewToBroadcaster.shift();
      }
    }
    res.json({ ok: true });
  });

  app.get('/api/ig-preview/rtc/poll', (req: Request, res: Response) => {
    const role = req.query.role === 'broadcaster' ? 'broadcaster' : 'viewer';
    const active = getActiveIgPreviewBroadcaster();

    if (role === 'broadcaster') {
      if (!isOperatorCaller(req)) {
        res.status(403).json({ error: 'Apenas o operador pode consultar fila de prévia.' });
        return;
      }
      const sessionId = String(req.query.sessionId ?? '');
      const activeViewers = countActiveIgPreviewViewers();
      if (active && active.sessionId === sessionId) {
        active.updatedAt = Date.now();
        const messages = igPreviewToBroadcaster;
        igPreviewToBroadcaster = [];
        res.json({ messages, mjpegListeners: 0, activeViewers });
        return;
      }
      res.json({ messages: [], mjpegListeners: 0, activeViewers });
      return;
    }

    const check = verifyRemotePin(req, String(req.query.pin ?? ''));
    if (!check.ok) {
      res.status(check.rateLimited ? 429 : 401).json({ error: 'PIN inválido.' });
      return;
    }
    const viewerId = String(req.query.viewerId ?? '');
    if (viewerId) {
      igPreviewViewerSeen.set(viewerId, Date.now());
    }
    const messages = igPreviewToViewer.get(viewerId) ?? [];
    if (messages.length > 0) {
      igPreviewToViewer.set(viewerId, []);
    }
    res.json({
      messages,
      broadcaster: active
        ? { sessionId: active.sessionId, source: active.source, label: active.label }
        : null,
    });
  });

  // ---------------------------------------------------------------------------
  // Emet App LAN Bridge (Auto-Discovery + Mandatory Operator Authorization)
  // ---------------------------------------------------------------------------
  interface EmetPairRequestRecord {
    requestId: string;
    clientId: string;
    deviceName: string;
    ip: string;
    status: 'pending' | 'approved' | 'rejected';
    token?: string;
    createdAt: number;
    updatedAt: number;
  }

  interface EmetAuthorizedRecord {
    token: string;
    clientId: string;
    deviceName: string;
    ip: string;
    approvedAt: number;
    lastSeenAt: number;
  }

  const EMET_DISCOVERY_UDP_PORT = 37920;
  const emetPairRequests = new Map<string, EmetPairRequestRecord>();
  const emetAuthorizedClients = new Map<string, EmetAuthorizedRecord>();

  const buildEmetAuthSnapshot = () => ({
    operatorKey: emetOperatorSecret,
    pending: Array.from(emetPairRequests.values())
      .filter((r) => r.status === 'pending')
      .sort((a, b) => a.createdAt - b.createdAt)
      .map(({ requestId, clientId, deviceName, ip, createdAt }) => ({
        requestId,
        clientId,
        deviceName,
        ip,
        createdAt,
      })),
    authorized: Array.from(emetAuthorizedClients.values())
      .sort((a, b) => b.approvedAt - a.approvedAt)
      .map(({ clientId, deviceName, ip, approvedAt, lastSeenAt }) => ({
        clientId,
        deviceName,
        ip,
        approvedAt,
        lastSeenAt,
      })),
  });

  const broadcastEmetAuthState = () => {
    const snap = buildEmetAuthSnapshot();
    for (const op of operatorStreams) {
      sendSse(op, 'emet_auth_state', snap);
    }
  };

  const extractClientIp = (req: Request): string => {
    const raw = IS_CLOUD_HOSTED
      ? String(req.headers['x-forwarded-for'] ?? req.socket.remoteAddress ?? '').split(',')[0]
      : String(req.socket.remoteAddress ?? '');
    return raw.replace(/^::ffff:/, '').trim() || 'Rede Local';
  };

  const extractEmetToken = (req: Request): string => {
    const auth = String(req.headers.authorization ?? '').trim();
    if (auth.toLowerCase().startsWith('bearer ')) {
      return auth.slice(7).trim();
    }
    const headerTok = String(req.headers['x-emet-token'] ?? '').trim();
    if (headerTok) return headerTok;
    const bodyTok =
      req.body && typeof req.body === 'object' && 'token' in req.body
        ? String((req.body as { token?: unknown }).token ?? '').trim()
        : '';
    return bodyTok;
  };

  const getAuthorizedEmetClient = (req: Request): EmetAuthorizedRecord | null => {
    const token = extractEmetToken(req);
    if (!token) return null;
    const client = emetAuthorizedClients.get(token);
    if (!client) return null;
    client.lastSeenAt = Date.now();
    return client;
  };

  const requireAuthorizedEmet = (req: Request, res: Response): EmetAuthorizedRecord | null => {
    const client = getAuthorizedEmetClient(req);
    if (!client) {
      res.status(401).json({
        ok: false,
        code: 'UNAUTHORIZED',
        error:
          'Conexão remota do Emet não autorizada. Solicite autorização em POST /api/emet/pair e peça ao operador do Lumina para aprovar.',
      });
      return null;
    }
    return client;
  };

  // Operator-only pairing management routes (no wildcard CORS)
  const isOperatorAuthorized = (req: Request): boolean => {
    return safeEqualSecret(String(req.headers['x-operator-key'] ?? ''), emetOperatorSecret);
  };

  app.get('/api/emet/clients', (req: Request, res: Response) => {
    if (!isOperatorAuthorized(req)) {
      res.status(403).json({ error: 'Acesso restrito ao operador do Lumina.' });
      return;
    }
    res.json(buildEmetAuthSnapshot());
  });

  app.post('/api/emet/authorize', (req: Request, res: Response) => {
    if (!isOperatorAuthorized(req)) {
      res.status(403).json({ error: 'Acesso restrito ao operador do Lumina.' });
      return;
    }
    const { requestId, approved } = (req.body ?? {}) as {
      requestId?: string;
      approved?: boolean;
    };
    const record = emetPairRequests.get(String(requestId ?? ''));
    if (!record) {
      res.status(404).json({ error: 'Solicitação de conexão não encontrada.' });
      return;
    }
    record.updatedAt = Date.now();
    if (approved) {
      // Revoke any previous token for the same clientId so each approval issues a clean token
      for (const [tok, existing] of emetAuthorizedClients.entries()) {
        if (existing.clientId === record.clientId) {
          emetAuthorizedClients.delete(tok);
        }
      }
      const token = crypto.randomBytes(24).toString('hex');
      record.status = 'approved';
      record.token = token;
      emetAuthorizedClients.set(token, {
        token,
        clientId: record.clientId,
        deviceName: record.deviceName,
        ip: record.ip,
        approvedAt: Date.now(),
        lastSeenAt: Date.now(),
      });
    } else {
      record.status = 'rejected';
      record.token = undefined;
    }
    broadcastEmetAuthState();
    res.json({ ok: true, status: record.status });
  });

  app.post('/api/emet/revoke', (req: Request, res: Response) => {
    if (!isOperatorAuthorized(req)) {
      res.status(403).json({ error: 'Acesso restrito ao operador do Lumina.' });
      return;
    }
    const { clientId } = (req.body ?? {}) as { clientId?: string };
    const target = String(clientId ?? '');
    for (const [tok, client] of emetAuthorizedClients.entries()) {
      if (client.clientId === target) {
        emetAuthorizedClients.delete(tok);
      }
    }
    for (const reqRecord of emetPairRequests.values()) {
      if (reqRecord.clientId === target && reqRecord.status === 'approved') {
        reqRecord.status = 'rejected';
        reqRecord.token = undefined;
        reqRecord.updatedAt = Date.now();
      }
    }
    broadcastEmetAuthState();
    res.json({ ok: true });
  });

  // Public Emet Bridge routes (CORS + PNA enabled for LAN auto-discovery and pairing)
  const emetCors = (req: Request, res: Response, next: () => void) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization, X-Emet-Token, X-Lumina-Pin, Accept, Origin, X-Requested-With, Cache-Control, Range'
    );
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  };

  app.use('/api/emet', emetCors);
  app.use('/emet', emetCors);
  app.use('/api/discover', emetCors);

  const buildDiscoveryPayload = (client: EmetAuthorizedRecord | null) => ({
    ok: true,
    app: 'Lumina Worship',
    name: 'Lumina Worship',
    service: 'emet-bridge',
    protocol: 'emet-bridge-v1',
    pairingRequired: true,
    authorized: Boolean(client),
    port: PORT,
    discoveryUdpPort: EMET_DISCOVERY_UDP_PORT,
    lanUrls: getLanUrls(PORT),
    operatorConnected: operatorStreams.size > 0,
    translations: Array.from(SUPPORTED_BIBLE_TRANSLATIONS),
    liveSnapshot: client ? latestRemoteSnapshot : null,
  });

  app.get(
    ['/api/emet/discover', '/emet/discover', '/api/discover', '/api/emet'],
    (req: Request, res: Response) => {
      const client = getAuthorizedEmetClient(req);
      res.json(buildDiscoveryPayload(client));
    }
  );

  app.get(['/api/emet/status', '/emet/status'], (req: Request, res: Response) => {
    const client = getAuthorizedEmetClient(req);
    res.json(buildDiscoveryPayload(client));
  });

  const emetPairRateMap = new Map<string, { count: number; resetAt: number }>();
  const EMET_PAIR_WINDOW_MS = 5 * 60 * 1000;
  const EMET_PAIR_MAX_REQUESTS = 10;

  app.post('/api/emet/pair', (req: Request, res: Response) => {
    const ipKey = getRateLimitKey(req);
    const now = Date.now();
    const bucket = emetPairRateMap.get(ipKey);
    if (bucket && bucket.resetAt > now && bucket.count >= EMET_PAIR_MAX_REQUESTS) {
      res.status(429).json({ error: 'Muitas solicitações de pareamento. Aguarde alguns minutos.' });
      return;
    }
    if (!bucket || bucket.resetAt <= now) {
      if (emetPairRateMap.size >= 200) {
        const oldest = emetPairRateMap.keys().next().value;
        if (oldest !== undefined) emetPairRateMap.delete(oldest);
      }
      emetPairRateMap.set(ipKey, { count: 1, resetAt: now + EMET_PAIR_WINDOW_MS });
    } else {
      bucket.count += 1;
    }

    const body = (req.body ?? {}) as { clientId?: string; deviceName?: string };
    const ip = extractClientIp(req);
    const clientId =
      String(body.clientId ?? '').trim().slice(0, 80) ||
      `emet-${crypto.createHash('sha1').update(ip).digest('hex').slice(0, 10)}`;
    const deviceName = String(body.deviceName ?? '').trim().slice(0, 60) || `Emet (${ip})`;

    // Always require explicit operator authorization for every connection attempt
    const existingPending = Array.from(emetPairRequests.values()).find(
      (r) => r.clientId === clientId && r.status === 'pending' && Date.now() - r.createdAt < 120000
    );
    if (existingPending) {
      existingPending.deviceName = deviceName;
      existingPending.ip = ip;
      existingPending.updatedAt = Date.now();
      res.status(202).json({
        ok: true,
        status: 'pending',
        requestId: existingPending.requestId,
        clientId,
        deviceName,
      });
      return;
    }

    const requestId = crypto.randomUUID();
    const record: EmetPairRequestRecord = {
      requestId,
      clientId,
      deviceName,
      ip,
      status: 'pending',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    emetPairRequests.set(requestId, record);
    // Keep map bounded
    if (emetPairRequests.size > 50) {
      const oldestKey = emetPairRequests.keys().next().value;
      if (oldestKey) emetPairRequests.delete(oldestKey);
    }

    for (const op of operatorStreams) {
      sendSse(op, 'emet_pair_request', {
        requestId,
        clientId,
        deviceName,
        ip,
        createdAt: record.createdAt,
      });
    }
    broadcastEmetAuthState();

    res.status(202).json({
      ok: true,
      status: 'pending',
      requestId,
      clientId,
      deviceName,
    });
  });

  app.get('/api/emet/pair/:requestId', (req: Request, res: Response) => {
    const requestId = String(req.params.requestId ?? '');
    const record = emetPairRequests.get(requestId);
    if (!record) {
      res.status(404).json({ ok: false, status: 'expired', error: 'Solicitação não encontrada.' });
      return;
    }
    if (record.status === 'approved') {
      const callerIp = extractClientIp(req);
      if (record.ip && callerIp && record.ip !== callerIp) {
        res.status(403).json({
          ok: false,
          status: 'forbidden',
          error: 'A solicitação de pareamento pertence a outro dispositivo.',
        });
        return;
      }
      if (record.token) {
        const deliveredToken = record.token;
        record.token = undefined;
        record.updatedAt = Date.now();
        res.json({
          ok: true,
          status: 'approved',
          requestId: record.requestId,
          clientId: record.clientId,
          deviceName: record.deviceName,
          token: deliveredToken,
        });
        return;
      }
      res.json({
        ok: true,
        status: 'approved',
        requestId: record.requestId,
        clientId: record.clientId,
        deviceName: record.deviceName,
        alreadyDelivered: true,
      });
      return;
    }
    if (record.status === 'rejected') {
      res.status(403).json({
        ok: false,
        status: 'rejected',
        requestId: record.requestId,
        error: 'Conexão recusada ou revogada pelo operador do Lumina.',
      });
      return;
    }
    res.json({
      ok: true,
      status: 'pending',
      requestId: record.requestId,
      clientId: record.clientId,
      deviceName: record.deviceName,
    });
  });

  app.post('/api/emet/outline', (req: Request, res: Response) => {
    if (!requireAuthorizedEmet(req, res)) return;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const title = String(body.title ?? '').trim();
    if (!title) {
      res.status(400).json({ error: 'Campo "title" obrigatório para enviar esboço.' });
      return;
    }
    for (const op of operatorStreams) {
      sendSse(op, 'emet_outline', body);
    }
    res.json({ ok: true, delivered: operatorStreams.size > 0 });
  });

  app.post('/api/emet/project-verse', (req: Request, res: Response) => {
    if (!requireAuthorizedEmet(req, res)) return;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const hasRef = typeof body.reference === 'string' && body.reference.trim().length > 0;
    const hasCoords = Number.isInteger(Number(body.bookId)) && Number.isInteger(Number(body.chapter));
    if (!hasRef && !hasCoords) {
      res
        .status(400)
        .json({ error: 'Envie "reference" (ex: "Jo 3:16") ou "bookId" e "chapter".' });
      return;
    }
    for (const op of operatorStreams) {
      sendSse(op, 'emet_verse', body);
    }
    res.json({ ok: true, delivered: operatorStreams.size > 0 });
  });

  app.post('/api/emet/project-slide', (req: Request, res: Response) => {
    if (!requireAuthorizedEmet(req, res)) return;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const headline = String(body.headline ?? '').trim();
    if (!headline) {
      res.status(400).json({ error: 'Campo "headline" obrigatório para projetar slide.' });
      return;
    }
    for (const op of operatorStreams) {
      sendSse(op, 'emet_slide', body);
    }
    res.json({ ok: true, delivered: operatorStreams.size > 0 });
  });

  app.post('/api/emet/command', (req: Request, res: Response) => {
    if (!requireAuthorizedEmet(req, res)) return;
    const body = (req.body ?? {}) as { action?: string; index?: number };
    const rawAction = String(body.action ?? '').toUpperCase();
    const aliasMap: Record<string, string> = {
      NEXT: 'NEXT',
      PREV: 'PREV',
      JUMP: 'JUMP',
      BLACKOUT: 'TOGGLE_BLACKOUT',
      TOGGLE_BLACKOUT: 'TOGGLE_BLACKOUT',
      CLEAR: 'TOGGLE_CLEAR',
      TOGGLE_CLEAR: 'TOGGLE_CLEAR',
      LOGO: 'TOGGLE_LOGO',
      TOGGLE_LOGO: 'TOGGLE_LOGO',
    };
    const mapped = aliasMap[rawAction];
    if (!mapped) {
      res.status(400).json({ error: 'Ação inválida.' });
      return;
    }
    const command =
      mapped === 'JUMP' && typeof body.index === 'number'
        ? { action: 'JUMP', index: body.index }
        : { action: mapped };
    for (const op of operatorStreams) {
      sendSse(op, 'command', command);
    }
    res.json({ ok: true, delivered: operatorStreams.size > 0 });
  });

  // LAN Wi-Fi full backup transfer (send / receive with temporary 6-digit code)
  registerBackupTransferRoutes(app, {
    getPort: () => PORT,
    getLanUrls,
    operatorStreams,
    sendSse,
  });

  // Direct mobile remote media upload (images & videos streamed to temp disk)
  registerRemoteMediaRoutes(app, {
    getRemotePin: () => remotePin,
    operatorStreams,
    sendSse,
    verifyRemotePin,
  });

  // Start lightweight UDP broadcast discovery responder for instant auto-detection by Emet
  try {
    const udpSocket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    udpSocket.on('error', () => {
      // ignore UDP bind failure in restricted sandboxes
    });
    udpSocket.on('listening', () => {
      try {
        udpSocket.setBroadcast(true);
      } catch {
        // ignore if not supported in container
      }
    });
    udpSocket.on('message', (msg, rinfo) => {
      const text = msg.toString('utf8').trim().toLowerCase();
      // Require an explicit discovery keyword to avoid amplifying arbitrary/empty LAN UDP packets
      const isDiscovery =
        text.length > 0 &&
        text.length <= 256 &&
        (text.includes('discover') ||
          text.includes('lumina') ||
          text.includes('emet') ||
          text.includes('worship') ||
          text.includes('bridge') ||
          text === 'ping');
      if (!isDiscovery) return;

      const reply = Buffer.from(
        JSON.stringify({
          ok: true,
          app: 'Lumina Worship',
          name: 'Lumina Worship',
          service: 'emet-bridge',
          protocol: 'emet-bridge-v1',
          pairingRequired: true,
          port: PORT,
          lanUrls: getLanUrls(PORT),
        })
      );
      udpSocket.send(reply, rinfo.port, rinfo.address, () => {});
    });
    udpSocket.bind(EMET_DISCOVERY_UDP_PORT, '0.0.0.0');
  } catch {
    // ignore UDP socket errors
  }

  const httpServer = http.createServer(app);

  if (!IS_PROD) {
    if (process.env.K_SERVICE) {
      process.env.DISABLE_HMR = 'true';
    }
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html') || filePath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          }
        },
      })
    );
    app.use((_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Lumina Worship server running at http://0.0.0.0:${PORT}`);
  });

  // Companion local LAN HTTPS server (allows mobile camera access on local Wi-Fi without cloud hosting)
  if (!process.env.K_SERVICE) {
    void (async () => {
      try {
        const lanIps = getLanIpv4Addresses();
        const altNames = [
          { type: 2 as const, value: 'localhost' },
          { type: 7 as const, ip: '127.0.0.1' },
          ...lanIps.map((ip) => ({ type: 7 as const, ip })),
        ];
        const pems = await selfsigned.generate(
          [{ name: 'commonName', value: 'Lumina Worship Local' }],
          {
            notAfterDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
            keySize: 2048,
            algorithm: 'sha256',
            extensions: [
              { name: 'basicConstraints', cA: false },
              { name: 'keyUsage', digitalSignature: true, keyEncipherment: true },
              { name: 'extKeyUsage', serverAuth: true },
              { name: 'subjectAltName', altNames },
            ],
          }
        );
        if (!pems?.private || !pems?.cert) return;

        const httpsServer = https.createServer({ key: pems.private, cert: pems.cert }, app);
        const preferredHttpsPort = PORT + 443;
        const tryListenHttps = (targetPort: number) => {
          httpsServer.once('error', (err: NodeJS.ErrnoException) => {
            if (err?.code === 'EADDRINUSE' && targetPort !== 0) {
              tryListenHttps(0);
            }
          });
          httpsServer.listen(targetPort, '0.0.0.0', () => {
            const addr = httpsServer.address();
            boundHttpsPort = typeof addr === 'object' && addr ? addr.port : targetPort;
            console.log(`Lumina Worship local HTTPS active at https://0.0.0.0:${boundHttpsPort}`);
          });
        };
        tryListenHttps(preferredHttpsPort);
      } catch {
        // Optional companion HTTPS server — ignore errors in restricted environments
      }
    })();
  }
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
