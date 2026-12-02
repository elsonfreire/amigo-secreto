import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Gift,
  Lock,
  Pencil,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Users,
} from 'lucide-react';
import type { EventDetails, OrganizerEventResponse } from '../../shared/types';
import {
  ApiError,
  confirmOrganizerEvent,
  drawOrganizerEvent,
  getOrganizerEvent,
  resetOrganizerEvent,
} from '../lib/api';
import { previewNamesInput } from '../lib/format';
import { EventDetailsBanner } from './EventDetailsBanner';

const EMPTY_DETAILS: EventDetails = {
  title: '',
  revealDate: '',
  suggestedValue: '',
  notes: '',
};

type WizardStep = 1 | 2 | 3;

export function OrganizerPage() {
  const [event, setEvent] = useState<OrganizerEventResponse | null>(null);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [isEditing, setIsEditing] = useState(false);

  const [details, setDetails] = useState<EventDetails>(EMPTY_DETAILS);
  const [rawNames, setRawNames] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);

  const loadEvent = useCallback(async (silent = false) => {
    if (silent) {
      setRefreshing(true);
    } else {
      setLoadingInitial(true);
    }

    try {
      const current = await getOrganizerEvent();
      setEvent(current);
      if (current) {
        setDetails(current.details);
        setRawNames(current.participants.map((p) => p.name).join('\n'));
      }
    } catch (err) {
      if (!silent) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Não foi possível carregar o evento.'
        );
      }
    } finally {
      setLoadingInitial(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadEvent(false);
  }, [loadEvent]);

  // Atualiza automaticamente o status de quem já viu quando o organizador volta para a aba
  useEffect(() => {
    if (event?.status !== 'drawn') return;

    const handleFocus = () => {
      void loadEvent(true);
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void loadEvent(true);
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [event?.status, loadEvent]);

  const preview = useMemo(() => previewNamesInput(rawNames), [rawNames]);

  const activeStep: WizardStep = useMemo(() => {
    if (event?.status === 'drawn') return 3;
    if (event?.status === 'confirmed' && !isEditing) return 2;
    return 1;
  }, [event?.status, isEditing]);

  const shareUrl = useMemo(() => {
    if (!event) return '';
    return `${window.location.origin}/sorteio/${event.code}`;
  }, [event]);

  const handleConfirmNames = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);

    try {
      const saved = await confirmOrganizerEvent({
        details,
        rawNames,
      });
      setEvent(saved);
      setDetails(saved.details);
      setRawNames(saved.participants.map((p) => p.name).join('\n'));
      setIsEditing(false);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : 'Erro ao confirmar os nomes.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartDraw = async () => {
    setErrorMessage(null);
    setSubmitting(true);

    try {
      const drawn = await drawOrganizerEvent();
      setEvent(drawn);
      setIsEditing(false);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : 'Erro ao realizar o sorteio.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      const input = document.createElement('input');
      input.value = shareUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleConfirmReset = async () => {
    setSubmitting(true);
    setErrorMessage(null);
    try {
      await resetOrganizerEvent();
      setEvent(null);
      setDetails(EMPTY_DETAILS);
      setRawNames('');
      setIsEditing(false);
      setShowResetModal(false);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Não foi possível resetar o sorteio.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const viewedCount = event?.participants.filter((p) => p.hasViewed).length ?? 0;
  const totalCount = event?.participants.length ?? 0;
  const progressPercent = totalCount > 0 ? Math.round((viewedCount / totalCount) * 100) : 0;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Cabeçalho */}
      <header className="mb-8 text-center">
        <div className="mx-auto mb-3 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#e55b47] to-[#e5a93b] text-white shadow-md shadow-[#e55b47]/20">
          <Gift className="h-7 w-7" />
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-[#2a211c] sm:text-4xl">
          Amigo Secreto
        </h1>
        <p className="mt-1.5 text-sm text-[#6e5d55] sm:text-base">
          Organize o sorteio em segundos e compartilhe um único link com o grupo.
        </p>

        {/* Indicador de etapas */}
        <nav aria-label="Etapas do sorteio" className="mt-6 flex items-center justify-center gap-2 sm:gap-3">
          {[
            { step: 1 as WizardStep, label: 'Participantes' },
            { step: 2 as WizardStep, label: 'Confirmar' },
            { step: 3 as WizardStep, label: 'Compartilhar' },
          ].map((item, idx) => {
            const isCurrent = activeStep === item.step;
            const isDone = activeStep > item.step;
            return (
              <div key={item.step} className="flex items-center gap-2 sm:gap-3">
                <div
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors sm:px-3.5 sm:text-sm ${
                    isCurrent
                      ? 'bg-[#e55b47] text-white shadow-sm'
                      : isDone
                        ? 'bg-[#e8f6ee] text-[#227046]'
                        : 'bg-[#f4e8da]/80 text-[#86746b]'
                  }`}
                >
                  {isDone ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <span>{item.step}</span>
                  )}
                  <span>{item.label}</span>
                </div>
                {idx < 2 && (
                  <span
                    className={`h-0.5 w-4 rounded-full sm:w-8 ${
                      activeStep > item.step ? 'bg-[#8fd0ac]' : 'bg-[#eadbcb]'
                    }`}
                  />
                )}
              </div>
            );
          })}
        </nav>
      </header>

      {errorMessage && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-2.5 rounded-2xl border border-[#f5c4bc] bg-[#fff1ef] px-4 py-3.5 text-sm text-[#9e2b1d] animate-fade-up"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#e55b47]" />
          <span>{errorMessage}</span>
        </div>
      )}

      {loadingInitial ? (
        <div className="rounded-3xl border border-[#efe2d3] bg-white/90 p-10 text-center shadow-sm">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-3 border-[#f4e8da] border-t-[#e55b47]" />
          <p className="mt-3 text-sm text-[#6e5d55]">Carregando painel do organizador...</p>
        </div>
      ) : activeStep === 1 ? (
        /* ETAPA 1: Cadastro */
        <form
          onSubmit={handleConfirmNames}
          className="space-y-6 rounded-3xl border border-[#efe2d3] bg-white/95 p-6 shadow-sm backdrop-blur-sm sm:p-8 animate-fade-up"
        >
          <div>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#2a211c]">
                Detalhes do evento
              </h2>
              <span className="rounded-full bg-[#faf2e8] px-2.5 py-0.5 text-xs font-medium text-[#8a6d48]">
                Opcional
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="event-title"
                  className="mb-1.5 block text-sm font-medium text-[#4a3d36]"
                >
                  Nome do evento
                </label>
                <input
                  id="event-title"
                  type="text"
                  maxLength={120}
                  value={details.title}
                  onChange={(e) => setDetails((d) => ({ ...d, title: e.target.value }))}
                  placeholder="Ex: Amigo Secreto da Família 2026"
                  className="w-full rounded-xl border border-[#e5d6c5] bg-[#fffdfa] px-3.5 py-2.5 text-sm text-[#2a211c] placeholder:text-[#a8968b] focus:border-[#e55b47] focus:outline-none focus:ring-2 focus:ring-[#e55b47]/20"
                />
              </div>

              <div>
                <label
                  htmlFor="event-date"
                  className="mb-1.5 block text-sm font-medium text-[#4a3d36]"
                >
                  Data da revelação
                </label>
                <input
                  id="event-date"
                  type="date"
                  value={details.revealDate}
                  onChange={(e) => setDetails((d) => ({ ...d, revealDate: e.target.value }))}
                  className="w-full rounded-xl border border-[#e5d6c5] bg-[#fffdfa] px-3.5 py-2.5 text-sm text-[#2a211c] focus:border-[#e55b47] focus:outline-none focus:ring-2 focus:ring-[#e55b47]/20"
                />
              </div>

              <div>
                <label
                  htmlFor="event-value"
                  className="mb-1.5 block text-sm font-medium text-[#4a3d36]"
                >
                  Valor sugerido do presente
                </label>
                <input
                  id="event-value"
                  type="text"
                  maxLength={80}
                  value={details.suggestedValue}
                  onChange={(e) =>
                    setDetails((d) => ({ ...d, suggestedValue: e.target.value }))
                  }
                  placeholder="Ex: R$ 50 a R$ 80"
                  className="w-full rounded-xl border border-[#e5d6c5] bg-[#fffdfa] px-3.5 py-2.5 text-sm text-[#2a211c] placeholder:text-[#a8968b] focus:border-[#e55b47] focus:outline-none focus:ring-2 focus:ring-[#e55b47]/20"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="event-notes"
                  className="mb-1.5 block text-sm font-medium text-[#4a3d36]"
                >
                  Observações para os participantes
                </label>
                <textarea
                  id="event-notes"
                  rows={2}
                  maxLength={1000}
                  value={details.notes}
                  onChange={(e) => setDetails((d) => ({ ...d, notes: e.target.value }))}
                  placeholder="Ex: Levar o presente embrulhado sem nome e com uma dica divertida!"
                  className="w-full resize-y rounded-xl border border-[#e5d6c5] bg-[#fffdfa] px-3.5 py-2.5 text-sm text-[#2a211c] placeholder:text-[#a8968b] focus:border-[#e55b47] focus:outline-none focus:ring-2 focus:ring-[#e55b47]/20"
                />
              </div>
            </div>
          </div>

          <hr className="border-[#f2e6d9]" />

          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <label
                htmlFor="participants-input"
                className="text-lg font-bold text-[#2a211c]"
              >
                Participantes
              </label>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                  preview.names.length >= 2 && preview.duplicates.length === 0
                    ? 'bg-[#e8f6ee] text-[#227046]'
                    : 'bg-[#faf2e8] text-[#7a6458]'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                {preview.names.length}{' '}
                {preview.names.length === 1 ? 'participante' : 'participantes'}
              </span>
            </div>
            <p className="mb-3 text-sm text-[#6e5d55]">
              Digite um nome por linha. Linhas em branco serão ignoradas automaticamente.
            </p>

            <textarea
              id="participants-input"
              rows={8}
              value={rawNames}
              onChange={(e) => {
                setRawNames(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder={'Ana Silva\nBruno Costa\nCarla Mendes\nDiego Souza'}
              className="w-full resize-y rounded-2xl border border-[#e5d6c5] bg-[#fffdfa] p-4 font-sans text-base leading-relaxed text-[#2a211c] placeholder:text-[#b2a197] focus:border-[#e55b47] focus:outline-none focus:ring-2 focus:ring-[#e55b47]/20"
            />

            {preview.duplicates.length > 0 && (
              <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-[#f5c4bc] bg-[#fff3f1] px-3.5 py-2.5 text-xs font-medium text-[#a32e20]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Nomes repetidos: <strong>{preview.duplicates.join(', ')}</strong>. Adicione
                  sobrenome ou apelido para diferenciá-los.
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:items-center sm:justify-end">
            {event?.status === 'confirmed' && isEditing && (
              <button
                type="button"
                onClick={() => {
                  setDetails(event.details);
                  setRawNames(event.participants.map((p) => p.name).join('\n'));
                  setIsEditing(false);
                  setErrorMessage(null);
                }}
                className="rounded-xl border border-[#e5d6c5] bg-white px-5 py-3 text-sm font-semibold text-[#5b4c43] transition-colors hover:bg-[#faf4ec]"
              >
                Cancelar edição
              </button>
            )}
            <button
              type="submit"
              disabled={
                submitting || preview.names.length < 2 || preview.duplicates.length > 0
              }
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#e55b47] px-6 py-3.5 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#cc4633] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Check className="h-4 w-4" />
              {submitting ? 'Confirmando...' : 'Confirmar nomes'}
            </button>
          </div>
        </form>
      ) : activeStep === 2 && event ? (
        /* ETAPA 2: Confirmação pré-sorteio */
        <div className="space-y-6 animate-fade-up">
          {(event.details.title ||
            event.details.revealDate ||
            event.details.suggestedValue ||
            event.details.notes) && <EventDetailsBanner details={event.details} />}

          <section className="rounded-3xl border border-[#efe2d3] bg-white/95 p-6 shadow-sm backdrop-blur-sm sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-[#2a211c]">
                  Nomes confirmados ({event.participants.length})
                </h2>
                <p className="mt-0.5 text-sm text-[#6e5d55]">
                  Revise a lista abaixo antes de iniciar o sorteio.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsEditing(true);
                  setErrorMessage(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#e5d6c5] bg-[#fffdfa] px-3.5 py-2 text-xs font-semibold text-[#5b4c43] transition-colors hover:bg-[#faf2e8]"
              >
                <Pencil className="h-3.5 w-3.5" />
                Editar lista
              </button>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              {event.participants.map((p) => (
                <span
                  key={p.id}
                  className="inline-flex items-center rounded-full border border-[#efe2d3] bg-[#fff9f2] px-3.5 py-1.5 text-sm font-medium text-[#3b2f28]"
                >
                  {p.name}
                </span>
              ))}
            </div>

            <div className="mt-6 flex items-start gap-2.5 rounded-2xl bg-[#fff8eb] px-4 py-3 text-xs leading-relaxed text-[#7c5819] sm:text-sm">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#d89624]" />
              <p>
                No sorteio, <strong>ninguém tira a si mesmo</strong> e sorteios mútuos entre
                duas pessoas são permitidos. Após sortear, você receberá um link único para
                enviar ao grupo.
              </p>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => {
                  setIsEditing(true);
                  setErrorMessage(null);
                }}
                className="rounded-xl border border-[#e5d6c5] bg-white px-5 py-3.5 text-sm font-semibold text-[#5b4c43] transition-colors hover:bg-[#faf4ec]"
              >
                Voltar e editar
              </button>
              <button
                type="button"
                onClick={handleStartDraw}
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#e55b47] to-[#e0773b] px-7 py-3.5 text-base font-bold text-white shadow-md shadow-[#e55b47]/20 transition-all hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Sparkles className="h-5 w-5" />
                {submitting ? 'Sorteando...' : 'Iniciar sorteio'}
              </button>
            </div>
          </section>
        </div>
      ) : event ? (
        /* ETAPA 3: Sorteio realizado */
        <div className="space-y-6 animate-fade-up">
          {/* Card do link compartilhável */}
          <section className="rounded-3xl border border-[#f2d4c8] bg-gradient-to-br from-white via-[#fffaf5] to-[#fff2eb] p-6 shadow-sm sm:p-8">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#e8f6ee] text-[#227046]">
                <CheckCircle2 className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-xl font-extrabold text-[#2a211c]">
                  Sorteio realizado!
                </h2>
                <p className="text-sm text-[#6e5d55]">
                  Compartilhe o link abaixo no grupo para cada pessoa descobrir seu amigo secreto.
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
              <input
                type="text"
                readOnly
                value={shareUrl}
                aria-label="Link para compartilhar com os participantes"
                onFocus={(e) => e.currentTarget.select()}
                className="flex-1 rounded-xl border border-[#e6d5c3] bg-white px-4 py-3 font-mono text-xs text-[#3b2f28] focus:border-[#e55b47] focus:outline-none sm:text-sm"
              />
              <button
                type="button"
                onClick={handleCopyLink}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white transition-all ${
                  copied
                    ? 'bg-[#2e8b57]'
                    : 'bg-[#e55b47] hover:bg-[#cc4633]'
                }`}
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Link copiado!' : 'Copiar link'}
              </button>
            </div>

            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#7b675d]">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-[#b88635]" />
                Os pares ficam protegidos no servidor — ninguém vê quem tirou quem.
              </span>
              <a
                href={`/sorteio/${event.code}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#e55b47] hover:underline"
              >
                Abrir página do sorteio
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </section>

          {(event.details.title ||
            event.details.revealDate ||
            event.details.suggestedValue ||
            event.details.notes) && <EventDetailsBanner details={event.details} compact />}

          {/* Acompanhamento de quem já consultou */}
          <section className="rounded-3xl border border-[#efe2d3] bg-white/95 p-6 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-[#2a211c]">
                  Acompanhamento dos participantes
                </h3>
                <p className="text-sm text-[#6e5d55]">
                  <strong>{viewedCount}</strong> de <strong>{totalCount}</strong> já
                  consultaram o resultado
                </p>
              </div>

              <button
                type="button"
                onClick={() => void loadEvent(true)}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#e5d6c5] bg-[#fffdfa] px-3.5 py-2 text-xs font-semibold text-[#5b4c43] transition-colors hover:bg-[#faf2e8] disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                Atualizar
              </button>
            </div>

            {/* Barra de progresso */}
            <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-[#f4e8da]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#e55b47] to-[#e5a93b] transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <ul className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {event.participants.map((participant) => (
                <li
                  key={participant.id}
                  className="flex items-center justify-between rounded-2xl border border-[#f1e5d8] bg-[#fffdfa] px-4 py-3"
                >
                  <span className="truncate pr-2 text-sm font-semibold text-[#2a211c]">
                    {participant.name}
                  </span>
                  {participant.hasViewed ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#e8f6ee] px-2.5 py-1 text-xs font-semibold text-[#227046]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Já viu
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#faf2e8] px-2.5 py-1 text-xs font-medium text-[#8a6d48]">
                      <Clock className="h-3.5 w-3.5" />
                      Aguardando
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>

          {/* Ação de reset */}
          <div className="flex justify-center pt-2">
            <button
              type="button"
              onClick={() => setShowResetModal(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#e7d4c8] bg-white/80 px-5 py-2.5 text-sm font-semibold text-[#7b5348] transition-colors hover:border-[#e55b47]/40 hover:bg-[#fff2ef] hover:text-[#b53726]"
            >
              <RotateCcw className="h-4 w-4" />
              Criar novo sorteio / Resetar
            </button>
          </div>
        </div>
      ) : null}

      {/* Modal de confirmação de reset */}
      {showResetModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2a211c]/45 p-4 backdrop-blur-xs"
          onClick={() => !submitting && setShowResetModal(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-[#efe2d3] bg-white p-6 shadow-xl animate-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#fff1ef] text-[#e55b47]">
              <RotateCcw className="h-5 w-5" />
            </div>
            <h3 id="reset-modal-title" className="text-lg font-bold text-[#2a211c]">
              Criar um novo sorteio?
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#6e5d55]">
              O sorteio atual será apagado permanentemente e o link compartilhado deixará de
              funcionar para os participantes.
            </p>
            <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowResetModal(false)}
                className="rounded-xl border border-[#e5d6c5] bg-white px-4 py-2.5 text-sm font-semibold text-[#5b4c43] hover:bg-[#faf4ec]"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmReset}
                className="rounded-xl bg-[#e55b47] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#cc4633] disabled:opacity-60"
              >
                {submitting ? 'Resetando...' : 'Sim, resetar e criar novo'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
