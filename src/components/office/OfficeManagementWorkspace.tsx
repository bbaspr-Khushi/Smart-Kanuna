import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Briefcase,
  Calendar,
  CheckSquare,
  FileText,
  FolderLock,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Receipt,
  RefreshCw,
  Users,
  X,
} from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { WhiteLabelBrandConfig } from '../../config/whiteLabelConfig';
import { useAuthSession } from '../../context/AuthSessionContext';
import { db } from '../../firebase/firebaseApp';
import { useTranslation } from '../../i18n/LanguageContext';
import {
  generateUuid,
  listSyncQueue,
  OfflineSyncQueueItem,
} from '../../storage/offlineDb';
import {
  checkStorageHealth,
  listActivities,
  listAuditLogs,
  listCases,
  listClients,
  listConflicts,
  listDocumentsMeta,
  listHearings,
  listInvoices,
  listPayments,
  listTasks,
  recordPaymentLocal,
  saveCaseLocal,
  saveClientLocal,
  saveDocumentLocal,
  saveHearingLocal,
  saveInvoiceLocal,
  saveTaskLocal,
  softDeleteEntityLocal,
} from '../../storage/officeDb';
import {
  ActivityRecord,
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
import { ThemeMode } from '../../utils/themeUtils';
import { ChamberAuthGate } from '../ChamberAuthGate';
import { LanguageToggle } from '../LanguageToggle';
import { ThemeToggle } from '../ThemeToggle';
import {
  BillingSection,
  DocumentVaultSection,
  ReportsSection,
  SyncAndGovernanceSection,
} from './OfficeOperationsModules';
import {
  CasesSection,
  ClientsSection,
  HearingsSection,
  OfficeOverviewSection,
  TasksSection,
} from './OfficePriorityModules';
import { VerificationSuitePanel } from './VerificationSuitePanel';

export type OfficeTab =
  | 'overview'
  | 'clients'
  | 'cases'
  | 'tasks'
  | 'hearings'
  | 'documents'
  | 'billing'
  | 'reports'
  | 'sync'
  | 'diagnostics';

interface OfficeManagementWorkspaceProps {
  brand: WhiteLabelBrandConfig;
  isOnline: boolean;
  isSyncing: boolean;
  themeMode: ThemeMode;
  initialTab?: OfficeTab;
  syncRefreshToken: number;
  onToggleTheme: () => void;
  onSyncNow: () => void;
  onReviewConflict: (conflict: ConflictRecord) => void;
  onOpenDocumentTool: () => void;
  onBackToPortal: () => void;
  onDataMutated: () => Promise<void>;
}

const ROLE_LABELS: Record<ChamberRole, { en: string; ne: string }> = {
  advocate_admin: { en: 'Advocate Admin', ne: 'प्रमुख अधिवक्ता (Admin)' },
  associate_lawyer: { en: 'Associate Lawyer', ne: 'सहयोगी अधिवक्ता' },
  paralegal_staff: { en: 'Paralegal Staff', ne: 'प्यारालिगल सहायक' },
};

export const OfficeManagementWorkspace: React.FC<OfficeManagementWorkspaceProps> = ({
  brand,
  isOnline,
  isSyncing,
  themeMode,
  initialTab = 'overview',
  syncRefreshToken,
  onToggleTheme,
  onSyncNow,
  onReviewConflict,
  onOpenDocumentTool,
  onBackToPortal,
  onDataMutated,
}) => {
  const { language, pick } = useTranslation();
  const { session, lockWorkspace, signOutSession } = useAuthSession();

  const [activeTab, setActiveTab] = useState<OfficeTab>(initialTab);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [hearings, setHearings] = useState<HearingRecord[]>([]);
  const [documents, setDocuments] = useState<DocumentMetaRecord[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [activities, setActivities] = useState<ActivityRecord[]>([]);
  const [conflicts, setConflicts] = useState<ConflictRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [syncQueue, setSyncQueue] = useState<OfflineSyncQueueItem[]>([]);
  const [storageHealth, setStorageHealth] = useState<StorageHealthInfo | null>(null);

  const [members, setMembers] = useState<ChamberMemberProfile[]>([]);
  const [invites, setInvites] = useState<ChamberInviteRecord[]>([]);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const hydrateLocalOfficeData = useCallback(async () => {
    const [
      cls,
      cs,
      tks,
      hrs,
      docs,
      invs,
      pays,
      acts,
      confs,
      auds,
      queue,
      health,
    ] = await Promise.all([
      listClients(),
      listCases(),
      listTasks(),
      listHearings(),
      listDocumentsMeta(),
      listInvoices(),
      listPayments(),
      listActivities(),
      listConflicts(),
      listAuditLogs(),
      listSyncQueue(),
      checkStorageHealth(),
    ]);
    setClients(cls);
    setCases(cs);
    setTasks(tks);
    setHearings(hrs);
    setDocuments(docs);
    setInvoices(invs);
    setPayments(pays);
    setActivities(acts);
    setConflicts(confs);
    setAuditLogs(auds);
    setSyncQueue(queue);
    setStorageHealth(health);
  }, []);

  useEffect(() => {
    void hydrateLocalOfficeData();
  }, [hydrateLocalOfficeData, syncRefreshToken]);

  const loadChamberDirectory = useCallback(async () => {
    if (!isOnline || session?.role !== 'advocate_admin') return;
    try {
      const [memSnap, invSnap] = await Promise.all([
        getDocs(query(collection(db, 'chambers', 'default', 'members'), limit(50))),
        getDocs(query(collection(db, 'chambers', 'default', 'invites'), limit(50))),
      ]);
      setMembers(memSnap.docs.map((d) => d.data() as ChamberMemberProfile));
      setInvites(invSnap.docs.map((d) => d.data() as ChamberInviteRecord));
    } catch {
      // Ignore offline/network directory read errors cleanly
    }
  }, [isOnline, session?.role]);

  useEffect(() => {
    void loadChamberDirectory();
  }, [loadChamberDirectory]);

  const refreshAll = useCallback(async () => {
    await Promise.all([hydrateLocalOfficeData(), onDataMutated()]);
  }, [hydrateLocalOfficeData, onDataMutated]);

  const actorUid = session?.uid || 'local-chamber-user';
  const userRole: ChamberRole = session?.role || 'paralegal_staff';

  const pendingSyncCount = syncQueue.filter(
    (q) => q.status === 'pending' || q.status === 'failed'
  ).length;
  const pendingConflictsCount = conflicts.filter((c) => c.status === 'pending').length;

  const navItems: Array<{
    id: OfficeTab;
    labelEn: string;
    labelNe: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'overview', labelEn: 'Overview', labelNe: 'अवलोकन', icon: LayoutDashboard },
    { id: 'clients', labelEn: 'Clients', labelNe: 'सेवाग्राही', icon: Users, badge: clients.length },
    { id: 'cases', labelEn: 'Cases', labelNe: 'मुद्दाहरू', icon: Briefcase, badge: cases.length },
    { id: 'tasks', labelEn: 'Tasks & Deadlines', labelNe: 'कार्य र म्याद', icon: CheckSquare },
    { id: 'hearings', labelEn: 'Court Hearings', labelNe: 'पेशी तालिका', icon: Calendar },
    { id: 'documents', labelEn: 'Document Vault', labelNe: 'कागजात भोल्ट', icon: FolderLock },
    { id: 'billing', labelEn: 'Billing & Fees', labelNe: 'बिल र शुल्क', icon: Receipt },
    { id: 'reports', labelEn: 'Reports', labelNe: 'प्रतिवेदन', icon: BarChart3 },
    {
      id: 'sync',
      labelEn: 'Sync & Governance',
      labelNe: 'सिंक र सुरक्षा',
      icon: RefreshCw,
      badge: pendingConflictsCount > 0 ? pendingConflictsCount : undefined,
    },
    { id: 'diagnostics', labelEn: 'Diagnostics & Tests', labelNe: 'परीक्षण सुइट', icon: Activity },
  ];

  const activeNavMeta = navItems.find((n) => n.id === activeTab) ?? navItems[0];

  const handleSaveClient = async (
    data: Omit<
      ClientRecord,
      'id' | 'chamberId' | 'version' | 'serverRevision' | 'syncStatus' | 'createdAt' | 'updatedAt'
    > & { id?: string }
  ) => {
    await saveClientLocal(data);
    await refreshAll();
  };

  const handleDeleteClient = async (id: string) => {
    await softDeleteEntityLocal('client', id, actorUid);
    await refreshAll();
  };

  const handleSaveCase = async (
    data: Omit<
      CaseRecord,
      'id' | 'chamberId' | 'version' | 'serverRevision' | 'syncStatus' | 'createdAt' | 'updatedAt'
    > & { id?: string }
  ) => {
    await saveCaseLocal(data);
    await refreshAll();
  };

  const handleDeleteCase = async (id: string) => {
    await softDeleteEntityLocal('case', id, actorUid);
    await refreshAll();
  };

  const handleSaveTask = async (
    data: Omit<
      TaskRecord,
      'id' | 'chamberId' | 'version' | 'serverRevision' | 'syncStatus' | 'createdAt' | 'updatedAt'
    > & { id?: string }
  ) => {
    await saveTaskLocal(data);
    await refreshAll();
  };

  const handleSaveHearing = async (
    data: Omit<
      HearingRecord,
      'id' | 'chamberId' | 'version' | 'serverRevision' | 'syncStatus' | 'createdAt' | 'updatedAt'
    > & { id?: string }
  ) => {
    await saveHearingLocal(data);
    await refreshAll();
  };

  const handleSaveDocument = async (params: {
    title: string;
    category?: string;
    caseId?: string;
    clientId?: string;
    file?: File;
    createdByUid: string;
  }) => {
    await saveDocumentLocal(params);
    await refreshAll();
  };

  const handleCreateInvoice = async (params: {
    invoiceNo: string;
    clientId: string;
    caseId?: string;
    description: string;
    amount: number;
    dueDate?: string;
    createdByUid: string;
  }) => {
    const subtotal = params.amount;
    await saveInvoiceLocal({
      invoiceNo: params.invoiceNo,
      clientId: params.clientId,
      caseId: params.caseId,
      lineItems: [
        {
          description: params.description,
          quantity: 1,
          unitPrice: params.amount,
          amount: params.amount,
        },
      ],
      subtotal,
      taxAmount: 0,
      totalAmount: subtotal,
      paidAmount: 0,
      status: 'issued',
      dueDate: params.dueDate,
      createdByUid: params.createdByUid,
    });
    await refreshAll();
  };

  const handleRecordPayment = async (params: {
    invoiceId: string;
    clientId: string;
    caseId?: string;
    amount: number;
    method: PaymentMethod;
    referenceNo?: string;
    receivedByUid: string;
  }) => {
    await recordPaymentLocal({
      ...params,
      paidAt: new Date().toISOString(),
    });
    await refreshAll();
  };

  const handleInviteMember = async (
    email: string,
    displayName: string,
    role: ChamberRole
  ) => {
    const inviteId = generateUuid();
    await setDoc(doc(db, 'chambers', 'default', 'invites', inviteId), {
      id: inviteId,
      email,
      displayName,
      role,
      status: 'pending',
      createdByUid: actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await loadChamberDirectory();
  };

  return (
    <ChamberAuthGate isOnline={isOnline} onBackToPortal={onBackToPortal}>
      <div className="min-h-screen bg-[#FBF9F5] dark:bg-[#0E1116] text-[#1C1917] dark:text-[#F5F3EE] flex">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-[248px] shrink-0 flex-col border-r border-[#E5DEC9] dark:border-[#2B3340] bg-[#FFFFFF] dark:bg-[#161B22]">
          <div className="p-4 border-b border-[#EFE9DC] dark:border-[#2B3340]">
            <p className="text-[11px] font-mono uppercase tracking-[0.08em] text-[#78716C] dark:text-[#8B949E]">
              Smart Kanuna
            </p>
            <h2 className="font-editorial text-lg font-semibold truncate mt-0.5">
              {pick(brand.firmNameNe, brand.firmNameEn)}
            </h2>
            {session && (
              <div className="mt-2 text-[11px] text-[#57534E] dark:text-[#B4BCC8]">
                <div className="font-semibold text-[#1C1917] dark:text-[#F5F3EE] truncate">
                  {session.displayName}
                </div>
                <div className="font-mono text-[10px]">
                  {language === 'ne'
                    ? ROLE_LABELS[session.role].ne
                    : ROLE_LABELS[session.role].en}
                </div>
              </div>
            )}
          </div>

          <nav className="flex-1 p-2.5 space-y-1 overflow-y-auto" aria-label="Office Management Navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[40px] px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'font-semibold'
                      : 'text-[#57534E] dark:text-[#B4BCC8] hover:bg-[#FBF9F5] dark:hover:bg-[#1C222B]'
                  }`}
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--brand-tint)',
                          color: 'var(--brand-accent-text)',
                        }
                      : undefined
                  }
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {language === 'ne' ? item.labelNe : item.labelEn}
                    </span>
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="font-mono tabular-nums text-[11px] opacity-80">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="p-3 border-t border-[#EFE9DC] dark:border-[#2B3340] space-y-1.5">
            <button
              type="button"
              onClick={onOpenDocumentTool}
              className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-xs font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {language === 'ne' ? 'कागजात मस्यौदा उपकरण' : 'Document Drafting Tool'}
              </span>
            </button>
            <button
              type="button"
              onClick={onBackToPortal}
              className="w-full min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium text-[#57534E] dark:text-[#B4BCC8] hover:bg-[#F2EDE4] dark:hover:bg-[#1C222B] inline-flex items-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{language === 'ne' ? 'सार्वजनिक पोर्टल' : 'Chamber Portal'}</span>
            </button>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-black/50"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <div className="relative w-72 max-w-[85vw] bg-white dark:bg-[#161B22] h-full flex flex-col border-r border-[#E5DEC9] dark:border-[#2B3340] p-4 z-10">
              <div className="flex items-center justify-between pb-3 border-b border-[#EFE9DC] dark:border-[#2B3340]">
                <span className="font-editorial font-semibold">Smart Kanuna</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation"
                  className="p-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <nav className="flex-1 py-3 space-y-1 overflow-y-auto">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full min-h-[40px] px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between gap-2 ${
                        active ? 'font-semibold bg-[#F2EDE4] dark:bg-[#1C222B]' : ''
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <Icon className="w-4 h-4" />
                        <span>{language === 'ne' ? item.labelNe : item.labelEn}</span>
                      </span>
                      {typeof item.badge === 'number' && item.badge > 0 && (
                        <span className="font-mono">{item.badge}</span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
        )}

        {/* Main Content */}
        <div className="flex-1 flex flex-col min-w-0">
          <header className="sticky top-0 z-20 h-14 bg-[#FBF9F5]/95 dark:bg-[#0E1116]/95 backdrop-blur-md border-b border-[#E5DEC9] dark:border-[#2B3340] px-4 sm:px-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open menu"
                className="lg:hidden min-h-[38px] min-w-[38px] rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] flex items-center justify-center cursor-pointer"
              >
                <Menu className="w-4 h-4" aria-hidden="true" />
              </button>
              <div className="text-xs sm:text-sm font-semibold truncate">
                <span className="text-[#78716C] dark:text-[#8B949E] font-normal hidden sm:inline">
                  {language === 'ne' ? 'कार्यालय व्यवस्थापन / ' : 'Office Management / '}
                </span>
                <span>
                  {language === 'ne' ? activeNavMeta.labelNe : activeNavMeta.labelEn}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <LanguageToggle compact />
              <ThemeToggle themeMode={themeMode} onToggle={onToggleTheme} />
              <button
                type="button"
                onClick={lockWorkspace}
                title={language === 'ne' ? 'टर्मिनल लक गर्नुहोस्' : 'Lock Terminal (PIN)'}
                className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden md:inline">
                  {language === 'ne' ? 'लक' : 'Lock'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => void signOutSession()}
                title={language === 'ne' ? 'साइन आउट' : 'Sign Out'}
                className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#FCA5A5] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2B1416] text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden md:inline">
                  {language === 'ne' ? 'बाहिर' : 'Sign Out'}
                </span>
              </button>
            </div>
          </header>

          <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6">
            {activeTab === 'overview' && (
              <OfficeOverviewSection
                clients={clients}
                cases={cases}
                tasks={tasks}
                hearings={hearings}
                invoices={invoices}
                documents={documents}
                activities={activities}
                storageHealth={storageHealth}
                pendingSyncCount={pendingSyncCount}
                conflictCount={pendingConflictsCount}
                onNavigate={(tab) => setActiveTab(tab)}
              />
            )}

            {activeTab === 'clients' && (
              <ClientsSection
                clients={clients}
                userRole={userRole}
                actorUid={actorUid}
                onSaveClient={handleSaveClient}
                onDeleteClient={handleDeleteClient}
              />
            )}

            {activeTab === 'cases' && (
              <CasesSection
                cases={cases}
                clients={clients}
                userRole={userRole}
                actorUid={actorUid}
                onSaveCase={handleSaveCase}
                onDeleteCase={handleDeleteCase}
              />
            )}

            {activeTab === 'tasks' && (
              <TasksSection
                tasks={tasks}
                cases={cases}
                actorUid={actorUid}
                onSaveTask={handleSaveTask}
              />
            )}

            {activeTab === 'hearings' && (
              <HearingsSection
                hearings={hearings}
                cases={cases}
                actorUid={actorUid}
                onSaveHearing={handleSaveHearing}
              />
            )}

            {activeTab === 'documents' && (
              <DocumentVaultSection
                documents={documents}
                cases={cases}
                clients={clients}
                actorUid={actorUid}
                onSaveDocument={handleSaveDocument}
              />
            )}

            {activeTab === 'billing' && (
              <BillingSection
                invoices={invoices}
                payments={payments}
                clients={clients}
                cases={cases}
                userRole={userRole}
                actorUid={actorUid}
                onCreateInvoice={handleCreateInvoice}
                onRecordPayment={handleRecordPayment}
              />
            )}

            {activeTab === 'reports' && (
              <ReportsSection
                clients={clients}
                cases={cases}
                hearings={hearings}
                tasks={tasks}
                invoices={invoices}
              />
            )}

            {activeTab === 'sync' && (
              <SyncAndGovernanceSection
                syncQueue={syncQueue}
                conflicts={conflicts}
                auditLogs={auditLogs}
                members={members}
                invites={invites}
                storageHealth={storageHealth}
                userRole={userRole}
                actorUid={actorUid}
                isOnline={isOnline}
                isSyncing={isSyncing}
                onSyncNow={onSyncNow}
                onReviewConflict={onReviewConflict}
                onInviteMember={handleInviteMember}
                onRefreshData={refreshAll}
              />
            )}

            {activeTab === 'diagnostics' && (
              <VerificationSuitePanel
                actorUid={actorUid}
                isOnline={isOnline}
                onRefreshWorkspace={refreshAll}
              />
            )}
          </main>
        </div>
      </div>
    </ChamberAuthGate>
  );
};
