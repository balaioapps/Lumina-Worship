import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  CopyPlus,
  Eye,
  FileText,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { formatRosterWhatsApp, printRosterPdf } from '../../lib/rosterExporter';
import type { ScheduleDay, ScheduleRoster, TeamMember, TeamRole } from '../../types/worship';

export const MEDIA_TEAM_ROLES: TeamRole[] = [
  'Projeção',
  'Sonoplastia',
  'Transmissão',
  'Direção de Vídeo',
  'Câmera 1',
  'Câmera 2',
  'Iluminação',
  'Fotografia',
  'Mídias Sociais',
  'Coordenação de Mídia',
];

const CORE_ROLES: TeamRole[] = ['Projeção', 'Sonoplastia', 'Transmissão', 'Câmera 1'];

const SERVICE_NAME_PRESETS = [
  'Culto de Domingo (Manhã)',
  'Culto de Domingo (Noite)',
  'Culto de Quarta',
  'Santa Ceia',
  'Culto de Jovens',
  'Reunião de Oração',
];

function getLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysToIso(isoDate: string, days: number): string {
  const base = isoDate ? new Date(`${isoDate}T12:00:00`) : new Date();
  if (Number.isNaN(base.getTime())) return getLocalIsoDate(new Date());
  base.setDate(base.getDate() + days);
  return getLocalIsoDate(base);
}

function getNextSundayIso(): string {
  const now = new Date();
  const dayOfWeek = now.getDay();
  const daysUntilSunday = dayOfWeek === 0 ? 0 : 7 - dayOfWeek;
  now.setDate(now.getDate() + daysUntilSunday);
  return getLocalIsoDate(now);
}

function formatDayShort(isoDate: string): { weekday: string; dayMonth: string } {
  const date = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(date.getTime())) return { weekday: '', dayMonth: isoDate };
  const weekday = date
    .toLocaleDateString('pt-BR', { weekday: 'short' })
    .replace('.', '');
  const dayMonth = date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  return {
    weekday: weekday.charAt(0).toUpperCase() + weekday.slice(1),
    dayMonth,
  };
}

function formatDayLong(isoDate: string): string {
  const date = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(date.getTime())) return isoDate;
  const label = date.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function getDayRoleConflicts(day: ScheduleDay): Map<string, TeamRole[]> {
  const byMember = new Map<string, TeamRole[]>();
  for (const role of MEDIA_TEAM_ROLES) {
    const ids = day.assignments[role] ?? [];
    for (const id of ids) {
      const list = byMember.get(id) ?? [];
      list.push(role);
      byMember.set(id, list);
    }
  }
  const conflicts = new Map<string, TeamRole[]>();
  for (const [memberId, roles] of byMember.entries()) {
    if (roles.length > 1) conflicts.set(memberId, roles);
  }
  return conflicts;
}

function countDayAssignedMembers(day: ScheduleDay): number {
  const unique = new Set<string>();
  for (const role of MEDIA_TEAM_ROLES) {
    for (const id of day.assignments[role] ?? []) unique.add(id);
  }
  return unique.size;
}

interface EscalasWorkspaceProps {
  members: TeamMember[];
  rosters: ScheduleRoster[];
  onSaveMember: (member: TeamMember) => void;
  onDeleteMember: (id: string) => void;
  onSaveRoster: (roster: ScheduleRoster) => void;
  onDeleteRoster: (id: string) => void;
}

export function EscalasWorkspace({
  members,
  rosters,
  onSaveMember,
  onDeleteMember,
  onSaveRoster,
  onDeleteRoster,
}: EscalasWorkspaceProps) {
  const [view, setView] = useState<'escala' | 'equipe'>('escala');
  const [activeRosterId, setActiveRosterId] = useState<string>(rosters[0]?.id || '');
  const [activeDayId, setActiveDayId] = useState<string>('');
  const [showAllRoles, setShowAllRoles] = useState(false);

  // Roster rename & delete inline UI
  const [renamingRoster, setRenamingRoster] = useState(false);
  const [rosterTitleDraft, setRosterTitleDraft] = useState('');
  const [confirmDeleteRosterId, setConfirmDeleteRosterId] = useState<string | null>(null);
  const [confirmDeleteDayId, setConfirmDeleteDayId] = useState<string | null>(null);

  // Quick WhatsApp & preview modal
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);
  const copiedTimerRef = useRef<number | null>(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  // Inline role picker popover
  const [openPickerRole, setOpenPickerRole] = useState<TeamRole | null>(null);
  const [pickerShowAllMembers, setPickerShowAllMembers] = useState(false);
  const [quickMemberName, setQuickMemberName] = useState('');
  const pickerRef = useRef<HTMLDivElement | null>(null);

  // Team management state
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [memberName, setMemberName] = useState('');
  const [memberPhone, setMemberPhone] = useState('');
  const [memberRoles, setMemberRoles] = useState<TeamRole[]>(['Projeção']);
  const [memberSearch, setMemberSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | TeamRole>('all');
  const [confirmDeleteMemberId, setConfirmDeleteMemberId] = useState<string | null>(null);

  const activeRoster = useMemo(
    () => rosters.find((r) => r.id === activeRosterId) || rosters[0] || null,
    [rosters, activeRosterId]
  );

  const sortedDays = useMemo(() => {
    if (!activeRoster) return [];
    return [...activeRoster.days].sort((a, b) => a.date.localeCompare(b.date));
  }, [activeRoster]);

  const activeDay = useMemo(
    () => sortedDays.find((d) => d.id === activeDayId) || sortedDays[0] || null,
    [sortedDays, activeDayId]
  );

  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  // Close inline assign popover on outside click or Escape
  useEffect(() => {
    if (!openPickerRole) return;
    const onPointerDown = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setOpenPickerRole(null);
        setPickerShowAllMembers(false);
        setQuickMemberName('');
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenPickerRole(null);
        setPickerShowAllMembers(false);
        setQuickMemberName('');
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openPickerRole]);

  // Determine which roles to show cleanly for the selected day
  const { visibleRoles, hiddenRolesCount } = useMemo(() => {
    if (!activeDay) {
      return { visibleRoles: CORE_ROLES, hiddenRolesCount: MEDIA_TEAM_ROLES.length - CORE_ROLES.length };
    }
    const relevant = MEDIA_TEAM_ROLES.filter((role) => {
      if (CORE_ROLES.includes(role)) return true;
      if ((activeDay.assignments[role]?.length ?? 0) > 0) return true;
      if (members.some((m) => m.roles.includes(role))) return true;
      return false;
    });
    const hidden = MEDIA_TEAM_ROLES.length - relevant.length;
    return {
      visibleRoles: showAllRoles ? MEDIA_TEAM_ROLES : relevant,
      hiddenRolesCount: hidden,
    };
  }, [activeDay, members, showAllRoles]);

  const daySummaryMap = useMemo(() => {
    const map = new Map<
      string,
      {
        filledCount: number;
        filledCore: number;
        hasConflict: boolean;
        weekday: string;
        dayMonth: string;
      }
    >();
    for (const day of sortedDays) {
      let filledCore = 0;
      for (const r of CORE_ROLES) {
        if ((day.assignments[r]?.length ?? 0) > 0) filledCore += 1;
      }
      const { weekday, dayMonth } = formatDayShort(day.date);
      map.set(day.id, {
        filledCount: countDayAssignedMembers(day),
        filledCore,
        hasConflict: getDayRoleConflicts(day).size > 0,
        weekday,
        dayMonth,
      });
    }
    return map;
  }, [sortedDays]);

  const activeDayLongLabel = useMemo(
    () => (activeDay ? formatDayLong(activeDay.date) : ''),
    [activeDay]
  );

  const activeDayMemberRolesMap = useMemo(() => {
    const map = new Map<string, Set<TeamRole>>();
    if (!activeDay) return map;
    for (const role of MEDIA_TEAM_ROLES) {
      for (const memberId of activeDay.assignments[role] ?? []) {
        let set = map.get(memberId);
        if (!set) {
          set = new Set<TeamRole>();
          map.set(memberId, set);
        }
        set.add(role);
      }
    }
    return map;
  }, [activeDay]);

  const membersByRole = useMemo(() => {
    const map = new Map<TeamRole, TeamMember[]>();
    for (const role of MEDIA_TEAM_ROLES) {
      map.set(role, []);
    }
    for (const m of members) {
      for (const role of m.roles) {
        map.get(role)?.push(m);
      }
    }
    return map;
  }, [members]);

  const activeDayConflicts = useMemo(
    () => (activeDay ? getDayRoleConflicts(activeDay) : new Map<string, TeamRole[]>()),
    [activeDay]
  );

  // Filtered members for the Equipe tab
  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return members.filter((m) => {
      if (roleFilter !== 'all' && !m.roles.includes(roleFilter)) return false;
      if (q && !m.name.toLowerCase().includes(q) && !m.phone.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [members, memberSearch, roleFilter]);

  const handleCopyWhatsApp = () => {
    if (!activeRoster) return;
    const text = formatRosterWhatsApp(activeRoster, members);
    if (!navigator.clipboard?.writeText) return;
    void navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopiedWhatsApp(true);
        if (copiedTimerRef.current !== null) {
          window.clearTimeout(copiedTimerRef.current);
        }
        copiedTimerRef.current = window.setTimeout(() => {
          copiedTimerRef.current = null;
          setCopiedWhatsApp(false);
        }, 2600);
      })
      .catch(() => {
        // ignore clipboard permission errors
      });
  };

  const handleCreateRoster = () => {
    const monthLabel = new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    const capitalizedMonth = monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1);
    const firstDayId = `day-${Date.now()}-1`;
    const newRoster: ScheduleRoster = {
      id: `roster-${Date.now()}`,
      title: `Escala — ${capitalizedMonth}`,
      days: [
        {
          id: firstDayId,
          date: getNextSundayIso(),
          serviceName: 'Culto de Domingo (Noite)',
          assignments: {},
        },
      ],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    onSaveRoster(newRoster);
    setActiveRosterId(newRoster.id);
    setActiveDayId(firstDayId);
    setView('escala');
  };

  const handleStartRename = () => {
    if (!activeRoster) return;
    setRosterTitleDraft(activeRoster.title);
    setRenamingRoster(true);
  };

  const handleSaveRename = () => {
    if (!activeRoster) return;
    const next = rosterTitleDraft.trim();
    if (next) {
      onSaveRoster({ ...activeRoster, title: next, updatedAt: Date.now() });
    }
    setRenamingRoster(false);
  };

  const handleAddDay = () => {
    if (!activeRoster) return;
    const lastDay = sortedDays[sortedDays.length - 1];
    const nextDate = lastDay ? addDaysToIso(lastDay.date, 7) : getNextSundayIso();
    const newDayId = `day-${Date.now()}`;
    const newDay: ScheduleDay = {
      id: newDayId,
      date: nextDate,
      serviceName: lastDay?.serviceName || 'Culto de Domingo (Noite)',
      assignments: {},
    };
    onSaveRoster({
      ...activeRoster,
      days: [...activeRoster.days, newDay],
      updatedAt: Date.now(),
    });
    setActiveDayId(newDayId);
  };

  const handleDuplicateDay = (day: ScheduleDay) => {
    if (!activeRoster) return;
    const lastDate = sortedDays[sortedDays.length - 1]?.date || day.date;
    const nextDate = addDaysToIso(lastDate, 7);
    const clonedAssignments: Record<string, string[]> = {};
    for (const [role, ids] of Object.entries(day.assignments)) {
      clonedAssignments[role] = [...ids];
    }
    const newDayId = `day-${Date.now()}`;
    const clonedDay: ScheduleDay = {
      id: newDayId,
      date: nextDate,
      serviceName: day.serviceName,
      assignments: clonedAssignments,
      notes: day.notes,
    };
    onSaveRoster({
      ...activeRoster,
      days: [...activeRoster.days, clonedDay],
      updatedAt: Date.now(),
    });
    setActiveDayId(newDayId);
  };

  const handleUpdateDay = (dayId: string, patch: Partial<ScheduleDay>) => {
    if (!activeRoster) return;
    const updatedDays = activeRoster.days.map((d) => (d.id === dayId ? { ...d, ...patch } : d));
    onSaveRoster({ ...activeRoster, days: updatedDays, updatedAt: Date.now() });
  };

  const handleRemoveDay = (dayId: string) => {
    if (!activeRoster) return;
    const remaining = activeRoster.days.filter((d) => d.id !== dayId);
    onSaveRoster({ ...activeRoster, days: remaining, updatedAt: Date.now() });
    setConfirmDeleteDayId(null);
    if (activeDayId === dayId) {
      setActiveDayId(remaining[0]?.id || '');
    }
  };

  const handleToggleMemberOnRole = (dayId: string, role: TeamRole, memberId: string) => {
    if (!activeRoster) return;
    const updatedDays = activeRoster.days.map((d) => {
      if (d.id !== dayId) return d;
      const currentAssigned = d.assignments[role] || [];
      const nextAssigned = currentAssigned.includes(memberId)
        ? currentAssigned.filter((id) => id !== memberId)
        : [...currentAssigned, memberId];
      return {
        ...d,
        assignments: {
          ...d.assignments,
          [role]: nextAssigned,
        },
      };
    });
    onSaveRoster({ ...activeRoster, days: updatedDays, updatedAt: Date.now() });
  };

  const handleQuickAddAndAssign = (dayId: string, role: TeamRole) => {
    const cleanName = quickMemberName.trim();
    if (!cleanName || !activeRoster) return;
    const existing = members.find((m) => m.name.toLowerCase() === cleanName.toLowerCase());
    let targetId: string;

    if (existing) {
      targetId = existing.id;
      if (!existing.roles.includes(role)) {
        onSaveMember({ ...existing, roles: [...existing.roles, role] });
      }
    } else {
      targetId = `member-${Date.now()}`;
      onSaveMember({
        id: targetId,
        name: cleanName,
        phone: '',
        roles: [role],
      });
    }

    const updatedDays = activeRoster.days.map((d) => {
      if (d.id !== dayId) return d;
      const current = d.assignments[role] || [];
      if (current.includes(targetId)) return d;
      return {
        ...d,
        assignments: {
          ...d.assignments,
          [role]: [...current, targetId],
        },
      };
    });
    onSaveRoster({ ...activeRoster, days: updatedDays, updatedAt: Date.now() });
    setQuickMemberName('');
  };

  // Team member form handlers
  const resetMemberForm = () => {
    setEditingMember(null);
    setMemberName('');
    setMemberPhone('');
    setMemberRoles(['Projeção']);
  };

  const handleEditMember = (m: TeamMember) => {
    setEditingMember(m);
    setMemberName(m.name);
    setMemberPhone(m.phone);
    const validRoles = m.roles.filter((r): r is TeamRole => MEDIA_TEAM_ROLES.includes(r));
    setMemberRoles(validRoles.length > 0 ? validRoles : ['Projeção']);
  };

  const handleSaveMemberSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberName.trim()) return;
    const finalRoles = memberRoles.length > 0 ? memberRoles : (['Projeção'] as TeamRole[]);
    onSaveMember({
      id: editingMember ? editingMember.id : `member-${Date.now()}`,
      name: memberName.trim(),
      phone: memberPhone.trim(),
      roles: finalRoles,
    });
    resetMemberForm();
  };

  const toggleFormRole = (role: TeamRole) => {
    setMemberRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-studio-bg">
      {/* Compact Single-Row Top Bar */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-studio-border bg-studio-panel px-5 py-3">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Calendar className="h-4.5 w-4.5 shrink-0 text-blue-500" />
            <h2 className="text-sm font-bold text-studio-text whitespace-nowrap">Escala da Mídia</h2>
          </div>

          <div className="flex items-center rounded-lg border border-studio-border bg-studio-surface p-0.5">
            <button
              type="button"
              onClick={() => setView('escala')}
              className={`h-7 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                view === 'escala'
                  ? 'bg-blue-600 text-white'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              Escala
            </button>
            <button
              type="button"
              onClick={() => setView('equipe')}
              className={`flex h-7 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                view === 'equipe'
                  ? 'bg-blue-600 text-white'
                  : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Equipe ({members.length})
            </button>
          </div>
        </div>

        {/* One-Click Share Actions */}
        {activeRoster && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyWhatsApp}
              className="flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 whitespace-nowrap"
            >
              {copiedWhatsApp ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedWhatsApp ? 'Copiado!' : 'Copiar WhatsApp'}
            </button>
            <button
              type="button"
              onClick={() => setShowPreviewModal(true)}
              className="flex h-8 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-surface px-2.5 text-xs font-medium text-studio-text transition-colors hover:bg-studio-hover whitespace-nowrap"
              title="Visualizar mensagem do WhatsApp"
            >
              <Eye className="h-3.5 w-3.5 text-studio-muted" />
              Prévia
            </button>
            <button
              type="button"
              onClick={() => printRosterPdf(activeRoster, members)}
              className="flex h-8 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-surface px-2.5 text-xs font-medium text-studio-text transition-colors hover:bg-studio-hover whitespace-nowrap"
              title="Gerar PDF ou imprimir"
            >
              <FileText className="h-3.5 w-3.5 text-studio-muted" />
              PDF
            </button>
          </div>
        )}
      </header>

      {/* Main Content */}
      {view === 'escala' ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          <div className="mx-auto max-w-5xl space-y-4">
            {/* Clean Roster Selector Row */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                {renamingRoster && activeRoster ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={rosterTitleDraft}
                      onChange={(e) => setRosterTitleDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveRename();
                        if (e.key === 'Escape') setRenamingRoster(false);
                      }}
                      autoFocus
                      aria-label="Novo nome da escala"
                      className="h-9 w-64 max-w-full rounded-lg border border-blue-500 bg-studio-surface px-3 text-xs font-semibold text-studio-text focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSaveRename}
                      className="flex h-9 items-center rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-500"
                    >
                      Salvar
                    </button>
                    <button
                      type="button"
                      onClick={() => setRenamingRoster(false)}
                      className="flex h-9 items-center rounded-lg border border-studio-border bg-studio-surface px-2.5 text-xs text-studio-muted hover:text-studio-text"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <>
                    {rosters.length > 0 && (
                      <select
                        value={activeRoster?.id || ''}
                        onChange={(e) => {
                          setActiveRosterId(e.target.value);
                          setActiveDayId('');
                          setConfirmDeleteRosterId(null);
                          setConfirmDeleteDayId(null);
                        }}
                        aria-label="Selecionar escala"
                        className="h-9 max-w-[280px] rounded-lg border border-studio-border bg-studio-surface px-3 text-xs font-semibold text-studio-text focus:border-blue-500 focus:outline-none"
                      >
                        {rosters.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.title}
                          </option>
                        ))}
                      </select>
                    )}

                    {activeRoster && (
                      <button
                        type="button"
                        onClick={handleStartRename}
                        title="Renomear escala"
                        aria-label="Renomear escala"
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-studio-border bg-studio-surface text-studio-muted transition-colors hover:bg-studio-hover hover:text-studio-text"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleCreateRoster}
                      className="flex h-9 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-surface px-3 text-xs font-semibold text-studio-text transition-colors hover:bg-studio-hover whitespace-nowrap"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Nova escala
                    </button>
                  </>
                )}
              </div>

              {activeRoster && !renamingRoster && (
                confirmDeleteRosterId === activeRoster.id ? (
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-rose-500 font-medium">Excluir escala?</span>
                    <button
                      type="button"
                      onClick={() => {
                        const remaining = rosters.filter((r) => r.id !== activeRoster.id);
                        onDeleteRoster(activeRoster.id);
                        setActiveRosterId(remaining[0]?.id || '');
                        setActiveDayId('');
                        setConfirmDeleteRosterId(null);
                      }}
                      className="h-8 rounded-lg bg-rose-600 px-2.5 text-xs font-semibold text-white hover:bg-rose-500"
                    >
                      Sim, excluir
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteRosterId(null)}
                      className="h-8 rounded-lg border border-studio-border bg-studio-surface px-2.5 text-xs text-studio-muted hover:text-studio-text"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteRosterId(activeRoster.id)}
                    className="flex h-8 items-center gap-1 rounded-lg px-2 text-xs text-studio-muted transition-colors hover:bg-rose-500/10 hover:text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Excluir
                  </button>
                )
              )}
            </div>

            {!activeRoster ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-studio-border bg-studio-surface px-6 py-16 text-center">
                <Calendar className="h-10 w-10 text-blue-500/70" />
                <h3 className="mt-3 text-sm font-semibold text-studio-text">
                  Nenhuma escala criada ainda
                </h3>
                <p className="mt-1 max-w-xs text-xs text-studio-muted">
                  Crie sua primeira escala mensal ou semanal e escolha quem serve em cada culto.
                </p>
                <button
                  type="button"
                  onClick={handleCreateRoster}
                  className="mt-4 flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500"
                >
                  <Plus className="h-4 w-4" />
                  Criar primeira escala
                </button>
              </div>
            ) : (
              /* Master–Detail Layout: Cultos on left, Selected Culto on right */
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* Left Column: Cultos List */}
                <aside className="space-y-2 lg:col-span-4">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-studio-muted">
                      Cultos ({sortedDays.length})
                    </span>
                    <button
                      type="button"
                      onClick={handleAddDay}
                      className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-blue-600 dark:text-blue-400 transition-colors hover:bg-blue-500/10"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Adicionar culto
                    </button>
                  </div>

                  {sortedDays.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-studio-border bg-studio-surface p-6 text-center text-xs text-studio-muted">
                      Nenhum culto nesta escala.
                      <button
                        type="button"
                        onClick={handleAddDay}
                        className="mt-2 block w-full rounded-lg bg-blue-600 py-2 text-xs font-semibold text-white hover:bg-blue-500"
                      >
                        + Adicionar culto
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {sortedDays.map((day) => {
                        const isSelected = activeDay?.id === day.id;
                        const summary = daySummaryMap.get(day.id);
                        const filledCount = summary?.filledCount ?? 0;
                        const filledCore = summary?.filledCore ?? 0;
                        const hasConflict = summary?.hasConflict ?? false;
                        const weekday = summary?.weekday ?? '';
                        const dayMonth = summary?.dayMonth ?? day.date;

                        return (
                          <button
                            key={day.id}
                            type="button"
                            onClick={() => {
                              setActiveDayId(day.id);
                              setOpenPickerRole(null);
                              setConfirmDeleteDayId(null);
                            }}
                            className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition-all ${
                              isSelected
                                ? 'border-blue-500 bg-blue-600/10 ring-1 ring-blue-500/25'
                                : 'border-studio-border bg-studio-surface hover:bg-studio-hover'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`font-mono text-xs font-bold tabular-nums ${
                                    isSelected ? 'text-blue-600 dark:text-blue-400' : 'text-studio-text'
                                  }`}
                                >
                                  {weekday}, {dayMonth}
                                </span>
                                {hasConflict && (
                                  <AlertTriangle
                                    className="h-3.5 w-3.5 shrink-0 text-amber-500"
                                    aria-label="Pessoa em mais de uma função"
                                  />
                                )}
                              </div>
                              <div className="mt-0.5 truncate text-xs text-studio-muted">
                                {day.serviceName || 'Culto sem nome'}
                              </div>
                            </div>

                            <span
                              className={`shrink-0 text-[11px] font-semibold tabular-nums ${
                                filledCount === 0
                                  ? 'text-studio-subtle'
                                  : filledCore >= CORE_ROLES.length
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-studio-muted'
                              }`}
                            >
                              {filledCount === 0
                                ? 'Vazio'
                                : `${filledCount} ${filledCount === 1 ? 'pessoa' : 'pessoas'}`}
                            </span>
                          </button>
                        );
                      })}

                      <button
                        type="button"
                        onClick={handleAddDay}
                        className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-studio-border bg-transparent text-xs font-medium text-studio-muted transition-colors hover:border-blue-500/60 hover:bg-blue-500/5 hover:text-blue-600 dark:hover:text-blue-400"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Próximo culto (+7 dias)
                      </button>
                    </div>
                  )}
                </aside>

                {/* Right Column: Focused Editor for Active Culto */}
                <section className="lg:col-span-8">
                  {!activeDay ? (
                    <div className="rounded-xl border border-dashed border-studio-border bg-studio-surface p-12 text-center text-xs text-studio-muted">
                      Selecione ou adicione um culto ao lado para escalar a equipe.
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-studio-border bg-studio-surface">
                      {/* Day Header Fields */}
                      <div className="space-y-3 border-b border-studio-border p-5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="text-base font-bold text-studio-text">
                              {activeDay.serviceName || 'Culto sem nome'}
                            </h3>
                            <p className="text-xs text-studio-muted">
                              {activeDayLongLabel}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDuplicateDay(activeDay)}
                              title="Repetir esta mesma escala 7 dias depois"
                              className="flex h-8 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-bg px-2.5 text-xs font-medium text-studio-text transition-colors hover:bg-studio-hover whitespace-nowrap"
                            >
                              <CopyPlus className="h-3.5 w-3.5 text-blue-500" />
                              Repetir (+7d)
                            </button>

                            {confirmDeleteDayId === activeDay.id ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveDay(activeDay.id)}
                                  className="h-8 rounded-lg bg-rose-600 px-2.5 text-xs font-semibold text-white hover:bg-rose-500"
                                >
                                  Remover
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteDayId(null)}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text"
                                  aria-label="Cancelar remoção"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteDayId(activeDay.id)}
                                title="Remover este culto"
                                aria-label="Remover este culto"
                                className="flex h-8 w-8 items-center justify-center rounded-lg border border-studio-border bg-studio-bg text-studio-muted transition-colors hover:border-rose-500/40 hover:text-rose-500"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                          <div className="sm:col-span-3">
                            <input
                              type="date"
                              value={activeDay.date}
                              onChange={(e) => handleUpdateDay(activeDay.id, { date: e.target.value })}
                              aria-label="Data do culto"
                              className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-2.5 font-mono text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                            />
                          </div>
                          <div className="sm:col-span-5">
                            <input
                              type="text"
                              list="lumina-service-presets"
                              value={activeDay.serviceName}
                              onChange={(e) =>
                                handleUpdateDay(activeDay.id, { serviceName: e.target.value })
                              }
                              placeholder="Ex: Culto de Domingo (Noite)"
                              aria-label="Nome do culto"
                              className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-2.5 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                            />
                            <datalist id="lumina-service-presets">
                              {SERVICE_NAME_PRESETS.map((preset) => (
                                <option key={preset} value={preset} />
                              ))}
                            </datalist>
                          </div>
                          <div className="sm:col-span-4">
                            <input
                              type="text"
                              value={activeDay.notes || ''}
                              onChange={(e) => handleUpdateDay(activeDay.id, { notes: e.target.value })}
                              placeholder="Obs. rápida (ex: chegar 18h20)"
                              aria-label="Observação do culto"
                              className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-2.5 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Gentle Conflict Notice (only if someone is in 2+ roles) */}
                      {activeDayConflicts.size > 0 && (
                        <div className="flex items-start gap-2.5 border-b border-amber-500/25 bg-amber-500/10 px-5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>
                            {Array.from(activeDayConflicts.entries())
                              .map(([id, roles]) => {
                                const name = memberMap.get(id)?.name || 'Alguém';
                                return `${name} está em ${roles.join(' e ')}`;
                              })
                              .join(' · ')}
                          </span>
                        </div>
                      )}

                      {/* Clean Horizontal Role Rows */}
                      <div className="divide-y divide-studio-border">
                        {visibleRoles.map((role) => {
                          const assignedIds = activeDay.assignments[role] || [];
                          const isPickerOpen = openPickerRole === role;
                          const qualifiedMembers = membersByRole.get(role) ?? [];
                          const listMembers =
                            pickerShowAllMembers || qualifiedMembers.length === 0
                              ? members
                              : qualifiedMembers;

                          return (
                            <div
                              key={role}
                              className="relative flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="w-40 shrink-0">
                                <span className="text-xs font-semibold text-studio-text">
                                  {role}
                                </span>
                              </div>

                              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                                {assignedIds.map((memberId) => {
                                  const member = memberMap.get(memberId);
                                  const isConflicted = activeDayConflicts.has(memberId);
                                  return (
                                    <span
                                      key={memberId}
                                      className={`inline-flex items-center gap-1.5 rounded-lg border py-1 pl-2.5 pr-1.5 text-xs font-medium ${
                                        isConflicted
                                          ? 'border-amber-500/45 bg-amber-500/15 text-amber-900 dark:text-amber-200'
                                          : 'border-blue-500/35 bg-blue-600/12 text-blue-800 dark:text-blue-200'
                                      }`}
                                      title={
                                        isConflicted
                                          ? `Também está em: ${activeDayConflicts
                                              .get(memberId)
                                              ?.filter((r) => r !== role)
                                              .join(', ')}`
                                          : undefined
                                      }
                                    >
                                      {isConflicted && (
                                        <AlertTriangle className="h-3 w-3 shrink-0 text-amber-500" />
                                      )}
                                      {member?.name || 'Integrante removido'}
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleToggleMemberOnRole(activeDay.id, role, memberId)
                                        }
                                        aria-label={`Remover ${member?.name || ''} de ${role}`}
                                        className="flex h-4 w-4 items-center justify-center rounded hover:bg-black/10 dark:hover:bg-white/15"
                                      >
                                        <X className="h-3 w-3" />
                                      </button>
                                    </span>
                                  );
                                })}

                                {/* Inline + Escalar Trigger & Popover */}
                                <div className="relative" ref={isPickerOpen ? pickerRef : undefined}>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (isPickerOpen) {
                                        setOpenPickerRole(null);
                                        setPickerShowAllMembers(false);
                                        setQuickMemberName('');
                                      } else {
                                        setOpenPickerRole(role);
                                        setPickerShowAllMembers(false);
                                        setQuickMemberName('');
                                      }
                                    }}
                                    className={`inline-flex h-7 items-center gap-1 rounded-lg border border-dashed px-2.5 text-xs font-medium transition-colors ${
                                      isPickerOpen
                                        ? 'border-blue-500 bg-blue-500/10 text-blue-600 dark:text-blue-400'
                                        : assignedIds.length === 0
                                          ? 'border-studio-border text-studio-muted hover:border-blue-500/60 hover:text-blue-600 dark:hover:text-blue-400'
                                          : 'border-studio-border/80 text-studio-subtle hover:border-blue-500/60 hover:text-blue-600 dark:hover:text-blue-400'
                                    }`}
                                  >
                                    <Plus className="h-3 w-3" />
                                    {assignedIds.length === 0 ? 'Escalar' : 'Mais'}
                                  </button>

                                  {isPickerOpen && (
                                    <div className="absolute left-0 top-full z-30 mt-1.5 w-64 rounded-xl border border-studio-border bg-studio-panel p-2 shadow-xl">
                                      {/* Quick add new person right here */}
                                      <div className="mb-2 flex items-center gap-1">
                                        <input
                                          type="text"
                                          value={quickMemberName}
                                          onChange={(e) => setQuickMemberName(e.target.value)}
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                              e.preventDefault();
                                              handleQuickAddAndAssign(activeDay.id, role);
                                            }
                                          }}
                                          placeholder="Adicionar novo nome..."
                                          autoFocus
                                          className="h-8 min-w-0 flex-1 rounded-lg border border-studio-border bg-studio-bg px-2.5 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                                        />
                                        <button
                                          type="button"
                                          onClick={() => handleQuickAddAndAssign(activeDay.id, role)}
                                          disabled={!quickMemberName.trim()}
                                          title="Cadastrar e escalar agora"
                                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-40"
                                        >
                                          <UserPlus className="h-3.5 w-3.5" />
                                        </button>
                                      </div>

                                      {/* Existing team members */}
                                      <div className="max-h-48 space-y-0.5 overflow-y-auto">
                                        {listMembers.length === 0 ? (
                                          <p className="px-2 py-2 text-center text-[11px] text-studio-muted">
                                            Digite um nome acima e pressione Enter para escalar.
                                          </p>
                                        ) : (
                                          listMembers.map((m) => {
                                            const memberRolesSet = activeDayMemberRolesMap.get(m.id);
                                            const checked = Boolean(memberRolesSet?.has(role));
                                            const alreadyOtherRole =
                                              !checked &&
                                              Boolean(memberRolesSet && memberRolesSet.size > 0);
                                            return (
                                              <button
                                                key={m.id}
                                                type="button"
                                                onClick={() =>
                                                  handleToggleMemberOnRole(activeDay.id, role, m.id)
                                                }
                                                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                                                  checked
                                                    ? 'bg-blue-600/15 font-semibold text-blue-700 dark:text-blue-300'
                                                    : 'text-studio-text hover:bg-studio-hover'
                                                }`}
                                              >
                                                <span className="truncate">{m.name}</span>
                                                <span className="flex shrink-0 items-center gap-1">
                                                  {alreadyOtherRole && (
                                                    <span className="text-[10px] text-amber-500">
                                                      já escalado
                                                    </span>
                                                  )}
                                                  {checked && <Check className="h-3.5 w-3.5" />}
                                                </span>
                                              </button>
                                            );
                                          })
                                        )}
                                      </div>

                                      {qualifiedMembers.length > 0 &&
                                        members.length > qualifiedMembers.length && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setPickerShowAllMembers((prev) => !prev)
                                            }
                                            className="mt-1.5 w-full rounded-lg border-t border-studio-border pt-1.5 text-center text-[11px] font-medium text-studio-muted hover:text-studio-text"
                                          >
                                            {pickerShowAllMembers
                                              ? `Mostrar só de ${role}`
                                              : `Mostrar toda a equipe (${members.length})`}
                                          </button>
                                        )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Footer: expand extra unused roles cleanly */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-studio-border bg-studio-bg/50 px-5 py-3 rounded-b-2xl">
                        {hiddenRolesCount > 0 ? (
                          <button
                            type="button"
                            onClick={() => setShowAllRoles((prev) => !prev)}
                            className="flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                          >
                            {showAllRoles ? (
                              <>
                                <ChevronUp className="h-3.5 w-3.5" />
                                Ocultar funções extras
                              </>
                            ) : (
                              <>
                                <ChevronDown className="h-3.5 w-3.5" />
                                Mostrar outras funções ({hiddenRolesCount})
                              </>
                            )}
                          </button>
                        ) : (
                          <span className="text-xs text-studio-muted">
                            Todas as funções visíveis
                          </span>
                        )}

                        <span className="text-xs text-studio-muted tabular-nums">
                          {countDayAssignedMembers(activeDay)}{' '}
                          {countDayAssignedMembers(activeDay) === 1
                            ? 'pessoa escalada'
                            : 'pessoas escaladas'}
                        </span>
                      </div>
                    </div>
                  )}
                </section>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* CLEAN EQUIPE VIEW */
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          <div className="mx-auto grid max-w-5xl grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Simple Member Form */}
            <div className="rounded-2xl border border-studio-border bg-studio-surface p-5 lg:col-span-5">
              <h3 className="text-sm font-bold text-studio-text">
                {editingMember ? 'Editar voluntário' : 'Novo voluntário'}
              </h3>
              <form onSubmit={handleSaveMemberSubmit} className="mt-4 space-y-3.5">
                <div>
                  <label className="mb-1 block text-xs font-medium text-studio-body">Nome</label>
                  <input
                    type="text"
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    placeholder="Ex: Maria Santos"
                    required
                    className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-studio-body">
                    WhatsApp <span className="text-studio-subtle font-normal">(opcional)</span>
                  </label>
                  <input
                    type="text"
                    value={memberPhone}
                    onChange={(e) => setMemberPhone(e.target.value)}
                    placeholder="(11) 99999-9999"
                    className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-studio-body">
                    Em quais funções serve?
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {MEDIA_TEAM_ROLES.map((role) => {
                      const active = memberRoles.includes(role);
                      return (
                        <button
                          key={role}
                          type="button"
                          onClick={() => toggleFormRole(role)}
                          className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                            active
                              ? 'border-blue-500 bg-blue-600 text-white'
                              : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                          }`}
                        >
                          {role}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  {editingMember && (
                    <button
                      type="button"
                      onClick={resetMemberForm}
                      className="h-9 rounded-lg border border-studio-border bg-studio-bg px-3 text-xs font-medium text-studio-text hover:bg-studio-hover"
                    >
                      Cancelar
                    </button>
                  )}
                  <button
                    type="submit"
                    className="h-9 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500"
                  >
                    {editingMember ? 'Salvar alterações' : 'Adicionar à equipe'}
                  </button>
                </div>
              </form>
            </div>

            {/* Clean Member List */}
            <div className="space-y-3 rounded-2xl border border-studio-border bg-studio-surface p-5 lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-studio-subtle" />
                  <input
                    type="text"
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Buscar por nome..."
                    className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg pl-8 pr-3 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value as 'all' | TeamRole)}
                  aria-label="Filtrar por função"
                  className="h-9 rounded-lg border border-studio-border bg-studio-bg px-2.5 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                >
                  <option value="all">Todas as funções</option>
                  {MEDIA_TEAM_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </div>

              {filteredMembers.length === 0 ? (
                <div className="rounded-xl border border-dashed border-studio-border bg-studio-bg p-10 text-center text-xs text-studio-muted">
                  {members.length === 0
                    ? 'Nenhum voluntário cadastrado ainda. Adicione ao lado ou direto na escala.'
                    : 'Nenhum resultado encontrado.'}
                </div>
              ) : (
                <div className="max-h-[520px] divide-y divide-studio-border overflow-y-auto rounded-xl border border-studio-border bg-studio-bg">
                  {filteredMembers.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-studio-text">{m.name}</span>
                          {m.phone && (
                            <span className="font-mono text-[11px] text-studio-muted">{m.phone}</span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {m.roles.map((r) => (
                            <span
                              key={r}
                              className="rounded bg-studio-surface px-1.5 py-0.5 text-[10px] font-medium text-blue-700 dark:text-blue-300"
                            >
                              {r}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        {confirmDeleteMemberId === m.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteMember(m.id);
                                setConfirmDeleteMemberId(null);
                                if (editingMember?.id === m.id) resetMemberForm();
                              }}
                              className="h-7 rounded-md bg-rose-600 px-2 text-[11px] font-semibold text-white hover:bg-rose-500"
                            >
                              Excluir
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteMemberId(null)}
                              className="flex h-7 w-7 items-center justify-center rounded-md border border-studio-border text-studio-muted hover:text-studio-text"
                              aria-label="Cancelar"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleEditMember(m)}
                              className="h-7 rounded-md border border-studio-border bg-studio-surface px-2.5 text-[11px] font-medium text-studio-text hover:bg-studio-hover"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteMemberId(m.id)}
                              aria-label={`Remover ${m.name}`}
                              className="flex h-7 w-7 items-center justify-center rounded-md border border-studio-border bg-studio-surface text-studio-muted hover:text-rose-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* WhatsApp Preview Modal */}
      {showPreviewModal && activeRoster && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setShowPreviewModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Prévia da mensagem para WhatsApp"
        >
          <div
            className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-studio-border bg-studio-panel shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-studio-border px-5 py-3.5">
              <h3 className="text-sm font-bold text-studio-text">Mensagem para WhatsApp</h3>
              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                aria-label="Fechar prévia"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-studio-border bg-studio-surface text-studio-muted hover:text-studio-text"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto bg-studio-bg p-5 font-mono text-xs text-studio-body whitespace-pre-wrap leading-relaxed">
              {formatRosterWhatsApp(activeRoster, members)}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-studio-border bg-studio-panel px-5 py-3">
              <button
                type="button"
                onClick={() => printRosterPdf(activeRoster, members)}
                className="flex h-9 items-center gap-1.5 rounded-lg border border-studio-border bg-studio-surface px-3 text-xs font-semibold text-studio-text hover:bg-studio-hover"
              >
                <FileText className="h-3.5 w-3.5" />
                PDF
              </button>
              <button
                type="button"
                onClick={handleCopyWhatsApp}
                className="flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                {copiedWhatsApp ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedWhatsApp ? 'Copiado!' : 'Copiar para WhatsApp'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
