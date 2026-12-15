import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import { useTranslation } from '../i18n/LanguageContext';
import { DEFAULT_DEMO_ADMIN_PIN } from '../storage/offlineDb';

interface AdminAuthModalProps {
  isOpen: boolean;
  firmName: string;
  isDefaultPin: boolean;
  onVerifyPin: (pin: string) => Promise<boolean>;
  onSuccess: () => void;
  onClose: () => void;
}

export const AdminAuthModal: React.FC<AdminAuthModalProps> = ({
  isOpen,
  firmName,
  isDefaultPin,
  onVerifyPin,
  onSuccess,
  onClose,
}) => {
  const { t } = useTranslation();
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setPin('');
    setShowPin(false);
    setError(null);
    setVerifying(false);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) {
      setError(t('auth.errEmpty'));
      return;
    }

    setVerifying(true);
    setError(null);
    try {
      const valid = await onVerifyPin(pin);
      if (!valid) {
        setError(t('auth.errInvalid'));
        return;
      }
      onSuccess();
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-auth-title"
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[#FBF9F5] dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] shadow-2xl p-5 sm:p-6 text-[#1C1917] dark:text-[#F5F3EE]">
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#E5DEC9] dark:border-[#2B3340]">
          <div>
            <div className="flex items-center gap-2">
              <Lock
                className="w-4 h-4 shrink-0"
                style={{ color: 'var(--brand-accent-text)' }}
                aria-hidden="true"
              />
              <h2
                id="admin-auth-title"
                className="font-editorial text-2xl font-semibold text-[#1C1917] dark:text-[#F5F3EE]"
              >
                {t('auth.title')}
              </h2>
            </div>
            <p className="text-xs text-[#57534E] dark:text-[#B4BCC8] mt-1">
              {t('auth.subtitle', { firm: firmName })}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="min-h-[40px] min-w-[40px] rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#232A36] flex items-center justify-center text-[#1C1917] dark:text-[#F5F3EE] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Clear prototype testing PIN note */}
        <div className="mt-4 rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-[#F2EDE4]/70 dark:bg-[#1C222B] p-3.5 flex items-start justify-between gap-3">
          <div className="text-xs text-[#44403C] dark:text-[#B4BCC8] leading-relaxed">
            <div className="font-semibold text-[#1C1917] dark:text-[#F5F3EE] flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {isDefaultPin ? t('auth.defaultPinTitle') : t('auth.customPinTitle')}
              </span>
            </div>
            <p className="mt-0.5">
              {isDefaultPin ? (
                <>
                  {t('auth.defaultPinDesc')}{' '}
                  <code className="font-mono font-semibold text-[#1C1917] dark:text-[#F5F3EE] px-1.5 py-0.5 rounded bg-white dark:bg-[#0E1116] border border-[#D8CFBE] dark:border-[#2B3340]">
                    {DEFAULT_DEMO_ADMIN_PIN}
                  </code>{' '}
                  {t('auth.defaultPinTail')}
                </>
              ) : (
                t('auth.customPinDesc')
              )}
            </p>
          </div>

          {isDefaultPin && (
            <button
              type="button"
              onClick={() => {
                setPin(DEFAULT_DEMO_ADMIN_PIN);
                setError(null);
              }}
              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] hover:bg-[#FBF9F5] dark:hover:bg-[#232A36] text-[11px] font-semibold text-[#1C1917] dark:text-[#F5F3EE] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('auth.useDefault')}
            </button>
          )}
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="admin-pin-input"
              className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
            >
              {t('auth.pinLabel')}
            </label>
            <div className="relative">
              <input
                id="admin-pin-input"
                type={showPin ? 'text' : 'password'}
                inputMode="text"
                autoComplete="current-password"
                autoFocus
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value);
                  setError(null);
                }}
                placeholder={t('auth.pinPh')}
                className="w-full min-h-[44px] pl-3.5 pr-11 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#0E1116] text-sm font-mono text-[#1C1917] dark:text-[#F5F3EE] placeholder:font-sans placeholder:text-[#A8A29E] dark:placeholder:text-[#6E7681] focus:outline-none focus:border-[#1C1917] dark:focus:border-[#94A3B8]"
              />
              <button
                type="button"
                onClick={() => setShowPin((prev) => !prev)}
                aria-label={showPin ? t('admin.hideService') : t('admin.showService')}
                className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-[#57534E] dark:text-[#B4BCC8] hover:text-[#1C1917] dark:hover:text-[#F5F3EE] cursor-pointer"
              >
                {showPin ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5]"
            >
              {error}
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#232A36] text-xs sm:text-sm font-medium text-[#57534E] dark:text-[#B4BCC8] cursor-pointer"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={verifying}
              className="min-h-[44px] px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              style={{
                backgroundColor: 'var(--brand-primary)',
                color: 'var(--brand-on-primary)',
              }}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{verifying ? t('auth.verifying') : t('auth.unlock')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
