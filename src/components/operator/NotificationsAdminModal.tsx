import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import QRCode from 'qrcode';
import {
  Check,
  Edit3,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Pin,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { auth } from '../../lib/firebaseClient';
import {
  checkIsAuthorizedAdmin,
  createCloudNotification,
  deleteCloudNotification,
  NOTIFICATION_KIND_LABELS,
  NOTIFICATION_LIMITS,
  signInAdminWithGoogle,
  signOutAdmin,
  subscribeAdminNotifications,
  toggleCloudNotificationActive,
  toggleCloudNotificationPinned,
  updateCloudNotification,
  validateNotificationDraft,
  type CloudNotification,
  type CloudNotificationDraft,
  type CloudNotificationKind,
} from '../../lib/cloudNotifications';

interface NotificationsAdminModalProps {
  open: boolean;
  onClose: () => void;
}

const EMPTY_DRAFT: CloudNotificationDraft = {
  kind: 'verse',
  title: '',
  body: '',
  reference: '',
  pixKey: '',
  pixRecipient: '',
  actionLabel: '',
  actionUrl: '',
  active: true,
  pinned: false,
};

const KIND_OPTIONS: Array<{ value: CloudNotificationKind; label: string }> = [
  { value: 'verse', label: 'Versículo' },
  { value: 'pix', label: 'Apoio PIX' },
  { value: 'notice', label: 'Aviso' },
  { value: 'update', label: 'Novidade' },
];

export function NotificationsAdminModal({ open, onClose }: NotificationsAdminModalProps) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [items, setItems] = useState<CloudNotification[]>([]);
  const [listError, setListError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<CloudNotificationDraft>(EMPTY_DRAFT);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyRowId, setBusyRowId] = useState<string | null>(null);
  const [pixQrPreview, setPixQrPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      if (!active) return;
      setUser(nextUser);
      void checkIsAuthorizedAdmin(nextUser).then((allowed) => {
        if (!active) return;
        setIsAdmin(allowed);
        setAuthReady(true);
      });
    });
    return () => {
      active = false;
      unsub();
    };
  }, [open]);

  useEffect(() => {
    if (!open || !authReady || !isAdmin) return;
    setListError(null);
    const unsub = subscribeAdminNotifications(
      (nextItems) => setItems(nextItems),
      (err) => setListError(err)
    );
    return () => unsub();
  }, [open, authReady, isAdmin]);

  useEffect(() => {
    const trimmed = draft.pixKey.trim();
    if (!open || !trimmed) {
      setPixQrPreview(null);
      return;
    }
    let cancelled = false;
    void QRCode.toDataURL(trimmed, { width: 120, margin: 1 })
      .then((url) => {
        if (!cancelled) setPixQrPreview(url);
      })
      .catch(() => {
        if (!cancelled) setPixQrPreview(null);
      });
    return () => {
      cancelled = true;
    };
  }, [open, draft.pixKey]);

  if (!open) return null;

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const res = await signInAdminWithGoogle();
      if (!res.ok) {
        setAuthError(res.error || 'Acesso negado.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutAdmin();
    setIsAdmin(false);
    setItems([]);
    setEditingId(null);
    setDraft(EMPTY_DRAFT);
  };

  const handleResetForm = () => {
    setEditingId(null);
    setDraft(EMPTY_DRAFT);
    setFeedback(null);
  };

  const handleSelectEdit = (item: CloudNotification) => {
    setEditingId(item.id);
    setDraft({
      kind: item.kind,
      title: item.title,
      body: item.body,
      reference: item.reference,
      pixKey: item.pixKey,
      pixRecipient: item.pixRecipient,
      actionLabel: item.actionLabel,
      actionUrl: item.actionUrl,
      active: item.active,
      pinned: item.pinned,
    });
    setFeedback(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const check = validateNotificationDraft(draft);
    if ('error' in check) {
      setFeedback({ kind: 'error', text: check.error });
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await updateCloudNotification(editingId, check.sanitized);
        setFeedback({
          kind: 'success',
          text: 'Notificação atualizada e sincronizada ao vivo para as igrejas.',
        });
      } else {
        await createCloudNotification(check.sanitized);
        setDraft(EMPTY_DRAFT);
        setFeedback({
          kind: 'success',
          text: 'Notificação publicada! Todas as igrejas online já estão recebendo.',
        });
      }
    } catch (err) {
      setFeedback({
        kind: 'error',
        text:
          err instanceof Error && !err.message.startsWith('{')
            ? err.message
            : 'Não foi possível salvar no banco na nuvem. Verifique sua conexão e permissão.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item: CloudNotification) => {
    setBusyRowId(item.id);
    setFeedback(null);
    try {
      await toggleCloudNotificationActive(item.id, !item.active);
    } catch {
      setFeedback({
        kind: 'error',
        text: 'Não foi possível atualizar o status da notificação. Verifique sua permissão.',
      });
    } finally {
      setBusyRowId(null);
    }
  };

  const handleTogglePinned = async (item: CloudNotification) => {
    setBusyRowId(item.id);
    setFeedback(null);
    try {
      await toggleCloudNotificationPinned(item.id, !item.pinned);
    } catch {
      setFeedback({
        kind: 'error',
        text: 'Não foi possível fixar ou desafixar a notificação. Verifique sua permissão.',
      });
    } finally {
      setBusyRowId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyRowId(id);
    setFeedback(null);
    try {
      await deleteCloudNotification(id);
      if (editingId === id) {
        handleResetForm();
      }
      setConfirmDeleteId(null);
    } catch {
      setFeedback({
        kind: 'error',
        text: 'Não foi possível excluir a notificação. Verifique sua permissão.',
      });
    } finally {
      setBusyRowId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-notifications-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-studio-border bg-studio-surface shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-studio-border px-6 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-studio-muted">
              <Lock className="h-3.5 w-3.5" />
              <span>Painel Admin de Notificações</span>
              {isAdmin && user?.email && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate font-mono text-[11px]">{user.email}</span>
                </>
              )}
            </div>
            <h2
              id="admin-notifications-title"
              className="mt-1 text-lg font-semibold tracking-tight text-studio-text"
            >
              Enviar notificações ao vivo para todas as igrejas
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {isAdmin && (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-bg px-3 text-xs font-medium text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sair
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar painel admin"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        {!authReady ? (
          <div className="flex min-h-[260px] items-center justify-center p-8 text-xs text-studio-muted">
            Verificando sessão administrativa...
          </div>
        ) : !isAdmin ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-studio-border bg-studio-bg text-studio-text">
              <Lock className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-studio-text">
              Acesso restrito ao administrador
            </h3>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-studio-muted">
              Entre com sua conta Google autorizada para publicar versículos, avisos ou pedidos de
              apoio via PIX em tempo real na barra superior de todos os aplicativos instalados.
            </p>

            {authError && (
              <p className="mt-4 max-w-md rounded-lg border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-700 dark:text-rose-300">
                {authError}
              </p>
            )}

            <button
              type="button"
              disabled={signingIn}
              onClick={() => void handleSignIn()}
              className="mt-6 inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg bg-blue-600 px-5 text-xs font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-50"
            >
              {signingIn ? 'Abrindo login Google...' : 'Entrar com Google (Admin)'}
            </button>
          </div>
        ) : (
          <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[1.15fr_0.85fr]">
            {/* Composer Form */}
            <form onSubmit={handleSubmit} className="space-y-4 p-6">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-studio-text">
                  {editingId ? 'Editar notificação' : 'Nova notificação ao vivo'}
                </h3>
                {editingId && (
                  <button
                    type="button"
                    onClick={handleResetForm}
                    className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-md px-2 text-xs font-medium text-studio-muted hover:bg-studio-elevated hover:text-studio-text"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Criar nova
                  </button>
                )}
              </div>

              {/* Live 1-line preview of top header ticker */}
              <div className="rounded-lg border border-studio-border bg-studio-bg px-3 py-2">
                <div className="text-[11px] text-studio-subtle">Prévia na faixa do topo</div>
                <div className="mt-1 flex items-center gap-2 truncate text-xs">
                  <span className="shrink-0 font-semibold text-studio-text">
                    {NOTIFICATION_KIND_LABELS[draft.kind]}
                  </span>
                  <span aria-hidden="true" className="text-studio-subtle">
                    ·
                  </span>
                  <span className="truncate text-studio-body">
                    {draft.title.trim() || 'Digite o título curto abaixo...'}
                  </span>
                </div>
              </div>

              {/* Kind segmented control */}
              <div>
                <span className="mb-1.5 block text-xs font-medium text-studio-body">Categoria</span>
                <div className="grid grid-cols-4 gap-1 rounded-lg bg-studio-elevated p-1">
                  {KIND_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, kind: opt.value }))}
                      className={`h-8 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        draft.kind === opt.value
                          ? 'bg-studio-surface text-studio-text shadow-sm'
                          : 'text-studio-muted hover:text-studio-text'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <label htmlFor="admin-ntf-title" className="font-medium text-studio-body">
                    Título curto (aparece no topo)
                  </label>
                  <span className="font-mono text-[11px] text-studio-subtle tabular-nums">
                    {draft.title.length}/{NOTIFICATION_LIMITS.titleMax}
                  </span>
                </div>
                <input
                  id="admin-ntf-title"
                  type="text"
                  value={draft.title}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      title: e.target.value.slice(0, NOTIFICATION_LIMITS.titleMax),
                    }))
                  }
                  placeholder="Ex.: Apoie a continuidade gratuita do Lumina Worship via PIX"
                  required
                  className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <label htmlFor="admin-ntf-body" className="font-medium text-studio-body">
                    Mensagem completa (aparece ao clicar)
                  </label>
                  <span className="font-mono text-[11px] text-studio-subtle tabular-nums">
                    {draft.body.length}/{NOTIFICATION_LIMITS.bodyMax}
                  </span>
                </div>
                <textarea
                  id="admin-ntf-body"
                  rows={4}
                  value={draft.body}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      body: e.target.value.slice(0, NOTIFICATION_LIMITS.bodyMax),
                    }))
                  }
                  placeholder="Escreva o versículo completo, recado ou pedido de apoio..."
                  required
                  className="w-full rounded-lg border border-studio-border bg-studio-bg p-3 text-xs leading-relaxed text-studio-text focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="admin-ntf-ref"
                    className="mb-1 block text-xs font-medium text-studio-body"
                  >
                    Referência / subtítulo (opcional)
                  </label>
                  <input
                    id="admin-ntf-ref"
                    type="text"
                    value={draft.reference}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        reference: e.target.value.slice(0, NOTIFICATION_LIMITS.referenceMax),
                      }))
                    }
                    placeholder="Ex.: Salmos 23:1"
                    className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-ntf-pix-rec"
                    className="mb-1 block text-xs font-medium text-studio-body"
                  >
                    Nome do recebedor PIX (opcional)
                  </label>
                  <input
                    id="admin-ntf-pix-rec"
                    type="text"
                    value={draft.pixRecipient}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        pixRecipient: e.target.value.slice(0, NOTIFICATION_LIMITS.pixRecipientMax),
                      }))
                    }
                    placeholder="Ex.: Projeto Lumina Worship"
                    className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                <div className="flex-1">
                  <label
                    htmlFor="admin-ntf-pix"
                    className="mb-1 block text-xs font-medium text-studio-body"
                  >
                    Chave PIX (opcional — gera QR Code automático)
                  </label>
                  <input
                    id="admin-ntf-pix"
                    type="text"
                    value={draft.pixKey}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        pixKey: e.target.value.slice(0, NOTIFICATION_LIMITS.pixKeyMax),
                      }))
                    }
                    placeholder="E-mail, CPF/CNPJ, telefone ou chave aleatória"
                    className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 font-mono text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                  />
                </div>
                {pixQrPreview && (
                  <img
                    src={pixQrPreview}
                    alt="Prévia QR Code PIX"
                    referrerPolicy="no-referrer"
                    className="h-16 w-16 shrink-0 rounded-lg border border-studio-border bg-white p-1"
                  />
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="admin-ntf-url"
                    className="mb-1 block text-xs font-medium text-studio-body"
                  >
                    Link HTTPS (opcional)
                  </label>
                  <input
                    id="admin-ntf-url"
                    type="url"
                    value={draft.actionUrl}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        actionUrl: e.target.value.slice(0, NOTIFICATION_LIMITS.actionUrlMax),
                      }))
                    }
                    placeholder="https://..."
                    className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 font-mono text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-ntf-label"
                    className="mb-1 block text-xs font-medium text-studio-body"
                  >
                    Texto do botão do link (opcional)
                  </label>
                  <input
                    id="admin-ntf-label"
                    type="text"
                    value={draft.actionLabel}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        actionLabel: e.target.value.slice(0, NOTIFICATION_LIMITS.actionLabelMax),
                      }))
                    }
                    placeholder="Ex.: Saber mais"
                    className="h-9 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-xs text-studio-text focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-1">
                <label className="flex cursor-pointer items-center gap-2 text-xs text-studio-body">
                  <input
                    type="checkbox"
                    checked={draft.active}
                    onChange={(e) => setDraft((prev) => ({ ...prev, active: e.target.checked }))}
                    className="h-4 w-4 rounded accent-blue-600"
                  />
                  <span>Ativa (visível agora nas igrejas)</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-studio-body">
                  <input
                    type="checkbox"
                    checked={draft.pinned}
                    onChange={(e) => setDraft((prev) => ({ ...prev, pinned: e.target.checked }))}
                    className="h-4 w-4 rounded accent-blue-600"
                  />
                  <span>Fixar primeiro na rotação</span>
                </label>
              </div>

              {feedback && (
                <div
                  className={`flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${
                    feedback.kind === 'success'
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                      : 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {feedback.kind === 'success' && <Check className="h-3.5 w-3.5 shrink-0" />}
                  <span>{feedback.text}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-studio-border pt-4">
                {editingId && (
                  <button
                    type="button"
                    onClick={handleResetForm}
                    className="h-9 whitespace-nowrap rounded-lg border border-studio-border bg-studio-bg px-3.5 text-xs font-medium text-studio-text hover:bg-studio-elevated"
                  >
                    Cancelar edição
                  </button>
                )}
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {saving
                    ? 'Enviando...'
                    : editingId
                      ? 'Salvar alterações'
                      : 'Publicar ao vivo'}
                </button>
              </div>
            </form>

            {/* Published List */}
            <aside className="flex flex-col border-t border-studio-border bg-studio-bg/50 p-5 lg:border-l lg:border-t-0">
              <div className="mb-3 flex items-center justify-between text-xs">
                <span className="font-semibold text-studio-text">Publicadas na nuvem</span>
                <span className="font-mono text-studio-muted tabular-nums">
                  {items.filter((i) => i.active).length} ativas · {items.length} total
                </span>
              </div>

              {listError && (
                <p className="mb-3 text-xs text-rose-600 dark:text-rose-400">{listError}</p>
              )}

              {items.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-studio-border p-6 text-center text-xs text-studio-muted">
                  Nenhuma notificação publicada ainda. Crie a primeira ao lado para enviar às
                  igrejas ao vivo.
                </div>
              ) : (
                <div className="space-y-2.5 overflow-y-auto">
                  {items.map((item) => {
                    const isBusy = busyRowId === item.id;
                    const isEditing = editingId === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`rounded-xl border p-3.5 transition-colors ${
                          isEditing
                            ? 'border-blue-600 bg-studio-surface'
                            : 'border-studio-border bg-studio-surface'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-studio-muted">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-studio-text">
                              {NOTIFICATION_KIND_LABELS[item.kind]}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                item.active
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-studio-subtle'
                              }
                            >
                              {item.active ? 'Ativa' : 'Pausada'}
                            </span>
                            {item.pinned && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-blue-600 dark:text-blue-400">Fixada</span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="mt-1.5 text-xs font-semibold text-studio-text">
                          {item.title}
                        </div>
                        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-studio-muted">
                          {item.body}
                        </p>

                        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-studio-border-subtle pt-2.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleSelectEdit(item)}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-studio-border bg-studio-bg px-2 text-[11px] font-medium text-studio-text hover:bg-studio-elevated"
                          >
                            <Edit3 className="h-3 w-3" />
                            Editar
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleActive(item)}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-studio-border bg-studio-bg px-2 text-[11px] font-medium text-studio-body hover:bg-studio-elevated"
                          >
                            {item.active ? (
                              <>
                                <EyeOff className="h-3 w-3" />
                                Pausar
                              </>
                            ) : (
                              <>
                                <Eye className="h-3 w-3" />
                                Ativar
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleTogglePinned(item)}
                            title={item.pinned ? 'Desafixar' : 'Fixar primeiro na rotação'}
                            className={`inline-flex h-7 items-center gap-1 rounded-md border border-studio-border bg-studio-bg px-2 text-[11px] font-medium hover:bg-studio-elevated ${
                              item.pinned
                                ? 'text-blue-600 dark:text-blue-400'
                                : 'text-studio-muted'
                            }`}
                          >
                            <Pin className="h-3 w-3" />
                          </button>

                          {confirmDeleteId === item.id ? (
                            <div className="ml-auto flex items-center gap-1">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleDelete(item.id)}
                                className="h-7 rounded-md bg-rose-600 px-2 text-[11px] font-semibold text-white hover:bg-rose-500"
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="h-7 rounded-md px-1.5 text-[11px] text-studio-muted hover:text-studio-text"
                              >
                                Não
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(item.id)}
                              aria-label="Excluir notificação"
                              className="ml-auto inline-flex h-7 w-7 items-center justify-center rounded-md text-studio-muted hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
