import React, { useState } from 'react';
import { Sparkles, Loader2, AlertCircle, Globe, ShieldCheck } from 'lucide-react';
import { useAuth } from './AuthContext';
import { TRANSLATIONS } from '../../shared/i18n/translations';
import { SUPPORTED_LANGUAGES } from '../../shared/i18n';
import { AppLanguage } from '../../shared/types/settings';

interface AuthScreenProps {
  currentLang: AppLanguage;
  onLanguageChange: (lang: AppLanguage) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ currentLang, onLanguageChange }) => {
  const { signInWithGoogle, continueAsGuest } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const t = TRANSLATIONS[currentLang];

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t.auth.authFailed;
      setError(msg);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-950 flex flex-col justify-center items-center p-4 relative font-sans text-neutral-100">
      {/* Top Language Bar */}
      <div className="absolute top-4 right-4 z-10 flex items-center gap-1.5 bg-neutral-900/80 border border-neutral-800 rounded-xl px-2.5 py-1 text-xs backdrop-blur-sm">
        <Globe className="w-3.5 h-3.5 text-neutral-400" />
        <select
          value={currentLang}
          onChange={(e) => onLanguageChange(e.target.value as AppLanguage)}
          className="bg-transparent text-neutral-200 text-xs focus:outline-none cursor-pointer"
        >
          {SUPPORTED_LANGUAGES.map((l) => (
            <option key={l.code} value={l.code} className="bg-neutral-900 text-neutral-200">
              {l.flag} {l.name}
            </option>
          ))}
        </select>
      </div>

      <div className="w-full max-w-md space-y-6">
        {/* App Logo & Header */}
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center shadow-xl shadow-emerald-950/60 mx-auto">
            <Sparkles className="w-7 h-7 text-neutral-950" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-100">{t.appTitle}</h1>
          <p className="text-xs text-neutral-400 max-w-xs mx-auto">{t.auth.welcomeSubtitle}</p>
        </div>

        {/* Main Card */}
        <div className="bg-neutral-900/80 border border-neutral-800 rounded-3xl p-6 sm:p-7 shadow-2xl backdrop-blur-sm space-y-5">
          {/* Google SSO Button */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 py-3 px-4 rounded-xl bg-neutral-950 hover:bg-neutral-800/80 border border-neutral-700/80 text-xs font-semibold text-neutral-100 transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer shadow-sm"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
            ) : (
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
            )}
            <span>{t.auth.continueWithGoogle}</span>
          </button>

          {error && (
            <div className="flex items-start gap-2 p-2.5 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-300 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
              <span className="leading-tight">{error}</span>
            </div>
          )}

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-neutral-500">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>Dunhas SSO &amp; Cloudflare D1 Sync (auth.dunhas.com)</span>
          </div>

          <div className="pt-2 border-t border-neutral-800 text-center">
            <button
              type="button"
              onClick={continueAsGuest}
              className="w-full py-2 px-3 rounded-xl bg-neutral-950 hover:bg-neutral-800/80 border border-neutral-800 text-neutral-300 hover:text-white text-xs font-medium transition-colors cursor-pointer"
            >
              {t.auth.continueAsGuest}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
