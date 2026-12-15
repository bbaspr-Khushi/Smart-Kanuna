import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileCheck2,
  FileText,
  GitMerge,
  HardDrive,
  Printer,
  RefreshCw,
  Shield,
  Upload,
  UserPlus,
} from 'lucide-react';
import { useTranslation } from '../../i18n/LanguageContext';
import { OfflineSyncQueueItem } from '../../storage/offlineDb';
import {
  exportChamberBackup,
  getDocumentBlob,
  importChamberBackup,
  verifyDocumentBlobIntegrity,
} from '../../storage/officeDb';
import {
  AuditLogRecord,
  CaseRecord,
  ChamberInviteRecord,
  ChamberMemberProfile,
  ChamberRole,
  ClientRecord,
  ConflictRecord,
  DocumentMetaRecord,
  HearingRecord,
  InvoiceRecord,
  PaymentMethod,
  PaymentRecord,
  StorageHealthInfo,
  TaskRecord,
} from '../../types/office';

// ---------------------------------------------------------------------------
// Document Vault (Priority 2: SHA-256 integrity, IndexedDB Blob, zero public cache)
// ---------------------------------------------------------------------------
export const DocumentVaultSection: React.FC<{
  documents: DocumentMetaRecord[];
  cases: CaseRecord[];
  clients: ClientRecord[];
  actorUid: string;
  onSaveDocument: (params: {
    title: string;
    category?: string;
    caseId?: string;
    clientId?: string;
    file?: File;
    createdByUid: string;
  }) => Promise<void>;
}> = ({ documents, cases, clients, actorUid, onSaveDocument }) => {
  const { language } = useTranslation();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Pleading / Petition');
  const [caseId, setCaseId] = useState('');
  const [clientId, setClientId] = useState('');
  const [file, setFile] = useState<File | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [verifyNotice, setVerifyNotice] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setError(null);
    try {
      await onSaveDocument({
        title: title.trim(),
        category,
        caseId: caseId || undefined,
        clientId: clientId || undefined,
        file,
        createdByUid: actorUid,
      });
      setTitle('');
      setFile(undefined);
      if (fileRef.current) fileRef.current.value = '';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Document storage failed.');
    }
  };

  const handleVerifyAndDownload = async (docMeta: DocumentMetaRecord) => {
    const ok = await verifyDocumentBlobIntegrity(docMeta.id);
    if (!ok) {
      setVerifyNotice(
        language === 'ne'
          ? `${docMeta.fileName}: स्थानीय फाइल भेटिएन वा SHA-256 मेल खाएन (Metadata-only)।`
          : `${docMeta.fileName}: Local binary absent or SHA-256 verification failed.`
      );
      return;
    }
    const blobRec = await getDocumentBlob(docMeta.id);
    if (!blobRec) return;
    setVerifyNotice(
      language === 'ne'
        ? `SHA-256 प्रमाणित: ${docMeta.fileName} (${docMeta.sha256.slice(0, 12)}...)`
        : `SHA-256 Verified: ${docMeta.fileName} (${docMeta.sha256.slice(0, 12)}...)`
    );
    const url = URL.createObjectURL(blobRec.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = docMeta.fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => void handleUpload(e)}
        className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] p-5 space-y-3 text-xs"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-sm">
            {language === 'ne'
              ? 'गोपनीय कागजात भोल्ट (SHA-256 सुरक्षित)'
              : 'Confidential Document Vault (IndexedDB Blob + SHA-256)'}
          </h3>
          <span className="text-[11px] text-[#78716C]">
            {language === 'ne'
              ? 'सार्वजनिक क्यासमा कहिल्यै नराखिने'
              : 'Excluded from public Cache Storage'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block font-medium mb-1">
              {language === 'ne' ? 'कागजात शीर्षक *' : 'Document Title *'}
            </label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[38px] px-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116]"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">
              {language === 'ne' ? 'ग्राहक / मुद्दा' : 'Client / Case'}
            </label>
            <select
              value={caseId}
              onChange={(e) => {
                const cId = e.target.value;
                setCaseId(cId);
                const found = cases.find((c) => c.id === cId);
                if (found) setClientId(found.clientId);
              }}
              className="w-full min-h-[38px] px-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116]"
            >
              <option value="">{language === 'ne' ? '— मुद्दा छान्नुहोस् —' : '— Select Case —'}</option>
              {cases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.caseNumber}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">
              {language === 'ne' ? 'वर्ग' : 'Category'}
            </label>
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full min-h-[38px] px-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116]"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">
              {language === 'ne' ? 'फाइल (PDF, DOCX, Image <= 25MB)' : 'Attach File (Max 25MB)'}
            </label>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.txt,.doc,.docx,.jpg,.jpeg,.png,.webp"
              onChange={(e) => setFile(e.target.files?.[0])}
              className="w-full text-[11px]"
            />
          </div>
        </div>

        {error && <p className="text-[#991B1B] dark:text-[#FCA5A5] font-medium">{error}</p>}

        <div className="flex justify-end">
          <button
            type="submit"
            className="min-h-[38px] px-4 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: 'var(--brand-primary)',
              color: 'var(--brand-on-primary)',
            }}
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{language === 'ne' ? 'भोल्टमा सुरक्षित गर्नुहोस्' : 'Store in Vault'}</span>
          </button>
        </div>
      </form>

      {verifyNotice && (
        <div className="rounded-lg border border-[#BBF7D0] dark:border-[#1E4D33] bg-[#F0FDF4] dark:bg-[#132A1F] px-3.5 py-2 text-xs text-[#166534] dark:text-[#6EE7B7]">
          {verifyNotice}
        </div>
      )}

      <div className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] overflow-x-auto">
        {documents.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#78716C]">
            {language === 'ne'
              ? 'भोल्टमा कुनै कागजात छैन।'
              : 'No legal documents stored yet.'}
          </div>
        ) : (
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#EFE9DC] dark:border-[#2B3340] text-[#57534E] dark:text-[#B4BCC8]">
                <th className="py-3 px-4 font-semibold">{language === 'ne' ? 'कागजात' : 'Document'}</th>
                <th className="py-3 px-4 font-semibold">SHA-256</th>
                <th className="py-3 px-4 font-semibold">{language === 'ne' ? 'आकार / स्थिति' : 'Size & Status'}</th>
                <th className="py-3 px-4 font-semibold text-right">{language === 'ne' ? 'प्रमाणीकरण' : 'Verify'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE9DC] dark:divide-[#2B3340]">
              {documents.map((d) => {
                const cl = clients.find((c) => c.id === d.clientId);
                return (
                  <tr key={d.id}>
                    <td className="py-3 px-4">
                      <div className="font-semibold flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{d.title}</span>
                      </div>
                      <div className="text-[11px] text-[#78716C]">
                        {d.fileName} {cl ? `· ${cl.fullName}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px]">
                      {d.sha256.slice(0, 16)}…
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums">
                      {(d.byteSize / 1024).toFixed(1)} KB · {d.syncStatus}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => void handleVerifyAndDownload(d)}
                        className="min-h-[32px] px-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <FileCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{language === 'ne' ? 'जाँच र डाउनलोड' : 'Verify & Open'}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Billing & Payments (Priority 2)
// ---------------------------------------------------------------------------
export const BillingSection: React.FC<{
  invoices: InvoiceRecord[];
  payments: PaymentRecord[];
  clients: ClientRecord[];
  cases: CaseRecord[];
  userRole: ChamberRole;
  actorUid: string;
  onCreateInvoice: (params: {
    invoiceNo: string;
    clientId: string;
    caseId?: string;
    description: string;
    amount: number;
    dueDate?: string;
    createdByUid: string;
  }) => Promise<void>;
  onRecordPayment: (params: {
    invoiceId: string;
    clientId: string;
    caseId?: string;
    amount: number;
    method: PaymentMethod;
    referenceNo?: string;
    receivedByUid: string;
  }) => Promise<void>;
}> = ({
  invoices,
  payments,
  clients,
  cases,
  userRole,
  actorUid,
  onCreateInvoice,
  onRecordPayment,
}) => {
  const { language } = useTranslation();
  const [clientId, setClientId] = useState(clients[0]?.id ?? '');
  const [caseId, setCaseId] = useState('');
  const [description, setDescription] = useState('Legal Retainer & Appearance Fee');
  const [amount, setAmount] = useState('15000');
  const [payInvoiceId, setPayInvoiceId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('bank_transfer');

  const canRecordPayment =
    userRole === 'advocate_admin' || userRole === 'associate_lawyer';

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    const cid = clientId || clients[0]?.id;
    const amt = Number(amount);
    if (!cid || !Number.isFinite(amt) || amt <= 0) return;
    await onCreateInvoice({
      invoiceNo: `INV-${new Date().getFullYear()}-${String(invoices.length + 1).padStart(3, '0')}`,
      clientId: cid,
      caseId: caseId || undefined,
      description: description.trim() || 'Legal Services',
      amount: amt,
      createdByUid: actorUid,
    });
  };

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    const inv = invoices.find((i) => i.id === payInvoiceId);
    const amt = Number(payAmount);
    if (!inv || !Number.isFinite(amt) || amt <= 0) return;
    await onRecordPayment({
      invoiceId: inv.id,
      clientId: inv.clientId,
      caseId: inv.caseId,
      amount: amt,
      method: payMethod,
      receivedByUid: actorUid,
    });
    setPayInvoiceId('');
    setPayAmount('');
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form
          onSubmit={(e) => void handleCreateInvoice(e)}
          className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] p-5 space-y-3 text-xs"
        >
          <h3 className="font-semibold text-sm">
            {language === 'ne' ? 'नयाँ बिल (Invoice) सिर्जना' : 'Create Fee Invoice'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              required
              value={clientId || clients[0]?.id || ''}
              onChange={(e) => setClientId(e.target.value)}
              className="min-h-[38px] px-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116]"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullNameNe || c.fullName}
                </option>
              ))}
            </select>
            <select
              value={caseId}
              onChange={(e) => setCaseId(e.target.value)}
              className="min-h-[38px] px-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116]"
            >
              <option value="">{language === 'ne' ? '— सामान्य —' : '— Optional Case —'}</option>
              {cases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.caseNumber}
                </option>
              ))}
            </select>
            <input
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Fee item description"
              className="min-h-[38px] px-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116]"
            />
            <input
              required
              type="number"
              min="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Amount (NPR)"
              className="min-h-[38px] px-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] font-mono"
            />
          </div>
          <button
            type="submit"
            disabled={clients.length === 0}
            className="min-h-[38px] px-4 rounded-lg font-semibold cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: 'var(--brand-primary)',
              color: 'var(--brand-on-primary)',
            }}
          >
            {language === 'ne' ? 'बिल जारी गर्नुहोस्' : 'Save Invoice'}
          </button>
        </form>

        <form
          onSubmit={(e) => void handlePay(e)}
          className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] p-5 space-y-3 text-xs"
        >
          <h3 className="font-semibold text-sm">
            {language === 'ne' ? 'भुक्तानी अभिलेख (Payment)' : 'Record Fee Payment'}
          </h3>
          {!canRecordPayment && (
            <p className="text-[#B45309] dark:text-[#FCD34D]">
              {language === 'ne'
                ? 'भुक्तानी अभिलेख Advocate Admin वा Associate Lawyer ले मात्र थप्न सक्छन्।'
                : 'Only Advocate Admin or Associate Lawyer can post payment receipts.'}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              required
              value={payInvoiceId}
              onChange={(e) => setPayInvoiceId(e.target.value)}
              className="min-h-[38px] px-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116]"
            >
              <option value="">{language === 'ne' ? 'बिल छान्नुहोस्' : 'Select Invoice'}</option>
              {invoices
                .filter((i) => i.status !== 'paid' && i.status !== 'void')
                .map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.invoiceNo} (Due {i.totalAmount - i.paidAmount})
                  </option>
                ))}
            </select>
            <input
              required
              type="number"
              min="1"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              placeholder="Amount NPR"
              className="min-h-[38px] px-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] font-mono"
            />
            <select
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
              className="min-h-[38px] px-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116]"
            >
              <option value="bank_transfer">bank_transfer</option>
              <option value="cash">cash</option>
              <option value="cheque">cheque</option>
              <option value="digital_wallet">digital_wallet</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={!canRecordPayment || !payInvoiceId}
            className="min-h-[38px] px-4 rounded-lg font-semibold border border-[#D8CFBE] dark:border-[#2B3340] cursor-pointer disabled:opacity-50"
          >
            {language === 'ne' ? 'भुक्तानी दर्ता गर्नुहोस्' : 'Post Payment'}
          </button>
        </form>
      </div>

      <div className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-[#EFE9DC] dark:border-[#2B3340] text-[#57534E] dark:text-[#B4BCC8]">
              <th className="py-3 px-4 font-semibold">{language === 'ne' ? 'बिल नं.' : 'Invoice'}</th>
              <th className="py-3 px-4 font-semibold">{language === 'ne' ? 'ग्राहक' : 'Client'}</th>
              <th className="py-3 px-4 font-semibold text-right">{language === 'ne' ? 'कुल (NPR)' : 'Total'}</th>
              <th className="py-3 px-4 font-semibold text-right">{language === 'ne' ? 'भुक्तानी' : 'Paid'}</th>
              <th className="py-3 px-4 font-semibold">{language === 'ne' ? 'अवस्था' : 'Status'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE9DC] dark:divide-[#2B3340]">
            {invoices.map((inv) => {
              const cl = clients.find((c) => c.id === inv.clientId);
              return (
                <tr key={inv.id}>
                  <td className="py-3 px-4 font-mono font-semibold">{inv.invoiceNo}</td>
                  <td className="py-3 px-4">{cl?.fullName || inv.clientId}</td>
                  <td className="py-3 px-4 font-mono tabular-nums text-right">
                    {inv.totalAmount.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-right">
                    {inv.paidAmount.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 font-mono">
                    {inv.status} · {inv.syncStatus}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {payments.length > 0 && (
        <div className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] p-4 text-xs">
          <h4 className="font-semibold mb-2">
            {language === 'ne' ? 'प्राप्त भुक्तानी इतिहास' : 'Recent Payments'}
          </h4>
          <div className="space-y-1.5 font-mono tabular-nums">
            {payments.slice(0, 8).map((p) => (
              <div key={p.id} className="flex justify-between">
                <span>
                  {p.paidAt.slice(0, 10)} · {p.method}
                </span>
                <span>NPR {p.amount.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Sync Queue, Conflicts, Team RBAC, Backup/Restore & Reports
// ---------------------------------------------------------------------------
export const SyncAndGovernanceSection: React.FC<{
  syncQueue: OfflineSyncQueueItem[];
  conflicts: ConflictRecord[];
  auditLogs: AuditLogRecord[];
  members: ChamberMemberProfile[];
  invites: ChamberInviteRecord[];
  storageHealth: StorageHealthInfo | null;
  userRole: ChamberRole;
  actorUid: string;
  isOnline: boolean;
  isSyncing: boolean;
  onSyncNow: () => void;
  onReviewConflict: (conflict: ConflictRecord) => void;
  onInviteMember: (email: string, displayName: string, role: ChamberRole) => Promise<void>;
  onRefreshData: () => Promise<void>;
}> = ({
  syncQueue,
  conflicts,
  auditLogs,
  members,
  invites,
  storageHealth,
  userRole,
  actorUid,
  isOnline,
  isSyncing,
  onSyncNow,
  onReviewConflict,
  onInviteMember,
  onRefreshData,
}) => {
  const { language } = useTranslation();
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<ChamberRole>('associate_lawyer');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const restoreInputRef = useRef<HTMLInputElement>(null);

  const pendingConflicts = conflicts.filter((c) => c.status === 'pending');

  const handleExportBackup = async () => {
    const bundle = await exportChamberBackup(actorUid);
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `smart-kanuna-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg(
      language === 'ne'
        ? `SHA-256 चेकसम सहित ब्याकअप निर्यात भयो (${bundle.checksumSha256.slice(0, 10)}...)।`
        : `Verified backup exported (SHA-256: ${bundle.checksumSha256.slice(0, 12)}...).`
    );
    await onRefreshData();
  };

  const handleRestoreFile = async (file?: File) => {
    if (!file) return;
    const text = await file.text();
    const res = await importChamberBackup(text, actorUid);
    setStatusMsg(
      res.ok
        ? `Restored ${res.restoredCount} records cleanly after SHA-256 verification.`
        : res.error || 'Restore failed.'
    );
    await onRefreshData();
  };

  const handleRunInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim() || !inviteName.trim()) return;
    await onInviteMember(inviteEmail.trim().toLowerCase(), inviteName.trim(), inviteRole);
    setInviteEmail('');
    setInviteName('');
    setStatusMsg('Chamber member invitation saved.');
  };

  return (
    <div className="space-y-6 text-xs">
      {statusMsg && (
        <div className="rounded-lg border border-[#BBF7D0] dark:border-[#1E4D33] bg-[#F0FDF4] dark:bg-[#132A1F] p-3 text-[#166534] dark:text-[#6EE7B7]">
          {statusMsg}
        </div>
      )}

      {/* Pending Conflicts */}
      <div className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-sm flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
            <span>
              {language === 'ne'
                ? `अभिलेख द्वन्द्व (${pendingConflicts.length} बाँकी)`
                : `Sync Conflicts (${pendingConflicts.length} Pending)`}
            </span>
          </h3>
          <button
            type="button"
            disabled={!isOnline || isSyncing}
            onClick={onSyncNow}
            className="min-h-[34px] px-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{language === 'ne' ? 'अहिले सिंक' : 'Sync Now'}</span>
          </button>
        </div>

        {pendingConflicts.length === 0 ? (
          <p className="text-[#78716C]">
            {language === 'ne'
              ? 'कुनै द्वन्द्व प्रतीक्षारत छैन।'
              : 'No conflicting records waiting for review.'}
          </p>
        ) : (
          <div className="divide-y divide-[#EFE9DC] dark:divide-[#2B3340]">
            {pendingConflicts.map((c) => (
              <div key={c.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="font-semibold font-mono">
                    {c.entityType.toUpperCase()} · {c.entityId}
                  </div>
                  <div className="text-[11px] text-[#57534E] dark:text-[#B4BCC8]">
                    Conflicting fields: {c.conflictingFields.join(', ')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onReviewConflict(c)}
                  className="min-h-[34px] px-3 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--brand-primary)',
                    color: 'var(--brand-on-primary)',
                  }}
                >
                  <GitMerge className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{language === 'ne' ? 'समीक्षा गर्नुहोस्' : 'Review & Resolve'}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Sync Queue Table */}
      <div className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] p-5 space-y-3">
        <h3 className="font-semibold text-sm">
          {language === 'ne' ? 'IndexedDB सिंक लाम (Idempotent Queue)' : 'IndexedDB Sync Queue'}
        </h3>
        <div className="divide-y divide-[#EFE9DC] dark:divide-[#2B3340] max-h-64 overflow-y-auto">
          {syncQueue.slice(0, 25).map((q) => (
            <div key={q.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-medium">{q.title}</div>
                <div className="text-[11px] font-mono text-[#78716C]">
                  {q.operationType || q.type} · key {(q.idempotencyKey || q.id).slice(0, 8)} · retries {q.retryCount ?? 0}
                </div>
                {q.errorMessage && (
                  <div className="text-[11px] text-[#991B1B] dark:text-[#FCA5A5]">
                    {q.errorMessage}
                  </div>
                )}
              </div>
              <span className="font-mono font-semibold">{q.status}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Team RBAC & Backup / Storage Health */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] p-5 space-y-3">
          <h3 className="font-semibold text-sm flex items-center gap-2">
            <Shield className="w-4 h-4" aria-hidden="true" />
            <span>{language === 'ne' ? 'कार्यालय सदस्य र भूमिका (RBAC)' : 'Chamber Roles & Invites'}</span>
          </h3>
          {userRole === 'advocate_admin' ? (
            <form onSubmit={(e) => void handleRunInvite(e)} className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  required
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="Google email"
                  className="min-h-[36px] px-2.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116]"
                />
                <input
                  required
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="Full name"
                  className="min-h-[36px] px-2.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116]"
                />
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as ChamberRole)}
                  className="min-h-[36px] px-2.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116]"
                >
                  <option value="associate_lawyer">Associate Lawyer</option>
                  <option value="paralegal_staff">Paralegal Staff</option>
                  <option value="advocate_admin">Advocate Admin</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={!isOnline}
                className="min-h-[36px] px-3.5 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--brand-primary)',
                  color: 'var(--brand-on-primary)',
                }}
              >
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{language === 'ne' ? 'सदस्य आमन्त्रण पठाउनुहोस्' : 'Invite Member'}</span>
              </button>
            </form>
          ) : (
            <p className="text-[#78716C]">
              {language === 'ne'
                ? 'भूमिका व्यवस्थापन Advocate Admin का लागि मात्र उपलब्ध छ।'
                : 'Role management is restricted to Advocate Admin.'}
            </p>
          )}
          <div className="pt-2 space-y-1 font-mono text-[11px]">
            {members.map((m) => (
              <div key={m.uid} className="flex justify-between">
                <span>{m.displayName} ({m.email})</span>
                <span>{m.role}</span>
              </div>
            ))}
            {invites.map((inv) => (
              <div key={inv.id} className="flex justify-between opacity-75">
                <span>Invite: {inv.email}</span>
                <span>{inv.role} · {inv.status}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] p-5 space-y-3">
          <h3 className="font-semibold text-sm flex items-center gap-2">
            <HardDrive className="w-4 h-4" aria-hidden="true" />
            <span>{language === 'ne' ? 'ब्याकअप, पुनर्स्थापना र भण्डारण' : 'Backup, Restore & Storage Health'}</span>
          </h3>
          <div className="font-mono tabular-nums text-[11px] text-[#57534E] dark:text-[#B4BCC8]">
            IndexedDB Usage: {((storageHealth?.usageBytes ?? 0) / (1024 * 1024)).toFixed(2)} MB ({storageHealth?.percentUsed ?? 0}%) · Corrupt records: {storageHealth?.corruptedKeys.length ?? 0}
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleExportBackup()}
              className="min-h-[38px] px-3.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{language === 'ne' ? 'चेकसम ब्याकअप डाउनलोड' : 'Export Verified Backup'}</span>
            </button>
            {userRole === 'advocate_admin' && (
              <>
                <input
                  ref={restoreInputRef}
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={(e) => void handleRestoreFile(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => restoreInputRef.current?.click()}
                  className="min-h-[38px] px-3.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{language === 'ne' ? 'ब्याकअप पुनर्स्थापना' : 'Restore Backup'}</span>
                </button>
              </>
            )}
          </div>

          <div className="pt-2 border-t border-[#EFE9DC] dark:border-[#2B3340] max-h-40 overflow-y-auto space-y-1">
            {auditLogs.slice(0, 8).map((log) => (
              <div key={log.id} className="text-[11px] flex justify-between gap-2">
                <span className="truncate">{log.action}: {log.details}</span>
                <span className="font-mono text-[#78716C] shrink-0">
                  {log.createdAt.slice(0, 10)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const ReportsSection: React.FC<{
  clients: ClientRecord[];
  cases: CaseRecord[];
  hearings: HearingRecord[];
  tasks: TaskRecord[];
  invoices: InvoiceRecord[];
}> = ({ clients, cases, hearings, tasks, invoices }) => {
  const { language } = useTranslation();
  const totalBilled = invoices.reduce((s, i) => s + i.totalAmount, 0);
  const totalPaid = invoices.reduce((s, i) => s + i.paidAmount, 0);

  return (
    <div className="space-y-4 text-xs">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm">
          {language === 'ne'
            ? 'अफलाइन कार्यालय प्रतिवेदन (Local Reports)'
            : 'Offline Chamber Summary Report'}
        </h3>
        <button
          type="button"
          onClick={() => window.print()}
          className="min-h-[36px] px-3.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{language === 'ne' ? 'प्रिन्ट / PDF' : 'Print / Save PDF'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-mono tabular-nums">
        <div className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] p-4">
          <div className="text-[#78716C]">Matters & Clients</div>
          <div className="text-lg font-semibold mt-1">
            {clients.length} Clients · {cases.length} Cases
          </div>
          <div className="text-[11px] mt-1">
            Active: {cases.filter((c) => c.status !== 'closed').length} · Closed:{' '}
            {cases.filter((c) => c.status === 'closed').length}
          </div>
        </div>

        <div className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] p-4">
          <div className="text-[#78716C]">Hearings & Tasks</div>
          <div className="text-lg font-semibold mt-1">
            {hearings.length} Hearings · {tasks.length} Tasks
          </div>
          <div className="text-[11px] mt-1">
            Completed Tasks: {tasks.filter((t) => t.status === 'completed').length}
          </div>
        </div>

        <div className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] p-4">
          <div className="text-[#78716C]">Billing Ledger (NPR)</div>
          <div className="text-lg font-semibold mt-1">
            {totalPaid.toLocaleString()} / {totalBilled.toLocaleString()}
          </div>
          <div className="text-[11px] mt-1 flex items-center gap-1 text-[#166534] dark:text-[#6EE7B7]">
            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
            <span>Computed locally from IndexedDB</span>
          </div>
        </div>
      </div>
    </div>
  );
};
