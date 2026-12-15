import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  CheckSquare,
  Copy,
  Download,
  FileEdit,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  Mic,
  MicOff,
  Moon,
  Plus,
  Printer,
  RotateCcw,
  Save,
  ScanLine,
  Search,
  ShieldCheck,
  Sliders,
  Sparkles,
  Square,
  Stamp,
  Sun,
  Trash2,
  Type as TypeIcon,
  Upload,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { WhiteLabelBrandConfig } from '../config/whiteLabelConfig';
import {
  ClientContextData,
  LegalServiceConfig,
  SERVICE_CATEGORY_LABELS_NE,
  SERVICES_CONFIG,
  ServiceCategory,
} from '../config/servicesConfig';
import { useTranslation } from '../i18n/LanguageContext';
import {
  CustomServiceRecord,
  OfflineSyncQueueItem,
  SampleTemplateRecord,
  SavedDraftRecord,
} from '../storage/offlineDb';
import { generateNextCustomServiceCode } from '../utils/customServiceBuilder';
import { applySampleTemplateAutoFill } from '../utils/sampleTemplateUtils';
import {
  buildPlainTextDraft,
  downloadDraftAsDoc,
  downloadDraftAsTxt,
  ExportableDraftPayload,
} from '../utils/documentExport';
import {
  computeAdaptiveBrandTokens,
  ThemeMode,
} from '../utils/themeUtils';
import { unicodeToPreeti } from '../utils/unicodePreetiConverter';
import { BrandMark } from './BrandMark';
import { DocumentScannerCanvas } from './DocumentScannerCanvas';
import { GlossaryTranslatorPanel } from './GlossaryTranslatorPanel';
import { LanguageToggle } from './LanguageToggle';
import { SampleTemplateModal } from './SampleTemplateModal';
import { ServiceBuilderModal } from './ServiceBuilderModal';
import { ThemeToggle } from './ThemeToggle';
import { UnicodePreetiPanel } from './UnicodePreetiPanel';

interface LegalHelperWorkspaceProps {
  brand: WhiteLabelBrandConfig;
  services: LegalServiceConfig[];
  customServices: CustomServiceRecord[];
  sampleTemplates: SampleTemplateRecord[];
  customLogoText?: string;
  initialServiceId: string;
  initialDraftRecord?: SavedDraftRecord | null;
  isOnline: boolean;
  savedCount: number;
  pendingSyncCount: number;
  themeMode: ThemeMode;
  isAdminAuthenticated: boolean;
  onToggleTheme: () => void;
  onBackToWebsite: () => void;
  onOpenSavedDrafts: () => void;
  onOpenSettings: () => void;
  onOpenAdminDashboard: () => void;
  onSaveDraft: (record: SavedDraftRecord) => Promise<void>;
  onQueueOfflineRequest: (item: OfflineSyncQueueItem) => Promise<void>;
  onSaveCustomService: (
    service: CustomServiceRecord,
    sampleRecord: SampleTemplateRecord | null,
    removeSample: boolean
  ) => Promise<void>;
  onSaveSampleTemplate: (record: SampleTemplateRecord) => Promise<void>;
  onDeleteSampleTemplate: (serviceId: string) => Promise<void>;
}

type WorkspaceStep = 'step-a' | 'step-b';
type InputMode = 'camera' | 'gallery' | 'scan' | 'manual';
type StepBStage = 'input-review' | 'final-draft';
type SpeechLanguage = 'en-US' | 'ne-NP';
type DraftLanguageMode = 'nepali' | 'english' | 'bilingual';

interface EditableDraftState {
  referenceCode: string;
  headingEn: string;
  headingNe: string;
  addressedTo: string;
  bodyText: string;
  clauses: { title: string; detail: string }[];
  signatoryLine: string;
}

interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  0: { transcript: string };
}

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: ArrayLike<BrowserSpeechRecognitionResult>;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const BASE_CATEGORY_IDS: ('All' | ServiceCategory)[] = [
  'All',
  'Civic & Court',
  'Property & Tenancy',
  'Translation',
];

const TODAY_ISO = new Date().toISOString().slice(0, 10);

const EMPTY_CLIENT_CONTEXT: ClientContextData = {
  fullName: '',
  citizenshipNo: '',
  fatherGrandfatherName: '',
  address: '',
  date: TODAY_ISO,
  caseNotes: '',
};

const SAMPLE_EXTRACTED_CONTEXT_EN: ClientContextData = {
  fullName: 'Suman Raj Adhikari',
  citizenshipNo: '27-01-75-09314 (Kathmandu)',
  fatherGrandfatherName: 'Krishna Prasad Adhikari / Hari Adhikari',
  address: 'Kathmandu Metropolitan City, Ward No. 28, Bagbazar',
  date: TODAY_ISO,
  caseNotes:
    'Requesting verified legal drafting for official municipal and family documentation. Original citizenship verified on desk.',
};

const SAMPLE_EXTRACTED_CONTEXT_NE: ClientContextData = {
  fullName: 'सुमन राज अधिकारी',
  citizenshipNo: '२७-०१-७५-०९३१४ (काठमाडौं)',
  fatherGrandfatherName: 'कृष्ण प्रसाद अधिकारी / हरि अधिकारी',
  address: 'काठमाडौं महानगरपालिका, वडा नं. २८, बागबजार',
  date: TODAY_ISO,
  caseNotes:
    'वडा कार्यालय तथा पारिवारिक प्रयोजनका लागि प्रमाणित कानुनी कागजात मस्यौदा तयार गरिदिन अनुरोध छ। सक्कल नागरिकता रुजु गरिएको छ।',
};

function buildDefaultServiceFields(
  servicesList: LegalServiceConfig[]
): Record<string, Record<string, string>> {
  const initial: Record<string, Record<string, string>> = {};
  const list = servicesList.length > 0 ? servicesList : SERVICES_CONFIG;
  for (const service of list) {
    const fields: Record<string, string> = {};
    for (const field of service.intakeFields) {
      fields[field.key] = field.defaultValue;
    }
    initial[service.id] = fields;
  }
  return initial;
}

export const LegalHelperWorkspace: React.FC<LegalHelperWorkspaceProps> = ({
  brand,
  services,
  customServices,
  sampleTemplates,
  customLogoText,
  initialServiceId,
  initialDraftRecord,
  isOnline,
  savedCount,
  pendingSyncCount,
  themeMode,
  isAdminAuthenticated,
  onToggleTheme,
  onBackToWebsite,
  onOpenSavedDrafts,
  onOpenSettings,
  onOpenAdminDashboard,
  onSaveDraft,
  onQueueOfflineRequest,
  onSaveCustomService,
  onSaveSampleTemplate,
  onDeleteSampleTemplate,
}) => {
  const { language, t, pick, pickList } = useTranslation();

  const [step, setStep] = useState<WorkspaceStep>(() =>
    initialDraftRecord ? 'step-b' : 'step-a'
  );
  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    initialDraftRecord?.serviceId ?? initialServiceId
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | ServiceCategory>('All');
  const [checkedDocsByService, setCheckedDocsByService] = useState<
    Record<string, Record<number, boolean>>
  >({});

  // Step B State
  const [inputMode, setInputMode] = useState<InputMode>('manual');
  const [stepBStage, setStepBStage] = useState<StepBStage>(() =>
    initialDraftRecord ? 'final-draft' : 'input-review'
  );
  const [rawImageUrl, setRawImageUrl] = useState<string | null>(null);
  const [processedScanUrl, setProcessedScanUrl] = useState<string | null>(null);
  const [extractionStatusNote, setExtractionStatusNote] = useState<string | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);

  const [clientContext, setClientContext] = useState<ClientContextData>(
    () => initialDraftRecord?.clientContext ?? EMPTY_CLIENT_CONTEXT
  );
  const [serviceFieldsMap, setServiceFieldsMap] = useState<
    Record<string, Record<string, string>>
  >(() => {
    const base = buildDefaultServiceFields(services);
    if (initialDraftRecord) {
      base[initialDraftRecord.serviceId] = {
        ...(base[initialDraftRecord.serviceId] ?? {}),
        ...initialDraftRecord.serviceFields,
      };
    }
    return base;
  });

  // Speech-to-text state (syncs with UI language default)
  const [speechLang, setSpeechLang] = useState<SpeechLanguage>(() =>
    language === 'ne' ? 'ne-NP' : 'en-US'
  );
  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  // Step 3 & 4 Draft Generation, Editing, Letterhead, Preeti, Glossary & Offline Persistence
  const [draftLanguage, setDraftLanguage] = useState<DraftLanguageMode>(
    () =>
      initialDraftRecord?.draftLanguage ??
      (language === 'ne' ? 'nepali' : 'english')
  );
  const [isGeneratingDraft, setIsGeneratingDraft] = useState(false);
  const [draftModeNote, setDraftModeNote] = useState<string | null>(() =>
    initialDraftRecord
      ? initialDraftRecord.syncStatus === 'pending-sync'
        ? t('ws.statusLoadedPending')
        : t('ws.statusLoadedSaved')
      : null
  );
  const [draftError, setDraftError] = useState<string | null>(null);
  const [showLetterhead, setShowLetterhead] = useState(
    () => initialDraftRecord?.showLetterhead ?? true
  );
  const [isEditingDraft, setIsEditingDraft] = useState(false);
  const [isPreetiMode, setIsPreetiMode] = useState(false);
  const [showGlossaryPanel, setShowGlossaryPanel] = useState(false);
  const [showPreetiPanel, setShowPreetiPanel] = useState(false);
  const [paperPreviewTheme, setPaperPreviewTheme] = useState<'light' | 'dark'>('light');

  const [editableDraft, setEditableDraft] = useState<EditableDraftState | null>(
    () => initialDraftRecord?.draft ?? null
  );
  const [currentDraftId, setCurrentDraftId] = useState<string | null>(
    () => initialDraftRecord?.id ?? null
  );
  const [draftSavedFlash, setDraftSavedFlash] = useState(false);
  const [copied, setCopied] = useState(false);

  // Custom Service Builder, Sample Template Modal & Sample vs Standard Format Toggle
  const [isServiceBuilderOpen, setIsServiceBuilderOpen] = useState(false);
  const [editingCustomService, setEditingCustomService] =
    useState<CustomServiceRecord | null>(null);
  const [sampleModalService, setSampleModalService] =
    useState<LegalServiceConfig | null>(null);
  const [templateMode, setTemplateMode] = useState<'sample' | 'standard'>(
    'standard'
  );

  // Hidden file inputs for Camera & Gallery
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialDraftRecord) {
      setSelectedServiceId(initialDraftRecord.serviceId);
      setClientContext(initialDraftRecord.clientContext);
      setServiceFieldsMap((prev) => ({
        ...prev,
        [initialDraftRecord.serviceId]: {
          ...(prev[initialDraftRecord.serviceId] ?? {}),
          ...initialDraftRecord.serviceFields,
        },
      }));
      setDraftLanguage(initialDraftRecord.draftLanguage);
      setShowLetterhead(initialDraftRecord.showLetterhead);
      setEditableDraft(initialDraftRecord.draft);
      setCurrentDraftId(initialDraftRecord.id);
      setStep('step-b');
      setStepBStage('final-draft');
      setIsEditingDraft(false);
      setDraftModeNote(
        initialDraftRecord.syncStatus === 'pending-sync'
          ? t('ws.statusLoadedPending')
          : t('ws.statusLoadedSaved')
      );
    } else {
      setSelectedServiceId(initialServiceId);
    }
  }, [initialServiceId, initialDraftRecord, t]);

  // Sync default draft output and speech dictation language with UI language unless bilingual is chosen
  useEffect(() => {
    if (!initialDraftRecord) {
      setSpeechLang(language === 'ne' ? 'ne-NP' : 'en-US');
      setDraftLanguage((prev) =>
        prev === 'bilingual' ? 'bilingual' : language === 'ne' ? 'nepali' : 'english'
      );
    }
  }, [language, initialDraftRecord]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  const activeServicesList = services.length > 0 ? services : SERVICES_CONFIG;

  // Backfill default fields whenever new custom services are added dynamically
  useEffect(() => {
    setServiceFieldsMap((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const srv of activeServicesList) {
        if (!next[srv.id]) {
          changed = true;
          const defaults: Record<string, string> = {};
          for (const field of srv.intakeFields) {
            defaults[field.key] = field.defaultValue;
          }
          next[srv.id] = defaults;
        }
      }
      return changed ? next : prev;
    });
  }, [activeServicesList]);

  const categoryFilters = useMemo(() => {
    const seen = new Set(BASE_CATEGORY_IDS);
    const extras: ('All' | ServiceCategory)[] = [];
    for (const srv of activeServicesList) {
      if (!seen.has(srv.category)) {
        seen.add(srv.category);
        extras.push(srv.category);
      }
    }
    return [...BASE_CATEGORY_IDS, ...extras].map((catId) => ({
      id: catId,
      label:
        catId === 'All'
          ? t('landing.catAll')
          : language === 'ne'
          ? SERVICE_CATEGORY_LABELS_NE[catId] ?? catId
          : catId,
    }));
  }, [activeServicesList, language, t]);

  const selectedService: LegalServiceConfig = useMemo(
    () =>
      activeServicesList.find((s) => s.id === selectedServiceId) ??
      activeServicesList[0],
    [activeServicesList, selectedServiceId]
  );

  const activeSampleTemplate = useMemo(
    () =>
      sampleTemplates.find((s) => s.serviceId === selectedService.id) ?? null,
    [sampleTemplates, selectedService.id]
  );

  const selectedCustomRecord = useMemo(
    () => customServices.find((c) => c.id === selectedService.id) ?? null,
    [customServices, selectedService.id]
  );

  // Default to Sample Template layout when a custom sample exists for the active service
  useEffect(() => {
    setTemplateMode(activeSampleTemplate ? 'sample' : 'standard');
  }, [selectedService.id, Boolean(activeSampleTemplate)]);

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeServicesList.filter((service) => {
      const matchesCat =
        categoryFilter === 'All' || service.category === categoryFilter;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        service.titleEn.toLowerCase().includes(q) ||
        service.titleNe.toLowerCase().includes(q) ||
        service.code.toLowerCase().includes(q) ||
        service.summary.toLowerCase().includes(q) ||
        (service.summaryNe ?? '').toLowerCase().includes(q)
      );
    });
  }, [activeServicesList, searchQuery, categoryFilter]);

  const paperBrandTokens = useMemo(
    () =>
      computeAdaptiveBrandTokens(
        brand.theme.primary,
        brand.theme.secondary,
        paperPreviewTheme
      ),
    [brand.theme.primary, brand.theme.secondary, paperPreviewTheme]
  );

  const activeServiceValues = serviceFieldsMap[selectedService.id] ?? {};

  const localFallbackPreview = useMemo(() => {
    if (activeSampleTemplate && templateMode === 'sample') {
      return applySampleTemplateAutoFill(
        activeSampleTemplate.extractedText,
        selectedService,
        activeServiceValues,
        brand,
        clientContext,
        draftLanguage
      );
    }
    return selectedService.generatePreview(
      activeServiceValues,
      brand,
      clientContext,
      draftLanguage
    );
  }, [
    activeSampleTemplate,
    templateMode,
    selectedService,
    activeServiceValues,
    brand,
    clientContext,
    draftLanguage,
  ]);

  const activeDraft: EditableDraftState = editableDraft ?? {
    referenceCode: localFallbackPreview.referenceCode,
    headingEn: localFallbackPreview.headingEn,
    headingNe: localFallbackPreview.headingNe,
    addressedTo: localFallbackPreview.addressedTo,
    bodyText: localFallbackPreview.bodyParagraphs.join('\n\n'),
    clauses: localFallbackPreview.clauses,
    signatoryLine: localFallbackPreview.signatoryLine,
  };

  // Apply 1-click Unicode -> Preeti conversion for display/copy when toggled
  const renderedDraft: EditableDraftState = useMemo(() => {
    if (!isPreetiMode) return activeDraft;
    return {
      ...activeDraft,
      headingNe: unicodeToPreeti(activeDraft.headingNe),
      addressedTo: unicodeToPreeti(activeDraft.addressedTo),
      bodyText: unicodeToPreeti(activeDraft.bodyText),
      clauses: activeDraft.clauses.map((c) => ({
        title: unicodeToPreeti(c.title),
        detail: unicodeToPreeti(c.detail),
      })),
      signatoryLine: unicodeToPreeti(activeDraft.signatoryLine),
    };
  }, [activeDraft, isPreetiMode]);

  const exportPayload: ExportableDraftPayload = {
    ...renderedDraft,
    showLetterhead,
    encodingNote: isPreetiMode ? 'Preeti Font Encoding' : 'Unicode UTF-8',
  };

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawImageUrl(reader.result);
        setInputMode('scan');
        setExtractionStatusNote(null);
        setExtractError(null);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const syncContextToServiceFields = (
    nextCtx: ClientContextData,
    serviceId: string
  ) => {
    setServiceFieldsMap((prev) => {
      const current = { ...(prev[serviceId] ?? {}) };
      if (nextCtx.fullName.trim()) {
        if ('applicantName' in current) current.applicantName = nextCtx.fullName;
        if ('tenantName' in current) current.tenantName = nextCtx.fullName;
        if ('grantorName' in current) current.grantorName = nextCtx.fullName;
        if ('petitionerName' in current) current.petitionerName = nextCtx.fullName;
        if ('clientName' in current) current.clientName = nextCtx.fullName;
      }
      if (nextCtx.citizenshipNo.trim() && 'citizenshipNo' in current) {
        current.citizenshipNo = nextCtx.citizenshipNo;
      }
      if (
        nextCtx.fatherGrandfatherName.trim() &&
        'fatherGrandfatherName' in current
      ) {
        current.fatherGrandfatherName = nextCtx.fatherGrandfatherName;
      }
      if (nextCtx.address.trim()) {
        if ('wardOffice' in current) current.wardOffice = nextCtx.address;
        if ('propertyLocation' in current) current.propertyLocation = nextCtx.address;
        if ('address' in current) current.address = nextCtx.address;
      }
      if (nextCtx.date.trim() && 'date' in current) {
        current.date = nextCtx.date;
      }
      if (nextCtx.caseNotes.trim()) {
        if ('supportingFacts' in current) current.supportingFacts = nextCtx.caseNotes;
        if ('authorityDetails' in current) current.authorityDetails = nextCtx.caseNotes;
        if ('prayerDetails' in current) current.prayerDetails = nextCtx.caseNotes;
        if ('caseNotes' in current) current.caseNotes = nextCtx.caseNotes;
      }
      return {
        ...prev,
        [serviceId]: current,
      };
    });
  };

  const queueOfflineExtraction = async (
    imageDataUrl: string,
    statusMessage: string
  ) => {
    const sampleFallback =
      language === 'ne' ? SAMPLE_EXTRACTED_CONTEXT_NE : SAMPLE_EXTRACTED_CONTEXT_EN;
    const merged: ClientContextData = {
      fullName: clientContext.fullName || sampleFallback.fullName,
      citizenshipNo: clientContext.citizenshipNo || sampleFallback.citizenshipNo,
      fatherGrandfatherName:
        clientContext.fatherGrandfatherName || sampleFallback.fatherGrandfatherName,
      address: clientContext.address || sampleFallback.address,
      date: clientContext.date || TODAY_ISO,
      caseNotes:
        clientContext.caseNotes ||
        (language === 'ne'
          ? 'अफलाइन खिचिएको स्क्यान — इन्टरनेट आएपछि AI बाट जाँचिन यन्त्रमै सुरक्षित गरिएको छ।'
          : 'Captured offline — queued in IndexedDB for AI OCR verification when online.'),
    };

    setClientContext(merged);
    syncContextToServiceFields(merged, selectedService.id);

    const svcTitle = pick(selectedService.titleNe, selectedService.titleEn);
    await onQueueOfflineRequest({
      id: `extract_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type: 'extract',
      title: `${svcTitle} · ${merged.fullName}`,
      status: 'pending',
      createdAt: new Date().toISOString(),
      payload: {
        imageDataUrl,
        serviceTitle: selectedService.titleEn,
      },
    });

    setExtractionStatusNote(statusMessage);
  };

  const runAiExtraction = async (imageDataUrl: string) => {
    setIsExtracting(true);
    setExtractError(null);
    setExtractionStatusNote(null);

    try {
      if (!isOnline) {
        await queueOfflineExtraction(
          imageDataUrl,
          t('ws.statusOfflineExtract')
        );
        return;
      }

      const res = await fetch('/api/gemini/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageDataUrl,
          serviceTitle: selectedService.titleEn,
        }),
      });
      const payload = await res.json();

      if (!res.ok) {
        setExtractError(
          payload.error ||
            (language === 'ne'
              ? 'AI बाट विवरण पढ्न सकिएन। कृपया हातैले सच्याउनुहोस् वा नमुना विवरण प्रयोग गर्नुहोस्।'
              : 'AI extraction failed. You can edit fields manually or use Sample Data.')
        );
        return;
      }

      const ext = payload.data ?? {};
      const merged: ClientContextData = {
        fullName: ext.fullName || clientContext.fullName,
        citizenshipNo: ext.citizenshipNo || clientContext.citizenshipNo,
        fatherGrandfatherName:
          ext.fatherGrandfatherName || clientContext.fatherGrandfatherName,
        address: ext.address || clientContext.address,
        date: ext.date || clientContext.date || TODAY_ISO,
        caseNotes: ext.caseNotes || clientContext.caseNotes,
      };

      setClientContext(merged);
      syncContextToServiceFields(merged, selectedService.id);
      setExtractionStatusNote(
        payload.mode === 'demo-fallback'
          ? t('ws.statusDemoExtract')
          : t('ws.statusAiExtract')
      );
    } catch {
      await queueOfflineExtraction(
        imageDataUrl,
        t('ws.statusOfflineExtract')
      );
    } finally {
      setIsExtracting(false);
    }
  };

  const handleApplyScan = (processedDataUrl: string) => {
    setProcessedScanUrl(processedDataUrl);
    setInputMode('manual');
    void runAiExtraction(processedDataUrl);
  };

  const handleFillSampleContext = () => {
    const sampleData =
      language === 'ne' ? SAMPLE_EXTRACTED_CONTEXT_NE : SAMPLE_EXTRACTED_CONTEXT_EN;
    setClientContext(sampleData);
    syncContextToServiceFields(sampleData, selectedService.id);
    setExtractionStatusNote(t('ws.statusDemoSample'));
  };

  const handleContextFieldChange = (
    key: keyof ClientContextData,
    value: string
  ) => {
    setClientContext((prev) => ({ ...prev, [key]: value }));
  };

  const handleServiceFieldChange = (key: string, value: string) => {
    setServiceFieldsMap((prev) => ({
      ...prev,
      [selectedService.id]: {
        ...(prev[selectedService.id] ?? {}),
        [key]: value,
      },
    }));
  };

  const toggleDocChecklist = (index: number) => {
    setCheckedDocsByService((prev) => ({
      ...prev,
      [selectedService.id]: {
        ...(prev[selectedService.id] ?? {}),
        [index]: !prev[selectedService.id]?.[index],
      },
    }));
  };

  const handleToggleSpeech = () => {
    setSpeechError(null);
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = win.SpeechRecognition ?? win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setSpeechError(t('ws.speechUnsupported'));
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = speechLang;
      recognition.continuous = true;
      recognition.interimResults = false;

      recognition.onresult = (event) => {
        let spoken = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          if (event.results[i].isFinal) {
            spoken += `${event.results[i][0].transcript} `;
          }
        }
        if (spoken.trim()) {
          setClientContext((prev) => ({
            ...prev,
            caseNotes: prev.caseNotes
              ? `${prev.caseNotes.trim()} ${spoken.trim()}`
              : spoken.trim(),
          }));
        }
      };

      recognition.onerror = () => {
        setSpeechError(t('ws.micPermissionErr'));
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setSpeechError(t('ws.micPermissionErr'));
      setIsListening(false);
    }
  };

  const buildOfflineDraftSnapshot = (
    requestedLang: DraftLanguageMode
  ): EditableDraftState => {
    const preview =
      activeSampleTemplate && templateMode === 'sample'
        ? applySampleTemplateAutoFill(
            activeSampleTemplate.extractedText,
            selectedService,
            activeServiceValues,
            brand,
            clientContext,
            requestedLang
          )
        : selectedService.generatePreview(
            activeServiceValues,
            brand,
            clientContext,
            requestedLang
          );

    if (requestedLang === 'nepali') {
      return {
        referenceCode: preview.referenceCode,
        headingEn: '',
        headingNe: preview.headingNe || selectedService.titleNe,
        addressedTo: preview.addressedTo,
        bodyText: preview.bodyParagraphs.join('\n\n'),
        clauses: preview.clauses,
        signatoryLine: preview.signatoryLine,
      };
    }

    if (requestedLang === 'english') {
      return {
        referenceCode: preview.referenceCode,
        headingEn: preview.headingEn || selectedService.titleEn,
        headingNe: '',
        addressedTo: preview.addressedTo,
        bodyText: preview.bodyParagraphs.join('\n\n'),
        clauses: preview.clauses,
        signatoryLine: preview.signatoryLine,
      };
    }

    return {
      referenceCode: preview.referenceCode,
      headingEn: preview.headingEn,
      headingNe: preview.headingNe,
      addressedTo: preview.addressedTo,
      bodyText: preview.bodyParagraphs.join('\n\n'),
      clauses: preview.clauses,
      signatoryLine: preview.signatoryLine,
    };
  };

  const persistDraftToIndexedDb = async (
    draftId: string,
    snapshot: EditableDraftState,
    requestedLang: DraftLanguageMode,
    syncStatus: SavedDraftRecord['syncStatus']
  ) => {
    await onSaveDraft({
      id: draftId,
      brandId: brand.id,
      brandName: pick(brand.firmNameNe, brand.firmNameEn),
      serviceId: selectedService.id,
      serviceTitleEn: selectedService.titleEn,
      serviceTitleNe: selectedService.titleNe,
      clientName: clientContext.fullName.trim() || t('common.unnamedClient'),
      draftLanguage: requestedLang,
      showLetterhead,
      draft: snapshot,
      clientContext,
      serviceFields: serviceFieldsMap[selectedService.id] ?? {},
      syncStatus,
      updatedAt: new Date().toISOString(),
    });
  };

  const generateDraftViaApi = async (requestedLang: DraftLanguageMode) => {
    syncContextToServiceFields(clientContext, selectedService.id);
    setIsGeneratingDraft(true);
    setDraftError(null);
    setDraftModeNote(null);

    const draftId =
      currentDraftId ||
      `draft_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setCurrentDraftId(draftId);

    const requestBody = {
      brand: {
        firmNameEn: brand.firmNameEn,
        firmNameNe: brand.firmNameNe,
        principalNameEn: brand.principalNameEn,
        licenseNumber: brand.licenseNumber,
        contact: {
          phone: brand.contact.phone,
          officeAddressEn: brand.contact.officeAddressEn,
        },
      },
      service: {
        id: selectedService.id,
        titleEn: selectedService.titleEn,
        titleNe: selectedService.titleNe,
        intakeFields: selectedService.intakeFields.map((f) => ({
          key: f.key,
          label: f.label,
        })),
      },
      clientContext,
      serviceFields: serviceFieldsMap[selectedService.id] ?? {},
      draftLanguage: requestedLang,
      templateMode: activeSampleTemplate ? templateMode : ('standard' as const),
      sampleTemplateText:
        activeSampleTemplate && templateMode === 'sample'
          ? activeSampleTemplate.extractedText
          : undefined,
    };

    const handleOfflineDraftFallback = async (reason: string) => {
      const offlineSnapshot = buildOfflineDraftSnapshot(requestedLang);
      setEditableDraft(offlineSnapshot);
      await persistDraftToIndexedDb(
        draftId,
        offlineSnapshot,
        requestedLang,
        'pending-sync'
      );
      await onQueueOfflineRequest({
        id: `queue_draft_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        type: 'draft',
        title: `${pick(selectedService.titleNe, selectedService.titleEn)} · ${clientContext.fullName.trim() || t('common.unnamedClient')}`,
        status: 'pending',
        createdAt: new Date().toISOString(),
        linkedDraftId: draftId,
        payload: requestBody,
      });
      setDraftModeNote(reason);
      setIsEditingDraft(false);
      setIsPreetiMode(false);
      setStepBStage('final-draft');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    try {
      if (!isOnline) {
        await handleOfflineDraftFallback(t('ws.statusOfflineDraft'));
        return;
      }

      const res = await fetch('/api/gemini/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });

      const payload = await res.json();
      if (!res.ok) {
        setDraftError(
          payload.error ||
            (language === 'ne'
              ? 'AI मस्यौदा तयार गर्न सकिएन। स्थानीय ढाँचा प्रयोग गरिएको छ।'
              : 'Could not generate AI legal draft.')
        );
        const fallbackSnapshot = buildOfflineDraftSnapshot(requestedLang);
        setEditableDraft(fallbackSnapshot);
        await persistDraftToIndexedDb(
          draftId,
          fallbackSnapshot,
          requestedLang,
          'offline-local'
        );
        setStepBStage('final-draft');
        return;
      }

      const d = payload.data ?? {};
      const nextSnapshot: EditableDraftState = {
        referenceCode: d.referenceCode || localFallbackPreview.referenceCode,
        headingEn: d.headingEn ?? '',
        headingNe: d.headingNe ?? '',
        addressedTo: d.addressedTo ?? '',
        bodyText: Array.isArray(d.bodyParagraphs)
          ? d.bodyParagraphs.join('\n\n')
          : localFallbackPreview.bodyParagraphs.join('\n\n'),
        clauses: Array.isArray(d.clauses) ? d.clauses : localFallbackPreview.clauses,
        signatoryLine: d.signatoryLine || localFallbackPreview.signatoryLine,
      };
      setEditableDraft(nextSnapshot);
      await persistDraftToIndexedDb(
        draftId,
        nextSnapshot,
        requestedLang,
        payload.mode === 'demo-fallback' ? 'offline-local' : 'synced'
      );

      const langBadge =
        requestedLang === 'nepali'
          ? t('ws.langNepali')
          : requestedLang === 'english'
          ? t('ws.langEnglish')
          : t('ws.langBilingual');

      setDraftModeNote(
        payload.mode === 'demo-fallback'
          ? t('ws.statusDemoDraft')
          : t('ws.statusAiDraft', { lang: langBadge })
      );
      setIsEditingDraft(false);
      setIsPreetiMode(false);
      setStepBStage('final-draft');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      await handleOfflineDraftFallback(t('ws.statusOfflineDraft'));
    } finally {
      setIsGeneratingDraft(false);
    }
  };

  const handleSaveCurrentDraft = async () => {
    const draftId =
      currentDraftId ||
      `draft_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setCurrentDraftId(draftId);
    await persistDraftToIndexedDb(
      draftId,
      activeDraft,
      draftLanguage,
      isOnline ? 'synced' : 'offline-local'
    );
    setDraftSavedFlash(true);
    window.setTimeout(() => setDraftSavedFlash(false), 2000);
  };

  const handleGenerateFinalDraft = (e: React.FormEvent) => {
    e.preventDefault();
    void generateDraftViaApi(draftLanguage);
  };

  const handleCopyDraft = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainTextDraft(exportPayload, brand));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleInsertTermIntoDraft = (termText: string) => {
    setEditableDraft((prev) => {
      const base = prev ?? activeDraft;
      return {
        ...base,
        bodyText: base.bodyText ? `${base.bodyText}\n${termText}` : termText,
      };
    });
  };

  const handleApplyTranslationToDraft = (translated: string) => {
    setEditableDraft((prev) => {
      const base = prev ?? activeDraft;
      return {
        ...base,
        bodyText: translated,
      };
    });
    setIsPreetiMode(false);
  };

  const whatsappShareUrl = `https://wa.me/${brand.contact.whatsapp}?text=${encodeURIComponent(
    language === 'ne'
      ? `नमस्ते ${pick(brand.firmNameNe, brand.firmNameEn)},\nमैले कानुनी मस्यौदा तयार पारेको छु:\nसेवा: ${selectedService.titleNe} (${selectedService.titleEn})\nसेवाग्राही: ${clientContext.fullName || 'उल्लेख नभएको'}\nनागरिकता: ${clientContext.citizenshipNo || 'उल्लेख नभएको'}\nसन्दर्भ: ${activeDraft.referenceCode}`
      : `Namaste ${brand.firmNameEn},\nI prepared a legal draft (${draftLanguage}):\nService: ${selectedService.titleEn} (${selectedService.titleNe})\nClient: ${clientContext.fullName || 'Not specified'}\nCitizenship: ${clientContext.citizenshipNo || 'Not specified'}\nRef: ${activeDraft.referenceCode}`
  )}`;

  const checkedCount = Object.values(
    checkedDocsByService[selectedService.id] ?? {}
  ).filter(Boolean).length;

  return (
    <div className="min-h-screen bg-[#FBF9F5] dark:bg-[#0E1116] text-[#1C1917] dark:text-[#F5F3EE] flex flex-col">
      {/* Hidden File Inputs for Camera & Gallery */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFilePicked}
        className="hidden"
        aria-hidden="true"
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handleFilePicked}
        className="hidden"
        aria-hidden="true"
      />

      {/* Full-Screen Workspace Header */}
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-[#FBF9F5]/95 dark:bg-[#0E1116]/95 backdrop-blur-md border-b border-[#E5DEC9] dark:border-[#2B3340]">
        <div className="max-w-6xl mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onBackToWebsite}
              className="min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] text-xs sm:text-sm font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{t('ws.backToWebsite')}</span>
              <span className="sm:hidden">{t('ws.siteShort')}</span>
            </button>

            <div className="hidden lg:flex items-center gap-2.5 min-w-0 pl-1">
              <BrandMark
                variant={brand.logo.variant}
                monogram={brand.logo.monogram}
                customLogoText={customLogoText}
                imageUrl={brand.logo.imageUrl}
                firmName={pick(brand.firmNameNe, brand.firmNameEn)}
                className="w-8 h-8"
              />
              <div className="min-w-0">
                <p className="font-editorial text-sm font-semibold text-[#1C1917] dark:text-[#F5F3EE] truncate leading-none">
                  {pick(brand.firmNameNe, brand.firmNameEn)}
                </p>
                <p className="text-[11px] font-mono text-[#78716C] dark:text-[#8B949E] tabular-nums truncate mt-0.5">
                  {brand.licenseNumber}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Online / Offline Status Indicator */}
            <span
              className={`hidden md:inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold whitespace-nowrap ${
                isOnline
                  ? 'bg-[#F0FDF4] dark:bg-[#052E16]/70 border-[#BBF7D0] dark:border-[#166534] text-[#166534] dark:text-[#86EFAC]'
                  : 'bg-[#FFFBEB] dark:bg-[#451A03]/60 border-[#FDE68A] dark:border-[#92400E] text-[#92400E] dark:text-[#FCD34D]'
              }`}
            >
              {isOnline ? (
                <Wifi className="w-3 h-3" aria-hidden="true" />
              ) : (
                <WifiOff className="w-3 h-3" aria-hidden="true" />
              )}
              <span>{isOnline ? t('common.online') : t('common.offline')}</span>
            </span>

            {isAdminAuthenticated && (
              <button
                type="button"
                onClick={onOpenAdminDashboard}
                title={t('nav.adminModeActive')}
                className="min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                style={{
                  backgroundColor: 'var(--brand-tint)',
                  borderColor: 'var(--brand-secondary-text)',
                  color: 'var(--brand-accent-text)',
                }}
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden lg:inline">{t('nav.adminModeActive')}</span>
                <span className="lg:hidden">{t('nav.adminShort')}</span>
              </button>
            )}

            {/* Saved Drafts & Queue Access */}
            <button
              type="button"
              onClick={onOpenSavedDrafts}
              title={t('drafts.title')}
              aria-label={t('drafts.title')}
              className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5 text-[#57534E] dark:text-[#B4BCC8] shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">{t('nav.drafts')}</span>
              <span className="font-mono tabular-nums text-[11px] text-[#57534E] dark:text-[#B4BCC8]">
                ({savedCount}
                {pendingSyncCount > 0 ? `·${pendingSyncCount}q` : ''})
              </span>
            </button>

            {/* White-Label Settings Access */}
            <button
              type="button"
              onClick={onOpenSettings}
              title={t('nav.whiteLabel')}
              aria-label={t('nav.whiteLabel')}
              className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5 text-[#57534E] dark:text-[#B4BCC8] shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">{t('nav.whiteLabel')}</span>
            </button>

            <LanguageToggle compact />
            <ThemeToggle themeMode={themeMode} onToggle={onToggleTheme} />

            {/* 2-Step Indicator Switcher */}
            <div className="flex items-center gap-1 p-1 bg-[#F2EDE4] dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] rounded-xl shrink-0">
              <button
                type="button"
                onClick={() => setStep('step-a')}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  step === 'step-a'
                    ? 'shadow-xs'
                    : 'text-[#57534E] dark:text-[#B4BCC8] hover:text-[#1C1917] dark:hover:text-[#F5F3EE]'
                }`}
                style={
                  step === 'step-a'
                    ? {
                        backgroundColor: 'var(--brand-primary)',
                        color: 'var(--brand-on-primary)',
                      }
                    : undefined
                }
              >
                {t('ws.step1Chip')}
              </button>
              <button
                type="button"
                onClick={() => setStep('step-b')}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  step === 'step-b'
                    ? 'shadow-xs'
                    : 'text-[#57534E] dark:text-[#B4BCC8] hover:text-[#1C1917] dark:hover:text-[#F5F3EE]'
                }`}
                style={
                  step === 'step-b'
                    ? {
                        backgroundColor: 'var(--brand-primary)',
                        color: 'var(--brand-on-primary)',
                      }
                    : undefined
                }
              >
                {t('ws.step2Chip')}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Workspace Container */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10">
        {step === 'step-a' ? (
          /* ============================================================= */
          /* STEP A: CHOOSE DOCUMENT / SERVICE + REQUIRED DETAILS CHECKLIST*/
          /* ============================================================= */
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E5DEC9] dark:border-[#2B3340] pb-6">
              <div>
                <p className="text-xs font-medium text-[#78716C] dark:text-[#8B949E]">
                  {t('ws.stepAOf2')}
                </p>
                <h1 className="font-editorial text-2xl sm:text-4xl font-semibold text-[#1C1917] dark:text-[#F5F3EE] mt-1 text-balance">
                  {t('ws.chooseHeading')}
                </h1>
                <p className="mt-1.5 text-sm text-[#57534E] dark:text-[#B4BCC8] max-w-2xl">
                  {t('ws.chooseSub')}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto shrink-0">
                <div className="relative w-full sm:w-72">
                  <Search
                    className="w-4 h-4 text-[#78716C] dark:text-[#8B949E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t('ws.searchPlaceholder')}
                    aria-label={t('ws.searchPlaceholder')}
                    className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] text-sm text-[#1C1917] dark:text-[#F5F3EE] placeholder:text-[#A8A29E] dark:placeholder:text-[#6E7681] focus:outline-none focus:border-[#1C1917] dark:focus:border-[#F5F3EE]"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setEditingCustomService(null);
                    setIsServiceBuilderOpen(true);
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
                  style={{
                    backgroundColor: 'var(--brand-primary)',
                    color: 'var(--brand-on-primary)',
                  }}
                >
                  <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t('ws.addNewService').replace(/^\+\s*/, '')}</span>
                </button>
              </div>
            </div>

            {/* Category Filter Tabs */}
            <div className="flex items-center gap-1 p-1 bg-[#F2EDE4] dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] rounded-xl w-fit max-w-full overflow-x-auto">
              {categoryFilters.map((cat) => {
                const active = categoryFilter === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryFilter(cat.id)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#252D3A] text-[#1C1917] dark:text-[#F5F3EE] shadow-xs'
                        : 'text-[#57534E] dark:text-[#B4BCC8] hover:text-[#1C1917] dark:hover:text-[#F5F3EE]'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 space-y-3.5">
                {filteredServices.length === 0 ? (
                  <div className="rounded-2xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] p-8 text-center">
                    <p className="font-editorial text-xl font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                      {t('ws.noResults')}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setCategoryFilter('All');
                      }}
                      className="mt-4 min-h-[40px] px-4 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#1C222B] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] cursor-pointer"
                    >
                      {t('ws.resetFilters')}
                    </button>
                  </div>
                ) : (
                  filteredServices.map((service) => {
                    const isSelected = service.id === selectedService.id;
                    const primaryTitle = pick(service.titleNe, service.titleEn);
                    const secondaryTitle = pick(service.titleEn, service.titleNe);
                    return (
                      <button
                        key={service.id}
                        type="button"
                        onClick={() => setSelectedServiceId(service.id)}
                        className={`w-full text-left rounded-2xl p-5 transition-all duration-150 border cursor-pointer ${
                          isSelected
                            ? ''
                            : 'bg-white dark:bg-[#161B22] border-[#E5DEC9] dark:border-[#2B3340] hover:border-[#CFC4AE] dark:hover:border-[#3A4556]'
                        }`}
                        style={
                          isSelected
                            ? {
                                backgroundColor: 'var(--brand-tint)',
                                borderColor: 'var(--brand-primary)',
                              }
                            : undefined
                        }
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="text-xs text-[#78716C] dark:text-[#8B949E] tabular-nums flex flex-wrap items-center gap-2">
                              <span className="font-mono font-medium text-[#57534E] dark:text-[#B4BCC8]">
                                {service.code}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {language === 'ne'
                                  ? SERVICE_CATEGORY_LABELS_NE[service.category] ??
                                    service.categoryNe ??
                                    service.category
                                  : service.category}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{pick(service.turnaroundNe, service.turnaround)}</span>
                              {service.isCustom && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                                    {t('common.custom')}
                                  </span>
                                </>
                              )}
                              {service.hasSampleTemplate && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span style={{ color: 'var(--brand-accent-text)' }}>
                                    {t('ws.sampleAttached')}
                                  </span>
                                </>
                              )}
                            </div>
                            <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-[#1C1917] dark:text-[#F5F3EE] mt-1.5">
                              {primaryTitle}
                            </h2>
                            {secondaryTitle && secondaryTitle !== primaryTitle && (
                              <p
                                className="text-sm font-medium"
                                style={{ color: 'var(--brand-accent-text)' }}
                              >
                                {secondaryTitle}
                              </p>
                            )}
                          </div>

                          <div className="shrink-0 text-right">
                            <span className="text-xs font-mono font-medium text-[#1C1917] dark:text-[#F5F3EE] tabular-nums block">
                              {pick(service.feeEstimateNe, service.feeEstimate)}
                            </span>
                            {isSelected && (
                              <span
                                className="inline-flex items-center gap-1 text-xs font-semibold mt-1"
                                style={{ color: 'var(--brand-accent-text)' }}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                {t('ws.selectedBadge')}
                              </span>
                            )}
                          </div>
                        </div>

                        <p className="mt-2.5 text-sm text-[#57534E] dark:text-[#B4BCC8] leading-relaxed">
                          {pick(service.summaryNe, service.summary)}
                        </p>
                      </button>
                    );
                  })
                )}
              </div>

              <aside className="lg:col-span-5 bg-white dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] rounded-2xl p-5 sm:p-6 lg:sticky lg:top-24">
                <div className="pb-4 border-b border-[#EFE9DC] dark:border-[#2B3340] flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-mono text-[#78716C] dark:text-[#8B949E] tabular-nums">
                      {selectedService.code} ·{' '}
                      {pick(selectedService.turnaroundNe, selectedService.turnaround)}
                    </p>
                    <h3 className="font-editorial text-2xl font-semibold text-[#1C1917] dark:text-[#F5F3EE] mt-1">
                      {pick(selectedService.titleNe, selectedService.titleEn)}
                    </h3>
                    {pick(selectedService.titleEn, selectedService.titleNe) !==
                      pick(selectedService.titleNe, selectedService.titleEn) && (
                      <p className="text-xs font-medium" style={{ color: 'var(--brand-accent-text)' }}>
                        {pick(selectedService.titleEn, selectedService.titleNe)}
                      </p>
                    )}
                  </div>
                  {selectedCustomRecord && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCustomService(selectedCustomRecord);
                        setIsServiceBuilderOpen(true);
                      }}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#1C222B] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <FileEdit className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t('ws.editFields')}</span>
                    </button>
                  )}
                </div>

                {/* Custom Sample Document Card */}
                <div className="mt-4 rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                      {t('ws.sampleSectionTitle')}
                    </span>
                    {activeSampleTemplate && (
                      <span className="text-[11px] font-mono text-[#166534] dark:text-[#6EE7B7]">
                        {activeSampleTemplate.fileName}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#57534E] dark:text-[#B4BCC8]">
                    {activeSampleTemplate
                      ? t('ws.sampleAttachedHint')
                      : t('ws.sampleUploadHint')}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSampleModalService(selectedService)}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {activeSampleTemplate ? t('ws.editSample') : t('ws.uploadSample')}
                      </span>
                    </button>
                    {activeSampleTemplate && (
                      <button
                        type="button"
                        onClick={() => void onDeleteSampleTemplate(selectedService.id)}
                        className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-[#FCA5A5] dark:border-[#7F1D1D] text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t('common.delete')}</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-4">
                  <h4 className="text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE] mb-2">
                    {t('ws.requiredDetails')}
                  </h4>
                  <ul className="space-y-1.5 text-xs sm:text-sm text-[#44403C] dark:text-[#B4BCC8]">
                    {pickList(
                      selectedService.requiredClientFieldsNe,
                      selectedService.requiredClientFields
                    ).map((reqItem) => (
                      <li key={reqItem} className="flex items-start gap-2">
                        <span
                          className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                          style={{ backgroundColor: 'var(--brand-secondary-text)' }}
                          aria-hidden="true"
                        />
                        <span>{reqItem}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-5 pt-4 border-t border-[#EFE9DC] dark:border-[#2B3340]">
                  <div className="flex items-center justify-between mb-2.5">
                    <h4 className="text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                      {t('ws.requiredDocuments')}
                    </h4>
                    <span className="text-[11px] font-mono text-[#78716C] dark:text-[#8B949E] tabular-nums">
                      {t('ws.readyCount', {
                        checked: checkedCount,
                        total: pickList(
                          selectedService.requiredDocumentsNe,
                          selectedService.requiredDocuments
                        ).length,
                      })}
                    </span>
                  </div>
                  <ul className="space-y-2">
                    {pickList(
                      selectedService.requiredDocumentsNe,
                      selectedService.requiredDocuments
                    ).map((docItem, idx) => {
                      const isChecked = Boolean(
                        checkedDocsByService[selectedService.id]?.[idx]
                      );
                      return (
                        <li key={docItem}>
                          <button
                            type="button"
                            onClick={() => toggleDocChecklist(idx)}
                            className="w-full min-h-[42px] text-left px-3 py-2 rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] flex items-start gap-2.5 text-xs text-[#44403C] dark:text-[#B4BCC8] transition-colors cursor-pointer"
                          >
                            {isChecked ? (
                              <CheckSquare
                                className="w-4 h-4 shrink-0 mt-0.5"
                                style={{ color: 'var(--brand-accent-text)' }}
                                aria-hidden="true"
                              />
                            ) : (
                              <Square
                                className="w-4 h-4 shrink-0 mt-0.5 text-[#A8A29E] dark:text-[#6E7681]"
                                aria-hidden="true"
                              />
                            )}
                            <span className={isChecked ? 'line-through text-[#78716C] dark:text-[#6E7681]' : ''}>
                              {docItem}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setStep('step-b');
                    setStepBStage('input-review');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="mt-6 w-full min-h-[48px] px-5 py-3 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-95 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--brand-primary)',
                    color: 'var(--brand-on-primary)',
                  }}
                >
                  <span>{t('ws.continueToInput')}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
              </aside>
            </div>
          </div>
        ) : (
          /* ============================================================= */
          /* STEP B: 4 CLIENT INPUT MODES -> REVIEW -> AI DRAFT STUDIO     */
          /* ============================================================= */
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5DEC9] dark:border-[#2B3340] pb-5">
              <div>
                <div className="text-xs text-[#78716C] dark:text-[#8B949E] flex flex-wrap items-center gap-2">
                  <span>{t('ws.stepBOf2')}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[#1C1917] dark:text-[#F5F3EE]">
                    {pick(selectedService.titleNe, selectedService.titleEn)}
                  </span>
                  {pick(selectedService.titleEn, selectedService.titleNe) !==
                    pick(selectedService.titleNe, selectedService.titleEn) && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span style={{ color: 'var(--brand-accent-text)' }}>
                        {pick(selectedService.titleEn, selectedService.titleNe)}
                      </span>
                    </>
                  )}
                </div>
                <h1 className="font-editorial text-2xl sm:text-4xl font-semibold text-[#1C1917] dark:text-[#F5F3EE] mt-1 text-balance">
                  {stepBStage === 'input-review'
                    ? t('ws.stageInputTitle')
                    : t('ws.stageDraftTitle')}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setStep('step-a')}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] cursor-pointer"
                >
                  {t('ws.changeService')}
                </button>
                {stepBStage === 'final-draft' && (
                  <button
                    type="button"
                    onClick={() => setStepBStage('input-review')}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#F2EDE4] dark:bg-[#1C222B] hover:bg-[#E8DFCE] dark:hover:bg-[#252D3A] text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileEdit className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t('ws.backToReviewForm')}</span>
                  </button>
                )}
              </div>
            </div>

            {stepBStage === 'input-review' ? (
              <div className="space-y-8">
                {/* 4 Client Context Input Options */}
                <section aria-label={t('ws.inputStageTitle')}>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h2 className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                      {t('ws.inputStageTitle')}
                    </h2>
                    <span className="text-xs text-[#78716C] dark:text-[#8B949E]">
                      {t('ws.inputStageSub')}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setInputMode('camera');
                        cameraInputRef.current?.click();
                      }}
                      className={`min-h-[76px] p-4 rounded-2xl border text-left transition-colors cursor-pointer flex flex-col justify-between ${
                        inputMode === 'camera'
                          ? ''
                          : 'bg-white dark:bg-[#161B22] border-[#E5DEC9] dark:border-[#2B3340] hover:border-[#CFC4AE] dark:hover:border-[#3A4556]'
                      }`}
                      style={
                        inputMode === 'camera'
                          ? {
                              backgroundColor: 'var(--brand-tint)',
                              borderColor: 'var(--brand-primary)',
                            }
                          : undefined
                      }
                    >
                      <Camera
                        className="w-5 h-5"
                        style={{ color: 'var(--brand-accent-text)' }}
                        aria-hidden="true"
                      />
                      <div className="mt-2">
                        <div className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                          {t('ws.modeCamera')}
                        </div>
                        <div className="text-[11px] text-[#57534E] dark:text-[#B4BCC8]">
                          {t('ws.modeCameraDesc')}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setInputMode('gallery');
                        galleryInputRef.current?.click();
                      }}
                      className={`min-h-[76px] p-4 rounded-2xl border text-left transition-colors cursor-pointer flex flex-col justify-between ${
                        inputMode === 'gallery'
                          ? ''
                          : 'bg-white dark:bg-[#161B22] border-[#E5DEC9] dark:border-[#2B3340] hover:border-[#CFC4AE] dark:hover:border-[#3A4556]'
                      }`}
                      style={
                        inputMode === 'gallery'
                          ? {
                              backgroundColor: 'var(--brand-tint)',
                              borderColor: 'var(--brand-primary)',
                            }
                          : undefined
                      }
                    >
                      <ImageIcon
                        className="w-5 h-5"
                        style={{ color: 'var(--brand-accent-text)' }}
                        aria-hidden="true"
                      />
                      <div className="mt-2">
                        <div className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                          {t('ws.modeGallery')}
                        </div>
                        <div className="text-[11px] text-[#57534E] dark:text-[#B4BCC8]">
                          {t('ws.modeGalleryDesc')}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setInputMode('scan')}
                      className={`min-h-[76px] p-4 rounded-2xl border text-left transition-colors cursor-pointer flex flex-col justify-between ${
                        inputMode === 'scan'
                          ? ''
                          : 'bg-white dark:bg-[#161B22] border-[#E5DEC9] dark:border-[#2B3340] hover:border-[#CFC4AE] dark:hover:border-[#3A4556]'
                      }`}
                      style={
                        inputMode === 'scan'
                          ? {
                              backgroundColor: 'var(--brand-tint)',
                              borderColor: 'var(--brand-primary)',
                            }
                          : undefined
                      }
                    >
                      <ScanLine
                        className="w-5 h-5"
                        style={{ color: 'var(--brand-accent-text)' }}
                        aria-hidden="true"
                      />
                      <div className="mt-2">
                        <div className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                          {t('ws.modeScan')}
                        </div>
                        <div className="text-[11px] text-[#57534E] dark:text-[#B4BCC8]">
                          {t('ws.modeScanDesc')}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setInputMode('manual')}
                      className={`min-h-[76px] p-4 rounded-2xl border text-left transition-colors cursor-pointer flex flex-col justify-between ${
                        inputMode === 'manual'
                          ? ''
                          : 'bg-white dark:bg-[#161B22] border-[#E5DEC9] dark:border-[#2B3340] hover:border-[#CFC4AE] dark:hover:border-[#3A4556]'
                      }`}
                      style={
                        inputMode === 'manual'
                          ? {
                              backgroundColor: 'var(--brand-tint)',
                              borderColor: 'var(--brand-primary)',
                            }
                          : undefined
                      }
                    >
                      <FileEdit
                        className="w-5 h-5"
                        style={{ color: 'var(--brand-accent-text)' }}
                        aria-hidden="true"
                      />
                      <div className="mt-2">
                        <div className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                          {t('ws.modeManual')}
                        </div>
                        <div className="text-[11px] text-[#57534E] dark:text-[#B4BCC8]">
                          {t('ws.modeManualDesc')}
                        </div>
                      </div>
                    </button>
                  </div>
                </section>

                {/* Active Scanner Panel */}
                {(inputMode === 'scan' || inputMode === 'camera' || inputMode === 'gallery') && (
                  <section className="bg-white dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] rounded-2xl p-4 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                      <div>
                        <h3 className="font-editorial text-xl font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                          {t('ws.scannerCardTitle')}
                        </h3>
                        <p className="text-xs text-[#57534E] dark:text-[#B4BCC8]">
                          {t('ws.scannerCardSub')}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setInputMode('manual')}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#1C222B] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] cursor-pointer"
                      >
                        {t('ws.switchToManual')}
                      </button>
                    </div>

                    <DocumentScannerCanvas
                      sourceImageUrl={rawImageUrl}
                      onLoadImageUrl={(dataUrl) => setRawImageUrl(dataUrl)}
                      onTriggerCamera={() => cameraInputRef.current?.click()}
                      onTriggerGallery={() => galleryInputRef.current?.click()}
                      onApplyScan={handleApplyScan}
                    />
                  </section>
                )}

                {/* Merged Editable Review Form */}
                <form
                  onSubmit={handleGenerateFinalDraft}
                  className="bg-white dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] rounded-2xl p-5 sm:p-8 space-y-6"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#EFE9DC] dark:border-[#2B3340]">
                    <div>
                      <h2 className="font-editorial text-2xl font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                        {t('ws.mergedReviewTitle')}
                      </h2>
                      <p className="text-xs text-[#57534E] dark:text-[#B4BCC8] mt-0.5">
                        {t('ws.mergedReviewSub')}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleFillSampleContext}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#F2EDE4] dark:bg-[#1C222B] hover:bg-[#E7DEC9] dark:hover:bg-[#252D3A] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t('ws.fillSampleDemo')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setClientContext(EMPTY_CLIENT_CONTEXT);
                          setExtractionStatusNote(null);
                          setExtractError(null);
                        }}
                        className="min-h-[40px] px-3 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] hover:bg-[#FBF9F5] dark:hover:bg-[#252D3A] text-xs font-medium text-[#57534E] dark:text-[#B4BCC8] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t('ws.clearFields')}</span>
                      </button>
                    </div>
                  </div>

                  {/* Extraction Status / Loading / Error */}
                  {isExtracting && (
                    <div className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#1C222B] p-3.5 flex items-center gap-2.5 text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE]">
                      <Loader2
                        className="w-4 h-4 animate-spin shrink-0"
                        style={{ color: 'var(--brand-accent-text)' }}
                        aria-hidden="true"
                      />
                      <span>{t('ws.extractingPhoto')}</span>
                    </div>
                  )}

                  {extractError && (
                    <div className="rounded-xl border border-[#FCA5A5] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#450A0A]/40 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#991B1B] dark:text-[#FCA5A5]">
                      <span>{extractError}</span>
                      <button
                        type="button"
                        onClick={handleFillSampleContext}
                        className="underline font-semibold cursor-pointer"
                      >
                        {t('ws.fillSampleDemo')}
                      </button>
                    </div>
                  )}

                  {processedScanUrl && (
                    <div className="rounded-2xl border border-[#E5DEC9] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#1C222B] p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                      <img
                        src={processedScanUrl}
                        alt={t('ws.scannerCardTitle')}
                        className="w-full sm:w-44 h-28 object-cover rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                          <CheckCircle2
                            className="w-4 h-4 shrink-0"
                            style={{ color: 'var(--brand-accent-text)' }}
                            aria-hidden="true"
                          />
                          <span>
                            {extractionStatusNote || t('ws.statusAiExtract')}
                          </span>
                        </div>
                        <p className="text-xs text-[#57534E] dark:text-[#B4BCC8] mt-1 leading-relaxed">
                          {t('ws.scanVerifyHint')}
                        </p>
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => setInputMode('scan')}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] cursor-pointer"
                          >
                            {t('ws.reCropScan')}
                          </button>
                          <button
                            type="button"
                            onClick={() => void runAiExtraction(processedScanUrl)}
                            disabled={isExtracting}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] cursor-pointer"
                          >
                            {t('ws.rerunExtract')}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Standard Client Identity Fields */}
                  <div>
                    <h3 className="text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE] mb-3">
                      {t('ws.clientIdentityTitle')}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="ctx-full-name"
                          className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                        >
                          {t('ws.fullName')}
                        </label>
                        <input
                          id="ctx-full-name"
                          type="text"
                          value={clientContext.fullName}
                          onChange={(e) =>
                            handleContextFieldChange('fullName', e.target.value)
                          }
                          placeholder={t('ws.fullNamePh')}
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE] placeholder:text-[#A8A29E] dark:placeholder:text-[#6E7681] focus:outline-none focus:bg-white dark:focus:bg-[#161B22] focus:border-[#1C1917] dark:focus:border-[#F5F3EE]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="ctx-citizenship"
                          className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                        >
                          {t('ws.citizenshipNo')}
                        </label>
                        <input
                          id="ctx-citizenship"
                          type="text"
                          value={clientContext.citizenshipNo}
                          onChange={(e) =>
                            handleContextFieldChange('citizenshipNo', e.target.value)
                          }
                          placeholder={t('ws.citizenshipPh')}
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm font-mono text-[#1C1917] dark:text-[#F5F3EE] placeholder:font-sans placeholder:text-[#A8A29E] dark:placeholder:text-[#6E7681] focus:outline-none focus:bg-white dark:focus:bg-[#161B22] focus:border-[#1C1917] dark:focus:border-[#F5F3EE]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="ctx-lineage"
                          className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                        >
                          {t('ws.lineage')}
                        </label>
                        <input
                          id="ctx-lineage"
                          type="text"
                          value={clientContext.fatherGrandfatherName}
                          onChange={(e) =>
                            handleContextFieldChange('fatherGrandfatherName', e.target.value)
                          }
                          placeholder={t('ws.lineagePh')}
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE] placeholder:text-[#A8A29E] dark:placeholder:text-[#6E7681] focus:outline-none focus:bg-white dark:focus:bg-[#161B22] focus:border-[#1C1917] dark:focus:border-[#F5F3EE]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="ctx-date"
                          className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                        >
                          {t('ws.date')}
                        </label>
                        <input
                          id="ctx-date"
                          type="date"
                          value={clientContext.date}
                          onChange={(e) => handleContextFieldChange('date', e.target.value)}
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm font-mono text-[#1C1917] dark:text-[#F5F3EE] focus:outline-none focus:bg-white dark:focus:bg-[#161B22] focus:border-[#1C1917] dark:focus:border-[#F5F3EE]"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label
                          htmlFor="ctx-address"
                          className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                        >
                          {t('ws.address')}
                        </label>
                        <input
                          id="ctx-address"
                          type="text"
                          value={clientContext.address}
                          onChange={(e) => handleContextFieldChange('address', e.target.value)}
                          placeholder={t('ws.addressPh')}
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE] placeholder:text-[#A8A29E] dark:placeholder:text-[#6E7681] focus:outline-none focus:bg-white dark:focus:bg-[#161B22] focus:border-[#1C1917] dark:focus:border-[#F5F3EE]"
                        />
                      </div>

                      {/* Case Notes + Switchable EN / NE Speech-to-Text */}
                      <div className="sm:col-span-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                          <label
                            htmlFor="ctx-case-notes"
                            className="text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE]"
                          >
                            {t('ws.caseNotes')}
                          </label>

                          <div className="flex items-center gap-1.5">
                            <div
                              role="group"
                              aria-label={t('ws.voiceDictate')}
                              className="flex items-center p-0.5 rounded-lg bg-[#F2EDE4] dark:bg-[#1C222B] border border-[#E5DEC9] dark:border-[#2B3340]"
                            >
                              <button
                                type="button"
                                onClick={() => setSpeechLang('en-US')}
                                className={`min-h-[30px] px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                                  speechLang === 'en-US'
                                    ? 'bg-white dark:bg-[#252D3A] text-[#1C1917] dark:text-[#F5F3EE] shadow-xs'
                                    : 'text-[#57534E] dark:text-[#B4BCC8]'
                                }`}
                              >
                                EN
                              </button>
                              <button
                                type="button"
                                onClick={() => setSpeechLang('ne-NP')}
                                className={`min-h-[30px] px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                                  speechLang === 'ne-NP'
                                    ? 'bg-white dark:bg-[#252D3A] text-[#1C1917] dark:text-[#F5F3EE] shadow-xs'
                                    : 'text-[#57534E] dark:text-[#B4BCC8]'
                                }`}
                              >
                                नेपाली
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={handleToggleSpeech}
                              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer border ${
                                isListening
                                  ? ''
                                  : 'bg-white dark:bg-[#1C222B] text-[#1C1917] dark:text-[#F5F3EE] border-[#D8CFBE] dark:border-[#2B3340] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A]'
                              }`}
                              style={
                                isListening
                                  ? {
                                      backgroundColor: 'var(--brand-primary)',
                                      color: 'var(--brand-on-primary)',
                                      borderColor: 'var(--brand-primary)',
                                    }
                                  : undefined
                              }
                            >
                              {isListening ? (
                                <>
                                  <span
                                    className="w-2 h-2 rounded-full bg-white animate-pulse"
                                    aria-hidden="true"
                                  />
                                  <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>{t('ws.voiceStop')}</span>
                                </>
                              ) : (
                                <>
                                  <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>
                                    {speechLang === 'ne-NP'
                                      ? t('ws.dictateNe')
                                      : t('ws.dictateEn')}
                                  </span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        <textarea
                          id="ctx-case-notes"
                          rows={3}
                          value={clientContext.caseNotes}
                          onChange={(e) =>
                            handleContextFieldChange('caseNotes', e.target.value)
                          }
                          placeholder={t('ws.caseNotesPh')}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE] placeholder:text-[#A8A29E] dark:placeholder:text-[#6E7681] focus:outline-none focus:bg-white dark:focus:bg-[#161B22] focus:border-[#1C1917] dark:focus:border-[#F5F3EE]"
                        />
                        {speechError && (
                          <p className="mt-1.5 text-xs text-[#991B1B] dark:text-[#FCA5A5]">{speechError}</p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Service-Specific Draft Fields */}
                  <div className="pt-5 border-t border-[#EFE9DC] dark:border-[#2B3340]">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <h3 className="text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                        {t('ws.specificClausesHeading', {
                          title: pick(selectedService.titleNe, selectedService.titleEn),
                        })}
                      </h3>
                      <button
                        type="button"
                        onClick={() =>
                          syncContextToServiceFields(clientContext, selectedService.id)
                        }
                        className="text-xs font-medium underline cursor-pointer"
                        style={{ color: 'var(--brand-accent-text)' }}
                      >
                        {t('ws.syncClientClauses')}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {selectedService.intakeFields.map((field) => {
                        const fieldValue = activeServiceValues[field.key] ?? '';
                        const inputId = `review-${selectedService.id}-${field.key}`;
                        const isWide = field.type === 'textarea';
                        const fieldLabel = pick(field.labelNe, field.label);
                        const fieldPlaceholder = pick(field.placeholderNe, field.placeholder);

                        return (
                          <div key={field.key} className={isWide ? 'sm:col-span-2' : ''}>
                            <label
                              htmlFor={inputId}
                              className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                            >
                              {fieldLabel}
                            </label>

                            {field.type === 'select' && field.options ? (
                              <select
                                id={inputId}
                                value={fieldValue}
                                onChange={(e) =>
                                  handleServiceFieldChange(field.key, e.target.value)
                                }
                                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE] focus:outline-none focus:bg-white dark:focus:bg-[#161B22] focus:border-[#1C1917] dark:focus:border-[#F5F3EE]"
                              >
                                {field.options.map((opt, optIdx) => (
                                  <option key={opt} value={opt}>
                                    {language === 'ne'
                                      ? field.optionsNe?.[optIdx] ?? opt
                                      : opt}
                                  </option>
                                ))}
                              </select>
                            ) : field.type === 'textarea' ? (
                              <textarea
                                id={inputId}
                                rows={3}
                                value={fieldValue}
                                onChange={(e) =>
                                  handleServiceFieldChange(field.key, e.target.value)
                                }
                                placeholder={fieldPlaceholder}
                                className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE] placeholder:text-[#A8A29E] dark:placeholder:text-[#6E7681] focus:outline-none focus:bg-white dark:focus:bg-[#161B22] focus:border-[#1C1917] dark:focus:border-[#F5F3EE]"
                              />
                            ) : (
                              <input
                                id={inputId}
                                type={field.type}
                                value={fieldValue}
                                onChange={(e) =>
                                  handleServiceFieldChange(field.key, e.target.value)
                                }
                                placeholder={fieldPlaceholder}
                                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE] placeholder:text-[#A8A29E] dark:placeholder:text-[#6E7681] focus:outline-none focus:bg-white dark:focus:bg-[#161B22] focus:border-[#1C1917] dark:focus:border-[#F5F3EE]"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Sample Template Upload & Mode Toggle + Output Language Selector */}
                  <div className="pt-5 border-t border-[#E5DEC9] dark:border-[#2B3340] space-y-4">
                    {/* Sample Document Reference Bar & Sample vs Standard Format Switch */}
                    <div className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] p-3.5 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div>
                          <p className="text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                            {activeSampleTemplate
                              ? `${t('ws.customSampleSaved')} (${activeSampleTemplate.fileName})`
                              : t('ws.sampleSectionTitle')}
                          </p>
                          <p className="text-[11px] text-[#57534E] dark:text-[#B4BCC8]">
                            {activeSampleTemplate
                              ? t('ws.sampleAttachedHint')
                              : t('ws.sampleUploadHint')}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setSampleModalService(selectedService)}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                          >
                            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>
                              {activeSampleTemplate
                                ? t('ws.editSample')
                                : t('ws.uploadSample')}
                            </span>
                          </button>

                          {activeSampleTemplate && (
                            <button
                              type="button"
                              onClick={() =>
                                void onDeleteSampleTemplate(selectedService.id)
                              }
                              className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-[#FCA5A5] dark:border-[#7F1D1D] text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{t('common.delete')}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {activeSampleTemplate && (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2.5 border-t border-[#E5DEC9] dark:border-[#2B3340]">
                          <span className="text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                            {t('ws.draftFormatMode')}
                          </span>
                          <div
                            role="tablist"
                            aria-label={t('ws.draftFormatMode')}
                            className="flex items-center gap-1 p-1 bg-[#F2EDE4] dark:bg-[#1C222B] border border-[#E5DEC9] dark:border-[#2B3340] rounded-xl w-fit"
                          >
                            <button
                              type="button"
                              role="tab"
                              aria-selected={templateMode === 'sample'}
                              onClick={() => setTemplateMode('sample')}
                              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                                templateMode === 'sample'
                                  ? 'bg-white dark:bg-[#252D3A] text-[#1C1917] dark:text-[#F5F3EE] shadow-xs'
                                  : 'text-[#57534E] dark:text-[#B4BCC8]'
                              }`}
                            >
                              {t('ws.useSampleFormat')}
                            </button>
                            <button
                              type="button"
                              role="tab"
                              aria-selected={templateMode === 'standard'}
                              onClick={() => setTemplateMode('standard')}
                              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                                templateMode === 'standard'
                                  ? 'bg-white dark:bg-[#252D3A] text-[#1C1917] dark:text-[#F5F3EE] shadow-xs'
                                  : 'text-[#57534E] dark:text-[#B4BCC8]'
                              }`}
                            >
                              {t('ws.useStandardFormat')}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                          {t('ws.draftLanguageLabel')}
                        </p>
                        <p className="text-[11px] text-[#78716C] dark:text-[#8B949E]">
                          {t('ws.draftLangSub')}
                        </p>
                      </div>

                      <div
                        role="tablist"
                        aria-label={t('ws.draftLanguageLabel')}
                        className="flex items-center gap-1 p-1 bg-[#F2EDE4] dark:bg-[#1C222B] border border-[#E5DEC9] dark:border-[#2B3340] rounded-xl w-fit"
                      >
                        {(
                          [
                            ['nepali', t('ws.langNepali')],
                            ['english', t('ws.langEnglish')],
                            ['bilingual', t('ws.langBilingual')],
                          ] as const
                        ).map(([langKey, label]) => {
                          const active = draftLanguage === langKey;
                          return (
                            <button
                              key={langKey}
                              type="button"
                              role="tab"
                              aria-selected={active}
                              onClick={() => setDraftLanguage(langKey)}
                              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                                active
                                  ? 'bg-white dark:bg-[#252D3A] text-[#1C1917] dark:text-[#F5F3EE] shadow-xs'
                                  : 'text-[#57534E] dark:text-[#B4BCC8] hover:text-[#1C1917] dark:hover:text-[#F5F3EE]'
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {draftError && (
                      <p className="text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5]" role="alert">
                        {draftError}
                      </p>
                    )}

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => setStep('step-a')}
                        className="min-h-[46px] px-4 py-2.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] text-sm font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{t('ws.backToStepA')}</span>
                      </button>

                      <button
                        type="submit"
                        disabled={isGeneratingDraft}
                        className="min-h-[48px] px-6 py-3 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-95 cursor-pointer shadow-xs disabled:opacity-60"
                        style={{
                          backgroundColor: 'var(--brand-primary)',
                          color: 'var(--brand-on-primary)',
                        }}
                      >
                        {isGeneratingDraft ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                            <span>{t('ws.preparingDraft')}</span>
                          </>
                        ) : (
                          <>
                            <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>{t('ws.prepareDraft')}</span>
                            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            ) : (
              /* =========================================================== */
              /* STEP 3 STUDIO: LETTERHEAD TOGGLE, LIVE EDIT, GLOSSARY, PREETI */
              /* =========================================================== */
              <div className="space-y-6">
                {/* Studio Control Toolbar */}
                <div className="bg-white dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] rounded-2xl p-3 sm:p-4 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Letterhead On / Off Toggle */}
                    <button
                      type="button"
                      onClick={() => setShowLetterhead((prev) => !prev)}
                      className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        showLetterhead
                          ? ''
                          : 'bg-[#FBF9F5] dark:bg-[#1C222B] border-[#D8CFBE] dark:border-[#2B3340] text-[#1C1917] dark:text-[#F5F3EE] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A]'
                      }`}
                      style={
                        showLetterhead
                          ? {
                              backgroundColor: 'var(--brand-tint)',
                              borderColor: 'var(--brand-primary)',
                              color: 'var(--brand-accent-text)',
                            }
                          : undefined
                      }
                    >
                      <Stamp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {showLetterhead ? t('ws.letterheadOn') : t('ws.courtPlainFormat')}
                      </span>
                    </button>

                    {/* Paper Preview Light / Dark Toggle */}
                    <button
                      type="button"
                      onClick={() =>
                        setPaperPreviewTheme((prev) => (prev === 'light' ? 'dark' : 'light'))
                      }
                      aria-label={paperPreviewTheme === 'light' ? t('ws.paperDark') : t('ws.paperLight')}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {paperPreviewTheme === 'light' ? (
                        <>
                          <Sun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{t('ws.paperLight')}</span>
                        </>
                      ) : (
                        <>
                          <Moon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{t('ws.paperDark')}</span>
                        </>
                      )}
                    </button>

                    {/* Live Draft Edit Toggle */}
                    <button
                      type="button"
                      onClick={() => setIsEditingDraft((prev) => !prev)}
                      className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                        isEditingDraft
                          ? 'bg-[#1C1917] dark:bg-[#F5F3EE] text-white dark:text-[#0E1116] border-[#1C1917] dark:border-[#F5F3EE]'
                          : 'bg-[#FBF9F5] dark:bg-[#1C222B] text-[#1C1917] dark:text-[#F5F3EE] border-[#D8CFBE] dark:border-[#2B3340] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A]'
                      }`}
                    >
                      <FileEdit className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{isEditingDraft ? t('ws.finishEditing') : t('ws.editDraftLive')}</span>
                    </button>

                    {/* 1-Click Unicode <-> Preeti Draft Toggle */}
                    <button
                      type="button"
                      onClick={() => setIsPreetiMode((prev) => !prev)}
                      className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                        isPreetiMode
                          ? 'bg-[#1C1917] dark:bg-[#F5F3EE] text-white dark:text-[#0E1116] border-[#1C1917] dark:border-[#F5F3EE]'
                          : 'bg-[#FBF9F5] dark:bg-[#1C222B] text-[#1C1917] dark:text-[#F5F3EE] border-[#D8CFBE] dark:border-[#2B3340] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A]'
                      }`}
                    >
                      <TypeIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {isPreetiMode ? t('ws.preetiOn') : t('ws.preetiConvertBtn')}
                      </span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Regenerate Language Switcher */}
                    <select
                      aria-label={t('ws.draftLanguageLabel')}
                      value={draftLanguage}
                      onChange={(e) => {
                        const nextLang = e.target.value as DraftLanguageMode;
                        setDraftLanguage(nextLang);
                        void generateDraftViaApi(nextLang);
                      }}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#1C222B] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] cursor-pointer"
                    >
                      <option value="nepali">{t('ws.langNepali')}</option>
                      <option value="english">{t('ws.langEnglish')}</option>
                      <option value="bilingual">{t('ws.langBilingual')}</option>
                    </select>

                    {/* Integrated Glossary & Translation Panel Toggle */}
                    <button
                      type="button"
                      onClick={() => {
                        setShowGlossaryPanel((prev) => !prev);
                        setShowPreetiPanel(false);
                      }}
                      className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                        showGlossaryPanel
                          ? 'bg-[#F2EDE4] dark:bg-[#252D3A] border-[#1C1917] dark:border-[#F5F3EE] text-[#1C1917] dark:text-[#F5F3EE]'
                          : 'bg-white dark:bg-[#1C222B] border-[#D8CFBE] dark:border-[#2B3340] text-[#1C1917] dark:text-[#F5F3EE] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A]'
                      }`}
                    >
                      <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{t('ws.glossaryBtn')}</span>
                    </button>

                    {/* Integrated Unicode <-> Preeti Scratchpad Toggle */}
                    <button
                      type="button"
                      onClick={() => {
                        setShowPreetiPanel((prev) => !prev);
                        setShowGlossaryPanel(false);
                      }}
                      className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                        showPreetiPanel
                          ? 'bg-[#F2EDE4] dark:bg-[#252D3A] border-[#1C1917] dark:border-[#F5F3EE] text-[#1C1917] dark:text-[#F5F3EE]'
                          : 'bg-white dark:bg-[#1C222B] border-[#D8CFBE] dark:border-[#2B3340] text-[#1C1917] dark:text-[#F5F3EE] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A]'
                      }`}
                    >
                      <TypeIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{t('ws.unicodePreetiBtn')}</span>
                    </button>
                  </div>
                </div>

                {/* Status Line (AI vs Offline Demo Fallback / Preeti Encoding Notice) */}
                {(draftModeNote || isPreetiMode) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#57534E] dark:text-[#B4BCC8]">
                    <span>{draftModeNote}</span>
                    {isPreetiMode && (
                      <span className="font-mono text-[#1C1917] dark:text-[#F5F3EE]">
                        {t('ws.preetiNotice')}
                      </span>
                    )}
                  </div>
                )}

                {/* Integrated Expandable Side/Inline Tools */}
                {showGlossaryPanel && (
                  <GlossaryTranslatorPanel
                    isOpen={showGlossaryPanel}
                    activeDraftText={activeDraft.bodyText}
                    onInsertTerm={handleInsertTermIntoDraft}
                    onApplyTranslationToDraft={handleApplyTranslationToDraft}
                    onClose={() => setShowGlossaryPanel(false)}
                  />
                )}

                {showPreetiPanel && (
                  <UnicodePreetiPanel
                    isOpen={showPreetiPanel}
                    initialUnicodeText={activeDraft.bodyText}
                    onApplyToDraft={(unicodeText) => {
                      setEditableDraft((prev) => ({
                        ...(prev ?? activeDraft),
                        bodyText: unicodeText,
                      }));
                      setIsPreetiMode(false);
                    }}
                    onClose={() => setShowPreetiPanel(false)}
                  />
                )}

                {/* Live Inline Editor OR Printable White-Label Draft Sheet */}
                {isEditingDraft ? (
                  <div className="bg-white dark:bg-[#161B22] border border-[#D8CFBE] dark:border-[#2B3340] rounded-2xl p-5 sm:p-8 max-w-3xl mx-auto space-y-4">
                    <div className="flex items-center justify-between border-b border-[#EFE9DC] dark:border-[#2B3340] pb-3">
                      <h2 className="font-editorial text-xl font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                        {t('ws.liveEditorHeading')}
                      </h2>
                      <button
                        type="button"
                        onClick={() => void generateDraftViaApi(draftLanguage)}
                        className="text-xs font-medium underline cursor-pointer"
                        style={{ color: 'var(--brand-accent-text)' }}
                      >
                        {t('ws.regenerateDraft')}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="edit-heading-en"
                          className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1"
                        >
                          {t('ws.headingEnLabel')}
                        </label>
                        <input
                          id="edit-heading-en"
                          type="text"
                          value={activeDraft.headingEn}
                          onChange={(e) =>
                            setEditableDraft({
                              ...activeDraft,
                              headingEn: e.target.value,
                            })
                          }
                          className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="edit-heading-ne"
                          className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1"
                        >
                          {t('ws.headingNeLabel')}
                        </label>
                        <input
                          id="edit-heading-ne"
                          type="text"
                          value={activeDraft.headingNe}
                          onChange={(e) =>
                            setEditableDraft({
                              ...activeDraft,
                              headingNe: e.target.value,
                            })
                          }
                          className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE]"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="edit-addressed-to"
                        className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1"
                      >
                        {t('ws.addressedToLabel')}
                      </label>
                      <textarea
                        id="edit-addressed-to"
                        rows={2}
                        value={activeDraft.addressedTo}
                        onChange={(e) =>
                          setEditableDraft({
                            ...activeDraft,
                            addressedTo: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="edit-body-text"
                        className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1"
                      >
                        {t('ws.bodyTextLabel')}
                      </label>
                      <textarea
                        id="edit-body-text"
                        rows={10}
                        value={activeDraft.bodyText}
                        onChange={(e) =>
                          setEditableDraft({
                            ...activeDraft,
                            bodyText: e.target.value,
                          })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm leading-relaxed text-[#1C1917] dark:text-[#F5F3EE]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="edit-signatory"
                        className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1"
                      >
                        {t('ws.signatoryLabel')}
                      </label>
                      <input
                        id="edit-signatory"
                        type="text"
                        value={activeDraft.signatoryLine}
                        onChange={(e) =>
                          setEditableDraft({
                            ...activeDraft,
                            signatoryLine: e.target.value,
                          })
                        }
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE]"
                      />
                    </div>

                    <div className="pt-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setIsEditingDraft(false)}
                        className="min-h-[44px] px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer"
                        style={{
                          backgroundColor: 'var(--brand-primary)',
                          color: 'var(--brand-on-primary)',
                        }}
                      >
                        {t('ws.applyEditsSheet')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    id="printable-legal-draft"
                    style={
                      {
                        '--brand-accent-text': paperBrandTokens.accentText,
                        '--brand-secondary-text': paperBrandTokens.secondaryAccentText,
                        '--brand-tint': paperBrandTokens.primaryTint,
                      } as React.CSSProperties
                    }
                    className={`rounded-2xl border p-6 sm:p-10 shadow-xs max-w-3xl mx-auto transition-colors ${
                      paperPreviewTheme === 'dark'
                        ? 'bg-[#161B22] border-[#2B3340] text-[#F5F3EE]'
                        : 'bg-white border-[#D8CFBE] text-[#1C1917]'
                    }`}
                  >
                    {/* Conditional White-Label Firm Letterhead Header */}
                    {showLetterhead && (
                      <div
                        className={`pb-5 border-b space-y-2.5 ${
                          paperPreviewTheme === 'dark'
                            ? 'border-[#2B3340]'
                            : 'border-[#E5DEC9]'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <BrandMark
                              variant={brand.logo.variant}
                              monogram={brand.logo.monogram}
                              customLogoText={customLogoText}
                              imageUrl={brand.logo.imageUrl}
                              firmName={pick(brand.firmNameNe, brand.firmNameEn)}
                              className="w-11 h-11"
                            />
                            <div>
                              <p
                                className={`font-editorial text-xl font-semibold leading-tight ${
                                  paperPreviewTheme === 'dark'
                                    ? 'text-[#F5F3EE]'
                                    : 'text-[#1C1917]'
                                }`}
                              >
                                {draftLanguage === 'nepali'
                                  ? brand.firmNameNe || brand.firmNameEn
                                  : pick(brand.firmNameNe, brand.firmNameEn)}
                              </p>
                              <p
                                className="text-xs font-medium"
                                style={{ color: paperBrandTokens.accentText }}
                              >
                                {draftLanguage === 'nepali'
                                  ? brand.firmNameEn
                                  : pick(brand.firmNameEn, brand.firmNameNe)}
                              </p>
                            </div>
                          </div>

                          <div
                            className={`text-left sm:text-right text-xs font-mono tabular-nums ${
                              paperPreviewTheme === 'dark'
                                ? 'text-[#B4BCC8]'
                                : 'text-[#57534E]'
                            }`}
                          >
                            <div>{brand.licenseNumber}</div>
                            <div>{brand.contact.phone}</div>
                            <div className="font-sans text-[11px]">{brand.contact.email}</div>
                          </div>
                        </div>

                        {brand.letterheadHeaderText && (
                          <p
                            className={`text-[11px] whitespace-pre-line pt-1 ${
                              paperPreviewTheme === 'dark'
                                ? 'text-[#B4BCC8]'
                                : 'text-[#57534E]'
                            }`}
                          >
                            {brand.letterheadHeaderText}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Document Title & Reference */}
                    <div className={showLetterhead ? 'mt-6' : ''}>
                      <div
                        className={`flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums ${
                          paperPreviewTheme === 'dark'
                            ? 'text-[#8B949E]'
                            : 'text-[#78716C]'
                        }`}
                      >
                        <span>
                          {t('ws.refPrefix')} {renderedDraft.referenceCode}
                        </span>
                        <span>
                          {showLetterhead
                            ? t('ws.letterheadBadge')
                            : t('ws.courtFormatBadge')}
                        </span>
                      </div>

                      {renderedDraft.headingEn && (
                        <h2
                          className={`font-editorial text-2xl sm:text-3xl font-semibold mt-2 text-balance ${
                            paperPreviewTheme === 'dark'
                              ? 'text-[#F5F3EE]'
                              : 'text-[#1C1917]'
                          }`}
                        >
                          {renderedDraft.headingEn}
                        </h2>
                      )}
                      {renderedDraft.headingNe && (
                        <p
                          className={`text-base sm:text-lg font-semibold mt-1 ${
                            paperPreviewTheme === 'dark'
                              ? 'text-[#F5F3EE]'
                              : 'text-[#1C1917]'
                          } ${isPreetiMode ? 'font-mono' : ''}`}
                        >
                          {renderedDraft.headingNe}
                        </p>
                      )}
                    </div>

                    {/* Addressed To */}
                    {renderedDraft.addressedTo && (
                      <div
                        className={`mt-5 p-4 rounded-xl border text-sm whitespace-pre-line font-medium ${
                          paperPreviewTheme === 'dark'
                            ? 'bg-[#0E1116] border-[#2B3340] text-[#F5F3EE]'
                            : 'bg-[#FBF9F5] border-[#EFE9DC] text-[#1C1917]'
                        } ${isPreetiMode ? 'font-mono' : ''}`}
                      >
                        {renderedDraft.addressedTo}
                      </div>
                    )}

                    {/* Body Paragraphs */}
                    <div
                      className={`mt-5 space-y-4 text-sm sm:text-[15px] leading-relaxed whitespace-pre-line ${
                        paperPreviewTheme === 'dark'
                          ? 'text-[#E5E7EB]'
                          : 'text-[#292524]'
                      } ${isPreetiMode ? 'font-mono' : ''}`}
                    >
                      {renderedDraft.bodyText}
                    </div>

                    {/* Structured Clauses */}
                    {renderedDraft.clauses.length > 0 && (
                      <dl
                        className={`mt-6 pt-5 border-t space-y-2.5 text-xs sm:text-sm ${
                          paperPreviewTheme === 'dark'
                            ? 'border-[#2B3340]'
                            : 'border-[#EFE9DC]'
                        } ${isPreetiMode ? 'font-mono' : ''}`}
                      >
                        {renderedDraft.clauses.map((clause, idx) => (
                          <div
                            key={`${clause.title}-${idx}`}
                            className="grid grid-cols-1 sm:grid-cols-3 gap-1"
                          >
                            <dt
                              className={`font-semibold ${
                                paperPreviewTheme === 'dark'
                                  ? 'text-[#F5F3EE]'
                                  : 'text-[#1C1917]'
                              }`}
                            >
                              {clause.title}
                            </dt>
                            <dd
                              className={`sm:col-span-2 ${
                                paperPreviewTheme === 'dark'
                                  ? 'text-[#B4BCC8]'
                                  : 'text-[#57534E]'
                              }`}
                            >
                              {clause.detail}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    )}

                    {/* Signatory */}
                    <div
                      className={`mt-7 pt-5 border-t ${
                        paperPreviewTheme === 'dark'
                          ? 'border-[#2B3340]'
                          : 'border-[#E5DEC9]'
                      }`}
                    >
                      <p
                        className={`text-sm font-medium ${
                          paperPreviewTheme === 'dark'
                            ? 'text-[#F5F3EE]'
                            : 'text-[#1C1917]'
                        } ${isPreetiMode ? 'font-mono' : ''}`}
                      >
                        {renderedDraft.signatoryLine}
                      </p>
                    </div>

                    {/* Conditional White-Label Footer */}
                    {showLetterhead && (
                      <div
                        className={`mt-6 pt-4 border-t text-[11px] space-y-1 ${
                          paperPreviewTheme === 'dark'
                            ? 'border-[#2B3340] text-[#8B949E]'
                            : 'border-[#EFE9DC] text-[#78716C]'
                        }`}
                      >
                        {brand.letterheadFooterText ? (
                          <p
                            className={`whitespace-pre-line leading-relaxed ${
                              paperPreviewTheme === 'dark'
                                ? 'text-[#B4BCC8]'
                                : 'text-[#57534E]'
                            }`}
                          >
                            {brand.letterheadFooterText}
                          </p>
                        ) : (
                          <>
                            <div
                              className={`font-medium ${
                                paperPreviewTheme === 'dark'
                                  ? 'text-[#B4BCC8]'
                                  : 'text-[#57534E]'
                              }`}
                            >
                              {pick(brand.firmNameNe, brand.firmNameEn)} ·{' '}
                              {pick(
                                brand.contact.officeAddressNe,
                                brand.contact.officeAddressEn
                              )}{' '}
                              · {brand.contact.phone}
                            </div>
                            <p className="leading-relaxed">
                              {pick(brand.legalDisclaimerNe, brand.legalDisclaimer)}
                            </p>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Export & Delivery Action Bar */}
                <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleSaveCurrentDraft()}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] text-xs sm:text-sm font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-2 cursor-pointer"
                    >
                      {draftSavedFlash ? (
                        <>
                          <Check className="w-4 h-4 text-[#166534] dark:text-[#86EFAC]" aria-hidden="true" />
                          <span>{t('ws.savedToDevice')}</span>
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4 text-[#57534E] dark:text-[#B4BCC8]" aria-hidden="true" />
                          <span>{t('ws.saveDraft')}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyDraft}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] text-xs sm:text-sm font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-2 cursor-pointer"
                    >
                      {copied ? (
                        <>
                          <Check className="w-4 h-4 text-[#166534] dark:text-[#86EFAC]" aria-hidden="true" />
                          <span>{t('common.copied')}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4 text-[#57534E] dark:text-[#B4BCC8]" aria-hidden="true" />
                          <span>{t('ws.copyText')}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => downloadDraftAsDoc(exportPayload, brand)}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] text-xs sm:text-sm font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Download className="w-4 h-4 text-[#57534E] dark:text-[#B4BCC8]" aria-hidden="true" />
                      <span>{t('ws.downloadDoc')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => downloadDraftAsTxt(exportPayload, brand)}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] text-xs sm:text-sm font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Download className="w-4 h-4 text-[#57534E] dark:text-[#B4BCC8]" aria-hidden="true" />
                      <span>{t('ws.downloadTxt')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] text-xs sm:text-sm font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Printer className="w-4 h-4 text-[#57534E] dark:text-[#B4BCC8]" aria-hidden="true" />
                      <span>{t('ws.printBtn')}</span>
                    </button>
                  </div>

                  <a
                    href={whatsappShareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[46px] px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-opacity hover:opacity-95 whitespace-nowrap shrink-0"
                    style={{
                      backgroundColor: 'var(--brand-primary)',
                      color: 'var(--brand-on-primary)',
                    }}
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t('ws.sendWhatsapp')}</span>
                  </a>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      <ServiceBuilderModal
        isOpen={isServiceBuilderOpen}
        creatorRole={isAdminAuthenticated ? 'admin' : 'user'}
        isOnline={isOnline}
        nextServiceCode={generateNextCustomServiceCode(activeServicesList)}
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
