import type { BibleTranslation, BibleVerse } from '../types/worship';

const CHAPTER_CACHE_PREFIX = 'lumina_bible_ch_v1_';

/**
 * Curated offline fallback chapters across NVI, ARA, and NTLH for instant resilience
 * even if the church computer has no internet connection during the service.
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

  // 1. Check localStorage cache first (instant)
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

  // 2. Fetch full chapter from local Express proxy (/api/bible/chapter/...)
  try {
    const resp = await fetch(`/api/bible/chapter/${translation}/${bookId}/${chapter}`);
    if (resp.ok) {
      const data = (await resp.json()) as { verses?: BibleVerse[] };
      if (Array.isArray(data.verses) && data.verses.length > 0) {
        try {
          localStorage.setItem(storageKey, JSON.stringify(data.verses));
        } catch {
          // storage full, still return online verses
        }
        return { verses: data.verses, source: 'online' };
      }
    }
  } catch {
    // fallback to offline bundle
  }

  // 3. Fallback to bundled offline chapters
  const offline = OFFLINE_CHAPTERS[key];
  if (offline) {
    return { verses: offline, source: 'offline' };
  }

  throw new Error('Não foi possível carregar este capítulo. Verifique sua conexão com a internet.');
}
