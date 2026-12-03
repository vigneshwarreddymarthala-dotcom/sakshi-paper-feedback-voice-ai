import { useMemo, useState } from 'react';
import {
  User,
  MapPin,
  ArrowRight,
  LogOut,
  PhoneCall,
  ShieldCheck,
  Search,
  X,
  Languages,
} from 'lucide-react';
import type {
  AppLanguageCode,
  CustomerProfile,
  LocationEntry,
} from '../types';
import { getUiCopy } from '../i18n';

interface CustomerOnboardingProps {
  profile: CustomerProfile;
  locations: LocationEntry[];
  mode: 'onboarding' | 'compact';
  onLanguageChange: (lang: AppLanguageCode) => void;
  onSaveProfile: (profile: CustomerProfile) => void;
  onLogout?: () => void;
  disabled?: boolean;
}

export function CustomerOnboarding({
  profile,
  locations,
  mode,
  onLanguageChange,
  onSaveProfile,
  onLogout,
  disabled = false,
}: CustomerOnboardingProps) {
  const copy = getUiCopy(profile.language);

  const states = useMemo(
    () => Array.from(new Set(locations.map((l) => l.state))),
    [locations]
  );

  const [name, setName] = useState(profile.name);
  const [searchQuery, setSearchQuery] = useState('');
  const [stateVal, setStateVal] = useState(
    profile.state || states[0] || 'Andhra Pradesh'
  );

  const districts = useMemo(
    () =>
      Array.from(
        new Set(
          locations.filter((l) => l.state === stateVal).map((l) => l.district)
        )
      ),
    [locations, stateVal]
  );

  const [districtVal, setDistrictVal] = useState(
    profile.district || districts[0] || ''
  );

  const mandals = useMemo(
    () =>
      Array.from(
        new Set(
          locations
            .filter((l) => l.state === stateVal && l.district === districtVal)
            .map((l) => l.mandal)
        )
      ),
    [locations, stateVal, districtVal]
  );

  const [mandalVal, setMandalVal] = useState(
    profile.mandal || mandals[0] || ''
  );

  const villages = useMemo(
    () =>
      Array.from(
        new Set(
          locations
            .filter(
              (l) =>
                l.state === stateVal &&
                l.district === districtVal &&
                l.mandal === mandalVal
            )
            .map((l) => l.village)
        )
      ),
    [locations, stateVal, districtVal, mandalVal]
  );

  const [villageVal, setVillageVal] = useState(
    profile.village || villages[0] || ''
  );
  const [customVillage, setCustomVillage] = useState('');

  const quickMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return locations
      .filter(
        (l) =>
          l.village.toLowerCase().includes(q) ||
          l.mandal.toLowerCase().includes(q) ||
          l.district.toLowerCase().includes(q) ||
          l.state.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [locations, searchQuery]);

  const handlePickState = (nextState: string) => {
    setStateVal(nextState);
    const nextDistricts = Array.from(
      new Set(locations.filter((l) => l.state === nextState).map((l) => l.district))
    );
    const d = nextDistricts[0] || '';
    setDistrictVal(d);
    const nextMandals = Array.from(
      new Set(
        locations
          .filter((l) => l.state === nextState && l.district === d)
          .map((l) => l.mandal)
      )
    );
    const m = nextMandals[0] || '';
    setMandalVal(m);
    const nextVillages = Array.from(
      new Set(
        locations
          .filter(
            (l) => l.state === nextState && l.district === d && l.mandal === m
          )
          .map((l) => l.village)
      )
    );
    setVillageVal(nextVillages[0] || '');
    setCustomVillage('');
  };

  const handlePickDistrict = (nextDistrict: string) => {
    setDistrictVal(nextDistrict);
    const nextMandals = Array.from(
      new Set(
        locations
          .filter((l) => l.state === stateVal && l.district === nextDistrict)
          .map((l) => l.mandal)
      )
    );
    const m = nextMandals[0] || '';
    setMandalVal(m);
    const nextVillages = Array.from(
      new Set(
        locations
          .filter(
            (l) =>
              l.state === stateVal &&
              l.district === nextDistrict &&
              l.mandal === m
          )
          .map((l) => l.village)
      )
    );
    setVillageVal(nextVillages[0] || '');
    setCustomVillage('');
  };

  const handlePickMandal = (nextMandal: string) => {
    setMandalVal(nextMandal);
    const nextVillages = Array.from(
      new Set(
        locations
          .filter(
            (l) =>
              l.state === stateVal &&
              l.district === districtVal &&
              l.mandal === nextMandal
          )
          .map((l) => l.village)
      )
    );
    setVillageVal(nextVillages[0] || '');
    setCustomVillage('');
  };

  const handleQuickSelect = (loc: LocationEntry) => {
    setStateVal(loc.state);
    setDistrictVal(loc.district);
    setMandalVal(loc.mandal);
    setVillageVal(loc.village);
    setCustomVillage('');
    setSearchQuery('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const finalVillage =
      villageVal === '__custom__'
        ? customVillage.trim() || mandalVal || districtVal
        : villageVal || customVillage.trim() || mandalVal;

    onSaveProfile({
      ...profile,
      name: name.trim(),
      state: stateVal,
      district: districtVal,
      mandal: mandalVal,
      village: finalVillage,
    });
  };

  if (mode === 'compact') {
    const locSummary = [profile.village, profile.mandal, profile.district]
      .filter(Boolean)
      .join(', ');
    return (
      <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-slate-200/90 bg-white px-3.5 py-2.5 shadow-2xs">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-rose-600 to-red-700 text-xs font-extrabold text-white shadow-2xs">
            {(profile.name || 'S').trim().slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-slate-900">
              {profile.name}
            </div>
            <div className="flex items-center gap-1 truncate text-[11px] text-slate-500">
              <MapPin className="h-3 w-3 shrink-0 text-rose-600" />
              <span className="truncate">{locSummary || profile.state}</span>
            </div>
          </div>
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={onLogout}
          className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700 transition active:scale-95 hover:bg-rose-100 disabled:opacity-50"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>{copy.logoutBtn}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md space-y-4">
      {/* Sakshi Welcome Hero */}
      <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-rose-950 p-5 text-white shadow-lg">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 px-2.5 py-1 text-[11px] font-bold text-rose-200 ring-1 ring-rose-400/30">
          <PhoneCall className="h-3 w-3" />
          <span className="font-local">{copy.badge}</span>
        </div>
        <h2 className="font-local mt-2.5 text-xl font-extrabold leading-snug">
          {copy.welcomeTitle}
        </h2>
        <p className="font-local mt-1 text-xs text-slate-300">
          {copy.welcomeSub}
        </p>

        <div className="mt-4 grid grid-cols-3 gap-2 text-center text-[11px]">
          {[
            { num: '1', label: copy.step1 },
            { num: '2', label: copy.step2 },
            { num: '3', label: copy.step3 },
          ].map((s) => (
            <div
              key={s.num}
              className="rounded-xl bg-white/8 px-2 py-2 ring-1 ring-white/10"
            >
              <div className="mx-auto flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-[10px] font-extrabold text-white">
                {s.num}
              </div>
              <div className="font-local mt-1 font-bold text-white">
                {s.label}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Onboarding Form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6"
      >
        {/* Language Selector Pills */}
        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-700">
            <Languages className="h-3.5 w-3.5 text-rose-600" />
            <span className="font-local">{copy.chooseLang}</span>
          </label>
          <div className="grid grid-cols-3 gap-2">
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
                onClick={() => onLanguageChange(opt.code)}
                className={`font-local rounded-xl py-2.5 text-xs font-bold transition ${
                  profile.language === opt.code
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Name */}
        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-700">
            <User className="h-3.5 w-3.5 text-indigo-500" />
            <span className="font-local">{copy.nameLabel}</span>
          </label>
          <input
            type="text"
            required
            placeholder={copy.namePlaceholder}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="font-local w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-rose-500 focus:bg-white focus:outline-none"
          />
        </div>

        {/* Smart Search for Village / Mandal / District */}
        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-700">
            <Search className="h-3.5 w-3.5 text-rose-600" />
            <span className="font-local">{copy.locationSearchLabel}</span>
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder={copy.locationSearchPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-9 pl-9 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:bg-white focus:outline-none sm:text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {quickMatches.length > 0 && (
            <div className="mt-2 space-y-1 rounded-xl border border-rose-200 bg-rose-50/40 p-2">
              {quickMatches.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleQuickSelect(m)}
                  className="flex w-full items-center justify-between rounded-lg bg-white px-3 py-2 text-left text-xs font-semibold text-slate-800 shadow-2xs transition hover:bg-rose-50"
                >
                  <span>
                    <strong>{m.village}</strong> · {m.mandal}, {m.district}
                  </span>
                  <span className="text-[10px] font-bold text-rose-600">
                    {m.state}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 4-Level Cascading Location Hierarchy: State -> District -> Mandal -> Village */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600">
              {copy.stateLabel}
            </label>
            <select
              value={stateVal}
              onChange={(e) => handlePickState(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2.5 text-xs font-semibold text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none"
            >
              {states.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600">
              {copy.districtLabel}
            </label>
            <select
              value={districtVal}
              onChange={(e) => handlePickDistrict(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2.5 text-xs font-semibold text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none"
            >
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600">
              {copy.mandalLabel}
            </label>
            <select
              value={mandalVal}
              onChange={(e) => handlePickMandal(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2.5 text-xs font-semibold text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none"
            >
              {mandals.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600">
              {copy.villageLabel}
            </label>
            <select
              value={
                villages.includes(villageVal) ? villageVal : '__custom__'
              }
              onChange={(e) => setVillageVal(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2.5 text-xs font-semibold text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none"
            >
              {villages.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
              <option value="__custom__">+ Other Village / Area...</option>
            </select>
          </div>
        </div>

        {villageVal === '__custom__' && (
          <input
            type="text"
            required
            placeholder={copy.customVillagePlaceholder}
            value={customVillage}
            onChange={(e) => setCustomVillage(e.target.value)}
            className="w-full rounded-xl border border-rose-300 bg-rose-50/40 px-3.5 py-2.5 text-sm font-medium focus:border-rose-500 focus:bg-white focus:outline-none"
          />
        )}

        <button
          type="submit"
          className="font-local flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-600 to-red-600 px-5 py-3.5 text-sm font-extrabold text-white shadow-md shadow-rose-600/25 transition active:scale-98 hover:from-rose-700 hover:to-red-700"
        >
          <span>{copy.continueBtn}</span>
          <ArrowRight className="h-4 w-4" />
        </button>

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          <span className="font-local">{copy.privacyNote}</span>
        </div>
      </form>
    </div>
  );
}
