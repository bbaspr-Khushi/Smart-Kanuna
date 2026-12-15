import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Download,
  Eye,
  EyeOff,
  FileEdit,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  KeyRound,
  LogOut,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  BrandLogoVariant,
  PracticeAreaItem,
  WHITE_LABEL_PROFILES,
  WhiteLabelBrandConfig,
} from '../config/whiteLabelConfig';
import { LegalServiceConfig, SERVICES_CONFIG } from '../config/servicesConfig';
import {
  BrandOverrideRecord,
  CachedServiceTemplate,
  CustomServiceRecord,
  DEFAULT_DEMO_ADMIN_PIN,
  OfflineSyncQueueItem,
  SampleTemplateRecord,
  SavedDraftRecord,
  ServiceOverrideRecord,
} from '../storage/offlineDb';
import { generateNextCustomServiceCode } from '../utils/customServiceBuilder';
import { downloadDraftAsDoc } from '../utils/documentExport';
import { ThemeMode } from '../utils/themeUtils';
import {
  buildExportableWhiteLabelConfig,
  isValidHexColor,
  normalizeLogoImageFile,
  parseImportedWhiteLabelConfig,
  sanitizeExternalUrl,
} from '../utils/whiteLabelUtils';
import { useTranslation } from '../i18n/LanguageContext';
import { BrandMark } from './BrandMark';
import { LanguageToggle } from './LanguageToggle';
import { SampleTemplateModal } from './SampleTemplateModal';
import { ServiceBuilderModal } from './ServiceBuilderModal';
import { ThemeToggle } from './ThemeToggle';

type AdminSection = 'branding' | 'services' | 'drafts' | 'security';

interface AdminDashboardProps {
  baseBrand: WhiteLabelBrandConfig;
  effectiveBrand: WhiteLabelBrandConfig & {
    hasCustomOverride?: boolean;
    customLogoText?: string;
  };
  currentOverride: BrandOverrideRecord | null;
  services: LegalServiceConfig[];
  customServices: CustomServiceRecord[];
  sampleTemplates: SampleTemplateRecord[];
  serviceOverrides: ServiceOverrideRecord[];
  savedDrafts: SavedDraftRecord[];
  syncQueue: OfflineSyncQueueItem[];
  cachedTemplates: CachedServiceTemplate[];
  isOnline: boolean;
  simulateOffline: boolean;
  isSyncingQueue: boolean;
  themeMode: ThemeMode;
  adminSecurityMeta: { isDefaultPin: boolean; updatedAt: string };
  onToggleTheme: () => void;
  onToggleSimulateOffline: (val: boolean) => void;
  onSelectBrandProfile: (brandId: string) => void;
  onLivePreviewChange: (record: BrandOverrideRecord | null) => void;
  onSaveBrandOverride: (record: BrandOverrideRecord) => Promise<void>;
  onResetBrandOverride: (brandId: string) => Promise<void>;
  onSaveServiceOverride: (record: ServiceOverrideRecord) => Promise<void>;
  onResetServiceOverride: (serviceId: string) => Promise<void>;
  onResetAllServiceOverrides: () => Promise<void>;
  onSaveCustomService: (
    service: CustomServiceRecord,
    sampleRecord: SampleTemplateRecord | null,
    removeSample: boolean
  ) => Promise<void>;
  onDeleteCustomService: (serviceId: string) => Promise<void>;
  onToggleServiceHidden: (serviceId: string, hidden: boolean) => Promise<void>;
  onSaveSampleTemplate: (record: SampleTemplateRecord) => Promise<void>;
  onDeleteSampleTemplate: (serviceId: string) => Promise<void>;
  onSyncQueueNow: () => Promise<void>;
  onOpenDraftInEditor: (record: SavedDraftRecord) => void;
  onDeleteDraft: (id: string) => Promise<void>;
  onDeleteQueueItem: (id: string) => Promise<void>;
  onClearAllClientData: () => Promise<void>;
  onChangeAdminPin: (
    currentPin: string,
    newPin: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onResetAdminPin: () => Promise<void>;
  onOpenWorkspace: () => void;
  onBackToWebsite: () => void;
  onLogoutAdmin: () => void;
}

const COLOR_SWATCHES = [
  { label: 'Crimson Seal', hex: '#8B1E24' },
  { label: 'Lapis Navy', hex: '#16324F' },
  { label: 'Forest Civic', hex: '#1B4D3E' },
  { label: 'Royal Indigo', hex: '#2E2B5F' },
  { label: 'Obsidian Ink', hex: '#292524' },
];

const SECONDARY_SWATCHES = [
  { label: 'Antique Brass', hex: '#9A6B2F' },
  { label: 'Sovereign Gold', hex: '#A67C2E' },
  { label: 'Terracotta Copper', hex: '#A85D2A' },
  { label: 'Steel Slate', hex: '#475569' },
  { label: 'Deep Bronze', hex: '#78552B' },
];

function resolveInitialLogoMode(
  baseBrand: WhiteLabelBrandConfig,
  override: BrandOverrideRecord | null
): 'icon' | 'text' | 'image' {
  if (override?.logoMode) return override.logoMode;
  if (override?.logoImageUrl) return 'image';
  if (override?.logoText && override.logoText.trim().length > 0) return 'text';
  if (baseBrand.logo.mode) return baseBrand.logo.mode;
  return baseBrand.logo.imageUrl ? 'image' : 'icon';
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  baseBrand,
  effectiveBrand,
  currentOverride,
  services,
  customServices,
  sampleTemplates,
  serviceOverrides,
  savedDrafts,
  syncQueue,
  cachedTemplates,
  isOnline,
  simulateOffline,
  isSyncingQueue,
  themeMode,
  adminSecurityMeta,
  onToggleTheme,
  onToggleSimulateOffline,
  onSelectBrandProfile,
  onLivePreviewChange,
  onSaveBrandOverride,
  onResetBrandOverride,
  onSaveServiceOverride,
  onResetServiceOverride,
  onResetAllServiceOverrides,
  onSaveCustomService,
  onDeleteCustomService,
  onToggleServiceHidden,
  onSaveSampleTemplate,
  onDeleteSampleTemplate,
  onSyncQueueNow,
  onOpenDraftInEditor,
  onDeleteDraft,
  onDeleteQueueItem,
  onClearAllClientData,
  onChangeAdminPin,
  onResetAdminPin,
  onOpenWorkspace,
  onBackToWebsite,
  onLogoutAdmin,
}) => {
  const { language, t, pick } = useTranslation();
  const [section, setSection] = useState<AdminSection>('branding');

  // Expanded White-Label Branding Editor State
  const [firmNameEn, setFirmNameEn] = useState('');
  const [firmNameNe, setFirmNameNe] = useState('');
  const [principalNameEn, setPrincipalNameEn] = useState('');
  const [principalNameNe, setPrincipalNameNe] = useState('');
  const [tagline, setTagline] = useState('');
  const [licenseLabel, setLicenseLabel] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');

  const [logoMode, setLogoMode] = useState<'icon' | 'text' | 'image'>('icon');
  const [logoVariant, setLogoVariant] = useState<BrandLogoVariant>('scale');
  const [logoText, setLogoText] = useState('');
  const [logoImageUrl, setLogoImageUrl] = useState<string | undefined>(undefined);

  const [primaryColor, setPrimaryColor] = useState(baseBrand.theme.primary);
  const [secondaryColor, setSecondaryColor] = useState(baseBrand.theme.secondary);

  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [officeAddressEn, setOfficeAddressEn] = useState('');
  const [officeAddressNe, setOfficeAddressNe] = useState('');
  const [officeHours, setOfficeHours] = useState('');
  const [googleMapsUrl, setGoogleMapsUrl] = useState('');

  const [aboutBio, setAboutBio] = useState('');
  const [practiceAreas, setPracticeAreas] = useState<PracticeAreaItem[]>([]);
  const [letterheadHeaderText, setLetterheadHeaderText] = useState('');
  const [letterheadFooterText, setLetterheadFooterText] = useState('');

  const [hasUnsavedBrandEdits, setHasUnsavedBrandEdits] = useState(false);
  const [brandNotice, setBrandNotice] = useState<string | null>(null);
  const [brandError, setBrandError] = useState<string | null>(null);

  const logoFileInputRef = useRef<HTMLInputElement>(null);
  const jsonImportInputRef = useRef<HTMLInputElement>(null);

  const hydrateBrandForm = useCallback(
    (base: WhiteLabelBrandConfig, override: BrandOverrideRecord | null) => {
      setFirmNameEn(override?.firmNameEn ?? base.firmNameEn);
      setFirmNameNe(override?.firmNameNe ?? base.firmNameNe);
      setPrincipalNameEn(override?.principalNameEn ?? base.principalNameEn);
      setPrincipalNameNe(override?.principalNameNe ?? base.principalNameNe);
      setTagline(override?.tagline ?? base.tagline);
      setLicenseLabel(override?.licenseLabel ?? base.licenseLabel);
      setLicenseNumber(override?.licenseNumber ?? base.licenseNumber);

      setLogoMode(resolveInitialLogoMode(base, override));
      setLogoVariant(override?.logoVariant ?? base.logo.variant);
      setLogoText(override?.logoText ?? base.logo.monogram);
      setLogoImageUrl(override?.logoImageUrl ?? base.logo.imageUrl);

      setPrimaryColor(override?.primaryColor ?? base.theme.primary);
      setSecondaryColor(override?.secondaryColor ?? base.theme.secondary);

      setPhone(override?.phone ?? base.contact.phone);
      setWhatsapp(override?.whatsapp ?? base.contact.whatsapp);
      setEmail(override?.email ?? base.contact.email);
      setOfficeAddressEn(override?.officeAddressEn ?? base.contact.officeAddressEn);
      setOfficeAddressNe(override?.officeAddressNe ?? base.contact.officeAddressNe);
      setOfficeHours(override?.officeHours ?? base.contact.officeHours);
      setGoogleMapsUrl(override?.googleMapsUrl ?? base.contact.googleMapsUrl ?? '');

      setAboutBio(override?.aboutBio ?? base.aboutBio ?? base.heroSummary);
      setPracticeAreas(
        (override?.practiceAreas ?? base.practiceAreas).map((area) => ({ ...area }))
      );
      setLetterheadHeaderText(
        override?.letterheadHeaderText ?? base.letterheadHeaderText ?? ''
      );
      setLetterheadFooterText(
        override?.letterheadFooterText ?? base.letterheadFooterText ?? ''
      );
      setHasUnsavedBrandEdits(false);
    },
    []
  );

  useEffect(() => {
    hydrateBrandForm(baseBrand, currentOverride);
    onLivePreviewChange(null);
  }, [baseBrand, currentOverride, hydrateBrandForm, onLivePreviewChange]);

  // Cleanup live preview when leaving the dashboard
  useEffect(() => {
    return () => {
      onLivePreviewChange(null);
    };
  }, [onLivePreviewChange]);

  const buildOverridePayload = useCallback((): BrandOverrideRecord => {
    const cleanAreas = practiceAreas.map((area, idx) => ({
      index: area.index.trim() || `${String(idx + 1).padStart(2, '0')}.`,
      titleEn: area.titleEn.trim() || 'Legal Practice Area',
      titleNe: area.titleNe.trim(),
      jurisdictionNote: area.jurisdictionNote.trim(),
      description: area.description.trim(),
    }));

    return {
      brandId: baseBrand.id,
      firmNameEn: firmNameEn.trim() || baseBrand.firmNameEn,
      firmNameNe: firmNameNe.trim() || baseBrand.firmNameNe,
      principalNameEn: principalNameEn.trim() || baseBrand.principalNameEn,
      principalNameNe: principalNameNe.trim() || baseBrand.principalNameNe,
      tagline: tagline.trim() || baseBrand.tagline,
      licenseLabel: licenseLabel.trim() || baseBrand.licenseLabel,
      licenseNumber: licenseNumber.trim() || baseBrand.licenseNumber,
      logoMode,
      logoVariant,
      logoText: logoText.trim() || baseBrand.logo.monogram,
      logoImageUrl: logoMode === 'image' ? logoImageUrl : undefined,
      primaryColor: isValidHexColor(primaryColor)
        ? primaryColor.trim()
        : baseBrand.theme.primary,
      secondaryColor: isValidHexColor(secondaryColor)
        ? secondaryColor.trim()
        : baseBrand.theme.secondary,
      phone: phone.trim() || baseBrand.contact.phone,
      whatsapp: whatsapp.trim() || baseBrand.contact.whatsapp,
      email: email.trim() || baseBrand.contact.email,
      officeAddressEn: officeAddressEn.trim() || baseBrand.contact.officeAddressEn,
      officeAddressNe: officeAddressNe.trim() || baseBrand.contact.officeAddressNe,
      officeHours: officeHours.trim() || baseBrand.contact.officeHours,
      googleMapsUrl: googleMapsUrl.trim(),
      aboutBio: aboutBio.trim(),
      practiceAreas: cleanAreas,
      letterheadHeaderText: letterheadHeaderText.trim(),
      letterheadFooterText: letterheadFooterText.trim(),
      updatedAt: new Date().toISOString(),
    };
  }, [
    aboutBio,
    baseBrand,
    email,
    firmNameEn,
    firmNameNe,
    googleMapsUrl,
    letterheadFooterText,
    letterheadHeaderText,
    licenseLabel,
    licenseNumber,
    logoImageUrl,
    logoMode,
    logoText,
    logoVariant,
    officeAddressEn,
    officeAddressNe,
    officeHours,
    phone,
    practiceAreas,
    primaryColor,
    principalNameEn,
    principalNameNe,
    secondaryColor,
    tagline,
    whatsapp,
  ]);

  const draftPreviewPayload = useMemo(
    () => buildOverridePayload(),
    [buildOverridePayload]
  );

  useEffect(() => {
    if (!hasUnsavedBrandEdits) return;
    onLivePreviewChange(draftPreviewPayload);
  }, [hasUnsavedBrandEdits, draftPreviewPayload, onLivePreviewChange]);

  const markBrandEdited = () => {
    setBrandError(null);
    setHasUnsavedBrandEdits(true);
  };

  // Services editor state
  const [selectedServiceId, setSelectedServiceId] = useState(
    services[0]?.id ?? 'sifaris'
  );
  const selectedService =
    services.find((s) => s.id === selectedServiceId) ?? services[0];
  const [feeInput, setFeeInput] = useState('');
  const [turnaroundInput, setTurnaroundInput] = useState('');
  const [summaryInput, setSummaryInput] = useState('');
  const [serviceNotice, setServiceNotice] = useState<string | null>(null);
  const [isServiceBuilderOpen, setIsServiceBuilderOpen] = useState(false);
  const [editingCustomService, setEditingCustomService] =
    useState<CustomServiceRecord | null>(null);
  const [sampleModalService, setSampleModalService] =
    useState<LegalServiceConfig | null>(null);
  const [confirmDeleteServiceId, setConfirmDeleteServiceId] = useState<
    string | null
  >(null);

  useEffect(() => {
    if (!selectedService) return;
    setFeeInput(selectedService.feeEstimate);
    setTurnaroundInput(selectedService.turnaround);
    setSummaryInput(selectedService.summary);
    setServiceNotice(null);
    setConfirmDeleteServiceId(null);
  }, [selectedService]);

  // Privacy wipe confirmation
  const [confirmWipe, setConfirmWipe] = useState(false);

  // PIN change state
  const [currentPinInput, setCurrentPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinSuccess, setPinSuccess] = useState<string | null>(null);

  const pendingSyncCount = syncQueue.filter(
    (item) => item.status === 'pending' || item.status === 'failed'
  ).length;

  const handleSaveBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    setBrandError(null);
    if (googleMapsUrl.trim() && !sanitizeExternalUrl(googleMapsUrl)) {
      setBrandError(t('admin.errMaps'));
      return;
    }
    const record = buildOverridePayload();
    await onSaveBrandOverride(record);
    onLivePreviewChange(null);
    setHasUnsavedBrandEdits(false);
    setBrandNotice(t('admin.noticeBrandSaved'));
    window.setTimeout(() => setBrandNotice(null), 3500);
  };

  const handleDiscardBrandEdits = () => {
    hydrateBrandForm(baseBrand, currentOverride);
    onLivePreviewChange(null);
    setBrandError(null);
    setBrandNotice(t('admin.noticeBrandDiscarded'));
    window.setTimeout(() => setBrandNotice(null), 2600);
  };

  const handleResetAllBrandDefaults = async () => {
    await onResetBrandOverride(baseBrand.id);
    onLivePreviewChange(null);
    hydrateBrandForm(baseBrand, null);
    setBrandError(null);
    setBrandNotice(
      t('admin.noticeBrandReset', {
        label: pick(baseBrand.firmNameNe, baseBrand.profileLabel),
      })
    );
    window.setTimeout(() => setBrandNotice(null), 3000);
  };

  const handleLogoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBrandError(null);
    try {
      const normalizedDataUrl = await normalizeLogoImageFile(file);
      setLogoImageUrl(normalizedDataUrl);
      setLogoMode('image');
      setHasUnsavedBrandEdits(true);
      setBrandNotice(t('admin.noticeLogoUploaded'));
    } catch (err) {
      setBrandError(
        err instanceof Error ? err.message : t('admin.errJsonRead')
      );
    }
  };

  const handleExportConfigJson = () => {
    const envelope = buildExportableWhiteLabelConfig(
      baseBrand.id,
      buildOverridePayload()
    );
    const jsonString = JSON.stringify(envelope, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
    const slug = (firmNameEn || baseBrand.id)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'whitelabel';
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${slug}-whitelabel-config.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setBrandError(null);
    setBrandNotice(t('admin.noticeJsonExported'));
    window.setTimeout(() => setBrandNotice(null), 2600);
  };

  const handleImportConfigJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBrandError(null);
    try {
      const text = await file.text();
      const parsed = parseImportedWhiteLabelConfig(text, baseBrand.id);
      if (!parsed.ok) {
        setBrandError(parsed.error);
        return;
      }
      const imp = parsed.imported;
      if (imp.firmNameEn !== undefined) setFirmNameEn(imp.firmNameEn);
      if (imp.firmNameNe !== undefined) setFirmNameNe(imp.firmNameNe);
      if (imp.principalNameEn !== undefined) setPrincipalNameEn(imp.principalNameEn);
      if (imp.principalNameNe !== undefined) setPrincipalNameNe(imp.principalNameNe);
      if (imp.tagline !== undefined) setTagline(imp.tagline);
      if (imp.licenseLabel !== undefined) setLicenseLabel(imp.licenseLabel);
      if (imp.licenseNumber !== undefined) setLicenseNumber(imp.licenseNumber);
      if (imp.logoMode !== undefined) setLogoMode(imp.logoMode);
      if (imp.logoVariant !== undefined) setLogoVariant(imp.logoVariant);
      if (imp.logoText !== undefined) setLogoText(imp.logoText);
      if (imp.logoImageUrl !== undefined) setLogoImageUrl(imp.logoImageUrl);
      if (imp.primaryColor !== undefined) setPrimaryColor(imp.primaryColor);
      if (imp.secondaryColor !== undefined) setSecondaryColor(imp.secondaryColor);
      if (imp.phone !== undefined) setPhone(imp.phone);
      if (imp.whatsapp !== undefined) setWhatsapp(imp.whatsapp);
      if (imp.email !== undefined) setEmail(imp.email);
      if (imp.officeAddressEn !== undefined) setOfficeAddressEn(imp.officeAddressEn);
      if (imp.officeAddressNe !== undefined) setOfficeAddressNe(imp.officeAddressNe);
      if (imp.officeHours !== undefined) setOfficeHours(imp.officeHours);
      if (imp.googleMapsUrl !== undefined) setGoogleMapsUrl(imp.googleMapsUrl);
      if (imp.aboutBio !== undefined) setAboutBio(imp.aboutBio);
      if (imp.practiceAreas !== undefined) {
        setPracticeAreas(imp.practiceAreas.map((area) => ({ ...area })));
      }
      if (imp.letterheadHeaderText !== undefined) {
        setLetterheadHeaderText(imp.letterheadHeaderText);
      }
      if (imp.letterheadFooterText !== undefined) {
        setLetterheadFooterText(imp.letterheadFooterText);
      }
      setHasUnsavedBrandEdits(true);
      setBrandNotice(t('admin.noticeJsonImported'));
    } catch {
      setBrandError(t('admin.errJsonRead'));
    }
  };

  const handleAddPracticeArea = () => {
    const nextIdx = `${String(practiceAreas.length + 1).padStart(2, '0')}.`;
    setPracticeAreas((prev) => [
      ...prev,
      {
        index: nextIdx,
        titleEn: 'New Practice Area',
        titleNe: 'नयाँ कानुनी सेवा क्षेत्र',
        jurisdictionNote: 'District & Municipal Desk',
        description: 'Describe legal advisory, drafting scope, or client representation offered here.',
      },
    ]);
    markBrandEdited();
  };

  const handleUpdatePracticeArea = (
    idx: number,
    patch: Partial<PracticeAreaItem>
  ) => {
    setPracticeAreas((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
    markBrandEdited();
  };

  const handleMovePracticeArea = (idx: number, direction: -1 | 1) => {
    const target = idx + direction;
    if (target < 0 || target >= practiceAreas.length) return;
    setPracticeAreas((prev) => {
      const copy = [...prev];
      const [removed] = copy.splice(idx, 1);
      copy.splice(target, 0, removed);
      return copy.map((item, i) => ({
        ...item,
        index: `${String(i + 1).padStart(2, '0')}.`,
      }));
    });
    markBrandEdited();
  };

  const handleDeletePracticeArea = (idx: number) => {
    setPracticeAreas((prev) =>
      prev
        .filter((_, i) => i !== idx)
        .map((item, i) => ({
          ...item,
          index: `${String(i + 1).padStart(2, '0')}.`,
        }))
    );
    markBrandEdited();
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService) return;
    const existingOv = serviceOverrides.find(
      (o) => o.serviceId === selectedService.id
    );
    await onSaveServiceOverride({
      serviceId: selectedService.id,
      feeEstimate: feeInput.trim() || selectedService.feeEstimate,
      turnaround: turnaroundInput.trim() || selectedService.turnaround,
      summary: summaryInput.trim() || selectedService.summary,
      hidden: Boolean(selectedService.isHidden || existingOv?.hidden),
      updatedAt: new Date().toISOString(),
    });
    setServiceNotice(
      t('admin.noticeSrvUpdated', {
        title: pick(selectedService.titleNe, selectedService.titleEn),
      })
    );
    window.setTimeout(() => setServiceNotice(null), 2600);
  };

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    setPinSuccess(null);

    if (newPinInput.trim().length < 4) {
      setPinError(t('admin.errPinLen'));
      return;
    }
    if (newPinInput.trim() !== confirmPinInput.trim()) {
      setPinError(t('admin.errPinMatch'));
      return;
    }

    const result = await onChangeAdminPin(currentPinInput, newPinInput);
    if (!result.ok) {
      setPinError(result.error || t('admin.errPinUpdate'));
      return;
    }

    setCurrentPinInput('');
    setNewPinInput('');
    setConfirmPinInput('');
    setPinSuccess(t('admin.pinUpdatedSuccess'));
  };

  const navItems: { id: AdminSection; label: string; icon: React.ReactNode }[] = [
    {
      id: 'branding',
      label: t('admin.tabBranding'),
      icon: <Palette className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'services',
      label: t('admin.tabServices'),
      icon: <Sliders className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'drafts',
      label: t('admin.tabDraftsCount', { count: savedDrafts.length }),
      icon: <FolderOpen className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
    {
      id: 'security',
      label: t('admin.tabSecurity'),
      icon: <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />,
    },
  ];

  return (
    <div className="min-h-screen bg-[#FBF9F5] dark:bg-[#0E1116] text-[#1C1917] dark:text-[#F5F3EE] flex flex-col">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-[#FBF9F5]/95 dark:bg-[#0E1116]/95 backdrop-blur-md border-b border-[#E5DEC9] dark:border-[#2B3340]">
        <div className="max-w-6xl mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToWebsite}
              className="min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] hover:bg-[#F2EDE4] dark:hover:bg-[#1C222B] text-xs sm:text-sm font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{t('admin.viewWebsite')}</span>
              <span className="sm:hidden">{t('ws.siteShort')}</span>
            </button>

            <div className="hidden md:flex items-center gap-2 text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#F0FDF4] dark:bg-[#132A1F] border border-[#BBF7D0] dark:border-[#1E4D33] text-[#166534] dark:text-[#6EE7B7] whitespace-nowrap shrink-0">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t('admin.modeActive')}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <LanguageToggle compact />
            <ThemeToggle themeMode={themeMode} onToggle={onToggleTheme} />

            <button
              type="button"
              onClick={onOpenWorkspace}
              className="min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] hover:bg-[#F2EDE4] dark:hover:bg-[#1C222B] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{t('admin.openTool')}</span>
            </button>

            <button
              type="button"
              onClick={onLogoutAdmin}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#FCA5A5] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2B1416] hover:bg-[#FEE2E2] dark:hover:bg-[#3B191C] text-xs font-semibold text-[#991B1B] dark:text-[#FCA5A5] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{t('admin.logout')}</span>
              <span className="sm:hidden">{t('footer.logoutAdmin')}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10">
        <div className="flex flex-col lg:flex-row gap-6 lg:gap-8 items-start">
          {/* Sidebar / Mobile Nav */}
          <aside className="w-full lg:w-64 shrink-0 space-y-4">
            <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] p-4 space-y-3">
              <div className="flex items-center gap-3">
                <BrandMark
                  variant={effectiveBrand.logo.variant}
                  monogram={effectiveBrand.logo.monogram}
                  customLogoText={effectiveBrand.customLogoText}
                  imageUrl={effectiveBrand.logo.imageUrl}
                  firmName={effectiveBrand.firmNameEn}
                  className="w-10 h-10"
                />
                <div className="min-w-0">
                  <p className="font-editorial text-base font-semibold text-[#1C1917] dark:text-[#F5F3EE] truncate">
                    {pick(effectiveBrand.firmNameNe, effectiveBrand.firmNameEn)}
                  </p>
                  <p className="text-[11px] font-mono text-[#78716C] dark:text-[#8B949E] truncate">
                    {effectiveBrand.profileLabel}
                  </p>
                </div>
              </div>

              <div className="md:hidden flex items-center gap-1.5 text-xs font-semibold text-[#166534] dark:text-[#6EE7B7]">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t('admin.modeActive')}</span>
              </div>
            </div>

            <nav
              aria-label={t('admin.title')}
              className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0"
            >
              {navItems.map((item) => {
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSection(item.id)}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium inline-flex items-center gap-2.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer text-left border ${
                      active
                        ? 'border-transparent shadow-xs'
                        : 'bg-white dark:bg-[#161B22] border-[#E5DEC9] dark:border-[#2B3340] text-[#57534E] dark:text-[#B4BCC8] hover:text-[#1C1917] dark:hover:text-[#F5F3EE]'
                    }`}
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--brand-primary)',
                            color: 'var(--brand-on-primary)',
                          }
                        : undefined
                    }
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Quick Chamber Telemetry Summary */}
            <dl className="hidden lg:block rounded-2xl bg-[#F2EDE4]/70 dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <dt className="text-[#57534E] dark:text-[#8B949E]">{t('admin.savedDrafts')}</dt>
                <dd className="font-mono font-semibold tabular-nums text-[#1C1917] dark:text-[#F5F3EE]">
                  {savedDrafts.length}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#57534E] dark:text-[#8B949E]">{t('admin.pendingSync')}</dt>
                <dd className="font-mono font-semibold tabular-nums text-[#1C1917] dark:text-[#F5F3EE]">
                  {pendingSyncCount}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#57534E] dark:text-[#8B949E]">{t('admin.serviceOverrides')}</dt>
                <dd className="font-mono font-semibold tabular-nums text-[#1C1917] dark:text-[#F5F3EE]">
                  {serviceOverrides.length}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#57534E] dark:text-[#8B949E]">{t('admin.cachedTemplates')}</dt>
                <dd className="font-mono font-semibold tabular-nums text-[#1C1917] dark:text-[#F5F3EE]">
                  {cachedTemplates.length}
                </dd>
              </div>
            </dl>
          </aside>

          {/* Active Section Canvas */}
          <section className="flex-1 w-full min-w-0 space-y-6">
            {section === 'branding' && (
              <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] p-5 sm:p-8 space-y-7">
                {/* Header + JSON Export / Import / Reset Controls */}
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#EFE9DC] dark:border-[#2B3340] pb-5">
                  <div>
                    <p className="text-xs font-medium text-[#78716C] dark:text-[#8B949E]">
                      {t('admin.brandEyebrow')}
                    </p>
                    <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1C1917] dark:text-[#F5F3EE] mt-1">
                      {t('admin.brandTitle')}
                    </h1>
                    <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#B4BCC8] mt-1">
                      {t('admin.brandSub')}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <input
                      ref={jsonImportInputRef}
                      type="file"
                      accept=".json,application/json"
                      onChange={(e) => void handleImportConfigJson(e)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => jsonImportInputRef.current?.click()}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] hover:bg-[#F2EDE4] dark:hover:bg-[#1C222B] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{t('admin.importJson')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleExportConfigJson}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] hover:bg-[#F2EDE4] dark:hover:bg-[#1C222B] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{t('admin.exportJson')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleResetAllBrandDefaults()}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#FCA5A5] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2B1416] hover:bg-[#FEE2E2] dark:hover:bg-[#3B191C] text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{t('admin.resetBranding')}</span>
                    </button>
                  </div>
                </div>

                {/* Live Preview Banner when unsaved changes exist */}
                {hasUnsavedBrandEdits && (
                  <div className="rounded-xl border border-[#FDE68A] dark:border-[#92400E] bg-[#FFFBEB] dark:bg-[#2B2212] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs font-medium text-[#92400E] dark:text-[#FCD34D]">
                      {t('admin.unsavedLive')}
                    </p>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handleDiscardBrandEdits}
                        className="min-h-[36px] px-3 py-1 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] whitespace-nowrap cursor-pointer"
                      >
                        {t('admin.discardEdits')}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => void handleSaveBrand(e)}
                        className="min-h-[36px] px-3.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer"
                        style={{
                          backgroundColor: 'var(--brand-primary)',
                          color: 'var(--brand-on-primary)',
                        }}
                      >
                        {t('admin.saveBranding')}
                      </button>
                    </div>
                  </div>
                )}

                {brandError && (
                  <p
                    role="alert"
                    className="rounded-xl border border-[#FCA5A5] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2B1416] px-4 py-2.5 text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5]"
                  >
                    {brandError}
                  </p>
                )}

                {brandNotice && (
                  <p className="rounded-xl border border-[#BBF7D0] dark:border-[#1E4D33] bg-[#F0FDF4] dark:bg-[#132A1F] px-4 py-2.5 text-xs font-medium text-[#166534] dark:text-[#6EE7B7]">
                    {brandNotice}
                  </p>
                )}

                {/* Preset Brand Profile Selector */}
                <div>
                  <p className="text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE] mb-2.5">
                    {t('admin.basePreset')}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {WHITE_LABEL_PROFILES.map((profile) => {
                      const active = profile.id === baseBrand.id;
                      return (
                        <button
                          key={profile.id}
                          type="button"
                          onClick={() => {
                            onLivePreviewChange(null);
                            onSelectBrandProfile(profile.id);
                          }}
                          className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#F2EDE4] dark:bg-[#1C222B] border-[#1C1917] dark:border-[#94A3B8]'
                              : 'bg-[#FBF9F5] dark:bg-[#0E1116] border-[#E5DEC9] dark:border-[#2B3340] hover:bg-[#F2EDE4]/60 dark:hover:bg-[#1C222B]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="w-3.5 h-3.5 rounded-sm shrink-0"
                              style={{ backgroundColor: profile.theme.primary }}
                              aria-hidden="true"
                            />
                            {active && (
                              <Check
                                className="w-4 h-4 shrink-0"
                                style={{ color: 'var(--brand-accent-text)' }}
                                aria-hidden="true"
                              />
                            )}
                          </div>
                          <p className="text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE] mt-2">
                            {pick(profile.firmNameNe, profile.profileLabel)}
                          </p>
                          <p className="text-[11px] text-[#57534E] dark:text-[#8B949E] truncate">
                            {profile.profileLabel}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live Mini Preview Strip */}
                <div className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <BrandMark
                      variant={logoVariant}
                      monogram={logoText || baseBrand.logo.monogram}
                      customLogoText={logoMode === 'text' ? logoText : undefined}
                      imageUrl={logoMode === 'image' ? logoImageUrl : undefined}
                      firmName={firmNameEn || baseBrand.firmNameEn}
                      className="w-12 h-12"
                    />
                    <div className="min-w-0">
                      <p className="font-editorial text-lg font-semibold text-[#1C1917] dark:text-[#F5F3EE] truncate">
                        {pick(firmNameNe || baseBrand.firmNameNe, firmNameEn || baseBrand.firmNameEn)}
                      </p>
                      <p
                        className="text-xs font-medium truncate"
                        style={{ color: 'var(--brand-accent-text)' }}
                      >
                        {language === 'ne'
                          ? firmNameEn || baseBrand.firmNameEn
                          : firmNameNe || baseBrand.firmNameNe}
                      </p>
                      <p className="text-[11px] text-[#78716C] dark:text-[#8B949E] truncate mt-0.5 font-mono tabular-nums">
                        {licenseLabel || baseBrand.licenseLabel}: {licenseNumber || baseBrand.licenseNumber}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-[11px] font-mono text-[#57534E] dark:text-[#B4BCC8]">
                    <span
                      className="w-5 h-5 rounded-md border border-[#D8CFBE] dark:border-[#2B3340]"
                      style={{ backgroundColor: 'var(--brand-primary)' }}
                      title={t('admin.primaryColor')}
                    />
                    <span
                      className="w-5 h-5 rounded-md border border-[#D8CFBE] dark:border-[#2B3340]"
                      style={{ backgroundColor: 'var(--brand-secondary)' }}
                      title={t('admin.secondaryColor')}
                    />
                    <span>{t('admin.liveTheme')}</span>
                  </div>
                </div>

                {/* Complete Branding Form */}
                <form onSubmit={(e) => void handleSaveBrand(e)} className="space-y-8">
                  {/* Subsection 1: Firm & Advocate Identity */}
                  <div className="pt-5 border-t border-[#EFE9DC] dark:border-[#2B3340] space-y-4">
                    <div>
                      <h2 className="font-editorial text-xl font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                        {t('admin.sec01Title')}
                      </h2>
                      <p className="text-xs text-[#57534E] dark:text-[#B4BCC8] mt-0.5">
                        {t('admin.sec01Sub')}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="adm-firm-en"
                          className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                        >
                          {t('admin.firmEn')}
                        </label>
                        <input
                          id="adm-firm-en"
                          type="text"
                          value={firmNameEn}
                          onChange={(e) => {
                            setFirmNameEn(e.target.value);
                            markBrandEdited();
                          }}
                          required
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="adm-firm-ne"
                          className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                        >
                          {t('admin.firmNe')}
                        </label>
                        <input
                          id="adm-firm-ne"
                          type="text"
                          value={firmNameNe}
                          onChange={(e) => {
                            setFirmNameNe(e.target.value);
                            markBrandEdited();
                          }}
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="adm-principal-en"
                          className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                        >
                          {t('admin.principalEn')}
                        </label>
                        <input
                          id="adm-principal-en"
                          type="text"
                          value={principalNameEn}
                          onChange={(e) => {
                            setPrincipalNameEn(e.target.value);
                            markBrandEdited();
                          }}
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="adm-principal-ne"
                          className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                        >
                          {t('admin.principalNe')}
                        </label>
                        <input
                          id="adm-principal-ne"
                          type="text"
                          value={principalNameNe}
                          onChange={(e) => {
                            setPrincipalNameNe(e.target.value);
                            markBrandEdited();
                          }}
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE]"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="adm-tagline"
                        className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                      >
                        {t('admin.tagline')}
                      </label>
                      <input
                        id="adm-tagline"
                        type="text"
                        value={tagline}
                        onChange={(e) => {
                          setTagline(e.target.value);
                          markBrandEdited();
                        }}
                        placeholder={t('admin.taglinePh')}
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="adm-license-label"
                          className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                        >
                          {t('admin.licenseLabel')}
                        </label>
                        <input
                          id="adm-license-label"
                          type="text"
                          value={licenseLabel}
                          onChange={(e) => {
                            setLicenseLabel(e.target.value);
                            markBrandEdited();
                          }}
                          placeholder="Nepal Bar Council"
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="adm-license-num"
                          className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                        >
                          {t('admin.licenseNum')}
                        </label>
                        <input
                          id="adm-license-num"
                          type="text"
                          value={licenseNumber}
                          onChange={(e) => {
                            setLicenseNumber(e.target.value);
                            markBrandEdited();
                          }}
                          placeholder="NBC-14892"
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm font-mono text-[#1C1917] dark:text-[#F5F3EE]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Subsection 2: Logo Upload / Icon / Monogram & Brand Colors */}
                  <div className="pt-6 border-t border-[#EFE9DC] dark:border-[#2B3340] space-y-5">
                    <div>
                      <h2 className="font-editorial text-xl font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                        {t('admin.sec02Title')}
                      </h2>
                      <p className="text-xs text-[#57534E] dark:text-[#B4BCC8] mt-0.5">
                        {t('admin.sec02Sub')}
                      </p>
                    </div>

                    {/* Logo Mode Switcher */}
                    <div className="space-y-3">
                      <span className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE]">
                        {t('admin.logoMode')}
                      </span>
                      <div className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#F2EDE4] dark:bg-[#0E1116] border border-[#E5DEC9] dark:border-[#2B3340]">
                        {(
                          [
                            { id: 'icon', label: t('admin.logoIcon') },
                            { id: 'text', label: t('admin.logoText') },
                            { id: 'image', label: t('admin.logoImage') },
                          ] as const
                        ).map((tab) => {
                          const active = logoMode === tab.id;
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => {
                                setLogoMode(tab.id);
                                markBrandEdited();
                              }}
                              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                                active
                                  ? 'bg-white dark:bg-[#1C222B] text-[#1C1917] dark:text-[#F5F3EE] shadow-xs'
                                  : 'text-[#57534E] dark:text-[#B4BCC8] hover:text-[#1C1917] dark:hover:text-[#F5F3EE]'
                              }`}
                            >
                              {tab.label}
                            </button>
                          );
                        })}
                      </div>

                      {logoMode === 'icon' && (
                        <div className="grid grid-cols-3 gap-2.5 max-w-md pt-1">
                          {(
                            [
                              { id: 'scale', label: t('admin.iconScale') },
                              { id: 'pillars', label: t('admin.iconPillars') },
                              { id: 'shield', label: t('admin.iconShield') },
                            ] as const
                          ).map((v) => {
                            const selected = logoVariant === v.id;
                            return (
                              <button
                                key={v.id}
                                type="button"
                                onClick={() => {
                                  setLogoVariant(v.id);
                                  markBrandEdited();
                                }}
                                className={`min-h-[44px] px-3 py-2 rounded-xl border flex items-center gap-2 text-xs font-medium cursor-pointer ${
                                  selected
                                    ? 'border-[#1C1917] dark:border-[#94A3B8] bg-[#F2EDE4] dark:bg-[#1C222B] text-[#1C1917] dark:text-[#F5F3EE]'
                                    : 'border-[#E5DEC9] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-[#57534E] dark:text-[#B4BCC8]'
                                }`}
                              >
                                <BrandMark
                                  variant={v.id}
                                  monogram={logoText || baseBrand.logo.monogram}
                                  firmName={firmNameEn}
                                  className="w-7 h-7"
                                />
                                <span>{v.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {logoMode === 'text' && (
                        <div className="max-w-xs pt-1">
                          <label
                            htmlFor="adm-logo-text"
                            className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                          >
                            {t('admin.monogramLabel')}
                          </label>
                          <input
                            id="adm-logo-text"
                            type="text"
                            maxLength={6}
                            value={logoText}
                            onChange={(e) => {
                              setLogoText(e.target.value);
                              markBrandEdited();
                            }}
                            placeholder="e.g., RA"
                            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm font-semibold uppercase text-[#1C1917] dark:text-[#F5F3EE]"
                          />
                        </div>
                      )}

                      {logoMode === 'image' && (
                        <div className="pt-1 flex flex-wrap items-center gap-3">
                          <input
                            ref={logoFileInputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            onChange={(e) => void handleLogoFileUpload(e)}
                            className="hidden"
                          />
                          {logoImageUrl ? (
                            <img
                              src={logoImageUrl}
                              alt="Uploaded firm logo preview"
                              className="w-14 h-14 object-contain rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white p-1"
                            />
                          ) : (
                            <div className="w-14 h-14 rounded-xl border border-dashed border-[#D8CFBE] dark:border-[#2B3340] flex items-center justify-center text-[#78716C] dark:text-[#8B949E]">
                              <ImageIcon className="w-5 h-5" aria-hidden="true" />
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => logoFileInputRef.current?.click()}
                              className="min-h-[42px] px-4 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] hover:bg-[#F2EDE4] dark:hover:bg-[#1C222B] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>
                                {logoImageUrl
                                  ? t('admin.replaceLogo')
                                  : t('admin.uploadLogo')}
                              </span>
                            </button>

                            {logoImageUrl && (
                              <button
                                type="button"
                                onClick={() => {
                                  setLogoImageUrl(undefined);
                                  setLogoMode('icon');
                                  markBrandEdited();
                                }}
                                className="min-h-[42px] px-3 py-2 rounded-xl border border-[#FCA5A5] dark:border-[#7F1D1D] text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5] inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{t('admin.removeLogo')}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Primary & Secondary Color Pickers */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                      <div className="space-y-2.5">
                        <label
                          htmlFor="adm-primary-hex"
                          className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE]"
                        >
                          {t('admin.primaryColor')}
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            aria-label="Pick primary brand color"
                            value={
                              isValidHexColor(primaryColor)
                                ? primaryColor
                                : baseBrand.theme.primary
                            }
                            onChange={(e) => {
                              setPrimaryColor(e.target.value);
                              markBrandEdited();
                            }}
                            className="w-11 h-11 p-1 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#0E1116] cursor-pointer shrink-0"
                          />
                          <input
                            id="adm-primary-hex"
                            type="text"
                            value={primaryColor}
                            onChange={(e) => {
                              setPrimaryColor(e.target.value);
                              markBrandEdited();
                            }}
                            className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm font-mono text-[#1C1917] dark:text-[#F5F3EE]"
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] text-[#78716C] dark:text-[#8B949E]">
                            {t('admin.presetsLabel')}
                          </span>
                          {COLOR_SWATCHES.map((sw) => (
                            <button
                              key={sw.hex}
                              type="button"
                              onClick={() => {
                                setPrimaryColor(sw.hex);
                                markBrandEdited();
                              }}
                              aria-label={sw.label}
                              className="w-7 h-7 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] cursor-pointer transition-transform hover:scale-105"
                              style={{ backgroundColor: sw.hex }}
                            />
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        <label
                          htmlFor="adm-secondary-hex"
                          className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE]"
                        >
                          {t('admin.secondaryColor')}
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            aria-label={t('admin.secondaryColor')}
                            value={
                              isValidHexColor(secondaryColor)
                                ? secondaryColor
                                : baseBrand.theme.secondary
                            }
                            onChange={(e) => {
                              setSecondaryColor(e.target.value);
                              markBrandEdited();
                            }}
                            className="w-11 h-11 p-1 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#0E1116] cursor-pointer shrink-0"
                          />
                          <input
                            id="adm-secondary-hex"
                            type="text"
                            value={secondaryColor}
                            onChange={(e) => {
                              setSecondaryColor(e.target.value);
                              markBrandEdited();
                            }}
                            className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm font-mono text-[#1C1917] dark:text-[#F5F3EE]"
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] text-[#78716C] dark:text-[#8B949E]">
                            {t('admin.presetsLabel')}
                          </span>
                          {SECONDARY_SWATCHES.map((sw) => (
                            <button
                              key={sw.hex}
                              type="button"
                              onClick={() => {
                                setSecondaryColor(sw.hex);
                                markBrandEdited();
                              }}
                              aria-label={sw.label}
                              className="w-7 h-7 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] cursor-pointer transition-transform hover:scale-105"
                              style={{ backgroundColor: sw.hex }}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Subsection 3: Contact Details & Google Maps */}
                  <div className="pt-6 border-t border-[#EFE9DC] dark:border-[#2B3340] space-y-4">
                    <div>
                      <h2 className="font-editorial text-xl font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                        {t('admin.sec03Title')}
                      </h2>
                      <p className="text-xs text-[#57534E] dark:text-[#B4BCC8] mt-0.5">
                        {t('admin.sec03Sub')}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="adm-phone"
                          className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                        >
                          {t('admin.phone')}
                        </label>
                        <input
                          id="adm-phone"
                          type="text"
                          value={phone}
                          onChange={(e) => {
                            setPhone(e.target.value);
                            markBrandEdited();
                          }}
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm font-mono tabular-nums text-[#1C1917] dark:text-[#F5F3EE]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="adm-whatsapp"
                          className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                        >
                          {t('admin.whatsapp')}
                        </label>
                        <input
                          id="adm-whatsapp"
                          type="text"
                          value={whatsapp}
                          onChange={(e) => {
                            setWhatsapp(e.target.value);
                            markBrandEdited();
                          }}
                          placeholder="e.g., 9779841234567"
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm font-mono tabular-nums text-[#1C1917] dark:text-[#F5F3EE]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="adm-email"
                          className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                        >
                          {t('admin.email')}
                        </label>
                        <input
                          id="adm-email"
                          type="email"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            markBrandEdited();
                          }}
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="adm-hours"
                          className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                        >
                          {t('admin.hours')}
                        </label>
                        <input
                          id="adm-hours"
                          type="text"
                          value={officeHours}
                          onChange={(e) => {
                            setOfficeHours(e.target.value);
                            markBrandEdited();
                          }}
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="adm-address"
                          className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                        >
                          {t('admin.addrEn')}
                        </label>
                        <input
                          id="adm-address"
                          type="text"
                          value={officeAddressEn}
                          onChange={(e) => {
                            setOfficeAddressEn(e.target.value);
                            markBrandEdited();
                          }}
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="adm-address-ne"
                          className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                        >
                          {t('admin.addrNe')}
                        </label>
                        <input
                          id="adm-address-ne"
                          type="text"
                          value={officeAddressNe}
                          onChange={(e) => {
                            setOfficeAddressNe(e.target.value);
                            markBrandEdited();
                          }}
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE]"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="adm-maps-url"
                        className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                      >
                        {t('admin.mapsUrl')}
                      </label>
                      <input
                        id="adm-maps-url"
                        type="url"
                        value={googleMapsUrl}
                        onChange={(e) => {
                          setGoogleMapsUrl(e.target.value);
                          markBrandEdited();
                        }}
                        placeholder="https://maps.google.com/?q=Putalisadak+Kathmandu"
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm font-mono text-[#1C1917] dark:text-[#F5F3EE]"
                      />
                    </div>
                  </div>

                  {/* Subsection 4: About / Bio Text & Editable Practice Areas */}
                  <div className="pt-6 border-t border-[#EFE9DC] dark:border-[#2B3340] space-y-5">
                    <div>
                      <h2 className="font-editorial text-xl font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                        {t('admin.sec04Title')}
                      </h2>
                      <p className="text-xs text-[#57534E] dark:text-[#B4BCC8] mt-0.5">
                        {t('admin.sec04Sub')}
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="adm-about-bio"
                        className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                      >
                        {t('admin.aboutBio')}
                      </label>
                      <textarea
                        id="adm-about-bio"
                        rows={4}
                        value={aboutBio}
                        onChange={(e) => {
                          setAboutBio(e.target.value);
                          markBrandEdited();
                        }}
                        placeholder={t('admin.aboutBioPh')}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm leading-relaxed text-[#1C1917] dark:text-[#F5F3EE]"
                      />
                    </div>

                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                          {t('admin.practiceList', { count: practiceAreas.length })}
                        </span>
                        <button
                          type="button"
                          onClick={handleAddPracticeArea}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] hover:bg-[#F2EDE4] dark:hover:bg-[#1C222B] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t('admin.addPractice')}</span>
                        </button>
                      </div>

                      {practiceAreas.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-[#D8CFBE] dark:border-[#2B3340] p-4 text-xs text-[#78716C] dark:text-[#8B949E]">
                          {t('admin.noPractice')}
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {practiceAreas.map((area, idx) => (
                            <div
                              key={`${idx}-${area.index}`}
                              className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] p-4 space-y-3"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className="font-mono text-xs font-semibold tabular-nums"
                                  style={{ color: 'var(--brand-accent-text)' }}
                                >
                                  {t('admin.areaNum', { num: idx + 1 })}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => handleMovePracticeArea(idx, -1)}
                                    aria-label={`${t('admin.areaNum', { num: idx + 1 })} up`}
                                    className="min-h-[32px] min-w-[32px] rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] flex items-center justify-center text-[#57534E] dark:text-[#B4BCC8] disabled:opacity-40 cursor-pointer"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === practiceAreas.length - 1}
                                    onClick={() => handleMovePracticeArea(idx, 1)}
                                    aria-label={`${t('admin.areaNum', { num: idx + 1 })} down`}
                                    className="min-h-[32px] min-w-[32px] rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] flex items-center justify-center text-[#57534E] dark:text-[#B4BCC8] disabled:opacity-40 cursor-pointer"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeletePracticeArea(idx)}
                                    aria-label={`${t('common.delete')} ${area.titleEn}`}
                                    className="min-h-[32px] px-2.5 rounded-lg border border-[#FCA5A5] dark:border-[#7F1D1D] text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5] inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                                    <span>{t('common.delete')}</span>
                                  </button>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div>
                                  <label
                                    htmlFor={`pa-en-${idx}`}
                                    className="block text-[11px] font-medium text-[#57534E] dark:text-[#B4BCC8] mb-1"
                                  >
                                    {t('admin.areaTitleEn')}
                                  </label>
                                  <input
                                    id={`pa-en-${idx}`}
                                    type="text"
                                    value={area.titleEn}
                                    onChange={(e) =>
                                      handleUpdatePracticeArea(idx, {
                                        titleEn: e.target.value,
                                      })
                                    }
                                    className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] text-xs text-[#1C1917] dark:text-[#F5F3EE]"
                                  />
                                </div>
                                <div>
                                  <label
                                    htmlFor={`pa-ne-${idx}`}
                                    className="block text-[11px] font-medium text-[#57534E] dark:text-[#B4BCC8] mb-1"
                                  >
                                    {t('admin.areaTitleNe')}
                                  </label>
                                  <input
                                    id={`pa-ne-${idx}`}
                                    type="text"
                                    value={area.titleNe}
                                    onChange={(e) =>
                                      handleUpdatePracticeArea(idx, {
                                        titleNe: e.target.value,
                                      })
                                    }
                                    className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] text-xs text-[#1C1917] dark:text-[#F5F3EE]"
                                  />
                                </div>
                                <div>
                                  <label
                                    htmlFor={`pa-jur-${idx}`}
                                    className="block text-[11px] font-medium text-[#57534E] dark:text-[#B4BCC8] mb-1"
                                  >
                                    {t('admin.areaJurisdiction')}
                                  </label>
                                  <input
                                    id={`pa-jur-${idx}`}
                                    type="text"
                                    value={area.jurisdictionNote}
                                    onChange={(e) =>
                                      handleUpdatePracticeArea(idx, {
                                        jurisdictionNote: e.target.value,
                                      })
                                    }
                                    className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] text-xs text-[#1C1917] dark:text-[#F5F3EE]"
                                  />
                                </div>
                              </div>

                              <div>
                                <label
                                  htmlFor={`pa-desc-${idx}`}
                                  className="block text-[11px] font-medium text-[#57534E] dark:text-[#B4BCC8] mb-1"
                                >
                                  {t('admin.areaDesc')}
                                </label>
                                <textarea
                                  id={`pa-desc-${idx}`}
                                  rows={2}
                                  value={area.description}
                                  onChange={(e) =>
                                    handleUpdatePracticeArea(idx, {
                                      description: e.target.value,
                                    })
                                  }
                                  className="w-full px-3 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] text-xs text-[#1C1917] dark:text-[#F5F3EE]"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Subsection 5: Default Document Letterhead Header & Footer */}
                  <div className="pt-6 border-t border-[#EFE9DC] dark:border-[#2B3340] space-y-4">
                    <div>
                      <h2 className="font-editorial text-xl font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                        {t('admin.sec05Title')}
                      </h2>
                      <p className="text-xs text-[#57534E] dark:text-[#B4BCC8] mt-0.5">
                        {t('admin.sec05Sub')}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="adm-lh-header"
                          className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                        >
                          {t('admin.lhHeaderLabel')}
                        </label>
                        <textarea
                          id="adm-lh-header"
                          rows={3}
                          value={letterheadHeaderText}
                          onChange={(e) => {
                            setLetterheadHeaderText(e.target.value);
                            markBrandEdited();
                          }}
                          placeholder={t('admin.lhHeaderPh')}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-xs leading-relaxed text-[#1C1917] dark:text-[#F5F3EE]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="adm-lh-footer"
                          className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                        >
                          {t('admin.lhFooterLabel')}
                        </label>
                        <textarea
                          id="adm-lh-footer"
                          rows={3}
                          value={letterheadFooterText}
                          onChange={(e) => {
                            setLetterheadFooterText(e.target.value);
                            markBrandEdited();
                          }}
                          placeholder={t('admin.lhFooterPh')}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-xs leading-relaxed text-[#1C1917] dark:text-[#F5F3EE]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Sticky / Bottom Action Bar */}
                  <div className="pt-5 border-t border-[#EFE9DC] dark:border-[#2B3340] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleResetAllBrandDefaults()}
                        className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#232A36] text-xs font-medium text-[#57534E] dark:text-[#B4BCC8] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t('admin.resetBranding')}</span>
                      </button>

                      {hasUnsavedBrandEdits && (
                        <button
                          type="button"
                          onClick={handleDiscardBrandEdits}
                          className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] whitespace-nowrap cursor-pointer"
                        >
                          {t('admin.discardUnsaved')}
                        </button>
                      )}
                    </div>

                    <button
                      type="submit"
                      className="min-h-[44px] px-6 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer shadow-xs"
                      style={{
                        backgroundColor: 'var(--brand-primary)',
                        color: 'var(--brand-on-primary)',
                      }}
                    >
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>{t('admin.saveBranding')}</span>
                    </button>
                  </div>
                </form>
              </div>
            )}

            {section === 'services' && selectedService && (
              <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] p-5 sm:p-8 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#EFE9DC] dark:border-[#2B3340] pb-4">
                  <div>
                    <p className="text-xs font-medium text-[#78716C] dark:text-[#8B949E]">
                      {t('admin.srvEyebrow')}
                    </p>
                    <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1C1917] dark:text-[#F5F3EE] mt-1">
                      {t('admin.srvTitle')}
                    </h1>
                    <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#B4BCC8] mt-1">
                      {t('admin.srvSub')}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {serviceOverrides.length > 0 && (
                      <button
                        type="button"
                        onClick={() => void onResetAllServiceOverrides()}
                        className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#1C222B] text-xs font-medium text-[#57534E] dark:text-[#B4BCC8] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t('admin.resetOverrides')}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setEditingCustomService(null);
                        setIsServiceBuilderOpen(true);
                      }}
                      className="min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shadow-xs"
                      style={{
                        backgroundColor: 'var(--brand-primary)',
                        color: 'var(--brand-on-primary)',
                      }}
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>{t('admin.addNewService')}</span>
                    </button>
                  </div>
                </div>

                {/* Service Picker List */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {services.map((srv) => {
                    const active = srv.id === selectedService.id;
                    const hasOverride = serviceOverrides.some(
                      (o) => o.serviceId === srv.id
                    );
                    return (
                      <button
                        key={srv.id}
                        type="button"
                        onClick={() => setSelectedServiceId(srv.id)}
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[#1C1917] dark:border-[#94A3B8] bg-[#F2EDE4] dark:bg-[#1C222B]'
                            : 'border-[#E5DEC9] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] hover:bg-[#F2EDE4]/60 dark:hover:bg-[#1C222B]'
                        } ${srv.isHidden ? 'opacity-65' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#78716C] dark:text-[#8B949E]">
                          <span>{srv.code}</span>
                          <div className="flex items-center gap-1.5">
                            {srv.isCustom && (
                              <span className="font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                                {t('common.custom')}
                              </span>
                            )}
                            {srv.hasSampleTemplate && (
                              <span style={{ color: 'var(--brand-accent-text)' }}>
                                {t('common.sampleTemplate')}
                              </span>
                            )}
                            {srv.isHidden && (
                              <span className="text-[#991B1B] dark:text-[#FCA5A5]">
                                {t('common.hidden')}
                              </span>
                            )}
                            {hasOverride && !srv.isHidden && (
                              <span style={{ color: 'var(--brand-accent-text)' }}>
                                {t('admin.editedBadge')}
                              </span>
                            )}
                          </div>
                        </div>
                        <p className="text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE] mt-1 truncate">
                          {pick(srv.titleNe, srv.titleEn)}
                        </p>
                        <p className="text-[11px] font-mono text-[#57534E] dark:text-[#B4BCC8] mt-0.5 tabular-nums">
                          {srv.feeEstimate}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Service Action & Sample Template Bar */}
                {(() => {
                  const selectedCustomRec = customServices.find(
                    (c) => c.id === selectedService.id
                  );
                  const selectedSampleRec = sampleTemplates.find(
                    (s) => s.serviceId === selectedService.id
                  );
                  return (
                    <div className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                            {selectedSampleRec
                              ? t('admin.sampleAttached', { file: selectedSampleRec.fileName })
                              : t('admin.noSampleAttached')}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#57534E] dark:text-[#B4BCC8]">
                            {t('admin.inputFieldsCount', {
                              count: selectedService.intakeFields.length,
                            })}
                          </span>
                          {selectedService.isHidden && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-[#991B1B] dark:text-[#FCA5A5]">
                                {t('admin.hiddenNotice')}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setSampleModalService(selectedService)}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {selectedSampleRec
                              ? t('admin.viewEditSample')
                              : t('admin.uploadSample')}
                          </span>
                        </button>

                        {selectedSampleRec && (
                          <button
                            type="button"
                            onClick={() =>
                              void onDeleteSampleTemplate(selectedService.id)
                            }
                            className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#FCA5A5] dark:border-[#7F1D1D] text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t('admin.deleteSample')}</span>
                          </button>
                        )}

                        {selectedCustomRec && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCustomService(selectedCustomRec);
                              setIsServiceBuilderOpen(true);
                            }}
                            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                          >
                            <FileEdit className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t('admin.editFields')}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            void onToggleServiceHidden(
                              selectedService.id,
                              !selectedService.isHidden
                            )
                          }
                          className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          {selectedService.isHidden ? (
                            <>
                              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{t('admin.showService')}</span>
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{t('admin.hideService')}</span>
                            </>
                          )}
                        </button>

                        {selectedCustomRec &&
                          (confirmDeleteServiceId === selectedCustomRec.id ? (
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeleteCustomService(selectedCustomRec.id);
                                setConfirmDeleteServiceId(null);
                              }}
                              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#991B1B] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                            >
                              {t('admin.confirmDelete')}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDeleteServiceId(selectedCustomRec.id)
                              }
                              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#FCA5A5] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2B1416] text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{t('admin.deleteService')}</span>
                            </button>
                          ))}
                      </div>
                    </div>
                  );
                })()}

                {/* Service Editor Form */}
                <form
                  onSubmit={(e) => void handleSaveService(e)}
                  className="pt-4 border-t border-[#EFE9DC] dark:border-[#2B3340] space-y-4"
                >
                  <div>
                    <h2 className="font-editorial text-xl font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                      {pick(selectedService.titleNe, selectedService.titleEn)}
                    </h2>
                    <p
                      className="text-xs font-medium"
                      style={{ color: 'var(--brand-accent-text)' }}
                    >
                      {language === 'ne'
                        ? `${selectedService.titleEn} · ${selectedService.category}`
                        : `${selectedService.titleNe} · ${selectedService.category}`}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="adm-srv-fee"
                        className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                      >
                        {t('admin.srvFeeLabel')}
                      </label>
                      <input
                        id="adm-srv-fee"
                        type="text"
                        value={feeInput}
                        onChange={(e) => setFeeInput(e.target.value)}
                        placeholder="e.g., NPR 1,000 – 2,500"
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm font-mono text-[#1C1917] dark:text-[#F5F3EE]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="adm-srv-turnaround"
                        className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                      >
                        {t('admin.srvTurnaroundLabel')}
                      </label>
                      <input
                        id="adm-srv-turnaround"
                        type="text"
                        value={turnaroundInput}
                        onChange={(e) => setTurnaroundInput(e.target.value)}
                        placeholder="e.g., Same-day draft"
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="adm-srv-summary"
                      className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                    >
                      {t('admin.srvSummaryLabel')}
                    </label>
                    <textarea
                      id="adm-srv-summary"
                      rows={3}
                      value={summaryInput}
                      onChange={(e) => setSummaryInput(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE]"
                    />
                  </div>

                  {serviceNotice && (
                    <p className="text-xs font-medium text-[#166534] dark:text-[#6EE7B7]">
                      {serviceNotice}
                    </p>
                  )}

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                    {!selectedService.isCustom ? (
                      <button
                        type="button"
                        onClick={() => {
                          const baseSrv = SERVICES_CONFIG.find(
                            (s) => s.id === selectedService.id
                          );
                          if (baseSrv) {
                            setFeeInput(baseSrv.feeEstimate);
                            setTurnaroundInput(baseSrv.turnaround);
                            setSummaryInput(baseSrv.summary);
                          }
                          void onResetServiceOverride(selectedService.id);
                        }}
                        className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] text-xs font-medium text-[#57534E] dark:text-[#B4BCC8] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t('admin.resetThisService')}</span>
                      </button>
                    ) : (
                      <span className="text-xs text-[#78716C] dark:text-[#8B949E]">
                        {t('admin.customIndexedNote')}
                      </span>
                    )}

                    <button
                      type="submit"
                      className="min-h-[44px] px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                      style={{
                        backgroundColor: 'var(--brand-primary)',
                        color: 'var(--brand-on-primary)',
                      }}
                    >
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>{t('admin.saveService')}</span>
                    </button>
                  </div>
                </form>
              </div>
            )}

            {section === 'drafts' && (
              <div className="space-y-6">
                {/* Offline / Queue Ops Strip */}
                <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      {isOnline ? (
                        <Wifi
                          className="w-4 h-4 text-[#166534] dark:text-[#6EE7B7]"
                          aria-hidden="true"
                        />
                      ) : (
                        <WifiOff
                          className="w-4 h-4 text-[#92400E] dark:text-amber-400"
                          aria-hidden="true"
                        />
                      )}
                      <h1 className="font-editorial text-2xl font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                        {t('admin.draftsHeading')}
                      </h1>
                    </div>
                    <p className="text-xs text-[#57534E] dark:text-[#B4BCC8] mt-1 font-mono tabular-nums">
                      {t('admin.draftsSub', {
                        drafts: savedDrafts.length,
                        pending: pendingSyncCount,
                        status: isOnline ? t('common.online') : t('common.offline'),
                      })}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleSimulateOffline(!simulateOffline)}
                      className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                        simulateOffline
                          ? 'bg-[#FFFBEB] dark:bg-[#2B2212] border-[#F59E0B] text-[#92400E] dark:text-amber-300'
                          : 'bg-[#FBF9F5] dark:bg-[#0E1116] border-[#D8CFBE] dark:border-[#2B3340] text-[#1C1917] dark:text-[#F5F3EE]'
                      }`}
                    >
                      <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {simulateOffline ? t('drafts.exitOffline') : t('drafts.testOffline')}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void onSyncQueueNow()}
                      disabled={!isOnline || isSyncingQueue || pendingSyncCount === 0}
                      className="min-h-[40px] px-4 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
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
                          : t('drafts.syncNow', { count: pendingSyncCount })}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Saved Drafts Management */}
                <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE9DC] dark:border-[#2B3340] pb-3">
                    <h2 className="font-editorial text-xl font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                      {t('admin.savedClientDrafts', { count: savedDrafts.length })}
                    </h2>

                    {(savedDrafts.length > 0 || syncQueue.length > 0) && (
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
                              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] text-xs text-[#57534E] dark:text-[#B4BCC8] cursor-pointer"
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
                    <p className="text-xs text-[#57534E] dark:text-[#8B949E] py-4">
                      {t('admin.noDraftsLocal')}
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {savedDrafts.map((rec) => (
                        <div
                          key={rec.id}
                          className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-[11px] font-mono text-[#78716C] dark:text-[#8B949E] tabular-nums">
                              {rec.draft.referenceCode} ·{' '}
                              {rec.draftLanguage === 'nepali'
                                ? t('ws.langNepali')
                                : rec.draftLanguage === 'english'
                                  ? t('ws.langEnglish')
                                  : t('ws.langBilingual')}{' '}
                              ·{' '}
                              {rec.syncStatus === 'synced'
                                ? t('drafts.statusSynced')
                                : rec.syncStatus === 'pending-sync'
                                  ? t('drafts.statusPending')
                                  : t('drafts.statusLocal')}
                            </div>
                            <p className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F3EE] truncate">
                              {pick(rec.serviceTitleNe, rec.serviceTitleEn)} —{' '}
                              {rec.clientName || t('common.unnamedClient')}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => onOpenDraftInEditor(rec)}
                              className="min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                              style={{
                                backgroundColor: 'var(--brand-tint)',
                                color: 'var(--brand-accent-text)',
                              }}
                            >
                              <FileEdit className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{t('common.edit')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                downloadDraftAsDoc(
                                  { ...rec.draft, showLetterhead: rec.showLetterhead },
                                  effectiveBrand
                                )
                              }
                              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>.doc</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void onDeleteDraft(rec.id)}
                              aria-label={`${t('common.delete')} — ${rec.clientName}`}
                              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[#FCA5A5] dark:border-[#7F1D1D] text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{t('common.delete')}</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Queue Management */}
                {syncQueue.length > 0 && (
                  <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] p-5 space-y-3">
                    <h2 className="font-editorial text-xl font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                      {t('admin.syncQueueItems', { count: syncQueue.length })}
                    </h2>
                    <div className="space-y-2">
                      {syncQueue.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] p-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-mono text-[#78716C] dark:text-[#8B949E]">
                              {item.type === 'extract'
                                ? t('drafts.queuePhotoExtract')
                                : t('drafts.queueAiDraft')}{' '}
                              ·{' '}
                              {item.status === 'synced'
                                ? t('drafts.statusSynced')
                                : t('drafts.statusPending')}
                            </p>
                            <p className="text-sm font-medium text-[#1C1917] dark:text-[#F5F3EE] truncate">
                              {item.title}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void onDeleteQueueItem(item.id)}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] text-xs text-[#991B1B] dark:text-[#FCA5A5] cursor-pointer shrink-0"
                          >
                            {t('common.remove')}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {section === 'security' && (
              <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] p-5 sm:p-8 space-y-6">
                <div className="border-b border-[#EFE9DC] dark:border-[#2B3340] pb-4">
                  <p className="text-xs font-medium text-[#78716C] dark:text-[#8B949E]">
                    {t('admin.secEyebrow')}
                  </p>
                  <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1C1917] dark:text-[#F5F3EE] mt-1">
                    {t('admin.secTitle')}
                  </h1>
                  <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#B4BCC8] mt-1">
                    {t('admin.secSub')}
                  </p>
                </div>

                <div className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                      {adminSecurityMeta.isDefaultPin
                        ? t('admin.usingDefaultPin', { pin: DEFAULT_DEMO_ADMIN_PIN })
                        : t('admin.usingCustomPin')}
                    </p>
                    <p className="text-[11px] font-mono text-[#78716C] dark:text-[#8B949E] mt-0.5 tabular-nums">
                      {t('admin.lastUpdated', {
                        time: new Date(adminSecurityMeta.updatedAt).toLocaleString(
                          language === 'ne' ? 'ne-NP' : undefined
                        ),
                      })}
                    </p>
                  </div>

                  {!adminSecurityMeta.isDefaultPin && (
                    <button
                      type="button"
                      onClick={() => {
                        void onResetAdminPin();
                        setPinSuccess(
                          t('admin.pinResetSuccess', { pin: DEFAULT_DEMO_ADMIN_PIN })
                        );
                        setPinError(null);
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t('admin.resetPin1234')}</span>
                    </button>
                  )}
                </div>

                <form onSubmit={(e) => void handlePinSubmit(e)} className="space-y-4 max-w-md">
                  <div>
                    <label
                      htmlFor="adm-cur-pin"
                      className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                    >
                      {t('admin.curPinLabel')}
                    </label>
                    <input
                      id="adm-cur-pin"
                      type="password"
                      value={currentPinInput}
                      onChange={(e) => setCurrentPinInput(e.target.value)}
                      placeholder={t('admin.curPinPh')}
                      required
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm font-mono text-[#1C1917] dark:text-[#F5F3EE]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="adm-new-pin"
                      className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                    >
                      {t('admin.newPinLabel')}
                    </label>
                    <input
                      id="adm-new-pin"
                      type="password"
                      value={newPinInput}
                      onChange={(e) => setNewPinInput(e.target.value)}
                      placeholder={t('admin.newPinPh')}
                      required
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm font-mono text-[#1C1917] dark:text-[#F5F3EE]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="adm-confirm-pin"
                      className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                    >
                      {t('admin.confirmPinLabel')}
                    </label>
                    <input
                      id="adm-confirm-pin"
                      type="password"
                      value={confirmPinInput}
                      onChange={(e) => setConfirmPinInput(e.target.value)}
                      placeholder={t('admin.confirmPinPh')}
                      required
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm font-mono text-[#1C1917] dark:text-[#F5F3EE]"
                    />
                  </div>

                  {pinError && (
                    <p
                      role="alert"
                      className="text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5]"
                    >
                      {pinError}
                    </p>
                  )}

                  {pinSuccess && (
                    <p className="text-xs font-medium text-[#166534] dark:text-[#6EE7B7]">
                      {pinSuccess}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="min-h-[44px] px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--brand-primary)',
                      color: 'var(--brand-on-primary)',
                    }}
                  >
                    <KeyRound className="w-4 h-4" aria-hidden="true" />
                    <span>{t('admin.updatePinBtn')}</span>
                  </button>
                </form>
              </div>
            )}
          </section>
        </div>
      </main>

      <ServiceBuilderModal
        isOpen={isServiceBuilderOpen}
        creatorRole="admin"
        isOnline={isOnline}
        nextServiceCode={generateNextCustomServiceCode(services)}
        editingService={editingCustomService}
        existingSample={
          editingCustomService
            ? sampleTemplates.find(
                (s) => s.serviceId === editingCustomService.id
              ) ?? null
            : null
        }
        onSaveService={async (rec, sampleRec, removeSample) => {
          await onSaveCustomService(rec, sampleRec, removeSample);
          setSelectedServiceId(rec.id);
          setServiceNotice(
            t('admin.noticeSrvSaved', { title: pick(rec.titleNe, rec.titleEn) })
          );
        }}
        onClose={() => {
          setIsServiceBuilderOpen(false);
          setEditingCustomService(null);
        }}
      />

      <SampleTemplateModal
        isOpen={Boolean(sampleModalService)}
        service={sampleModalService}
        existingSample={
          sampleModalService
            ? sampleTemplates.find(
                (s) => s.serviceId === sampleModalService.id
              ) ?? null
            : null
        }
        isOnline={isOnline}
        onSaveSample={onSaveSampleTemplate}
        onDeleteSample={onDeleteSampleTemplate}
        onClose={() => setSampleModalService(null)}
      />
    </div>
  );
};
