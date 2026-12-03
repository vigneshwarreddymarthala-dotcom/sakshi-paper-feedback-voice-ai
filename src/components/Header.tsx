import {
  Newspaper,
  ShieldCheck,
  Settings,
  Share2,
  Check,
  RefreshCw,
} from 'lucide-react';
import { useState } from 'react';
import type { AppLanguageCode } from '../types';

interface HeaderProps {
  mode: 'customer' | 'admin';
  customerLang?: AppLanguageCode;
  onCustomerLangChange?: (lang: AppLanguageCode) => void;
  onOpenSettings?: () => void;
  onCopyCustomerLink?: () => void;
  onRefresh?: () => void;
  refreshing?: boolean;
}

export function Header({
  mode,
  customerLang = 'te-IN',
  onCustomerLangChange,
  onOpenSettings,
  onCopyCustomerLink,
  onRefresh,
  refreshing = false,
}: HeaderProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    onCopyCustomerLink?.();
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <header
      className={`sticky top-0 z-30 border-b backdrop-blur-md ${
        mode === 'admin'
          ? 'border-slate-800/80 bg-slate-950/95 text-white'
          : 'border-slate-200/80 bg-white/95 text-slate-900'
      }`}
    >
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-2.5 sm:px-6 sm:py-3">
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-xs ${
              mode === 'admin'
                ? 'bg-gradient-to-br from-rose-600 to-red-700 shadow-rose-600/25'
                : 'bg-gradient-to-br from-rose-600 to-red-700 shadow-rose-600/20'
            }`}
          >
            {mode === 'admin' ? (
              <ShieldCheck className="h-5 w-5" />
            ) : (
              <Newspaper className="h-5 w-5" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <h1
                className={`text-sm font-extrabold tracking-tight sm:text-base ${
                  mode === 'admin' ? 'text-white' : 'text-slate-900'
                }`}
              >
                Sakshi
              </h1>
              {mode === 'admin' ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300 ring-1 ring-rose-400/30">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                  ADMIN
                </span>
              ) : (
                <span className="font-local rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 ring-1 ring-rose-200">
                  సాక్షి Voice
                </span>
              )}
            </div>
            <p
              className={`text-[11px] ${
                mode === 'admin' ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              {mode === 'admin'
                ? 'Paper Delivery & Reader Operations'
                : 'Newspaper Reader Care'}
            </p>
          </div>
        </div>

        {/* Customer Language Quick Switcher */}
        {mode === 'customer' && onCustomerLangChange && (
          <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-[11px] font-bold">
            {(
              [
                { code: 'te-IN', label: 'తెలుగు' },
                { code: 'en-IN', label: 'EN' },
                { code: 'hi-IN', label: 'हिन्दी' },
              ] as Array<{ code: AppLanguageCode; label: string }>
            ).map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => onCustomerLangChange(opt.code)}
                className={`font-local rounded-lg px-2 py-1 transition ${
                  customerLang === opt.code
                    ? 'bg-rose-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {/* Admin Actions */}
        {mode === 'admin' && (
          <div className="flex items-center gap-1.5 sm:gap-2">
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={refreshing}
                title="Refresh live reader feedback"
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-200 transition hover:bg-white/10 active:scale-95 disabled:opacity-50 sm:h-9 sm:w-auto sm:gap-1.5 sm:px-3 sm:text-xs sm:font-semibold"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin text-emerald-400' : ''}`}
                />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            )}

            {onCopyCustomerLink && (
              <button
                type="button"
                onClick={handleCopy}
                className="hidden items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-xs transition hover:bg-emerald-400 sm:inline-flex"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Share2 className="h-3.5 w-3.5" />
                    <span>Share Reader Link</span>
                  </>
                )}
              </button>
            )}

            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                title="Voice Settings"
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-200 transition hover:bg-white/10 active:scale-95 sm:h-9 sm:w-9"
              >
                <Settings className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
