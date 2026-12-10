import { useState } from 'react';
import { Check, Copy, Crown, KeyRound, ShieldCheck, X } from 'lucide-react';
import type { Language, Translations } from '../i18n/translations';
import {
  activateCode,
  completeOneTimePurchase,
  type LicenseState,
} from '../license/licenseManager';
import { GrosvaletLogo } from './GrosvaletLogo';

interface LicenseModalProps {
  open: boolean;
  locked: boolean;
  lang: Language;
  t: Translations;
  license: LicenseState;
  onLicenseChange: (next: LicenseState) => void;
  onClose: () => void;
}

export function LicenseModal({
  open,
  locked,
  lang,
  t,
  license,
  onLicenseChange,
  onClose,
}: LicenseModalProps) {
  const [email, setEmail] = useState(license.email ?? '');
  const [personalInput, setPersonalInput] = useState('');
  const [vipInput, setVipInput] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const isPaidOrVip = license.tier === 'personal' || license.tier === 'vip';

  const handlePurchase = (e: React.FormEvent) => {
    e.preventDefault();
    const { state } = completeOneTimePurchase(email);
    onLicenseChange(state);
    setFeedback({ kind: 'success', message: t.buyOnceSuccess });
  };

  const handlePersonalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = activateCode(personalInput);
    if (res.ok) {
      onLicenseChange(res.state);
      setFeedback({
        kind: 'success',
        message: res.kind === 'vip' ? t.vipActivated : t.codeActivated,
      });
      setPersonalInput('');
    } else {
      setFeedback({ kind: 'error', message: t.codeInvalid });
    }
  };

  const handleVipSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = activateCode(vipInput);
    if (res.ok) {
      onLicenseChange(res.state);
      setFeedback({
        kind: 'success',
        message: res.kind === 'vip' ? t.vipActivated : t.codeActivated,
      });
      setVipInput('');
    } else {
      setFeedback({ kind: 'error', message: t.codeInvalid });
    }
  };

  const handleCopyCode = () => {
    if (!license.code) return;
    navigator.clipboard?.writeText(license.code).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="license-modal-title"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-[#121722] border border-[#d9b366]/25 shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-5 border-b border-white/10">
          <div className="flex items-center gap-4 min-w-0">
            <GrosvaletLogo />
            <div className="hidden sm:block h-7 w-px bg-white/10" aria-hidden="true" />
            <div className="min-w-0">
              <h2
                id="license-modal-title"
                className="font-display text-lg font-bold text-[#f4eee2] truncate"
              >
                {t.licenseModalTitle}
              </h2>
              <p className="text-xs text-[#9aa5b8] truncate">{t.licenseModalSubtitle}</p>
            </div>
          </div>
          {!locked && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="p-2 rounded-lg text-[#9aa5b8] hover:text-white hover:bg-white/10 transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto chess-scroll">
          {/* Current Status Summary */}
          <div className="rounded-xl bg-[#181f2e] border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#f4eee2]">
                {license.tier === 'vip' ? (
                  <Crown className="w-4 h-4 text-[#e5c57f] shrink-0" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-[#d9b366] shrink-0" />
                )}
                <span>
                  {license.tier === 'vip'
                    ? t.vipActiveTitle
                    : license.tier === 'personal'
                    ? t.licenseActiveTitle
                    : license.tier === 'trial'
                    ? t.trialActiveTitle(license.daysLeft)
                    : t.trialExpiredTitle}
                </span>
              </div>
              <p className="text-xs text-[#a5b0c4] leading-relaxed">
                {license.tier === 'vip'
                  ? t.vipActiveDesc(license.code ?? '')
                  : license.tier === 'personal'
                  ? t.licenseActiveDesc(license.code ?? '')
                  : license.tier === 'trial'
                  ? t.trialActiveDesc
                  : t.trialExpiredDesc}
              </p>
            </div>

            {license.code && (
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-[#232c40] hover:bg-[#2c3750] border border-[#d9b366]/30 text-xs font-mono-tabular text-[#f1d596] transition-colors whitespace-nowrap shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? t.copied : license.code}</span>
              </button>
            )}
          </div>

          {feedback && (
            <div
              className={`rounded-lg px-4 py-3 text-xs font-medium border ${
                feedback.kind === 'success'
                  ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-200'
                  : 'bg-rose-950/70 border-rose-500/40 text-rose-200'
              }`}
            >
              {feedback.message}
            </div>
          )}

          {/* Purchase Card: One-Time 9 EUR / 9 USD */}
          {!isPaidOrVip && (
            <form
              onSubmit={handlePurchase}
              className="rounded-xl bg-[#181f2e] border border-[#d9b366]/30 p-5 space-y-4"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-[#f4eee2]">{t.buyOnceTitle}</h3>
                  <p className="text-xs text-[#a5b0c4] mt-0.5">{t.buyOnceDesc}</p>
                </div>
                <span className="font-display text-xl font-bold text-[#e5c57f] font-mono-tabular">
                  {t.buyOncePrice}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <div className="flex-1">
                  <label htmlFor="buyer-email" className="sr-only">
                    {t.buyOnceEmailLabel}
                  </label>
                  <input
                    id="buyer-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t.buyOnceEmailPlaceholder}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0e131d] border border-white/15 text-sm text-[#f4eee2] placeholder:text-[#6b768b] focus:outline-none focus:border-[#d9b366]"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-lg bg-[#d9b366] hover:bg-[#e5c57f] text-[#11151f] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.buyOnceCta}
                </button>
              </div>
            </form>
          )}

          {/* Code Redemption Grid: Personal Code & VIP Code */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <form
              onSubmit={handlePersonalSubmit}
              className="rounded-xl bg-[#161c29] border border-white/10 p-4 space-y-3"
            >
              <div className="flex items-center gap-2 text-sm font-medium text-[#f4eee2]">
                <KeyRound className="w-4 h-4 text-[#d9b366]" />
                <span>{t.personalCodeTitle}</span>
              </div>
              <input
                type="text"
                value={personalInput}
                onChange={(e) => setPersonalInput(e.target.value)}
                placeholder={t.personalCodePlaceholder}
                className="w-full px-3 py-2 rounded-lg bg-[#0d111a] border border-white/12 text-xs font-mono-tabular uppercase tracking-wider text-[#f4eee2] placeholder:text-[#667185] focus:outline-none focus:border-[#d9b366]"
              />
              <button
                type="submit"
                className="w-full px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-[#f4eee2] transition-colors cursor-pointer"
              >
                {t.personalCodeCta}
              </button>
            </form>

            <form
              onSubmit={handleVipSubmit}
              className="rounded-xl bg-[#161c29] border border-white/10 p-4 space-y-3"
            >
              <div className="flex items-center gap-2 text-sm font-medium text-[#f4eee2]">
                <Crown className="w-4 h-4 text-[#e5c57f]" />
                <span>{t.vipCodeTitle}</span>
              </div>
              <input
                type="text"
                value={vipInput}
                onChange={(e) => setVipInput(e.target.value)}
                placeholder={t.vipCodePlaceholder}
                className="w-full px-3 py-2 rounded-lg bg-[#0d111a] border border-white/12 text-xs font-mono-tabular uppercase tracking-wider text-[#f4eee2] placeholder:text-[#667185] focus:outline-none focus:border-[#d9b366]"
              />
              <button
                type="submit"
                className="w-full px-4 py-2 rounded-lg bg-[#d9b366]/18 hover:bg-[#d9b366]/28 border border-[#d9b366]/35 text-xs font-semibold text-[#f1d596] transition-colors cursor-pointer"
              >
                {t.vipCodeCta}
              </button>
            </form>
          </div>

          {/* Footer info */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10 text-xs text-[#8b96aa]">
            <span>
              {t.cloudflareReady} ·{' '}
              <a
                href="https://grosvalet.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#d9b366] hover:underline"
              >
                grosvalet.com
              </a>
            </span>
            {!locked && (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded-lg bg-white/8 hover:bg-white/14 text-[#f4eee2] font-medium transition-colors whitespace-nowrap cursor-pointer"
              >
                {license.tier === 'trial'
                  ? t.continueTrial
                  : lang === 'fr'
                  ? 'Retour au plateau'
                  : 'Back to board'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
