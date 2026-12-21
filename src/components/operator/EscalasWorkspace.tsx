import { useState } from 'react';
import { Calendar, Check, Copy, Download, FileText, Plus, Trash2, Users } from 'lucide-react';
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

const ALL_ROLES: TeamRole[] = MEDIA_TEAM_ROLES;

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
  const [subTab, setSubTab] = useState<'integrantes' | 'montar' | 'exportar'>('montar');

  // Member form state
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [memberName, setMemberName] = useState('');
  const [memberPhone, setMemberPhone] = useState('');
  const [memberRoles, setMemberRoles] = useState<TeamRole[]>(['Projeção']);
  const [roleFilter, setRoleFilter] = useState<'all' | TeamRole>('all');

  // Roster form state
  const [activeRosterId, setActiveRosterId] = useState<string>(rosters[0]?.id || '');
  const [confirmDeleteRosterId, setConfirmDeleteRosterId] = useState<string | null>(null);
  const activeRoster = rosters.find((r) => r.id === activeRosterId) || rosters[0];

  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);

  const handleOpenNewMember = () => {
    setEditingMember(null);
    setMemberName('');
    setMemberPhone('');
    setMemberRoles(['Projeção']);
  };

  const handleEditMember = (m: TeamMember) => {
    setEditingMember(m);
    setMemberName(m.name);
    setMemberPhone(m.phone);
    const validRoles = m.roles.filter((r): r is TeamRole => ALL_ROLES.includes(r));
    setMemberRoles(validRoles.length > 0 ? validRoles : ['Projeção']);
  };

  const handleSaveMemberSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberName.trim()) return;
    const member: TeamMember = {
      id: editingMember ? editingMember.id : `member-${Date.now()}`,
      name: memberName.trim(),
      phone: memberPhone.trim(),
      roles: memberRoles,
    };
    onSaveMember(member);
    handleOpenNewMember();
  };

  const handleCreateRoster = () => {
    const today = new Date().toISOString().slice(0, 10);
    const newRoster: ScheduleRoster = {
      id: `roster-${Date.now()}`,
      title: `Escala de Mídia — ${new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}`,
      days: [
        {
          id: `day-${Date.now()}-1`,
          date: today,
          serviceName: 'Culto de Domingo (Noite)',
          assignments: {},
        },
      ],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    onSaveRoster(newRoster);
    setActiveRosterId(newRoster.id);
  };

  const handleAddDayToActiveRoster = () => {
    if (!activeRoster) return;
    const nextDate = new Date();
    nextDate.setDate(nextDate.getDate() + 7);
    const newDay: ScheduleDay = {
      id: `day-${Date.now()}`,
      date: nextDate.toISOString().slice(0, 10),
      serviceName: 'Culto de Domingo (Noite)',
      assignments: {},
    };
    const updated: ScheduleRoster = {
      ...activeRoster,
      days: [...activeRoster.days, newDay],
      updatedAt: Date.now(),
    };
    onSaveRoster(updated);
  };

  const handleUpdateDay = (dayId: string, patch: Partial<ScheduleDay>) => {
    if (!activeRoster) return;
    const updatedDays = activeRoster.days.map((d) => (d.id === dayId ? { ...d, ...patch } : d));
    onSaveRoster({ ...activeRoster, days: updatedDays, updatedAt: Date.now() });
  };

  const handleAssignMember = (dayId: string, role: TeamRole, memberId: string) => {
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

  return (
    <div className="h-full min-h-0 flex-1 overflow-y-auto bg-studio-bg p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Header & Sub-tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-studio-border pb-4">
          <div>
            <h2 className="text-lg font-bold text-studio-text">Escalas da Equipe de Mídia</h2>
            <p className="mt-0.5 text-xs text-studio-muted">
              Módulo exclusivo para a equipe de mídia (projeção, som, câmeras, transmissão, iluminação e fotografia) com envio rápido no WhatsApp.
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-studio-surface p-1 border border-studio-border">
            <button
              type="button"
              onClick={() => setSubTab('montar')}
              className={`flex h-8 items-center gap-2 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                subTab === 'montar' ? 'bg-blue-600 text-white' : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              Montar Escalas
            </button>
            <button
              type="button"
              onClick={() => setSubTab('integrantes')}
              className={`flex h-8 items-center gap-2 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                subTab === 'integrantes' ? 'bg-blue-600 text-white' : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Equipe de Mídia ({members.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('exportar')}
              className={`flex h-8 items-center gap-2 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                subTab === 'exportar' ? 'bg-blue-600 text-white' : 'text-studio-muted hover:text-studio-text'
              }`}
            >
              <Download className="h-3.5 w-3.5" />
              Exportar & WhatsApp
            </button>
          </div>
        </div>

        {/* SUB-TAB: MONTAR ESCALA */}
        {subTab === 'montar' && (
          <div className="space-y-6">
            {/* Roster Selector Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-studio-border bg-studio-surface p-4">
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={activeRoster?.id || ''}
                  onChange={(e) => {
                    setActiveRosterId(e.target.value);
                    setConfirmDeleteRosterId(null);
                  }}
                  aria-label="Selecionar escala"
                  className="h-9 max-w-full rounded-lg border border-studio-border bg-studio-bg px-3 font-semibold text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                >
                  {rosters.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title} ({r.days.length} dias)
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleCreateRoster}
                  className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-elevated px-3 text-xs font-semibold text-studio-text hover:bg-studio-hover"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Nova Escala
                </button>
                {activeRoster &&
                  (confirmDeleteRosterId === activeRoster.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const remaining = rosters.filter((r) => r.id !== activeRoster.id);
                          onDeleteRoster(activeRoster.id);
                          setActiveRosterId(remaining[0]?.id || '');
                          setConfirmDeleteRosterId(null);
                        }}
                        className="flex h-9 items-center gap-1 whitespace-nowrap rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-500"
                      >
                        Confirmar Exclusão
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteRosterId(null)}
                        className="flex h-9 items-center whitespace-nowrap rounded-lg border border-studio-border bg-studio-elevated px-2.5 text-xs font-medium text-studio-muted hover:text-studio-text"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteRosterId(activeRoster.id)}
                      title="Excluir escala selecionada"
                      className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-bg px-3 text-xs font-medium text-studio-muted hover:border-rose-500/40 hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Excluir
                    </button>
                  ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAddDayToActiveRoster}
                  disabled={!activeRoster}
                  className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-45"
                >
                  <Calendar className="h-3.5 w-3.5" />
                  + Adicionar Dia na Escala
                </button>
              </div>
            </div>

            {!activeRoster ? (
              <div className="rounded-xl border border-dashed border-studio-border bg-studio-surface p-12 text-center text-xs text-studio-muted">
                Nenhuma escala criada. Clique em “Nova Escala” para começar.
              </div>
            ) : (
              <div className="space-y-6">
                {activeRoster.days.map((day, dIdx) => (
                  <div key={day.id} className="rounded-xl border border-studio-border bg-studio-surface p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-studio-border pb-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-500/20 font-mono text-xs font-bold text-blue-400">
                          {dIdx + 1}
                        </span>
                        <input
                          type="date"
                          value={day.date}
                          onChange={(e) => handleUpdateDay(day.id, { date: e.target.value })}
                          aria-label="Data do culto"
                          className="h-8 rounded-md border border-studio-border bg-studio-bg px-2.5 font-mono text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                        />
                        <input
                          type="text"
                          value={day.serviceName}
                          onChange={(e) => handleUpdateDay(day.id, { serviceName: e.target.value })}
                          placeholder="Nome do Culto (ex: Culto de Domingo)"
                          aria-label="Nome do culto"
                          className="h-8 w-full rounded-md border border-studio-border bg-studio-bg px-2.5 text-xs text-studio-text focus:border-blue-500 focus:outline-none sm:w-56"
                        />
                        <input
                          type="text"
                          value={day.notes || ''}
                          onChange={(e) => handleUpdateDay(day.id, { notes: e.target.value })}
                          placeholder="Obs. técnica (ex: chegar 40min antes)"
                          aria-label="Observação técnica do dia"
                          className="h-8 w-full rounded-md border border-studio-border bg-studio-bg px-2.5 text-xs text-studio-text focus:border-blue-500 focus:outline-none sm:w-56"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          const updatedDays = activeRoster.days.filter((d) => d.id !== day.id);
                          onSaveRoster({ ...activeRoster, days: updatedDays, updatedAt: Date.now() });
                        }}
                        title="Remover dia"
                        className="flex h-7 w-7 items-center justify-center rounded text-studio-muted hover:bg-studio-elevated hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    {/* Role Assignments Grid */}
                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {ALL_ROLES.map((role) => {
                        const assignedIds = day.assignments[role] || [];
                        const roleMembers = members.filter((m) => m.roles.includes(role));

                        return (
                          <div key={role} className="rounded-lg border border-studio-border bg-studio-bg p-3">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-semibold text-studio-text">{role}</span>
                              <span className="font-mono text-[10px] text-studio-muted">
                                {assignedIds.length} escalado(s)
                              </span>
                            </div>

                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {roleMembers.length === 0 ? (
                                <span className="text-[11px] italic text-studio-subtle">
                                  Nenhum integrante com esta função cadastrada.
                                </span>
                              ) : (
                                roleMembers.map((m) => {
                                  const isSelected = assignedIds.includes(m.id);
                                  return (
                                    <button
                                      key={m.id}
                                      type="button"
                                      onClick={() => handleAssignMember(day.id, role, m.id)}
                                      className={`rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                                        isSelected
                                          ? 'bg-blue-600 text-white ring-1 ring-blue-400'
                                          : 'bg-studio-elevated text-studio-muted hover:bg-studio-hover hover:text-studio-text'
                                      }`}
                                    >
                                      {m.name}
                                    </button>
                                  );
                                })
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SUB-TAB: INTEGRANTES */}
        {subTab === 'integrantes' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Member Form */}
            <div className="rounded-xl border border-studio-border bg-studio-surface p-5 lg:col-span-5">
              <h3 className="text-sm font-semibold text-studio-text">
                {editingMember ? 'Editar Integrante de Mídia' : 'Novo Integrante de Mídia'}
              </h3>
              <form onSubmit={handleSaveMemberSubmit} className="mt-4 space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-studio-body">Nome Completo</label>
                  <input
                    type="text"
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    placeholder="ex: João Silva"
                    required
                    className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-studio-body">WhatsApp / Telefone</label>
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
                    Funções na Equipe de Mídia
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-studio-border bg-studio-bg p-3 max-h-48 overflow-y-auto">
                    {ALL_ROLES.map((role) => {
                      const checked = memberRoles.includes(role);
                      return (
                        <label key={role} className="flex cursor-pointer items-center gap-2 text-xs text-studio-body">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setMemberRoles([...memberRoles, role]);
                              } else {
                                setMemberRoles(memberRoles.filter((r) => r !== role));
                              }
                            }}
                            className="h-3.5 w-3.5 rounded accent-blue-500"
                          />
                          {role}
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2">
                  {editingMember && (
                    <button
                      type="button"
                      onClick={handleOpenNewMember}
                      className="h-9 rounded-lg border border-studio-border bg-studio-elevated px-4 text-xs font-semibold text-studio-text hover:bg-studio-hover"
                    >
                      Cancelar
                    </button>
                  )}
                  <button
                    type="submit"
                    className="h-9 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500"
                  >
                    {editingMember ? 'Salvar Alterações' : 'Adicionar na Mídia'}
                  </button>
                </div>
              </form>
            </div>

            {/* Member List */}
            <div className="space-y-3 rounded-xl border border-studio-border bg-studio-surface p-5 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-studio-text">Integrantes da Equipe de Mídia</h3>
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value as 'all' | TeamRole)}
                  aria-label="Filtrar integrantes por função de mídia"
                  className="h-8 rounded-lg border border-studio-border bg-studio-bg px-2.5 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                >
                  <option value="all">Todas as funções</option>
                  {ALL_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </div>
              {members.filter((m) => roleFilter === 'all' || m.roles.includes(roleFilter)).length === 0 ? (
                <div className="rounded-lg border border-dashed border-studio-border bg-studio-bg p-8 text-center text-xs text-studio-muted">
                  {members.length === 0
                    ? 'Nenhum integrante de mídia cadastrado. Use o formulário ao lado para adicionar.'
                    : 'Nenhum integrante encontrado nesta função de mídia.'}
                </div>
              ) : (
                <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                  {members
                    .filter((m) => roleFilter === 'all' || m.roles.includes(roleFilter))
                    .map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-studio-border bg-studio-bg p-3.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-studio-text">{m.name}</span>
                          {m.phone && <span className="font-mono text-xs text-studio-muted">{m.phone}</span>}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {m.roles.map((r) => (
                            <span
                              key={r}
                              className="rounded bg-studio-elevated px-2 py-0.5 font-medium text-[10px] text-blue-700 dark:text-blue-300"
                            >
                              {r}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleEditMember(m)}
                          className="h-8 rounded-lg border border-studio-border bg-studio-elevated px-3 text-xs font-semibold text-studio-text hover:bg-studio-hover"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteMember(m.id)}
                          title="Remover integrante"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-studio-border bg-studio-elevated text-studio-muted hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* SUB-TAB: EXPORTAR & WHATSAPP */}
        {subTab === 'exportar' && (
          <div className="space-y-6 rounded-xl border border-studio-border bg-studio-surface p-6">
            {!activeRoster ? (
              <div className="text-center text-xs text-studio-muted">Nenhuma escala selecionada para exportar.</div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="text-base font-semibold text-studio-text">Visualização para Envio</h3>
                    <p className="mt-0.5 text-xs text-studio-muted">
                      Copie estruturado para o WhatsApp, gere um relatório PDF para impressão ou baixe como imagem PNG.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const text = formatRosterWhatsApp(activeRoster, members);
                        void navigator.clipboard.writeText(text);
                        setCopiedWhatsApp(true);
                        setTimeout(() => setCopiedWhatsApp(false), 3000);
                      }}
                      className="flex h-9 items-center gap-2 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-500"
                    >
                      {copiedWhatsApp ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      {copiedWhatsApp ? 'Copiado para o WhatsApp!' : 'Copiar Texto para o WhatsApp'}
                    </button>

                    <button
                      type="button"
                      onClick={() => printRosterPdf(activeRoster, members)}
                      className="flex h-9 items-center gap-2 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500"
                    >
                      <FileText className="h-4 w-4" />
                      Gerar Relatório PDF / Imprimir
                    </button>
                  </div>
                </div>

                {/* Live Preview Box */}
                <div className="rounded-xl border border-studio-border bg-studio-bg p-5 font-mono text-xs text-studio-body whitespace-pre-wrap leading-relaxed shadow-inner max-h-[480px] overflow-y-auto">
                  {formatRosterWhatsApp(activeRoster, members)}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
