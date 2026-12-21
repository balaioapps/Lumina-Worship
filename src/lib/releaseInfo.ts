declare const __LUMINA_APP_VERSION__: string | undefined;

export const APP_VERSION: string =
  typeof __LUMINA_APP_VERSION__ === 'string' && __LUMINA_APP_VERSION__.trim()
    ? __LUMINA_APP_VERSION__.trim()
    : '1.5.0';

/**
 * Central distribution brand & optional support/donation configuration.
 * Edit the fields below before publishing your public release to point
 * churches to your official support page and/or PIX key.
 */
export const LUMINA_BRAND_SUPPORT = {
  brandName: 'Lumina Worship',
  licenseLabel: 'Gratuito para igrejas e ministérios',
  missionSummary:
    'Desenvolvido para servir a igreja local com projeção profissional, simplicidade na operação ao vivo e funcionamento 100% offline.',
  supportUrl: 'https://github.com/sponsors',
  supportButtonLabel: 'Apoiar o desenvolvimento',
  /** Optional: fill with your official PIX key to display copy button + local QR code. */
  pixKey: '',
  pixRecipient: 'Projeto Lumina Worship',
  pixDescription: 'Oferta voluntária para manutenção e novas versões gratuitas',
} as const;

export interface ReleaseHighlight {
  title: string;
  description: string;
}

export interface ReleaseNotesEntry {
  version: string;
  dateLabel: string;
  headline: string;
  highlights: ReleaseHighlight[];
}

export const RELEASE_NOTES_CATALOG: ReleaseNotesEntry[] = [
  {
    version: '1.5.0',
    dateLabel: 'Versão Estável Atual',
    headline: 'Pronto para distribuição em igrejas com cifras alinhadas e instalação mais leve',
    highlights: [
      {
        title: 'Busca unificada priorizando Cifra Club',
        description:
          'Pesquise por nome da música, apenas cantor ou um trecho da letra. Letra e cifras alinhadas são importadas automaticamente, usando o LRCLIB como alternativa.',
      },
      {
        title: 'Cifras alinhadas exclusivamente no Retorno de Músicos',
        description:
          'Slide atual e próximo exibem acordes alinhados exatamente acima das palavras, com transposição de tom feita pelos músicos e sincronizada para todas as telas.',
      },
      {
        title: 'Módulos independentes em janelas nativas',
        description:
          'Estúdio de Artes, Emet PC, Mesa DMX e Live Instagram podem ser abertos, minimizados e fechados em janelas próprias sem interromper a projeção.',
      },
      {
        title: 'Assistente inicial e instalador otimizado',
        description:
          'Configuração guiada da igreja em 3 passos na primeira abertura, pacote Windows mais enxuto e aviso discreto de atualizações do canal estável.',
      },
    ],
  },
  {
    version: '1.4.0',
    dateLabel: 'Versão Anterior',
    headline: 'Estúdio de Artes, Emet PC e Controle Remoto aprimorados',
    highlights: [
      {
        title: 'Modo Básico personalizável para voluntários',
        description:
          'Ative uma interface simplificada com apenas os recursos essenciais do culto, mantendo todas as funções avançadas acessíveis quando precisar.',
      },
      {
        title: 'Backup completo e transferência por Wi-Fi local',
        description:
          'Exporte ou transfira músicas, cultos, logo, fundos e configurações entre computadores da igreja na mesma rede sem depender de internet.',
      },
      {
        title: 'Bíblia offline com NVI, ARA e NTLH',
        description:
          'Busca instantânea por referência ou palavras com projeção editorial em tela cheia ou tarja inferior (lower-third).',
      },
    ],
  },
];

export const ONBOARDING_COMPLETED_KEY = 'lumina_onboarding_completed_v1';
export const LAST_SEEN_VERSION_KEY = 'lumina_last_seen_version_v1';

export function getOnboardingCompleted(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_COMPLETED_KEY) === '1';
  } catch {
    return true;
  }
}

export function markOnboardingCompleted(version: string = APP_VERSION): void {
  try {
    localStorage.setItem(ONBOARDING_COMPLETED_KEY, '1');
    if (version.trim()) {
      localStorage.setItem(LAST_SEEN_VERSION_KEY, version.trim());
    }
  } catch {
    // ignore storage quota errors
  }
}

export function getLastSeenVersion(): string | null {
  try {
    const raw = localStorage.getItem(LAST_SEEN_VERSION_KEY);
    return raw && raw.trim() ? raw.trim() : null;
  } catch {
    return null;
  }
}

export function markVersionSeen(version: string = APP_VERSION): void {
  try {
    if (version.trim()) {
      localStorage.setItem(LAST_SEEN_VERSION_KEY, version.trim());
    }
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Returns true only for genuinely fresh installations that haven't completed
 * onboarding yet and still carry the default church identity.
 */
export function shouldShowOnboardingOnLaunch(
  churchName: string,
  churchLogoId: string | null
): boolean {
  if (getOnboardingCompleted()) return false;
  const trimmed = churchName.trim().toLowerCase();
  const isDefaultName = !trimmed || trimmed === 'lumina worship';
  if (!isDefaultName || Boolean(churchLogoId)) {
    // Existing configured church upgraded to this version — mark onboarding complete silently
    markOnboardingCompleted(getLastSeenVersion() || APP_VERSION);
    return false;
  }
  return true;
}

/**
 * Returns true ONLY when the user previously ran an older version and just updated
 * to a newer version (never competes with first-run onboarding on fresh installs).
 */
export function shouldShowWhatsNewOnLaunch(currentVersion: string = APP_VERSION): boolean {
  const seen = getLastSeenVersion();
  if (!seen) {
    // Fresh install or first launch after adding version tracking — baseline silently
    markVersionSeen(currentVersion);
    return false;
  }
  return seen !== currentVersion;
}

export function getReleaseEntryForVersion(version: string): ReleaseNotesEntry {
  const exact = RELEASE_NOTES_CATALOG.find((entry) => entry.version === version);
  if (exact) return exact;
  return {
    ...RELEASE_NOTES_CATALOG[0],
    version,
  };
}

/**
 * Opens an external HTTPS link safely using Electron's shell bridge when running
 * in Desktop mode, or falls back to copying the URL cleanly if outside Desktop.
 */
export async function openSafeExternalUrl(rawUrl: string): Promise<'opened' | 'copied' | 'invalid'> {
  const trimmed = rawUrl.trim();
  if (!trimmed) return 'invalid';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return 'invalid';
    const desktop = typeof window !== 'undefined' ? window.luminaDesktop : undefined;
    if (desktop?.openExternalUrl) {
      const ok = await desktop.openExternalUrl(parsed.toString());
      if (ok) return 'opened';
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(parsed.toString());
      return 'copied';
    }
    return 'invalid';
  } catch {
    return 'invalid';
  }
}
