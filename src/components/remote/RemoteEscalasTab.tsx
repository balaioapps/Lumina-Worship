import { useMemo, useState } from 'react';
import { AlertTriangle, Calendar, Check, ChevronDown, ChevronUp, Users } from 'lucide-react';
import { MEDIA_TEAM_ROLES } from '../operator/EscalasWorkspace';
import type { RemoteCommand, RemoteSnapshot, TeamRole } from '../../types/worship';

const CORE_ROLES: TeamRole[] = ['Projeção', 'Sonoplastia', 'Transmissão', 'Câmera 1'];

interface RemoteEscalasTabProps {
  snapshot: RemoteSnapshot | null;
  onSendCommand: (cmd: RemoteCommand) => Promise<void> | void;
}

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

export function RemoteEscalasTab({ snapshot, onSendCommand }: RemoteEscalasTabProps) {
  const rosters = snapshot?.escalas?.rosters ?? [];
  const members = snapshot?.escalas?.members ?? [];
  const [selectedRosterId, setSelectedRosterId] = useState<string>('');
  const [selectedDayId, setSelectedDayId] = useState<string>('');
  const [showAllRoles, setShowAllRoles] = useState(false);

  const activeRoster = rosters.find((r) => r.id === selectedRosterId) ?? rosters[0] ?? null;
  const sortedDays = useMemo(
    () => (activeRoster ? [...activeRoster.days].sort((a, b) => a.date.localeCompare(b.date)) : []),
    [activeRoster]
  );
  const activeDay = sortedDays.find((d) => d.id === selectedDayId) ?? sortedDays[0] ?? null;

  const { visibleRoles, hiddenCount } = useMemo(() => {
    if (!activeDay) return { visibleRoles: CORE_ROLES, hiddenCount: 0 };
    const relevant = MEDIA_TEAM_ROLES.filter(
      (role) =>
        CORE_ROLES.includes(role) ||
        (activeDay.assignments[role]?.length ?? 0) > 0 ||
        members.some((m) => m.roles.includes(role))
    );
    return {
      visibleRoles: showAllRoles ? MEDIA_TEAM_ROLES : relevant,
      hiddenCount: MEDIA_TEAM_ROLES.length - relevant.length,
    };
  }, [activeDay, members, showAllRoles]);

  const memberRoleCountMap = useMemo(() => {
    const counts = new Map<string, number>();
    if (!activeDay) return counts;
    for (const r of MEDIA_TEAM_ROLES) {
      const ids = activeDay.assignments[r];
      if (!ids || ids.length === 0) continue;
      const uniqueIds = new Set(ids);
      uniqueIds.forEach((id) => {
        counts.set(id, (counts.get(id) ?? 0) + 1);
      });
    }
    return counts;
  }, [activeDay]);

  if (rosters.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-studio-border bg-studio-surface p-6 text-center">
        <Users className="mb-3 h-10 w-10 text-studio-subtle" />
        <h3 className="text-sm font-semibold text-studio-text">Nenhuma escala cadastrada</h3>
        <p className="mt-1 max-w-xs text-xs text-studio-muted">
          Crie uma escala na aba Escalas do computador para acompanhar e ajustar por aqui.
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto pb-2 pr-0.5">
      {/* Roster & Day Selector */}
      <div className="shrink-0 space-y-2 rounded-2xl border border-studio-border bg-studio-surface p-3">
        <select
          value={activeRoster?.id ?? ''}
          onChange={(e) => {
            setSelectedRosterId(e.target.value);
            setSelectedDayId('');
          }}
          aria-label="Selecionar escala"
          className="h-10 w-full rounded-xl border border-studio-border bg-studio-bg px-3 text-xs font-semibold text-studio-text focus:border-blue-500 focus:outline-none"
        >
          {rosters.map((r) => (
            <option key={r.id} value={r.id}>
              {r.title}
            </option>
          ))}
        </select>

        {sortedDays.length > 0 && (
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {sortedDays.map((day) => {
              const selected = activeDay?.id === day.id;
              return (
                <button
                  key={day.id}
                  type="button"
                  onClick={() => setSelectedDayId(day.id)}
                  className={`flex min-h-[44px] shrink-0 flex-col items-start justify-center rounded-xl border px-3 text-left whitespace-nowrap transition-colors ${
                    selected
                      ? 'border-blue-500 bg-blue-600 text-white'
                      : 'border-studio-border bg-studio-bg text-studio-body'
                  }`}
                >
                  <span className="font-mono text-[11px] font-bold tabular-nums">
                    {formatShortDate(day.date)}
                  </span>
                  <span
                    className={`max-w-[140px] truncate text-[10px] ${
                      selected ? 'text-blue-100' : 'text-studio-muted'
                    }`}
                  >
                    {day.serviceName}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Role Rows */}
      {activeRoster && activeDay && (
        <div className="space-y-2">
          <div className="flex items-center gap-2 px-1 text-xs font-semibold text-studio-text">
            <Calendar className="h-3.5 w-3.5 text-blue-500" />
            <span className="truncate">{activeDay.serviceName}</span>
            <span className="font-mono text-[11px] text-studio-muted tabular-nums">
              · {formatShortDate(activeDay.date)}
            </span>
          </div>

          {visibleRoles.map((role) => {
            const assignedIds = activeDay.assignments[role] ?? [];
            const assignedSet = new Set(assignedIds);
            const qualified = members.filter((m) => m.roles.includes(role));
            const roleMembers = qualified.length > 0 ? qualified : members;
            const roleMemberIds = new Set(roleMembers.map((rm) => rm.id));
            // Include anyone already assigned even if outside primary role
            const displayed = [
              ...roleMembers,
              ...members.filter((m) => assignedSet.has(m.id) && !roleMemberIds.has(m.id)),
            ];

            return (
              <div
                key={role}
                className="space-y-2 rounded-2xl border border-studio-border bg-studio-surface p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-studio-text">{role}</span>
                  <span className="text-[11px] text-studio-muted tabular-nums">
                    {assignedIds.length === 0 ? 'Vazio' : assignedIds.length}
                  </span>
                </div>
                {displayed.length === 0 ? (
                  <p className="text-[11px] text-studio-muted">Nenhum voluntário cadastrado.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {displayed.map((m) => {
                      const isAssigned = assignedSet.has(m.id);
                      const inOtherRole = isAssigned && (memberRoleCountMap.get(m.id) ?? 0) > 1;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() =>
                            void onSendCommand({
                              action: 'ESCALAS_TOGGLE_ASSIGNMENT',
                              rosterId: activeRoster.id,
                              dayId: activeDay.id,
                              role,
                              memberId: m.id,
                            })
                          }
                          className={`flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors ${
                            isAssigned
                              ? inOtherRole
                                ? 'border-amber-500/50 bg-amber-500/15 text-amber-800 dark:text-amber-200 font-semibold'
                                : 'border-blue-500 bg-blue-600/15 text-blue-700 dark:text-blue-300 font-semibold'
                              : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                          }`}
                        >
                          {inOtherRole ? (
                            <AlertTriangle className="h-3 w-3 text-amber-500" />
                          ) : isAssigned ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : null}
                          {m.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {hiddenCount > 0 && (
            <button
              type="button"
              onClick={() => setShowAllRoles((prev) => !prev)}
              className="flex h-10 w-full items-center justify-center gap-1 rounded-xl border border-dashed border-studio-border text-xs font-medium text-studio-muted hover:text-studio-text"
            >
              {showAllRoles ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5" />
                  Ocultar funções extras
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5" />
                  Outras funções ({hiddenCount})
                </>
              )}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
