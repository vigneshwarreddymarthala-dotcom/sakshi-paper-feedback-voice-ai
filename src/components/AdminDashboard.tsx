import { useMemo, useState } from 'react';
import {
  Search,
  PhoneCall,
  MapPin,
  Inbox,
  X,
  ListChecks,
  LayoutGrid,
  SlidersHorizontal,
  Download,
  Share2,
  CheckCircle2,
  XCircle,
  Users,
  Sparkles,
} from 'lucide-react';
import type {
  DeliveryStatus,
  DisplayLang,
  LocationEntry,
  PaperFeedbackCard,
  QuestionTemplate,
} from '../types';
import { FeedbackCard } from './FeedbackCard';
import { AdminQuestionsEditor } from './AdminQuestionsEditor';
import { AdminLocationsManager } from './AdminLocationsManager';

interface AdminDashboardProps {
  cards: PaperFeedbackCard[];
  loading: boolean;
  displayLang: DisplayLang;
  onDisplayLangChange: (lang: DisplayLang) => void;
  adminToken: string;
  locations: LocationEntry[];
  adminSubTab: 'feedback' | 'locations' | 'questions';
  onAdminSubTabChange: (sub: 'feedback' | 'locations' | 'questions') => void;
  questionTemplates: QuestionTemplate[];
  onTemplatesSaved: (templates: QuestionTemplate[]) => void;
  onLocationsSaved: (locations: LocationEntry[]) => void;
  onDeleteCard: (id: string) => void;
  onCopyCustomerLink: (params?: {
    state?: string;
    district?: string;
    mandal?: string;
  }) => void;
}

function escapeCsvCell(val: string | number | undefined): string {
  return `"${String(val ?? '').replace(/"/g, '""')}"`;
}

export function AdminDashboard({
  cards,
  loading,
  displayLang,
  onDisplayLangChange,
  adminToken,
  locations,
  adminSubTab,
  onAdminSubTabChange,
  questionTemplates,
  onTemplatesSaved,
  onLocationsSaved,
  onDeleteCard,
  onCopyCustomerLink,
}: AdminDashboardProps) {
  const [selState, setSelState] = useState('ALL');
  const [selDistrict, setSelDistrict] = useState('ALL');
  const [selMandal, setSelMandal] = useState('ALL');
  const [selVillage, setSelVillage] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | DeliveryStatus>('ALL');
  const [showSearch, setShowSearch] = useState(false);
  const [search, setSearch] = useState('');

  const states = useMemo(() => {
    const s = new Set<string>();
    locations.forEach((l) => s.add(l.state));
    cards.forEach((c) => c.profile.state && s.add(c.profile.state));
    return Array.from(s);
  }, [locations, cards]);

  const districts = useMemo(() => {
    const s = new Set<string>();
    locations
      .filter((l) => selState === 'ALL' || l.state === selState)
      .forEach((l) => s.add(l.district));
    cards
      .filter((c) => selState === 'ALL' || c.profile.state === selState)
      .forEach((c) => c.profile.district && s.add(c.profile.district));
    return Array.from(s);
  }, [locations, cards, selState]);

  const mandals = useMemo(() => {
    const s = new Set<string>();
    locations
      .filter(
        (l) =>
          (selState === 'ALL' || l.state === selState) &&
          (selDistrict === 'ALL' || l.district === selDistrict)
      )
      .forEach((l) => s.add(l.mandal));
    cards
      .filter(
        (c) =>
          (selState === 'ALL' || c.profile.state === selState) &&
          (selDistrict === 'ALL' || c.profile.district === selDistrict)
      )
      .forEach((c) => c.profile.mandal && s.add(c.profile.mandal));
    return Array.from(s);
  }, [locations, cards, selState, selDistrict]);

  const villages = useMemo(() => {
    const s = new Set<string>();
    locations
      .filter(
        (l) =>
          (selState === 'ALL' || l.state === selState) &&
          (selDistrict === 'ALL' || l.district === selDistrict) &&
          (selMandal === 'ALL' || l.mandal === selMandal)
      )
      .forEach((l) => s.add(l.village));
    cards
      .filter(
        (c) =>
          (selState === 'ALL' || c.profile.state === selState) &&
          (selDistrict === 'ALL' || c.profile.district === selDistrict) &&
          (selMandal === 'ALL' || c.profile.mandal === selMandal)
      )
      .forEach((c) => c.profile.village && s.add(c.profile.village));
    return Array.from(s);
  }, [locations, cards, selState, selDistrict, selMandal]);

  const filteredCards = useMemo(() => {
    return cards.filter((c) => {
      if (selState !== 'ALL' && c.profile.state !== selState) return false;
      if (selDistrict !== 'ALL' && c.profile.district !== selDistrict) return false;
      if (selMandal !== 'ALL' && c.profile.mandal !== selMandal) return false;
      if (selVillage !== 'ALL' && c.profile.village !== selVillage) return false;
      if (statusFilter !== 'ALL' && c.deliveryStatus !== statusFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        c.profile.name.toLowerCase().includes(q) ||
        c.profile.village.toLowerCase().includes(q) ||
        c.profile.mandal.toLowerCase().includes(q) ||
        c.profile.district.toLowerCase().includes(q) ||
        c.summaryEnglish.toLowerCase().includes(q) ||
        c.summaryLocal.toLowerCase().includes(q)
      );
    });
  }, [cards, selState, selDistrict, selMandal, selVillage, statusFilter, search]);

  const stats = useMemo(() => {
    const total = filteredCards.length;
    const received = filteredCards.filter((c) => c.deliveryStatus === 'Received').length;
    const missing = filteredCards.filter((c) => c.deliveryStatus === 'Not Received').length;
    const delayed = filteredCards.filter((c) => c.deliveryStatus === 'Delayed').length;

    const topicCounts = new Map<string, number>();
    for (const c of filteredCards) {
      for (const t of c.keyTopics || []) {
        topicCounts.set(t, (topicCounts.get(t) || 0) + 1);
      }
    }
    const topTopics = Array.from(topicCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);

    return {
      total,
      received,
      missing,
      delayed,
      receivedPct: total ? Math.round((received / total) * 100) : 0,
      missingPct: total ? Math.round((missing / total) * 100) : 0,
      delayedPct: total ? Math.round((delayed / total) * 100) : 0,
      topTopics,
    };
  }, [filteredCards]);

  function handleExportCsv() {
    if (filteredCards.length === 0) return;
    const headers = [
      'Date',
      'Customer Name',
      'State',
      'District',
      'Mandal',
      'Village/City',
      'Language',
      'Duration (s)',
      'Delivery Status',
      'Sentiment',
      'Summary (English)',
      'Summary (Local)',
      'Q&A',
    ];
    const rows = filteredCards.map((c) => [
      new Date(c.startedAt || c.createdAt).toLocaleString('en-IN'),
      c.profile.name,
      c.profile.state,
      c.profile.district,
      c.profile.mandal,
      c.profile.village,
      c.profile.language,
      c.durationSec,
      c.deliveryStatus,
      c.sentiment,
      c.summaryEnglish,
      c.summaryLocal,
      c.qaItems
        .map((q, i) => `Q${i + 1}: ${q.answerEnglish} (${q.answerLocal})`)
        .join(' | '),
    ]);

    const csv =
      '\uFEFF' +
      [headers, ...rows]
        .map((r) => r.map((cell) => escapeCsvCell(cell)).join(','))
        .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sakshi-paper-feedback-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const hasGeoFilter =
    selState !== 'ALL' ||
    selDistrict !== 'ALL' ||
    selMandal !== 'ALL' ||
    selVillage !== 'ALL';

  return (
    <div className="space-y-4">
      {/* Top 3 Section Buttons (Always Visible on Mobile & Desktop) */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-2xs">
        <button
          type="button"
          onClick={() => onAdminSubTabChange('feedback')}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition sm:text-sm ${
            adminSubTab === 'feedback'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <LayoutGrid className="h-3.5 w-3.5" />
          <span>Feedback</span>
          <span
            className={`rounded-full px-1.5 py-0.2 text-[10px] font-extrabold ${
              adminSubTab === 'feedback'
                ? 'bg-rose-500 text-white'
                : 'bg-slate-200 text-slate-700'
            }`}
          >
            {cards.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onAdminSubTabChange('locations')}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition sm:text-sm ${
            adminSubTab === 'locations'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <MapPin className="h-3.5 w-3.5" />
          <span>Locations</span>
          <span
            className={`rounded-full px-1.5 py-0.2 text-[10px] font-extrabold ${
              adminSubTab === 'locations'
                ? 'bg-rose-500 text-white'
                : 'bg-slate-200 text-slate-700'
            }`}
          >
            {locations.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onAdminSubTabChange('questions')}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition sm:text-sm ${
            adminSubTab === 'questions'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <ListChecks className="h-3.5 w-3.5" />
          <span>Questions</span>
          <span
            className={`rounded-full px-1.5 py-0.2 text-[10px] font-extrabold ${
              adminSubTab === 'questions'
                ? 'bg-rose-500 text-white'
                : 'bg-slate-200 text-slate-700'
            }`}
          >
            {questionTemplates.length}
          </span>
        </button>
      </div>

      {adminSubTab === 'locations' ? (
        <AdminLocationsManager
          locations={locations}
          adminToken={adminToken}
          onLocationsSaved={onLocationsSaved}
        />
      ) : adminSubTab === 'questions' ? (
        <AdminQuestionsEditor
          templates={questionTemplates}
          adminToken={adminToken}
          onTemplatesSaved={onTemplatesSaved}
        />
      ) : (
        <>
          {/* Executive Sakshi Delivery Pulse Card */}
          <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-rose-950 p-4 text-white shadow-lg ring-1 ring-slate-800 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-rose-300">
                  Sakshi Circulation · India Server (Mumbai)
                </div>
                <div className="mt-0.5 text-sm font-bold text-white sm:text-base">
                  Morning Paper Delivery Pulse
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {hasGeoFilter && (
                  <button
                    type="button"
                    onClick={() =>
                      onCopyCustomerLink({
                        state: selState !== 'ALL' ? selState : undefined,
                        district: selDistrict !== 'ALL' ? selDistrict : undefined,
                        mandal: selMandal !== 'ALL' ? selMandal : undefined,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/20 px-2.5 py-1.5 text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-400/30"
                  >
                    <Share2 className="h-3 w-3" />
                    <span>Share Area Link</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={filteredCards.length === 0}
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1 rounded-xl bg-white/10 px-2.5 py-1.5 text-[11px] font-bold text-white ring-1 ring-white/15 hover:bg-white/20 disabled:opacity-40"
                >
                  <Download className="h-3 w-3" />
                  <span>Export CSV</span>
                </button>
              </div>
            </div>

            <div className="mt-3.5 grid grid-cols-3 gap-2 sm:gap-3">
              <div className="rounded-2xl bg-white/5 p-3 ring-1 ring-white/10">
                <div className="flex items-center justify-between text-[10px] font-semibold uppercase text-slate-400">
                  <span>Readers</span>
                  <Users className="h-3.5 w-3.5 text-sky-400" />
                </div>
                <div className="mt-1 text-xl font-extrabold text-white sm:text-2xl">
                  {stats.total}
                </div>
              </div>

              <div className="rounded-2xl bg-white/5 p-3 ring-1 ring-white/10">
                <div className="flex items-center justify-between text-[10px] font-semibold uppercase text-slate-400">
                  <span>Received</span>
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                </div>
                <div className="mt-1 text-xl font-extrabold text-emerald-400 sm:text-2xl">
                  {stats.receivedPct}%
                </div>
              </div>

              <div className="rounded-2xl bg-white/5 p-3 ring-1 ring-white/10">
                <div className="flex items-center justify-between text-[10px] font-semibold uppercase text-slate-400">
                  <span>Missed</span>
                  <XCircle className="h-3.5 w-3.5 text-rose-400" />
                </div>
                <div className="mt-1 text-xl font-extrabold text-rose-400 sm:text-2xl">
                  {stats.missing}
                </div>
              </div>
            </div>

            {stats.total > 0 && (
              <div className="mt-3.5">
                <div className="mb-1 flex items-center justify-between text-[10px] font-semibold text-slate-300">
                  <span className="text-emerald-400">Received {stats.receivedPct}%</span>
                  <span className="text-amber-300">Delayed {stats.delayedPct}%</span>
                  <span className="text-rose-400">Not Received {stats.missingPct}%</span>
                </div>
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/10">
                  {stats.receivedPct > 0 && (
                    <div
                      style={{ width: `${stats.receivedPct}%` }}
                      className="bg-emerald-400"
                    />
                  )}
                  {stats.delayedPct > 0 && (
                    <div
                      style={{ width: `${stats.delayedPct}%` }}
                      className="bg-amber-400"
                    />
                  )}
                  {stats.missingPct > 0 && (
                    <div
                      style={{ width: `${stats.missingPct}%` }}
                      className="bg-rose-500"
                    />
                  )}
                </div>
              </div>
            )}

            {stats.topTopics.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-3">
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  <Sparkles className="h-3 w-3 text-rose-400" />
                  Top Issues:
                </span>
                {stats.topTopics.map(([topic, count]) => (
                  <span
                    key={topic}
                    className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-slate-100"
                  >
                    #{topic} · {count}
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* 4-Level Location Hierarchy Filter: State -> District -> Mandal -> Village */}
          <section className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs sm:p-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <MapPin className="h-3 w-3 text-rose-600" />
                Location Filter (State → Village)
              </span>
              {(hasGeoFilter || statusFilter !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setSelState('ALL');
                    setSelDistrict('ALL');
                    setSelMandal('ALL');
                    setSelVillage('ALL');
                    setStatusFilter('ALL');
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600"
                >
                  <X className="h-3 w-3" />
                  Reset
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <select
                value={selState}
                onChange={(e) => {
                  setSelState(e.target.value);
                  setSelDistrict('ALL');
                  setSelMandal('ALL');
                  setSelVillage('ALL');
                }}
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-800 focus:border-rose-500 focus:outline-none"
              >
                <option value="ALL">All States ({states.length})</option>
                {states.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              <select
                value={selDistrict}
                onChange={(e) => {
                  setSelDistrict(e.target.value);
                  setSelMandal('ALL');
                  setSelVillage('ALL');
                }}
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-800 focus:border-rose-500 focus:outline-none"
              >
                <option value="ALL">All Districts ({districts.length})</option>
                {districts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              <select
                value={selMandal}
                onChange={(e) => {
                  setSelMandal(e.target.value);
                  setSelVillage('ALL');
                }}
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-800 focus:border-rose-500 focus:outline-none"
              >
                <option value="ALL">All Mandals ({mandals.length})</option>
                {mandals.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>

              <select
                value={selVillage}
                onChange={(e) => setSelVillage(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-800 focus:border-rose-500 focus:outline-none"
              >
                <option value="ALL">All Villages ({villages.length})</option>
                {villages.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            {/* Delivery Status Filter Pills */}
            <div className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-2.5">
              {(
                [
                  { id: 'ALL', label: 'All Calls' },
                  { id: 'Received', label: 'Received' },
                  { id: 'Not Received', label: 'Not Received' },
                  { id: 'Delayed', label: 'Delayed' },
                ] as Array<{ id: 'ALL' | DeliveryStatus; label: string }>
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    statusFilter === st.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            {/* Inline Language Toggle + Search */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
              <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-[11px] font-bold">
                {(
                  [
                    { id: 'local', label: 'Local' },
                    { id: 'both', label: 'Both' },
                    { id: 'english', label: 'EN' },
                  ] as Array<{ id: DisplayLang; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onDisplayLangChange(opt.id)}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      displayLang === opt.id
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-500'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowSearch((prev) => !prev)}
                className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-bold transition ${
                  showSearch || search
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                <SlidersHorizontal className="h-3 w-3" />
                <span>Search</span>
              </button>
            </div>

            {showSearch && (
              <div className="relative border-t border-slate-100 pt-2.5">
                <Search className="pointer-events-none absolute top-1/2 left-3 mt-1 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search reader name, village, or feedback..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-8 text-xs focus:border-rose-500 focus:bg-white focus:outline-none"
                />
              </div>
            )}
          </section>

          {/* Feedback List */}
          <div>
            {loading ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                Loading reader feedback...
              </div>
            ) : filteredCards.length === 0 ? (
              <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <Inbox className="h-5 w-5" />
                </div>
                <h3 className="mt-3 text-sm font-bold text-slate-900">
                  No Reader Feedback Yet
                </h3>
                <p className="mt-1 max-w-xs text-xs text-slate-500">
                  Share the Reader link so Sakshi subscribers can confirm delivery and share feedback.
                </p>
                <button
                  type="button"
                  onClick={() => onCopyCustomerLink()}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-rose-700"
                >
                  <PhoneCall className="h-3.5 w-3.5" />
                  Copy Reader Link
                </button>
              </div>
            ) : (
              <div className="space-y-3.5">
                {filteredCards.map((card) => (
                  <FeedbackCard
                    key={card.id}
                    card={card}
                    displayLang={displayLang}
                    onDelete={onDeleteCard}
                  />
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
