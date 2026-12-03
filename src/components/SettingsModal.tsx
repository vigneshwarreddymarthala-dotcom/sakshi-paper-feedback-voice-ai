import { X, Volume2, KeyRound, Sparkles } from 'lucide-react';
import type { VoiceSettings } from '../types';

interface SettingsModalProps {
  open: boolean;
  settings: VoiceSettings;
  onChange: (next: VoiceSettings) => void;
  onClose: () => void;
}

export function SettingsModal({
  open,
  settings,
  onChange,
  onClose,
}: SettingsModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl ring-1 ring-slate-200">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <Volume2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Sakshi AI Voice Settings
              </h2>
              <p className="text-xs text-slate-500">
                Configure Cloud Voice Engine (India Server)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          <div>
            <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">
              Voice Provider
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onChange({ ...settings, provider: 'google' })}
                className={`rounded-xl border p-3 text-left transition ${
                  settings.provider === 'google'
                    ? 'border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900">
                    Google Cloud TTS
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                    Ready
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Native Telugu, English &amp; Hindi Chirp3-HD voices.
                </p>
              </button>

              <button
                type="button"
                onClick={() => onChange({ ...settings, provider: 'elevenlabs' })}
                className={`rounded-xl border p-3 text-left transition ${
                  settings.provider === 'elevenlabs'
                    ? 'border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-500'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900">
                    ElevenLabs
                  </span>
                  <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                    Credits
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Optional Multilingual v2 / v3 with your API key.
                </p>
              </button>
            </div>
          </div>

          {settings.provider === 'google' ? (
            <div>
              <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">
                Voice Gender
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                {(['female', 'male'] as const).map((gender) => (
                  <button
                    key={gender}
                    type="button"
                    onClick={() => onChange({ ...settings, voiceGender: gender })}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      settings.voiceGender === gender
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {gender === 'female' ? 'Female (Aoede HD)' : 'Male (Charon HD)'}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-indigo-100 bg-indigo-50/40 p-3.5">
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <KeyRound className="h-3.5 w-3.5 text-indigo-600" />
                  ElevenLabs API Key
                </label>
                <input
                  type="password"
                  placeholder="sk_..."
                  value={settings.elevenLabsApiKey}
                  onChange={(e) =>
                    onChange({ ...settings, elevenLabsApiKey: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Voice ID
                </label>
                <input
                  type="text"
                  value={settings.elevenLabsVoiceId}
                  onChange={(e) =>
                    onChange({ ...settings, elevenLabsVoiceId: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 p-3">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                Hands-Free Auto-Advance
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Automatically moves to the next question when caller pauses.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.autoAdvance}
              onChange={(e) =>
                onChange({ ...settings, autoAdvance: e.target.checked })
              }
              className="h-4 w-4 rounded accent-emerald-600"
            />
          </label>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
