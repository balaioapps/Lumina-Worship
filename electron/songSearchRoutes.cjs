/**
 * Unified Song & Chord Search Routes (Shared by Electron Main & Dev Express Server)
 *
 * Priority pipeline:
 *   1. Cifra Club SOLR index (titles, artist-only queries, song+artist, indexed snippets)
 *   2. Parallel lyric-snippet resolver (Studio Sol Letras SOLR + Deezer) -> matched back to Cifra Club
 *   3. LRCLIB fallback ONLY when Cifra Club yields no results or page extraction fails
 *
 * Desktop Electron can inject `extractCifraViaHiddenWindow(url)` as a zero-UI Chromium fallback
 * whenever plain HTTPS fetch encounters an anti-bot HTTP 403.
 */

const ALLOWED_UPSTREAM_HOSTS = new Set([
  'solr.sscdn.co',
  'www.cifraclub.com.br',
  'api.deezer.com',
  'lrclib.net',
]);

const SAFE_CHORD_PATH_RE = /^[a-z0-9][a-z0-9-]{0,80}\/[a-z0-9][a-z0-9-]{0,120}\/?$/;

function decodeHtmlEntities(raw) {
  return String(raw || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_m, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n > 0 && n < 0x10ffff ? String.fromCodePoint(n) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const n = parseInt(hex, 16);
      return Number.isFinite(n) && n > 0 && n < 0x10ffff ? String.fromCodePoint(n) : '';
    });
}

function normalizeMatch(raw) {
  return String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseJsonpOrJson(rawText) {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    return JSON.parse(trimmed);
  }
  const unwrapped = trimmed.replace(/^[a-zA-Z0-9_$.]*\(/, '').replace(/\);?\s*$/, '');
  return JSON.parse(unwrapped);
}

function setBoundedCache(cache, key, entry, maxSize) {
  if (cache.size >= maxSize && !cache.has(key)) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) cache.delete(oldestKey);
  }
  cache.set(key, entry);
}

async function fetchAllowlisted(targetUrl, headers = {}, timeoutMs = 8000) {
  let currentUrl = new URL(targetUrl);
  const MAX_REDIRECTS = 3;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      if (currentUrl.protocol !== 'https:' || !ALLOWED_UPSTREAM_HOSTS.has(currentUrl.hostname)) {
        throw new Error('Host externo não permitido.');
      }
      const isCifraClub = currentUrl.hostname.includes('cifraclub.com.br');
      const defaultUserAgent = isCifraClub
        ? 'CifraClub/5.0.0 (Android; 10)'
        : 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
      const resp = await fetch(currentUrl.toString(), {
        redirect: 'manual',
        headers: {
          'User-Agent': defaultUserAgent,
          Accept: 'text/html,application/json;q=0.9,*/*;q=0.8',
          'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8',
          ...headers,
        },
        signal: controller.signal,
      });

      if (resp.status >= 300 && resp.status < 400) {
        const location = resp.headers.get('location');
        if (!location || hop === MAX_REDIRECTS) {
          throw new Error('Redirecionamento externo não permitido.');
        }
        const nextUrl = new URL(location, currentUrl);
        if (nextUrl.protocol !== 'https:' || !ALLOWED_UPSTREAM_HOSTS.has(nextUrl.hostname)) {
          throw new Error('Redirecionamento externo não permitido.');
        }
        currentUrl = nextUrl;
        continue;
      }

      return resp;
    }
    throw new Error('Redirecionamento externo não permitido.');
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Queries Cifra Club's SOLR index (`solr.sscdn.co/cc/h2/`) supporting:
 * - Song title ("Galileu")
 * - Artist only ("Fernandinho" -> returns top songs with t === '2')
 * - Song + Artist ("Galileu Fernandinho")
 * - Indexed lyric snippets ("deixou seu trono de gloria")
 */
async function searchCifraClubSolr(query, rows = 25, timeoutMs = 6500) {
  const url = `https://solr.sscdn.co/cc/h2/?q=${encodeURIComponent(query)}&rows=${rows}`;
  const resp = await fetchAllowlisted(url, {}, timeoutMs);
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status}`);
  }
  const raw = await resp.text();
  const parsed = parseJsonpOrJson(raw);
  const docs = (parsed && parsed.response && parsed.response.docs) || [];
  const seen = new Set();
  const results = [];

  for (const doc of docs) {
    if (!doc || typeof doc !== 'object') continue;
    // Skip pure artist entries (t === '1' without song slug)
    const artistSlug = String(doc.d || doc.dns || '').trim().toLowerCase();
    const songSlug = String(doc.u || doc.url || '')
      .trim()
      .toLowerCase()
      .replace(/^\/+|\/+$/g, '');
    if (!artistSlug || !songSlug) continue;
    if (doc.t && String(doc.t) !== '2') continue;

    const relPath = `${artistSlug}/${songSlug}`;
    if (!SAFE_CHORD_PATH_RE.test(relPath) || seen.has(relPath)) continue;
    seen.add(relPath);

    const title = decodeHtmlEntities(String(doc.m || doc.txt || '')).trim();
    const artist = decodeHtmlEntities(String(doc.a || doc.art || '')).trim();
    if (!title || !artist) continue;

    results.push({
      id: `cc:${relPath}`,
      title,
      artist,
      source: 'cifraclub',
      cifraPath: relPath,
    });
    if (results.length >= 20) break;
  }

  return results;
}

/**
 * Resolves lyric snippets ("posso crer no amanhã") via Studio Sol Letras SOLR + Deezer,
 * returning candidate { title, artist } pairs to cross-match against Cifra Club.
 */
async function resolveSnippetCandidates(query) {
  const candidates = [];
  const seen = new Set();

  const pushCandidate = (titleRaw, artistRaw) => {
    const title = decodeHtmlEntities(String(titleRaw || ''))
      .replace(/\s*\([^)]*(?:ao vivo|ac[úu]stico|live|remaster)[^)]*\)/gi, '')
      .split(/\s*\/\s*/)[0]
      .trim();
    const artist = decodeHtmlEntities(String(artistRaw || '')).trim();
    if (!title || !artist) return;
    const key = `${normalizeMatch(title)}::${normalizeMatch(artist)}`;
    if (!key || seen.has(key)) return;
    seen.add(key);
    candidates.push({ title, artist });
  };

  const cleanSnippetQuery = normalizeMatch(query) || String(query || '').trim();
  const [letrasRes, deezerRes] = await Promise.allSettled([
    (async () => {
      const url = `https://solr.sscdn.co/letras/m2/?q=${encodeURIComponent(cleanSnippetQuery)}&rows=8`;
      const r = await fetchAllowlisted(url, {}, 4500);
      if (!r.ok) return [];
      const parsed = parseJsonpOrJson(await r.text());
      return (parsed && parsed.response && parsed.response.docs) || [];
    })(),
    (async () => {
      const url = `https://api.deezer.com/search?q=${encodeURIComponent(cleanSnippetQuery)}&limit=6`;
      const r = await fetchAllowlisted(url, { Accept: 'application/json' }, 4500);
      if (!r.ok) return [];
      const parsed = await r.json();
      return Array.isArray(parsed && parsed.data) ? parsed.data : [];
    })(),
  ]);

  if (letrasRes.status === 'fulfilled') {
    for (const doc of letrasRes.value) {
      if (!doc || String(doc.t) !== '2') continue;
      pushCandidate(doc.txt || doc.m, doc.art || doc.a);
    }
  }

  if (deezerRes.status === 'fulfilled') {
    for (const track of deezerRes.value) {
      if (!track) continue;
      pushCandidate(track.title_short || track.title, track.artist && track.artist.name);
    }
  }

  return candidates.slice(0, 4);
}

/**
 * Secondary fallback search via LRCLIB (only used when Cifra Club has no match or fails).
 */
async function searchLrclib(query, timeoutMs = 7000) {
  const url = `https://lrclib.net/api/search?q=${encodeURIComponent(query)}`;
  const upstream = await fetchAllowlisted(
    url,
    {
      'User-Agent': 'LuminaWorship/1.0 (https://luminaworship.app)',
      Accept: 'application/json',
    },
    timeoutMs
  );
  if (!upstream.ok) {
    throw new Error(`LRCLIB HTTP ${upstream.status}`);
  }
  const rawList = await upstream.json();
  if (!Array.isArray(rawList)) return [];

  const seen = new Set();
  const cleaned = [];

  for (const item of rawList) {
    if (!item || item.instrumental) continue;
    let lyrics = String(item.plainLyrics || '').trim();
    if (!lyrics && item.syncedLyrics) {
      lyrics = String(item.syncedLyrics)
        .replace(/^\[\d{2}:\d{2}(?:\.\d{1,3})?\]\s*/gm, '')
        .trim();
    }
    if (!lyrics || lyrics.length < 25) continue;

    const title = String(item.trackName || 'Sem título').trim();
    const artist = String(item.artistName || 'Desconhecido').trim();
    const dedupKey = `${title.toLowerCase()}::${artist.toLowerCase()}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    cleaned.push({
      id: `lrc:${String(item.id || `${dedupKey}-${cleaned.length}`)}`,
      title,
      artist,
      albumName: String(item.albumName || '').trim(),
      duration: Number(item.duration || 0),
      source: 'lrclib',
      plainLyrics: lyrics,
    });

    if (cleaned.length >= 16) break;
  }

  return cleaned;
}

/**
 * Removes balanced HTML elements whose `class` contains `classKeyword` (e.g. `tablatura`),
 * properly handling nested `<span>` tags like `<span class="tablatura"><span class="cnt">...</span></span>`.
 */
function stripBalancedTagByClass(html, classKeyword) {
  let source = String(html || '');
  const lowerKeyword = String(classKeyword || '').toLowerCase();
  const openTagRe = /<(span|div|pre)\b[^>]*class=["'][^"']*["'][^>]*>/gi;
  let result = '';
  let cursor = 0;

  while (cursor < source.length) {
    openTagRe.lastIndex = cursor;
    const match = openTagRe.exec(source);
    if (!match) {
      result += source.slice(cursor);
      break;
    }

    const fullTag = match[0];
    const tagName = match[1].toLowerCase();
    const classMatch = fullTag.match(/class=["']([^"']*)["']/i);
    const hasKeyword = classMatch && classMatch[1].toLowerCase().includes(lowerKeyword);

    if (!hasKeyword) {
      result += source.slice(cursor, match.index + fullTag.length);
      cursor = match.index + fullTag.length;
      continue;
    }

    // Append everything before the tablature container
    result += source.slice(cursor, match.index);

    // Scan balanced opening/closing tags of the same tagName
    const nestedRe = new RegExp(`<(\\/)?${tagName}\\b[^>]*>`, 'gi');
    nestedRe.lastIndex = match.index + fullTag.length;
    let depth = 1;
    let endIdx = source.length;
    let nestedMatch;
    while ((nestedMatch = nestedRe.exec(source)) !== null) {
      const isClosing = Boolean(nestedMatch[1]);
      const selfClosing = !isClosing && /\/\s*>$/.test(nestedMatch[0]);
      if (isClosing) {
        depth--;
        if (depth === 0) {
          endIdx = nestedMatch.index + nestedMatch[0].length;
          break;
        }
      } else if (!selfClosing) {
        depth++;
      }
    }
    cursor = endIdx;
  }

  return result;
}

function isPlainTabStaffLine(line) {
  const normalized = String(line || '')
    .replace(/\u00a0/g, ' ')
    .trim();
  if (!normalized) return false;

  // Classic tab staff line: "E|---0--2--|", "Bb|--1--3--|", "4|---0---", "e |-------|"
  if (
    /^(?:[A-Ga-g](?:#|b|♯|♭)?|[1-6])\s*\|{1,2}[-\s\d|hpbrvxstHPBRVXST~^/\\().*[\]<>+]*-{2,}[-\s\d|hpbrvxstHPBRVXST~^/\\().*[\]<>+]*\|?$/.test(
      normalized
    )
  ) {
    return true;
  }

  // Wrapped/unlabeled staff line: "|---0--2--3---|" or "---0--2h3---"
  if (
    /^\|?[-\s\d|hpbrvxstHPBRVXST~^/\\().*[\]<>+]*-{3,}[-\s\d|hpbrvxstHPBRVXST~^/\\().*[\]<>+]*\|?$/.test(
      normalized
    ) &&
    (/\|/.test(normalized) || /\d/.test(normalized) || /-{5,}/.test(normalized))
  ) {
    return true;
  }

  return false;
}

function isTabHeaderOrLegendLine(line) {
  const normalized = String(line || '')
    .replace(/\u00a0/g, ' ')
    .trim();
  if (!normalized) return false;

  // Explicit tab section headers: "[Tab - Intro]", "[Tab - Solo]", "Tablatura:", "[Tab 1]"
  if (/^\[?\s*(?:tablatura|tab\b(?:\s*[-–:]\s*[^\]]+)?)\s*\]?:?$/i.test(normalized)) {
    return true;
  }

  // Cifra Club tab legend lines at bottom: "| /  slide up", "| h  hammer-on", "h = hammer-on"
  if (
    /^\|?\s*(?:[hpbrvtx~+/\\]|br|pb)\s*(?:[-–=:]|\s{2,})\s*(?:hammer[\s-]?on|pull[\s-]?off|bend|release|pre[\s-]?bend|slide|vibrato|harm[ôo]nic|harmonic|mute|abafad|dead note|tap|ligado|arraste)/i.test(
      normalized
    )
  ) {
    return true;
  }

  if (/^(?:legenda|afina[çc][ãa]o|tuning)\s*:/i.test(normalized)) {
    return true;
  }

  return false;
}

function isStandaloneSimpleChordLine(line) {
  const trimmed = String(line || '')
    .replace(/\u00a0/g, ' ')
    .trim();
  if (!trimmed || isPlainTabStaffLine(trimmed) || isTabHeaderOrLegendLine(trimmed)) return false;
  const cleaned = trimmed
    .replace(/\|\|:|:\|\||[|%—–]/g, ' ')
    .replace(/\(?\b\d+x\b\)?/gi, ' ')
    .trim();
  if (!cleaned) return false;
  const tokens = cleaned.split(/[\s,]+/).filter(Boolean);
  if (tokens.length === 0) return false;
  const chordRe =
    /^[A-G](?:#|b|♯|♭)?(?:maj|min|dim|aug|sus|add|m)?(?:\d{1,2}(?:M|\+|º|°|-)?)?(?:\([^)]+\))*(?:\/(?:[b#♯♭+-]?\d{1,2}[+-]?|[A-G](?:#|b|♯|♭)?))*$/;
  return tokens.every((t) => {
    const bare = t.replace(/^[([{"']+|[)\]}"',.;:]+$/g, '');
    return bare.length > 0 && chordRe.test(bare);
  });
}

function stripTablatureBlocksAndLines(rawText) {
  const lines = String(rawText || '')
    .replace(/\u00a0/g, ' ')
    .replace(/\t/g, '    ')
    .replace(/\r\n/g, '\n')
    .split('\n');

  const removeIndices = new Set();

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (isPlainTabStaffLine(line) || isTabHeaderOrLegendLine(line)) {
      removeIndices.add(i);

      // Walk backwards across immediate chord/sub-header lines attached ONLY to this tab staff
      let back = i - 1;
      let skippedBlank = false;
      while (back >= 0) {
        const prev = lines[back].trim();
        if (!prev) {
          if (skippedBlank) break;
          skippedBlank = true;
          back--;
          continue;
        }
        if (
          isTabHeaderOrLegendLine(prev) ||
          /^parte\s+\d+\s+de\s+\d+$/i.test(prev) ||
          isStandaloneSimpleChordLine(prev)
        ) {
          removeIndices.add(back);
          back--;
          continue;
        }
        break;
      }
    }
  }

  // Strip orphaned "Parte X de Y" tab headings directly preceding removed lines
  for (let i = 0; i < lines.length; i++) {
    if (removeIndices.has(i)) continue;
    const trimmed = lines[i].trim();
    if (/^parte\s+\d+\s+de\s+\d+$/i.test(trimmed)) {
      // Look ahead up to 3 non-empty lines to see if they were all removed as tab
      let j = i + 1;
      let nonEmptyChecked = 0;
      let leadsToTab = false;
      while (j < lines.length && nonEmptyChecked < 2) {
        if (lines[j].trim()) {
          nonEmptyChecked++;
          if (removeIndices.has(j)) {
            leadsToTab = true;
            break;
          }
        }
        j++;
      }
      if (leadsToTab) removeIndices.add(i);
    }
  }

  const kept = lines.filter((_line, idx) => !removeIndices.has(idx));
  return kept
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^(?:[ \t]*\n)+|(?:\n[ \t]*)+$/g, '');
}

function extractCifraFromHtml(html) {
  let musicalKey = '';
  const tomMatch =
    html.match(/data-anchor=["']--chord-tone["'][^>]*>([A-Ga-g][#b♯♭]?(?:m|maj7|m7|dim|sus\d*)?)/i) ||
    html.match(/Tom<!-- -->:[\s\S]*?<button[^>]*>([A-Ga-g][#b♯♭]?(?:m|maj7|m7|dim|sus\d*)?)/i) ||
    html.match(/Tom:?\s*<button[^>]*>([A-Ga-g][#b♯♭]?(?:m|maj7|m7|dim|sus\d*)?)/i) ||
    html.match(/id=["']cifra_tom["'][^>]*>[\s\S]*?<a[^>]*>([^<]+)<\/a>/i) ||
    html.match(/tom:\s*<a[^>]*>([^<]+)<\/a>/i);
  if (tomMatch && tomMatch[1]) {
    musicalKey = decodeHtmlEntities(tomMatch[1]).trim().slice(0, 12);
  }

  const preMatches = Array.from(html.matchAll(/<pre[^>]*>([\s\S]*?)<\/pre>/gi));
  let bestPre = '';
  for (const match of preMatches) {
    const candidate = match[1] || '';
    if (candidate.length > bestPre.length) {
      bestPre = candidate;
    }
  }

  if (!bestPre || bestPre.length < 30) {
    return null;
  }

  // Remove nested tablature containers cleanly before stripping remaining HTML tags
  const withoutTabs = stripBalancedTagByClass(bestPre, 'tablatura');

  const decoded = decodeHtmlEntities(
    withoutTabs
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(?:div|p|li|tr)>/gi, '\n')
      .replace(/<[^>]+>/g, '')
  );

  const plainChordSheet = stripTablatureBlocksAndLines(decoded);

  if (plainChordSheet.trim().length < 20) {
    return null;
  }

  return { musicalKey, chordSheet: plainChordSheet };
}

function registerSongSearchRoutes(app, options = {}) {
  const extractCifraViaHiddenWindow =
    typeof options.extractCifraViaHiddenWindow === 'function'
      ? options.extractCifraViaHiddenWindow
      : null;

  const unifiedSearchCache = new Map();
  const lyricsSearchCache = new Map();
  const chordSearchCache = new Map();
  const chordFetchCache = new Map();

  const SEARCH_TTL_MS = 1000 * 60 * 30;
  const FETCH_TTL_MS = 1000 * 60 * 60 * 4;
  const MAX_CACHE = 200;

  async function fetchCifraClubSheet(rawPath) {
    const cleanPath = String(rawPath || '')
      .trim()
      .toLowerCase()
      .replace(/^\/+|\/+$/g, '');
    if (!SAFE_CHORD_PATH_RE.test(cleanPath)) {
      throw new Error('Identificador de cifra inválido.');
    }

    const cached = chordFetchCache.get(cleanPath);
    if (cached && cached.expiresAt > Date.now()) {
      return { ...cached.data, cached: true };
    }

    const pageUrl = `https://www.cifraclub.com.br/${cleanPath}/`;
    let extracted = null;

    // 1. Fast direct HTTPS fetch (works on residential church IPs in <400ms)
    try {
      const resp = await fetchAllowlisted(pageUrl, {}, 8000);
      if (resp.ok) {
        const html = await resp.text();
        extracted = extractCifraFromHtml(html);
      }
    } catch {
      // Fall through to hidden Chromium fallback on Desktop
    }

    // 2. Hidden Electron Chromium BrowserWindow fallback (bypasses WAF/403 transparently on Desktop)
    if (!extracted && extractCifraViaHiddenWindow) {
      try {
        const desktopData = await extractCifraViaHiddenWindow(pageUrl);
        if (desktopData && desktopData.chordSheet && desktopData.chordSheet.length >= 20) {
          const cleanedSheet = stripTablatureBlocksAndLines(desktopData.chordSheet);
          if (cleanedSheet.trim().length >= 20) {
            extracted = {
              musicalKey: String(desktopData.musicalKey || '').trim().slice(0, 12),
              chordSheet: cleanedSheet,
            };
          }
        }
      } catch {
        // Unable to extract via Chromium fallback
      }
    }

    if (!extracted) {
      return null;
    }

    const payload = {
      path: cleanPath,
      musicalKey: extracted.musicalKey,
      chordSheet: extracted.chordSheet,
    };

    setBoundedCache(
      chordFetchCache,
      cleanPath,
      { data: payload, expiresAt: Date.now() + FETCH_TTL_MS },
      MAX_CACHE
    );

    return { ...payload, cached: false };
  }

  /**
   * Unified Smart Search (Cifra Club primary + snippet resolver + LRCLIB secondary fallback)
   */
  app.get('/api/songs/search', async (req, res) => {
    const query = String(req.query.q || '').trim().slice(0, 140);
    if (query.length < 2) {
      res.status(400).json({ error: 'Digite ao menos 2 caracteres para buscar.' });
      return;
    }

    const cacheKey = normalizeMatch(query);
    const cached = unifiedSearchCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({ results: cached.data, cached: true });
      return;
    }

    const wordCount = cacheKey.split(' ').filter(Boolean).length;

    try {
      // Layer 1 (Cifra Club direct) + Layer 2 (Snippet resolution for 3+ word phrases)
      const [directCcRes, snippetCandidatesRes] = await Promise.allSettled([
        searchCifraClubSolr(query, 25, 6500),
        wordCount >= 3 ? resolveSnippetCandidates(query) : Promise.resolve([]),
      ]);

      const directCc = directCcRes.status === 'fulfilled' ? directCcRes.value : [];
      let snippetCandidates =
        snippetCandidatesRes.status === 'fulfilled' ? snippetCandidatesRes.value : [];

      // If direct Cifra Club had very few results even on short query, try snippet resolver too
      if (directCc.length < 3 && wordCount < 3) {
        try {
          snippetCandidates = await resolveSnippetCandidates(query);
        } catch {
          snippetCandidates = [];
        }
      }

      // Cross-match snippet candidates against Cifra Club so we get exact chord sheets!
      const snippetCcMatches = [];
      if (snippetCandidates.length > 0) {
        const lookups = await Promise.allSettled(
          snippetCandidates.slice(0, 3).map((cand) =>
            searchCifraClubSolr(`${cand.title} ${cand.artist}`, 6, 4500).then((items) => {
              if (items.length > 0) return items[0];
              // Retry with title only if artist spelling differed
              return searchCifraClubSolr(cand.title, 5, 4000).then((byTitle) => byTitle[0] || null);
            })
          )
        );
        for (const r of lookups) {
          if (r.status === 'fulfilled' && r.value) {
            snippetCcMatches.push({ ...r.value, matchedBySnippet: true });
          }
        }
      }

      // Merge results without duplicates:
      // If user typed a multi-word snippet (4+ words) that wasn't a title match, surface snippet matches first.
      const merged = [];
      const seenPaths = new Set();
      const seenTitleArtist = new Set();

      const addItem = (item) => {
        if (!item) return;
        const pKey = item.cifraPath || item.id;
        const taKey = `${normalizeMatch(item.title)}::${normalizeMatch(item.artist)}`;
        if (seenPaths.has(pKey) || seenTitleArtist.has(taKey)) return;
        seenPaths.add(pKey);
        seenTitleArtist.add(taKey);
        merged.push(item);
      };

      const directTopMatchesQuery =
        directCc.length > 0 &&
        (normalizeMatch(directCc[0].title).includes(cacheKey) ||
          normalizeMatch(directCc[0].artist).includes(cacheKey) ||
          cacheKey.includes(normalizeMatch(directCc[0].title)));

      if (wordCount >= 4 && !directTopMatchesQuery && snippetCcMatches.length > 0) {
        for (const item of snippetCcMatches) addItem(item);
        for (const item of directCc) addItem(item);
      } else {
        for (const item of directCc) addItem(item);
        for (const item of snippetCcMatches) addItem(item);
      }

      // Layer 3: Secondary fallback to LRCLIB when Cifra Club found nothing OR a multi-word snippet had no strong match
      if (merged.length === 0 || (wordCount >= 3 && !directTopMatchesQuery && snippetCcMatches.length === 0)) {
        try {
          let lrcResults = await searchLrclib(query, 7000);
          if (lrcResults.length === 0 && snippetCandidates.length > 0) {
            const firstCand = snippetCandidates[0];
            lrcResults = await searchLrclib(`${firstCand.title} ${firstCand.artist}`, 6000);
          }
          for (const item of lrcResults) addItem(item);
        } catch {
          // LRCLIB unavailable too
        }
      }

      const finalResults = merged.slice(0, 20);

      if (finalResults.length > 0) {
        setBoundedCache(
          unifiedSearchCache,
          cacheKey,
          { data: finalResults, expiresAt: Date.now() + SEARCH_TTL_MS },
          MAX_CACHE
        );
      }

      res.json({ results: finalResults, cached: false });
    } catch {
      res.status(504).json({
        error: 'Tempo esgotado ao buscar músicas online. Verifique sua conexão.',
      });
    }
  });

  /**
   * Unified Song Fetch: pulls aligned chord sheet + key from Cifra Club (with Desktop Chromium fallback),
   * and automatically falls back to LRCLIB lyrics if Cifra Club cannot be extracted.
   */
  app.get('/api/songs/fetch', async (req, res) => {
    const rawPath = String(req.query.path || '')
      .trim()
      .toLowerCase()
      .replace(/^\/+|\/+$/g, '');
    const title = String(req.query.title || '').trim().slice(0, 140);
    const artist = String(req.query.artist || '').trim().slice(0, 140);

    if (!rawPath && !title) {
      res.status(400).json({ error: 'Informe a música para carregar.' });
      return;
    }

    // 1. Primary: Cifra Club aligned chord + lyric sheet
    if (rawPath && SAFE_CHORD_PATH_RE.test(rawPath)) {
      try {
        const cifra = await fetchCifraClubSheet(rawPath);
        if (cifra && cifra.chordSheet) {
          res.json({
            source: 'cifraclub',
            path: cifra.path,
            musicalKey: cifra.musicalKey || '',
            rawText: cifra.chordSheet,
            hasChords: true,
            cached: cifra.cached,
          });
          return;
        }
      } catch {
        // Fall through to LRCLIB secondary fallback
      }
    }

    // 2. Secondary fallback: LRCLIB clean lyrics so operator is never blocked
    const fallbackQuery = [title, artist].filter(Boolean).join(' ').trim();
    if (fallbackQuery.length >= 2) {
      try {
        let lrcList = await searchLrclib(fallbackQuery, 7000);
        if (lrcList.length === 0 && title.length >= 2) {
          lrcList = await searchLrclib(title, 6000);
        }
        const best = lrcList[0];
        if (best && best.plainLyrics) {
          res.json({
            source: 'lrclib',
            musicalKey: '',
            rawText: best.plainLyrics,
            hasChords: false,
            fallbackUsed: true,
          });
          return;
        }
      } catch {
        // Both failed
      }
    }

    res.status(502).json({
      error:
        'Não foi possível baixar esta música online agora. Tente outro resultado ou cole a letra manualmente.',
    });
  });

  // Legacy-compatible /api/lyrics/search (used by Mobile Remote; now returns Cifra Club fallback-friendly results)
  app.get('/api/lyrics/search', async (req, res) => {
    const query = String(req.query.q || '').trim().slice(0, 120);
    if (query.length < 2) {
      res.status(400).json({ error: 'Digite ao menos 2 caracteres para buscar.' });
      return;
    }

    const cacheKey = query.toLowerCase();
    const cached = lyricsSearchCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({ results: cached.data, cached: true });
      return;
    }

    try {
      const lrc = await searchLrclib(query, 8000);
      const formatted = lrc.map((item) => ({
        id: item.id,
        trackName: item.title,
        artistName: item.artist,
        albumName: item.albumName || '',
        duration: item.duration || 0,
        plainLyrics: item.plainLyrics,
      }));
      setBoundedCache(
        lyricsSearchCache,
        cacheKey,
        { data: formatted, expiresAt: Date.now() + SEARCH_TTL_MS },
        MAX_CACHE
      );
      res.json({ results: formatted, cached: false });
    } catch {
      res.status(504).json({ error: 'Tempo esgotado ao buscar letras online. Verifique sua conexão.' });
    }
  });

  // Legacy-compatible /api/chords/search (fixed SOLR parser)
  app.get('/api/chords/search', async (req, res) => {
    const query = String(req.query.q || '').trim().slice(0, 120);
    if (query.length < 2) {
      res.status(400).json({ error: 'Digite ao menos 2 caracteres para buscar cifras.' });
      return;
    }
    const cacheKey = query.toLowerCase();
    const cached = chordSearchCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({ results: cached.data, cached: true });
      return;
    }
    try {
      const items = await searchCifraClubSolr(query, 20, 7000);
      const mapped = items.map((i) => ({
        id: i.cifraPath,
        title: i.title,
        artist: i.artist,
        path: i.cifraPath,
      }));
      setBoundedCache(
        chordSearchCache,
        cacheKey,
        { data: mapped, expiresAt: Date.now() + SEARCH_TTL_MS },
        MAX_CACHE
      );
      res.json({ results: mapped, cached: false });
    } catch {
      res.status(502).json({ error: 'Busca online de cifras indisponível no momento.' });
    }
  });

  // Legacy-compatible /api/chords/fetch (uses hidden Electron Chromium fallback when available)
  app.get('/api/chords/fetch', async (req, res) => {
    const rawPath = String(req.query.path || '')
      .trim()
      .toLowerCase()
      .replace(/^\/+|\/+$/g, '');
    if (!SAFE_CHORD_PATH_RE.test(rawPath)) {
      res.status(400).json({ error: 'Identificador de cifra inválido.' });
      return;
    }
    try {
      const result = await fetchCifraClubSheet(rawPath);
      if (!result) {
        res.status(404).json({ error: 'Não foi possível extrair a cifra desta música.' });
        return;
      }
      res.json(result);
    } catch {
      res.status(502).json({ error: 'Não foi possível carregar a cifra online agora.' });
    }
  });
}

module.exports = {
  registerSongSearchRoutes,
  extractCifraFromHtml,
  stripTablatureBlocksAndLines,
};
