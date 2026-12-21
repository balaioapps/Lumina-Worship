import { useEffect, useState } from 'react';
import { Bell, BookOpen, ChevronLeft, ChevronRight, Heart, Sparkles } from 'lucide-react';
import {
  NOTIFICATION_KIND_LABELS,
  OFFLINE_FALLBACK_NOTIFICATION,
  type CloudNotification,
  type CloudNotificationKind,
} from '../../lib/cloudNotifications';

interface TopNotificationTickerProps {
  notifications: CloudNotification[];
  readIds: Set<string>;
  isLiveProjecting: boolean;
  onOpenNotification: (notification: CloudNotification) => void;
}

const ROTATION_INTERVAL_MS = 9000;

function KindIcon({ kind }: { kind: CloudNotificationKind }) {
  switch (kind) {
    case 'verse':
      return <BookOpen className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />;
    case 'pix':
      return <Heart className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />;
    case 'update':
      return <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />;
    default:
      return <Bell className="h-3.5 w-3.5 shrink-0 text-studio-muted" />;
  }
}

export function TopNotificationTicker({
  notifications,
  readIds,
  isLiveProjecting,
  onOpenNotification,
}: TopNotificationTickerProps) {
  const items = notifications.length > 0 ? notifications : [OFFLINE_FALLBACK_NOTIFICATION];
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const safeIndex = index >= items.length ? 0 : index;
  const current = items[safeIndex] ?? OFFLINE_FALLBACK_NOTIFICATION;

  useEffect(() => {
    if (index >= items.length) {
      setIndex(0);
    }
  }, [index, items.length]);

  useEffect(() => {
    if (items.length <= 1 || paused || isLiveProjecting) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % items.length);
    }, ROTATION_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [items.length, paused, isLiveProjecting]);

  const unreadCount = notifications.filter((n) => !n.isFallback && !readIds.has(n.id)).length;
  const isCurrentUnread = !current.isFallback && !readIds.has(current.id);

  const handlePrev = () => {
    setIndex((prev) => (prev - 1 + items.length) % items.length);
  };

  const handleNext = () => {
    setIndex((prev) => (prev + 1) % items.length);
  };

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="flex h-9 min-w-0 max-w-xl flex-1 items-center gap-1 rounded-lg border border-studio-border bg-studio-bg px-2 transition-colors hover:border-blue-500/40"
    >
      <button
        type="button"
        onClick={() => onOpenNotification(current)}
        title="Clique para ler a notificação completa"
        className="flex h-full min-w-0 flex-1 items-center gap-2 text-left focus-visible:outline-none"
      >
        <KindIcon kind={current.kind} />
        <span className="shrink-0 whitespace-nowrap text-xs font-semibold text-studio-text">
          {NOTIFICATION_KIND_LABELS[current.kind]}
        </span>
        <span aria-hidden="true" className="shrink-0 text-xs text-studio-subtle">
          ·
        </span>
        <span
          className={`min-w-0 truncate text-xs transition-opacity duration-150 ${
            isCurrentUnread ? 'font-medium text-studio-text' : 'text-studio-body'
          }`}
        >
          {current.title}
        </span>
        {current.reference && (
          <span className="hidden shrink-0 whitespace-nowrap text-[11px] text-studio-muted xl:inline">
            — {current.reference}
          </span>
        )}
      </button>

      {unreadCount > 0 && (
        <span
          title={`${unreadCount} ${unreadCount === 1 ? 'nova notificação' : 'novas notificações'}`}
          className="hidden shrink-0 whitespace-nowrap font-mono text-[11px] font-semibold text-blue-600 tabular-nums sm:inline dark:text-blue-400"
        >
          {unreadCount} {unreadCount === 1 ? 'nova' : 'novas'}
        </span>
      )}

      {items.length > 1 && (
        <div className="flex shrink-0 items-center gap-0.5 border-l border-studio-border pl-1.5">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Notificação anterior"
            className="flex h-6 w-6 items-center justify-center rounded-md text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-[2.2rem] text-center font-mono text-[11px] text-studio-muted tabular-nums">
            {safeIndex + 1}/{items.length}
          </span>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Próxima notificação"
            className="flex h-6 w-6 items-center justify-center rounded-md text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
