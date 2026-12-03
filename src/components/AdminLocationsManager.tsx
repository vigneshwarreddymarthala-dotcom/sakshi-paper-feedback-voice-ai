import { useMemo, useState } from 'react';
import {
  MapPin,
  Plus,
  Trash2,
  CheckCircle2,
  Loader2,
  X,
  Search,
} from 'lucide-react';
import type { LocationEntry } from '../types';

interface AdminLocationsManagerProps {
  locations: LocationEntry[];
  adminToken: string;
  onLocationsSaved: (next: LocationEntry[]) => void;
}

export function AdminLocationsManager({
  locations,
  adminToken,
  onLocationsSaved,
}: AdminLocationsManagerProps) {
  const [drafts, setDrafts] = useState<LocationEntry[]>(locations);
  const [section, setSection] = useState<'list' | 'add'>('list');
  const [filterQuery, setFilterQuery] = useState('');

  const existingStates = useMemo(
    () => Array.from(new Set(drafts.map((d) => d.state))),
    [drafts]
  );

  const [stateChoice, setStateChoice] = useState(existingStates[0] || 'Andhra Pradesh');
  const [newState, setNewState] = useState('');

  const activeState = stateChoice === '__new__' ? newState.trim() : stateChoice;

  const existingDistricts = useMemo(
    () =>
      Array.from(
        new Set(
          drafts.filter((d) => d.state === activeState).map((d) => d.district)
        )
      ),
    [drafts, activeState]
  );

  const [districtChoice, setDistrictChoice] = useState(
    existingDistricts[0] || '__new__'
  );
  const [newDistrict, setNewDistrict] = useState('');
  const activeDistrict =
    districtChoice === '__new__' ? newDistrict.trim() : districtChoice;

  const existingMandals = useMemo(
    () =>
      Array.from(
        new Set(
          drafts
            .filter(
              (d) => d.state === activeState && d.district === activeDistrict
            )
            .map((d) => d.mandal)
        )
      ),
    [drafts, activeState, activeDistrict]
  );

  const [mandalChoice, setMandalChoice] = useState(
    existingMandals[0] || '__new__'
  );
  const [newMandal, setNewMandal] = useState('');
  const [newVillage, setNewVillage] = useState('');

  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filteredList = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    if (!q) return drafts;
    return drafts.filter(
      (l) =>
        l.village.toLowerCase().includes(q) ||
        l.mandal.toLowerCase().includes(q) ||
        l.district.toLowerCase().includes(q) ||
        l.state.toLowerCase().includes(q)
    );
  }, [drafts, filterQuery]);

  async function persist(nextList: LocationEntry[], msg: string) {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/locations', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken,
        },
        body: JSON.stringify({ locations: nextList }),
      });
      if (!res.ok) throw new Error('Could not save locations');
      const data = await res.json();
      setDrafts(data.locations);
      onLocationsSaved(data.locations);
      setToast(msg);
      setTimeout(() => setToast(null), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const s = stateChoice === '__new__' ? newState.trim() : stateChoice;
    const d = districtChoice === '__new__' ? newDistrict.trim() : districtChoice;
    const m = mandalChoice === '__new__' ? newMandal.trim() : mandalChoice;
    const v = newVillage.trim();

    if (!s || !d || !m || !v) {
      setError('Please fill State, District, Mandal, and Village/City.');
      return;
    }

    const next: LocationEntry[] = [
      ...drafts,
      { id: `loc_${Date.now()}`, state: s, district: d, mandal: m, village: v },
    ];
    await persist(next, `Added ${v}, ${m}, ${d} (${s})!`);
    setNewVillage('');
    setSection('list');
  }

  async function handleDelete(id: string) {
    if (drafts.length <= 1) {
      setError('Keep at least one location active.');
      return;
    }
    const target = drafts.find((l) => l.id === id);
    await persist(
      drafts.filter((l) => l.id !== id),
      target ? `Deleted ${target.village}, ${target.mandal}.` : 'Deleted location.'
    );
  }

  return (
    <div className="space-y-3.5">
      {/* Button-Driven Toggle: All Locations vs Add Location */}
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
          <MapPin className="h-3.5 w-3.5" />
          <span>All Locations ({drafts.length})</span>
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
          <span>Add Location</span>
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
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Add State → District → Mandal → Village
            </h3>
            <button
              type="button"
              onClick={() => setSection('list')}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {/* State */}
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">
                1. State
              </label>
              <select
                value={stateChoice}
                onChange={(e) => {
                  const val = e.target.value;
                  setStateChoice(val);
                  if (val === '__new__') {
                    setDistrictChoice('__new__');
                    setMandalChoice('__new__');
                  } else {
                    const ds = Array.from(
                      new Set(drafts.filter((x) => x.state === val).map((x) => x.district))
                    );
                    setDistrictChoice(ds[0] || '__new__');
                    const ms = Array.from(
                      new Set(
                        drafts
                          .filter((x) => x.state === val && x.district === ds[0])
                          .map((x) => x.mandal)
                      )
                    );
                    setMandalChoice(ms[0] || '__new__');
                  }
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold focus:border-rose-500 focus:bg-white focus:outline-none"
              >
                {existingStates.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
                <option value="__new__">+ New State...</option>
              </select>
              {stateChoice === '__new__' && (
                <input
                  type="text"
                  required
                  placeholder="Enter State name"
                  value={newState}
                  onChange={(e) => setNewState(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-rose-300 bg-rose-50/40 px-3 py-2 text-sm focus:bg-white focus:outline-none"
                />
              )}
            </div>

            {/* District */}
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">
                2. District
              </label>
              <select
                value={districtChoice}
                onChange={(e) => {
                  const val = e.target.value;
                  setDistrictChoice(val);
                  if (val === '__new__') {
                    setMandalChoice('__new__');
                  } else {
                    const ms = Array.from(
                      new Set(
                        drafts
                          .filter((x) => x.state === activeState && x.district === val)
                          .map((x) => x.mandal)
                      )
                    );
                    setMandalChoice(ms[0] || '__new__');
                  }
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold focus:border-rose-500 focus:bg-white focus:outline-none"
              >
                {existingDistricts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
                <option value="__new__">+ New District...</option>
              </select>
              {districtChoice === '__new__' && (
                <input
                  type="text"
                  required
                  placeholder="e.g., Kurnool, Chittoor"
                  value={newDistrict}
                  onChange={(e) => setNewDistrict(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-rose-300 bg-rose-50/40 px-3 py-2 text-sm focus:bg-white focus:outline-none"
                />
              )}
            </div>

            {/* Mandal */}
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">
                3. Mandal / Town
              </label>
              <select
                value={mandalChoice}
                onChange={(e) => setMandalChoice(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold focus:border-rose-500 focus:bg-white focus:outline-none"
              >
                {existingMandals.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
                <option value="__new__">+ New Mandal...</option>
              </select>
              {mandalChoice === '__new__' && (
                <input
                  type="text"
                  required
                  placeholder="e.g., Mydukur, Jammalamadugu"
                  value={newMandal}
                  onChange={(e) => setNewMandal(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-rose-300 bg-rose-50/40 px-3 py-2 text-sm focus:bg-white focus:outline-none"
                />
              )}
            </div>

            {/* Village / City */}
            <div>
              <label className="mb-1 block text-[11px] font-bold text-slate-600">
                4. Village / City / Area
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Ramapuram, Main Bazar"
                value={newVillage}
                onChange={(e) => setNewVillage(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium focus:border-rose-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-rose-700 disabled:opacity-60 sm:w-auto"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            <span>Save Location</span>
          </button>
        </form>
      ) : (
        <div className="space-y-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Filter by state, district, mandal, or village..."
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-4 pl-9 text-xs text-slate-800 focus:border-rose-500 focus:outline-none"
            />
          </div>

          <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs">
            {filteredList.map((loc) => (
              <div
                key={loc.id}
                className="flex items-center justify-between gap-2 px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-slate-900">
                    {loc.village}
                  </div>
                  <div className="truncate text-[11px] text-slate-500">
                    {loc.mandal} · {loc.district} ·{' '}
                    <span className="font-semibold text-rose-700">
                      {loc.state}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={saving || drafts.length <= 1}
                  onClick={() => handleDelete(loc.id)}
                  title="Delete location"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
