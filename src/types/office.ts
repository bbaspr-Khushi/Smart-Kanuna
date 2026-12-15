export type ChamberRole = 'advocate_admin' | 'associate_lawyer' | 'paralegal_staff';

export type RecordSyncStatus =
  | 'synced'
  | 'pending-sync'
  | 'conflict-pending'
  | 'sync-failed';

export type SyncEntityType =
  | 'client'
  | 'case'
  | 'task'
  | 'hearing'
  | 'document'
  | 'invoice'
  | 'payment'
  | 'draft'
  | 'customService'
  | 'sampleTemplate'
  | 'extract';

export interface SyncMetadataFields {
  id: string;
  chamberId: string;
  version: number;
  serverRevision: number;
  syncStatus: RecordSyncStatus;
  conflictId?: string;
  createdByUid: string;
  deletedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ClientRecord extends SyncMetadataFields {
  fullName: string;
  fullNameNe?: string;
  clientType: 'individual' | 'organization';
  citizenshipNo?: string;
  phone?: string;
  email?: string;
  address?: string;
  notes?: string;
  assignedToUid?: string;
}

export type CaseStatus = 'intake' | 'active' | 'hearing_scheduled' | 'stay' | 'closed';

export interface CaseRecord extends SyncMetadataFields {
  caseNumber: string;
  title: string;
  titleNe?: string;
  clientId: string;
  courtName?: string;
  caseType?: string;
  status: CaseStatus;
  opposingParty?: string;
  leadAdvocateUid?: string;
  filingDate?: string;
  summary?: string;
}

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TaskStatus = 'todo' | 'in_progress' | 'blocked' | 'completed';

export interface TaskRecord extends SyncMetadataFields {
  caseId?: string;
  clientId?: string;
  title: string;
  description?: string;
  priority: TaskPriority;
  dueDate?: string;
  status: TaskStatus;
  assignedToUid?: string;
}

export type HearingStatus = 'scheduled' | 'adjourned' | 'completed';

export interface HearingRecord extends SyncMetadataFields {
  caseId: string;
  courtName: string;
  benchOrRoom?: string;
  hearingDate: string;
  hearingTime?: string;
  purpose: string;
  outcomeNotes?: string;
  nextDate?: string;
  status: HearingStatus;
}

export interface DocumentMetaRecord extends SyncMetadataFields {
  caseId?: string;
  clientId?: string;
  title: string;
  category?: string;
  fileName: string;
  mimeType: string;
  byteSize: number;
  sha256: string;
  storageMode: 'indexeddb-blob' | 'metadata-only';
  uploadStatus: 'local-only' | 'uploading' | 'synced' | 'failed';
  retentionLocked: boolean;
}

export interface DocumentBlobRecord {
  documentId: string;
  blob: Blob;
  sha256: string;
  mimeType: string;
  byteSize: number;
  storedAt: string;
}

export interface InvoiceLineItem {
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

export type InvoiceStatus = 'draft' | 'issued' | 'partial' | 'paid' | 'void';

export interface InvoiceRecord extends SyncMetadataFields {
  invoiceNo: string;
  caseId?: string;
  clientId: string;
  lineItems: InvoiceLineItem[];
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  dueDate?: string;
  status: InvoiceStatus;
}

export type PaymentMethod = 'cash' | 'bank_transfer' | 'cheque' | 'digital_wallet';

export interface PaymentRecord extends SyncMetadataFields {
  invoiceId: string;
  caseId?: string;
  clientId: string;
  amount: number;
  method: PaymentMethod;
  referenceNo?: string;
  paidAt: string;
  receivedByUid: string;
}

export interface ActivityRecord {
  id: string;
  chamberId: string;
  entityType: string;
  entityId: string;
  summary: string;
  actorUid: string;
  occurredAt: string;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  chamberId: string;
  action:
    | 'auth_login'
    | 'auth_logout'
    | 'offline_unlock'
    | 'offline_pin_set'
    | 'role_change'
    | 'conflict_detected'
    | 'conflict_resolved'
    | 'backup_export'
    | 'backup_restore'
    | 'record_delete'
    | 'sync_completed';
  targetType: string;
  targetId: string;
  details: string;
  actorUid: string;
  createdAt: string;
  syncedToCloud?: boolean;
}

export interface ConflictRecord {
  id: string;
  chamberId: string;
  entityType: SyncEntityType;
  entityId: string;
  localVersion: number;
  serverVersion: number;
  localData: Record<string, unknown>;
  serverData: Record<string, unknown>;
  conflictingFields: string[];
  status: 'pending' | 'resolved';
  createdByUid: string;
  resolvedByUid?: string;
  resolutionStrategy?: 'keep_local' | 'keep_server' | 'merged';
  resolutionNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChamberMemberProfile {
  uid: string;
  email: string;
  displayName: string;
  role: ChamberRole;
  status: 'active' | 'suspended';
  inviteId?: string;
  addedByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChamberInviteRecord {
  id: string;
  email: string;
  displayName: string;
  role: ChamberRole;
  status: 'pending' | 'claimed' | 'revoked';
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface DeviceSessionRecord {
  uid: string;
  email: string;
  displayName: string;
  role: ChamberRole;
  deviceId: string;
  pinSalt: string;
  pinHash: string;
  pinIterations: number;
  offlineSessionExpiresAt: string;
  lastVerifiedAt: string;
  failedAttempts: number;
  lockedUntil?: string;
}

export interface AppSettingsRecord {
  id: 'chamber-app-settings';
  chamberId: string;
  deviceId: string;
  lastSyncedAt?: string;
  lastSyncSummary?: string;
  offlineTtlHours: number;
  updatedAt: string;
}

export interface StorageHealthInfo {
  usageBytes: number;
  quotaBytes: number;
  percentUsed: number;
  nearQuota: boolean;
  corruptedKeys: string[];
}
