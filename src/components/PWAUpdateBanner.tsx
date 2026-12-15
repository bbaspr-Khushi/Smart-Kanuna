import React from 'react';
import { RefreshCw, CheckCircle2, X, AlertTriangle } from 'lucide-react';
import { useTranslation } from '../i18n/LanguageContext';

interface PWAUpdateBannerProps {
  needRefresh: boolean;
  offlineReady: boolean;
  updating: boolean;
  hasPendingOrUnsavedWork: boolean;
  onApplyUpdate: () => void;
  onDismissUpdate: () => void;
  onDismissOfflineReady: () => void;
}

export const PWAUpdateBanner: React.FC<PWAUpdateBannerProps> = ({
  needRefresh,
  offlineReady,
  updating,
  hasPendingOrUnsavedWork,
  onApplyUpdate,
  onDismissUpdate,
  onDismissOfflineReady,
}) => {
  const { language } = useTranslation();

  if (!needRefresh && !offlineReady) return null;

  if (needRefresh) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 max-w-sm rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FFFFFF] dark:bg-[#161B22] p-4 shadow-xl text-[#1C1917] dark:text-[#F5F3EE]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <RefreshCw
              className={`w-4 h-4 mt-0.5 shrink-0 ${updating ? 'animate-spin' : ''}`}
              style={{ color: 'var(--brand-accent-text)' }}
              aria-hidden="true"
            />
            <div>
              <p className="text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                {language === 'ne'
                  ? 'Smart Kanuna को नयाँ संस्करण उपलब्ध छ'
                  : 'New version of Smart Kanuna is ready'}
              </p>
              <p className="text-[11px] text-[#57534E] dark:text-[#B4BCC8] mt-1 leading-relaxed">
                {hasPendingOrUnsavedWork
                  ? language === 'ne'
                    ? 'तपाईंको अफलाइन परिवर्तनहरू सुरक्षित छन्। अपडेट गर्दा हालको काम पूरा भएपछि मात्र रिफ्रेस हुनेछ।'
                    : 'Your local offline changes are preserved in IndexedDB. Apply update when ready without losing queued edits.'
                  : language === 'ne'
                  ? 'सुधारिएका अफलाइन तथा सुरक्षा सुविधाहरू लागू गर्न अपडेट गर्नुहोस्।'
                  : 'Reload safely to apply the latest offline & security enhancements.'}
              </p>
              {hasPendingOrUnsavedWork && (
                <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[#B45309] dark:text-[#FCD34D]">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {language === 'ne'
                      ? 'प्रतीक्षारत अफलाइन परिवर्तन सुरक्षित रहनेछ'
                      : 'Pending offline queue will remain intact'}
                  </span>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onDismissUpdate}
            aria-label="Close"
            className="p-1 rounded-lg text-[#78716C] hover:text-[#1C1917] dark:hover:text-[#F5F3EE] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onDismissUpdate}
            className="min-h-[34px] px-3 py-1 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] text-xs font-medium text-[#57534E] dark:text-[#B4BCC8] hover:bg-[#F2EDE4] dark:hover:bg-[#1C222B] cursor-pointer whitespace-nowrap shrink-0"
          >
            {language === 'ne' ? 'पछि गर्ने' : 'Later'}
          </button>
          <button
            type="button"
            disabled={updating}
            onClick={onApplyUpdate}
            className="min-h-[34px] px-3.5 py-1 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
            style={{
              backgroundColor: 'var(--brand-primary)',
              color: 'var(--brand-on-primary)',
            }}
          >
            {updating
              ? language === 'ne'
                ? 'अपडेट हुँदैछ...'
                : 'Updating...'
              : language === 'ne'
              ? 'अहिले अपडेट गर्नुहोस्'
              : 'Update Now'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="fixed bottom-4 right-4 z-40 max-w-xs rounded-xl border border-[#BBF7D0] dark:border-[#1E4D33] bg-[#F0FDF4] dark:bg-[#132A1F] px-3.5 py-2.5 shadow-md text-xs text-[#166534] dark:text-[#6EE7B7] flex items-center justify-between gap-2.5"
    >
      <div className="flex items-center gap-2">
        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>
          {language === 'ne'
            ? 'Smart Kanuna अफलाइन प्रयोगका लागि तयार छ'
            : 'Smart Kanuna is cached for offline use'}
        </span>
      </div>
      <button
        type="button"
        onClick={onDismissOfflineReady}
        aria-label="Dismiss"
        className="p-0.5 rounded hover:opacity-75 cursor-pointer"
      >
        <X className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  );
};
