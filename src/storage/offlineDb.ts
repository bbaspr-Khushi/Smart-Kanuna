import {
  ClientContextData,
  LegalServiceConfig,
  ServiceCategory,
  ServiceIntakeField,
} from '../config/servicesConfig';
import {
  BrandLogoVariant,
  PracticeAreaItem,
  WhiteLabelBrandConfig,
} from '../config/whiteLabelConfig';
import { SyncEntityType } from '../types/office';
import {
  isValidHexColor,
  sanitizeExternalUrl,
  sanitizeLogoUrl,
} from '../utils/whiteLabelUtils';

export interface BrandOverrideRecord {
  brandId: string;
  firmNameEn: string;
  firmNameNe: string;
  primaryColor: string;
  logoText: string;
  officeAddressEn: string;
  updatedAt: string;
  principalNameEn?: string;
  principalNameNe?: string;
  tagline?: string;
  licenseLabel?: string;
  licenseNumber?: string;
  logoMode?: 'icon' | 'text' | 'image';
  logoVariant?: BrandLogoVariant;
  logoImageUrl?: string;
  secondaryColor?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  officeAddressNe?: string;
  officeHours?: string;
  googleMapsUrl?: string;
  aboutBio?: string;
  practiceAreas?: PracticeAreaItem[];
  letterheadHeaderText?: string;
  letterheadFooterText?: string;
}

export interface EditableDraftSnapshot {
  referenceCode: string;
  headingEn: string;
  headingNe: string;
  addressedTo: string;
  bodyText: string;
  clauses: { title: string; detail: string }[];
  signatoryLine: string;
}

export interface SavedDraftRecord {
  id: string;
  brandId: string;
  brandName: string;
  serviceId: string;
  serviceTitleEn: string;
  serviceTitleNe: string;
  clientName: string;
  draftLanguage: 'nepali' | 'english' | 'bilingual';
  showLetterhead: boolean;
  draft: EditableDraftSnapshot;
  clientContext: ClientContextData;
  serviceFields: Record<string, string>;
  syncStatus: 'synced' | 'offline-local' | 'pending-sync' | 'conflict-pending';
  version?: number;
  serverRevision?: number;
  updatedAt: string;
}

export interface OfflineSyncQueueItem {
  id: string;
  operationId?: string;
  idempotencyKey?: string;
  type: 'extract' | 'draft' | 'entity';
  entityType?: SyncEntityType;
  entityId?: string;
  operationType?: 'create' | 'update' | 'delete';
  baseVersion?: number;
  title: string;
  status: 'pending' | 'syncing' | 'synced' | 'failed' | 'conflict';
  retryCount?: number;
  nextRetryAt?: string;
  createdAt: string;
  updatedAt?: string;
  lastAttemptAt?: string;
  serverAcknowledgedAt?: string;
  errorMessage?: string;
  linkedDraftId?: string;
  payload: Record<string, unknown>;
}

export interface CachedServiceTemplate {
  id: string;
  code: string;
  titleEn: string;
  titleNe: string;
  category: string;
  turnaround: string;
  feeEstimate: string;
  summary: string;
  cachedAt: string;
}

export interface ServiceOverrideRecord {
  serviceId: string;
  feeEstimate: string;
  turnaround: string;
  summary: string;
  hidden?: boolean;
  updatedAt: string;
}

export interface CustomServiceRecord {
  id: string;
  code: string;
  titleEn: string;
  titleNe: string;
  category: ServiceCategory;
  turnaround: string;
  feeEstimate: string;
  summary: string;
  presetFieldKeys: string[];
  intakeFields: ServiceIntakeField[];
  requiredDocuments: string[];
  createdBy: 'user' | 'admin';
  hidden?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SampleTemplateRecord {
  serviceId: string;
  fileName: string;
  fileType: 'txt' | 'docx' | 'image' | 'pdf' | 'manual';
  extractedText: string;
  updatedAt: string;
}

export interface AdminSecurityRecord {
  id: 'admin-pin';
  salt: string;
  pinHash: string;
  isDefaultPin: boolean;
  updatedAt: string;
}

export const DB_NAME = 'nyayadesk-offline-db';
export const DB_VERSION = 4;

export const ALL_STORES = [
  // Preserved portal stores (v1-v3)
  'brandOverrides',
  'cachedTemplates',
  'savedDrafts',
  'syncQueue',
  'serviceOverrides',
  'adminSettings',
  'customServices',
  'sampleTemplates',
  // Smart Kanuna Office Management stores (v4)
  'clients',
  'cases',
  'tasks',
  'hearings',
  'documents',
  'documentBlobs',
  'activities',
  'invoices',
  'payments',
  'conflicts',
  'auditLogs',
  'userPreferences',
  'appSettings',
  'deviceSessions',
] as const;

export type StoreName = (typeof ALL_STORES)[number];

// In-memory safety fallback ONLY when browser IndexedDB is unavailable.
// Sensitive data is NEVER written to localStorage.
const memoryFallback = new Map<string, Record<string, unknown>>();
let clearedLegacyLocalStorage = false;

export function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  return `sk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function scrubLegacyLocalStorageMirrors(): void {
  if (clearedLegacyLocalStorage || typeof window === 'undefined') return;
  clearedLegacyLocalStorage = true;
  try {
    for (const store of ALL_STORES) {
      window.localStorage.removeItem(`nyayadesk_idb_${store}`);
    }
  } catch {
    // Ignore storage access errors
  }
}

export function getKeyField(store: StoreName): string {
  if (store === 'brandOverrides') return 'brandId';
  if (store === 'serviceOverrides' || store === 'sampleTemplates') return 'serviceId';
  if (store === 'documentBlobs') return 'documentId';
  if (store === 'deviceSessions') return 'uid';
  return 'id';
}

function readMemoryMap(store: StoreName): Record<string, unknown> {
  return memoryFallback.get(store) ?? {};
}

function writeMemoryMap(store: StoreName, map: Record<string, unknown>): void {
  memoryFallback.set(store, map);
}

export function openDatabase(): Promise<IDBDatabase | null> {
  scrubLegacyLocalStorageMirrors();
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        const tx = request.transaction;

        const ensureStore = (name: StoreName, keyPath: string) => {
          if (!db.objectStoreNames.contains(name)) {
            return db.createObjectStore(name, { keyPath });
          }
          return tx ? tx.objectStore(name) : null;
        };

        ensureStore('brandOverrides', 'brandId');
        ensureStore('cachedTemplates', 'id');
        ensureStore('savedDrafts', 'id');

        const syncStore = ensureStore('syncQueue', 'id');
        if (syncStore && !syncStore.indexNames.contains('status')) {
          syncStore.createIndex('status', 'status', { unique: false });
        }

        ensureStore('serviceOverrides', 'serviceId');
        ensureStore('adminSettings', 'id');
        ensureStore('customServices', 'id');
        ensureStore('sampleTemplates', 'serviceId');

        const clientsStore = ensureStore('clients', 'id');
        if (clientsStore && !clientsStore.indexNames.contains('syncStatus')) {
          clientsStore.createIndex('syncStatus', 'syncStatus', { unique: false });
        }

        const casesStore = ensureStore('cases', 'id');
        if (casesStore) {
          if (!casesStore.indexNames.contains('clientId')) {
            casesStore.createIndex('clientId', 'clientId', { unique: false });
          }
          if (!casesStore.indexNames.contains('syncStatus')) {
            casesStore.createIndex('syncStatus', 'syncStatus', { unique: false });
          }
        }

        const tasksStore = ensureStore('tasks', 'id');
        if (tasksStore) {
          if (!tasksStore.indexNames.contains('caseId')) {
            tasksStore.createIndex('caseId', 'caseId', { unique: false });
          }
          if (!tasksStore.indexNames.contains('dueDate')) {
            tasksStore.createIndex('dueDate', 'dueDate', { unique: false });
          }
        }

        const hearingsStore = ensureStore('hearings', 'id');
        if (hearingsStore) {
          if (!hearingsStore.indexNames.contains('caseId')) {
            hearingsStore.createIndex('caseId', 'caseId', { unique: false });
          }
          if (!hearingsStore.indexNames.contains('hearingDate')) {
            hearingsStore.createIndex('hearingDate', 'hearingDate', { unique: false });
          }
        }

        const docsStore = ensureStore('documents', 'id');
        if (docsStore) {
          if (!docsStore.indexNames.contains('caseId')) {
            docsStore.createIndex('caseId', 'caseId', { unique: false });
          }
          if (!docsStore.indexNames.contains('clientId')) {
            docsStore.createIndex('clientId', 'clientId', { unique: false });
          }
        }

        ensureStore('documentBlobs', 'documentId');
        ensureStore('activities', 'id');

        const invoicesStore = ensureStore('invoices', 'id');
        if (invoicesStore && !invoicesStore.indexNames.contains('clientId')) {
          invoicesStore.createIndex('clientId', 'clientId', { unique: false });
        }

        const paymentsStore = ensureStore('payments', 'id');
        if (paymentsStore && !paymentsStore.indexNames.contains('invoiceId')) {
          paymentsStore.createIndex('invoiceId', 'invoiceId', { unique: false });
        }

        ensureStore('conflicts', 'id');
        ensureStore('auditLogs', 'id');
        ensureStore('userPreferences', 'id');
        ensureStore('appSettings', 'id');
        ensureStore('deviceSessions', 'uid');
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function idbGetAll<T>(store: StoreName): Promise<T[]> {
  const db = await openDatabase();
  if (!db) {
    return Object.values(readMemoryMap(store)) as T[];
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(store, 'readonly');
      const req = tx.objectStore(store).getAll();
      req.onsuccess = () => {
        db.close();
        resolve((req.result as T[]) ?? []);
      };
      req.onerror = () => {
        db.close();
        resolve(Object.values(readMemoryMap(store)) as T[]);
      };
    } catch {
      db.close();
      resolve(Object.values(readMemoryMap(store)) as T[]);
    }
  });
}

export async function idbGet<T>(store: StoreName, key: string): Promise<T | null> {
  const db = await openDatabase();
  if (!db) {
    return (readMemoryMap(store)[key] as T) ?? null;
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(store, 'readonly');
      const req = tx.objectStore(store).get(key);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as T) ?? null);
      };
      req.onerror = () => {
        db.close();
        resolve((readMemoryMap(store)[key] as T) ?? null);
      };
    } catch {
      db.close();
      resolve((readMemoryMap(store)[key] as T) ?? null);
    }
  });
}

export async function idbPut<T extends object>(store: StoreName, value: T): Promise<void> {
  const keyField = getKeyField(store);
  const key = String((value as Record<string, unknown>)[keyField] ?? '');
  const map = { ...readMemoryMap(store), [key]: value };
  writeMemoryMap(store, map);

  const db = await openDatabase();
  if (!db) return;

  return new Promise((resolve, reject) => {
    try {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(value);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        const err = tx.error;
        db.close();
        reject(err ?? new Error(`IndexedDB write error in ${store}`));
      };
      tx.onabort = () => {
        const err = tx.error;
        db.close();
        reject(err ?? new Error(`IndexedDB transaction aborted in ${store}`));
      };
    } catch (err) {
      db.close();
      reject(err);
    }
  });
}

export async function idbDelete(store: StoreName, key: string): Promise<void> {
  const map = { ...readMemoryMap(store) };
  delete map[key];
  writeMemoryMap(store, map);

  const db = await openDatabase();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).delete(key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function idbClear(store: StoreName): Promise<void> {
  writeMemoryMap(store, {});

  const db = await openDatabase();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

// Brand Overrides
export async function getBrandOverride(
  brandId: string
): Promise<BrandOverrideRecord | null> {
  return idbGet<BrandOverrideRecord>('brandOverrides', brandId);
}

export async function saveBrandOverride(
  record: BrandOverrideRecord
): Promise<void> {
  return idbPut('brandOverrides', record);
}

export async function deleteBrandOverride(brandId: string): Promise<void> {
  return idbDelete('brandOverrides', brandId);
}

function hexToTint(hex: string, alpha = 0.09): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(139, 30, 36, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return `rgba(139, 30, 36, ${alpha})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function applyBrandOverride(
  baseBrand: WhiteLabelBrandConfig,
  override: BrandOverrideRecord | null
): WhiteLabelBrandConfig & { hasCustomOverride?: boolean; customLogoText?: string } {
  if (!override) return baseBrand;

  const primary = isValidHexColor(override.primaryColor)
    ? override.primaryColor.trim()
    : baseBrand.theme.primary;
  const secondary = isValidHexColor(override.secondaryColor)
    ? override.secondaryColor.trim()
    : baseBrand.theme.secondary;

  const logoMode = override.logoMode;
  const monogram = override.logoText?.trim() || baseBrand.logo.monogram;
  const logoVariant = override.logoVariant || baseBrand.logo.variant;
  const safeLogoImage = sanitizeLogoUrl(override.logoImageUrl);

  let resolvedImageUrl = baseBrand.logo.imageUrl;
  let customLogoText: string | undefined;

  if (logoMode === 'image') {
    resolvedImageUrl = safeLogoImage || baseBrand.logo.imageUrl;
    customLogoText = undefined;
  } else if (logoMode === 'icon') {
    resolvedImageUrl = undefined;
    customLogoText = undefined;
  } else if (logoMode === 'text') {
    resolvedImageUrl = undefined;
    customLogoText = monogram;
  } else {
    customLogoText = override.logoText?.trim() || undefined;
  }

  const rawMaps = override.googleMapsUrl;
  const resolvedMapsUrl =
    rawMaps !== undefined
      ? sanitizeExternalUrl(rawMaps) ?? undefined
      : baseBrand.contact.googleMapsUrl;

  const whatsappDigits = override.whatsapp?.trim()
    ? override.whatsapp.replace(/[^\d]/g, '')
    : baseBrand.contact.whatsapp;

  const editedTagline = override.tagline?.trim();
  const editedAbout =
    override.aboutBio !== undefined
      ? override.aboutBio.trim() || baseBrand.aboutBio || baseBrand.heroSummary
      : baseBrand.aboutBio || baseBrand.heroSummary;
  const editedOfficeHours = override.officeHours?.trim();
  const editedLicenseLabel = override.licenseLabel?.trim();

  return {
    ...baseBrand,
    firmNameEn: override.firmNameEn?.trim() || baseBrand.firmNameEn,
    firmNameNe: override.firmNameNe?.trim() || baseBrand.firmNameNe,
    principalNameEn: override.principalNameEn?.trim() || baseBrand.principalNameEn,
    principalNameNe: override.principalNameNe?.trim() || baseBrand.principalNameNe,
    tagline: editedTagline || baseBrand.tagline,
    taglineNe:
      editedTagline && editedTagline !== baseBrand.tagline
        ? editedTagline
        : baseBrand.taglineNe,
    licenseLabel: editedLicenseLabel || baseBrand.licenseLabel,
    licenseLabelNe:
      editedLicenseLabel && editedLicenseLabel !== baseBrand.licenseLabel
        ? editedLicenseLabel
        : baseBrand.licenseLabelNe,
    licenseNumber: override.licenseNumber?.trim() || baseBrand.licenseNumber,
    aboutBio: editedAbout,
    aboutBioNe:
      override.aboutBio !== undefined &&
      override.aboutBio.trim() &&
      override.aboutBio.trim() !== (baseBrand.aboutBio || baseBrand.heroSummary)
        ? override.aboutBio.trim()
        : baseBrand.aboutBioNe || baseBrand.heroSummaryNe,
    logo: {
      ...baseBrand.logo,
      mode: logoMode ?? baseBrand.logo.mode,
      variant: logoVariant,
      monogram,
      imageUrl: resolvedImageUrl,
    },
    theme: {
      ...baseBrand.theme,
      primary,
      secondary,
      primaryTint: hexToTint(primary, 0.09),
      secondaryTint: hexToTint(secondary, 0.11),
    },
    contact: {
      ...baseBrand.contact,
      phone: override.phone?.trim() || baseBrand.contact.phone,
      whatsapp: whatsappDigits || baseBrand.contact.whatsapp,
      email: override.email?.trim() || baseBrand.contact.email,
      officeAddressEn: override.officeAddressEn?.trim() || baseBrand.contact.officeAddressEn,
      officeAddressNe: override.officeAddressNe?.trim() || baseBrand.contact.officeAddressNe,
      officeHours: editedOfficeHours || baseBrand.contact.officeHours,
      officeHoursNe:
        editedOfficeHours && editedOfficeHours !== baseBrand.contact.officeHours
          ? editedOfficeHours
          : baseBrand.contact.officeHoursNe,
      googleMapsUrl: resolvedMapsUrl,
    },
    practiceAreas:
      Array.isArray(override.practiceAreas)
        ? override.practiceAreas
        : baseBrand.practiceAreas,
    letterheadHeaderText:
      override.letterheadHeaderText !== undefined
        ? override.letterheadHeaderText.trim() || undefined
        : baseBrand.letterheadHeaderText,
    letterheadFooterText:
      override.letterheadFooterText !== undefined
        ? override.letterheadFooterText.trim() || undefined
        : baseBrand.letterheadFooterText,
    hasCustomOverride: true,
    customLogoText,
  };
}

// Cached Service Templates
export async function cacheServiceTemplates(
  services: LegalServiceConfig[]
): Promise<void> {
  const now = new Date().toISOString();
  await Promise.all(
    services.map((s) =>
      idbPut<CachedServiceTemplate>('cachedTemplates', {
        id: s.id,
        code: s.code,
        titleEn: s.titleEn,
        titleNe: s.titleNe,
        category: s.category,
        turnaround: s.turnaround,
        feeEstimate: s.feeEstimate,
        summary: s.summary,
        cachedAt: now,
      })
    )
  );
}

export async function getCachedServiceTemplates(): Promise<CachedServiceTemplate[]> {
  return idbGetAll<CachedServiceTemplate>('cachedTemplates');
}

// Saved Drafts
export async function listSavedDrafts(): Promise<SavedDraftRecord[]> {
  const items = await idbGetAll<SavedDraftRecord>('savedDrafts');
  return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveDraftRecord(record: SavedDraftRecord): Promise<void> {
  return idbPut('savedDrafts', {
    ...record,
    version: record.version ?? 1,
    serverRevision: record.serverRevision ?? 1,
  });
}

export async function getSavedDraftById(
  id: string
): Promise<SavedDraftRecord | null> {
  return idbGet<SavedDraftRecord>('savedDrafts', id);
}

export async function deleteSavedDraft(id: string): Promise<void> {
  return idbDelete('savedDrafts', id);
}

export async function clearAllSavedDrafts(): Promise<void> {
  return idbClear('savedDrafts');
}

// Offline Sync Queue (UUID + Idempotency + Retry + Entity Tracking)
export async function listSyncQueue(): Promise<OfflineSyncQueueItem[]> {
  const items = await idbGetAll<OfflineSyncQueueItem>('syncQueue');
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function enqueueSyncItem(
  item: OfflineSyncQueueItem
): Promise<void> {
  const now = new Date().toISOString();
  const normalized: OfflineSyncQueueItem = {
    ...item,
    operationId: item.operationId || item.id || generateUuid(),
    idempotencyKey: item.idempotencyKey || generateUuid(),
    entityType:
      item.entityType || (item.type === 'extract' ? 'extract' : 'draft'),
    entityId: item.entityId || item.linkedDraftId || item.id,
    operationType: item.operationType || 'create',
    retryCount: item.retryCount ?? 0,
    updatedAt: item.updatedAt || now,
  };
  return idbPut('syncQueue', normalized);
}

export async function updateSyncItem(
  item: OfflineSyncQueueItem
): Promise<void> {
  return idbPut('syncQueue', {
    ...item,
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteSyncItem(id: string): Promise<void> {
  return idbDelete('syncQueue', id);
}

export async function clearSyncQueue(): Promise<void> {
  return idbClear('syncQueue');
}

// Service Fee / Turnaround / Summary Overrides (Admin Dashboard)
export async function listServiceOverrides(): Promise<ServiceOverrideRecord[]> {
  return idbGetAll<ServiceOverrideRecord>('serviceOverrides');
}

export async function saveServiceOverride(
  record: ServiceOverrideRecord
): Promise<void> {
  return idbPut('serviceOverrides', record);
}

export async function deleteServiceOverride(serviceId: string): Promise<void> {
  return idbDelete('serviceOverrides', serviceId);
}

export async function clearAllServiceOverrides(): Promise<void> {
  return idbClear('serviceOverrides');
}

export function applyServiceOverrides(
  services: LegalServiceConfig[],
  overrides: ServiceOverrideRecord[]
): LegalServiceConfig[] {
  if (overrides.length === 0) return services;
  const overrideMap = new Map(overrides.map((o) => [o.serviceId, o]));
  return services.map((service) => {
    const ov = overrideMap.get(service.id);
    if (!ov) return service;
    const nextFee = ov.feeEstimate.trim();
    const nextTurn = ov.turnaround.trim();
    const nextSummary = ov.summary.trim();
    return {
      ...service,
      feeEstimate: nextFee || service.feeEstimate,
      feeEstimateNe:
        nextFee && nextFee !== service.feeEstimate ? nextFee : service.feeEstimateNe,
      turnaround: nextTurn || service.turnaround,
      turnaroundNe:
        nextTurn && nextTurn !== service.turnaround ? nextTurn : service.turnaroundNe,
      summary: nextSummary || service.summary,
      summaryNe:
        nextSummary && nextSummary !== service.summary ? nextSummary : service.summaryNe,
      isHidden: Boolean(ov.hidden),
    };
  });
}

// Custom Legal Services (User & Admin Created)
export async function listCustomServices(): Promise<CustomServiceRecord[]> {
  const items = await idbGetAll<CustomServiceRecord>('customServices');
  return items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function saveCustomService(
  record: CustomServiceRecord
): Promise<void> {
  return idbPut('customServices', record);
}

export async function deleteCustomService(serviceId: string): Promise<void> {
  return idbDelete('customServices', serviceId);
}

// Custom Sample Documents / Templates (Keyed by serviceId)
export async function listSampleTemplates(): Promise<SampleTemplateRecord[]> {
  return idbGetAll<SampleTemplateRecord>('sampleTemplates');
}

export async function getSampleTemplate(
  serviceId: string
): Promise<SampleTemplateRecord | null> {
  return idbGet<SampleTemplateRecord>('sampleTemplates', serviceId);
}

export async function saveSampleTemplate(
  record: SampleTemplateRecord
): Promise<void> {
  return idbPut('sampleTemplates', record);
}

export async function deleteSampleTemplate(serviceId: string): Promise<void> {
  return idbDelete('sampleTemplates', serviceId);
}

// Legacy Admin Preview PIN compatibility (strictly stored in IndexedDB, never localStorage)
export const DEFAULT_DEMO_ADMIN_PIN = '1234';
const DEFAULT_ADMIN_SALT = 'nyayadesk-chamber-v1';

async function hashPinWithSalt(pin: string, salt: string): Promise<string> {
  const input = `${salt}:${pin}`;
  if (
    typeof window !== 'undefined' &&
    window.crypto?.subtle &&
    typeof TextEncoder !== 'undefined'
  ) {
    const bytes = new TextEncoder().encode(input);
    const digest = await window.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193);
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b);
  }
  return `fb_${(h1 >>> 0).toString(16)}_${(h2 >>> 0).toString(16)}`;
}

function generateSalt(): string {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const bytes = new Uint8Array(12);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `salt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function initializeAdminSecurity(): Promise<{
  isDefaultPin: boolean;
  updatedAt: string;
}> {
  const existing = await idbGet<AdminSecurityRecord>('adminSettings', 'admin-pin');
  if (existing && existing.pinHash) {
    return {
      isDefaultPin: existing.isDefaultPin,
      updatedAt: existing.updatedAt,
    };
  }
  const now = new Date().toISOString();
  const pinHash = await hashPinWithSalt(DEFAULT_DEMO_ADMIN_PIN, DEFAULT_ADMIN_SALT);
  await idbPut<AdminSecurityRecord>('adminSettings', {
    id: 'admin-pin',
    salt: DEFAULT_ADMIN_SALT,
    pinHash,
    isDefaultPin: true,
    updatedAt: now,
  });
  return { isDefaultPin: true, updatedAt: now };
}

export async function verifyAdminPin(pin: string): Promise<boolean> {
  const trimmed = pin.trim();
  if (!trimmed) return false;
  let record = await idbGet<AdminSecurityRecord>('adminSettings', 'admin-pin');
  if (!record) {
    await initializeAdminSecurity();
    record = await idbGet<AdminSecurityRecord>('adminSettings', 'admin-pin');
  }
  if (!record) return false;
  const candidateHash = await hashPinWithSalt(trimmed, record.salt);
  return candidateHash === record.pinHash;
}

export async function updateAdminPin(
  currentPin: string,
  newPin: string
): Promise<{ ok: boolean; error?: string; updatedAt?: string }> {
  const trimmedNew = newPin.trim();
  if (trimmedNew.length < 4) {
    return { ok: false, error: 'New PIN / password must be at least 4 characters.' };
  }
  const validCurrent = await verifyAdminPin(currentPin);
  if (!validCurrent) {
    return { ok: false, error: 'Current Admin PIN is incorrect.' };
  }
  const salt = generateSalt();
  const pinHash = await hashPinWithSalt(trimmedNew, salt);
  const updatedAt = new Date().toISOString();
  await idbPut<AdminSecurityRecord>('adminSettings', {
    id: 'admin-pin',
    salt,
    pinHash,
    isDefaultPin: false,
    updatedAt,
  });
  return { ok: true, updatedAt };
}

export async function resetAdminPinToDefault(): Promise<{
  isDefaultPin: boolean;
  updatedAt: string;
}> {
  const now = new Date().toISOString();
  const pinHash = await hashPinWithSalt(DEFAULT_DEMO_ADMIN_PIN, DEFAULT_ADMIN_SALT);
  await idbPut<AdminSecurityRecord>('adminSettings', {
    id: 'admin-pin',
    salt: DEFAULT_ADMIN_SALT,
    pinHash,
    isDefaultPin: true,
    updatedAt: now,
  });
  return { isDefaultPin: true, updatedAt: now };
}
