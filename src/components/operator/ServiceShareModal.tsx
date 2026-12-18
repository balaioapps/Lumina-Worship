import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, FileText, Printer, X } from 'lucide-react';
import {
  buildPrintableServiceHtml,
  buildWhatsAppServiceText,
  formatServiceDatePtBr,
  printHtmlViaHiddenIframe,
  type ServiceExportOptions,
} from '../../lib/serviceExport';
import type { Song, WorshipService } from '../../types/worship';

interface ServiceShareModalProps {
  service: WorshipService;
  songs: Song[];
  churchName: string;
  onUpdateNotes: (serviceId: string, notes: string) => void;
  onClose: () => void;
}

export function ServiceShareModal({
  service,
  songs,
  churchName,
  onUpdateNotes,
  onClose,
}: ServiceShareModalProps) {
  const [options, setOptions] = useState<ServiceExportOptions>({
    includeMusicDetails: true,
    includeBibleTranslation: true,
    includeNotes: true,
  });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const whatsappText = useMemo(
    () =>
      buildWhatsAppServiceText({
        service,
        songs,
        churchName,
        options,
      }),
    [service, songs, churchName, options]
  );

  const handleCopyWhatsApp = async () => {
    let success = false;
    try {
      await navigator.clipboard.writeText(whatsappText);
      success = true;
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = whatsappText;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        success = document.execCommand('copy');
        ta.remove();
      } catch {
        success = false;
      }
    }

    if (success) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handlePrintSheet = () => {
    const html = buildPrintableServiceHtml({
      service,
      songs,
      churchName,
      options,
    });
    printHtmlViaHiddenIframe(html);
  };

  const songCount = service.items.filter((i) => i.type === 'song').length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="service-share-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#222B36] bg-[#0D1117] text-[#F3F6FA] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#222B36] px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 shrink-0 text-blue-400" />
              <h2
                id="service-share-title"
                className="truncate text-base font-semibold tracking-tight text-white"
              >
                Compartilhar e Imprimir Roteiro
              </h2>
            </div>
            <p className="mt-0.5 truncate text-xs text-[#8A96A6]">
              {service.name} ·{' '}
              <span className="font-mono tabular-nums">{formatServiceDatePtBr(service.date)}</span> ·{' '}
              <span className="tabular-nums">
                {service.items.length} {service.items.length === 1 ? 'item' : 'itens'}
              </span>
              {songCount > 0 && (
                <span className="tabular-nums">
                  {' '}
                  ({songCount} {songCount === 1 ? 'louvor' : 'louvores'})
                </span>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#8A96A6] transition-colors hover:bg-[#171E27] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          {/* Editable Service Notes */}
          <div>
            <label
              htmlFor="service-notes-input"
              className="block text-xs font-semibold text-[#CBD5E1]"
            >
              Observações do Culto{' '}
              <span className="font-normal text-[#64748B]">(salvas automaticamente no roteiro)</span>
            </label>
            <textarea
              id="service-notes-input"
              rows={2}
              value={service.notes ?? ''}
              onChange={(e) => onUpdateNotes(service.id, e.target.value)}
              placeholder="Ex: Ministro de louvor, pregador, microfone 2 para leitura, avisos de transição..."
              className="mt-1.5 w-full resize-none rounded-lg border border-[#222B36] bg-[#090C10] px-3 py-2 text-xs leading-relaxed text-[#F3F6FA] placeholder-[#64748B] focus:border-blue-500 focus:outline-none"
            />
          </div>

          {/* Formatting Toggles */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-[#1B222D] bg-[#11161D] px-3.5 py-2.5 text-xs text-[#CBD5E1]">
            <label className="flex cursor-pointer items-center gap-2 select-none">
              <input
                type="checkbox"
                checked={options.includeMusicDetails}
                onChange={(e) =>
                  setOptions((prev) => ({ ...prev, includeMusicDetails: e.target.checked }))
                }
                className="h-3.5 w-3.5 rounded border-[#334155] bg-[#090C10] accent-blue-500"
              />
              <span>Artista, Tom e BPM</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 select-none">
              <input
                type="checkbox"
                checked={options.includeBibleTranslation}
                onChange={(e) =>
                  setOptions((prev) => ({ ...prev, includeBibleTranslation: e.target.checked }))
                }
                className="h-3.5 w-3.5 rounded border-[#334155] bg-[#090C10] accent-blue-500"
              />
              <span>Tradução bíblica</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 select-none">
              <input
                type="checkbox"
                checked={options.includeNotes}
                onChange={(e) =>
                  setOptions((prev) => ({ ...prev, includeNotes: e.target.checked }))
                }
                className="h-3.5 w-3.5 rounded border-[#334155] bg-[#090C10] accent-blue-500"
              />
              <span>Observações do culto</span>
            </label>
          </div>

          {/* Live WhatsApp Formatted Preview */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-semibold text-[#CBD5E1]">Prévia da mensagem para WhatsApp</span>
              <span className="text-[11px] text-[#64748B]">
                Negritos (*texto*) e itálicos (_texto_) prontos para colar
              </span>
            </div>
            <pre className="max-h-60 overflow-y-auto whitespace-pre-wrap rounded-lg border border-[#222B36] bg-[#090C10] p-3.5 font-sans text-xs leading-relaxed text-[#E2E8F0]">
              {whatsappText}
            </pre>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#222B36] bg-[#0B0F14] px-5 py-3.5">
          <span className="text-[11px] text-[#64748B]">
            A impressão gera uma folha A4 limpa em fundo branco (também salva em PDF).
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrintSheet}
              className="flex h-9 items-center gap-2 whitespace-nowrap rounded-lg border border-[#222B36] bg-[#171E27] px-3.5 text-xs font-medium text-[#E2E8F0] transition-colors hover:bg-[#1F2937] hover:text-white"
            >
              <Printer className="h-3.5 w-3.5" />
              Imprimir / Salvar PDF
            </button>

            <button
              type="button"
              onClick={() => void handleCopyWhatsApp()}
              className={`flex h-9 items-center gap-2 whitespace-nowrap rounded-lg px-4 text-xs font-semibold text-white transition-colors ${
                copied ? 'bg-blue-500' : 'bg-blue-600 hover:bg-blue-500'
              }`}
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Copiado para WhatsApp
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copiar para WhatsApp
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
