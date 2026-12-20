import { BIBLE_BOOKS } from './bibleBooks';
import { BIBLE_TRANSLATIONS } from './bibleTranslations';
import type { BibleTranslation, BibleVerse } from '../types/worship';

const CHAPTER_CACHE_PREFIX = 'lumina_bible_ch_v1_';
const IDB_NAME = 'lumina_offline_bible';
const IDB_VERSION = 1;
const STORE_CHAPTERS = 'chapters';
const STORE_META = 'meta';
const TOTAL_CANONICAL_BOOKS = 66;
const TOTAL_CANONICAL_CHAPTERS = 1189;

interface OfflineChapterRecord {
  key: string;
  translation: BibleTranslation;
  bookId: number;
  chapter: number;
  verses: BibleVerse[];
}

export interface OfflineBibleMetaRecord {
  translation: BibleTranslation;
  booksDone: number;
  totalBooks: number;
  chaptersCount: number;
  complete: boolean;
  downloadedAt: number;
}

export interface OfflineBibleDownloadProgress {
  translation: BibleTranslation;
  booksDone: number;
  totalBooks: number;
  chaptersDone: number;
  totalChapters: number;
  currentBookName: string;
  phase: 'downloading' | 'saving' | 'done';
}

export interface OfflineKeywordResult {
  bookId: number;
  chapter: number;
  verse: number;
  text: string;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openOfflineBibleDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB indisponível neste navegador.'));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_CHAPTERS)) {
        const store = db.createObjectStore(STORE_CHAPTERS, { keyPath: 'key' });
        store.createIndex('by_translation', 'translation', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'translation' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error('Erro ao abrir banco offline da Bíblia.'));
    };
  });

  return dbPromise;
}

async function getChapterFromIdb(key: string): Promise<BibleVerse[] | null> {
  try {
    const db = await openOfflineBibleDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_CHAPTERS, 'readonly');
      const req = tx.objectStore(STORE_CHAPTERS).get(key);
      req.onsuccess = () => {
        const rec = req.result as OfflineChapterRecord | undefined;
        resolve(rec && Array.isArray(rec.verses) && rec.verses.length > 0 ? rec.verses : null);
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function putChaptersBatchInIdb(records: OfflineChapterRecord[]): Promise<void> {
  if (records.length === 0) return;
  const db = await openOfflineBibleDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_CHAPTERS, 'readwrite');
    const store = tx.objectStore(STORE_CHAPTERS);
    for (const rec of records) {
      store.put(rec);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Falha ao gravar capítulos offline.'));
    tx.onabort = () => reject(tx.error ?? new Error('Gravação offline cancelada.'));
  });
}

async function putMetaInIdb(meta: OfflineBibleMetaRecord): Promise<void> {
  const db = await openOfflineBibleDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readwrite');
    tx.objectStore(STORE_META).put(meta);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Falha ao salvar metadados offline.'));
  });
}

export async function getOfflineBibleStatusMap(): Promise<
  Record<BibleTranslation, OfflineBibleMetaRecord>
> {
  const initial = {} as Record<BibleTranslation, OfflineBibleMetaRecord>;
  for (const tr of BIBLE_TRANSLATIONS) {
    initial[tr.id] = {
      translation: tr.id,
      booksDone: 0,
      totalBooks: TOTAL_CANONICAL_BOOKS,
      chaptersCount: 0,
      complete: false,
      downloadedAt: 0,
    };
  }

  try {
    const db = await openOfflineBibleDb();
    const metas = await new Promise<OfflineBibleMetaRecord[]>((resolve) => {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).getAll();
      req.onsuccess = () => resolve((req.result as OfflineBibleMetaRecord[]) ?? []);
      req.onerror = () => resolve([]);
    });

    for (const m of metas) {
      if (m && m.translation && initial[m.translation]) {
        initial[m.translation] = {
          ...initial[m.translation],
          ...m,
        };
      }
    }
  } catch {
    // ignore if IDB unavailable
  }

  return initial;
}

export async function isTranslationOfflineReady(translation: BibleTranslation): Promise<boolean> {
  try {
    const db = await openOfflineBibleDb();
    return await new Promise<boolean>((resolve) => {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).get(translation);
      req.onsuccess = () => {
        const rec = req.result as OfflineBibleMetaRecord | undefined;
        resolve(Boolean(rec?.complete));
      };
      req.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}

export async function deleteOfflineBibleTranslation(translation: BibleTranslation): Promise<void> {
  const db = await openOfflineBibleDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_CHAPTERS, STORE_META], 'readwrite');
    const chaptersStore = tx.objectStore(STORE_CHAPTERS);
    const metaStore = tx.objectStore(STORE_META);
    metaStore.delete(translation);

    const index = chaptersStore.index('by_translation');
    const range = IDBKeyRange.only(translation);
    const cursorReq = index.openCursor(range);
    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result;
      if (cursor) {
        cursor.delete();
        cursor.continue();
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Erro ao remover Bíblia offline.'));
  });
}

function normalizeSearchText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export async function searchOfflineBible(
  translation: BibleTranslation,
  query: string,
  limit = 60
): Promise<OfflineKeywordResult[]> {
  const needle = normalizeSearchText(query.trim());
  if (needle.length < 3) return [];

  const db = await openOfflineBibleDb();
  const matches: OfflineKeywordResult[] = [];

  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_CHAPTERS, 'readonly');
    const index = tx.objectStore(STORE_CHAPTERS).index('by_translation');
    const range = IDBKeyRange.only(translation);
    const req = index.openCursor(range);

    req.onsuccess = () => {
      const cursor = req.result;
      if (!cursor || matches.length >= limit) {
        resolve();
        return;
      }
      const record = cursor.value as OfflineChapterRecord;
      for (const v of record.verses) {
        if (normalizeSearchText(v.text).includes(needle)) {
          matches.push({
            bookId: record.bookId,
            chapter: record.chapter,
            verse: v.verse,
            text: v.text,
          });
          if (matches.length >= limit) {
            resolve();
            return;
          }
        }
      }
      cursor.continue();
    };
    req.onerror = () => resolve();
  });

  return matches.sort((a, b) => a.bookId - b.bookId || a.chapter - b.chapter || a.verse - b.verse);
}

export async function downloadFullBibleTranslation(
  translation: BibleTranslation,
  onProgress: (progress: OfflineBibleDownloadProgress) => void,
  signal?: AbortSignal
): Promise<OfflineBibleMetaRecord> {
  if (signal?.aborted) {
    throw new DOMException('Download cancelado.', 'AbortError');
  }

  // Fast single-bundle download for NVI and ACF
  if (translation === 'NVI' || translation === 'ACF') {
    onProgress({
      translation,
      booksDone: 0,
      totalBooks: TOTAL_CANONICAL_BOOKS,
      chaptersDone: 0,
      totalChapters: TOTAL_CANONICAL_CHAPTERS,
      currentBookName: 'Baixando pacote completo...',
      phase: 'downloading',
    });

    const resp = await fetch(`/api/bible/bundle/${translation}`, { signal });
    if (!resp.ok) {
      throw new Error(`Não foi possível baixar o pacote ${translation}.`);
    }

    const data = (await resp.json()) as {
      books?: Array<{
        bookId: number;
        chapters: Array<{ chapter: number; verses: BibleVerse[] }>;
      }>;
    };

    const books = data.books ?? [];
    if (books.length < TOTAL_CANONICAL_BOOKS) {
      throw new Error(`Pacote ${translation} incompleto.`);
    }

    let chaptersDone = 0;
    const batchSize = 6;
    for (let i = 0; i < books.length; i += batchSize) {
      if (signal?.aborted) {
        throw new DOMException('Download cancelado.', 'AbortError');
      }
      const slice = books.slice(i, i + batchSize);
      const records: OfflineChapterRecord[] = [];
      for (const b of slice) {
        for (const ch of b.chapters) {
          records.push({
            key: `${translation}:${b.bookId}:${ch.chapter}`,
            translation,
            bookId: b.bookId,
            chapter: ch.chapter,
            verses: ch.verses,
          });
          chaptersDone++;
        }
      }
      await putChaptersBatchInIdb(records);
      const lastBookId = slice[slice.length - 1]?.bookId ?? i + 1;
      const bookMeta = BIBLE_BOOKS.find((b) => b.id === lastBookId);
      onProgress({
        translation,
        booksDone: Math.min(i + slice.length, TOTAL_CANONICAL_BOOKS),
        totalBooks: TOTAL_CANONICAL_BOOKS,
        chaptersDone,
        totalChapters: TOTAL_CANONICAL_CHAPTERS,
        currentBookName: bookMeta?.name ?? `Livro ${lastBookId}`,
        phase: 'saving',
      });
    }

    const meta: OfflineBibleMetaRecord = {
      translation,
      booksDone: TOTAL_CANONICAL_BOOKS,
      totalBooks: TOTAL_CANONICAL_BOOKS,
      chaptersCount: chaptersDone,
      complete: true,
      downloadedAt: Date.now(),
    };
    await putMetaInIdb(meta);

    onProgress({
      translation,
      booksDone: TOTAL_CANONICAL_BOOKS,
      totalBooks: TOTAL_CANONICAL_BOOKS,
      chaptersDone,
      totalChapters: TOTAL_CANONICAL_CHAPTERS,
      currentBookName: 'Concluído',
      phase: 'done',
    });
    return meta;
  }

  // Book-by-book download for the remaining 13 translations (resumable & cancellable)
  let chaptersDone = 0;
  for (let idx = 0; idx < BIBLE_BOOKS.length; idx++) {
    if (signal?.aborted) {
      throw new DOMException('Download cancelado.', 'AbortError');
    }

    const book = BIBLE_BOOKS[idx];
    onProgress({
      translation,
      booksDone: idx,
      totalBooks: TOTAL_CANONICAL_BOOKS,
      chaptersDone,
      totalChapters: TOTAL_CANONICAL_CHAPTERS,
      currentBookName: book.name,
      phase: 'downloading',
    });

    const resp = await fetch(`/api/bible/book/${translation}/${book.id}`, { signal });
    if (!resp.ok) {
      throw new Error(`Falha ao baixar ${book.name} (${translation}).`);
    }

    const payload = (await resp.json()) as {
      chapters?: Record<string, BibleVerse[]>;
    };

    const chaptersObj = payload.chapters ?? {};
    const records: OfflineChapterRecord[] = [];
    for (const [chStr, verses] of Object.entries(chaptersObj)) {
      const chNum = Number(chStr);
      if (Number.isInteger(chNum) && Array.isArray(verses) && verses.length > 0) {
        records.push({
          key: `${translation}:${book.id}:${chNum}`,
          translation,
          bookId: book.id,
          chapter: chNum,
          verses,
        });
      }
    }

    await putChaptersBatchInIdb(records);
    chaptersDone += records.length;

    const booksDone = idx + 1;
    const isLast = booksDone === TOTAL_CANONICAL_BOOKS;
    await putMetaInIdb({
      translation,
      booksDone,
      totalBooks: TOTAL_CANONICAL_BOOKS,
      chaptersCount: chaptersDone,
      complete: isLast,
      downloadedAt: Date.now(),
    });

    onProgress({
      translation,
      booksDone,
      totalBooks: TOTAL_CANONICAL_BOOKS,
      chaptersDone,
      totalChapters: TOTAL_CANONICAL_CHAPTERS,
      currentBookName: isLast ? 'Concluído' : book.name,
      phase: isLast ? 'done' : 'saving',
    });
  }

  return {
    translation,
    booksDone: TOTAL_CANONICAL_BOOKS,
    totalBooks: TOTAL_CANONICAL_BOOKS,
    chaptersCount: chaptersDone,
    complete: true,
    downloadedAt: Date.now(),
  };
}

/**
 * Curated offline fallback chapters across NVI, ARA, NTLH, ACF, ARC, NVT, and NAA for instant
 * resilience even if the church computer has no internet connection during the service.
 */
const OFFLINE_CHAPTERS: Record<string, BibleVerse[]> = {
  // Salmos 23
  'NVI:19:23': [
    { verse: 1, text: 'O Senhor é o meu pastor; de nada terei falta.' },
    { verse: 2, text: 'Em verdes pastagens me faz repousar e me conduz a águas tranquilas;' },
    { verse: 3, text: 'restaura-me o vigor. Guia-me nas veredas da justiça por amor do seu nome.' },
    { verse: 4, text: 'Mesmo quando eu andar por um vale de trevas e morte, não temerei perigo algum, pois tu estás comigo; a tua vara e o teu cajado me protegem.' },
    { verse: 5, text: 'Preparas um banquete para mim à vista dos meus inimigos. Tu me honras, ungindo a minha cabeça com óleo e fazendo transbordar o meu cálice.' },
    { verse: 6, text: 'Sei que a bondade e a fidelidade me acompanharão todos os dias da minha vida, e voltarei à casa do Senhor enquanto eu viver.' },
  ],
  'ARA:19:23': [
    { verse: 1, text: 'O SENHOR é o meu pastor; nada me faltará.' },
    { verse: 2, text: 'Ele me faz repousar em pastos verdejantes. Leva-me para junto das águas de descanso;' },
    { verse: 3, text: 'refrigera-me a alma. Guia-me pelas veredas da justiça por amor do seu nome.' },
    { verse: 4, text: 'Ainda que eu ande pelo vale da sombra da morte, não temerei mal nenhum, porque tu estás comigo; o teu bordão e o teu cajado me consolam.' },
    { verse: 5, text: 'Preparas-me uma mesa na presença dos meus adversários, unges-me a cabeça com óleo; o meu cálice transborda.' },
    { verse: 6, text: 'Bondade e misericórdia certamente me seguirão todos os dias da minha vida; e habitarei na Casa do SENHOR para todo o sempre.' },
  ],
  'NTLH:19:23': [
    { verse: 1, text: 'O SENHOR é o meu pastor; nada me faltará.' },
    { verse: 2, text: 'Ele me faz descansar em pastos verdes e me leva a águas tranquilas.' },
    { verse: 3, text: 'O SENHOR renova as minhas forças e me guia por caminhos certos, como ele mesmo prometeu.' },
    { verse: 4, text: 'Ainda que eu ande por um vale escuro como a morte, não terei medo de nada. Pois tu, ó SENHOR Deus, estás comigo; tu me proteges e me diriges.' },
    { verse: 5, text: 'Preparas um banquete para mim, onde os meus inimigos podem me ver. Tu me recebes como convidado de honra e enches o meu copo até derramar.' },
    { verse: 6, text: 'Certamente a tua bondade e o teu amor ficarão comigo enquanto eu viver. E na tua casa, ó SENHOR, morarei todos os dias da minha vida.' },
  ],
  'ACF:19:23': [
    { verse: 1, text: 'O SENHOR é o meu pastor, nada me faltará.' },
    { verse: 2, text: 'Deitar-me faz em verdes pastos, guia-me mansamente a águas tranquilas.' },
    { verse: 3, text: 'Refrigera a minha alma; guia-me pelas veredas da justiça, por amor do seu nome.' },
    { verse: 4, text: 'Ainda que eu andasse pelo vale da sombra da morte, não temeria mal algum, porque tu estás comigo; a tua vara e o teu cajado me consolam.' },
    { verse: 5, text: 'Preparas uma mesa perante mim na presença dos meus inimigos, unges a minha cabeça com óleo, o meu cálice transborda.' },
    { verse: 6, text: 'Certamente que a bondade e a misericórdia me seguirão todos os dias da minha vida; e habitarei na casa do SENHOR por longos dias.' },
  ],
  'ARC:19:23': [
    { verse: 1, text: 'O SENHOR é o meu pastor; nada me faltará.' },
    { verse: 2, text: 'Deitar-me faz em verdes pastos, guia-me mansamente a águas tranquilas.' },
    { verse: 3, text: 'Refrigera a minha alma; guia-me pelas veredas da justiça por amor do seu nome.' },
    { verse: 4, text: 'Ainda que eu andasse pelo vale da sombra da morte, não temeria mal algum, porque tu estás comigo; a tua vara e o teu cajado me consolam.' },
    { verse: 5, text: 'Preparas uma mesa perante mim na presença dos meus inimigos, unges a minha cabeça com óleo, o meu cálice transborda.' },
    { verse: 6, text: 'Certamente que a bondade e a misericórdia me seguirão todos os dias da minha vida; e habitarei na Casa do SENHOR por longos dias.' },
  ],
  'NVT:19:23': [
    { verse: 1, text: 'O SENHOR é o meu pastor; nada me faltará.' },
    { verse: 2, text: 'Ele me faz repousar em pastos verdejantes e me conduz a águas tranquilas.' },
    { verse: 3, text: 'Renova minhas forças e guia-me pelos caminhos da justiça, por amor do seu nome.' },
    { verse: 4, text: 'Ainda que eu ande pelo vale escuro da morte, não terei medo, pois tu estás ao meu lado. Tua vara e teu cajado me protegem.' },
    { verse: 5, text: 'Preparas um banquete para mim na presença dos meus inimigos. Unges minha cabeça com óleo; meu cálice transborda.' },
    { verse: 6, text: 'Certamente a tua bondade e o teu amor me seguirão todos os dias da minha vida, e viverei na casa do SENHOR para sempre.' },
  ],
  'NAA:19:23': [
    { verse: 1, text: 'O SENHOR é o meu pastor; nada me faltará.' },
    { verse: 2, text: 'Ele me faz repousar em pastos verdejantes. Leva-me para junto das águas de descanso;' },
    { verse: 3, text: 'refrigera-me a alma. Guia-me pelas veredas da justiça por amor do seu nome.' },
    { verse: 4, text: 'Ainda que eu ande pelo vale da sombra da morte, não temerei mal nenhum, porque tu estás comigo; o teu bordão e o teu cajado me consolam.' },
    { verse: 5, text: 'Preparas-me uma mesa na presença dos meus adversários, unges a minha cabeça com óleo; o meu cálice transborda.' },
    { verse: 6, text: 'Bondade e misericórdia certamente me seguirão todos os dias da minha vida; e habitarei na Casa do SENHOR para todo o sempre.' },
  ],
  // João 3 (key verses)
  'NVI:43:3': [
    { verse: 16, text: 'Porque Deus tanto amou o mundo que deu o seu Filho Unigênito, para que todo o que nele crer não pereça, mas tenha a vida eterna.' },
    { verse: 17, text: 'Pois Deus enviou o seu Filho ao mundo, não para condenar o mundo, mas para que este fosse salvo por meio dele.' },
  ],
  'ARA:43:3': [
    { verse: 16, text: 'Porque Deus amou ao mundo de tal maneira que deu o seu Filho unigênito, para que todo o que nele crê não pereça, mas tenha a vida eterna.' },
    { verse: 17, text: 'Porquanto Deus enviou o seu Filho ao mundo, não para que julgasse o mundo, mas para que o mundo fosse salvo por ele.' },
  ],
  'NTLH:43:3': [
    { verse: 16, text: 'Porque Deus amou o mundo tanto, que deu o seu único Filho, para que todo aquele que nele crer não morra, mas tenha a vida eterna.' },
    { verse: 17, text: 'Pois Deus mandou o seu Filho para salvar o mundo e não para julgá-lo.' },
  ],
  'ACF:43:3': [
    { verse: 16, text: 'Porque Deus amou o mundo de tal maneira que deu o seu Filho unigênito, para que todo aquele que nele crê não pereça, mas tenha a vida eterna.' },
    { verse: 17, text: 'Porque Deus enviou o seu Filho ao mundo, não para que condenasse o mundo, mas para que o mundo fosse salvo por ele.' },
  ],
  'ARC:43:3': [
    { verse: 16, text: 'Porque Deus amou o mundo de tal maneira que deu o seu Filho unigênito, para que todo aquele que nele crê não pereça, mas tenha a vida eterna.' },
    { verse: 17, text: 'Porque Deus enviou o seu Filho ao mundo não para que condenasse o mundo, mas para que o mundo fosse salvo por ele.' },
  ],
  'NVT:43:3': [
    { verse: 16, text: 'Porque Deus amou o mundo de tal maneira que deu o seu Filho único, para que todo o que nele crer não pereça, mas tenha a vida eterna.' },
    { verse: 17, text: 'Deus enviou seu Filho ao mundo não para condenar o mundo, mas para salvá-lo por meio dele.' },
  ],
  'NAA:43:3': [
    { verse: 16, text: 'Porque Deus amou o mundo de tal maneira que deu o seu Filho unigênito, para que todo o que nele crê não pereça, mas tenha a vida eterna.' },
    { verse: 17, text: 'Porque Deus enviou o seu Filho ao mundo, não para que condenasse o mundo, mas para que o mundo fosse salvo por meio dele.' },
  ],
  // Salmos 121
  'NVI:19:121': [
    { verse: 1, text: 'Levanto os meus olhos para os montes e pergunto: De onde me vem o socorro?' },
    { verse: 2, text: 'O meu socorro vem do Senhor, que fez os céus e a terra.' },
    { verse: 3, text: 'Ele não permitirá que você tropece; o seu protetor se manterá alerta,' },
    { verse: 4, text: 'sim, o protetor de Israel não dormirá, ele está sempre alerta!' },
    { verse: 5, text: 'O Senhor é o seu protetor; como sombra que o protege, ele está à sua direita.' },
    { verse: 6, text: 'De dia o sol não o ferirá, nem a lua, de noite.' },
    { verse: 7, text: 'O Senhor o protegerá de todo o mal, protegerá a sua vida.' },
    { verse: 8, text: 'O Senhor protegerá a sua saída e a sua chegada, desde agora e para sempre.' },
  ],
  'ARA:19:121': [
    { verse: 1, text: 'Elevo os olhos para os montes: de onde me virá o socorro?' },
    { verse: 2, text: 'O meu socorro vem do SENHOR, que fez o céu e a terra.' },
    { verse: 3, text: 'Ele não permitirá que os teus pés vacilem; não dormitará aquele que te guarda.' },
    { verse: 4, text: 'É certo que não dormita, nem dorme o guarda de Israel.' },
    { verse: 5, text: 'O SENHOR é quem te guarda; o SENHOR é a tua sombra à tua direita.' },
    { verse: 6, text: 'De dia não te molestará o sol, nem de noite, a lua.' },
    { verse: 7, text: 'O SENHOR te guardará de todo mal; guardará a tua alma.' },
    { verse: 8, text: 'O SENHOR guardará a tua saída e a tua entrada, desde agora e para sempre.' },
  ],
  'NTLH:19:121': [
    { verse: 1, text: 'Olho para os montes e pergunto: “De onde virá o meu socorro?”' },
    { verse: 2, text: 'O meu socorro vem do SENHOR Deus, que fez o céu e a terra.' },
    { verse: 3, text: 'Ele, o seu protetor, está sempre alerta e não deixará que você caia.' },
    { verse: 4, text: 'O protetor do povo de Israel nunca dorme, nem cochila.' },
    { verse: 5, text: 'O SENHOR guardará você; ele está sempre ao seu lado para protegê-lo.' },
    { verse: 6, text: 'O sol não lhe fará mal de dia, nem a lua, de noite.' },
    { verse: 7, text: 'O SENHOR guardará você de todo perigo; ele protegerá a sua vida.' },
    { verse: 8, text: 'Ele o guardará quando você for e quando voltar, agora e sempre.' },
  ],
  'ACF:19:121': [
    { verse: 1, text: 'Levantarei os meus olhos para os montes, de onde vem o meu auxílio.' },
    { verse: 2, text: 'O meu auxílio vem do SENHOR que fez o céu e a terra.' },
    { verse: 3, text: 'Não deixará vacilar o teu pé; aquele que te guarda não tosquenejará.' },
    { verse: 4, text: 'Eis que não tosquenejará nem dormirá o guarda de Israel.' },
    { verse: 5, text: 'O SENHOR é quem te guarda; o SENHOR é a tua sombra à tua direita.' },
    { verse: 6, text: 'O sol não te molestará de dia nem a lua de noite.' },
    { verse: 7, text: 'O SENHOR te guardará de todo o mal; guardará a tua alma.' },
    { verse: 8, text: 'O SENHOR guardará a tua entrada e a tua saída, desde agora e para sempre.' },
  ],
  'ARC:19:121': [
    { verse: 1, text: 'Elevo os olhos para os montes: de onde me virá o socorro?' },
    { verse: 2, text: 'O meu socorro vem do SENHOR, que fez o céu e a terra.' },
    { verse: 3, text: 'Não deixará vacilar o teu pé; aquele que te guarda não tosquenejará.' },
    { verse: 4, text: 'Eis que não tosquenejará nem dormirá o guarda de Israel.' },
    { verse: 5, text: 'O SENHOR é quem te guarda; o SENHOR é a tua sombra à tua direita.' },
    { verse: 6, text: 'O sol não te molestará de dia, nem a lua, de noite.' },
    { verse: 7, text: 'O SENHOR te guardará de todo mal; ele guardará a tua alma.' },
    { verse: 8, text: 'O SENHOR guardará a tua entrada e a tua saída, desde agora e para sempre.' },
  ],
  'NVT:19:121': [
    { verse: 1, text: 'Olho para os montes e pergunto: de onde me vem o socorro?' },
    { verse: 2, text: 'Meu socorro vem do SENHOR, que fez os céus e a terra!' },
    { verse: 3, text: 'Ele não deixará que você tropece; aquele que o protege não dorme.' },
    { verse: 4, text: 'Sim, o protetor de Israel nunca cochila nem dorme!' },
    { verse: 5, text: 'O SENHOR mesmo o protege; ele está ao seu lado como sombra protetora.' },
    { verse: 6, text: 'O sol não lhe fará mal de dia, nem a lua, de noite.' },
    { verse: 7, text: 'O SENHOR o protege de todo mal e guarda a sua vida.' },
    { verse: 8, text: 'O SENHOR protege sua saída e sua chegada, desde agora e para sempre.' },
  ],
  'NAA:19:121': [
    { verse: 1, text: 'Elevo os olhos para os montes: de onde me virá o socorro?' },
    { verse: 2, text: 'O meu socorro vem do SENHOR, que fez o céu e a terra.' },
    { verse: 3, text: 'Ele não permitirá que os seus pés vacilem; não dormitará aquele que guarda você.' },
    { verse: 4, text: 'É certo que não dormita, nem dorme o guarda de Israel.' },
    { verse: 5, text: 'O SENHOR é quem guarda você; o SENHOR é a sombra à sua direita.' },
    { verse: 6, text: 'De dia não o molestará o sol, nem de noite, a lua.' },
    { verse: 7, text: 'O SENHOR o guardará de todo mal; guardará a sua alma.' },
    { verse: 8, text: 'O SENHOR guardará a sua saída e a sua entrada, desde agora e para sempre.' },
  ],
};

export interface ChapterFetchResult {
  verses: BibleVerse[];
  source: 'cache' | 'online' | 'offline';
}

export async function fetchBibleChapter(
  translation: BibleTranslation,
  bookId: number,
  chapter: number
): Promise<ChapterFetchResult> {
  const key = `${translation}:${bookId}:${chapter}`;
  const storageKey = `${CHAPTER_CACHE_PREFIX}${key}`;

  // 1. Check IndexedDB full-Bible/chapter cache first (unlimited storage)
  const idbVerses = await getChapterFromIdb(key);
  if (idbVerses) {
    return { verses: idbVerses, source: 'cache' };
  }

  // 2. Check legacy localStorage chapter cache
  try {
    const cached = localStorage.getItem(storageKey);
    if (cached) {
      const parsed = JSON.parse(cached) as BibleVerse[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return { verses: parsed, source: 'cache' };
      }
    }
  } catch {
    // continue
  }

  // 3. Fetch full chapter from local Express proxy (/api/bible/chapter/...)
  try {
    const resp = await fetch(`/api/bible/chapter/${translation}/${bookId}/${chapter}`);
    if (resp.ok) {
      const data = (await resp.json()) as { verses?: BibleVerse[] };
      if (Array.isArray(data.verses) && data.verses.length > 0) {
        void putChaptersBatchInIdb([
          { key, translation, bookId, chapter, verses: data.verses },
        ]).catch(() => {
          try {
            localStorage.setItem(storageKey, JSON.stringify(data.verses));
          } catch {
            // ignore quota
          }
        });
        return { verses: data.verses, source: 'online' };
      }
    }
  } catch {
    // fallback to offline bundle
  }

  // 4. Fallback to curated offline chapters
  const offline = OFFLINE_CHAPTERS[key];
  if (offline) {
    return { verses: offline, source: 'offline' };
  }

  throw new Error('Não foi possível carregar este capítulo. Verifique sua conexão ou baixe esta Bíblia para uso offline.');
}
