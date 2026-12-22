import type { DmxZone } from '../types/worship';

export const DMX_VIRTUAL_SCOPE_ALTAR = 'group:altar';
export const DMX_VIRTUAL_SCOPE_U_SURROUND = 'group:u-surround';
export const DMX_VIRTUAL_SCOPE_SIDES = 'group:sides';
export const DMX_VIRTUAL_SCOPE_BACK = 'group:back';

export interface DmxQuickScope {
  key: string;
  label: string;
  count: number;
}

function normalizeText(value: string | undefined): string {
  return (value ?? '').trim().toLowerCase();
}

export function isAltarZone(zone: DmxZone): boolean {
  const stage = normalizeText(zone.stageZone);
  if (stage === 'altar') return true;
  const grp = normalizeText(zone.group);
  return grp === 'altar' || grp.includes('altar');
}

export function isSideZone(zone: DmxZone): boolean {
  const stage = normalizeText(zone.stageZone);
  if (stage === 'left_side' || stage === 'right_side') return true;
  const grp = normalizeText(zone.group);
  return grp.includes('lateral');
}

export function isBackZone(zone: DmxZone): boolean {
  const stage = normalizeText(zone.stageZone);
  if (stage === 'back') return true;
  const grp = normalizeText(zone.group);
  return grp.includes('fundo');
}

/**
 * Resolves a DMX scope string (individual zone id, 'all', named 'group:<name>',
 * or virtual U-stage scopes 'group:altar', 'group:u-surround', 'group:sides', 'group:back')
 * into matching zone objects.
 */
export function resolveDmxScopeZones(
  zones: DmxZone[],
  scope: string,
  onlyEnabled = true
): DmxZone[] {
  const pool = onlyEnabled ? zones.filter((z) => z.enabled) : zones;
  if (scope === 'all') return pool;

  if (scope.startsWith('group:')) {
    const raw = scope.slice(6).trim().toLowerCase();
    if (raw === 'altar') {
      return pool.filter(isAltarZone);
    }
    if (raw === 'u-surround') {
      return pool.filter((z) => !isAltarZone(z));
    }
    if (raw === 'sides') {
      return pool.filter(isSideZone);
    }
    if (raw === 'back') {
      return pool.filter(isBackZone);
    }
    return pool.filter((z) => (z.group?.trim() || 'Geral').toLowerCase() === raw);
  }

  return pool.filter((z) => z.id === scope);
}

export function resolveDmxScopeZoneIds(
  zones: DmxZone[],
  scope: string,
  onlyEnabled = true
): string[] {
  return resolveDmxScopeZones(zones, scope, onlyEnabled).map((z) => z.id);
}

export function getDmxScopeDisplayName(scope: string): string {
  if (scope === 'all') return 'Todo o palco';
  if (scope.startsWith('group:')) {
    const raw = scope.slice(6).trim().toLowerCase();
    if (raw === 'altar') return 'Altar';
    if (raw === 'u-surround') return 'U Completo';
    if (raw === 'sides') return 'Laterais';
    if (raw === 'back') return 'Fundo';
    return scope.slice(6).trim() || 'Geral';
  }
  return scope;
}

/**
 * Builds fast 1-tap scope buttons tailored to the church's U-stage rig
 * (Todos, Altar, U Completo, Laterais, Fundo) without changing stage JSON schemas.
 */
export function buildDmxQuickScopes(zones: DmxZone[]): DmxQuickScope[] {
  const active = zones.filter((z) => z.enabled);
  const altarCount = active.filter(isAltarZone).length;
  const uCount = active.filter((z) => !isAltarZone(z)).length;
  const sidesCount = active.filter(isSideZone).length;
  const backCount = active.filter(isBackZone).length;

  const scopes: DmxQuickScope[] = [
    { key: 'all', label: 'Todos', count: active.length },
  ];

  if (altarCount > 0) {
    scopes.push({ key: DMX_VIRTUAL_SCOPE_ALTAR, label: 'Altar', count: altarCount });
  }
  if (uCount > 0 && altarCount > 0) {
    scopes.push({ key: DMX_VIRTUAL_SCOPE_U_SURROUND, label: 'U Completo', count: uCount });
  }
  if (sidesCount > 0) {
    scopes.push({ key: DMX_VIRTUAL_SCOPE_SIDES, label: 'Laterais', count: sidesCount });
  }
  if (backCount > 0) {
    scopes.push({ key: DMX_VIRTUAL_SCOPE_BACK, label: 'Fundo', count: backCount });
  }

  // Append any custom groups that aren't already represented by the virtual U-stage shortcuts
  const seenLower = new Set(['altar', 'laterais', 'lateral esq', 'lateral dir', 'lateral esquerda', 'lateral direita', 'fundo', 'geral']);
  const customMap = new Map<string, number>();
  for (const z of active) {
    const grp = z.group?.trim();
    if (!grp) continue;
    const lower = grp.toLowerCase();
    if (seenLower.has(lower) || isAltarZone(z) || isSideZone(z) || isBackZone(z)) continue;
    customMap.set(grp, (customMap.get(grp) ?? 0) + 1);
  }
  for (const [name, count] of customMap.entries()) {
    scopes.push({ key: `group:${name}`, label: name, count });
  }

  return scopes;
}
