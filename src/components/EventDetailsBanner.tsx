import { Calendar, Gift, MessageSquareText } from 'lucide-react';
import type { EventDetails } from '../../shared/types';
import { formatRevealDate } from '../lib/format';

interface EventDetailsBannerProps {
  details: EventDetails;
  compact?: boolean;
}

export function EventDetailsBanner({ details, compact = false }: EventDetailsBannerProps) {
  const title = details.title.trim() || 'Amigo Secreto';
  const formattedDate = formatRevealDate(details.revealDate);
  const suggestedValue = details.suggestedValue.trim();
  const notes = details.notes.trim();
  const hasMeta = Boolean(formattedDate || suggestedValue || notes);

  if (compact && !hasMeta) {
    return null;
  }

  return (
    <div
      className={
        compact
          ? 'rounded-2xl border border-[#efe2d3] bg-[#fffaf2] p-4 text-left'
          : 'rounded-3xl border border-[#efe2d3] bg-white/90 p-6 shadow-sm backdrop-blur-sm'
      }
    >
      {!compact && (
        <div className="mb-3 flex items-center justify-center gap-2.5 text-center">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#fff0eb] text-[#e55b47]">
            <Gift className="h-5 w-5" />
          </span>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#2a211c] sm:text-3xl">
            {title}
          </h1>
        </div>
      )}

      {(formattedDate || suggestedValue) && (
        <div
          className={`flex flex-wrap items-center gap-2.5 ${
            compact ? 'justify-start' : 'justify-center'
          }`}
        >
          {formattedDate && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#f2dfc4] bg-[#fff8ea] px-3.5 py-1.5 text-xs font-medium text-[#7d5616] sm:text-sm">
              <Calendar className="h-4 w-4 text-[#d69524]" />
              Revelação: {formattedDate}
            </span>
          )}
          {suggestedValue && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#f8d7d1] bg-[#fff3f0] px-3.5 py-1.5 text-xs font-medium text-[#a43828] sm:text-sm">
              <Gift className="h-4 w-4 text-[#e55b47]" />
              Valor sugerido: {suggestedValue}
            </span>
          )}
        </div>
      )}

      {notes && (
        <div
          className={`mt-3.5 flex items-start gap-2.5 rounded-2xl bg-[#faf4ec] px-4 py-3 text-sm text-[#564840] ${
            compact ? '' : 'mx-auto max-w-xl text-left'
          }`}
        >
          <MessageSquareText className="mt-0.5 h-4 w-4 shrink-0 text-[#b88635]" />
          <p className="whitespace-pre-line leading-relaxed">{notes}</p>
        </div>
      )}
    </div>
  );
}
