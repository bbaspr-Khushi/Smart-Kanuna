import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase/firebaseApp';
import {
  generateUuid,
  getSavedDraftById,
  idbGetAll,
  idbPut,
  listSyncQueue,
  OfflineSyncQueueItem,
  saveDraftRecord,
  StoreName,
  updateSyncItem,
} from '../storage/offlineDb';
import {
  appendAuditLog,
  applySyncedEntityState,
  listConflicts,
  saveConflictRecord,
  updateAppSettings,
} from '../storage/officeDb';
import { ConflictRecord, SyncEntityType } from '../types/office';

const DEFAULT_CHAMBER_ID = 'default';

const ENTITY_DEPENDENCY_ORDER: Record<SyncEntityType, number> = {
  client: 1,
  case: 2,
  task: 3,
  hearing: 3,
  document: 3,
  invoice: 3,
  payment: 4,
  draft: 5,
  customService: 5,
  sampleTemplate: 5,
  extract: 6,
};

function firestoreCollectionForEntity(entityType: SyncEntityType): string | null {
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
      return 'drafts';
    case 'customService':
      return 'customServices';
    case 'sampleTemplate':
      return 'sampleTemplates';
    default:
      return null;
  }
}

function localStoreForEntity(entityType: SyncEntityType): StoreName | null {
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

// Strip local-only fields before sending to Firestore so strict Blueprint rules pass
function sanitizeForFirestore(
  entityType: SyncEntityType,
  raw: Record<string, unknown>,
  uid: string
): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  const allowedKeysByEntity: Record<string, string[]> = {
    client: [
      'id', 'chamberId', 'fullName', 'fullNameNe', 'clientType', 'citizenshipNo',
      'phone', 'email', 'address', 'notes', 'assignedToUid', 'version',
      'serverRevision', 'createdByUid', 'deletedAt',
    ],
    case: [
      'id', 'chamberId', 'caseNumber', 'title', 'titleNe', 'clientId',
      'courtName', 'caseType', 'status', 'opposingParty', 'leadAdvocateUid',
      'filingDate', 'summary', 'version', 'serverRevision', 'createdByUid', 'deletedAt',
    ],
    task: [
      'id', 'chamberId', 'caseId', 'clientId', 'title', 'description', 'priority',
      'dueDate', 'status', 'assignedToUid', 'version', 'serverRevision',
      'createdByUid', 'deletedAt',
    ],
    hearing: [
      'id', 'chamberId', 'caseId', 'courtName', 'benchOrRoom', 'hearingDate',
      'hearingTime', 'purpose', 'outcomeNotes', 'nextDate', 'status', 'version',
      'serverRevision', 'createdByUid', 'deletedAt',
    ],
    document: [
      'id', 'chamberId', 'caseId', 'clientId', 'title', 'category', 'fileName',
      'mimeType', 'byteSize', 'sha256', 'retentionLocked', 'version',
      'serverRevision', 'createdByUid', 'deletedAt',
    ],
    invoice: [
      'id', 'chamberId', 'invoiceNo', 'caseId', 'clientId', 'lineItems',
      'subtotal', 'taxAmount', 'totalAmount', 'paidAmount', 'dueDate', 'status',
      'version', 'serverRevision', 'createdByUid',
    ],
    payment: [
      'id', 'chamberId', 'invoiceId', 'caseId', 'clientId', 'amount', 'method',
      'referenceNo', 'paidAt', 'receivedByUid', 'version', 'serverRevision',
    ],
    draft: [
      'id', 'chamberId', 'brandId', 'brandName', 'serviceId', 'serviceTitleEn',
      'serviceTitleNe', 'clientName', 'draftLanguage', 'showLetterhead', 'draft',
      'clientContext', 'serviceFields', 'version', 'serverRevision', 'createdByUid',
    ],
  };

  const allowlist = allowedKeysByEntity[entityType] ?? Object.keys(raw);
  for (const key of allowlist) {
    if (raw[key] !== undefined && raw[key] !== null && raw[key] !== '') {
      clean[key] = raw[key];
    }
  }
  clean.chamberId = DEFAULT_CHAMBER_ID;
  if (!clean.createdByUid && entityType !== 'payment') {
    clean.createdByUid = uid;
  }
  if (entityType === 'payment' && !clean.receivedByUid) {
    clean.receivedByUid = uid;
  }
  clean.version = Number(clean.version ?? 1);
  clean.serverRevision = Number(clean.serverRevision ?? 1);
  return clean;
}

function detectConflictingFields(
  localData: Record<string, unknown>,
  serverData: Record<string, unknown>
): string[] {
  const ignore = new Set([
    'version',
    'serverRevision',
    'syncStatus',
    'conflictId',
    'createdAt',
    'updatedAt',
    'createdByUid',
    'chamberId',
  ]);
  const keys = new Set([...Object.keys(localData), ...Object.keys(serverData)]);
  const diffs: string[] = [];
  for (const key of keys) {
    if (ignore.has(key)) continue;
    const lv = JSON.stringify(localData[key] ?? null);
    const sv = JSON.stringify(serverData[key] ?? null);
    if (lv !== sv) {
      diffs.push(key);
    }
  }
  return diffs;
}

function normalizeFirestoreTimestamps(data: Record<string, unknown>): Record<string, unknown> {
  const copy = { ...data };
  const createdVal = copy.createdAt;
  if (createdVal instanceof Timestamp) {
    copy.createdAt = createdVal.toDate().toISOString();
  }
  const updatedVal = copy.updatedAt;
  if (updatedVal instanceof Timestamp) {
    copy.updatedAt = updatedVal.toDate().toISOString();
  }
  return copy;
}

export interface SyncRunResult {
  syncedCount: number;
  failedCount: number;
  conflictCount: number;
  lastSyncedAt?: string;
}

export async function runFullSynchronization(options: {
  isOnline: boolean;
  forceManual?: boolean;
}): Promise<SyncRunResult> {
  if (!options.isOnline) {
    return { syncedCount: 0, failedCount: 0, conflictCount: 0 };
  }

  const allQueue = await listSyncQueue();
  const nowMs = Date.now();
  const eligible = allQueue
    .filter((item) => {
      if (item.status === 'pending') return true;
      if (item.status === 'failed') {
        if (options.forceManual) return true;
        if (!item.nextRetryAt) return true;
        return new Date(item.nextRetryAt).getTime() <= nowMs;
      }
      return false;
    })
    .sort((a, b) => {
      const orderA = ENTITY_DEPENDENCY_ORDER[a.entityType ?? 'draft'] ?? 5;
      const orderB = ENTITY_DEPENDENCY_ORDER[b.entityType ?? 'draft'] ?? 5;
      if (orderA !== orderB) return orderA - orderB;
      return a.createdAt.localeCompare(b.createdAt);
    });

  let syncedCount = 0;
  let failedCount = 0;
  let conflictCount = 0;
  const uid = auth.currentUser?.uid;

  for (const item of eligible) {
    const syncingItem: OfflineSyncQueueItem = {
      ...item,
      status: 'syncing',
      lastAttemptAt: new Date().toISOString(),
    };
    await updateSyncItem(syncingItem);

    try {
      // Legacy Gemini Extract / Draft items
      if (item.type === 'extract' || item.type === 'draft') {
        const endpoint =
          item.type === 'extract' ? '/api/gemini/extract' : '/api/gemini/draft';
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(item.payload),
        });
        if (!res.ok) {
          throw new Error(`AI sync rejected (${res.status})`);
        }
        if (item.type === 'draft' && item.linkedDraftId) {
          const body = await res.json();
          const d = body.data ?? {};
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
                clauses: Array.isArray(d.clauses) ? d.clauses : linked.draft.clauses,
                signatoryLine: d.signatoryLine || linked.draft.signatoryLine,
              },
              syncStatus: 'synced',
              updatedAt: new Date().toISOString(),
            });
          }
        }
        await updateSyncItem({
          ...syncingItem,
          status: 'synced',
          serverAcknowledgedAt: new Date().toISOString(),
          errorMessage: undefined,
        });
        syncedCount += 1;
        continue;
      }

      // Structured Chamber Entity Sync via Firestore Transaction + Idempotency Key
      if (!uid || !auth.currentUser?.emailVerified) {
        throw new Error('Sign in with your verified chamber Google account to sync cloud records.');
      }

      const entityType = item.entityType ?? 'client';
      const entityId = item.entityId ?? item.id;
      const collName = firestoreCollectionForEntity(entityType);
      if (!collName) {
        throw new Error(`Unsupported sync entity type: ${entityType}`);
      }

      const idempotencyKey = item.idempotencyKey || item.operationId || item.id;
      const receiptRef = doc(
        db,
        'chambers',
        DEFAULT_CHAMBER_ID,
        'syncOperations',
        idempotencyKey
      );
      const entityRef = doc(db, 'chambers', DEFAULT_CHAMBER_ID, collName, entityId);

      const outcome = await runTransaction(db, async (tx) => {
        const receiptSnap = await tx.get(receiptRef);
        if (receiptSnap.exists()) {
          return { status: 'already-acked' as const };
        }

        const serverSnap = await tx.get(entityRef);
        const sanitized = sanitizeForFirestore(entityType, item.payload, uid);

        if (serverSnap.exists()) {
          const serverRaw = normalizeFirestoreTimestamps(
            serverSnap.data() as Record<string, unknown>
          );
          const currentServerRev = Number(serverRaw.serverRevision ?? 1);
          const expectedBase = Number(item.baseVersion ?? 0);

          if (currentServerRev > expectedBase) {
            const diffFields = detectConflictingFields(sanitized, serverRaw);
            if (diffFields.length > 0) {
              return {
                status: 'conflict' as const,
                serverData: serverRaw,
                serverVersion: currentServerRev,
                conflictingFields: diffFields,
              };
            }
          }

          const nextServerRev = currentServerRev + 1;
          tx.set(entityRef, {
            ...sanitized,
            serverRevision: nextServerRev,
            createdAt: serverSnap.data().createdAt ?? serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          tx.set(receiptRef, {
            idempotencyKey,
            chamberId: DEFAULT_CHAMBER_ID,
            operationId: item.operationId || item.id,
            entityType,
            entityId,
            operationType: item.operationType || 'update',
            actorUid: uid,
            acknowledgedAt: serverTimestamp(),
          });
          return { status: 'synced' as const, nextServerRev };
        } else {
          tx.set(entityRef, {
            ...sanitized,
            serverRevision: 1,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          tx.set(receiptRef, {
            idempotencyKey,
            chamberId: DEFAULT_CHAMBER_ID,
            operationId: item.operationId || item.id,
            entityType,
            entityId,
            operationType: item.operationType || 'create',
            actorUid: uid,
            acknowledgedAt: serverTimestamp(),
          });
          return { status: 'synced' as const, nextServerRev: 1 };
        }
      });

      if (outcome.status === 'conflict') {
        const conflictId = generateUuid();
        const nowIso = new Date().toISOString();
        const conflictRec: ConflictRecord = {
          id: conflictId,
          chamberId: DEFAULT_CHAMBER_ID,
          entityType,
          entityId,
          localVersion: Number(item.payload.version ?? 1),
          serverVersion: outcome.serverVersion,
          localData: item.payload,
          serverData: outcome.serverData,
          conflictingFields: outcome.conflictingFields,
          status: 'pending',
          createdByUid: uid,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        await saveConflictRecord(conflictRec);
        await setDoc(doc(db, 'chambers', DEFAULT_CHAMBER_ID, 'conflicts', conflictId), {
          ...conflictRec,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch(() => {});

        await applySyncedEntityState(entityType, entityId, {
          syncStatus: 'conflict-pending',
          conflictId,
        });
        await updateSyncItem({
          ...syncingItem,
          status: 'conflict',
          errorMessage: `Conflict detected on fields: ${outcome.conflictingFields.join(', ')}`,
        });
        await appendAuditLog(
          'conflict_detected',
          entityType,
          entityId,
          `Conflict detected between local v${conflictRec.localVersion} and server rev ${conflictRec.serverVersion}`,
          uid
        );
        conflictCount += 1;
      } else {
        const ackAt = new Date().toISOString();
        if (outcome.status === 'synced') {
          await applySyncedEntityState(entityType, entityId, {
            syncStatus: 'synced',
            serverRevision: outcome.nextServerRev,
            conflictId: undefined,
            ...(entityType === 'document' ? { uploadStatus: 'synced' } : {}),
          });
        } else {
          await applySyncedEntityState(entityType, entityId, {
            syncStatus: 'synced',
            conflictId: undefined,
          });
        }
        await updateSyncItem({
          ...syncingItem,
          status: 'synced',
          serverAcknowledgedAt: ackAt,
          errorMessage: undefined,
        });
        syncedCount += 1;
      }
    } catch (err) {
      const nextRetryCount = (item.retryCount ?? 0) + 1;
      const backoffMs = Math.min(300_000, 2000 * Math.pow(2, Math.min(nextRetryCount, 7)));
      await updateSyncItem({
        ...syncingItem,
        status: 'failed',
        retryCount: nextRetryCount,
        nextRetryAt: new Date(Date.now() + backoffMs).toISOString(),
        errorMessage:
          err instanceof Error ? err.message : 'Sync failed; local data safely retained.',
      });
      if (item.entityType && item.entityId) {
        await applySyncedEntityState(item.entityType, item.entityId, {
          syncStatus: 'sync-failed',
        });
      }
      failedCount += 1;
    }
  }

  // Pull latest remote chamber records safely without clobbering pending local edits
  if (uid && auth.currentUser?.emailVerified) {
    await pullCloudUpdatesSafely(uid);
  }

  // Flush unsynced local audit logs
  if (uid && auth.currentUser?.emailVerified) {
    await flushLocalAuditLogsToCloud();
  }

  const lastSyncedAt =
    failedCount === 0 && conflictCount === 0 ? new Date().toISOString() : undefined;
  if (lastSyncedAt) {
    await updateAppSettings({
      lastSyncedAt,
      lastSyncSummary: `${syncedCount} synced`,
    });
  }

  return { syncedCount, failedCount, conflictCount, lastSyncedAt };
}

async function pullCloudUpdatesSafely(uid: string): Promise<void> {
  const pullTargets: Array<{ entityType: SyncEntityType; coll: string; store: StoreName }> = [
    { entityType: 'client', coll: 'clients', store: 'clients' },
    { entityType: 'case', coll: 'cases', store: 'cases' },
    { entityType: 'task', coll: 'tasks', store: 'tasks' },
    { entityType: 'hearing', coll: 'hearings', store: 'hearings' },
    { entityType: 'document', coll: 'documents', store: 'documents' },
    { entityType: 'invoice', coll: 'invoices', store: 'invoices' },
    { entityType: 'payment', coll: 'payments', store: 'payments' },
  ];

  for (const target of pullTargets) {
    const path = `chambers/${DEFAULT_CHAMBER_ID}/${target.coll}`;
    try {
      const q = query(
        collection(db, 'chambers', DEFAULT_CHAMBER_ID, target.coll),
        where('chamberId', '==', DEFAULT_CHAMBER_ID),
        limit(100)
      );
      const snap = await getDocs(q);
      const localRows = await idbGetAll<Record<string, unknown>>(target.store);
      const localMap = new Map(localRows.map((r) => [String(r.id), r]));

      for (const d of snap.docs) {
        const remote = normalizeFirestoreTimestamps(d.data() as Record<string, unknown>);
        const remoteId = String(remote.id || d.id);
        const local = localMap.get(remoteId);
        if (!local) {
          await idbPut(target.store, {
            ...remote,
            id: remoteId,
            syncStatus: 'synced',
            ...(target.entityType === 'document'
              ? { storageMode: 'metadata-only', uploadStatus: 'synced' }
              : {}),
          });
          continue;
        }
        if (local.syncStatus === 'pending-sync' || local.syncStatus === 'conflict-pending') {
          const remoteRev = Number(remote.serverRevision ?? 1);
          const localBaseRev = Number(local.serverRevision ?? 1);
          if (remoteRev > localBaseRev && local.syncStatus === 'pending-sync') {
            const diffFields = detectConflictingFields(local, remote);
            if (diffFields.length > 0) {
              const conflictId = generateUuid();
              const nowIso = new Date().toISOString();
              await saveConflictRecord({
                id: conflictId,
                chamberId: DEFAULT_CHAMBER_ID,
                entityType: target.entityType,
                entityId: remoteId,
                localVersion: Number(local.version ?? 1),
                serverVersion: remoteRev,
                localData: local,
                serverData: remote,
                conflictingFields: diffFields,
                status: 'pending',
                createdByUid: uid,
                createdAt: nowIso,
                updatedAt: nowIso,
              });
              await idbPut(target.store, {
                ...local,
                syncStatus: 'conflict-pending',
                conflictId,
              });
            }
          }
          continue;
        }
        // Safe to update clean local cache from newer server revision
        if (Number(remote.serverRevision ?? 1) >= Number(local.serverRevision ?? 1)) {
          await idbPut(target.store, {
            ...local,
            ...remote,
            id: remoteId,
            syncStatus: 'synced',
          });
        }
      }
    } catch (error) {
      if (
        error instanceof Error &&
        (error.message.includes('the client is offline') ||
          error.message.includes('Missing or insufficient permissions'))
      ) {
        if (error.message.includes('Missing or insufficient permissions')) {
          handleFirestoreError(error, OperationType.LIST, path);
        }
      }
    }
  }
}

async function flushLocalAuditLogsToCloud(): Promise<void> {
  const logs = await idbGetAll<Record<string, unknown>>('auditLogs');
  const unsynced = logs.filter((l) => l.syncedToCloud === false).slice(0, 20);
  for (const log of unsynced) {
    const id = String(log.id || '');
    if (!id) continue;
    try {
      await setDoc(doc(db, 'chambers', DEFAULT_CHAMBER_ID, 'auditLogs', id), {
        id,
        chamberId: DEFAULT_CHAMBER_ID,
        action: String(log.action || 'auth_login'),
        targetType: String(log.targetType || 'system'),
        targetId: String(log.targetId || id),
        details: String(log.details || ''),
        actorUid: String(log.actorUid || auth.currentUser?.uid || ''),
        createdAt: serverTimestamp(),
      });
      await idbPut('auditLogs', { ...log, syncedToCloud: true });
    } catch {
      // Retry on next sync pass
    }
  }
}

export async function resolveConflictRecord(params: {
  conflictId: string;
  strategy: 'keep_local' | 'keep_server' | 'merged';
  resolvedPayload: Record<string, unknown>;
  resolutionNote: string;
  actorUid: string;
  isOnline: boolean;
}): Promise<void> {
  const conflicts = await listConflicts();
  const conflict = conflicts.find((c) => c.id === params.conflictId);
  if (!conflict) {
    throw new Error('Conflict record not found.');
  }

  const now = new Date().toISOString();
  const nextVersion = Math.max(conflict.localVersion, conflict.serverVersion) + 1;
  const updatedEntity: Record<string, unknown> = {
    ...params.resolvedPayload,
    id: conflict.entityId,
    chamberId: DEFAULT_CHAMBER_ID,
    version: nextVersion,
    serverRevision: conflict.serverVersion,
    syncStatus: 'pending-sync',
    conflictId: undefined,
    updatedAt: now,
  };

  await applySyncedEntityState(conflict.entityType, conflict.entityId, updatedEntity);

  const resolvedConflict: ConflictRecord = {
    ...conflict,
    status: 'resolved',
    resolvedByUid: params.actorUid,
    resolutionStrategy: params.strategy,
    resolutionNote: params.resolutionNote,
    updatedAt: now,
  };
  await saveConflictRecord(resolvedConflict);

  // Mark any queued conflict item as pending with the resolved payload & new baseVersion
  const queue = await listSyncQueue();
  const existingOp = queue.find(
    (q) =>
      q.entityType === conflict.entityType &&
      q.entityId === conflict.entityId &&
      q.status === 'conflict'
  );
  const opId = existingOp?.id ?? generateUuid();
  await updateSyncItem({
    id: opId,
    operationId: opId,
    idempotencyKey: generateUuid(),
    type: 'entity',
    entityType: conflict.entityType,
    entityId: conflict.entityId,
    operationType: 'update',
    baseVersion: conflict.serverVersion,
    title: `Resolved ${conflict.entityType}: ${conflict.entityId}`,
    status: 'pending',
    retryCount: 0,
    createdAt: existingOp?.createdAt ?? now,
    updatedAt: now,
    payload: updatedEntity,
  });

  await appendAuditLog(
    'conflict_resolved',
    conflict.entityType,
    conflict.entityId,
    `Resolved conflict via ${params.strategy}: ${params.resolutionNote || 'No note'}`,
    params.actorUid
  );

  if (params.isOnline) {
    await setDoc(
      doc(db, 'chambers', DEFAULT_CHAMBER_ID, 'conflicts', conflict.id),
      {
        ...resolvedConflict,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    ).catch(() => {});
    await runFullSynchronization({ isOnline: true, forceManual: true });
  }
}
