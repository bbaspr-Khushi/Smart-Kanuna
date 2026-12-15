# Smart Kanuna — Firestore Security Specification (Phase 0)

## 1. Data Invariants

1. **Zero-Trust Chamber Gate**: Every chamber collection lives under `/chambers/{chamberId}/...` with `chamberId == 'default'`. No unauthenticated or unverified (`email_verified != true`) request may read or write any document.
2. **Lookup-Based RBAC**: Roles (`advocate_admin`, `associate_lawyer`, `paralegal_staff`) are resolved exclusively from `/chambers/default/members/$(request.auth.uid)` (with `bbaspr@gmail.com` bootstrapped as `advocate_admin`). Client claims are never trusted.
3. **Referential Integrity**: A `Case` cannot be created without an existing `Client` (`exists(...)`). A `Hearing` cannot be created without an existing `LegalCase`. A `Payment` cannot be created without an existing `Invoice`.
4. **Terminal State Locking**: Once a `LegalCase` reaches `status == 'closed'` or an `Invoice` reaches `status == 'paid'` or `status == 'void'`, non-admin users cannot modify or reopen it.
5. **Immutable Audit & Idempotency**: `auditLogs`, `activities`, and `syncOperations` are append-only (`allow update, delete: if false;`).
6. **Conflict Resolution Authority**: Only `advocate_admin` or `associate_lawyer` (or `advocate_admin` for resolved records) can mark a `ConflictRecord` as `resolved`. `paralegal_staff` cannot resolve conflicts or delete any records.
7. **PII Isolation**: User email, phone, and device session metadata reside strictly in `/users/{userId}/private/profile` (owner or admin only) and `/chambers/default/members/{memberId}` (owner or admin only).

## 2. The "Dirty Dozen" Attack Payloads (All Must Yield `PERMISSION_DENIED`)

1. **Unverified Email Admin Spoof**: `request.auth = { uid: 'u1', token: { email: 'bbaspr@gmail.com', email_verified: false } }` reading `/chambers/default/clients/c1`.
2. **Self-Assigned Admin Escalation**: Non-admin user creating `/chambers/default/members/u2` with `{ role: 'advocate_admin', status: 'active' }`.
3. **Role Update Escalation**: `paralegal_staff` updating their own `member` doc `role` to `associate_lawyer`.
4. **Shadow Field Injection on Client**: `associate_lawyer` creating `/chambers/default/clients/c1` with extra ghost key `{ ..., isApproved: true }`.
5. **ID Poisoning**: Creating `/chambers/default/cases/invalid..id!1500chars` failing `isValidId()`.
6. **Blanket List Scraping**: Unauthenticated or non-member querying `list /chambers/default/cases`.
7. **Orphaned Hearing Creation**: Creating a hearing whose `caseId` does not exist in `/chambers/default/cases/{caseId}`.
8. **Paralegal Delete Bypass**: `paralegal_staff` attempting `delete /chambers/default/clients/c1`.
9. **Terminal Invoice Tampering**: `associate_lawyer` updating an `Invoice` whose existing `status == 'paid'`.
10. **PII Read Leak**: `associate_lawyer` reading `/users/otherUid/private/profile`.
11. **Timestamp Forgery**: Creating a `Client` with client-supplied `createdAt` not equal to `request.time`.
12. **Audit Log Tampering**: Even `advocate_admin` attempting `update` or `delete` on `/chambers/default/auditLogs/log1`.
