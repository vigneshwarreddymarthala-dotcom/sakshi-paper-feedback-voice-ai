import { useState } from 'react';
import {
  Clock,
  Calendar,
  MapPin,
  MessageSquareText,
  ChevronDown,
  ChevronUp,
  Volume2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  HelpCircle,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { DisplayLang, PaperFeedbackCard } from '../types';
import { formatDuration } from '../utils/audio';

interface FeedbackCardProps {
  card: PaperFeedbackCard;
  displayLang: DisplayLang;
  defaultExpanded?: boolean;
  onDelete?: (id: string) => void;
  highlightNew?: boolean;
}

export function FeedbackCard({
  card,
  displayLang,
  defaultExpanded = false,
  onDelete,
  highlightNew = false,
}: FeedbackCardProps) {
  const [qaOpen, setQaOpen] = useState(defaultExpanded);

  const startedDate = new Date(card.startedAt || card.createdAt);
  const dateStr = startedDate.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const timeStr = startedDate.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const deliveryBadge =
    card.deliveryStatus === 'Received'
      ? {
          bg: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
          icon: CheckCircle2,
          label: 'Paper Received · అందింది',
        }
      : card.deliveryStatus === 'Not Received'
        ? {
            bg: 'bg-rose-50 text-rose-700 ring-rose-200',
            icon: XCircle,
            label: 'Not Received · రాలేదు',
          }
        : card.deliveryStatus === 'Delayed'
          ? {
              bg: 'bg-amber-50 text-amber-800 ring-amber-200',
              icon: AlertTriangle,
              label: 'Delayed · ఆలస్యం',
            }
          : {
              bg: 'bg-slate-100 text-slate-700 ring-slate-200',
              icon: HelpCircle,
              label: 'Status Unclear',
            };

  const DeliveryIcon = deliveryBadge.icon;

  const topBarColor =
    card.deliveryStatus === 'Received'
      ? 'bg-emerald-500'
      : card.deliveryStatus === 'Not Received'
        ? 'bg-rose-600'
        : card.deliveryStatus === 'Delayed'
          ? 'bg-amber-500'
          : 'bg-slate-400';

  const initials = (card.profile.name || 'S').trim().slice(0, 2).toUpperCase();
  const fullLoc = [
    card.profile.village,
    card.profile.mandal,
    card.profile.district,
    card.profile.state,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <article
      className={`overflow-hidden rounded-2xl border bg-white shadow-xs transition-all ${
        highlightNew
          ? 'border-emerald-300 ring-2 ring-emerald-500/20'
          : 'border-slate-200/90 hover:border-slate-300'
      }`}
    >
      <div className={`h-1.5 w-full ${topBarColor}`} />

      <div className="p-4 sm:p-5">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-sm font-bold text-white shadow-xs">
              {initials}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-local text-base font-bold text-slate-900 sm:text-lg">
                  {card.profile.name}
                </h3>
                {highlightNew && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                    New
                  </span>
                )}
              </div>
              <div className="mt-0.5 flex items-start gap-1 text-xs text-slate-500">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
                <span>{fullLoc}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600 ring-1 ring-slate-200/70">
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3 w-3 text-slate-400" />
                {dateStr}
              </span>
              <span className="text-slate-300">·</span>
              <span>{timeStr}</span>
              <span className="text-slate-300">·</span>
              <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                <Clock className="h-3 w-3 text-emerald-600" />
                {formatDuration(card.durationSec)}
              </span>
            </div>

            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(card.id)}
                title="Delete feedback card"
                className="rounded-xl p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Status Pills */}
        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          <span
            className={`font-local inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ring-1 ${deliveryBadge.bg}`}
          >
            <DeliveryIcon className="h-3.5 w-3.5" />
            {deliveryBadge.label}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
            Sentiment: {card.sentiment}
          </span>
        </div>

        {/* Summary */}
        <div className="mt-3.5 rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
          <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <Sparkles className="h-3.5 w-3.5 text-rose-600" />
            Call Summary
          </div>
          {(displayLang === 'both' || displayLang === 'local') && (
            <p className="font-local text-sm leading-relaxed font-medium text-slate-800">
              {card.summaryLocal}
            </p>
          )}
          {(displayLang === 'both' || displayLang === 'english') &&
            card.summaryEnglish !== card.summaryLocal && (
              <p
                className={`text-sm leading-relaxed text-slate-600 ${
                  displayLang === 'both'
                    ? 'mt-1.5 border-t border-slate-200/70 pt-1.5'
                    : ''
                }`}
              >
                {card.summaryEnglish}
              </p>
            )}
          {displayLang === 'english' && card.summaryEnglish === card.summaryLocal && (
            <p className="text-sm leading-relaxed text-slate-700">
              {card.summaryEnglish}
            </p>
          )}

          {card.keyTopics && card.keyTopics.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {card.keyTopics.map((topic) => (
                <span
                  key={topic}
                  className="rounded-lg bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200"
                >
                  #{topic}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Q & A Button */}
        <div className="mt-3.5 flex flex-col gap-2 border-t border-slate-100 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs text-slate-500">
            {card.qaItems.length} questions ·{' '}
            {card.qaItems.filter((q) => q.hasAudio).length} voice recordings
          </span>

          <button
            type="button"
            onClick={() => setQaOpen((prev) => !prev)}
            className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-all active:scale-98 sm:w-auto sm:py-2 ${
              qaOpen
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-rose-600 text-white shadow-xs hover:bg-rose-700'
            }`}
          >
            <MessageSquareText className="h-4 w-4" />
            <span>Q &amp; A ({card.qaItems.length})</span>
            {qaOpen ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Expandable Q & A Section */}
        {qaOpen && (
          <div className="mt-4 space-y-3 border-t border-slate-200/80 pt-4">
            {card.qaItems.map((item, idx) => (
              <div
                key={`${card.id}-qa-${idx}`}
                className="rounded-xl border border-slate-200/80 bg-white p-3.5"
              >
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-xs font-bold text-rose-700 ring-1 ring-rose-200/70">
                    Q{idx + 1}
                  </span>
                  <div className="flex-1">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-rose-600">
                      {item.labelEnglish}
                    </span>
                    <p className="font-local mt-0.5 text-sm font-semibold text-slate-800">
                      {displayLang === 'english'
                        ? item.questionEnglish
                        : item.questionSpoken}
                    </p>
                  </div>
                </div>

                <div className="mt-2.5 ml-8 rounded-xl bg-emerald-50/60 p-3 ring-1 ring-emerald-200/60">
                  <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    Reader Answer
                  </div>
                  {(displayLang === 'both' || displayLang === 'local') && (
                    <p className="font-local text-sm font-medium text-slate-900">
                      {item.answerLocal}
                    </p>
                  )}
                  {(displayLang === 'both' || displayLang === 'english') &&
                    item.answerEnglish !== item.answerLocal && (
                      <p className="mt-1 text-xs text-slate-600">
                        {item.answerEnglish}
                      </p>
                    )}

                  {item.hasAudio && item.audioUrl && (
                    <div className="mt-2.5 flex flex-col gap-1.5 border-t border-emerald-200/60 pt-2.5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>Voice ({formatDuration(item.audioDurationSec)})</span>
                      </div>
                      <audio
                        controls
                        playsInline
                        preload="metadata"
                        src={item.audioUrl}
                        className="h-9 w-full max-w-xs"
                      />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
