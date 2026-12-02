import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  EyeOff,
  Gift,
  MailOpen,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type {
  PublicEventResponse,
  PublicParticipant,
  RevealResponse,
} from '../../shared/types';
import { ApiError, getPublicEvent, revealParticipant } from '../lib/api';
import { EventDetailsBanner } from './EventDetailsBanner';

const CONFETTI_PIECES = [
  { left: '8%', delay: '0s', color: '#e55b47' },
  { left: '18%', delay: '0.15s', color: '#e5a93b' },
  { left: '29%', delay: '0.05s', color: '#f28b66' },
  { left: '41%', delay: '0.22s', color: '#e55b47' },
  { left: '53%', delay: '0.1s', color: '#f3c65f' },
  { left: '66%', delay: '0.18s', color: '#2e8b57' },
  { left: '78%', delay: '0.08s', color: '#e55b47' },
  { left: '89%', delay: '0.25s', color: '#e5a93b' },
];

export function ParticipantPage() {
  const { code = '' } = useParams();

  const [event, setEvent] = useState<PublicEventResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState<string | null>(null);

  const [selected, setSelected] = useState<PublicParticipant | null>(null);
  const [revealing, setRevealing] = useState(false);
  const [revealError, setRevealError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<RevealResponse | null>(null);

  const confirmCardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFoundError(null);
    setSelected(null);
    setRevealed(null);

    getPublicEvent(code)
      .then((data) => {
        if (!cancelled) {
          setEvent(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setNotFoundError(
            err instanceof ApiError || err instanceof Error
              ? err.message
              : 'Sorteio não encontrado.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [code]);

  const handleSelectParticipant = (participant: PublicParticipant) => {
    setSelected(participant);
    setRevealError(null);
    window.setTimeout(() => {
      confirmCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 50);
  };

  const handleConfirmReveal = async () => {
    if (!selected || !event) return;
    setRevealing(true);
    setRevealError(null);

    try {
      const result = await revealParticipant(event.code, selected.id);
      setRevealed(result);
    } catch (err) {
      setRevealError(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : 'Não foi possível revelar seu amigo secreto.'
      );
    } finally {
      setRevealing(false);
    }
  };

  const handleHideResult = () => {
    setRevealed(null);
    setSelected(null);
    setRevealError(null);
  };

  if (loading) {
    return (
      <div className="mx-auto flex min-h-screen max-w-2xl items-center justify-center px-4">
        <div className="w-full rounded-3xl border border-[#efe2d3] bg-white/90 p-10 text-center shadow-sm">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-3 border-[#f4e8da] border-t-[#e55b47]" />
          <p className="mt-3 text-sm text-[#6e5d55]">Carregando sorteio...</p>
        </div>
      </div>
    );
  }

  if (notFoundError || !event) {
    return (
      <div className="mx-auto flex min-h-screen max-w-xl items-center justify-center px-4 py-12">
        <div className="w-full rounded-3xl border border-[#efe2d3] bg-white/95 p-8 text-center shadow-sm animate-fade-up">
          <div className="mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#fff1ef] text-[#e55b47]">
            <AlertCircle className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#2a211c]">
            Sorteio não encontrado
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#6e5d55]">
            {notFoundError ??
              'Este link pode estar incorreto ou o organizador já iniciou um novo sorteio.'}
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-[#e55b47] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#cc4633]"
          >
            Ir para a página inicial
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="space-y-6">
        <EventDetailsBanner details={event.details} />

        {revealed ? (
          /* TELA DE REVELAÇÃO */
          <section className="relative overflow-hidden rounded-3xl border border-[#f2d4c8] bg-white p-6 text-center shadow-md sm:p-10 animate-envelope-pop">
            {/* Confetes festivos sutis */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-32">
              {CONFETTI_PIECES.map((piece, idx) => (
                <span
                  key={idx}
                  className="confetti-piece absolute top-2 h-2.5 w-2.5 rounded-sm"
                  style={{
                    left: piece.left,
                    animationDelay: piece.delay,
                    backgroundColor: piece.color,
                  }}
                />
              ))}
            </div>

            <div className="relative z-10">
              <div className="mx-auto mb-4 inline-flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-[#e55b47] to-[#e5a93b] text-white shadow-lg shadow-[#e55b47]/25">
                <MailOpen className="h-8 w-8" />
              </div>

              <p className="text-sm font-semibold text-[#7a6458] sm:text-base">
                Olá, <span className="text-[#2a211c]">{revealed.participantName}</span>!
              </p>
              <p className="mt-1 text-xs font-semibold tracking-wider text-[#c57d1e] uppercase">
                Seu amigo secreto é
              </p>

              <div className="mx-auto mt-4 max-w-md rounded-3xl border-2 border-[#f3d49b] bg-gradient-to-b from-[#fffbf2] to-[#fff2dc] px-6 py-8 shadow-inner">
                <div className="flex items-center justify-center gap-2 text-[#e55b47]">
                  <Sparkles className="h-5 w-5" />
                  <Gift className="h-5 w-5 text-[#d99522]" />
                  <Sparkles className="h-5 w-5" />
                </div>
                <p className="mt-3 break-words font-display text-3xl font-extrabold tracking-tight text-[#2a211c] sm:text-4xl">
                  {revealed.secretFriendName}
                </p>
              </div>

              <p className="mx-auto mt-5 max-w-md text-xs text-[#7b675d] sm:text-sm">
                Guarde bem o segredo! Quando terminar, clique em ocultar para ninguém ver sua
                tela.
              </p>

              <div className="mt-6">
                <button
                  type="button"
                  onClick={handleHideResult}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#e5d6c5] bg-[#fffdfa] px-6 py-3 text-sm font-bold text-[#4a3d36] transition-colors hover:bg-[#faf2e8]"
                >
                  <EyeOff className="h-4 w-4" />
                  Ocultar resultado
                </button>
              </div>
            </div>
          </section>
        ) : (
          /* TELA DE SELEÇÃO + CONFIRMAÇÃO DUPLA */
          <section className="rounded-3xl border border-[#efe2d3] bg-white/95 p-6 shadow-sm backdrop-blur-sm sm:p-8 animate-fade-up">
            <div className="text-center">
              <h2 className="text-2xl font-extrabold tracking-tight text-[#2a211c] sm:text-3xl">
                Clique no SEU nome
              </h2>
              <p className="mt-1.5 text-sm text-[#6e5d55]">
                Selecione seu nome abaixo e confirme para revelar seu amigo secreto.
              </p>
            </div>

            {revealError && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2 rounded-2xl border border-[#f5c4bc] bg-[#fff1ef] px-4 py-3 text-sm text-[#9e2b1d]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{revealError}</span>
              </div>
            )}

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
              {event.participants.map((participant) => {
                const isSelected = selected?.id === participant.id;
                return (
                  <button
                    key={participant.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectParticipant(participant)}
                    className={`group flex items-center justify-between gap-2 rounded-2xl border-2 px-4 py-4 text-left text-base font-bold transition-all ${
                      isSelected
                        ? 'border-[#e55b47] bg-[#fff3f0] text-[#b53726] shadow-sm ring-2 ring-[#e55b47]/15'
                        : 'border-[#efe2d3] bg-[#fffdfa] text-[#2a211c] hover:border-[#e5a93b] hover:bg-[#fffaf0]'
                    }`}
                  >
                    <span className="truncate">{participant.name}</span>
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        isSelected
                          ? 'border-[#e55b47] bg-[#e55b47] text-white'
                          : 'border-[#dfd0bf] bg-white text-transparent group-hover:border-[#e5a93b]'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Painel de Confirmação Dupla */}
            {selected && (
              <div
                ref={confirmCardRef}
                className="mt-7 rounded-2xl border-2 border-[#f2c6bc] bg-gradient-to-br from-[#fff7f4] to-[#fffaf0] p-5 shadow-sm sm:p-6 animate-fade-up"
              >
                <div className="flex items-start gap-3">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ffe6e0] text-[#e55b47]">
                    <ShieldAlert className="h-5 w-5" />
                  </span>
                  <div className="flex-1">
                    <h3 className="text-base font-extrabold text-[#2a211c] sm:text-lg">
                      Você realmente é <span className="text-[#cc4633]">{selected.name}</span>?
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#6e5d55] sm:text-sm">
                      Apenas a própria pessoa deve consultar este resultado. Certifique-se de
                      que ninguém está olhando sua tela antes de confirmar.
                    </p>
                  </div>
                </div>

                <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    disabled={revealing}
                    onClick={() => setSelected(null)}
                    className="rounded-xl border border-[#e5d6c5] bg-white px-4 py-3 text-sm font-semibold text-[#5b4c43] transition-colors hover:bg-[#faf4ec]"
                  >
                    Trocar nome
                  </button>
                  <button
                    type="button"
                    disabled={revealing}
                    onClick={handleConfirmReveal}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#e55b47] to-[#e0773b] px-6 py-3 text-sm font-bold text-white shadow-sm transition-all hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Sparkles className="h-4 w-4" />
                    {revealing ? 'Revelando...' : 'Confirmar e revelar'}
                  </button>
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
