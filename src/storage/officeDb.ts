import {
  ActivityRecord,
  AppSettingsRecord,
  AuditLogRecord,
  CaseRecord,
  ClientRecord,
  ConflictRecord,
  DeviceSessionRecord,
  DocumentBlobRecord,
  DocumentMetaRecord,
  HearingRecord,
  InvoiceRecord,
  PaymentRecord,
  StorageHealthInfo,
  SyncEntityType,
  TaskRecord,
} from '../types/office';
import {
  enqueueSyncItem,
  generateUuid,
  idbDelete,
  idbGet,
  idbGetAll,
  idbPut,
  listSyncQueue,
  OfflineSyncQueueItem,
  StoreName,
} from './offlineDb';

const DEFAULT_CHAMBER_ID = 'default';
const MAX_DOC_BYTES = 25 * 1024 * 1024; // 25 MB per file
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'text/plain',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

// ---------------------------------------------------------------------------
// Crypto & Hashing Helpers (PBKDF2 Device PIN + SHA-256 File Integrity)
// ---------------------------------------------------------------------------
export async function computeSha256Hex(input: Blob | string): Promise<string> {
  const bytes =
    typeof input === 'string'
      ? new TextEncoder().encode(input)
      : new Uint8Array(await input.arrayBuffer());

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic 64-hex digest if SubtleCrypto unavailable
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < bytes.length; i += 1) {
    h1 = Math.imul(h1 ^ bytes[i], 0x01000193);
    h2 = Math.imul(h2 ^ (bytes[i] + i), 0x85ebca6b);
  }
  const part = `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
  return part.repeat(4).slice(0, 64);
}

export async function derivePinHashPbkdf2(
  pin: string,
  salt: string,
  iterations = 120000
): Promise<string> {
  const enc = new TextEncoder();
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const baseKey = await crypto.subtle.importKey(
      'raw',
      enc.encode(pin),
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );
    const derived = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: enc.encode(salt),
        iterations,
        hash: 'SHA-256',
      },
      baseKey,
      256
    );
    return Array.from(new Uint8Array(derived))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return computeSha256Hex(`${salt}:${iterations}:${pin}`);
}

export function generateRandomSaltHex(byteLength = 16): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint8Array(byteLength);
    crypto.getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`.padEnd(32, '0');
}

// ---------------------------------------------------------------------------
// App Settings & Device Sessions (Offline Auth Policy)
// ---------------------------------------------------------------------------
export async function getAppSettings(): Promise<AppSettingsRecord> {
  const existing = await idbGet<AppSettingsRecord>('appSettings', 'chamber-app-settings');
  if (existing) return existing;
  const fresh: AppSettingsRecord = {
    id: 'chamber-app-settings',
    chamberId: DEFAULT_CHAMBER_ID,
    deviceId: generateUuid(),
    offlineTtlHours: 24,
    updatedAt: new Date().toISOString(),
  };
  await idbPut('appSettings', fresh);
  return fresh;
}

export async function updateAppSettings(
  patch: Partial<AppSettingsRecord>
): Promise<AppSettingsRecord> {
  const current = await getAppSettings();
  const next: AppSettingsRecord = {
    ...current,
    ...patch,
    id: 'chamber-app-settings',
    updatedAt: new Date().toISOString(),
  };
  await idbPut('appSettings', next);
  return next;
}

export async function getDeviceSession(uid: string): Promise<DeviceSessionRecord | null> {
  return idbGet<DeviceSessionRecord>('deviceSessions', uid);
}

export async function listDeviceSessions(): Promise<DeviceSessionRecord[]> {
  return idbGetAll<DeviceSessionRecord>('deviceSessions');
}

export async function saveDeviceSession(session: DeviceSessionRecord): Promise<void> {
  return idbPut('deviceSessions', session);
}

export async function deleteDeviceSession(uid: string): Promise<void> {
  return idbDelete('deviceSessions', uid);
}

// ---------------------------------------------------------------------------
// Generic Local-First CRUD + Sync Queue Enqueue
// ---------------------------------------------------------------------------
async function queueEntityMutation(
  entityType: SyncEntityType,
  entityId: string,
  operationType: 'create' | 'update' | 'delete',
  title: string,
  baseVersion: number,
  payload: Record<string, unknown>
): Promise<void> {
  const existingQueue = await listSyncQueue();
  // Coalesce duplicate pending updates on the same entity while preserving create semantics
  const existingPending = existingQueue.find(
    (item) =>
      item.entityType === entityType &&
      item.entityId === entityId &&
      (item.status === 'pending' || item.status === 'failed')
  );

  const now = new Date().toISOString();
  if (existingPending && operationType !== 'delete') {
    const mergedOpType =
      existingPending.operationType === 'create' ? 'create' : operationType;
    const updatedItem: OfflineSyncQueueItem = {
      ...existingPending,
      operationType: mergedOpType,
      title,
      status: 'pending',
      payload,
      updatedAt: now,
      errorMessage: undefined,
    };
    await idbPut('syncQueue', updatedItem);
    return;
  }

  const opId = generateUuid();
  await enqueueSyncItem({
    id: opId,
    operationId: opId,
    idempotencyKey: generateUuid(),
    type: 'entity',
    entityType,
    entityId,
    operationType,
    baseVersion,
    title,
    status: 'pending',
    retryCount: 0,
    createdAt: now,
    updatedAt: now,
    payload,
  });
}

function storeForEntity(entityType: SyncEntityType): StoreName | null {
  switch (entityType) {
    case 'client':
      return 'clients';
    case 'case':
      return 'cases';
    case 'task':
      return 'tasks';
    case 'hearing':
      return 'hearings';
    case 'document':
      return 'documents';
    case 'invoice':
      return 'invoices';
    case 'payment':
      return 'payments';
    case 'draft':
      return 'savedDrafts';
    case 'customService':
      return 'customServices';
    case 'sampleTemplate':
      return 'sampleTemplates';
    default:
      return null;
  }
}

export async function recordActivity(
  entityType: string,
  entityId: string,
  summary: string,
  actorUid: string
): Promise<void> {
  const now = new Date().toISOString();
  const entry: ActivityRecord = {
    id: generateUuid(),
    chamberId: DEFAULT_CHAMBER_ID,
    entityType,
    entityId,
    summary,
    actorUid,
    occurredAt: now,
    createdAt: now,
  };
  await idbPut('activities', entry);
}

export async function appendAuditLog(
  action: AuditLogRecord['action'],
  targetType: string,
  targetId: string,
  details: string,
  actorUid: string
): Promise<AuditLogRecord> {
  const entry: AuditLogRecord = {
    id: generateUuid(),
    chamberId: DEFAULT_CHAMBER_ID,
    action,
    targetType,
    targetId,
    details,
    actorUid,
    createdAt: new Date().toISOString(),
    syncedToCloud: false,
  };
  await idbPut('auditLogs', entry);
  return entry;
}

export async function listAuditLogs(): Promise<AuditLogRecord[]> {
  const items = await idbGetAll<AuditLogRecord>('auditLogs');
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function listActivities(): Promise<ActivityRecord[]> {
  const items = await idbGetAll<ActivityRecord>('activities');
  return items.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
}

// ---------------------------------------------------------------------------
// Clients
// ---------------------------------------------------------------------------
export async function listClients(): Promise<ClientRecord[]> {
  const items = await idbGetAll<ClientRecord>('clients');
  return items
    .filter((c) => !c.deletedAt)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveClientLocal(
  input: Omit<ClientRecord, 'id' | 'chamberId' | 'version' | 'serverRevision' | 'syncStatus' | 'createdAt' | 'updatedAt'> & {
    id?: string;
  }
): Promise<ClientRecord> {
  const now = new Date().toISOString();
  const existing = input.id ? await idbGet<ClientRecord>('clients', input.id) : null;
  const baseVersion = existing?.serverRevision ?? 0;
  const record: ClientRecord = {
    ...(existing ?? {}),
    ...input,
    id: existing?.id ?? input.id ?? generateUuid(),
    chamberId: DEFAULT_CHAMBER_ID,
    version: existing ? existing.version + 1 : 1,
    serverRevision: existing?.serverRevision ?? 1,
    syncStatus: 'pending-sync',
    createdByUid: existing?.createdByUid ?? input.createdByUid,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  await idbPut('clients', record);
  await queueEntityMutation(
    'client',
    record.id,
    existing ? 'update' : 'create',
    `Client: ${record.fullName}`,
    baseVersion,
    record as unknown as Record<string, unknown>
  );
  await recordActivity(
    'client',
    record.id,
    existing ? `Updated client ${record.fullName}` : `Registered client ${record.fullName}`,
    record.createdByUid
  );
  return record;
}

// ---------------------------------------------------------------------------
// Cases
// ---------------------------------------------------------------------------
export async function listCases(): Promise<CaseRecord[]> {
  const items = await idbGetAll<CaseRecord>('cases');
  return items
    .filter((c) => !c.deletedAt)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveCaseLocal(
  input: Omit<CaseRecord, 'id' | 'chamberId' | 'version' | 'serverRevision' | 'syncStatus' | 'createdAt' | 'updatedAt'> & {
    id?: string;
  }
): Promise<CaseRecord> {
  const now = new Date().toISOString();
  const existing = input.id ? await idbGet<CaseRecord>('cases', input.id) : null;
  const baseVersion = existing?.serverRevision ?? 0;
  const record: CaseRecord = {
    ...(existing ?? {}),
    ...input,
    id: existing?.id ?? input.id ?? generateUuid(),
    chamberId: DEFAULT_CHAMBER_ID,
    version: existing ? existing.version + 1 : 1,
    serverRevision: existing?.serverRevision ?? 1,
    syncStatus: 'pending-sync',
    createdByUid: existing?.createdByUid ?? input.createdByUid,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  await idbPut('cases', record);
  await queueEntityMutation(
    'case',
    record.id,
    existing ? 'update' : 'create',
    `Case: ${record.caseNumber} — ${record.title}`,
    baseVersion,
    record as unknown as Record<string, unknown>
  );
  await recordActivity(
    'case',
    record.id,
    existing ? `Updated case ${record.caseNumber}` : `Opened case ${record.caseNumber}`,
    record.createdByUid
  );
  return record;
}

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------
export async function listTasks(): Promise<TaskRecord[]> {
  const items = await idbGetAll<TaskRecord>('tasks');
  return items
    .filter((t) => !t.deletedAt)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveTaskLocal(
  input: Omit<TaskRecord, 'id' | 'chamberId' | 'version' | 'serverRevision' | 'syncStatus' | 'createdAt' | 'updatedAt'> & {
    id?: string;
  }
): Promise<TaskRecord> {
  const now = new Date().toISOString();
  const existing = input.id ? await idbGet<TaskRecord>('tasks', input.id) : null;
  const baseVersion = existing?.serverRevision ?? 0;
  const record: TaskRecord = {
    ...(existing ?? {}),
    ...input,
    id: existing?.id ?? input.id ?? generateUuid(),
    chamberId: DEFAULT_CHAMBER_ID,
    version: existing ? existing.version + 1 : 1,
    serverRevision: existing?.serverRevision ?? 1,
    syncStatus: 'pending-sync',
    createdByUid: existing?.createdByUid ?? input.createdByUid,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  await idbPut('tasks', record);
  await queueEntityMutation(
    'task',
    record.id,
    existing ? 'update' : 'create',
    `Task: ${record.title}`,
    baseVersion,
    record as unknown as Record<string, unknown>
  );
  return record;
}

// ---------------------------------------------------------------------------
// Hearings
// ---------------------------------------------------------------------------
export async function listHearings(): Promise<HearingRecord[]> {
  const items = await idbGetAll<HearingRecord>('hearings');
  return items
    .filter((h) => !h.deletedAt)
    .sort((a, b) => a.hearingDate.localeCompare(b.hearingDate));
}

export async function saveHearingLocal(
  input: Omit<HearingRecord, 'id' | 'chamberId' | 'version' | 'serverRevision' | 'syncStatus' | 'createdAt' | 'updatedAt'> & {
    id?: string;
  }
): Promise<HearingRecord> {
  const now = new Date().toISOString();
  const existing = input.id ? await idbGet<HearingRecord>('hearings', input.id) : null;
  const baseVersion = existing?.serverRevision ?? 0;
  const record: HearingRecord = {
    ...(existing ?? {}),
    ...input,
    id: existing?.id ?? input.id ?? generateUuid(),
    chamberId: DEFAULT_CHAMBER_ID,
    version: existing ? existing.version + 1 : 1,
    serverRevision: existing?.serverRevision ?? 1,
    syncStatus: 'pending-sync',
    createdByUid: existing?.createdByUid ?? input.createdByUid,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  await idbPut('hearings', record);
  await queueEntityMutation(
    'hearing',
    record.id,
    existing ? 'update' : 'create',
    `Hearing: ${record.courtName} (${record.hearingDate})`,
    baseVersion,
    record as unknown as Record<string, unknown>
  );
  await recordActivity(
    'hearing',
    record.id,
    `Hearing scheduled for ${record.hearingDate} (${record.courtName})`,
    record.createdByUid
  );
  return record;
}

// ---------------------------------------------------------------------------
// Documents Metadata & Validated Binary Blobs
// ---------------------------------------------------------------------------
export function validateLegalUploadFile(file: File): { ok: true } | { ok: false; error: string } {
  if (file.size <= 0) {
    return { ok: false, error: 'Selected file is empty.' };
  }
  if (file.size > MAX_DOC_BYTES) {
    return { ok: false, error: 'File exceeds the 25 MB document vault limit.' };
  }
  if (file.type && !ALLOWED_MIME_TYPES.has(file.type)) {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!['pdf', 'txt', 'doc', 'docx', 'jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
      return { ok: false, error: 'Unsupported file type. Allowed: PDF, TXT, DOC/DOCX, JPG, PNG, WEBP.' };
    }
  }
  return { ok: true };
}

export async function listDocumentsMeta(): Promise<DocumentMetaRecord[]> {
  const items = await idbGetAll<DocumentMetaRecord>('documents');
  return items
    .filter((d) => !d.deletedAt)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getDocumentBlob(documentId: string): Promise<DocumentBlobRecord | null> {
  return idbGet<DocumentBlobRecord>('documentBlobs', documentId);
}

export async function verifyDocumentBlobIntegrity(documentId: string): Promise<boolean> {
  const [meta, blobRec] = await Promise.all([
    idbGet<DocumentMetaRecord>('documents', documentId),
    idbGet<DocumentBlobRecord>('documentBlobs', documentId),
  ]);
  if (!meta || !blobRec) return false;
  const computed = await computeSha256Hex(blobRec.blob);
  return computed === meta.sha256 && computed === blobRec.sha256;
}

export async function saveDocumentLocal(params: {
  id?: string;
  title: string;
  category?: string;
  caseId?: string;
  clientId?: string;
  retentionLocked?: boolean;
  createdByUid: string;
  file?: File;
}): Promise<DocumentMetaRecord> {
  const now = new Date().toISOString();
  const docId = params.id ?? generateUuid();
  const existing = params.id ? await idbGet<DocumentMetaRecord>('documents', params.id) : null;
  const baseVersion = existing?.serverRevision ?? 0;

  let fileName = existing?.fileName ?? `${docId}.txt`;
  let mimeType = existing?.mimeType ?? 'text/plain';
  let byteSize = existing?.byteSize ?? 0;
  let sha256 = existing?.sha256 ?? (await computeSha256Hex(params.title));
  let storageMode: DocumentMetaRecord['storageMode'] =
    existing?.storageMode ?? 'metadata-only';

  if (params.file) {
    const check = validateLegalUploadFile(params.file);
    if (!check.ok) {
      throw new Error(check.error);
    }
    fileName = params.file.name;
    mimeType = params.file.type || 'application/octet-stream';
    byteSize = params.file.size;
    sha256 = await computeSha256Hex(params.file);
    storageMode = 'indexeddb-blob';

    await idbPut<DocumentBlobRecord>('documentBlobs', {
      documentId: docId,
      blob: params.file,
      sha256,
      mimeType,
      byteSize,
      storedAt: now,
    });
  }

  const record: DocumentMetaRecord = {
    ...(existing ?? {}),
    id: docId,
    chamberId: DEFAULT_CHAMBER_ID,
    caseId: params.caseId,
    clientId: params.clientId,
    title: params.title,
    category: params.category,
    fileName,
    mimeType,
    byteSize,
    sha256,
    storageMode,
    uploadStatus: 'local-only',
    retentionLocked: params.retentionLocked ?? existing?.retentionLocked ?? true,
    version: existing ? existing.version + 1 : 1,
    serverRevision: existing?.serverRevision ?? 1,
    syncStatus: 'pending-sync',
    createdByUid: existing?.createdByUid ?? params.createdByUid,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  await idbPut('documents', record);
  await queueEntityMutation(
    'document',
    record.id,
    existing ? 'update' : 'create',
    `Document: ${record.title}`,
    baseVersion,
    record as unknown as Record<string, unknown>
  );
  await recordActivity(
    'document',
    record.id,
    `Stored legal document "${record.title}" (${record.fileName})`,
    record.createdByUid
  );
  return record;
}

// ---------------------------------------------------------------------------
// Billing: Invoices & Payments
// ---------------------------------------------------------------------------
export async function listInvoices(): Promise<InvoiceRecord[]> {
  const items = await idbGetAll<InvoiceRecord>('invoices');
  return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveInvoiceLocal(
  input: Omit<InvoiceRecord, 'id' | 'chamberId' | 'version' | 'serverRevision' | 'syncStatus' | 'createdAt' | 'updatedAt'> & {
    id?: string;
  }
): Promise<InvoiceRecord> {
  const now = new Date().toISOString();
  const existing = input.id ? await idbGet<InvoiceRecord>('invoices', input.id) : null;
  const baseVersion = existing?.serverRevision ?? 0;
  const record: InvoiceRecord = {
    ...(existing ?? {}),
    ...input,
    id: existing?.id ?? input.id ?? generateUuid(),
    chamberId: DEFAULT_CHAMBER_ID,
    version: existing ? existing.version + 1 : 1,
    serverRevision: existing?.serverRevision ?? 1,
    syncStatus: 'pending-sync',
    createdByUid: existing?.createdByUid ?? input.createdByUid,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  await idbPut('invoices', record);
  await queueEntityMutation(
    'invoice',
    record.id,
    existing ? 'update' : 'create',
    `Invoice: ${record.invoiceNo}`,
    baseVersion,
    record as unknown as Record<string, unknown>
  );
  return record;
}

export async function listPayments(): Promise<PaymentRecord[]> {
  const items = await idbGetAll<PaymentRecord>('payments');
  return items.sort((a, b) => b.paidAt.localeCompare(a.paidAt));
}

export async function recordPaymentLocal(
  input: Omit<PaymentRecord, 'id' | 'chamberId' | 'version' | 'serverRevision' | 'syncStatus' | 'createdAt' | 'updatedAt' | 'createdByUid'>
): Promise<PaymentRecord> {
  const now = new Date().toISOString();
  const payment: PaymentRecord = {
    ...input,
    id: generateUuid(),
    chamberId: DEFAULT_CHAMBER_ID,
    version: 1,
    serverRevision: 1,
    syncStatus: 'pending-sync',
    createdByUid: input.receivedByUid,
    createdAt: now,
    updatedAt: now,
  };
  await idbPut('payments', payment);

  // Update linked invoice paidAmount & status atomically in local DB
  const invoice = await idbGet<InvoiceRecord>('invoices', input.invoiceId);
  if (invoice) {
    const nextPaid = Math.min(invoice.totalAmount, invoice.paidAmount + input.amount);
    const nextStatus =
      nextPaid >= invoice.totalAmount
        ? 'paid'
        : nextPaid > 0
        ? 'partial'
        : invoice.status;
    await saveInvoiceLocal({
      ...invoice,
      paidAmount: nextPaid,
      status: nextStatus,
    });
  }

  await queueEntityMutation(
    'payment',
    payment.id,
    'create',
    `Payment: NPR ${payment.amount}`,
    0,
    payment as unknown as Record<string, unknown>
  );
  return payment;
}

// ---------------------------------------------------------------------------
// Conflicts
// ---------------------------------------------------------------------------
export async function listConflicts(): Promise<ConflictRecord[]> {
  const items = await idbGetAll<ConflictRecord>('conflicts');
  return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveConflictRecord(record: ConflictRecord): Promise<void> {
  return idbPut('conflicts', record);
}

export async function applySyncedEntityState(
  entityType: SyncEntityType,
  entityId: string,
  patch: Record<string, unknown>
): Promise<void> {
  const store = storeForEntity(entityType);
  if (!store) return;
  const existing = await idbGet<Record<string, unknown>>(store, entityId);
  if (!existing) {
    await idbPut(store, patch);
    return;
  }
  await idbPut(store, { ...existing, ...patch });
}

export async function softDeleteEntityLocal(
  entityType: SyncEntityType,
  entityId: string,
  actorUid: string
): Promise<void> {
  const store = storeForEntity(entityType);
  if (!store) return;
  const existing = await idbGet<Record<string, unknown>>(store, entityId);
  if (!existing) return;
  const now = new Date().toISOString();
  const nextVersion = Number(existing.version ?? 1) + 1;
  const baseVersion = Number(existing.serverRevision ?? 1);
  const updated = {
    ...existing,
    deletedAt: now,
    version: nextVersion,
    syncStatus: 'pending-sync',
    updatedAt: now,
  };
  await idbPut(store, updated);
  await queueEntityMutation(
    entityType,
    entityId,
    'delete',
    `Delete ${entityType}: ${entityId}`,
    baseVersion,
    updated
  );
  await appendAuditLog(
    'record_delete',
    entityType,
    entityId,
    `Marked ${entityType} (${entityId}) for soft deletion`,
    actorUid
  );
}

// ---------------------------------------------------------------------------
// Storage Quota, Integrity Verification & Backup/Restore
// ---------------------------------------------------------------------------
export async function checkStorageHealth(): Promise<StorageHealthInfo> {
  let usageBytes = 0;
  let quotaBytes = 0;
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      usageBytes = est.usage ?? 0;
      quotaBytes = est.quota ?? 0;
    } catch {
      // Ignore quota API failures
    }
  }
  const percentUsed = quotaBytes > 0 ? Math.round((usageBytes / quotaBytes) * 100) : 0;

  const corruptedKeys: string[] = [];
  const checkStores: StoreName[] = ['clients', 'cases', 'tasks', 'hearings', 'invoices', 'payments'];
  for (const store of checkStores) {
    const rows = await idbGetAll<Record<string, unknown>>(store);
    for (const row of rows) {
      if (!row || typeof row !== 'object' || typeof row.id !== 'string' || !row.id) {
        corruptedKeys.push(`${store}:unknown`);
      }
    }
  }

  return {
    usageBytes,
    quotaBytes,
    percentUsed,
    nearQuota: percentUsed >= 80,
    corruptedKeys,
  };
}

export interface ChamberBackupBundle {
  format: 'smart-kanuna-backup-v1';
  exportedAt: string;
  exportedByUid: string;
  checksumSha256: string;
  data: {
    clients: ClientRecord[];
    cases: CaseRecord[];
    tasks: TaskRecord[];
    hearings: HearingRecord[];
    documents: DocumentMetaRecord[];
    invoices: InvoiceRecord[];
    payments: PaymentRecord[];
    activities: ActivityRecord[];
    conflicts: ConflictRecord[];
    auditLogs: AuditLogRecord[];
  };
}

export async function exportChamberBackup(actorUid: string): Promise<ChamberBackupBundle> {
  const [
    clients,
    cases,
    tasks,
    hearings,
    documents,
    invoices,
    payments,
    activities,
    conflicts,
    auditLogs,
  ] = await Promise.all([
    idbGetAll<ClientRecord>('clients'),
    idbGetAll<CaseRecord>('cases'),
    idbGetAll<TaskRecord>('tasks'),
    idbGetAll<HearingRecord>('hearings'),
    idbGetAll<DocumentMetaRecord>('documents'),
    idbGetAll<InvoiceRecord>('invoices'),
    idbGetAll<PaymentRecord>('payments'),
    idbGetAll<ActivityRecord>('activities'),
    idbGetAll<ConflictRecord>('conflicts'),
    idbGetAll<AuditLogRecord>('auditLogs'),
  ]);

  const data = {
    clients,
    cases,
    tasks,
    hearings,
    documents,
    invoices,
    payments,
    activities,
    conflicts,
    auditLogs,
  };
  const checksumSha256 = await computeSha256Hex(JSON.stringify(data));
  await appendAuditLog(
    'backup_export',
    'chamber',
    DEFAULT_CHAMBER_ID,
    `Exported chamber backup (${clients.length} clients, ${cases.length} cases)`,
    actorUid
  );
  return {
    format: 'smart-kanuna-backup-v1',
    exportedAt: new Date().toISOString(),
    exportedByUid: actorUid,
    checksumSha256,
    data,
  };
}

export async function importChamberBackup(
  rawJson: string,
  actorUid: string
): Promise<{ ok: boolean; error?: string; restoredCount?: number }> {
  let parsed: ChamberBackupBundle;
  try {
    parsed = JSON.parse(rawJson) as ChamberBackupBundle;
  } catch {
    return { ok: false, error: 'Invalid backup JSON file.' };
  }
  if (parsed?.format !== 'smart-kanuna-backup-v1' || !parsed.data) {
    return { ok: false, error: 'Unrecognized backup format.' };
  }
  const computed = await computeSha256Hex(JSON.stringify(parsed.data));
  if (computed !== parsed.checksumSha256) {
    return { ok: false, error: 'Backup integrity checksum mismatch. File may be tampered or corrupted.' };
  }

  let restoredCount = 0;
  const putAll = async <T extends object>(store: StoreName, list?: T[]) => {
    if (!Array.isArray(list)) return;
    for (const item of list) {
      await idbPut(store, item);
      restoredCount += 1;
    }
  };

  await Promise.all([
    putAll('clients', parsed.data.clients),
    putAll('cases', parsed.data.cases),
    putAll('tasks', parsed.data.tasks),
    putAll('hearings', parsed.data.hearings),
    putAll('documents', parsed.data.documents),
    putAll('invoices', parsed.data.invoices),
    putAll('payments', parsed.data.payments),
    putAll('activities', parsed.data.activities),
    putAll('conflicts', parsed.data.conflicts),
  ]);

  await appendAuditLog(
    'backup_restore',
    'chamber',
    DEFAULT_CHAMBER_ID,
    `Restored ${restoredCount} records from verified backup (${parsed.exportedAt})`,
    actorUid
  );
  return { ok: true, restoredCount };
}
