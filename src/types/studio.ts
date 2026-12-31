import {
  EXTRA_STUDIO_FONT_LABELS,
  type ExtraStudioFontFamily,
} from '../data/extraStudioFonts';

export type StudioFormat = '16:9' | '9:16' | '1:1' | '4:5';

export type StudioImageMask =
  | 'none'
  | 'rounded'
  | 'squircle'
  | 'circle'
  | 'arch'
  | 'pill'
  | 'diamond'
  | 'hexagon'
  | 'fade-bottom'
  | 'fade-vertical'
  | 'fade-radial'
  | 'vignette';

export type StudioMetalPreset = 'none' | 'gold' | 'fire' | 'ice' | 'chrome' | 'rose-gold';

export type StudioCutoutMode = 'auto-edge' | 'dark-stage' | 'light-studio' | 'chroma';

export type StudioFxLayerVariant =
  // Flares & Light Beams
  | 'flare-gold'
  | 'flare-cyan'
  | 'flare-fire'
  | 'flare-ruby'
  | 'flare-violet'
  | 'flare-emerald'
  | 'flare-anamorphic'
  | 'flare-anamorphic-gold'
  | 'flare-starburst'
  | 'flare-ring-halo'
  | 'flare-prism'
  | 'flare-pillar'
  | 'flare-sunburst'
  | 'flare-duo-stage'
  | 'flare-uplight'
  | 'spotlight-cone'
  | 'radial-glow'
  | 'corner-flare'
  | 'diagonal-spotlight'
  | 'silk-gold-corners'
  // Smoke (multi-color organic fBm)
  | 'smoke-bottom'
  | 'smoke-wisps'
  | 'smoke-black'
  | 'smoke-gold'
  | 'smoke-red'
  | 'smoke-blue'
  | 'smoke-cyan'
  | 'smoke-purple'
  | 'smoke-emerald'
  | 'smoke-rose'
  // Shadows & Colored Vignettes
  | 'bottom-vignette'
  | 'top-vignette'
  | 'side-shadow-left'
  | 'side-shadow-right'
  | 'radial-shadow'
  | 'shadow-navy'
  | 'shadow-wine'
  | 'shadow-purple'
  | 'shadow-emerald'
  | 'shadow-amber'
  // Particles & Bokeh
  | 'embers-front'
  | 'stars-front'
  | 'bokeh-gold'
  | 'bokeh-cyan'
  | 'bokeh-rose';

export type StudioBorderStyle = 'solid' | 'dashed' | 'double';

export type StudioDuotonePresetId =
  | 'none'
  | 'gold-sepia'
  | 'midnight-blue'
  | 'emerald-sacred'
  | 'wine-solemn'
  | 'bw-editorial'
  | 'warm-amber'
  | 'violet-worship'
  | 'custom';

export interface StudioGuide {
  id: string;
  axis: 'x' | 'y';
  /** Position in % relative to canvas width (x) or height (y) */
  pos: number;
}

export type StudioArtCategory =
  | 'aviso'
  | 'evento'
  | 'culto'
  | 'solene'
  | 'pix'
  | 'instagram'
  | 'social'
  | 'contagem'
  | 'agenda'
  | 'boas-vindas'
  | 'versiculo'
  | 'ministerio';

export type StudioLayerKind =
  | 'text'
  | 'badge'
  | 'shape'
  | 'graphic'
  | 'image'
  | 'video'
  | 'pix-qr'
  | 'instagram-qr'
  | 'countdown'
  | 'agenda'
  | 'logo'
  | 'ticker'
  | 'effect';

export type StudioGuidedRole =
  | 'title'
  | 'badge'
  | 'headline'
  | 'subtitle'
  | 'dateTime'
  | 'body'
  | 'cta'
  | 'location'
  | 'verse'
  | 'pix'
  | 'instagram'
  | 'countdown'
  | 'agenda'
  | 'ticker';

/**
 * Offline fonts: built-in keys (bundled WOFF2/OTF/TTF + native stacks) plus user-uploaded fonts (`user-font:*`).
 */
export type StudioUserFontFamily = `user-font:${string}`;

export type BuiltInStudioFontFamily =
  // Legacy 5 (kept intact for 100% backward compatibility)
  | 'sans'
  | 'serif'
  | 'classic'
  | 'script'
  | 'mono'
  // Bundled @fontsource Display & Impacto
  | 'bebas'
  | 'anton'
  | 'oswald'
  | 'archivo-black'
  | 'barlow-condensed'
  | 'big-shoulders'
  | 'unbounded'
  | 'fredoka'
  | 'syne'
  | 'righteous'
  // Bundled @fontsource Modernas Sans
  | 'montserrat'
  | 'poppins'
  | 'outfit'
  | 'sora'
  | 'raleway'
  | 'bricolage'
  // Bundled @fontsource Editoriais & Serifadas
  | 'cormorant'
  | 'fraunces'
  | 'dm-serif'
  | 'abril'
  | 'lora'
  // Bundled @fontsource Caligráficas
  | 'great-vibes'
  | 'alex-brush'
  | 'caveat'
  | 'pacifico'
  // Bundled @fontsource Mono
  | 'roboto-mono'
  // Real Uploaded PSD Fonts (100% offline bundled)
  | 'dirtyline'
  | 'monument'
  | 'stretch-pro'
  | 'tusker-4800'
  | 'tusker-narrow'
  | 'tusker-wide'
  | 'akhand'
  | 'urbane'
  | 'gotham'
  | 'myriad-pro'
  | 'vogue'
  | 'classy-vogue'
  | 'perpetua'
  | 'komika-title'
  // Native Offline System Stacks (20 distinct typographic voices)
  | 'sys-impact'
  | 'sys-arial-black'
  | 'sys-bahnschrift'
  | 'sys-franklin'
  | 'sys-century-gothic'
  | 'sys-trebuchet'
  | 'sys-candara'
  | 'sys-corbel'
  | 'sys-georgia'
  | 'sys-palatino'
  | 'sys-garamond'
  | 'sys-cambria'
  | 'sys-constantia'
  | 'sys-book-antiqua'
  | 'sys-bodoni'
  | 'sys-baskerville'
  | 'sys-rockwell'
  | 'sys-copperplate'
  | 'sys-segoe-script'
  | 'sys-consolas'
  | ExtraStudioFontFamily;

export type StudioFontFamily = BuiltInStudioFontFamily | StudioUserFontFamily;

export type StudioEntranceAnim =
  | 'none'
  | 'fade'
  | 'rise'
  | 'drop'
  | 'slide-left'
  | 'slide-right'
  | 'slide-up-big'
  | 'slide-down-big'
  | 'zoom'
  | 'zoom-out'
  | 'blur-in'
  | 'blur-rise'
  | 'pop'
  | 'bounce-in'
  | 'elastic-up'
  | 'flip-x'
  | 'flip-y'
  | 'rotate-in'
  | 'tilt-in'
  | 'swing-in'
  | 'wipe-right'
  | 'wipe-left'
  | 'wipe-up'
  | 'wipe-down'
  | 'iris-in'
  | 'tracking-in'
  | 'glitch-in'
  | 'glow-reveal';

export type StudioLoopAnim =
  | 'none'
  | 'float'
  | 'float-wide'
  | 'pulse'
  | 'heartbeat'
  | 'breathe'
  | 'sway'
  | 'pendulum'
  | 'shimmer'
  | 'glow-pulse'
  | 'neon-flicker'
  | 'drift'
  | 'orbit'
  | 'spin-slow'
  | 'spin-reverse'
  | 'bounce-soft'
  | 'wobble'
  | 'tilt-3d'
  | 'wave-y'
  | 'zoom-kenburns'
  | 'pan-x'
  | 'flash-soft'
  | 'rubber-soft'
  | 'sparkle';

export type StudioAnimEasing = 'smooth' | 'elastic' | 'snappy' | 'linear';

export type StudioTransition =
  | 'fade'
  | 'slide'
  | 'slide-right'
  | 'slide-up'
  | 'slide-down'
  | 'zoom'
  | 'zoom-out'
  | 'blur'
  | 'flip'
  | 'wipe-right'
  | 'wipe-up'
  | 'iris'
  | 'flash-white'
  | 'none';

export type StudioBgKind = 'theme' | 'gradient' | 'mesh' | 'pattern' | 'solid' | 'media';

export type StudioShapeVariant =
  // Sólidas
  | 'rect'
  | 'square'
  | 'circle'
  | 'pill-frame'
  | 'diamond'
  | 'triangle'
  | 'pentagon'
  | 'hexagon'
  | 'octagon'
  | 'star'
  | 'cross'
  | 'arch'
  | 'ribbon'
  | 'line'
  // Vazadas (somente a borda)
  | 'rect-outline'
  | 'square-outline'
  | 'rounded-outline'
  | 'ring'
  | 'pill-outline'
  | 'arch-outline'
  | 'triangle-outline'
  | 'diamond-outline'
  | 'hexagon-outline'
  | 'double-frame'
  | 'corner-frame';

export type StudioOverlayEffectId =
  | 'none'
  | 'gold-dust'
  | 'bokeh-soft'
  | 'top-rays'
  | 'side-beam'
  | 'center-halo'
  | 'bottom-stage-glow'
  | 'twinkling-stars'
  | 'embers'
  | 'snow-petals'
  | 'aurora-veil'
  | 'floating-orbs'
  | 'lens-flares'
  | 'prism-leak'
  | 'sacred-glory'
  | 'spotlight-duo';

export type StudioTextureId =
  | 'none'
  | 'film-grain'
  | 'editorial-paper'
  | 'linen'
  | 'concrete'
  | 'analog-noise'
  | 'led-scanline'
  | 'dot-mesh'
  | 'brushed-metal'
  | 'canvas-weave';

export type StudioTextShadowStyle =
  | 'none'
  | 'soft'
  | 'deep'
  | 'hard'
  | '3d'
  | 'long'
  | 'neon'
  | 'double'
  | 'retro';

export type StudioTextEffect = 'none' | 'hollow' | 'splice' | 'echo' | 'glitch';

export type StudioBlendMode =
  | 'normal'
  | 'screen'
  | 'overlay'
  | 'multiply'
  | 'soft-light'
  | 'lighten'
  | 'color-dodge';

export interface StudioBackground {
  kind: StudioBgKind;
  /** Used when kind === 'theme' (Lumina THEME_PRESETS id) */
  themeId: string;
  /** Used when kind === 'solid' or base color for 'pattern' */
  solidColor: string;
  /** Used when kind === 'gradient' */
  gradientColors: [string, string, string?];
  gradientAngle: number; // degrees
  gradientStyle: 'linear' | 'radial' | 'conic';
  gradientAnimated: boolean;
  /** Used when kind === 'mesh' (4-point organic mesh gradient) */
  meshColors?: [string, string, string, string];
  /** Optional SVG geometric/ornamental pattern overlay (also primary when kind === 'pattern') */
  patternId?: string;
  patternColor?: string;
  patternOpacity?: number; // 0..1
  patternScale?: number; // 0.4..3
  /** Optional animated light / particle atmosphere overlay */
  overlayEffect?: StudioOverlayEffectId;
  overlayColor?: string;
  overlayIntensity?: number; // 0..1
  /** Optional subtle surface texture */
  textureId?: StudioTextureId;
  textureOpacity?: number; // 0..1
  /** Edge vignette strength 0..1 */
  vignetteStrength?: number;
  /** Used when kind === 'media' (IndexedDB mediaStorage id) */
  mediaId: string | null;
  mediaKind?: 'image' | 'video';
  mediaFit?: 'cover' | 'contain';
  /** Optional foreground atmosphere / smoke rendered above content layers */
  frontEffect?: 'none' | 'stage-smoke' | 'embers' | 'gold-dust' | 'twinkling-stars' | 'lens-flares';
  frontEffectColor?: string;
  frontEffectIntensity?: number; // 0..1
  /** Unified cinematic post-processing intensity (front smoke, light leaks, DoF sparks, color grading) 0..1 */
  atmosphereIntensity?: number;
  /** Soft two-stop unified color grading wash rendered above all layers (soft-light) */
  colorGradingColors?: [string, string];
  /** Tint for foreground organic fBm smoke licking the headline */
  smokeFrontColor?: string;
  /** Tint for foreground lateral light leak flares */
  frontFlareColor?: string;
  /** Overlay scrim darkness 0..0.9 */
  scrimOpacity: number;
  /** Optional blur 0..24 px */
  blurPx: number;
  /** Motion speed multiplier 0.25..2.0 */
  motionSpeed: number;
}

export type StudioClipMaskType =
  | 'none'
  | 'circle'
  | 'squircle'
  | 'arch'
  | 'diamond'
  | 'fade-bottom'
  | 'hexagon';

export interface StudioSnapGuide {
  id: string;
  axis: 'x' | 'y';
  posPercent: number; // 0..100
  origin: 'stage' | 'sibling' | 'thirds' | 'spacing';
  label?: string;
  /** Optional gap span rendered for equal-spacing indicators (all values in %) */
  gapSpan?: {
    from: number;
    to: number;
    crossPos: number;
    distanceLabel: string;
  };
}

export type StudioAlignmentAction =
  | 'center-h'
  | 'center-v'
  | 'center-both'
  | 'align-left'
  | 'align-right'
  | 'align-top'
  | 'align-bottom'
  | 'distribute-h'
  | 'distribute-v'
  | 'match-width'
  | 'match-height';

export interface StudioTextAccentRun {
  /** Inclusive UTF-16 character index in raw layer.text */
  start: number;
  /** Exclusive UTF-16 character index in raw layer.text */
  end: number;
  /** Optional second font applied only to this character range */
  fontFamily?: StudioFontFamily;
  /** Optional original Photoshop PostScript font name for this range */
  psdFontName?: string;
  /** Optional independent color applied only to this character range */
  color?: string;
  /** Forces uppercase or lowercase on this range independently of the layer uppercase setting */
  caseTransform?: 'upper' | 'lower';
  /** Legacy alias for caseTransform: 'lower' */
  lowercase?: boolean;
}

export interface StudioLayerStyle {
  fontFamily?: StudioFontFamily;
  /** Font size in cqw units (relative to canvas width) */
  fontSizeCqw?: number;
  fontWeight?: 300 | 400 | 500 | 600 | 700 | 800 | 900;
  /** Exact primary Photoshop PostScript font name preserved from imported PSD */
  psdFontName?: string;
  /** All exact Photoshop font names present across styleRuns of the original PSD layer */
  psdFonts?: string[];
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  uppercase?: boolean;
  textAlign?: 'left' | 'center' | 'right';
  letterSpacingEm?: number;
  wordSpacingEm?: number;
  lineHeight?: number;
  color?: string;
  /** Optional character-range font/color/case overrides inside the same text layer */
  textAccentRuns?: StudioTextAccentRun[];
  textShadow?: boolean;
  /** Layer clipping mask (circle, arch, squircle, diamond, fade-bottom) */
  clipMask?: StudioClipMaskType;
  clipMaskRadius?: number;
  /** Rich text effects */
  textGradient?: [string, string, ...string[]] | null;
  textGradientAngle?: number;
  /** Scales each line separately so multi-line headlines share the exact same visual width */
  textBlockJustify?: boolean;
  /** Prevents automatic line wrapping (useful for single-line imported PSD text layers) */
  noWrap?: boolean;
  textStrokeWidth?: number; // 0..6 (scaled relative to font)
  textStrokeColor?: string;
  textGlowColor?: string;
  textGlowSize?: number; // 0..40
  textShadowStyle?: StudioTextShadowStyle;
  /** Metallic 3D bevel + sheen preset compatible with gradient fills */
  textMetalStyle?: StudioMetalPreset;
  /** Canva-style signature text effect */
  textEffect?: StudioTextEffect;
  /** Secondary color for splice/echo/glitch effects */
  textEffectColor?: string;
  /** Offset distance 1..15 (default 6) for splice/echo/glitch */
  textEffectOffset?: number;
  /** Stroke thickness 1..10 (default 3) for hollow/splice */
  textEffectThickness?: number;
  /** Curved text arc intensity (-100 = frown down, +100 = smile up, 0 = straight) */
  textCurve?: number;
  /** 'arc' bends up/down; 'circle' wraps 360° around an orbital ring */
  textCurveMode?: 'arc' | 'circle';
  /** Orbital ring radius (% of box half-size, 24..46, default 38) */
  textCurveRadius?: number;
  /** Fine custom drop shadow controls */
  textShadowOffsetX?: number; // px (-30..30)
  textShadowOffsetY?: number; // px (-30..30)
  textShadowBlur?: number; // px (0..40)
  textShadowColor?: string;
  textShadowOpacity?: number; // 0..1
  textHighlightEnabled?: boolean;
  textHighlightColor?: string;
  textHighlightOpacity?: number; // 0..1
  textHighlightRadius?: number; // 0..1 (em multiplier, default 0.16)
  textHighlightPad?: number; // 0.1..0.8 (em horizontal padding, default 0.34)
  textHighlightPadY?: number; // 0..0.5 (em vertical padding, default 0.12)
  /** Container / card background */
  bgColor?: string;
  bgOpacity?: number; // 0..1
  cardGradient?: [string, string] | null;
  cardGradientAngle?: number;
  backdropBlurPx?: number;
  borderColor?: string;
  borderWidth?: number;
  borderStyle?: StudioBorderStyle;
  borderRadius?: number; // in px at 1000px base (scaled with cqw)
  paddingCqw?: number;
  imagePaddingCqw?: number;
  boxShadow?: boolean;
  /** Shape & Vector Graphic specific */
  shapeVariant?: StudioShapeVariant;
  accentColor?: string;
  graphicFillMode?: 'solid' | 'gradient' | 'outline';
  graphicGradient?: [string, string];
  graphicStrokeWidth?: number;
  /** Blend & CSS visual filters */
  blendMode?: StudioBlendMode;
  filterBrightness?: number; // 0.3..2 (default 1)
  filterContrast?: number; // 0.3..2 (default 1)
  filterSaturate?: number; // 0..2.5 (default 1)
  filterBlur?: number; // 0..16 px
  filterHue?: number; // -180..180 deg
  /** Native effect layer (optical flare, smoke plume, embers, spotlight) */
  fxVariant?: StudioFxLayerVariant;
  fxColor?: string;
  fxIntensity?: number; // 0.2..1.5
  /** Media fit */
  mediaFit?: 'cover' | 'contain';
}

export interface StudioLayerAnim {
  entrance: StudioEntranceAnim;
  entranceDelayMs: number;
  entranceDurationMs: number;
  entranceEasing?: StudioAnimEasing;
  loop: StudioLoopAnim;
  /** Loop cycle speed in seconds */
  loopDurationSec: number;
}

export interface StudioAgendaItem {
  id: string;
  time: string;
  label: string;
  detail?: string;
}

export interface StudioPsdTextData {
  text: string;
  rotation: number;
  x: number;
  y: number;
  width: number;
  height: number;
  style: StudioLayerStyle;
  /** Exact primary Photoshop PostScript font name (e.g. "Gotham-Black") */
  psdFontName?: string;
  /** All exact Photoshop font names detected across styleRuns in this layer */
  psdFonts?: string[];
  isCurved?: boolean;
  isComplexFx?: boolean;
}

export interface StudioPsdOriginSnapshot {
  mediaId?: string | null;
  mediaKind?: 'image' | 'video';
  imageMask?: StudioImageMask;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  style: StudioLayerStyle;
  psdTextData: StudioPsdTextData;
}

export interface StudioLayer {
  id: string;
  name: string;
  kind: StudioLayerKind;
  /** Optional group identifier so grouped layers move and align together */
  groupId?: string;
  /** When set, appears cleanly in Modo Guiado */
  guidedRole?: StudioGuidedRole;
  /** Percentage geometry (0..100) relative to canvas width/height */
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number; // degrees
  flipX?: boolean;
  flipY?: boolean;
  opacity: number; // 0..1
  zIndex: number;
  visible: boolean;
  locked: boolean;
  /** Image framing mask & crop focus (used when kind === 'image') */
  imageMask?: StudioImageMask;
  /** Vertical % (10..85, default 38) where bottom fade begins when imageMask === 'fade-bottom' */
  imageFadeStart?: number;
  /** Softness span % (10..75, default 52) controlling transition length of bottom fade */
  imageFadeSoftness?: number;
  imageScale?: number; // 1..2.5
  imagePosX?: number; // 0..100
  imagePosY?: number; // 0..100
  /** Image duotone & tint color treatment */
  imageDuotone?: StudioDuotonePresetId;
  imageDuotoneShadow?: string;
  imageDuotoneHighlight?: string;
  imageDuotoneIntensity?: number; // 0..1
  imageTintColor?: string;
  imageTintOpacity?: number; // 0..1
  imageTintBlend?: StudioBlendMode;
  /** Portrait cutout & backlit rim light */
  imageRimColor?: string;
  imageRimSize?: number; // 0..42
  imageAutoCutout?: boolean;
  imageCutoutTolerance?: number; // 8..85
  imageCutoutSoftness?: number; // 0..6
  imageCutoutMode?: StudioCutoutMode;
  /** Target hex color removed when imageCutoutMode === 'chroma' */
  imageCutoutColor?: string;
  /** Non-destructive reference to the original image before AI cutout/brush or upscaling */
  imageOriginalMediaId?: string | null;
  /** True when layer mediaId already holds a persisted transparent AI/brush cutout PNG */
  imageCutoutApplied?: boolean;
  /** Applied offline upscale factor (2x or 4x) */
  imageUpscaleFactor?: 2 | 4;
  /** Non-destructive real-time photo polish (0..100) */
  imageSharpen?: number;
  imageDenoise?: number;
  imageGrain?: number;
  imageGrainSize?: 'fine' | 'medium' | 'cinema';
  imageGrainMono?: boolean;
  /** Primary text content (text, badge, ticker, countdown label, etc.) */
  text?: string;
  /** Graphic catalog id (when kind === 'graphic') */
  graphicId?: string;
  /** Media id from IndexedDB (image / video layers) */
  mediaId?: string | null;
  mediaKind?: 'image' | 'video';
  /** Original editable text metadata saved on pixel-faithful imported PSD text layers */
  psdTextData?: StudioPsdTextData;
  /** Lightweight snapshot saved before converting a PSD image text layer so users can revert safely */
  psdOriginSnapshot?: StudioPsdOriginSnapshot;
  /** PIX block options */
  pixUseGlobal?: boolean;
  pixKey?: string;
  pixKeyOverride?: string;
  pixMerchantName?: string;
  pixMerchantOverride?: string;
  pixMerchantCity?: string;
  pixCityOverride?: string;
  pixCaption?: string;
  pixShowKeyText?: boolean;
  /** Instagram block options */
  igUseGlobal?: boolean;
  instagramHandle?: string;
  igHandleOverride?: string;
  igCaption?: string;
  /** Countdown block options */
  countdownMode?: 'duration' | 'target-time';
  countdownDurationSec?: number;
  countdownTargetTime?: string; // HH:MM
  countdownFinishText?: string;
  countdownStyle?: StudioCountdownStyle;
  countdownShowDigital?: boolean;
  countdownDigitMotion?: StudioCountdownDigitMotion;
  countdownUrgentPulse?: boolean;
  countdownUrgentColor?: string;
  /** Agenda block options */
  agendaItems?: StudioAgendaItem[];
  agendaTitle?: string;
  /** Ticker / ribbon options */
  tickerSpeedSec?: number;
  tickerDirection?: 'left' | 'right';
  tickerMaterial?: StudioTickerMaterial;
  tickerSeparator?: string;
  tickerLeadLabel?: string;
  tickerLeadBgColor?: string;
  tickerLeadTextColor?: string;
  tickerCastShadow?: number; // 0..1
  tickerSheen?: boolean;
  tickerEntrance?: StudioTickerEntrance;
  tickerPaused?: boolean;
  /** Badge / embossed seal options */
  badgeShape?: StudioBadgeShape;
  badgeMaterial?: StudioBadgeMaterial;
  badgeCenterText?: string;
  badgeSpinSpeedSec?: number;
  badgeSpinDirection?: 'cw' | 'ccw' | 'none';
  /** Style & motion */
  style: StudioLayerStyle;
  anim: StudioLayerAnim;
}

export type StudioTickerMaterial =
  | 'satin'
  | 'matte-tape'
  | 'brushed-metal'
  | 'broadcast-glass'
  | 'stage-vinyl';

export type StudioTickerEntrance = 'none' | 'sweep-left' | 'sweep-right' | 'cross-over';

export type StudioCountdownStyle = 'classic' | 'split-flap' | 'sculpted' | 'newyear-clock';

export type StudioCountdownDigitMotion = 'none' | 'flip' | 'pulse';

export type StudioBadgeShape = 'pill' | 'orbital-seal';

export type StudioBadgeMaterial = 'metal-seal' | 'satin-patch' | 'wax-seal' | 'glass-disc';

export interface StudioArtPage {
  id: string;
  name?: string;
  background: StudioBackground;
  layers: StudioLayer[];
}

export interface StudioArt {
  id: string;
  name: string;
  category: StudioArtCategory;
  format: StudioFormat;
  /** Optional exact pixel width preserved from an imported design (e.g. PSD) */
  customWidth?: number;
  /** Optional exact pixel height preserved from an imported design (e.g. PSD) */
  customHeight?: number;
  accentColor: string;
  /** Active page background & layers (always synced for backward compatibility) */
  background: StudioBackground;
  layers: StudioLayer[];
  /** Optional multi-page carousel slides */
  pages?: StudioArtPage[];
  activePageId?: string;
  /** Optional custom draggable ruler guides */
  guides?: StudioGuide[];
  /** Optional folder/series organization id */
  folderId?: string | null;
  /** Default time in seconds when played inside a loop playlist */
  defaultDurationSec: number;
  transition: StudioTransition;
  createdAt: number;
  updatedAt: number;
}

export interface StudioPlaylistItem {
  id: string;
  artId: string;
  durationSec: number;
  transition?: StudioTransition;
}

export interface StudioPlaylist {
  id: string;
  name: string;
  format: StudioFormat;
  items: StudioPlaylistItem[];
  repeat: boolean;
  defaultTransition: StudioTransition;
  createdAt: number;
  updatedAt: number;
}

export interface StudioBrandKit {
  brandName: string;
  churchAddress?: string;
  churchInstagram?: string;
  defaultTime?: string;
  defaultSpeaker?: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  textColor: string;
  mutedTextColor: string;
  headlineFont: StudioFontFamily;
  subtitleFont: StudioFontFamily;
  badgeFont: StudioFontFamily;
  updatedAt: number;
}

export interface StudioArtRecord {
  id: string;
  draft: StudioArt;
  /** Immutable snapshot available inside the main Lumina program */
  published: StudioArt | null;
  publishedAt: number | null;
  updatedAt: number;
}

export interface StudioPlaylistRecord {
  id: string;
  draft: StudioPlaylist;
  /** Immutable snapshot available inside the main Lumina program */
  published: StudioPlaylist | null;
  publishedAt: number | null;
  updatedAt: number;
}

export interface StudioCatalogState {
  arts: StudioArtRecord[];
  playlists: StudioPlaylistRecord[];
}

export interface StudioLiveLoopState {
  active: boolean;
  paused: boolean;
  playlistId: string | null;
  playlistName: string;
  format: StudioFormat;
  currentIndex: number;
  totalItems: number;
  slideStartedAt: number;
  durationSec: number;
}

export const STUDIO_CATEGORY_LABELS: Record<StudioArtCategory, string> = {
  aviso: 'Aviso',
  evento: 'Evento',
  culto: 'Culto Especial',
  solene: 'Momento Solene',
  pix: 'PIX Oferta',
  instagram: 'Instagram',
  social: 'Social / Comunidade',
  contagem: 'Contadores',
  agenda: 'Agenda',
  'boas-vindas': 'Boas-Vindas',
  versiculo: 'Versículo',
  ministerio: 'Ministério',
};

export const STUDIO_ENTRANCE_LABELS: Record<StudioEntranceAnim, string> = {
  none: 'Nenhuma',
  fade: 'Esmaecer',
  rise: 'Subir suave',
  drop: 'Descer suave',
  'slide-left': 'Entrar da esquerda',
  'slide-right': 'Entrar da direita',
  'slide-up-big': 'Subir amplo',
  'slide-down-big': 'Descer amplo',
  zoom: 'Zoom suave',
  'zoom-out': 'Zoom recuando',
  'blur-in': 'Desfocar e revelar',
  'blur-rise': 'Desfocar subindo',
  pop: 'Salto elástico',
  'bounce-in': 'Quique suave',
  'elastic-up': 'Elástico subindo',
  'flip-x': 'Virar vertical (3D)',
  'flip-y': 'Virar horizontal (3D)',
  'rotate-in': 'Girar suave',
  'tilt-in': 'Inclinar 3D',
  'swing-in': 'Balanço de entrada',
  'wipe-right': 'Revelar à direita',
  'wipe-left': 'Revelar à esquerda',
  'wipe-up': 'Revelar subindo',
  'wipe-down': 'Revelar descendo',
  'iris-in': 'Abertura circular',
  'tracking-in': 'Expandir letras',
  'glitch-in': 'Pulso digital',
  'glow-reveal': 'Brilho celestial',
};

export const STUDIO_LOOP_LABELS: Record<StudioLoopAnim, string> = {
  none: 'Parado',
  float: 'Flutuar',
  'float-wide': 'Flutuar amplo',
  pulse: 'Pulso suave',
  heartbeat: 'Batimento',
  breathe: 'Respirar (escala)',
  sway: 'Balanço leve',
  pendulum: 'Pêndulo',
  shimmer: 'Brilho vivo',
  'glow-pulse': 'Halo pulsante',
  'neon-flicker': 'Neon vivo',
  drift: 'Deriva lenta',
  orbit: 'Órbita suave',
  'spin-slow': 'Girar contínuo',
  'spin-reverse': 'Girar reverso',
  'bounce-soft': 'Quique leve',
  wobble: 'Oscilar suave',
  'tilt-3d': 'Inclinação 3D',
  'wave-y': 'Onda vertical',
  'zoom-kenburns': 'Ken Burns (zoom)',
  'pan-x': 'Deslize panorâmico',
  'flash-soft': 'Cintilar suave',
  'rubber-soft': 'Elástico sutil',
  sparkle: 'Estrela viva',
};

export const STUDIO_EASING_LABELS: Record<StudioAnimEasing, string> = {
  smooth: 'Suave',
  elastic: 'Elástico',
  snappy: 'Ágil',
  linear: 'Linear',
};

export const STUDIO_TRANSITION_LABELS: Record<StudioTransition, string> = {
  fade: 'Esmaecer',
  slide: 'Deslizar esquerda',
  'slide-right': 'Deslizar direita',
  'slide-up': 'Subir cortina',
  'slide-down': 'Descer cortina',
  zoom: 'Zoom suave',
  'zoom-out': 'Zoom recuo',
  blur: 'Desfoque cinematográfico',
  flip: 'Virar 3D',
  'wipe-right': 'Cortina lateral',
  'wipe-up': 'Cortina vertical',
  iris: 'Íris circular',
  'flash-white': 'Clarão de luz',
  none: 'Corte direto',
};

export const STUDIO_TEXT_SHADOW_LABELS: Record<StudioTextShadowStyle, string> = {
  none: 'Sem sombra',
  soft: 'Suave',
  deep: 'Profunda (LED)',
  hard: 'Recorte seco',
  '3d': 'Extrusão 3D',
  long: 'Sombra longa',
  neon: 'Brilho Neon',
  double: 'Contorno duplo',
  retro: 'Retrô deslocada',
};

export const STUDIO_TEXT_EFFECT_LABELS: Record<StudioTextEffect, string> = {
  none: 'Normal',
  hollow: 'Vazado',
  splice: 'Emenda',
  echo: 'Eco',
  glitch: 'Glitch',
};

export const STUDIO_BLEND_MODE_LABELS: Record<StudioBlendMode, string> = {
  normal: 'Normal',
  screen: 'Tela (Screen)',
  overlay: 'Sobrepor',
  multiply: 'Multiplicar',
  'soft-light': 'Luz suave',
  lighten: 'Clarear',
  'color-dodge': 'Subexposição (Brilho)',
};

export const STUDIO_METAL_LABELS: Record<StudioMetalPreset, string> = {
  none: 'Nenhum',
  gold: 'Ouro 3D',
  fire: 'Fogo Gradiente',
  ice: 'Ciano Gelo',
  chrome: 'Prata Cromada',
  'rose-gold': 'Ouro Rosé',
};

export const STUDIO_FX_VARIANT_META: Record<
  StudioFxLayerVariant,
  {
    label: string;
    category: 'flare' | 'smoke' | 'shadow' | 'particles';
    defaultColor: string;
    defaultBlend: StudioBlendMode;
  }
> = {
  // Flares & Light Beams
  'flare-gold': { label: 'Flare Dourado', category: 'flare', defaultColor: '#fbbf24', defaultBlend: 'screen' },
  'flare-cyan': { label: 'Flare Ciano', category: 'flare', defaultColor: '#38bdf8', defaultBlend: 'screen' },
  'flare-fire': { label: 'Clarão Fogo', category: 'flare', defaultColor: '#f97316', defaultBlend: 'screen' },
  'flare-ruby': { label: 'Flare Rubi', category: 'flare', defaultColor: '#ef4444', defaultBlend: 'screen' },
  'flare-violet': { label: 'Flare Violeta', category: 'flare', defaultColor: '#a855f7', defaultBlend: 'screen' },
  'flare-emerald': { label: 'Flare Esmeralda', category: 'flare', defaultColor: '#10b981', defaultBlend: 'screen' },
  'flare-anamorphic': { label: 'Anamórfico Azul', category: 'flare', defaultColor: '#93c5fd', defaultBlend: 'color-dodge' },
  'flare-anamorphic-gold': { label: 'Anamórfico Ouro', category: 'flare', defaultColor: '#fcd34d', defaultBlend: 'screen' },
  'flare-starburst': { label: 'Estrela Óptica', category: 'flare', defaultColor: '#fef08a', defaultBlend: 'screen' },
  'flare-ring-halo': { label: 'Halo de Lente', category: 'flare', defaultColor: '#fde68a', defaultBlend: 'screen' },
  'flare-prism': { label: 'Vazamento Prisma', category: 'flare', defaultColor: '#fb7185', defaultBlend: 'screen' },
  'flare-pillar': { label: 'Pilar de Luz', category: 'flare', defaultColor: '#fef3c7', defaultBlend: 'screen' },
  'flare-sunburst': { label: 'Raios Solares', category: 'flare', defaultColor: '#fbbf24', defaultBlend: 'screen' },
  'flare-duo-stage': { label: 'Holofotes Cruzados', category: 'flare', defaultColor: '#38bdf8', defaultBlend: 'screen' },
  'flare-uplight': { label: 'Luz de Piso', category: 'flare', defaultColor: '#f59e0b', defaultBlend: 'screen' },
  'spotlight-cone': { label: 'Feixe de Refletor', category: 'flare', defaultColor: '#fde68a', defaultBlend: 'screen' },
  'radial-glow': { label: 'Rim Light Radial', category: 'flare', defaultColor: '#ff5500', defaultBlend: 'screen' },
  'corner-flare': { label: 'Flare de Canto', category: 'flare', defaultColor: '#ff7a1a', defaultBlend: 'screen' },
  'diagonal-spotlight': { label: 'Spot Diagonal', category: 'flare', defaultColor: '#00e5ff', defaultBlend: 'screen' },
  'silk-gold-corners': { label: 'Seda Dourada (Cantos)', category: 'flare', defaultColor: '#d4a03a', defaultBlend: 'normal' },
  // Smoke (organic fBm multi-color)
  'smoke-bottom': { label: 'Fumaça Branca', category: 'smoke', defaultColor: '#e2e8f0', defaultBlend: 'screen' },
  'smoke-wisps': { label: 'Névoa Cinza', category: 'smoke', defaultColor: '#cbd5e1', defaultBlend: 'screen' },
  'smoke-black': { label: 'Fumaça Negra', category: 'smoke', defaultColor: '#09090b', defaultBlend: 'normal' },
  'smoke-gold': { label: 'Fumaça Dourada', category: 'smoke', defaultColor: '#f59e0b', defaultBlend: 'screen' },
  'smoke-red': { label: 'Fumaça Vermelha', category: 'smoke', defaultColor: '#dc2626', defaultBlend: 'screen' },
  'smoke-blue': { label: 'Fumaça Azul', category: 'smoke', defaultColor: '#2563eb', defaultBlend: 'screen' },
  'smoke-cyan': { label: 'Fumaça Ciano', category: 'smoke', defaultColor: '#06b6d4', defaultBlend: 'screen' },
  'smoke-purple': { label: 'Fumaça Roxa', category: 'smoke', defaultColor: '#9333ea', defaultBlend: 'screen' },
  'smoke-emerald': { label: 'Fumaça Verde', category: 'smoke', defaultColor: '#10b981', defaultBlend: 'screen' },
  'smoke-rose': { label: 'Fumaça Rosa', category: 'smoke', defaultColor: '#ec4899', defaultBlend: 'screen' },
  // Shadows & Colored Vignettes
  'bottom-vignette': { label: 'Sombra Inferior', category: 'shadow', defaultColor: '#050404', defaultBlend: 'normal' },
  'top-vignette': { label: 'Sombra Superior', category: 'shadow', defaultColor: '#050404', defaultBlend: 'normal' },
  'side-shadow-left': { label: 'Sombra Esquerda', category: 'shadow', defaultColor: '#050404', defaultBlend: 'normal' },
  'side-shadow-right': { label: 'Sombra Direita', category: 'shadow', defaultColor: '#050404', defaultBlend: 'normal' },
  'radial-shadow': { label: 'Vinheta de Borda', category: 'shadow', defaultColor: '#050404', defaultBlend: 'normal' },
  'shadow-navy': { label: 'Sombra Azul Marinho', category: 'shadow', defaultColor: '#07142b', defaultBlend: 'normal' },
  'shadow-wine': { label: 'Sombra Vinho', category: 'shadow', defaultColor: '#2c0711', defaultBlend: 'normal' },
  'shadow-purple': { label: 'Sombra Roxa', category: 'shadow', defaultColor: '#1b0830', defaultBlend: 'normal' },
  'shadow-emerald': { label: 'Sombra Verde', category: 'shadow', defaultColor: '#042119', defaultBlend: 'normal' },
  'shadow-amber': { label: 'Sombra Café / Âmbar', category: 'shadow', defaultColor: '#2b1606', defaultBlend: 'normal' },
  // Particles & Bokeh
  'embers-front': { label: 'Brasas Frontais', category: 'particles', defaultColor: '#fb923c', defaultBlend: 'screen' },
  'stars-front': { label: 'Poeira Estelar', category: 'particles', defaultColor: '#bae6fd', defaultBlend: 'screen' },
  'bokeh-gold': { label: 'Bokeh Dourado', category: 'particles', defaultColor: '#f5d78e', defaultBlend: 'screen' },
  'bokeh-cyan': { label: 'Bokeh Ciano', category: 'particles', defaultColor: '#38bdf8', defaultBlend: 'screen' },
  'bokeh-rose': { label: 'Bokeh Rosa', category: 'particles', defaultColor: '#f472b6', defaultBlend: 'screen' },
};

export const STUDIO_FONT_LABELS: Record<BuiltInStudioFontFamily, string> & Record<string, string> = {
  sans: 'Plus Jakarta Sans',
  serif: 'Playfair Display',
  classic: 'Cinzel',
  script: 'Dancing Script',
  mono: 'JetBrains Mono',
  bebas: 'Bebas Neue',
  anton: 'Anton',
  oswald: 'Oswald',
  'archivo-black': 'Archivo Black',
  'barlow-condensed': 'Barlow Condensed',
  'big-shoulders': 'Big Shoulders Display',
  unbounded: 'Unbounded',
  fredoka: 'Fredoka',
  syne: 'Syne',
  righteous: 'Righteous',
  montserrat: 'Montserrat',
  poppins: 'Poppins',
  sora: 'Sora',
  outfit: 'Outfit',
  raleway: 'Raleway',
  bricolage: 'Bricolage Grotesque',
  cormorant: 'Cormorant Garamond',
  fraunces: 'Fraunces',
  'dm-serif': 'DM Serif Display',
  abril: 'Abril Fatface',
  lora: 'Lora',
  'great-vibes': 'Great Vibes',
  'alex-brush': 'Alex Brush',
  caveat: 'Caveat',
  pacifico: 'Pacifico',
  'roboto-mono': 'Roboto Mono',
  dirtyline: 'Dirtyline 36Daysoftype',
  monument: 'Monument Extended',
  'stretch-pro': 'Stretch Pro',
  'tusker-4800': 'Tusker Grotesk',
  'tusker-narrow': 'Tusker Grotesk Narrow',
  'tusker-wide': 'Tusker Grotesk Wide',
  akhand: 'Akhand Soft',
  urbane: 'Urbane',
  gotham: 'Gotham',
  'myriad-pro': 'Myriad Pro',
  vogue: 'Vogue',
  'classy-vogue': 'Classy Vogue',
  perpetua: 'Perpetua',
  'komika-title': 'Komika Title Axis',
  'sys-impact': 'Impact',
  'sys-arial-black': 'Arial Black',
  'sys-bahnschrift': 'Bahnschrift',
  'sys-franklin': 'Franklin Gothic',
  'sys-century-gothic': 'Century Gothic',
  'sys-trebuchet': 'Trebuchet MS',
  'sys-candara': 'Candara',
  'sys-corbel': 'Corbel',
  'sys-georgia': 'Georgia',
  'sys-palatino': 'Palatino',
  'sys-garamond': 'Garamond',
  'sys-cambria': 'Cambria',
  'sys-constantia': 'Constantia',
  'sys-book-antiqua': 'Book Antiqua',
  'sys-bodoni': 'Bodoni Classic',
  'sys-baskerville': 'Baskerville',
  'sys-rockwell': 'Rockwell Slab',
  'sys-copperplate': 'Copperplate',
  'sys-segoe-script': 'Segoe Script',
  'sys-consolas': 'Consolas',
  ...EXTRA_STUDIO_FONT_LABELS,
};

export interface StudioColorPalette {
  id: string;
  name: string;
  category?: string;
  accent: string;
  gradient: [string, string, string];
  text: string;
  muted: string;
  themeId: string;
}

/** Legacy 6 palettes retained here; full 64-palette catalog lives in src/data/studioBackgrounds.ts */
export const STUDIO_COLOR_PALETTES: StudioColorPalette[] = [
  {
    id: 'noite-azul',
    name: 'Azul Celestial',
    category: 'adoracao',
    accent: '#60a5fa',
    gradient: ['#050b18', '#0d2552', '#173e82'],
    text: '#f8fafc',
    muted: '#cbd5e1',
    themeId: 'cmg-cruz-azul-celestial',
  },
  {
    id: 'ouro-gloria',
    name: 'Ouro & Âmbar',
    category: 'ouro',
    accent: '#fbbf24',
    gradient: ['#120a03', '#3b2106', '#6b3b09'],
    text: '#fffbeb',
    muted: '#fde68a',
    themeId: 'cmg-cruz-gloria-dourada',
  },
  {
    id: 'esmeralda',
    name: 'Esmeralda',
    category: 'natureza',
    accent: '#34d399',
    gradient: ['#03110d', '#063729', '#0a5a42'],
    text: '#ecfdf5',
    muted: '#a7f3d0',
    themeId: 'aurora-esmeralda',
  },
  {
    id: 'carmesim',
    name: 'Vinho & Luz',
    category: 'solene',
    accent: '#fb7185',
    gradient: ['#140307', '#4c0d1f', '#7f1d35'],
    text: '#fff1f2',
    muted: '#fecdd3',
    themeId: 'cmg-cruz-calvario',
  },
  {
    id: 'ardosia-led',
    name: 'Minimal LED',
    category: 'minimal',
    accent: '#e2e8f0',
    gradient: ['#070a0f', '#141c28', '#243244'],
    text: '#f8fafc',
    muted: '#cbd5e1',
    themeId: 'cmg-cruz-minimal-led',
  },
  {
    id: 'fogo-vivo',
    name: 'Fogo & Cobre',
    category: 'conferencia',
    accent: '#fb923c',
    gradient: ['#140602', '#521a06', '#9a3412'],
    text: '#fff7ed',
    muted: '#fed7aa',
    themeId: 'cmg-fogo-espirito',
  },
];
