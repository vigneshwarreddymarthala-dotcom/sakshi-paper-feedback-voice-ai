import { useState } from 'react';
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Save,
  RotateCcw,
  CheckCircle2,
  Loader2,
  Edit3,
  ListChecks,
  Sparkles,
} from 'lucide-react';
import type { AppLanguageCode, QuestionTemplate } from '../types';

interface AdminQuestionsEditorProps {
  templates: QuestionTemplate[];
  adminToken: string;
  onTemplatesSaved: (next: QuestionTemplate[]) => void;
}

export function AdminQuestionsEditor({
  templates,
  adminToken,
  onTemplatesSaved,
}: AdminQuestionsEditorProps) {
  const [drafts, setDrafts] = useState<QuestionTemplate[]>(templates);
  const [section, setSection] = useState<'list' | 'add'>('list');
  const [previewLang, setPreviewLang] = useState<AppLanguageCode>('te-IN');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);

  const [newLabel, setNewLabel] = useState('');
  const [newEnglish, setNewEnglish] = useState('');
  const [newTelugu, setNewTelugu] = useState('');
  const [newHindi, setNewHindi] = useState('');

  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function persist(nextList: QuestionTemplate[], msg: string) {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/questions', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken,
        },
        body: JSON.stringify({ templates: nextList }),
      });
      if (!res.ok) throw new Error('Could not save questions');
      const data = await res.json();
      setDrafts(data.templates);
      onTemplatesSaved(data.templates);
      setToast(msg);
      setTimeout(() => setToast(null), 3200);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!newEnglish.trim() && !newTelugu.trim() && !newHindi.trim()) {
      setError('Type the question in English, Telugu, or Hindi.');
      return;
    }
    const item: QuestionTemplate = {
      id: `q_${Date.now()}`,
      labelEnglish: newLabel.trim() || `Question ${drafts.length + 1}`,
      labelTelugu: '',
      labelHindi: '',
      textEnglish: newEnglish.trim(),
      textTelugu: newTelugu.trim(),
      textHindi: newHindi.trim(),
    };
    await persist(
      [...drafts, item],
      'New question added & auto-translated to Telugu, English & Hindi!'
    );
    setNewLabel('');
    setNewEnglish('');
    setNewTelugu('');
    setNewHindi('');
    setSection('list');
  }

  async function handleMove(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= drafts.length) return;
    const next = [...drafts];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    setDrafts(next);
    await persist(next, 'Question order updated!');
  }

  async function handleDelete(idx: number) {
    if (drafts.length <= 1) {
      setError('Keep at least one question active.');
      return;
    }
    setEditingIndex(null);
    await persist(
      drafts.filter((_, i) => i !== idx),
      'Question removed.'
    );
  }

  async function handleReset() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/questions/reset', {
        method: 'POST',
        headers: { 'x-admin-token': adminToken },
      });
      if (!res.ok) throw new Error('Reset failed');
      const data = await res.json();
      setDrafts(data.templates);
      onTemplatesSaved(data.templates);
      setEditingIndex(null);
      setToast('Default 3 Sakshi questions restored!');
      setTimeout(() => setToast(null), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Reset failed');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3.5">
      {/* Button-Driven Toggle: Questions List vs Add Question */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setSection('list')}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
            section === 'list'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <ListChecks className="h-3.5 w-3.5" />
          <span>Questions ({drafts.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setSection('add')}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
            section === 'add'
              ? 'bg-rose-600 text-white shadow-xs'
              : 'border border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100'
          }`}
        >
          <Plus className="h-4 w-4" />
          <span>Add Question</span>
        </button>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{toast}</span>
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
          {error}
        </div>
      )}

      {section === 'add' ? (
        <form
          onSubmit={handleAdd}
          className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <Sparkles className="h-3.5 w-3.5 text-rose-600" />
              <span>Type in any 1 language — others auto-translate!</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  setNewEnglish((p) => (p ? `${p.trim()} {name} ` : '{name} '))
                }
                className="rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-700"
              >
                + {'{name}'}
              </button>
              <button
                type="button"
                onClick={() =>
                  setNewEnglish((p) =>
                    p ? `${p.trim()} {location} ` : '{location} '
                  )
                }
                className="rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-700"
              >
                + {'{location}'}
              </button>
            </div>
          </div>

          <input
            type="text"
            placeholder="Topic label (e.g., Delivery Time, Paper Quality)"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-rose-500 focus:bg-white focus:outline-none"
          />

          <textarea
            rows={2}
            placeholder="Question in English (optional if Telugu/Hindi entered)"
            value={newEnglish}
            onChange={(e) => setNewEnglish(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-rose-500 focus:bg-white focus:outline-none"
          />

          <textarea
            rows={2}
            placeholder="తెలుగు (optional — auto-fills from English)"
            value={newTelugu}
            onChange={(e) => setNewTelugu(e.target.value)}
            className="font-local w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-rose-500 focus:bg-white focus:outline-none"
          />

          <textarea
            rows={2}
            placeholder="हिन्दी (optional — auto-fills from English)"
            value={newHindi}
            onChange={(e) => setNewHindi(e.target.value)}
            className="font-local w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-rose-500 focus:bg-white focus:outline-none"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSection('list')}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-5 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>Save Question</span>
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-3">
          {/* Preview Language Selector + Reset */}
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white px-3.5 py-2.5">
            <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-bold">
              {(
                [
                  { code: 'te-IN', label: 'తెలుగు' },
                  { code: 'en-IN', label: 'English' },
                  { code: 'hi-IN', label: 'हिन्दी' },
                ] as Array<{ code: AppLanguageCode; label: string }>
              ).map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => setPreviewLang(opt.code)}
                  className={`font-local rounded-lg px-2.5 py-1 transition ${
                    previewLang === opt.code
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={handleReset}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset</span>
            </button>
          </div>

          {drafts.map((q, idx) => {
            const isEditing = editingIndex === idx;
            const previewText =
              previewLang === 'hi-IN'
                ? q.textHindi
                : previewLang === 'en-IN'
                  ? q.textEnglish
                  : q.textTelugu;

            return (
              <div
                key={q.id}
                className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-[11px] font-bold text-white">
                      Q{idx + 1}
                    </span>
                    <span className="text-xs font-bold text-slate-900">
                      {q.labelEnglish}
                    </span>
                  </div>

                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      disabled={idx === 0 || saving}
                      onClick={() => handleMove(idx, -1)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === drafts.length - 1 || saving}
                      onClick={() => handleMove(idx, 1)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingIndex(isEditing ? null : idx)}
                      className={`rounded-lg p-1.5 ${
                        isEditing
                          ? 'bg-rose-100 text-rose-700'
                          : 'text-slate-400 hover:bg-slate-100'
                      }`}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={saving || drafts.length <= 1}
                      onClick={() => handleDelete(idx)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {!isEditing ? (
                  <p className="font-local mt-2.5 rounded-xl bg-slate-50 p-3 text-sm font-medium text-slate-800">
                    {previewText}
                  </p>
                ) : (
                  <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                    <input
                      type="text"
                      value={q.labelEnglish}
                      onChange={(e) => {
                        const next = [...drafts];
                        next[idx] = { ...q, labelEnglish: e.target.value };
                        setDrafts(next);
                      }}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold focus:border-rose-500 focus:outline-none"
                    />
                    <textarea
                      rows={2}
                      value={q.textTelugu}
                      onChange={(e) => {
                        const next = [...drafts];
                        next[idx] = { ...q, textTelugu: e.target.value };
                        setDrafts(next);
                      }}
                      placeholder="Telugu (clear to auto-translate)"
                      className="font-local w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-rose-500 focus:outline-none"
                    />
                    <textarea
                      rows={2}
                      value={q.textEnglish}
                      onChange={(e) => {
                        const next = [...drafts];
                        next[idx] = { ...q, textEnglish: e.target.value };
                        setDrafts(next);
                      }}
                      placeholder="English"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-rose-500 focus:outline-none"
                    />
                    <textarea
                      rows={2}
                      value={q.textHindi}
                      onChange={(e) => {
                        const next = [...drafts];
                        next[idx] = { ...q, textHindi: e.target.value };
                        setDrafts(next);
                      }}
                      placeholder="Hindi (clear to auto-translate)"
                      className="font-local w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-rose-500 focus:outline-none"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setDrafts(templates);
                          setEditingIndex(null);
                        }}
                        className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={async () => {
                          await persist(drafts, 'Question updated!');
                          setEditingIndex(null);
                        }}
                        className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-4 py-1.5 text-xs font-bold text-white"
                      >
                        <Save className="h-3.5 w-3.5" />
                        Save
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
