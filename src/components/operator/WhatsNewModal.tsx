import { useState } from 'react';
import { Check, ChevronDown, ChevronUp, ExternalLink, Heart, X } from 'lucide-react';
import {
  APP_VERSION,
  getReleaseEntryForVersion,
  LUMINA_BRAND_SUPPORT,
  openSafeExternalUrl,
  RELEASE_NOTES_CATALOG,
} from '../../lib/releaseInfo';

interface WhatsNewModalProps {
  open: boolean;
  version?: string;
  customReleaseNotes?: string;
  onClose: () => void;
  onOpenSupportSection?: () => void;
}

export function WhatsNewModal({
  open,
  version = APP_VERSION,
  customReleaseNotes,
  onClose,
  onOpenSupportSection,
}: WhatsNewModalProps) {
  const [showHistory, setShowHistory] = useState(false);
  const [supportNotice, setSupportNotice] = useState<string | null>(null);

  if (!open) return null;

  const currentEntry = getReleaseEntryForVersion(version);
  const previousEntries = RELEASE_NOTES_CATALOG.filter((e) => e.version !== currentEntry.version);

  const handleSupportClick = async () => {
    if (onOpenSupportSection) {
      onClose();
      onOpenSupportSection();
      return;
    }
    const result = await openSafeExternalUrl(LUMINA_BRAND_SUPPORT.supportUrl);
    if (result === 'copied') {
      setSupportNotice('Link de apoio copiado para a área de transferência.');
      setTimeout(() => setSupportNotice(null), 3000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="whats-new-title"
    >
      <div className="flex max-h-[86vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-studio-border bg-studio-surface shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-studio-border px-6 py-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-studio-muted">
              <span>{LUMINA_BRAND_SUPPORT.brandName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-medium text-blue-600 tabular-nums dark:text-blue-400">
                v{currentEntry.version}
              </span>
              <span aria-hidden="true">·</span>
              <span>{currentEntry.dateLabel}</span>
            </div>
            <h2
              id="whats-new-title"
              className="mt-1.5 text-lg font-semibold tracking-tight text-studio-text [text-wrap:balance]"
            >
              Novidades desta versão
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-studio-muted">
              {currentEntry.headline}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar novidades"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {customReleaseNotes && customReleaseNotes.trim() && (
            <div className="rounded-xl border border-studio-border bg-studio-bg p-4">
              <div className="text-xs font-semibold text-studio-text">Notas da publicação</div>
              <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-studio-body">
                {customReleaseNotes.trim()}
              </p>
            </div>
          )}

          <ol className="divide-y divide-studio-border">
            {currentEntry.highlights.map((item, idx) => (
              <li key={item.title} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 font-mono text-xs font-medium text-studio-subtle tabular-nums">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-studio-text">{item.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-studio-muted">
                      {item.description}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ol>

          {previousEntries.length > 0 && (
            <div className="border-t border-studio-border pt-4">
              <button
                type="button"
                onClick={() => setShowHistory((v) => !v)}
                className="flex w-full items-center justify-between text-xs font-medium text-studio-muted transition-colors hover:text-studio-text"
              >
                <span>Ver versões anteriores</span>
                {showHistory ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>

              {showHistory && (
                <div className="mt-4 space-y-4">
                  {previousEntries.map((entry) => (
                    <div
                      key={entry.version}
                      className="rounded-xl border border-studio-border bg-studio-bg p-4"
                    >
                      <div className="flex items-center gap-2 text-xs text-studio-muted">
                        <span className="font-mono font-semibold text-studio-text tabular-nums">
                          v{entry.version}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{entry.dateLabel}</span>
                      </div>
                      <p className="mt-1 text-xs font-medium text-studio-body">{entry.headline}</p>
                      <ul className="mt-2.5 space-y-1.5 text-xs text-studio-muted">
                        {entry.highlights.map((h) => (
                          <li key={h.title} className="leading-relaxed">
                            <span className="font-medium text-studio-body">{h.title}:</span>{' '}
                            {h.description}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {supportNotice && (
            <p className="text-xs font-medium text-blue-600 dark:text-blue-400">{supportNotice}</p>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-studio-border bg-studio-bg/60 px-6 py-4">
          <button
            type="button"
            onClick={() => void handleSupportClick()}
            className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-studio-muted transition-colors hover:text-studio-text"
          >
            <Heart className="h-3.5 w-3.5" />
            <span>Gratuito para igrejas · Apoie o projeto</span>
            <ExternalLink className="h-3 w-3" />
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
          >
            <Check className="h-3.5 w-3.5" />
            Entendi, continuar
          </button>
        </div>
      </div>
    </div>
  );
}
