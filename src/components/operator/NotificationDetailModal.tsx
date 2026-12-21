import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Bell,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  Heart,
  Lock,
  Sparkles,
  X,
} from 'lucide-react';
import {
  NOTIFICATION_KIND_LABELS,
  OFFLINE_FALLBACK_NOTIFICATION,
  type CloudNotification,
  type CloudNotificationKind,
} from '../../lib/cloudNotifications';
import { openSafeExternalUrl } from '../../lib/releaseInfo';

interface NotificationDetailModalProps {
  open: boolean;
  notifications: CloudNotification[];
  selectedId: string | null;
  readIds: Set<string>;
  onSelectId: (id: string) => void;
  onClose: () => void;
  onOpenAdmin: () => void;
}

function formatDatePtBr(ms: number): string {
  if (!ms || ms <= 0) return 'Mensagem do Lumina';
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(ms));
  } catch {
    return '';
  }
}

function KindIcon({ kind }: { kind: CloudNotificationKind }) {
  switch (kind) {
    case 'verse':
      return <BookOpen className="h-4 w-4 text-sky-600 dark:text-sky-400" />;
    case 'pix':
      return <Heart className="h-4 w-4 text-blue-600 dark:text-blue-400" />;
    case 'update':
      return <Sparkles className="h-4 w-4 text-amber-600 dark:text-amber-400" />;
    default:
      return <Bell className="h-4 w-4 text-studio-muted" />;
  }
}

export function NotificationDetailModal({
  open,
  notifications,
  selectedId,
  readIds,
  onSelectId,
  onClose,
  onOpenAdmin,
}: NotificationDetailModalProps) {
  const items = notifications.length > 0 ? notifications : [OFFLINE_FALLBACK_NOTIFICATION];
  const selected = items.find((n) => n.id === selectedId) ?? items[0];

  const [pixQrUrl, setPixQrUrl] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<'pix' | 'text' | null>(null);
  const [linkStatus, setLinkStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !selected?.pixKey) {
      setPixQrUrl(null);
      return;
    }
    let cancelled = false;
    void QRCode.toDataURL(selected.pixKey, { width: 180, margin: 1 })
      .then((url) => {
        if (!cancelled) setPixQrUrl(url);
      })
      .catch(() => {
        if (!cancelled) setPixQrUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [open, selected?.pixKey]);

  useEffect(() => {
    setCopiedKey(null);
    setLinkStatus(null);
  }, [selected?.id, open]);

  if (!open || !selected) return null;

  const handleCopy = async (kind: 'pix' | 'text', value: string) => {
    if (!value || !navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(kind);
      window.setTimeout(() => setCopiedKey(null), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleOpenLink = async () => {
    if (!selected.actionUrl) return;
    const res = await openSafeExternalUrl(selected.actionUrl);
    if (res === 'copied') {
      setLinkStatus('Link copiado para a área de transferência.');
    } else if (res === 'opened') {
      setLinkStatus('Link aberto no navegador padrão.');
    }
    window.setTimeout(() => setLinkStatus(null), 3000);
  };

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notification-detail-title"
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-studio-border bg-studio-surface shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-studio-border px-6 py-4">
          <div className="flex min-w-0 items-center gap-2.5 text-xs text-studio-muted">
            <KindIcon kind={selected.kind} />
            <span className="font-semibold text-studio-text">
              {NOTIFICATION_KIND_LABELS[selected.kind]}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{formatDatePtBr(selected.updatedAtMs)}</span>
            {selected.pinned && (
              <>
                <span aria-hidden="true">·</span>
                <span>Destaque</span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar notificações"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row">
          {/* Active Notification Full View */}
          <div className="flex-1 space-y-5 p-6">
            <div>
              <h2
                id="notification-detail-title"
                className="text-lg font-semibold leading-snug tracking-tight text-studio-text [text-wrap:balance]"
              >
                {selected.title}
              </h2>
              {selected.reference && (
                <p className="mt-1 text-xs font-medium text-blue-600 dark:text-blue-400">
                  {selected.reference}
                </p>
              )}
            </div>

            <div className="whitespace-pre-line text-sm leading-relaxed text-studio-body">
              {selected.body}
            </div>

            {/* PIX Donation / Support Block with Local QR Code */}
            {selected.pixKey && (
              <div className="rounded-xl border border-studio-border bg-studio-bg p-4">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                  {pixQrUrl && (
                    <img
                      src={pixQrUrl}
                      alt="QR Code PIX"
                      referrerPolicy="no-referrer"
                      className="h-32 w-32 shrink-0 rounded-lg border border-studio-border bg-white p-1.5"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div>
                      <div className="text-xs font-semibold text-studio-text">
                        {selected.pixRecipient || 'Chave PIX para apoio'}
                      </div>
                      <div className="mt-1 break-all font-mono text-xs text-studio-body">
                        {selected.pixKey}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleCopy('pix', selected.pixKey)}
                      className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
                    >
                      {copiedKey === 'pix' ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          Chave PIX copiada
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copiar chave PIX
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {selected.actionUrl && (
                <button
                  type="button"
                  onClick={() => void handleOpenLink()}
                  className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
                >
                  <span>{selected.actionLabel || 'Abrir link'}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
              )}

              {selected.kind === 'verse' && (
                <button
                  type="button"
                  onClick={() =>
                    void handleCopy(
                      'text',
                      selected.reference
                        ? `${selected.body}\n— ${selected.reference}`
                        : selected.body
                    )
                  }
                  className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-bg px-3.5 text-xs font-medium text-studio-text transition-colors hover:bg-studio-elevated"
                >
                  {copiedKey === 'text' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                      Versículo copiado
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copiar versículo
                    </>
                  )}
                </button>
              )}
            </div>

            {linkStatus && (
              <p className="text-xs font-medium text-blue-600 dark:text-blue-400">{linkStatus}</p>
            )}
          </div>

          {/* List of all active notifications (when > 1) */}
          {items.length > 1 && (
            <aside className="w-full shrink-0 border-t border-studio-border bg-studio-bg/50 p-4 md:w-60 md:border-l md:border-t-0">
              <div className="mb-2.5 flex items-center justify-between text-xs font-semibold text-studio-muted">
                <span>Notificações ativas</span>
                <span className="font-mono tabular-nums">{items.length}</span>
              </div>
              <div className="space-y-1.5">
                {items.map((item) => {
                  const active = item.id === selected.id;
                  const unread = !item.isFallback && !readIds.has(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectId(item.id)}
                      className={`w-full rounded-lg border px-3 py-2.5 text-left transition-colors ${
                        active
                          ? 'border-blue-600/60 bg-studio-surface text-studio-text'
                          : 'border-transparent text-studio-body hover:bg-studio-elevated/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-studio-muted">
                        <span>{NOTIFICATION_KIND_LABELS[item.kind]}</span>
                        {unread && (
                          <span className="font-medium text-blue-600 dark:text-blue-400">Nova</span>
                        )}
                      </div>
                      <div className="mt-1 line-clamp-2 text-xs font-medium text-studio-text">
                        {item.title}
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-studio-border bg-studio-bg/60 px-6 py-3.5">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAdmin();
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-studio-subtle transition-colors hover:text-studio-text"
            title="Acesso restrito ao administrador do Lumina Worship (Ctrl+Shift+N)"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>Admin</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="h-8 whitespace-nowrap rounded-lg border border-studio-border bg-studio-surface px-3.5 text-xs font-medium text-studio-text transition-colors hover:bg-studio-elevated"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
