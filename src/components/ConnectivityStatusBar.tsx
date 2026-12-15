import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudOff,
  RefreshCw,
  Wifi,
  XCircle,
} from 'lucide-react';
import { useTranslation } from '../i18n/LanguageContext';

interface ConnectivityStatusBarProps {
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  failedCount: number;
  conflictCount: number;
  lastSyncedAt?: string;
  onSyncNow: () => void;
  onOpenConflictsOrQueue?: () => void;
}

export const ConnectivityStatusBar: React.FC<ConnectivityStatusBarProps> = ({
  isOnline,
  isSyncing,
  pendingCount,
  failedCount,
  conflictCount,
  lastSyncedAt,
  onSyncNow,
  onOpenConflictsOrQueue,
}) => {
  const { language } = useTranslation();

  let statusLabel = 'ONLINE';
  let statusMessage =
    language === 'ne' ? 'सबै परिवर्तन सिंक भइसकेका छन्' : 'All changes synchronized';
  let toneClass =
    'bg-[#F0FDF4] dark:bg-[#132A1F]/80 border-[#BBF7D0] dark:border-[#1E4D33] text-[#166534] dark:text-[#6EE7B7]';
  let Icon = CheckCircle2;

  if (conflictCount > 0) {
    statusLabel = 'CONFLICT';
    statusMessage =
      language === 'ne'
        ? `${conflictCount} अभिलेख समीक्षा आवश्यक छ`
        : `${conflictCount} conflict review required`;
    toneClass =
      'bg-[#FFFBEB] dark:bg-[#451A03]/70 border-[#FDE68A] dark:border-[#92400E] text-[#92400E] dark:text-[#FCD34D]';
    Icon = AlertTriangle;
  } else if (isSyncing) {
    statusLabel = 'SYNCING';
    statusMessage =
      language === 'ne'
        ? 'तपाईंको डेटा सिंक हुँदैछ...'
        : 'Synchronizing your data...';
    toneClass =
      'bg-[#EFF6FF] dark:bg-[#172554]/70 border-[#BFDBFE] dark:border-[#1E3A8A] text-[#1D4ED8] dark:text-[#93C5FD]';
    Icon = RefreshCw;
  } else if (failedCount > 0) {
    statusLabel = 'SYNC FAILED';
    statusMessage =
      language === 'ne'
        ? `${failedCount} परिवर्तनमा ध्यान आवश्यक छ`
        : `${failedCount} changes need attention`;
    toneClass =
      'bg-[#FEF2F2] dark:bg-[#450A0A]/70 border-[#FECACA] dark:border-[#7F1D1D] text-[#991B1B] dark:text-[#FCA5A5]';
    Icon = XCircle;
  } else if (!isOnline) {
    statusLabel = 'OFFLINE';
    statusMessage =
      pendingCount > 0
        ? language === 'ne'
          ? `${pendingCount} परिवर्तन सिंक हुन बाँकी`
          : `${pendingCount} changes waiting to sync`
        : language === 'ne'
        ? 'अफलाइन मोड · स्थानीय IndexedDB सक्रिय छ'
        : 'Offline mode · Local IndexedDB active';
    toneClass =
      'bg-[#FFFBEB] dark:bg-[#451A03]/70 border-[#FDE68A] dark:border-[#92400E] text-[#92400E] dark:text-[#FCD34D]';
    Icon = CloudOff;
  } else if (pendingCount > 0) {
    statusLabel = 'ONLINE';
    statusMessage =
      language === 'ne'
        ? `${pendingCount} परिवर्तन सिंक प्रतीक्षामा`
        : `${pendingCount} changes waiting to sync`;
    Icon = Wifi;
  }

  const formattedLastSync = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString(language === 'ne' ? 'ne-NP' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <div className={`border-b px-3 sm:px-6 py-1.5 text-xs transition-colors ${toneClass}`}>
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Icon
            className={`w-3.5 h-3.5 shrink-0 ${isSyncing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span className="font-mono font-semibold tracking-tight whitespace-nowrap shrink-0">
            {statusLabel}
          </span>
          <span aria-hidden="true">|</span>
          <span className="truncate font-medium">{statusMessage}</span>
          {formattedLastSync && (
            <span className="hidden md:inline font-mono tabular-nums opacity-80 whitespace-nowrap shrink-0">
              · {language === 'ne' ? 'अन्तिम सिंक:' : 'Last sync:'} {formattedLastSync}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {(pendingCount > 0 || failedCount > 0 || conflictCount > 0) &&
            onOpenConflictsOrQueue && (
              <button
                type="button"
                onClick={onOpenConflictsOrQueue}
                className="underline font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                {conflictCount > 0
                  ? language === 'ne'
                    ? `द्वन्द्व (${conflictCount})`
                    : `Review (${conflictCount})`
                  : language === 'ne'
                  ? `सिंक लाम (${pendingCount + failedCount})`
                  : `Queue (${pendingCount + failedCount})`}
              </button>
            )}

          <button
            type="button"
            disabled={!isOnline || isSyncing}
            onClick={onSyncNow}
            className="min-h-[28px] px-2.5 py-0.5 rounded-md border border-current/25 bg-white/60 dark:bg-black/25 hover:bg-white dark:hover:bg-black/40 font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3 h-3 shrink-0 ${isSyncing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{language === 'ne' ? 'सिंक गर्नुहोस्' : 'Sync Now'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
