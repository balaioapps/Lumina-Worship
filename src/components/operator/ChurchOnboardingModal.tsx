import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Church,
  Heart,
  Layers,
  Monitor,
  MonitorPlay,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useCustomMediaUrl } from '../../hooks/useCustomMediaUrl';
import { deleteMediaBlob, saveChurchLogoFile } from '../../lib/mediaStorage';
import { LUMINA_BRAND_SUPPORT } from '../../lib/releaseInfo';
import type { DesktopDisplay, DesktopOutputStatus } from '../../types/desktop';

interface ChurchOnboardingModalProps {
  open: boolean;
  churchName: string;
  churchSubtitle: string;
  churchLogoId: string | null;
  showChurchNameWithLogo: boolean;
  isBasicMode: boolean;
  onUpdateChurchInfo: (patch: {
    churchName?: string;
    churchSubtitle?: string;
    churchLogoId?: string | null;
    showChurchNameWithLogo?: boolean;
  }) => void;
  onSelectMode: (mode: 'basic' | 'advanced') => void;
  onComplete: () => void;
  onSkip: () => void;
}

type OnboardingStep = 1 | 2 | 3;

const STEP_LABELS: Array<{ step: OnboardingStep; title: string }> = [
  { step: 1, title: 'Identidade da Igreja' },
  { step: 2, title: 'Perfil de Operação' },
  { step: 3, title: 'Telão e Monitores' },
];

export function ChurchOnboardingModal({
  open,
  churchName,
  churchSubtitle,
  churchLogoId,
  showChurchNameWithLogo,
  isBasicMode,
  onUpdateChurchInfo,
  onSelectMode,
  onComplete,
  onSkip,
}: ChurchOnboardingModalProps) {
  const [step, setStep] = useState<OnboardingStep>(1);
  const [nameInput, setNameInput] = useState(
    churchName.trim() === 'Lumina Worship' ? '' : churchName
  );
  const [subtitleInput, setSubtitleInput] = useState(churchSubtitle);
  const [showNameWithLogo, setShowNameWithLogo] = useState(showChurchNameWithLogo);
  const [selectedMode, setSelectedMode] = useState<'basic' | 'advanced'>(
    isBasicMode ? 'basic' : 'advanced'
  );
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);

  // Desktop monitor detection & live test
  const desktop = typeof window !== 'undefined' ? window.luminaDesktop : undefined;
  const isDesktop = Boolean(desktop?.isDesktop);
  const [displays, setDisplays] = useState<DesktopDisplay[]>([]);
  const [outputs, setOutputs] = useState<DesktopOutputStatus | null>(null);
  const [selectedDisplayId, setSelectedDisplayId] = useState<number | null>(null);
  const [testingScreen, setTestingScreen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const logoPreview = useCustomMediaUrl(churchLogoId);

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setNameInput(churchName.trim() === 'Lumina Worship' ? '' : churchName);
    setSubtitleInput(churchSubtitle);
    setShowNameWithLogo(showChurchNameWithLogo);
    setSelectedMode(isBasicMode ? 'basic' : 'advanced');
    setLogoError(null);
  }, [open, churchName, churchSubtitle, showChurchNameWithLogo, isBasicMode]);

  useEffect(() => {
    if (!open || !desktop) return;
    let active = true;

    const syncDisplays = (list: DesktopDisplay[]) => {
      if (!active) return;
      setDisplays(list);
      setSelectedDisplayId((prev) => {
        if (prev !== null && list.some((d) => d.id === prev)) return prev;
        const secondary = list.find((d) => !d.isPrimary);
        return secondary ? secondary.id : (list[0]?.id ?? null);
      });
    };

    void desktop.getDisplays().then(syncDisplays).catch(() => {});
    void desktop
      .getOutputs()
      .then((status) => {
        if (active) setOutputs(status);
      })
      .catch(() => {});

    const unsubDisplays = desktop.onDisplaysChanged(syncDisplays);
    const unsubOutputs = desktop.onOutputsChanged((status) => {
      if (active) setOutputs(status);
    });

    return () => {
      active = false;
      unsubDisplays();
      unsubOutputs();
    };
  }, [open, desktop]);

  if (!open) return null;

  const commitIdentity = () => {
    const cleanName = nameInput.trim() || 'Lumina Worship';
    onUpdateChurchInfo({
      churchName: cleanName,
      churchSubtitle: subtitleInput.trim(),
      showChurchNameWithLogo: showNameWithLogo,
    });
  };

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setLogoError('Selecione um arquivo de imagem (PNG, JPG ou SVG).');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setLogoError('Imagem muito grande. Use um arquivo de até 12 MB.');
      return;
    }
    setUploadingLogo(true);
    setLogoError(null);
    try {
      const nextId = await saveChurchLogoFile(file, churchLogoId);
      onUpdateChurchInfo({ churchLogoId: nextId });
    } catch {
      setLogoError('Não foi possível salvar o logo. Tente outra imagem.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleRemoveLogo = async () => {
    if (!churchLogoId) return;
    try {
      await deleteMediaBlob(churchLogoId);
    } catch {
      // ignore storage cleanup errors
    }
    onUpdateChurchInfo({ churchLogoId: null });
  };

  const handleNext = () => {
    if (step === 1) {
      commitIdentity();
      setStep(2);
      return;
    }
    if (step === 2) {
      onSelectMode(selectedMode);
      setStep(3);
      return;
    }
    handleFinish();
  };

  const handleBack = () => {
    if (step === 2) setStep(1);
    else if (step === 3) setStep(2);
  };

  const handleToggleProjectorTest = async () => {
    if (!desktop) return;
    commitIdentity();
    setTestingScreen(true);
    try {
      if (outputs?.projectorOpen) {
        const next = await desktop.closeOutput('projector');
        setOutputs(next);
      } else {
        const next = await desktop.openOutput('projector', selectedDisplayId ?? undefined);
        setOutputs(next);
      }
    } finally {
      setTestingScreen(false);
    }
  };

  const handleFinish = () => {
    commitIdentity();
    onSelectMode(selectedMode);
    onComplete();
  };

  const previewChurchTitle = nameInput.trim() || 'Sua Igreja';
  const secondaryDisplays = displays.filter((d) => !d.isPrimary);

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-studio-border bg-studio-surface shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-studio-border px-6 py-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-studio-muted">
              <span>{LUMINA_BRAND_SUPPORT.brandName}</span>
              <span aria-hidden="true">·</span>
              <span>Configuração Inicial</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Passo {step} de 3</span>
            </div>
            <h2
              id="onboarding-title"
              className="mt-1.5 text-xl font-semibold tracking-tight text-studio-text [text-wrap:balance]"
            >
              {step === 1 && 'Prepare o Lumina para a sua igreja'}
              {step === 2 && 'Escolha como sua equipe vai operar'}
              {step === 3 && 'Configure o telão de projeção'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onSkip}
            className="flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium text-studio-muted transition-colors hover:bg-studio-elevated hover:text-studio-text"
            title="Pular assistente"
          >
            <span>Pular</span>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="grid grid-cols-3 border-b border-studio-border bg-studio-bg/60">
          {STEP_LABELS.map((item) => {
            const isActive = step === item.step;
            const isDone = step > item.step;
            return (
              <button
                key={item.step}
                type="button"
                onClick={() => {
                  if (step === 1) commitIdentity();
                  if (step === 2) onSelectMode(selectedMode);
                  setStep(item.step);
                }}
                className={`flex items-center gap-2.5 border-b-2 px-5 py-3 text-left text-xs font-medium transition-colors ${
                  isActive
                    ? 'border-blue-600 text-studio-text'
                    : isDone
                      ? 'border-transparent text-studio-body hover:bg-studio-elevated/50'
                      : 'border-transparent text-studio-muted hover:bg-studio-elevated/40'
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md font-mono text-[11px] tabular-nums ${
                    isActive
                      ? 'bg-blue-600 text-white'
                      : isDone
                        ? 'bg-studio-elevated text-blue-600 dark:text-blue-400'
                        : 'bg-studio-elevated text-studio-muted'
                  }`}
                >
                  {isDone ? <Check className="h-3 w-3" /> : item.step}
                </span>
                <span className="truncate">{item.title}</span>
              </button>
            );
          })}
        </div>

        {/* Step Content */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          {step === 1 && (
            <div className="grid gap-6 md:grid-cols-[1.15fr_0.85fr]">
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="onboarding-church-name"
                    className="block text-xs font-medium text-studio-body"
                  >
                    Nome da igreja
                  </label>
                  <input
                    id="onboarding-church-name"
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="Ex.: Igreja Batista Central"
                    maxLength={80}
                    autoFocus
                    className="mt-1.5 h-10 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-sm text-studio-text placeholder:text-studio-subtle focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="onboarding-church-subtitle"
                    className="block text-xs font-medium text-studio-body"
                  >
                    Subtítulo ou lema (opcional)
                  </label>
                  <input
                    id="onboarding-church-subtitle"
                    type="text"
                    value={subtitleInput}
                    onChange={(e) => setSubtitleInput(e.target.value)}
                    placeholder="Ex.: Culto de Celebração · Ano da Graça"
                    maxLength={90}
                    className="mt-1.5 h-10 w-full rounded-lg border border-studio-border bg-studio-bg px-3 text-sm text-studio-text placeholder:text-studio-subtle focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="pt-1">
                  <span className="block text-xs font-medium text-studio-body">
                    Logo da igreja (tela de descanso e fundo padrão)
                  </span>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      onChange={handleLogoFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingLogo}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-lg border border-studio-border bg-studio-elevated px-3.5 text-xs font-medium text-studio-text transition-colors hover:bg-studio-hover disabled:opacity-50"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingLogo
                        ? 'Salvando...'
                        : churchLogoId
                          ? 'Trocar logo'
                          : 'Enviar logo'}
                    </button>
                    {churchLogoId && (
                      <button
                        type="button"
                        onClick={() => void handleRemoveLogo()}
                        className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border px-3 text-xs font-medium text-studio-muted transition-colors hover:bg-studio-elevated hover:text-rose-600 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remover
                      </button>
                    )}
                  </div>
                  {logoError && (
                    <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">{logoError}</p>
                  )}
                </div>

                {churchLogoId && (
                  <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-xs text-studio-body">
                    <input
                      type="checkbox"
                      checked={showNameWithLogo}
                      onChange={(e) => setShowNameWithLogo(e.target.checked)}
                      className="h-4 w-4 rounded border-studio-border accent-blue-600"
                    />
                    Exibir nome da igreja abaixo do logo na tela de espera
                  </label>
                )}
              </div>

              {/* Mini 16:9 Projector Standby Preview */}
              <div className="flex flex-col justify-between gap-3">
                <div>
                  <span className="text-xs font-medium text-studio-muted">
                    Prévia do telão em espera
                  </span>
                  <div className="mt-2 flex aspect-video w-full flex-col items-center justify-center overflow-hidden rounded-xl border border-studio-border bg-[#090d14] p-5 text-center">
                    {logoPreview.url ? (
                      <img
                        src={logoPreview.url}
                        alt={previewChurchTitle}
                        referrerPolicy="no-referrer"
                        className="max-h-20 max-w-[72%] object-contain"
                      />
                    ) : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white/75">
                        <Church className="h-6 w-6" />
                      </div>
                    )}
                    {(!logoPreview.url || showNameWithLogo) && (
                      <div className="mt-3 max-w-full truncate text-sm font-semibold tracking-tight text-white">
                        {previewChurchTitle}
                      </div>
                    )}
                    {subtitleInput.trim() && (
                      <div className="mt-1 max-w-full truncate text-[11px] text-white/60">
                        {subtitleInput.trim()}
                      </div>
                    )}
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-studio-muted">
                  Todos os dados ficam salvos localmente neste computador. Você pode alterar nome,
                  subtítulo e logo a qualquer momento em Configurações.
                </p>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <p className="text-sm leading-relaxed text-studio-body">
                Escolha o layout inicial mais confortável para quem vai operar o computador nos
                cultos. É possível alternar entre os modos com 1 clique sempre que quiser.
              </p>

              <div className="grid gap-4 md:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setSelectedMode('basic')}
                  className={`flex flex-col justify-between rounded-xl border p-5 text-left transition-colors ${
                    selectedMode === 'basic'
                      ? 'border-blue-600 bg-blue-600/5'
                      : 'border-studio-border bg-studio-bg hover:bg-studio-elevated/60'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-studio-elevated text-studio-text">
                        <SlidersHorizontal className="h-4 w-4" />
                      </span>
                      <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                        {selectedMode === 'basic' ? 'Selecionado' : 'Recomendado para iniciantes'}
                      </span>
                    </div>
                    <h3 className="mt-4 text-sm font-semibold text-studio-text">Modo Básico</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-studio-muted">
                      Visual limpo e direto ao ponto para equipes com voluntários rotativos ou
                      primeiros cultos.
                    </p>
                  </div>
                  <div className="mt-4 border-t border-studio-border pt-3 text-xs text-studio-body">
                    Músicas com busca online · Bíblia offline · Fundos e PIX · Botões rápidos de
                    Blackout e Logo
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedMode('advanced')}
                  className={`flex flex-col justify-between rounded-xl border p-5 text-left transition-colors ${
                    selectedMode === 'advanced'
                      ? 'border-blue-600 bg-blue-600/5'
                      : 'border-studio-border bg-studio-bg hover:bg-studio-elevated/60'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-studio-elevated text-studio-text">
                        <Layers className="h-4 w-4" />
                      </span>
                      <span className="text-xs font-medium text-studio-muted">
                        {selectedMode === 'advanced' ? 'Selecionado' : 'Produção completa'}
                      </span>
                    </div>
                    <h3 className="mt-4 text-sm font-semibold text-studio-text">Modo Completo</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-studio-muted">
                      Libera todos os recursos de direção ao vivo, retorno de músicos, roteiros,
                      avisos e módulos opcionais.
                    </p>
                  </div>
                  <div className="mt-4 border-t border-studio-border pt-3 text-xs text-studio-body">
                    Tudo do Modo Básico · Retorno de Músicos com cifras · Estúdio de Artes · Emet PC
                    · Mesa DMX · Controle Remoto
                  </div>
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              {isDesktop ? (
                <>
                  <p className="text-sm leading-relaxed text-studio-body">
                    {secondaryDisplays.length > 0
                      ? 'Identificamos um segundo monitor conectado. Selecione qual tela será o telão da igreja e faça um teste rápido agora.'
                      : 'No momento apenas 1 monitor está conectado. Quando ligar o cabo HDMI do projetor ou TV (em modo Estender no Windows), basta selecioná-lo no botão Saídas.'}
                  </p>

                  <div className="space-y-2">
                    {displays.map((disp) => {
                      const isSelected = selectedDisplayId === disp.id;
                      return (
                        <button
                          key={disp.id}
                          type="button"
                          onClick={() => setSelectedDisplayId(disp.id)}
                          className={`flex w-full items-center justify-between gap-4 rounded-xl border px-4 py-3 text-left transition-colors ${
                            isSelected
                              ? 'border-blue-600 bg-blue-600/5'
                              : 'border-studio-border bg-studio-bg hover:bg-studio-elevated/60'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <Monitor className="h-4 w-4 shrink-0 text-studio-muted" />
                            <div className="min-w-0">
                              <div className="truncate text-sm font-medium text-studio-text">
                                {disp.label || `Monitor ${disp.index + 1}`}
                              </div>
                              <div className="mt-0.5 flex items-center gap-2 text-xs text-studio-muted">
                                <span className="font-mono tabular-nums">
                                  {disp.width} × {disp.height}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {disp.isPrimary
                                    ? 'Tela principal (operador)'
                                    : 'Tela secundária (ideal para telão)'}
                                </span>
                              </div>
                            </div>
                          </div>
                          {isSelected && (
                            <Check className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-studio-border bg-studio-bg px-4 py-3.5">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-studio-text">
                        {outputs?.projectorOpen
                          ? 'Telão de teste aberto na tela selecionada'
                          : 'Testar saída de projeção'}
                      </div>
                      <p className="mt-0.5 text-xs text-studio-muted">
                        Abre a tela de espera com a identidade da igreja para conferir o enquadramento.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={testingScreen || selectedDisplayId === null}
                      onClick={() => void handleToggleProjectorTest()}
                      className="inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-studio-border bg-studio-surface px-3.5 text-xs font-semibold text-studio-text transition-colors hover:bg-studio-elevated disabled:opacity-50"
                    >
                      <MonitorPlay className="h-3.5 w-3.5" />
                      {outputs?.projectorOpen ? 'Fechar teste' : 'Testar telão agora'}
                    </button>
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-studio-border bg-studio-bg p-5">
                  <div className="flex items-start gap-3">
                    <MonitorPlay className="mt-0.5 h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" />
                    <div>
                      <h3 className="text-sm font-semibold text-studio-text">
                        Pronto para conectar o projetor
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-studio-muted">
                        No aplicativo Windows instalado, o Lumina detecta automaticamente o segundo
                        monitor HDMI e abre o Telão e o Retorno de Músicos em tela cheia pelo menu{' '}
                        <span className="font-medium text-studio-text">Saídas</span> no topo do
                        painel.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Quiet free-for-churches reminder */}
              <div className="flex items-start gap-2.5 border-t border-studio-border pt-4 text-xs text-studio-muted">
                <Heart className="mt-0.5 h-3.5 w-3.5 shrink-0 text-studio-subtle" />
                <span>
                  {LUMINA_BRAND_SUPPORT.brandName} é{' '}
                  <strong className="font-medium text-studio-body">
                    {LUMINA_BRAND_SUPPORT.licenseLabel.toLowerCase()}
                  </strong>
                  . Quando quiser apoiar a continuidade do projeto, você encontra o link em
                  Configurações → Sistema.
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-studio-border bg-studio-bg/60 px-6 py-4">
          <div>
            {step > 1 ? (
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-studio-border bg-studio-surface px-3.5 text-xs font-medium text-studio-text transition-colors hover:bg-studio-elevated"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Voltar
              </button>
            ) : (
              <button
                type="button"
                onClick={onSkip}
                className="inline-flex h-9 items-center whitespace-nowrap rounded-lg px-2 text-xs font-medium text-studio-muted transition-colors hover:text-studio-text"
              >
                Configurar depois
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleNext}
            className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
          >
            {step < 3 ? (
              <>
                Continuar
                <ArrowRight className="h-3.5 w-3.5" />
              </>
            ) : (
              <>
                <Check className="h-3.5 w-3.5" />
                Concluir e abrir painel
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
