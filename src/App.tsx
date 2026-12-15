/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { WifiOff } from 'lucide-react';
import {
  DEFAULT_BRAND_ID,
  getBrandById,
} from './config/whiteLabelConfig';
import { SERVICES_CONFIG } from './config/servicesConfig';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useTranslation } from './i18n/LanguageContext';
import {
  applyBrandOverride,
  BrandOverrideRecord,
  CachedServiceTemplate,
  cacheServiceTemplates,
  clearAllSavedDrafts,
  clearAllServiceOverrides,
  clearSyncQueue,
  CustomServiceRecord,
  deleteBrandOverride,
  deleteCustomService,
  deleteSampleTemplate,
  deleteSavedDraft,
  deleteServiceOverride,
  deleteSyncItem,
  enqueueSyncItem,
  getBrandOverride,
  getCachedServiceTemplates,
  getSavedDraftById,
  initializeAdminSecurity,
  listCustomServices,
  listSampleTemplates,
  listSavedDrafts,
  listServiceOverrides,
  listSyncQueue,
  OfflineSyncQueueItem,
  resetAdminPinToDefault,
  SampleTemplateRecord,
  saveBrandOverride,
  saveCustomService,
  SavedDraftRecord,
  saveDraftRecord,
  saveSampleTemplate,
  saveServiceOverride,
  ServiceOverrideRecord,
  updateAdminPin,
  updateSyncItem,
  verifyAdminPin,
} from './storage/offlineDb';
import { mergeServicesCatalog } from './utils/customServiceBuilder';
import {
  computeAdaptiveBrandTokens,
  persistAndApplyThemeMode,
  readInitialThemeMode,
  ThemeMode,
} from './utils/themeUtils';
import { AdminAuthModal } from './components/AdminAuthModal';
import { AdminDashboard } from './components/AdminDashboard';
import { HeaderBar } from './components/HeaderBar';
import { LandingPage } from './components/LandingPage';
import { LegalHelperWorkspace } from './components/LegalHelperWorkspace';
import { RightUtilityDock } from './components/RightUtilityDock';
import { SavedDraftsScreen } from './components/SavedDraftsScreen';
import { WhiteLabelSettingsModal } from './components/WhiteLabelSettingsModal';

const BRAND_STORAGE_KEY = 'whitelabel_legal_active_brand_id';

export default function App() {
  const { isOnline, simulateOffline, setSimulateOffline } = useOnlineStatus();
  const { language, t, pick } = useTranslation();

  const [themeMode, setThemeMode] = useState<ThemeMode>(() =>
    readInitialThemeMode()
  );

  const [activeBrandId, setActiveBrandId] = useState<string>(() => {
    try {
      const saved = window.localStorage.getItem(BRAND_STORAGE_KEY);
      return saved || DEFAULT_BRAND_ID;
    } catch {
      return DEFAULT_BRAND_ID;
    }
  });

  const [activeView, setActiveView] = useState<
    'landing' | 'workspace' | 'saved-drafts' | 'admin-dashboard'
  >('landing');
  const [returnView, setReturnView] = useState<'landing' | 'workspace'>('landing');
  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    SERVICES_CONFIG[0]?.id ?? 'sifaris'
  );
  const [activeDraftRecord, setActiveDraftRecord] =
    useState<SavedDraftRecord | null>(null);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [brandOverride, setBrandOverride] = useState<BrandOverrideRecord | null>(
    null
  );
  const [liveBrandPreview, setLiveBrandPreview] =
    useState<BrandOverrideRecord | null>(null);
  const [serviceOverrides, setServiceOverrides] = useState<
    ServiceOverrideRecord[]
  >([]);
  const [customServices, setCustomServices] = useState<CustomServiceRecord[]>([]);
  const [sampleTemplates, setSampleTemplates] = useState<SampleTemplateRecord[]>(
    []
  );
  const [savedDrafts, setSavedDrafts] = useState<SavedDraftRecord[]>([]);
  const [syncQueue, setSyncQueue] = useState<OfflineSyncQueueItem[]>([]);
  const [cachedTemplates, setCachedTemplates] = useState<CachedServiceTemplate[]>(
    []
  );
  const [isSyncingQueue, setIsSyncingQueue] = useState(false);
  const syncInFlightRef = useRef(false);

  // Admin session stays strictly in React memory (never persisted to storage)
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [isAdminAuthModalOpen, setIsAdminAuthModalOpen] = useState(false);
  const [adminSecurityMeta, setAdminSecurityMeta] = useState<{
    isDefaultPin: boolean;
    updatedAt: string;
  }>({
    isDefaultPin: true,
    updatedAt: new Date().toISOString(),
  });

  const baseBrand = getBrandById(activeBrandId);
  const activeBrandOverrideRecord =
    activeView === 'admin-dashboard' && isAdminAuthenticated && liveBrandPreview
      ? liveBrandPreview
      : brandOverride;
  const effectiveBrand = useMemo(
    () => applyBrandOverride(baseBrand, activeBrandOverrideRecord),
    [baseBrand, activeBrandOverrideRecord]
  );

  const visibleServices = useMemo(
    () =>
      mergeServicesCatalog(
        SERVICES_CONFIG,
        serviceOverrides,
        customServices,
        sampleTemplates,
        { includeHidden: false }
      ),
    [serviceOverrides, customServices, sampleTemplates]
  );

  const allServicesForAdmin = useMemo(
    () =>
      mergeServicesCatalog(
        SERVICES_CONFIG,
        serviceOverrides,
        customServices,
        sampleTemplates,
        { includeHidden: true }
      ),
    [serviceOverrides, customServices, sampleTemplates]
  );

  const adaptiveBrandTokens = useMemo(
    () =>
      computeAdaptiveBrandTokens(
        effectiveBrand.theme.primary,
        effectiveBrand.theme.secondary,
        themeMode
      ),
    [effectiveBrand.theme.primary, effectiveBrand.theme.secondary, themeMode]
  );

  // Sync light/dark class on <html> and persist preference in localStorage
  useEffect(() => {
    persistAndApplyThemeMode(themeMode);
  }, [themeMode]);

  const handleToggleTheme = useCallback(() => {
    setThemeMode((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  // Hydrate cached service templates, custom services, samples, drafts, sync queue, and admin PIN metadata
  useEffect(() => {
    let active = true;
    const initStorage = async () => {
      const [overrides, customList, samples, drafts, queue, adminMeta] =
        await Promise.all([
          listServiceOverrides(),
          listCustomServices(),
          listSampleTemplates(),
          listSavedDrafts(),
          listSyncQueue(),
          initializeAdminSecurity(),
        ]);
      const mergedServices = mergeServicesCatalog(
        SERVICES_CONFIG,
        overrides,
        customList,
        samples,
        { includeHidden: false }
      );
      await cacheServiceTemplates(mergedServices);
      const templates = await getCachedServiceTemplates();
      if (!active) return;
      setServiceOverrides(overrides);
      setCustomServices(customList);
      setSampleTemplates(samples);
      setCachedTemplates(templates);
      setSavedDrafts(drafts);
      setSyncQueue(queue);
      setAdminSecurityMeta(adminMeta);
    };
    void initStorage();
    return () => {
      active = false;
    };
  }, []);

  // Keep cached offline templates synced whenever visible services change
  useEffect(() => {
    let active = true;
    const syncTemplates = async () => {
      await cacheServiceTemplates(visibleServices);
      const templates = await getCachedServiceTemplates();
      if (active) setCachedTemplates(templates);
    };
    void syncTemplates();
    return () => {
      active = false;
    };
  }, [visibleServices]);

  // Load any local custom White-Label override for the currently active brand profile
  useEffect(() => {
    let active = true;
    const loadOverride = async () => {
      const override = await getBrandOverride(activeBrandId);
      if (active) setBrandOverride(override);
    };
    void loadOverride();
    return () => {
      active = false;
    };
  }, [activeBrandId]);

  // Dynamically inject adaptive white-label CSS variables onto :root & sync PWA theme-color
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--brand-primary', adaptiveBrandTokens.primaryFill);
    root.style.setProperty('--brand-secondary', effectiveBrand.theme.secondary);
    root.style.setProperty('--brand-accent-text', adaptiveBrandTokens.accentText);
    root.style.setProperty(
      '--brand-secondary-text',
      adaptiveBrandTokens.secondaryAccentText
    );
    root.style.setProperty('--brand-on-primary', adaptiveBrandTokens.onPrimary);
    root.style.setProperty('--brand-tint', adaptiveBrandTokens.primaryTint);
    root.style.setProperty(
      '--brand-secondary-tint',
      adaptiveBrandTokens.secondaryTint
    );

    const primaryTitle = pick(effectiveBrand.firmNameNe, effectiveBrand.firmNameEn);
    const secondaryTitle = pick(effectiveBrand.firmNameEn, effectiveBrand.firmNameNe);
    document.title =
      secondaryTitle !== primaryTitle
        ? `${primaryTitle} — ${secondaryTitle}`
        : primaryTitle;
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute(
        'content',
        themeMode === 'dark' ? '#0E1116' : effectiveBrand.theme.primary
      );
    }
    try {
      window.localStorage.setItem(BRAND_STORAGE_KEY, effectiveBrand.id);
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [effectiveBrand, adaptiveBrandTokens, themeMode, language, pick]);

  const refreshDraftsAndQueue = useCallback(async () => {
    const [drafts, queue] = await Promise.all([
      listSavedDrafts(),
      listSyncQueue(),
    ]);
    setSavedDrafts(drafts);
    setSyncQueue(queue);
  }, []);

  const syncPendingQueue = useCallback(async () => {
    if (!isOnline || syncInFlightRef.current) return;
    const currentQueue = await listSyncQueue();
    const pendingItems = currentQueue.filter(
      (item) => item.status === 'pending' || item.status === 'failed'
    );
    if (pendingItems.length === 0) return;

    syncInFlightRef.current = true;
    setIsSyncingQueue(true);

    try {
      for (const item of pendingItems) {
        const syncingItem: OfflineSyncQueueItem = {
          ...item,
          status: 'syncing',
          lastAttemptAt: new Date().toISOString(),
        };
        await updateSyncItem(syncingItem);
        setSyncQueue(await listSyncQueue());

        try {
          if (item.type === 'extract') {
            const res = await fetch('/api/gemini/extract', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(item.payload),
            });
            if (!res.ok) {
              throw new Error('Extraction sync rejected by server');
            }
            await updateSyncItem({
              ...syncingItem,
              status: 'synced',
              errorMessage: undefined,
            });
          } else if (item.type === 'draft') {
            const res = await fetch('/api/gemini/draft', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(item.payload),
            });
            if (!res.ok) {
              throw new Error('Draft sync rejected by server');
            }
            const payload = await res.json();
            const d = payload.data ?? {};

            if (item.linkedDraftId) {
              const linked = await getSavedDraftById(item.linkedDraftId);
              if (linked) {
                await saveDraftRecord({
                  ...linked,
                  draft: {
                    referenceCode: d.referenceCode || linked.draft.referenceCode,
                    headingEn: d.headingEn ?? linked.draft.headingEn,
                    headingNe: d.headingNe ?? linked.draft.headingNe,
                    addressedTo: d.addressedTo ?? linked.draft.addressedTo,
                    bodyText: Array.isArray(d.bodyParagraphs)
                      ? d.bodyParagraphs.join('\n\n')
                      : linked.draft.bodyText,
                    clauses: Array.isArray(d.clauses)
                      ? d.clauses
                      : linked.draft.clauses,
                    signatoryLine:
                      d.signatoryLine || linked.draft.signatoryLine,
                  },
                  syncStatus: 'synced',
                  updatedAt: new Date().toISOString(),
                });
              }
            }

            await updateSyncItem({
              ...syncingItem,
              status: 'synced',
              errorMessage: undefined,
            });
          }
        } catch (err) {
          await updateSyncItem({
            ...syncingItem,
            status: 'failed',
            errorMessage:
              err instanceof Error ? err.message : 'Sync failed, will retry online.',
          });
        }
      }
      await refreshDraftsAndQueue();
    } finally {
      syncInFlightRef.current = false;
      setIsSyncingQueue(false);
    }
  }, [isOnline, refreshDraftsAndQueue]);

  // Automatically flush the offline sync queue whenever connectivity returns
  useEffect(() => {
    const hasPending = syncQueue.some(
      (item) => item.status === 'pending' || item.status === 'failed'
    );
    if (isOnline && hasPending) {
      void syncPendingQueue();
    }
  }, [isOnline, syncQueue, syncPendingQueue]);

  const pendingSyncCount = useMemo(
    () =>
      syncQueue.filter(
        (item) => item.status === 'pending' || item.status === 'failed'
      ).length,
    [syncQueue]
  );

  const handleOpenDocumentTool = (serviceId?: string) => {
    setActiveDraftRecord(null);
    if (serviceId) {
      setSelectedServiceId(serviceId);
    }
    setActiveView('workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLivePreviewChange = useCallback(
    (record: BrandOverrideRecord | null) => {
      setLiveBrandPreview(record);
    },
    []
  );

  const handleBackToWebsite = () => {
    setLiveBrandPreview(null);
    setActiveView('landing');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenSavedDrafts = (fromView: 'landing' | 'workspace') => {
    setReturnView(fromView);
    setActiveView('saved-drafts');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveOverride = async (record: BrandOverrideRecord) => {
    await saveBrandOverride(record);
    setBrandOverride(record);
    setLiveBrandPreview(null);
  };

  const handleResetOverride = async (brandId: string) => {
    await deleteBrandOverride(brandId);
    setBrandOverride(null);
    setLiveBrandPreview(null);
  };

  const handleSaveServiceOverride = async (record: ServiceOverrideRecord) => {
    await saveServiceOverride(record);
    setServiceOverrides(await listServiceOverrides());
  };

  const handleResetServiceOverride = async (serviceId: string) => {
    await deleteServiceOverride(serviceId);
    setServiceOverrides(await listServiceOverrides());
  };

  const handleResetAllServiceOverrides = async () => {
    await clearAllServiceOverrides();
    setServiceOverrides([]);
  };

  const handleSaveCustomService = async (
    record: CustomServiceRecord,
    sampleRecord: SampleTemplateRecord | null,
    removeSample: boolean
  ) => {
    await saveCustomService(record);
    if (removeSample) {
      await deleteSampleTemplate(record.id);
    } else if (sampleRecord) {
      await saveSampleTemplate(sampleRecord);
    }
    const [nextCustom, nextSamples] = await Promise.all([
      listCustomServices(),
      listSampleTemplates(),
    ]);
    setCustomServices(nextCustom);
    setSampleTemplates(nextSamples);
  };

  const handleDeleteCustomService = async (serviceId: string) => {
    await Promise.all([
      deleteCustomService(serviceId),
      deleteServiceOverride(serviceId),
      deleteSampleTemplate(serviceId),
    ]);
    const [nextCustom, nextOverrides, nextSamples] = await Promise.all([
      listCustomServices(),
      listServiceOverrides(),
      listSampleTemplates(),
    ]);
    setCustomServices(nextCustom);
    setServiceOverrides(nextOverrides);
    setSampleTemplates(nextSamples);
    if (selectedServiceId === serviceId) {
      setSelectedServiceId(SERVICES_CONFIG[0]?.id ?? 'sifaris');
    }
  };

  const handleToggleServiceHidden = async (serviceId: string, hidden: boolean) => {
    const customMatch = customServices.find((c) => c.id === serviceId);
    if (customMatch) {
      await saveCustomService({
        ...customMatch,
        hidden,
        updatedAt: new Date().toISOString(),
      });
    }
    const existingOv = serviceOverrides.find((o) => o.serviceId === serviceId);
    const targetSrv = allServicesForAdmin.find((s) => s.id === serviceId);
    await saveServiceOverride({
      serviceId,
      feeEstimate: existingOv?.feeEstimate ?? targetSrv?.feeEstimate ?? '',
      turnaround: existingOv?.turnaround ?? targetSrv?.turnaround ?? '',
      summary: existingOv?.summary ?? targetSrv?.summary ?? '',
      hidden,
      updatedAt: new Date().toISOString(),
    });
    const [nextCustom, nextOverrides] = await Promise.all([
      listCustomServices(),
      listServiceOverrides(),
    ]);
    setCustomServices(nextCustom);
    setServiceOverrides(nextOverrides);
  };

  const handleSaveSampleTemplate = async (record: SampleTemplateRecord) => {
    await saveSampleTemplate(record);
    setSampleTemplates(await listSampleTemplates());
  };

  const handleDeleteSampleTemplate = async (serviceId: string) => {
    await deleteSampleTemplate(serviceId);
    setSampleTemplates(await listSampleTemplates());
  };

  const handleSaveDraft = async (record: SavedDraftRecord) => {
    await saveDraftRecord(record);
    await refreshDraftsAndQueue();
  };

  const handleQueueOfflineRequest = async (item: OfflineSyncQueueItem) => {
    await enqueueSyncItem(item);
    await refreshDraftsAndQueue();
  };

  const handleOpenDraftInEditor = (record: SavedDraftRecord) => {
    setSelectedServiceId(record.serviceId);
    setActiveDraftRecord(record);
    setActiveView('workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteDraft = async (id: string) => {
    await deleteSavedDraft(id);
    await refreshDraftsAndQueue();
  };

  const handleDeleteQueueItem = async (id: string) => {
    await deleteSyncItem(id);
    await refreshDraftsAndQueue();
  };

  const handleClearAllClientData = async () => {
    await Promise.all([clearAllSavedDrafts(), clearSyncQueue()]);
    setActiveDraftRecord(null);
    await refreshDraftsAndQueue();
  };

  const handleOpenAdminPortal = () => {
    if (isAdminAuthenticated) {
      setActiveView('admin-dashboard');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      setIsAdminAuthModalOpen(true);
    }
  };

  const handleAdminAuthSuccess = () => {
    setIsAdminAuthenticated(true);
    setIsAdminAuthModalOpen(false);
    setActiveView('admin-dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogoutAdmin = () => {
    setLiveBrandPreview(null);
    setIsAdminAuthenticated(false);
    setIsAdminAuthModalOpen(false);
    if (activeView === 'admin-dashboard') {
      setActiveView('landing');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleChangeAdminPin = async (currentPin: string, newPin: string) => {
    const res = await updateAdminPin(currentPin, newPin);
    if (res.ok && res.updatedAt) {
      setAdminSecurityMeta({
        isDefaultPin: false,
        updatedAt: res.updatedAt,
      });
    }
    return { ok: res.ok, error: res.error };
  };

  const handleResetAdminPin = async () => {
    const meta = await resetAdminPinToDefault();
    setAdminSecurityMeta(meta);
  };

  const offlineBanner = !isOnline ? (
    <div className="bg-[#FFFBEB] dark:bg-[#451A03]/60 border-b border-[#FDE68A] dark:border-[#92400E] px-4 py-2 text-xs text-[#92400E] dark:text-[#FCD34D]">
      <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-medium">
          <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{t('offlineBanner.message')}</span>
        </div>
        <div className="flex items-center gap-3">
          {activeView !== 'saved-drafts' && activeView !== 'admin-dashboard' && (
            <button
              type="button"
              onClick={() =>
                handleOpenSavedDrafts(
                  activeView === 'workspace' ? 'workspace' : 'landing'
                )
              }
              className="underline font-semibold cursor-pointer"
            >
              {t('offlineBanner.viewQueue')} ({pendingSyncCount})
            </button>
          )}
          {simulateOffline && (
            <button
              type="button"
              onClick={() => setSimulateOffline(false)}
              className="underline font-semibold cursor-pointer"
            >
              {t('offlineBanner.goOnline')}
            </button>
          )}
        </div>
      </div>
    </div>
  ) : null;

  return (
    <div className="min-h-screen bg-[#FBF9F5] dark:bg-[#0E1116] text-[#1C1917] dark:text-[#F5F3EE] flex flex-col transition-colors">
      {offlineBanner}

      {activeView === 'admin-dashboard' && isAdminAuthenticated ? (
        <AdminDashboard
          baseBrand={baseBrand}
          effectiveBrand={effectiveBrand}
          currentOverride={brandOverride}
          services={allServicesForAdmin}
          customServices={customServices}
          sampleTemplates={sampleTemplates}
          serviceOverrides={serviceOverrides}
          savedDrafts={savedDrafts}
          syncQueue={syncQueue}
          cachedTemplates={cachedTemplates}
          isOnline={isOnline}
          simulateOffline={simulateOffline}
          isSyncingQueue={isSyncingQueue}
          themeMode={themeMode}
          adminSecurityMeta={adminSecurityMeta}
          onToggleTheme={handleToggleTheme}
          onToggleSimulateOffline={setSimulateOffline}
          onSelectBrandProfile={(brandId) => {
            setLiveBrandPreview(null);
            setActiveBrandId(brandId);
          }}
          onLivePreviewChange={handleLivePreviewChange}
          onSaveBrandOverride={handleSaveOverride}
          onResetBrandOverride={handleResetOverride}
          onSaveServiceOverride={handleSaveServiceOverride}
          onResetServiceOverride={handleResetServiceOverride}
          onResetAllServiceOverrides={handleResetAllServiceOverrides}
          onSaveCustomService={handleSaveCustomService}
          onDeleteCustomService={handleDeleteCustomService}
          onToggleServiceHidden={handleToggleServiceHidden}
          onSaveSampleTemplate={handleSaveSampleTemplate}
          onDeleteSampleTemplate={handleDeleteSampleTemplate}
          onSyncQueueNow={syncPendingQueue}
          onOpenDraftInEditor={handleOpenDraftInEditor}
          onDeleteDraft={handleDeleteDraft}
          onDeleteQueueItem={handleDeleteQueueItem}
          onClearAllClientData={handleClearAllClientData}
          onChangeAdminPin={handleChangeAdminPin}
          onResetAdminPin={handleResetAdminPin}
          onOpenWorkspace={() => handleOpenDocumentTool()}
          onBackToWebsite={handleBackToWebsite}
          onLogoutAdmin={handleLogoutAdmin}
        />
      ) : activeView === 'saved-drafts' ? (
        <SavedDraftsScreen
          brand={effectiveBrand}
          themeMode={themeMode}
          onToggleTheme={handleToggleTheme}
          isOnline={isOnline}
          simulateOffline={simulateOffline}
          onToggleSimulateOffline={setSimulateOffline}
          savedDrafts={savedDrafts}
          syncQueue={syncQueue}
          cachedTemplates={cachedTemplates}
          isSyncingQueue={isSyncingQueue}
          onSyncNow={syncPendingQueue}
          onOpenDraftInEditor={handleOpenDraftInEditor}
          onDeleteDraft={handleDeleteDraft}
          onDeleteQueueItem={handleDeleteQueueItem}
          onClearAllClientData={handleClearAllClientData}
          onBack={() => {
            setActiveView(returnView);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      ) : activeView === 'workspace' ? (
        <LegalHelperWorkspace
          brand={effectiveBrand}
          services={visibleServices}
          customServices={customServices}
          sampleTemplates={sampleTemplates}
          customLogoText={effectiveBrand.customLogoText}
          initialServiceId={selectedServiceId}
          initialDraftRecord={activeDraftRecord}
          isOnline={isOnline}
          savedCount={savedDrafts.length}
          pendingSyncCount={pendingSyncCount}
          themeMode={themeMode}
          isAdminAuthenticated={isAdminAuthenticated}
          onToggleTheme={handleToggleTheme}
          onBackToWebsite={handleBackToWebsite}
          onOpenSavedDrafts={() => handleOpenSavedDrafts('workspace')}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenAdminDashboard={handleOpenAdminPortal}
          onSaveDraft={handleSaveDraft}
          onQueueOfflineRequest={handleQueueOfflineRequest}
          onSaveCustomService={handleSaveCustomService}
          onSaveSampleTemplate={handleSaveSampleTemplate}
          onDeleteSampleTemplate={handleDeleteSampleTemplate}
        />
      ) : (
        <>
          <HeaderBar
            activeBrand={effectiveBrand}
            savedCount={savedDrafts.length}
            pendingSyncCount={pendingSyncCount}
            themeMode={themeMode}
            isAdminAuthenticated={isAdminAuthenticated}
            onToggleTheme={handleToggleTheme}
            onSelectBrand={(brandId) => setActiveBrandId(brandId)}
            onLaunchTool={() => handleOpenDocumentTool()}
            onOpenSavedDrafts={() => handleOpenSavedDrafts('landing')}
            onOpenSettings={() => setIsSettingsOpen(true)}
            onOpenAdminDashboard={handleOpenAdminPortal}
            onLogoutAdmin={handleLogoutAdmin}
          />

          <LandingPage
            brand={effectiveBrand}
            services={visibleServices}
            customLogoText={effectiveBrand.customLogoText}
            isAdminAuthenticated={isAdminAuthenticated}
            onOpenDocumentTool={handleOpenDocumentTool}
            onOpenAdminPortal={handleOpenAdminPortal}
            onLogoutAdmin={handleLogoutAdmin}
          />

          <RightUtilityDock
            activeBrand={effectiveBrand}
            savedCount={savedDrafts.length}
            pendingSyncCount={pendingSyncCount}
            themeMode={themeMode}
            onToggleTheme={handleToggleTheme}
            onSelectBrand={(brandId) => setActiveBrandId(brandId)}
            onOpenSavedDrafts={() => handleOpenSavedDrafts('landing')}
            onOpenSettings={() => setIsSettingsOpen(true)}
          />
        </>
      )}

      <WhiteLabelSettingsModal
        isOpen={isSettingsOpen}
        baseBrand={baseBrand}
        currentOverride={brandOverride}
        onSaveOverride={handleSaveOverride}
        onResetOverride={handleResetOverride}
        onClose={() => setIsSettingsOpen(false)}
      />

      <AdminAuthModal
        isOpen={isAdminAuthModalOpen}
        firmName={pick(effectiveBrand.firmNameNe, effectiveBrand.firmNameEn)}
        isDefaultPin={adminSecurityMeta.isDefaultPin}
        onVerifyPin={verifyAdminPin}
        onSuccess={handleAdminAuthSuccess}
        onClose={() => setIsAdminAuthModalOpen(false)}
      />
    </div>
  );
}
