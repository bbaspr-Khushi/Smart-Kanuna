import React, { useState } from 'react';
import {
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import { useAuthSession } from '../context/AuthSessionContext';
import { useTranslation } from '../i18n/LanguageContext';

interface ChamberAuthGateProps {
  isOnline: boolean;
  onBackToPortal?: () => void;
  children: React.ReactNode;
}

export const ChamberAuthGate: React.FC<ChamberAuthGateProps> = ({
  isOnline,
  onBackToPortal,
  children,
}) => {
  const { language } = useTranslation();
  const {
    authReady,
    session,
    deviceSession,
    isLocked,
    isSessionExpired,
    accessDeniedReason,
    authLoading,
    authError,
    signInWithGoogle,
    signOutSession,
    setupOfflinePin,
    unlockWithOfflinePin,
  } = useAuthSession();

  const [pinInput, setPinInput] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [submittingPin, setSubmittingPin] = useState(false);

  if (!authReady) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6">
        <div className="rounded-2xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] px-6 py-5 text-sm text-[#57534E] dark:text-[#B4BCC8]">
          {language === 'ne'
            ? 'प्रमाणीकरण र स्थानीय भण्डारण जाँच हुँदैछ...'
            : 'Verifying chamber authentication and offline store...'}
        </div>
      </div>
    );
  }

  // Case 1: Access denied / uninvited email
  if (accessDeniedReason) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-[#FCA5A5] dark:border-[#7F1D1D] bg-white dark:bg-[#161B22] p-6 shadow-sm">
          <div className="flex items-center gap-2.5 text-[#991B1B] dark:text-[#FCA5A5]">
            <ShieldAlert className="w-5 h-5 shrink-0" aria-hidden="true" />
            <h2 className="font-editorial text-xl font-semibold">
              {language === 'ne' ? 'पहुँच अनुमति आवश्यक छ' : 'Chamber Authorization Required'}
            </h2>
          </div>
          <p className="mt-3 text-sm text-[#44403C] dark:text-[#B4BCC8] leading-relaxed">
            {accessDeniedReason}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            {onBackToPortal && (
              <button
                type="button"
                onClick={onBackToPortal}
                className="min-h-[40px] px-4 py-2 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] cursor-pointer"
              >
                {language === 'ne' ? 'पोर्टलमा फर्कनुहोस्' : 'Back to Portal'}
              </button>
            )}
            <button
              type="button"
              onClick={() => void signOutSession()}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#991B1B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              {language === 'ne' ? 'अर्को खाताबाट प्रवेश' : 'Switch Account'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Case 2: No active session and no offline authorized device profile
  if (!session && !deviceSession) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] p-6 shadow-sm">
          <div className="flex items-center gap-2.5">
            <ShieldCheck
              className="w-5 h-5 shrink-0"
              style={{ color: 'var(--brand-accent-text)' }}
              aria-hidden="true"
            />
            <h2 className="font-editorial text-2xl font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
              {language === 'ne'
                ? 'Smart Kanuna कार्यालय प्रवेश'
                : 'Smart Kanuna Chamber Sign-In'}
            </h2>
          </div>
          <p className="mt-2.5 text-sm text-[#57534E] dark:text-[#B4BCC8] leading-relaxed">
            {language === 'ne'
              ? 'ग्राहक, मुद्दा, पेशी पात्रो, र कागजात भण्डारण सुरक्षित रूपमा प्रयोग गर्न आफ्नो अधिकृत Google खाताबाट साइन इन गर्नुहोस्। एकपटक साइन इन गरेपछि अफलाइन पिन सेट गरी इन्टरनेट बिना पनि काम गर्न सकिन्छ।'
              : 'Sign in with your authorized chamber Google account to access Clients, Cases, Hearings, Documents, and Billing. After initial authorization, you can set an Offline PIN to work securely without internet.'}
          </p>

          {!isOnline && (
            <div className="mt-4 rounded-xl border border-[#FDE68A] dark:border-[#92400E] bg-[#FFFBEB] dark:bg-[#451A03]/40 p-3 flex items-start gap-2 text-xs text-[#92400E] dark:text-[#FCD34D]">
              <WifiOff className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {language === 'ne'
                  ? 'यो उपकरणमा अहिलेसम्म कुनै अधिकृत अफलाइन सत्र छैन। पहिलो पटक प्रमाणित गर्न इन्टरनेट जडान आवश्यक छ।'
                  : 'No authorized offline profile exists on this device yet. Connect to the internet for initial verification.'}
              </span>
            </div>
          )}

          {authError && (
            <p className="mt-3 text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5]">
              {authError}
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5">
            {onBackToPortal && (
              <button
                type="button"
                onClick={onBackToPortal}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] text-xs font-medium text-[#57534E] dark:text-[#B4BCC8] cursor-pointer"
              >
                {language === 'ne' ? 'सार्वजनिक पोर्टलमा जानुहोस्' : 'Back to Public Portal'}
              </button>
            )}
            <button
              type="button"
              disabled={!isOnline || authLoading}
              onClick={() => void signInWithGoogle()}
              className="min-h-[42px] px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--brand-primary)',
                color: 'var(--brand-on-primary)',
              }}
            >
              <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {authLoading
                  ? language === 'ne'
                    ? 'प्रमाणीकरण हुँदैछ...'
                    : 'Signing in...'
                  : language === 'ne'
                  ? 'Google बाट साइन इन गर्नुहोस्'
                  : 'Sign In with Google'}
              </span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Case 3: First-time Offline PIN Setup required after online Google login
  if (session?.needsPinSetup) {
    const handlePinCreate = async (e: React.FormEvent) => {
      e.preventDefault();
      if (pinInput.trim() !== confirmPin.trim()) {
        setPinError(
          language === 'ne' ? 'दुवै पिन मेल खाएनन्।' : 'PIN entries do not match.'
        );
        return;
      }
      setSubmittingPin(true);
      setPinError(null);
      const res = await setupOfflinePin(pinInput);
      setSubmittingPin(false);
      if (!res.ok) {
        setPinError(res.error || 'Could not configure PIN.');
      } else {
        setPinInput('');
        setConfirmPin('');
      }
    };

    return (
      <div className="min-h-[70vh] flex items-center justify-center p-6">
        <form
          onSubmit={(e) => void handlePinCreate(e)}
          className="max-w-md w-full rounded-2xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] p-6 shadow-sm space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <KeyRound
              className="w-5 h-5 shrink-0"
              style={{ color: 'var(--brand-accent-text)' }}
              aria-hidden="true"
            />
            <h2 className="font-editorial text-2xl font-semibold">
              {language === 'ne'
                ? 'अफलाइन उपकरण पिन सेट गर्नुहोस्'
                : 'Set Offline Device PIN'}
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#B4BCC8] leading-relaxed">
            {language === 'ne'
              ? `स्वागत छ, ${session.displayName}। इन्टरनेट नभएको बेला वा सत्र म्याद सकिँदा सुरक्षित अनलक गर्न कम्तीमा ६ अक्षर/अंकको व्यक्तिगत पिन सेट गर्नुहोस्।`
              : `Welcome, ${session.displayName}. Set a personal 6+ character PIN (stored locally using salted PBKDF2) to unlock Smart Kanuna when offline or when your session locks.`}
          </p>

          <div>
            <label className="block text-xs font-medium mb-1">
              {language === 'ne' ? 'नयाँ अफलाइन पिन (६+ अंक/अक्षर)' : 'New Offline PIN (6+ chars)'}
            </label>
            <input
              type="password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm font-mono"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">
              {language === 'ne' ? 'पिन पुनः पुष्टि गर्नुहोस्' : 'Confirm Offline PIN'}
            </label>
            <input
              type="password"
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm font-mono"
              required
            />
          </div>

          {pinError && (
            <p className="text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5]">
              {pinError}
            </p>
          )}

          <button
            type="submit"
            disabled={submittingPin}
            className="w-full min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-60"
            style={{
              backgroundColor: 'var(--brand-primary)',
              color: 'var(--brand-on-primary)',
            }}
          >
            {submittingPin
              ? language === 'ne'
                ? 'सुरक्षित गरिँदै...'
                : 'Securing Device...'
              : language === 'ne'
              ? 'पिन सुरक्षित गरी अगाडि बढ्नुहोस्'
              : 'Save Offline PIN & Enter'}
          </button>
        </form>
      </div>
    );
  }

  // Case 4: Session locked or offline session expired -> require verified PIN unlock or online login
  if (isLocked) {
    const activeEmail = session?.email || deviceSession?.email || '';
    const activeRole = session?.role || deviceSession?.role || 'paralegal_staff';

    const handleUnlock = async (e: React.FormEvent) => {
      e.preventDefault();
      setSubmittingPin(true);
      setPinError(null);
      const res = await unlockWithOfflinePin(pinInput);
      setSubmittingPin(false);
      if (!res.ok) {
        setPinError(res.error || 'Unlock failed.');
      } else {
        setPinInput('');
      }
    };

    return (
      <div className="min-h-[70vh] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] p-6 shadow-sm">
          <div className="flex items-center gap-2.5">
            <Lock
              className="w-5 h-5 shrink-0"
              style={{ color: 'var(--brand-accent-text)' }}
              aria-hidden="true"
            />
            <h2 className="font-editorial text-2xl font-semibold">
              {isSessionExpired
                ? language === 'ne'
                  ? 'सत्र म्याद सकियो — पुनः प्रमाणीकरण'
                  : 'Offline Session Expired — Re-Authenticate'
                : language === 'ne'
                ? 'कार्यालय स्क्रिन लक गरिएको छ'
                : 'Chamber Session Locked'}
            </h2>
          </div>

          <p className="mt-2 text-xs sm:text-sm text-[#57534E] dark:text-[#B4BCC8] leading-relaxed">
            {activeEmail} · {activeRole.replace('_', ' ')}
          </p>
          <p className="mt-1 text-xs text-[#78716C] dark:text-[#8B949E]">
            {isSessionExpired
              ? language === 'ne'
                ? 'सुरक्षा नीतिका कारण अफलाइन सत्र म्याद सकिएको छ। काम जारी राख्न आफ्नो प्रमाणित अफलाइन पिन प्रविष्ट गर्नुहोस् वा अनलाइन साइन इन गर्नुहोस्।'
                : 'Your offline authorization window has expired. Verify your Offline Device PIN for an audited grace extension or re-authenticate online.'
              : language === 'ne'
              ? 'गोपनीय कानुनी अभिलेख खोल्न आफ्नो अफलाइन पिन प्रविष्ट गर्नुहोस्।'
              : 'Enter your PBKDF2-verified Offline Device PIN to unlock confidential chamber records.'}
          </p>

          <form onSubmit={(e) => void handleUnlock(e)} className="mt-4 space-y-3">
            <input
              type="password"
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                setPinError(null);
              }}
              placeholder={
                language === 'ne' ? 'अफलाइन पिन प्रविष्ट गर्नुहोस्' : 'Enter Offline Device PIN'
              }
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm font-mono"
              autoFocus
              required
            />

            {pinError && (
              <p className="text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5]">
                {pinError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {isOnline && (
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] cursor-pointer"
                >
                  {language === 'ne' ? 'Google पुनः साइन इन' : 'Re-verify Online'}
                </button>
              )}
              <button
                type="submit"
                disabled={submittingPin}
                className="min-h-[42px] px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold ml-auto cursor-pointer disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--brand-primary)',
                  color: 'var(--brand-on-primary)',
                }}
              >
                {submittingPin
                  ? language === 'ne'
                    ? 'जाँच हुँदैछ...'
                    : 'Verifying...'
                  : language === 'ne'
                  ? 'अनलक गर्नुहोस्'
                  : 'Unlock Chamber'}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
