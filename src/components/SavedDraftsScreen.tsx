import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  FileEdit,
  FileText,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { WhiteLabelBrandConfig } from '../config/whiteLabelConfig';
import { useTranslation } from '../i18n/LanguageContext';
import {
  CachedServiceTemplate,
  OfflineSyncQueueItem,
  SavedDraftRecord,
} from '../storage/offlineDb';
import { downloadDraftAsDoc } from '../utils/documentExport';
import { ThemeMode } from '../utils/themeUtils';
import { LanguageToggle } from './LanguageToggle';
import { ThemeToggle } from './ThemeToggle';

interface SavedDraftsScreenProps {
  brand: WhiteLabelBrandConfig;
  themeMode: ThemeMode;
  onToggleTheme: () => void;
  isOnline: boolean;
  simulateOffline: boolean;
  onToggleSimulateOffline: (val: boolean) => void;
  savedDrafts: SavedDraftRecord[];
  syncQueue: OfflineSyncQueueItem[];
  cachedTemplates: CachedServiceTemplate[];
  isSyncingQueue: boolean;
  onSyncNow: () => Promise<void>;
  onOpenDraftInEditor: (record: SavedDraftRecord) => void;
  onDeleteDraft: (id: string) => Promise<void>;
  onDeleteQueueItem: (id: string) => Promise<void>;
  onClearAllClientData: () => Promise<void>;
  onBack: () => void;
}

export const SavedDraftsScreen: React.FC<SavedDraftsScreenProps> = ({
  brand,
  themeMode,
  onToggleTheme,
  isOnline,
  simulateOffline,
  onToggleSimulateOffline,
  savedDrafts,
  syncQueue,
  cachedTemplates,
  isSyncingQueue,
  onSyncNow,
  onOpenDraftInEditor,
  onDeleteDraft,
  onDeleteQueueItem,
  onClearAllClientData,
  onBack,
}) => {
  const { language, t, pick } = useTranslation();
  const [confirmWipe, setConfirmWipe] = useState(false);

  const pendingCount = syncQueue.filter(
    (item) => item.status === 'pending' || item.status === 'failed'
  ).length;

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleString(
        language === 'ne' ? 'ne-NP' : undefined,
        {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }
      );
    } catch {
      return iso;
    }
  };

  const formatDraftLang = (lang: SavedDraftRecord['draftLanguage']) => {
    if (lang === 'nepali') return t('ws.langNepali');
    if (lang === 'english') return t('ws.langEnglish');
    return t('ws.langBilingual');
  };

  return (
    <div className="min-h-screen bg-[#FBF9F5] dark:bg-[#0E1116] text-[#1C1917] dark:text-[#F5F3EE] flex flex-col">
      {/* Sticky Top Bar */}
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-[#FBF9F5]/95 dark:bg-[#0E1116]/95 backdrop-blur-md border-b border-[#E5DEC9] dark:border-[#2B3340]">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] hover:bg-[#F2EDE4] dark:hover:bg-[#212833] text-xs sm:text-sm font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t('common.back')}</span>
          </button>

          <h1 className="font-editorial text-lg sm:text-xl font-semibold text-[#1C1917] dark:text-[#F5F3EE] truncate">
            {t('drafts.title')}
          </h1>

          <div className="flex items-center gap-2 shrink-0">
            <LanguageToggle compact />
            <ThemeToggle themeMode={themeMode} onToggle={onToggleTheme} />

            {/* Explicit Online / Offline Status Badge */}
            <div
              className={`min-h-[36px] px-3 py-1 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                isOnline
                  ? 'bg-[#F0FDF4] dark:bg-[#132A1F] border-[#BBF7D0] dark:border-[#1E4D33] text-[#166534] dark:text-[#6EE7B7]'
                  : 'bg-[#FFFBEB] dark:bg-[#2B2212] border-[#FDE68A] dark:border-[#78350F] text-[#92400E] dark:text-amber-300'
              }`}
            >
              {isOnline ? (
                <>
                  <Wifi className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('common.online')}</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('common.offline')}</span>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8">
        {/* Offline Controls & Privacy Summary Strip */}
        <section className="bg-white dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] rounded-2xl p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-mono text-[#78716C] dark:text-[#8B949E] tabular-nums">
              {t('drafts.summaryStats', {
                firm: pick(brand.firmNameNe, brand.firmNameEn),
                drafts: savedDrafts.length,
                pending: pendingCount,
                cached: cachedTemplates.length,
              })}
            </div>
            <p className="text-sm text-[#44403C] dark:text-[#B4BCC8]">
              {t('drafts.privacyDesc')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleSimulateOffline(!simulateOffline)}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                simulateOffline
                  ? 'bg-[#FFFBEB] dark:bg-[#2B2212] border-[#F59E0B] text-[#92400E] dark:text-amber-300'
                  : 'bg-[#FBF9F5] dark:bg-[#0E1116] border-[#D8CFBE] dark:border-[#2B3340] text-[#1C1917] dark:text-[#F5F3EE] hover:bg-[#F2EDE4] dark:hover:bg-[#1C222B]'
              }`}
            >
              <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {simulateOffline ? t('drafts.exitOffline') : t('drafts.testOffline')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void onSyncNow()}
              disabled={!isOnline || isSyncingQueue || pendingCount === 0}
              className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--brand-primary)',
                color: 'var(--brand-on-primary)',
              }}
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isSyncingQueue ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>
                {isSyncingQueue
                  ? t('drafts.syncing')
                  : t('drafts.syncNow', { count: pendingCount })}
              </span>
            </button>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* SAVED DRAFTS COLUMN */}
          <section className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-editorial text-2xl font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                {t('drafts.localHeading', { count: savedDrafts.length })}
              </h2>

              {savedDrafts.length > 0 && (
                <div>
                  {confirmWipe ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await onClearAllClientData();
                          setConfirmWipe(false);
                        }}
                        className="min-h-[36px] px-3 py-1 rounded-lg bg-[#991B1B] text-white text-xs font-semibold cursor-pointer"
                      >
                        {t('drafts.confirmWipe')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmWipe(false)}
                        className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] text-xs text-[#57534E] dark:text-[#B4BCC8] cursor-pointer"
                      >
                        {t('common.cancel')}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmWipe(true)}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#FCA5A5] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2B1416] text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t('drafts.wipeAll')}</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {savedDrafts.length === 0 ? (
              <div className="bg-white dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] rounded-2xl p-8 text-center">
                <FileText className="w-8 h-8 text-[#A8A29E] dark:text-[#6E7681] mx-auto mb-2" aria-hidden="true" />
                <p className="font-editorial text-xl font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                  {t('drafts.emptyTitle')}
                </p>
                <p className="text-xs text-[#57534E] dark:text-[#8B949E] mt-1 max-w-sm mx-auto">
                  {t('drafts.emptyDesc')}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {savedDrafts.map((record) => {
                  const title = pick(record.serviceTitleNe, record.serviceTitleEn);
                  return (
                    <article
                      key={record.id}
                      className="bg-white dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] rounded-2xl p-4 sm:p-5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-[11px] text-[#78716C] dark:text-[#8B949E] tabular-nums flex flex-wrap items-center gap-2">
                            <span className="font-mono font-medium text-[#57534E] dark:text-[#B4BCC8]">
                              {record.draft.referenceCode}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{formatDraftLang(record.draftLanguage)}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatDate(record.updatedAt)}</span>
                          </div>
                          <h3 className="font-editorial text-xl font-semibold text-[#1C1917] dark:text-[#F5F3EE] mt-1">
                            {title}
                          </h3>
                          <p className="text-xs text-[#57534E] dark:text-[#B4BCC8]">
                            {t('drafts.clientLabel')}{' '}
                            <strong className="text-[#1C1917] dark:text-[#F5F3EE]">
                              {record.clientName || t('common.unnamedClient')}
                            </strong>{' '}
                            · {record.brandName}
                          </p>
                        </div>

                        <span
                          className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg border shrink-0 ${
                            record.syncStatus === 'synced'
                              ? 'bg-[#F0FDF4] dark:bg-[#132A1F] border-[#BBF7D0] dark:border-[#1E4D33] text-[#166534] dark:text-[#6EE7B7]'
                              : record.syncStatus === 'pending-sync'
                                ? 'bg-[#FFFBEB] dark:bg-[#2B2212] border-[#FDE68A] dark:border-[#78350F] text-[#92400E] dark:text-amber-300'
                                : 'bg-[#F2EDE4] dark:bg-[#1C222B] border-[#D8CFBE] dark:border-[#2B3340] text-[#44403C] dark:text-[#B4BCC8]'
                          }`}
                        >
                          {record.syncStatus === 'synced'
                            ? t('drafts.statusSynced')
                            : record.syncStatus === 'pending-sync'
                              ? t('drafts.statusPending')
                              : t('drafts.statusLocal')}
                        </span>
                      </div>

                      <div className="pt-3 border-t border-[#EFE9DC] dark:border-[#2B3340] flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenDraftInEditor(record)}
                            className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            style={{
                              backgroundColor: 'var(--brand-tint)',
                              color: 'var(--brand-accent-text)',
                            }}
                          >
                            <FileEdit className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t('drafts.openInEditor')}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              downloadDraftAsDoc(
                                {
                                  ...record.draft,
                                  showLetterhead: record.showLetterhead,
                                },
                                brand
                              )
                            }
                            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] hover:bg-[#F2EDE4] dark:hover:bg-[#1C222B] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>.doc</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => void onDeleteDraft(record.id)}
                          aria-label={`${t('common.delete')} — ${record.clientName || title}`}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#FCA5A5] dark:border-[#7F1D1D] bg-white dark:bg-[#161B22] hover:bg-[#FEF2F2] dark:hover:bg-[#2B1416] text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t('common.delete')}</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* OFFLINE SYNC QUEUE COLUMN */}
          <section className="lg:col-span-5 space-y-4">
            <h2 className="font-editorial text-2xl font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
              {t('drafts.queueHeading', { count: syncQueue.length })}
            </h2>

            {syncQueue.length === 0 ? (
              <div className="bg-white dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] rounded-2xl p-6 text-center">
                <CheckCircle2
                  className="w-7 h-7 mx-auto mb-2"
                  style={{ color: 'var(--brand-accent-text)' }}
                  aria-hidden="true"
                />
                <p className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                  {t('drafts.queueEmptyTitle')}
                </p>
                <p className="text-xs text-[#57534E] dark:text-[#8B949E] mt-1">
                  {t('drafts.queueEmptyDesc')}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {syncQueue.map((item) => (
                  <div
                    key={item.id}
                    className="bg-white dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] rounded-2xl p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11px] font-mono text-[#78716C] dark:text-[#8B949E] tabular-nums">
                          {item.type === 'extract'
                            ? t('drafts.queuePhotoExtract')
                            : t('drafts.queueAiDraft')}{' '}
                          · {formatDate(item.createdAt)}
                        </div>
                        <p className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F3EE] mt-0.5 truncate">
                          {item.title}
                        </p>
                      </div>

                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border shrink-0 inline-flex items-center gap-1 ${
                          item.status === 'synced'
                            ? 'bg-[#F0FDF4] dark:bg-[#132A1F] border-[#BBF7D0] dark:border-[#1E4D33] text-[#166534] dark:text-[#6EE7B7]'
                            : item.status === 'failed'
                              ? 'bg-[#FEF2F2] dark:bg-[#2B1416] border-[#FCA5A5] dark:border-[#7F1D1D] text-[#991B1B] dark:text-[#FCA5A5]'
                              : 'bg-[#FFFBEB] dark:bg-[#2B2212] border-[#FDE68A] dark:border-[#78350F] text-[#92400E] dark:text-amber-300'
                        }`}
                      >
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        <span>
                          {item.status === 'synced'
                            ? t('drafts.statusSynced')
                            : t('drafts.statusPending')}
                        </span>
                      </span>
                    </div>

                    {item.errorMessage && (
                      <p className="text-xs text-[#991B1B] dark:text-[#FCA5A5]">{item.errorMessage}</p>
                    )}

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => void onDeleteQueueItem(item.id)}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#E5DEC9] dark:border-[#2B3340] hover:border-[#FCA5A5] hover:bg-[#FEF2F2] dark:hover:bg-[#2B1416] text-[11px] font-medium text-[#57534E] dark:text-[#B4BCC8] hover:text-[#991B1B] dark:hover:text-[#FCA5A5] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                        <span>{t('common.remove')}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};
