import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { STUDIO_TEMPLATES, type StudioTemplateDef } from '../data/studioTemplates';
import { exportTemplateRemovalReportPdf } from '../lib/studioTemplateRemovalReport';

const STORAGE_IDS_KEY = 'lumina_studio_template_removal_ids_v1';
const STORAGE_ACTIVE_KEY = 'lumina_studio_template_removal_active_v1';
const SYNC_EVENT = 'lumina:template-removal-sync';

function readStoredIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_IDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeStoredIds(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_IDS_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage quota errors
  }
}

function readStoredActive(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(STORAGE_ACTIVE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeStoredActive(active: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (active) {
      window.sessionStorage.setItem(STORAGE_ACTIVE_KEY, '1');
    } else {
      window.sessionStorage.removeItem(STORAGE_ACTIVE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function dispatchRemovalSync(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(SYNC_EVENT));
}

export function useTemplateRemovalSelection() {
  const [curationActive, setCurationActive] = useState<boolean>(() => readStoredActive());
  const [selectedIdList, setSelectedIdList] = useState<string[]>(() => readStoredIds());
  const [exporting, setExporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);

  const tapTimestampsRef = useRef<number[]>([]);
  const statusTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const handleSync = () => {
      setCurationActive(readStoredActive());
      setSelectedIdList(readStoredIds());
    };
    window.addEventListener(SYNC_EVENT, handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener(SYNC_EVENT, handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current !== null) {
        window.clearTimeout(statusTimerRef.current);
      }
    };
  }, []);

  const flashStatus = useCallback((kind: 'ok' | 'err', text: string) => {
    setStatusMessage({ kind, text });
    if (statusTimerRef.current !== null) {
      window.clearTimeout(statusTimerRef.current);
    }
    statusTimerRef.current = window.setTimeout(() => {
      setStatusMessage(null);
    }, 4500);
  }, []);

  const selectedIds = useMemo(() => new Set(selectedIdList), [selectedIdList]);

  const selectedTemplates = useMemo<StudioTemplateDef[]>(() => {
    if (selectedIdList.length === 0) return [];
    const byId = new Map(STUDIO_TEMPLATES.map((t) => [t.id, t]));
    return selectedIdList
      .map((id) => byId.get(id))
      .filter((t): t is StudioTemplateDef => Boolean(t));
  }, [selectedIdList]);

  const activateCuration = useCallback(() => {
    writeStoredActive(true);
    setCurationActive(true);
    dispatchRemovalSync();
  }, []);

  const exitCuration = useCallback(() => {
    writeStoredActive(false);
    setCurationActive(false);
    dispatchRemovalSync();
  }, []);

  /**
   * Hidden trigger: 5 rapid taps/clicks within 2.5 seconds activates (or toggles) curation mode.
   */
  const registerSecretTap = useCallback((): boolean => {
    const now = Date.now();
    const recent = tapTimestampsRef.current.filter((ts) => now - ts <= 2500);
    recent.push(now);
    tapTimestampsRef.current = recent;

    if (recent.length >= 5) {
      tapTimestampsRef.current = [];
      const next = !readStoredActive();
      writeStoredActive(next);
      setCurationActive(next);
      dispatchRemovalSync();
      try {
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate(35);
        }
      } catch {
        // ignore
      }
      return true;
    }
    return false;
  }, []);

  const toggleSelected = useCallback((templateId: string) => {
    const current = readStoredIds();
    const exists = current.includes(templateId);
    const next = exists ? current.filter((id) => id !== templateId) : [...current, templateId];
    writeStoredIds(next);
    setSelectedIdList(next);
    dispatchRemovalSync();
  }, []);

  const selectVisible = useCallback((visibleIds: string[]) => {
    if (visibleIds.length === 0) return;
    const current = readStoredIds();
    const set = new Set(current);
    for (const id of visibleIds) set.add(id);
    const next = Array.from(set);
    writeStoredIds(next);
    setSelectedIdList(next);
    dispatchRemovalSync();
  }, []);

  const clearSelection = useCallback(() => {
    writeStoredIds([]);
    setSelectedIdList([]);
    dispatchRemovalSync();
  }, []);

  const generatePdfReport = useCallback(async () => {
    if (exporting) return;
    const currentIds = readStoredIds();
    const byId = new Map(STUDIO_TEMPLATES.map((t) => [t.id, t]));
    const items = currentIds
      .map((id) => byId.get(id))
      .filter((t): t is StudioTemplateDef => Boolean(t));

    if (items.length === 0) {
      flashStatus('err', 'Marque pelo menos 1 modelo antes de gerar o PDF.');
      return;
    }

    setExporting(true);
    try {
      const res = await exportTemplateRemovalReportPdf(items);
      flashStatus('ok', `PDF gerado (${res.count} modelos): ${res.fileName}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao gerar o PDF.';
      flashStatus('err', msg);
    } finally {
      setExporting(false);
    }
  }, [exporting, flashStatus]);

  return {
    curationActive,
    selectedIds,
    selectedCount: selectedTemplates.length,
    selectedTemplates,
    exporting,
    statusMessage,
    registerSecretTap,
    activateCuration,
    exitCuration,
    toggleSelected,
    selectVisible,
    clearSelection,
    generatePdfReport,
  };
}
