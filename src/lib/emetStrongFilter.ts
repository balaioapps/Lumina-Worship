import { normalizeSearchText, normalizeStrongCode, type EmetStrongEntry } from './emetDataLoader';

export type StrongPosFilterId = 'ALL' | 'VERB' | 'NOUN' | 'ADJECTIVE' | 'ADVERB';

export const STRONG_POS_FILTERS: ReadonlyArray<{ id: StrongPosFilterId; label: string }> = [
  { id: 'ALL', label: 'Todas' },
  { id: 'VERB', label: 'Verbo' },
  { id: 'NOUN', label: 'Substantivo' },
  { id: 'ADJECTIVE', label: 'Adjetivo' },
  { id: 'ADVERB', label: 'Advérbio' },
];

const VERB_PATTERN = /(?:^|[^a-zà-ÿ])(verbo|verbos|ação de|ato de|forma verbal|v\.)(?=$|[^a-zà-ÿ])/i;
const NOUN_PATTERN =
  /(?:^|[^a-zà-ÿ])(substantivo|subst\.|nome próprio|nome masculino|nome feminino|nome neutro|pessoa|lugar|objeto|subst)(?=$|[^a-zà-ÿ])/i;
const ADJECTIVE_PATTERN =
  /(?:^|[^a-zà-ÿ])(adjetivo|adjetivos|adj\.|qualidade de|relativo a|semelhante a|pertencente a)(?=$|[^a-zà-ÿ])/i;
const ADVERB_PATTERN =
  /(?:^|[^a-zà-ÿ])(advérbio|adverbio|adv\.|de modo|de maneira|de forma)(?=$|[^a-zà-ÿ])/i;

export function canonicalStrongCode(raw: string): string {
  const norm = normalizeStrongCode(raw);
  const m = norm.match(/^([HG])(\d+)/);
  if (!m) return norm;
  return `${m[1]}${m[2]}`;
}

export function strongRichnessScore(entry: EmetStrongEntry): number {
  let score = 0;
  const canon = canonicalStrongCode(entry.code);
  if (entry.code.toUpperCase() === canon) score += 1000;
  if (entry.detailedDef.trim().length > 0) {
    score += Math.min(250, entry.detailedDef.trim().length);
  }
  score += Math.min(100, entry.shortDef.trim().length);
  if (entry.semanticDomain.trim().length > 0) score += 80;
  if (entry.usageSummary.trim().length > 0) score += 40;
  return score;
}

export function matchesStrongPosFilter(
  entry: EmetStrongEntry,
  posFilter: StrongPosFilterId
): boolean {
  if (posFilter === 'ALL') return true;
  const combined = `${entry.shortDef} ${entry.usageSummary} ${entry.detailedDef.slice(0, 180)}`;
  switch (posFilter) {
    case 'VERB':
      return VERB_PATTERN.test(combined);
    case 'NOUN':
      return NOUN_PATTERN.test(combined);
    case 'ADJECTIVE':
      return ADJECTIVE_PATTERN.test(combined);
    case 'ADVERB':
      return ADVERB_PATTERN.test(combined);
    default:
      return true;
  }
}

export function hasDetailedStrongDefinition(entry: EmetStrongEntry): boolean {
  return entry.detailedDef.trim().length > 80;
}

export function deduplicateStrongEntries(entries: EmetStrongEntry[]): EmetStrongEntry[] {
  if (entries.length <= 1) return entries;
  const chosen = new Map<string, EmetStrongEntry>();
  for (const entry of entries) {
    const canon = canonicalStrongCode(entry.code);
    const existing = chosen.get(canon);
    if (!existing || strongRichnessScore(entry) > strongRichnessScore(existing)) {
      chosen.set(canon, entry);
    }
  }
  return Array.from(chosen.values());
}

function relevanceTier(
  entry: EmetStrongEntry,
  upperQuery: string,
  canonQuery: string,
  normQuery: string
): number {
  const upperCode = entry.code.trim().toUpperCase();
  const canonCode = canonicalStrongCode(upperCode);
  if (canonCode === canonQuery && (upperQuery.startsWith('H') || upperQuery.startsWith('G'))) {
    return 0;
  }
  if (upperCode.startsWith(upperQuery)) return 1;

  const normShort = normalizeSearchText(entry.shortDef);
  if (normShort === normQuery) return 2;
  if (normShort.startsWith(normQuery)) return 3;

  const normTranslit = normalizeSearchText(entry.transliteration);
  if (normTranslit === normQuery || normTranslit.startsWith(normQuery)) return 4;

  if (normShort.includes(normQuery)) return 5;
  if (normTranslit.includes(normQuery)) return 6;
  if (entry.lemma.toLowerCase().includes(upperQuery.toLowerCase())) return 7;
  return 8;
}

export function sortStrongByRelevance(
  entries: EmetStrongEntry[],
  query: string
): EmetStrongEntry[] {
  const rawQuery = query.trim();
  if (!rawQuery || entries.length <= 1) return entries;
  const normQuery = normalizeSearchText(rawQuery);
  const upperQuery = rawQuery.toUpperCase();
  const canonQuery = canonicalStrongCode(rawQuery);

  return [...entries].sort((a, b) => {
    const tierDiff =
      relevanceTier(a, upperQuery, canonQuery, normQuery) -
      relevanceTier(b, upperQuery, canonQuery, normQuery);
    if (tierDiff !== 0) return tierDiff;
    const aExact = a.code.toUpperCase() === canonicalStrongCode(a.code) ? 0 : 1;
    const bExact = b.code.toUpperCase() === canonicalStrongCode(b.code) ? 0 : 1;
    if (aExact !== bExact) return aExact - bExact;
    if (a.code.length !== b.code.length) return a.code.length - b.code.length;
    return a.code.localeCompare(b.code);
  });
}

export interface StrongFilterOptions {
  query: string;
  languageFilter: 'ALL' | 'HEBREW' | 'GREEK';
  posFilter: StrongPosFilterId;
  onlyDetailed: boolean;
  deduplicateCodes: boolean;
  limit?: number;
}

export function applyStrongFilters(
  entries: EmetStrongEntry[],
  options: StrongFilterOptions
): EmetStrongEntry[] {
  const {
    query,
    languageFilter,
    posFilter,
    onlyDetailed,
    deduplicateCodes,
    limit = 120,
  } = options;

  const normQuery = normalizeSearchText(query);
  const canonQuery = canonicalStrongCode(query);

  const matched: EmetStrongEntry[] = [];
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (languageFilter !== 'ALL' && e.language !== languageFilter) continue;
    if (posFilter !== 'ALL' && !matchesStrongPosFilter(e, posFilter)) continue;
    if (onlyDetailed && !hasDetailedStrongDefinition(e)) continue;

    if (normQuery) {
      const codeMatch =
        canonicalStrongCode(e.code) === canonQuery ||
        e.code.toLowerCase().includes(normQuery);
      if (
        !codeMatch &&
        !normalizeSearchText(e.transliteration).includes(normQuery) &&
        !e.lemma.toLowerCase().includes(normQuery) &&
        !normalizeSearchText(e.shortDef).includes(normQuery) &&
        !normalizeSearchText(e.detailedDef).includes(normQuery)
      ) {
        continue;
      }
    }
    matched.push(e);
  }

  const sorted = sortStrongByRelevance(matched, query);
  const finalList = deduplicateCodes ? deduplicateStrongEntries(sorted) : sorted;
  return limit > 0 ? finalList.slice(0, limit) : finalList;
}
