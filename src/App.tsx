/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_BRAND_ID,
  getBrandById,
} from './config/whiteLabelConfig';
import { SERVICES_CONFIG } from './config/servicesConfig';
import { AuthSessionProvider, useAuthSession } from './context/AuthSessionContext';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePWAUpdate } from './hooks/usePWAUpdate';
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
  verifyAdminPin,
} from './storage/offlineDb';
import { getAppSettings, listConflicts } from './storage/officeDb';
import { resolveConflictRecord, runFullSynchronization } from './sync/syncEngine';
import { ConflictRecord } from './types/office';
import { mergeServicesCatalog } from './utils/customServiceBuilder';
import {
  computeAdaptiveBrandTokens,
  persistAndApplyThemeMode,
  readInitialThemeMode,
  ThemeMode,
} from './utils/themeUtils';
import { AdminAuthModal } from './components/AdminAuthModal';
import { AdminDashboard } from './components/AdminDashboard';
import { ConflictResolutionModal } from './components/ConflictResolutionModal';
import { ConnectivityStatusBar } from './components/ConnectivityStatusBar';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HeaderBar } from './components/HeaderBar';
import { LandingPage } from './components/LandingPage';
import { LegalHelperWorkspace } from './components/LegalHelperWorkspace';
import { PWAUpdateBanner } from './components/PWAUpdateBanner';
import { RightUtilityDock } from './components/RightUtilityDock';
import { SavedDraftsScreen } from './components/SavedDraftsScreen';
import { WhiteLabelSettingsModal } from './components/WhiteLabelSettingsModal';
import {
  OfficeManagementWorkspace,
  OfficeTab,
} from './components/office/OfficeManagementWorkspace';

const BRAND_STORAGE_KEY = 'whitelabel_legal_active_brand_id';

function AppShell() {
  const { isOnline, simulateOffline, setSimulateOffline } = useOnlineStatus();
  const { session } = useAuthSession();
  const pwaUpdate = usePWAUpdate();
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
    'landing' | 'workspace' | 'saved-drafts' | 'admin-dashboard' | 'office-management'
  >('landing');
  const [officeInitialTab, setOfficeInitialTab] = useState<OfficeTab>('overview');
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
  const [conflicts, setConflicts] = useState<ConflictRecord[]>([]);
  const [activeConflict, setActiveConflict] = useState<ConflictRecord | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | undefined>(undefined);
  const [syncRefreshToken, setSyncRefreshToken] = useState(0);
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

  // Hydrate cached service templates, custom services, samples, drafts, sync queue, conflicts, and admin PIN metadata
  useEffect(() => {
    let active = true;
    const initStorage = async () => {
      const [overrides, customList, samples, drafts, queue, adminMeta, confList, settings] =
        await Promise.all([
          listServiceOverrides(),
          listCustomServices(),
          listSampleTemplates(),
          listSavedDrafts(),
          listSyncQueue(),
          initializeAdminSecurity(),
          listConflicts(),
          getAppSettings(),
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
      setConflicts(confList);
      setLastSyncedAt(settings.lastSyncedAt);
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
    const [drafts, queue, confList, settings] = await Promise.all([
      listSavedDrafts(),
      listSyncQueue(),
      listConflicts(),
      getAppSettings(),
    ]);
    setSavedDrafts(drafts);
    setSyncQueue(queue);
    setConflicts(confList);
    if (settings.lastSyncedAt) {
      setLastSyncedAt(settings.lastSyncedAt);
    }
  }, []);

  const runSync = useCallback(
    async (forceManual = false) => {
      if (!isOnline || syncInFlightRef.current) return;
      syncInFlightRef.current = true;
      setIsSyncingQueue(true);
      try {
        const result = await runFullSynchronization({
          isOnline,
          forceManual,
        });
        if (result.lastSyncedAt) {
          setLastSyncedAt(result.lastSyncedAt);
        }
        await refreshDraftsAndQueue();
        setSyncRefreshToken((n) => n + 1);
      } finally {
        syncInFlightRef.current = false;
        setIsSyncingQueue(false);
      }
    },
    [isOnline, refreshDraftsAndQueue]
  );

  const syncPendingQueue = useCallback(async () => {
    await runSync(true);
  }, [runSync]);

  // Automatically flush the offline sync queue whenever connectivity returns
  useEffect(() => {
    if (!isOnline) return;
    const now = Date.now();
    const hasEligiblePending = syncQueue.some((item) => {
      if (item.status === 'pending') return true;
      if (item.status === 'failed') {
        if (!item.nextRetryAt) return true;
        return new Date(item.nextRetryAt).getTime() <= now;
      }
      return false;
    });
    if (hasEligiblePending) {
      void runSync(false);
    }
  }, [isOnline, syncQueue, runSync]);

  const pendingOnlyCount = useMemo(
    () => syncQueue.filter((item) => item.status === 'pending' || item.status === 'syncing').length,
    [syncQueue]
  );

  const failedSyncCount = useMemo(
    () => syncQueue.filter((item) => item.status === 'failed').length,
    [syncQueue]
  );

  const pendingSyncCount = pendingOnlyCount + failedSyncCount;

  const pendingConflictsCount = useMemo(
    () => conflicts.filter((c) => c.status === 'pending').length,
    [conflicts]
  );

  const handleOpenOfficeManagement = (tab: OfficeTab = 'overview') => {
    setOfficeInitialTab(tab);
    setActiveView('office-management');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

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

  return (
    <div className="min-h-screen bg-[#FBF9F5] dark:bg-[#0E1116] text-[#1C1917] dark:text-[#F5F3EE] flex flex-col transition-colors">
      <ConnectivityStatusBar
        isOnline={isOnline}
        isSyncing={isSyncingQueue}
        pendingCount={pendingOnlyCount}
        failedCount={failedSyncCount}
        conflictCount={pendingConflictsCount}
        lastSyncedAt={lastSyncedAt}
        onSyncNow={() => void syncPendingQueue()}
        onOpenConflictsOrQueue={() =>
          handleOpenOfficeManagement(pendingConflictsCount > 0 ? 'sync' : 'sync')
        }
      />

      {activeView === 'office-management' ? (
        <OfficeManagementWorkspace
          brand={effectiveBrand}
          isOnline={isOnline}
          isSyncing={isSyncingQueue}
          themeMode={themeMode}
          initialTab={officeInitialTab}
          syncRefreshToken={syncRefreshToken}
          onToggleTheme={handleToggleTheme}
          onSyncNow={() => void syncPendingQueue()}
          onReviewConflict={(conflict) => setActiveConflict(conflict)}
          onOpenDocumentTool={() => handleOpenDocumentTool()}
          onBackToPortal={handleBackToWebsite}
          onDataMutated={refreshDraftsAndQueue}
        />
      ) : activeView === 'admin-dashboard' && isAdminAuthenticated ? (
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
            onOpenOfficeManagement={() => handleOpenOfficeManagement('overview')}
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
            onOpenOfficeManagement={() => handleOpenOfficeManagement('overview')}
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

      <ConflictResolutionModal
        conflict={activeConflict}
        userRole={session?.role ?? 'paralegal_staff'}
        onResolve={async (params) => {
          await resolveConflictRecord({
            ...params,
            actorUid: session?.uid ?? 'local-chamber-user',
            isOnline,
          });
          await refreshDraftsAndQueue();
          setSyncRefreshToken((n) => n + 1);
        }}
        onClose={() => setActiveConflict(null)}
      />

      <PWAUpdateBanner
        needRefresh={pwaUpdate.needRefresh}
        offlineReady={pwaUpdate.offlineReady}
        updating={pwaUpdate.updating}
        hasPendingOrUnsavedWork={pendingSyncCount > 0}
        onApplyUpdate={() => void pwaUpdate.applyUpdate()}
        onDismissUpdate={pwaUpdate.dismissUpdate}
        onDismissOfflineReady={pwaUpdate.dismissOfflineReady}
      />
    </div>
  );
}

export default function App() {
  const { isOnline } = useOnlineStatus();
  return (
    <ErrorBoundary>
      <AuthSessionProvider isOnline={isOnline}>
        <AppShell />
      </AuthSessionProvider>
    </ErrorBoundary>
  );
}
