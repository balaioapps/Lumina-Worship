/**
 * Procedural 100% self-contained SVG cutout placeholder for speaker / guest photo slots.
 * Cinema-scale shoulders (~68% framing width), dual-side rim light contour highlights,
 * subtle atmospheric edge bounce, and a long smooth bottom fade so portraits dissolve
 * seamlessly behind flyer headlines. Zero external URLs or CDN dependencies.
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
  coreColor = '#0c0808'
): string {
  const safeRim = sanitizeHexColor(rimColor, '#ffae00');
  const safeCore = sanitizeHexColor(coreColor, '#0c0808');
  const cacheKey = `v3|${safeRim}|${safeCore}`;
  const cached = placeholderCache.get(cacheKey);
  if (cached) return cached;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 820" width="680" height="820">
  <defs>
    <radialGradient id="ambientBack" cx="50%" cy="30%" r="54%">
      <stop offset="0%" stop-color="${safeRim}" stop-opacity="0.28"/>
      <stop offset="46%" stop-color="${safeRim}" stop-opacity="0.09"/>
      <stop offset="100%" stop-color="${safeRim}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="bodyGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#221d1c"/>
      <stop offset="22%" stop-color="${safeCore}"/>
      <stop offset="68%" stop-color="#050404"/>
      <stop offset="100%" stop-color="#030202" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="headLight" cx="50%" cy="18%" r="42%">
      <stop offset="0%" stop-color="${safeRim}" stop-opacity="0.18"/>
      <stop offset="55%" stop-color="${safeCore}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="shoulderBounceL" x1="0" y1="0.2" x2="0.65" y2="0.7">
      <stop offset="0%" stop-color="${safeRim}" stop-opacity="0.34"/>
      <stop offset="35%" stop-color="${safeRim}" stop-opacity="0.08"/>
      <stop offset="100%" stop-color="${safeRim}" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="shoulderBounceR" x1="1" y1="0.2" x2="0.35" y2="0.7">
      <stop offset="0%" stop-color="${safeRim}" stop-opacity="0.30"/>
      <stop offset="35%" stop-color="${safeRim}" stop-opacity="0.07"/>
      <stop offset="100%" stop-color="${safeRim}" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="rimL" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fffdf4" stop-opacity="0.96"/>
      <stop offset="32%" stop-color="${safeRim}" stop-opacity="0.92"/>
      <stop offset="68%" stop-color="${safeRim}" stop-opacity="0.48"/>
      <stop offset="100%" stop-color="${safeRim}" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="rimR" x1="1" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#fffdf4" stop-opacity="0.90"/>
      <stop offset="36%" stop-color="${safeRim}" stop-opacity="0.82"/>
      <stop offset="72%" stop-color="${safeRim}" stop-opacity="0.40"/>
      <stop offset="100%" stop-color="${safeRim}" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="collarShade" x1="0.5" y1="0" x2="0.5" y2="1">
      <stop offset="0%" stop-color="${safeRim}" stop-opacity="0.20"/>
      <stop offset="60%" stop-color="${safeRim}" stop-opacity="0.04"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="fadeMaskGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="1"/>
      <stop offset="42%" stop-color="#ffffff" stop-opacity="1"/>
      <stop offset="62%" stop-color="#ffffff" stop-opacity="0.62"/>
      <stop offset="82%" stop-color="#ffffff" stop-opacity="0.20"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
    <mask id="cinemaFade">
      <rect width="680" height="820" fill="url(#fadeMaskGrad)"/>
    </mask>
    <filter id="edgeFeather" x="-6%" y="-6%" width="112%" height="112%">
      <feGaussianBlur stdDeviation="1.7"/>
    </filter>
    <filter id="rimSoft" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="9" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
    <filter id="rimWide" x="-45%" y="-45%" width="190%" height="190%">
      <feGaussianBlur stdDeviation="18"/>
    </filter>
  </defs>

  <ellipse cx="340" cy="250" rx="295" ry="270" fill="url(#ambientBack)"/>

  <g mask="url(#cinemaFade)" filter="url(#edgeFeather)">
    <!-- Broad cinema-scale torso / shoulders silhouette -->
    <path d="M18 820 C24 662 46 532 94 468 C134 416 206 392 268 378 C280 352 280 318 270 296 C240 274 226 232 228 188 C222 184 215 166 220 148 C225 134 232 132 236 134 C236 74 276 26 340 26 C404 26 444 74 444 134 C448 132 455 134 460 148 C465 166 458 184 452 188 C454 232 440 274 410 296 C400 318 400 352 412 378 C474 392 546 416 586 468 C634 532 656 662 662 820 Z"
          fill="url(#bodyGrad)"/>

    <!-- Subtle internal atmospheric bounce from left and right rims -->
    <path d="M18 820 C24 662 46 532 94 468 C134 416 206 392 268 378 L272 560 C172 590 88 670 42 820 Z"
          fill="url(#shoulderBounceL)"/>
    <path d="M662 820 C656 662 634 532 586 468 C546 416 474 392 412 378 L408 560 C508 590 592 670 638 820 Z"
          fill="url(#shoulderBounceR)"/>
    <ellipse cx="340" cy="180" rx="116" ry="145" fill="url(#headLight)"/>

    <!-- Tailored jacket lapel & subtle collar line -->
    <path d="M268 378 L340 582 L412 378 C390 388 366 392 340 392 C314 392 290 388 268 378 Z"
          fill="url(#collarShade)"/>
    <path d="M268 378 L322 542 M412 378 L358 542"
          fill="none" stroke="${safeRim}" stroke-opacity="0.16" stroke-width="2.4" stroke-linecap="round"/>

    <!-- Wide diffused atmospheric rim glow -->
    <path d="M336 28 C276 30 238 78 238 136 M266 380 C206 394 134 418 96 470 C54 528 32 648 24 790"
          fill="none" stroke="${safeRim}" stroke-opacity="0.44" stroke-width="18" stroke-linecap="round" filter="url(#rimWide)"/>
    <path d="M344 28 C404 30 442 78 442 136 M414 380 C474 394 546 418 584 470 C626 528 648 648 656 790"
          fill="none" stroke="${safeRim}" stroke-opacity="0.38" stroke-width="16" stroke-linecap="round" filter="url(#rimWide)"/>

    <!-- Soft organic backlit rim strokes (no hard vector outline) -->
    <path d="M338 28 C276 30 238 78 238 136 C234 134 224 138 222 150 C218 166 225 182 230 186 C228 230 242 272 272 294"
          fill="none" stroke="url(#rimL)" stroke-opacity="0.62" stroke-width="5.2" stroke-linecap="round" filter="url(#rimSoft)"/>
    <path d="M342 28 C404 30 442 78 442 136 C446 134 456 138 458 150 C462 166 455 182 450 186 C452 230 438 272 408 294"
          fill="none" stroke="url(#rimR)" stroke-opacity="0.54" stroke-width="4.6" stroke-linecap="round" filter="url(#rimSoft)"/>
    <path d="M266 380 C206 394 136 418 96 470 C54 528 32 648 24 786"
          fill="none" stroke="url(#rimL)" stroke-opacity="0.58" stroke-width="5.0" stroke-linecap="round" filter="url(#rimSoft)"/>
    <path d="M414 380 C474 394 544 418 584 470 C626 528 648 648 656 786"
          fill="none" stroke="url(#rimR)" stroke-opacity="0.50" stroke-width="4.4" stroke-linecap="round" filter="url(#rimSoft)"/>

    <!-- Delicate crown hairline arc -->
    <path d="M270 86 C294 52 358 38 408 68"
          fill="none" stroke="#fffdf4" stroke-opacity="0.24" stroke-width="2.6" stroke-linecap="round" filter="url(#rimSoft)"/>
  </g>
</svg>`;

  const uri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  placeholderCache.set(cacheKey, uri);
  return uri;
}
