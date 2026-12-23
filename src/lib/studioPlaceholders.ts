/**
 * Procedural 100% self-contained SVG cutout placeholder for speaker / guest photo slots.
 * Renders a refined studio bust silhouette with subtle rim-light highlights so flyers
 * look polished even before the user swaps in a real PNG portrait cutout.
 * Zero external URLs or CDN dependencies.
 */

const placeholderCache = new Map<string, string>();

function sanitizeHexColor(raw: string | undefined, fallback: string): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(trimmed)) return trimmed;
  if (/^rgba?\(/i.test(trimmed)) return trimmed;
  return fallback;
}

export function buildSpeakerSilhouetteSvgDataUri(
  rimColor = '#ffae00',
  coreColor = '#121010'
): string {
  const safeRim = sanitizeHexColor(rimColor, '#ffae00');
  const safeCore = sanitizeHexColor(coreColor, '#121010');
  const cacheKey = `${safeRim}|${safeCore}`;
  const cached = placeholderCache.get(cacheKey);
  if (cached) return cached;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 760" width="600" height="760">
  <defs>
    <radialGradient id="aura" cx="50%" cy="32%" r="48%">
      <stop offset="0%" stop-color="${safeRim}" stop-opacity="0.34"/>
      <stop offset="48%" stop-color="${safeRim}" stop-opacity="0.10"/>
      <stop offset="100%" stop-color="${safeRim}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="bodyGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#2a2422"/>
      <stop offset="28%" stop-color="${safeCore}"/>
      <stop offset="76%" stop-color="#070606"/>
      <stop offset="100%" stop-color="#050404" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="rimStroke" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fff8e7" stop-opacity="0.92"/>
      <stop offset="35%" stop-color="${safeRim}" stop-opacity="0.88"/>
      <stop offset="70%" stop-color="${safeRim}" stop-opacity="0.55"/>
      <stop offset="100%" stop-color="${safeRim}" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="rimRight" x1="1" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#fff8e7" stop-opacity="0.85"/>
      <stop offset="45%" stop-color="${safeRim}" stop-opacity="0.72"/>
      <stop offset="100%" stop-color="${safeRim}" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="lapelShade" x1="0.5" y1="0" x2="0.5" y2="1">
      <stop offset="0%" stop-color="${safeRim}" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="fadeMaskGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="1"/>
      <stop offset="56%" stop-color="#ffffff" stop-opacity="1"/>
      <stop offset="78%" stop-color="#ffffff" stop-opacity="0.48"/>
      <stop offset="94%" stop-color="#ffffff" stop-opacity="0.10"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
    <mask id="softBottom">
      <rect width="600" height="760" fill="url(#fadeMaskGrad)"/>
    </mask>
    <filter id="rimGlow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="4.5" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>

  <!-- Backlit aura behind head & shoulders -->
  <ellipse cx="300" cy="260" rx="220" ry="230" fill="url(#aura)"/>

  <g mask="url(#softBottom)">
    <!-- Torso / jacket silhouette -->
    <path d="M56 760 C62 630 82 518 118 468 C146 430 198 408 242 396 C252 374 252 346 244 328 C218 308 206 270 208 232 C204 228 198 214 202 198 C206 186 212 184 214 186 C214 134 248 92 300 92 C352 92 386 134 386 186 C388 184 394 186 398 198 C402 214 396 228 392 232 C394 270 382 308 356 328 C348 346 348 374 358 396 C402 408 454 430 482 468 C518 518 538 630 544 760 Z"
          fill="url(#bodyGrad)"/>

    <!-- Subtle editorial collar / jacket V highlight -->
    <path d="M242 396 L300 562 L358 396 C340 404 320 408 300 408 C280 408 260 404 242 396 Z"
          fill="url(#lapelShade)"/>
    <path d="M242 396 L284 532 M358 396 L316 532"
          fill="none" stroke="${safeRim}" stroke-opacity="0.22" stroke-width="2" stroke-linecap="round"/>

    <!-- Dramatic dual-side backlit rim highlights -->
    <path d="M298 94 C248 96 216 136 216 188 C212 186 205 190 203 200 C200 214 206 226 210 230 C208 268 220 306 246 326"
          fill="none" stroke="url(#rimStroke)" stroke-width="3.2" stroke-linecap="round" filter="url(#rimGlow)"/>
    <path d="M302 94 C352 96 384 136 384 188 C388 186 395 190 397 200 C400 214 394 226 390 230 C392 268 380 306 354 326"
          fill="none" stroke="url(#rimRight)" stroke-width="2.8" stroke-linecap="round" filter="url(#rimGlow)"/>
    <path d="M240 398 C196 410 146 432 120 470 C88 518 68 618 60 726"
          fill="none" stroke="url(#rimStroke)" stroke-width="3.0" stroke-linecap="round" filter="url(#rimGlow)"/>
    <path d="M360 398 C404 410 454 432 480 470 C512 518 532 618 540 726"
          fill="none" stroke="url(#rimRight)" stroke-width="2.6" stroke-linecap="round" filter="url(#rimGlow)"/>

    <!-- Faint temple-light facial contour arc for depth -->
    <path d="M242 150 C258 118 308 106 346 130"
          fill="none" stroke="#fff8e7" stroke-opacity="0.28" stroke-width="1.8" stroke-linecap="round"/>
    <ellipse cx="268" cy="204" rx="22" ry="12" fill="${safeRim}" opacity="0.06"/>
    <ellipse cx="332" cy="204" rx="22" ry="12" fill="${safeRim}" opacity="0.05"/>
  </g>
</svg>`;

  const uri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  placeholderCache.set(cacheKey, uri);
  return uri;
}
