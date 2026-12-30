import { normalizeStrongCode, type EmetStrongEntry } from './emetDataLoader';

export interface StrongSemanticFamily {
  id: string;
  label: string;
  codes: string[];
}

export const CURATED_STRONG_FAMILIES: ReadonlyArray<StrongSemanticFamily> = [
  {
    id: 'love-grace',
    label: 'Amor, Graça e Misericórdia',
    codes: ['H2617', 'H0157', 'H0160', 'H7356', 'H2580', 'G0026', 'G0025', 'G5368', 'G5485', 'G1656'],
  },
  {
    id: 'truth-covenant',
    label: 'Verdade, Aliança e Fidelidade',
    codes: ['H0571', 'H0530', 'H0539', 'H1285', 'H6664', 'G0225', 'G0227', 'G1242', 'G4102', 'G4103'],
  },
  {
    id: 'word-wisdom',
    label: 'Palavra, Sabedoria e Conhecimento',
    codes: ['H1697', 'H0565', 'H2451', 'H1847', 'H8451', 'G3056', 'G4487', 'G4678', 'G1108', 'G1124'],
  },
  {
    id: 'spirit-soul',
    label: 'Espírito, Alma e Coração',
    codes: ['H7307', 'H5315', 'H3820', 'H3824', 'H5397', 'G4151', 'G5590', 'G2588', 'G3563'],
  },
  {
    id: 'holiness-glory',
    label: 'Santidade, Glória e Justiça',
    codes: ['H6918', 'H6944', 'H3519', 'H6666', 'H4941', 'G0040', 'G0038', 'G1391', 'G1343', 'G1342'],
  },
  {
    id: 'salvation-peace',
    label: 'Salvação, Redenção e Paz',
    codes: ['H3444', 'H3467', 'H1350', 'H6299', 'H7965', 'G4991', 'G4982', 'G0629', 'G3085', 'G1515'],
  },
  {
    id: 'faith-hope-prayer',
    label: 'Fé, Esperança e Oração',
    codes: ['H0982', 'H8615', 'H6419', 'H8605', 'G4102', 'G4100', 'G1680', 'G4335', 'G4336'],
  },
  {
    id: 'light-life-way',
    label: 'Luz, Vida e Caminho',
    codes: ['H0216', 'H2416', 'H1870', 'G5457', 'G2222', 'G3598', 'G0386'],
  },
  {
    id: 'kingdom-power',
    label: 'Reino, Poder e Autoridade',
    codes: ['H4438', 'H4428', 'H3581', 'H5797', 'G0932', 'G0935', 'G1411', 'G1849', 'G2962'],
  },
  {
    id: 'worship-praise',
    label: 'Adoração, Louvor e Temor',
    codes: ['H7812', 'H1984', 'H8416', 'H3034', 'H3374', 'G4352', 'G0134', 'G2127', 'G5401'],
  },
  {
    id: 'sin-repentance',
    label: 'Pecado, Arrependimento e Perdão',
    codes: ['H2403', 'H5771', 'H6588', 'H7725', 'H5545', 'G0266', 'G3341', 'G3340', 'G0859', 'G0863'],
  },
  {
    id: 'church-fellowship',
    label: 'Igreja, Comunhão e Serviço',
    codes: ['H6951', 'H5712', 'H5647', 'G1577', 'G2842', 'G1248', 'G1249', 'G1401'],
  },
  {
    id: 'names-of-god',
    label: 'Nomes de Deus e Cristo',
    codes: ['H3068', 'H0430', 'H0136', 'H7706', 'H4899', 'G2316', 'G2962', 'G2424', 'G5547'],
  },
];

export interface RelatedStrongResult {
  familyLabel: string;
  related: EmetStrongEntry[];
}

export function findRelatedStrongEntries(
  selected: EmetStrongEntry,
  allEntries: EmetStrongEntry[],
  limit = 10
): RelatedStrongResult | null {
  const normSelected = normalizeStrongCode(selected.code);
  const byCode = new Map<string, EmetStrongEntry>();
  for (let i = 0; i < allEntries.length; i++) {
    const item = allEntries[i];
    const key = normalizeStrongCode(item.code);
    if (!byCode.has(key)) byCode.set(key, item);
  }

  // 1. Prefer curated biblical theological family
  const curated = CURATED_STRONG_FAMILIES.find((fam) => fam.codes.includes(normSelected));
  if (curated) {
    const related: EmetStrongEntry[] = [];
    for (const code of curated.codes) {
      if (code === normSelected) continue;
      const found = byCode.get(code);
      if (found) related.push(found);
      if (related.length >= limit) break;
    }
    if (related.length > 0) {
      return { familyLabel: curated.label, related };
    }
  }

  // 2. Fallback: entries sharing the same semanticDomain in the refreshed lexicon
  const domain = selected.semanticDomain.trim();
  if (domain.length >= 3) {
    const domainLower = domain.toLowerCase();
    const seen = new Set<string>([normSelected]);
    const related: EmetStrongEntry[] = [];
    for (let i = 0; i < allEntries.length; i++) {
      const candidate = allEntries[i];
      if (candidate.language !== selected.language) continue;
      const cCode = normalizeStrongCode(candidate.code);
      if (seen.has(cCode)) continue;
      if (candidate.semanticDomain.trim().toLowerCase() === domainLower) {
        seen.add(cCode);
        related.push(candidate);
        if (related.length >= limit) break;
      }
    }
    if (related.length > 0) {
      return { familyLabel: `Domínio: ${domain}`, related };
    }
  }

  return null;
}
