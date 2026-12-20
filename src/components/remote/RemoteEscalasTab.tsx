import { useState } from 'react';
import { Calendar, Check, Users } from 'lucide-react';
import { MEDIA_TEAM_ROLES } from '../operator/EscalasWorkspace';
import type { RemoteCommand, RemoteSnapshot } from '../../types/worship';

interface RemoteEscalasTabProps {
  snapshot: RemoteSnapshot | null;
  onSendCommand: (cmd: RemoteCommand) => Promise<void> | void;
}

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function RemoteEscalasTab({ snapshot, onSendCommand }: RemoteEscalasTabProps) {
  const rosters = snapshot?.escalas?.rosters ?? [];
  const members = snapshot?.escalas?.members ?? [];
  const [selectedRosterId, setSelectedRosterId] = useState<string>('');
  const [selectedDayId, setSelectedDayId] = useState<string>('');

  const activeRoster = rosters.find((r) => r.id === selectedRosterId) ?? rosters[0] ?? null;
  const activeDay =
    activeRoster?.days.find((d) => d.id === selectedDayId) ?? activeRoster?.days[0] ?? null;

  if (rosters.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-studio-border bg-studio-surface p-6 text-center">
        <Users className="mb-3 h-10 w-10 text-studio-subtle" />
        <h3 className="text-sm font-semibold text-studio-text">Nenhuma escala cadastrada</h3>
        <p className="mt-1 max-w-xs text-xs text-studio-muted">
          Crie uma escala ou cadastre voluntários na aba Escalas de Mídia do computador para visualizá-la aqui.
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto pb-2 pr-0.5">
      {/* Roster selector */}
      <div className="shrink-0 space-y-2 rounded-2xl border border-studio-border bg-studio-surface p-3.5">
        <label className="block text-xs font-semibold text-studio-text">Escala</label>
        <select
          value={activeRoster?.id ?? ''}
          onChange={(e) => {
            setSelectedRosterId(e.target.value);
            setSelectedDayId('');
          }}
          className="h-11 w-full rounded-xl border border-studio-border bg-studio-bg px-3 text-xs font-medium text-studio-text focus:border-blue-500 focus:outline-none"
        >
          {rosters.map((r) => (
            <option key={r.id} value={r.id}>
              {r.title} ({r.days.length} dia{r.days.length === 1 ? '' : 's'})
            </option>
          ))}
        </select>

        {activeRoster && activeRoster.days.length > 0 && (
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {activeRoster.days.map((day) => {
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
                  <span className={`text-[10px] ${selected ? 'text-blue-100' : 'text-studio-muted'}`}>
                    {day.serviceName}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Role Assignments */}
      {activeRoster && activeDay ? (
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 px-1 text-xs font-semibold text-studio-text">
            <Calendar className="h-4 w-4 text-blue-500" />
            {activeDay.serviceName} · {formatShortDate(activeDay.date)}
          </div>
          {MEDIA_TEAM_ROLES.map((role) => {
            const assignedIds = activeDay.assignments[role] ?? [];
            return (
              <div
                key={role}
                className="rounded-2xl border border-studio-border bg-studio-surface p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-studio-text">{role}</span>
                  <span className="text-[11px] text-studio-muted tabular-nums">
                    {assignedIds.length} escalado(s)
                  </span>
                </div>
                {members.length === 0 ? (
                  <p className="text-[11px] text-studio-muted">Nenhum voluntário cadastrado.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {members.map((m) => {
                      const isAssigned = assignedIds.includes(m.id);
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
                          className={`flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors ${
                            isAssigned
                              ? 'border-blue-500 bg-blue-600/15 text-blue-700 dark:text-blue-300 font-semibold'
                              : 'border-studio-border bg-studio-bg text-studio-muted hover:text-studio-text'
                          }`}
                        >
                          {isAssigned && <Check className="h-3.5 w-3.5" />}
                          {m.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
