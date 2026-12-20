/**
 * Normalizes any Instagram handle or URL typed by the operator
 * (e.g. "@minhaigreja", "minhaigreja", "https://instagram.com/minhaigreja/")
 * into a clean username without "@".
 */
export function normalizeInstagramHandle(raw: string): string {
  let cleaned = String(raw || '').trim();
  if (!cleaned) return '';

  cleaned = cleaned
    .replace(/^https?:\/\/(www\.)?(instagram\.com|instagr\.am)\//i, '')
    .replace(/^@+/, '')
    .split(/[/?#]/)[0]
    .replace(/\s+/g, '')
    .replace(/[^a-zA-Z0-9._]/g, '');

  return cleaned.slice(0, 30);
}

/**
 * Formats a normalized handle for display on screen (e.g. "@minhaigreja").
 */
export function formatInstagramDisplay(raw: string): string {
  const handle = normalizeInstagramHandle(raw);
  return handle ? `@${handle}` : '';
}

/**
 * Builds the canonical Instagram profile URL used for the scannable QR Code.
 */
export function buildInstagramUrl(raw: string): string {
  const handle = normalizeInstagramHandle(raw);
  if (!handle) return '';
  return `https://www.instagram.com/${handle}/`;
}
