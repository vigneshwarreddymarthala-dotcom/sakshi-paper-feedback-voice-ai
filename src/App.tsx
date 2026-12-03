import { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  ListChecks,
  Share2,
  MapPin,
  Lock,
  PhoneCall,
  CheckCircle2,
  History,
  Inbox,
} from 'lucide-react';
import { Header } from './components/Header';
import { CustomerOnboarding } from './components/CustomerOnboarding';
import { CallInterface } from './components/CallInterface';
import { FeedbackCard } from './components/FeedbackCard';
import { AdminDashboard } from './components/AdminDashboard';
import { SettingsModal } from './components/SettingsModal';
import { getUiCopy } from './i18n';
import type {
  AppLanguageCode,
  CustomerProfile,
  LocationEntry,
  PaperFeedbackCard,
  QuestionTemplate,
  VoiceSettings,
} from './types';

const SETTINGS_KEY = 'sakshi_settings_v1';
const PROFILE_KEY = 'sakshi_customer_profile_v1';
const HISTORY_PREFIX = 'sakshi_customer_history_v1';

const FALLBACK_LOCATIONS: LocationEntry[] = [
  { id: 'f1', state: 'Andhra Pradesh', district: 'Kadapa', mandal: 'Kadapa Urban', village: 'Kadapa City' },
  { id: 'f2', state: 'Andhra Pradesh', district: 'Kadapa', mandal: 'Badvel', village: 'Badvel Town' },
  { id: 'f3', state: 'Andhra Pradesh', district: 'Anantapur', mandal: 'Anantapur Urban', village: 'Anantapur City' },
  { id: 'f4', state: 'Andhra Pradesh', district: 'Nellore', mandal: 'Nellore Urban', village: 'Nellore City' },
];

const DEFAULT_SETTINGS: VoiceSettings = {
  provider: 'google',
  voiceGender: 'female',
  elevenLabsApiKey: '',
  elevenLabsVoiceId: '21m00Tcm4TlvDq8ikWAM',
  displayLang: 'both',
  autoAdvance: true,
};

function loadSettings(): VoiceSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function getAccountHistoryKey(p: CustomerProfile): string {
  const n = (p.name || 'guest').trim().toLowerCase().replace(/\s+/g, '_');
  const v = (p.village || p.mandal || 'in').trim().toLowerCase().replace(/\s+/g, '_');
  return `${HISTORY_PREFIX}_${n}_${v}`;
}

function loadHistory(p: CustomerProfile): PaperFeedbackCard[] {
  if (!p.name?.trim()) return [];
  try {
    const raw = localStorage.getItem(getAccountHistoryKey(p));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function parseRoute() {
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(window.location.search);

  const match = pathname.match(/^\/admin\/([^/]+)$/);
  if (match) {
    return { isAdminRoute: true, adminToken: decodeURIComponent(match[1]) };
  }
  if (pathname === '/admin') {
    return { isAdminRoute: true, adminToken: params.get('key') || '' };
  }

  return {
    isAdminRoute: false,
    adminToken: '',
    initialState: params.get('state') || undefined,
    initialDistrict: params.get('district') || undefined,
    initialMandal: params.get('mandal') || undefined,
  };
}

function loadSavedProfile(route: ReturnType<typeof parseRoute>): CustomerProfile {
  let base: CustomerProfile = {
    id: 'cust-new',
    name: '',
    state: FALLBACK_LOCATIONS[0].state,
    district: FALLBACK_LOCATIONS[0].district,
    mandal: FALLBACK_LOCATIONS[0].mandal,
    village: FALLBACK_LOCATIONS[0].village,
    language: 'te-IN',
  };
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) base = { ...base, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  if (route.initialState) base.state = route.initialState;
  if (route.initialDistrict) base.district = route.initialDistrict;
  if (route.initialMandal) base.mandal = route.initialMandal;
  return base;
}

export function App() {
  const route = parseRoute();
  const [adminAuthorized, setAdminAuthorized] = useState<boolean | null>(
    route.isAdminRoute ? null : false
  );
  const [adminSubTab, setAdminSubTab] = useState<
    'feedback' | 'locations' | 'questions'
  >('feedback');
  const [customerTab, setCustomerTab] = useState<'call' | 'history'>('call');
  const [profile, setProfile] = useState<CustomerProfile>(() =>
    loadSavedProfile(route)
  );
  const [profileEntered, setProfileEntered] = useState<boolean>(() => {
    const saved = loadSavedProfile(route);
    return Boolean(saved.name && saved.name.trim().length > 0);
  });
  const [myHistory, setMyHistory] = useState<PaperFeedbackCard[]>(() =>
    loadHistory(loadSavedProfile(route))
  );
  const [settings, setSettings] = useState<VoiceSettings>(loadSettings);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [cards, setCards] = useState<PaperFeedbackCard[]>([]);
  const [locations, setLocations] = useState<LocationEntry[]>(FALLBACK_LOCATIONS);
  const [templates, setTemplates] = useState<QuestionTemplate[]>([]);
  const [loadingCards, setLoadingCards] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [callActive, setCallActive] = useState(false);
  const [copyToast, setCopyToast] = useState<string | null>(null);

  const copy = getUiCopy(profile.language);

  const handleSettingsChange = (next: VoiceSettings) => {
    setSettings(next);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleLanguageChange = (lang: AppLanguageCode) => {
    setProfile((prev) => {
      const next = { ...prev, language: lang };
      if (profileEntered) {
        try {
          localStorage.setItem(PROFILE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
      }
      return next;
    });
  };

  const handleSaveProfile = (next: CustomerProfile) => {
    const account: CustomerProfile = { ...next, id: `cust_${Date.now()}` };
    setProfile(account);
    setMyHistory(loadHistory(account));
    setCustomerTab('call');
    setProfileEntered(true);
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(account));
    } catch {
      // ignore
    }
  };

  const handleLogout = () => {
    const first = locations[0] || FALLBACK_LOCATIONS[0];
    setProfile({
      id: 'cust-new',
      name: '',
      state: first.state,
      district: first.district,
      mandal: first.mandal,
      village: first.village,
      language: profile.language,
    });
    setMyHistory([]);
    setCustomerTab('call');
    setProfileEntered(false);
    try {
      localStorage.removeItem(PROFILE_KEY);
    } catch {
      // ignore
    }
  };

  const handleCustomerCardCreated = (card: PaperFeedbackCard) => {
    setMyHistory((prev) => {
      const next = [card, ...prev.filter((c) => c.id !== card.id)].slice(0, 30);
      try {
        localStorage.setItem(getAccountHistoryKey(profile), JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const loadAppData = useCallback(async () => {
    try {
      const cfgRes = await fetch('/api/config');
      if (cfgRes.ok) {
        const cfg = await cfgRes.json();
        if (Array.isArray(cfg.templates)) setTemplates(cfg.templates);
        if (Array.isArray(cfg.locations) && cfg.locations.length > 0) {
          setLocations(cfg.locations);
        }
      }

      if (route.isAdminRoute) {
        setLoadingCards(true);
        const verifyRes = await fetch('/api/admin/verify', {
          headers: { 'x-admin-token': route.adminToken },
        });
        if (!verifyRes.ok) {
          setAdminAuthorized(false);
          setLoadingCards(false);
          return;
        }
        setAdminAuthorized(true);

        const cardsRes = await fetch('/api/feedback', {
          headers: { 'x-admin-token': route.adminToken },
        });
        if (cardsRes.ok) {
          const data = await cardsRes.json();
          setCards(Array.isArray(data.cards) ? data.cards : []);
        }
        setLoadingCards(false);
      } else {
        setLoadingCards(false);
      }
    } catch {
      setLoadingCards(false);
      if (route.isAdminRoute) setAdminAuthorized(false);
    }
  }, [route.isAdminRoute, route.adminToken]);

  useEffect(() => {
    loadAppData();
  }, [loadAppData]);

  const handleAdminRefresh = async () => {
    if (!route.isAdminRoute) return;
    setRefreshing(true);
    try {
      const [cardsRes, cfgRes] = await Promise.all([
        fetch('/api/feedback', {
          headers: { 'x-admin-token': route.adminToken },
        }),
        fetch('/api/config'),
      ]);
      if (cardsRes.ok) {
        const data = await cardsRes.json();
        setCards(Array.isArray(data.cards) ? data.cards : []);
      }
      if (cfgRes.ok) {
        const cfg = await cfgRes.json();
        if (Array.isArray(cfg.templates)) setTemplates(cfg.templates);
        if (Array.isArray(cfg.locations) && cfg.locations.length > 0) {
          setLocations(cfg.locations);
        }
      }
    } finally {
      setRefreshing(false);
    }
  };

  const handleDeleteCard = async (id: string) => {
    setCards((prev) => prev.filter((c) => c.id !== id));
    try {
      await fetch(`/api/feedback/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { 'x-admin-token': route.adminToken },
      });
    } catch {
      // ignore
    }
  };

  const handleCopyCustomerLink = (params?: {
    state?: string;
    district?: string;
    mandal?: string;
  }) => {
    const url = new URL(window.location.origin + '/');
    if (params?.state) url.searchParams.set('state', params.state);
    if (params?.district) url.searchParams.set('district', params.district);
    if (params?.mandal) url.searchParams.set('mandal', params.mandal);
    navigator.clipboard?.writeText(url.toString()).catch(() => {});
    setCopyToast('Copied Sakshi Reader link!');
    setTimeout(() => setCopyToast(null), 2600);
  };

  if (route.isAdminRoute && adminAuthorized === false) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6 text-center">
        <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900 text-rose-400">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-lg font-extrabold text-slate-900">
            Private Sakshi Admin Panel
          </h1>
          <p className="mt-2 text-xs text-slate-500">
            This dashboard requires the private Admin link. Readers can use the public voice call page instead.
          </p>
          <a
            href="/"
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-xs font-bold text-white shadow-xs hover:bg-rose-700"
          >
            <PhoneCall className="h-4 w-4" />
            Go to Sakshi Reader Call
          </a>
        </div>
      </div>
    );
  }

  if (route.isAdminRoute && adminAuthorized === null) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-medium text-slate-500">
        Verifying Sakshi Admin access...
      </div>
    );
  }

  if (route.isAdminRoute && adminAuthorized) {
    return (
      <div className="min-h-screen bg-slate-50 pb-24 text-slate-900 sm:pb-10">
        <Header
          mode="admin"
          onOpenSettings={() => setSettingsOpen(true)}
          onCopyCustomerLink={() => handleCopyCustomerLink()}
          onRefresh={handleAdminRefresh}
          refreshing={refreshing}
        />

        {copyToast && (
          <div className="mx-auto mt-3 max-w-5xl px-4 sm:px-6">
            <div className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{copyToast}</span>
            </div>
          </div>
        )}

        <main className="mx-auto max-w-5xl px-4 py-3.5 sm:px-6 sm:py-6">
          <AdminDashboard
            cards={cards}
            loading={loadingCards}
            displayLang={settings.displayLang}
            onDisplayLangChange={(lang) =>
              handleSettingsChange({ ...settings, displayLang: lang })
            }
            adminToken={route.adminToken}
            locations={locations}
            adminSubTab={adminSubTab}
            onAdminSubTabChange={setAdminSubTab}
            questionTemplates={templates}
            onTemplatesSaved={setTemplates}
            onLocationsSaved={setLocations}
            onDeleteCard={handleDeleteCard}
            onCopyCustomerLink={handleCopyCustomerLink}
          />
        </main>

        {/* Admin Mobile Bottom Bar */}
        <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:hidden">
          <div className="grid grid-cols-4 gap-1">
            <button
              type="button"
              onClick={() => setAdminSubTab('feedback')}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-bold transition ${
                adminSubTab === 'feedback'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-500'
              }`}
            >
              <ShieldCheck className="h-5 w-5" />
              <span>Feedback</span>
              {cards.length > 0 && (
                <span className="absolute top-1 right-3 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-extrabold text-white">
                  {cards.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setAdminSubTab('locations')}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-bold transition ${
                adminSubTab === 'locations'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-500'
              }`}
            >
              <MapPin className="h-5 w-5" />
              <span>Locations</span>
            </button>

            <button
              type="button"
              onClick={() => setAdminSubTab('questions')}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-bold transition ${
                adminSubTab === 'questions'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-500'
              }`}
            >
              <ListChecks className="h-5 w-5" />
              <span>Questions</span>
            </button>

            <button
              type="button"
              onClick={() => handleCopyCustomerLink()}
              className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-bold text-emerald-700 active:bg-emerald-50"
            >
              <Share2 className="h-5 w-5" />
              <span>Share</span>
            </button>
          </div>
        </nav>

        <SettingsModal
          open={settingsOpen}
          settings={settings}
          onChange={handleSettingsChange}
          onClose={() => setSettingsOpen(false)}
        />
      </div>
    );
  }

  // PUBLIC SAKSHI CUSTOMER PORTAL
  if (!profileEntered) {
    return (
      <div className="min-h-screen bg-slate-50 pb-10 text-slate-900">
        <Header
          mode="customer"
          customerLang={profile.language}
          onCustomerLangChange={handleLanguageChange}
        />
        <main className="mx-auto max-w-2xl px-4 py-5 sm:px-6 sm:py-8">
          <CustomerOnboarding
            key={`${locations.length}-${profile.state}-${profile.district}`}
            mode="onboarding"
            profile={profile}
            locations={locations}
            onLanguageChange={handleLanguageChange}
            onSaveProfile={handleSaveProfile}
          />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-24 text-slate-900 sm:pb-10">
      <Header
        mode="customer"
        customerLang={profile.language}
        onCustomerLangChange={handleLanguageChange}
      />

      <main className="mx-auto max-w-2xl px-4 py-3.5 sm:px-6 sm:py-6">
        <div className="mb-4 hidden grid-cols-2 gap-1.5 rounded-2xl bg-slate-200/70 p-1 sm:grid">
          <button
            type="button"
            onClick={() => setCustomerTab('call')}
            className={`font-local flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition ${
              customerTab === 'call'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600'
            }`}
          >
            <PhoneCall className="h-4 w-4 text-emerald-600" />
            <span>{copy.tabCall}</span>
          </button>
          <button
            type="button"
            onClick={() => setCustomerTab('history')}
            className={`font-local flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition ${
              customerTab === 'history'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600'
            }`}
          >
            <History className="h-4 w-4 text-rose-600" />
            <span>
              {copy.tabHistory} ({myHistory.length})
            </span>
          </button>
        </div>

        <div className="space-y-3.5">
          <CustomerOnboarding
            mode="compact"
            profile={profile}
            locations={locations}
            onLanguageChange={handleLanguageChange}
            onSaveProfile={handleSaveProfile}
            onLogout={handleLogout}
            disabled={callActive}
          />

          {customerTab === 'call' ? (
            <CallInterface
              profile={profile}
              settings={settings}
              questionTemplates={templates}
              onCardCreated={handleCustomerCardCreated}
              onCallActiveChange={setCallActive}
            />
          ) : (
            <div className="space-y-4">
              <h2 className="font-local text-base font-bold text-slate-900">
                {copy.historyHeading} ({myHistory.length})
              </h2>
              {myHistory.length === 0 ? (
                <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                    <Inbox className="h-6 w-6" />
                  </div>
                  <h3 className="font-local mt-3 text-base font-bold text-slate-900">
                    {copy.noHistoryTitle}
                  </h3>
                  <p className="font-local mt-1 max-w-xs text-xs text-slate-500">
                    {copy.noHistorySub}
                  </p>
                  <button
                    type="button"
                    onClick={() => setCustomerTab('call')}
                    className="font-local mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700"
                  >
                    <PhoneCall className="h-4 w-4" />
                    {copy.tabCall}
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {myHistory.map((card) => (
                    <FeedbackCard
                      key={card.id}
                      card={card}
                      displayLang={
                        profile.language === 'en-IN' ? 'english' : 'local'
                      }
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Customer Mobile Bottom Bar (2 clean tabs only — zero Admin / Voice settings!) */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-3 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:hidden">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setCustomerTab('call')}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-xs font-bold transition ${
              customerTab === 'call'
                ? 'bg-emerald-50 text-emerald-700'
                : 'text-slate-500'
            }`}
          >
            <PhoneCall className="h-5 w-5" />
            <span className="font-local">{copy.tabCall}</span>
          </button>

          <button
            type="button"
            onClick={() => setCustomerTab('history')}
            className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-xs font-bold transition ${
              customerTab === 'history'
                ? 'bg-slate-900 text-white'
                : 'text-slate-500'
            }`}
          >
            <History className="h-5 w-5" />
            <span className="font-local">{copy.tabHistory}</span>
            {myHistory.length > 0 && (
              <span className="absolute top-1.5 right-6 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-extrabold text-white">
                {myHistory.length}
              </span>
            )}
          </button>
        </div>
      </nav>
    </div>
  );
}

export default App;
