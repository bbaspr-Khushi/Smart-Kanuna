/**
 * Smart Kanuna — Firestore Security Rules Specification & Verification Matrix
 * Maps each of the "Dirty Dozen" adversarial payloads from security_spec.md
 * to expected rule outcomes for automated verification when Firestore Emulator is present.
 */

export interface DirtyDozenCase {
  id: string;
  description: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payloadSummary: Record<string, unknown>;
}

export const DIRTY_DOZEN_SECURITY_CASES: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    description: 'Unverified email admin spoof reading clients',
    collectionPath: 'chambers/default/clients/client-1',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    payloadSummary: { email: 'bbaspr@gmail.com', email_verified: false },
  },
  {
    id: 'DD-02',
    description: 'Non-admin self-assigning advocate_admin role without invite',
    collectionPath: 'chambers/default/members/attacker-uid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payloadSummary: { uid: 'attacker-uid', role: 'advocate_admin', status: 'active' },
  },
  {
    id: 'DD-03',
    description: 'Paralegal escalating own role field',
    collectionPath: 'chambers/default/members/paralegal-uid',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payloadSummary: { role: 'associate_lawyer' },
  },
  {
    id: 'DD-04',
    description: 'Shadow field injection on client create',
    collectionPath: 'chambers/default/clients/client-shadow',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payloadSummary: { fullName: 'Test Client', isApproved: true },
  },
  {
    id: 'DD-05',
    description: 'ID poisoning with invalid characters / excessive length',
    collectionPath: 'chambers/default/cases/invalid.case!id',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payloadSummary: { id: 'invalid.case!id' },
  },
  {
    id: 'DD-06',
    description: 'Unauthenticated blanket list query on cases',
    collectionPath: 'chambers/default/cases',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payloadSummary: { auth: null },
  },
  {
    id: 'DD-07',
    description: 'Orphaned hearing referencing nonexistent caseId',
    collectionPath: 'chambers/default/hearings/h-orphan',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payloadSummary: { caseId: 'nonexistent-case-999' },
  },
  {
    id: 'DD-08',
    description: 'Paralegal attempting client record deletion',
    collectionPath: 'chambers/default/clients/client-1',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
    payloadSummary: { role: 'paralegal_staff' },
  },
  {
    id: 'DD-09',
    description: 'Associate lawyer modifying terminal paid invoice',
    collectionPath: 'chambers/default/invoices/inv-paid',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payloadSummary: { existingStatus: 'paid', nextTotal: 50000 },
  },
  {
    id: 'DD-10',
    description: 'Associate lawyer reading another user private PII profile',
    collectionPath: 'users/other-uid/private/profile',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    payloadSummary: { requesterUid: 'assoc-uid', targetUid: 'other-uid' },
  },
  {
    id: 'DD-11',
    description: 'Client-forged createdAt timestamp not matching request.time',
    collectionPath: 'chambers/default/clients/client-ts',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payloadSummary: { createdAt: '2020-01-01T00:00:00Z' },
  },
  {
    id: 'DD-12',
    description: 'Admin attempting to delete immutable audit log entry',
    collectionPath: 'chambers/default/auditLogs/log-1',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
    payloadSummary: { role: 'advocate_admin' },
  },
];
