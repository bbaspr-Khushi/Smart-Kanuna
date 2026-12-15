import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  Calendar,
  CheckSquare,
  Edit3,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { useTranslation } from '../../i18n/LanguageContext';
import {
  ActivityRecord,
  CaseRecord,
  CaseStatus,
  ChamberRole,
  ClientRecord,
  DocumentMetaRecord,
  HearingRecord,
  HearingStatus,
  InvoiceRecord,
  StorageHealthInfo,
  SyncEntityType,
  TaskPriority,
  TaskRecord,
  TaskStatus,
} from '../../types/office';

function SyncBadgeText({
  status,
  language,
}: {
  status: string;
  language: 'ne' | 'en';
}) {
  const map: Record<string, { ne: string; en: string; cls: string }> = {
    synced: {
      ne: 'सिंक भयो',
      en: 'Synced',
      cls: 'text-[#166534] dark:text-[#6EE7B7]',
    },
    'pending-sync': {
      ne: 'सिंक बाँकी',
      en: 'Pending Sync',
      cls: 'text-[#B45309] dark:text-[#FCD34D]',
    },
    'conflict-pending': {
      ne: 'द्वन्द्व समीक्षा',
      en: 'Conflict Pending',
      cls: 'text-[#991B1B] dark:text-[#FCA5A5]',
    },
    'sync-failed': {
      ne: 'सिंक असफल',
      en: 'Sync Failed',
      cls: 'text-[#991B1B] dark:text-[#FCA5A5]',
    },
  };
  const info = map[status] ?? map['pending-sync'];
  return <span className={`font-medium ${info.cls}`}>{language === 'ne' ? info.ne : info.en}</span>;
}

// ---------------------------------------------------------------------------
// 1. Overview Dashboard
// ---------------------------------------------------------------------------
export const OfficeOverviewSection: React.FC<{
  clients: ClientRecord[];
  cases: CaseRecord[];
  tasks: TaskRecord[];
  hearings: HearingRecord[];
  invoices: InvoiceRecord[];
  documents: DocumentMetaRecord[];
  activities: ActivityRecord[];
  storageHealth: StorageHealthInfo | null;
  pendingSyncCount: number;
  conflictCount: number;
  onNavigate: (tab: 'clients' | 'cases' | 'tasks' | 'hearings' | 'documents' | 'billing' | 'sync') => void;
}> = ({
  clients,
  cases,
  tasks,
  hearings,
  invoices,
  documents,
  activities,
  storageHealth,
  pendingSyncCount,
  conflictCount,
  onNavigate,
}) => {
  const { language } = useTranslation();
  const activeCases = cases.filter((c) => c.status !== 'closed');
  const openTasks = tasks.filter((t) => t.status !== 'completed');
  const today = new Date().toISOString().slice(0, 10);
  const upcomingHearings = hearings
    .filter((h) => h.status === 'scheduled' && h.hearingDate >= today)
    .slice(0, 5);
  const outstandingTotal = invoices
    .filter((i) => i.status !== 'void')
    .reduce((acc, inv) => acc + Math.max(0, inv.totalAmount - inv.paidAmount), 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('clients')}
          className="text-left rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] p-4 hover:border-[#8B1E24]/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#57534E] dark:text-[#B4BCC8]">
            <span>{language === 'ne' ? 'ग्राहकहरू' : 'Clients'}</span>
            <Users className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold">
            {clients.length}
          </div>
          <div className="mt-1 text-[11px] text-[#78716C] dark:text-[#8B949E]">
            {language === 'ne' ? 'अफलाइन तयार दर्ता' : 'IndexedDB primary'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('cases')}
          className="text-left rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] p-4 hover:border-[#8B1E24]/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#57534E] dark:text-[#B4BCC8]">
            <span>{language === 'ne' ? 'सक्रिय मुद्दाहरू' : 'Active Cases'}</span>
            <Briefcase className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold">
            {activeCases.length}
          </div>
          <div className="mt-1 text-[11px] text-[#78716C] dark:text-[#8B949E] font-mono tabular-nums">
            {cases.length} {language === 'ne' ? 'कुल अभिलेख' : 'total matters'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('hearings')}
          className="text-left rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] p-4 hover:border-[#8B1E24]/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#57534E] dark:text-[#B4BCC8]">
            <span>{language === 'ne' ? 'आगामी पेशी' : 'Upcoming Hearings'}</span>
            <Calendar className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold">
            {upcomingHearings.length}
          </div>
          <div className="mt-1 text-[11px] text-[#78716C] dark:text-[#8B949E] font-mono tabular-nums">
            {openTasks.length} {language === 'ne' ? 'बाँकी कार्य' : 'open tasks'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('billing')}
          className="text-left rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] p-4 hover:border-[#8B1E24]/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs text-[#57534E] dark:text-[#B4BCC8]">
            <span>{language === 'ne' ? 'बाँकी शुल्क (NPR)' : 'Receivables (NPR)'}</span>
            <CheckSquare className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-semibold">
            {outstandingTotal.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-[#78716C] dark:text-[#8B949E] font-mono tabular-nums">
            {documents.length} {language === 'ne' ? 'कागजात भोल्ट' : 'vault docs'}
          </div>
        </button>
      </div>

      {(pendingSyncCount > 0 || conflictCount > 0 || storageHealth?.nearQuota) && (
        <div className="rounded-xl border border-[#FDE68A] dark:border-[#92400E] bg-[#FFFBEB] dark:bg-[#451A03]/40 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#92400E] dark:text-[#FCD34D]">
          <div className="font-mono tabular-nums">
            {pendingSyncCount} {language === 'ne' ? 'सिंक प्रतीक्षारत' : 'pending sync'} ·{' '}
            {conflictCount} {language === 'ne' ? 'द्वन्द्व समीक्षा' : 'conflicts'} ·{' '}
            {language === 'ne' ? 'भण्डारण प्रयोग:' : 'Storage:'} {storageHealth?.percentUsed ?? 0}%
          </div>
          <button
            type="button"
            onClick={() => onNavigate('sync')}
            className="underline font-semibold cursor-pointer"
          >
            {language === 'ne' ? 'सिंक र द्वन्द्व खोल्नुहोस्' : 'Open Sync & Conflicts'}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] p-5">
          <div className="flex items-center justify-between pb-3 border-b border-[#EFE9DC] dark:border-[#2B3340]">
            <h3 className="font-semibold text-sm">
              {language === 'ne' ? 'आगामी पेशी तालिका' : 'Upcoming Court Hearings'}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('hearings')}
              className="text-xs font-medium underline cursor-pointer"
            >
              {language === 'ne' ? 'सबै हेर्नुहोस्' : 'View All'}
            </button>
          </div>
          {upcomingHearings.length === 0 ? (
            <p className="py-6 text-xs text-[#78716C] dark:text-[#8B949E]">
              {language === 'ne'
                ? 'कुनै आगामी पेशी दर्ता भएको छैन।'
                : 'No upcoming court hearings scheduled.'}
            </p>
          ) : (
            <div className="divide-y divide-[#EFE9DC] dark:divide-[#2B3340]">
              {upcomingHearings.map((h) => {
                const linkedCase = cases.find((c) => c.id === h.caseId);
                return (
                  <div key={h.id} className="py-3 flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold">
                        {linkedCase ? `${linkedCase.caseNumber} · ${linkedCase.title}` : h.purpose}
                      </div>
                      <div className="text-[11px] text-[#57534E] dark:text-[#B4BCC8] mt-0.5">
                        {h.courtName} {h.benchOrRoom ? `· ${h.benchOrRoom}` : ''} · {h.purpose}
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums text-xs shrink-0">
                      <div>{h.hearingDate}</div>
                      {h.hearingTime && (
                        <div className="text-[11px] text-[#78716C]">{h.hearingTime}</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] p-5">
          <div className="flex items-center justify-between pb-3 border-b border-[#EFE9DC] dark:border-[#2B3340]">
            <h3 className="font-semibold text-sm">
              {language === 'ne' ? 'ताजा कार्यालय गतिविधि' : 'Recent Chamber Activity'}
            </h3>
          </div>
          {activities.length === 0 ? (
            <p className="py-6 text-xs text-[#78716C] dark:text-[#8B949E]">
              {language === 'ne'
                ? 'गतिविधि इतिहास यहाँ देखिनेछ।'
                : 'Client registrations, case updates, and hearing logs appear here.'}
            </p>
          ) : (
            <div className="divide-y divide-[#EFE9DC] dark:divide-[#2B3340]">
              {activities.slice(0, 6).map((act) => (
                <div key={act.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                  <span className="text-[#1C1917] dark:text-[#F5F3EE]">{act.summary}</span>
                  <span className="font-mono tabular-nums text-[11px] text-[#78716C] shrink-0">
                    {new Date(act.occurredAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 2. Client Management
// ---------------------------------------------------------------------------
export const ClientsSection: React.FC<{
  clients: ClientRecord[];
  userRole: ChamberRole;
  actorUid: string;
  onSaveClient: (data: Omit<ClientRecord, 'id' | 'chamberId' | 'version' | 'serverRevision' | 'syncStatus' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  onDeleteClient: (id: string) => Promise<void>;
}> = ({ clients, userRole, actorUid, onSaveClient, onDeleteClient }) => {
  const { language } = useTranslation();
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [fullName, setFullName] = useState('');
  const [fullNameNe, setFullNameNe] = useState('');
  const [clientType, setClientType] = useState<'individual' | 'organization'>('individual');
  const [citizenshipNo, setCitizenshipNo] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.fullName.toLowerCase().includes(q) ||
        (c.fullNameNe || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.citizenshipNo || '').toLowerCase().includes(q)
    );
  }, [clients, search]);

  const startNew = () => {
    setEditingId(null);
    setFullName('');
    setFullNameNe('');
    setClientType('individual');
    setCitizenshipNo('');
    setPhone('');
    setEmail('');
    setAddress('');
    setNotes('');
    setShowForm(true);
  };

  const startEdit = (c: ClientRecord) => {
    setEditingId(c.id);
    setFullName(c.fullName);
    setFullNameNe(c.fullNameNe || '');
    setClientType(c.clientType);
    setCitizenshipNo(c.citizenshipNo || '');
    setPhone(c.phone || '');
    setEmail(c.email || '');
    setAddress(c.address || '');
    setNotes(c.notes || '');
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    setSaving(true);
    try {
      await onSaveClient({
        id: editingId || undefined,
        fullName: fullName.trim(),
        fullNameNe: fullNameNe.trim() || undefined,
        clientType,
        citizenshipNo: citizenshipNo.trim() || undefined,
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        address: address.trim() || undefined,
        notes: notes.trim() || undefined,
        createdByUid: actorUid,
      });
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#78716C]" aria-hidden="true" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={language === 'ne' ? 'ग्राहक खोज्नुहोस्...' : 'Search clients...'}
            className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] text-xs"
          />
        </div>
        <button
          type="button"
          onClick={startNew}
          className="min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          style={{
            backgroundColor: 'var(--brand-primary)',
            color: 'var(--brand-on-primary)',
          }}
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{language === 'ne' ? 'नयाँ ग्राहक दर्ता' : 'Register Client'}</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] p-5 space-y-4"
        >
          <h3 className="font-semibold text-sm">
            {editingId
              ? language === 'ne'
                ? 'ग्राहक विवरण अद्यावधिक'
                : 'Update Client Record'
              : language === 'ne'
              ? 'नयाँ ग्राहक दर्ता (अफलाइन सुरक्षित)'
              : 'Register Client (Offline-First)'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-medium mb-1">
                {language === 'ne' ? 'पूरा नाम (अंग्रेजी) *' : 'Full Name *'}
              </label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full min-h-[38px] px-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116]"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">
                {language === 'ne' ? 'पूरा नाम (नेपाली)' : 'Full Name (Nepali)'}
              </label>
              <input
                value={fullNameNe}
                onChange={(e) => setFullNameNe(e.target.value)}
                className="w-full min-h-[38px] px-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116]"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">
                {language === 'ne' ? 'प्रकार' : 'Client Type'}
              </label>
              <select
                value={clientType}
                onChange={(e) => setClientType(e.target.value as 'individual' | 'organization')}
                className="w-full min-h-[38px] px-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116]"
              >
                <option value="individual">{language === 'ne' ? 'व्यक्तिगत' : 'Individual'}</option>
                <option value="organization">{language === 'ne' ? 'संस्था / कम्पनी' : 'Organization'}</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">
                {language === 'ne' ? 'नागरिकता / दर्ता नं.' : 'Citizenship / Reg. No.'}
              </label>
              <input
                value={citizenshipNo}
                onChange={(e) => setCitizenshipNo(e.target.value)}
                className="w-full min-h-[38px] px-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116]"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">
                {language === 'ne' ? 'फोन नम्बर' : 'Phone'}
              </label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full min-h-[38px] px-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116]"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">
                {language === 'ne' ? 'ठेगाना' : 'Address'}
              </label>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full min-h-[38px] px-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-h-[38px] px-3.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] text-xs cursor-pointer"
            >
              {language === 'ne' ? 'रद्द' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[38px] px-4 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: 'var(--brand-primary)',
                color: 'var(--brand-on-primary)',
              }}
            >
              {saving
                ? language === 'ne'
                  ? 'सुरक्षित हुँदै...'
                  : 'Saving...'
                : language === 'ne'
                ? 'ग्राहक सुरक्षित गर्नुहोस्'
                : 'Save Client'}
            </button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#78716C] dark:text-[#8B949E]">
            {language === 'ne'
              ? 'कुनै ग्राहक अभिलेख छैन। "नयाँ ग्राहक दर्ता" थिच्नुहोस्।'
              : 'No clients registered yet. Register your first client offline or online.'}
          </div>
        ) : (
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#EFE9DC] dark:border-[#2B3340] text-[#57534E] dark:text-[#B4BCC8]">
                <th className="py-3 px-4 font-semibold">{language === 'ne' ? 'नाम' : 'Name'}</th>
                <th className="py-3 px-4 font-semibold">{language === 'ne' ? 'नागरिकता / नं.' : 'ID / Reg'}</th>
                <th className="py-3 px-4 font-semibold">{language === 'ne' ? 'सम्पर्क' : 'Contact'}</th>
                <th className="py-3 px-4 font-semibold">{language === 'ne' ? 'सिंक स्थिति' : 'Sync'}</th>
                <th className="py-3 px-4 font-semibold text-right">{language === 'ne' ? 'कार्य' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE9DC] dark:divide-[#2B3340]">
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-[#FBF9F5] dark:hover:bg-[#1C222B]">
                  <td className="py-3 px-4">
                    <div className="font-semibold">{c.fullNameNe || c.fullName}</div>
                    {c.fullNameNe && (
                      <div className="text-[11px] text-[#78716C]">{c.fullName}</div>
                    )}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums">
                    {c.citizenshipNo || '—'}
                  </td>
                  <td className="py-3 px-4">
                    <div>{c.phone || '—'}</div>
                    <div className="text-[11px] text-[#78716C]">{c.address || ''}</div>
                  </td>
                  <td className="py-3 px-4">
                    <SyncBadgeText status={c.syncStatus} language={language} />
                    <span className="ml-1.5 font-mono text-[11px] text-[#78716C]">
                      v{c.version}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => startEdit(c)}
                      className="p-1.5 rounded hover:bg-[#F2EDE4] dark:hover:bg-[#2B3340] cursor-pointer"
                      aria-label="Edit client"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    {userRole === 'advocate_admin' && (
                      <button
                        type="button"
                        onClick={() => void onDeleteClient(c.id)}
                        className="p-1.5 rounded text-[#991B1B] dark:text-[#FCA5A5] hover:bg-[#FEF2F2] dark:hover:bg-[#450A0A] ml-1 cursor-pointer"
                        aria-label="Delete client"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 3. Case Management
// ---------------------------------------------------------------------------
export const CasesSection: React.FC<{
  cases: CaseRecord[];
  clients: ClientRecord[];
  userRole: ChamberRole;
  actorUid: string;
  onSaveCase: (data: Omit<CaseRecord, 'id' | 'chamberId' | 'version' | 'serverRevision' | 'syncStatus' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  onDeleteCase: (id: string) => Promise<void>;
}> = ({ cases, clients, userRole, actorUid, onSaveCase, onDeleteCase }) => {
  const { language } = useTranslation();
  const [statusFilter, setStatusFilter] = useState<'all' | CaseStatus>('all');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [caseNumber, setCaseNumber] = useState('');
  const [title, setTitle] = useState('');
  const [clientId, setClientId] = useState('');
  const [courtName, setCourtName] = useState('');
  const [status, setStatus] = useState<CaseStatus>('active');
  const [opposingParty, setOpposingParty] = useState('');
  const [summary, setSummary] = useState('');

  const filtered = useMemo(
    () =>
      statusFilter === 'all'
        ? cases
        : cases.filter((c) => c.status === statusFilter),
    [cases, statusFilter]
  );

  const openCreate = () => {
    setEditingId(null);
    setCaseNumber(`SK-${new Date().getFullYear()}-${String(cases.length + 1).padStart(3, '0')}`);
    setTitle('');
    setClientId(clients[0]?.id ?? '');
    setCourtName('Kathmandu District Court');
    setStatus('active');
    setOpposingParty('');
    setSummary('');
    setShowForm(true);
  };

  const openEdit = (c: CaseRecord) => {
    setEditingId(c.id);
    setCaseNumber(c.caseNumber);
    setTitle(c.title);
    setClientId(c.clientId);
    setCourtName(c.courtName || '');
    setStatus(c.status);
    setOpposingParty(c.opposingParty || '');
    setSummary(c.summary || '');
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caseNumber.trim() || !title.trim() || !clientId) return;
    await onSaveCase({
      id: editingId || undefined,
      caseNumber: caseNumber.trim(),
      title: title.trim(),
      clientId,
      courtName: courtName.trim() || undefined,
      status,
      opposingParty: opposingParty.trim() || undefined,
      summary: summary.trim() || undefined,
      createdByUid: actorUid,
    });
    setShowForm(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#F2EDE4] dark:bg-[#1C222B]">
          {(['all', 'intake', 'active', 'hearing_scheduled', 'stay', 'closed'] as const).map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-white dark:bg-[#161B22] text-[#1C1917] dark:text-[#F5F3EE] shadow-xs'
                    : 'text-[#57534E] dark:text-[#B4BCC8]'
                }`}
              >
                {st.replace('_', ' ')}
              </button>
            )
          )}
        </div>
        <button
          type="button"
          disabled={clients.length === 0}
          onClick={openCreate}
          className="min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          style={{
            backgroundColor: 'var(--brand-primary)',
            color: 'var(--brand-on-primary)',
          }}
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{language === 'ne' ? 'नयाँ मुद्दा खोल्नुहोस्' : 'New Case'}</span>
        </button>
      </div>

      {clients.length === 0 && (
        <p className="text-xs text-[#B45309] dark:text-[#FCD34D]">
          {language === 'ne'
            ? 'मुद्दा खोल्नुअघि कम्तीमा एक ग्राहक दर्ता गर्नुहोस्।'
            : 'Register at least one client before opening a legal case.'}
        </p>
      )}

      {showForm && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] p-5 space-y-4 text-xs"
        >
          <h3 className="font-semibold text-sm">
            {editingId
              ? language === 'ne'
                ? 'मुद्दा विवरण अद्यावधिक'
                : 'Update Legal Case'
              : language === 'ne'
              ? 'नयाँ मुद्दा दर्ता'
              : 'Create Legal Case'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium mb-1">
                {language === 'ne' ? 'मुद्दा नं. *' : 'Case Number *'}
              </label>
              <input
                required
                value={caseNumber}
                onChange={(e) => setCaseNumber(e.target.value)}
                className="w-full min-h-[38px] px-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] font-mono"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">
                {language === 'ne' ? 'मुद्दाको शीर्षक *' : 'Case Title *'}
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
                {language === 'ne' ? 'ग्राहक *' : 'Client *'}
              </label>
              <select
                required
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="w-full min-h-[38px] px-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116]"
              >
                {clients.map((cl) => (
                  <option key={cl.id} value={cl.id}>
                    {cl.fullNameNe || cl.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">
                {language === 'ne' ? 'अदालत / निकाय' : 'Court / Forum'}
              </label>
              <input
                value={courtName}
                onChange={(e) => setCourtName(e.target.value)}
                className="w-full min-h-[38px] px-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116]"
              />
            </div>
            <div>
              <label className="block font-medium mb-1">
                {language === 'ne' ? 'अवस्था' : 'Status'}
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as CaseStatus)}
                className="w-full min-h-[38px] px-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116]"
              >
                <option value="intake">intake</option>
                <option value="active">active</option>
                <option value="hearing_scheduled">hearing_scheduled</option>
                <option value="stay">stay</option>
                <option value="closed">closed</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">
                {language === 'ne' ? 'विपक्षी पक्ष' : 'Opposing Party'}
              </label>
              <input
                value={opposingParty}
                onChange={(e) => setOpposingParty(e.target.value)}
                className="w-full min-h-[38px] px-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116]"
              />
            </div>
          </div>
          <div>
            <label className="block font-medium mb-1">
              {language === 'ne' ? 'मुद्दाको संक्षिप्त विवरण' : 'Matter Summary'}
            </label>
            <textarea
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="w-full p-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-h-[38px] px-3.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] cursor-pointer"
            >
              {language === 'ne' ? 'रद्द' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="min-h-[38px] px-4 rounded-lg font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--brand-primary)',
                color: 'var(--brand-on-primary)',
              }}
            >
              {language === 'ne' ? 'मुद्दा सुरक्षित गर्नुहोस्' : 'Save Case'}
            </button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#78716C]">
            {language === 'ne' ? 'कुनै मुद्दा फेला परेन।' : 'No cases in this filter.'}
          </div>
        ) : (
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#EFE9DC] dark:border-[#2B3340] text-[#57534E] dark:text-[#B4BCC8]">
                <th className="py-3 px-4 font-semibold">{language === 'ne' ? 'मुद्दा नं. / शीर्षक' : 'Matter'}</th>
                <th className="py-3 px-4 font-semibold">{language === 'ne' ? 'ग्राहक' : 'Client'}</th>
                <th className="py-3 px-4 font-semibold">{language === 'ne' ? 'अवस्था' : 'Status'}</th>
                <th className="py-3 px-4 font-semibold">{language === 'ne' ? 'सिंक' : 'Sync'}</th>
                <th className="py-3 px-4 font-semibold text-right">{language === 'ne' ? 'कार्य' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE9DC] dark:divide-[#2B3340]">
              {filtered.map((item) => {
                const cl = clients.find((c) => c.id === item.clientId);
                const lockedClosed =
                  item.status === 'closed' && userRole !== 'advocate_admin';
                return (
                  <tr key={item.id} className="hover:bg-[#FBF9F5] dark:hover:bg-[#1C222B]">
                    <td className="py-3 px-4">
                      <div className="font-mono font-semibold">{item.caseNumber}</div>
                      <div className="font-medium mt-0.5">{item.title}</div>
                      {item.courtName && (
                        <div className="text-[11px] text-[#78716C]">{item.courtName}</div>
                      )}
                    </td>
                    <td className="py-3 px-4">{cl ? cl.fullNameNe || cl.fullName : '—'}</td>
                    <td className="py-3 px-4 font-mono">{item.status}</td>
                    <td className="py-3 px-4">
                      <SyncBadgeText status={item.syncStatus} language={language} />
                      <span className="ml-1.5 font-mono text-[11px] text-[#78716C]">
                        v{item.version}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {!lockedClosed && (
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="p-1.5 rounded hover:bg-[#F2EDE4] dark:hover:bg-[#2B3340] cursor-pointer"
                          aria-label="Edit case"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {userRole === 'advocate_admin' && (
                        <button
                          type="button"
                          onClick={() => void onDeleteCase(item.id)}
                          className="p-1.5 rounded text-[#991B1B] dark:text-[#FCA5A5] hover:bg-[#FEF2F2] dark:hover:bg-[#450A0A] ml-1 cursor-pointer"
                          aria-label="Delete case"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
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
// 4. Task Management & 5. Hearing Calendar
// ---------------------------------------------------------------------------
export const TasksSection: React.FC<{
  tasks: TaskRecord[];
  cases: CaseRecord[];
  actorUid: string;
  onSaveTask: (data: Omit<TaskRecord, 'id' | 'chamberId' | 'version' | 'serverRevision' | 'syncStatus' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
}> = ({ tasks, cases, actorUid, onSaveTask }) => {
  const { language } = useTranslation();
  const [title, setTitle] = useState('');
  const [caseId, setCaseId] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onSaveTask({
      title: title.trim(),
      caseId: caseId || undefined,
      priority,
      dueDate: dueDate || undefined,
      status: 'todo',
      createdByUid: actorUid,
    });
    setTitle('');
  };

  const toggleStatus = async (task: TaskRecord) => {
    const nextMap: Record<TaskStatus, TaskStatus> = {
      todo: 'in_progress',
      in_progress: 'completed',
      blocked: 'in_progress',
      completed: 'todo',
    };
    await onSaveTask({
      id: task.id,
      title: task.title,
      caseId: task.caseId,
      clientId: task.clientId,
      description: task.description,
      priority: task.priority,
      dueDate: task.dueDate,
      status: nextMap[task.status],
      assignedToUid: task.assignedToUid,
      createdByUid: task.createdByUid,
    });
  };

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => void handleAdd(e)}
        className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs items-end"
      >
        <div className="sm:col-span-2">
          <label className="block font-medium mb-1">
            {language === 'ne' ? 'नयाँ कार्य / म्याद *' : 'New Task / Deadline *'}
          </label>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={language === 'ne' ? 'उदा. फिरादपत्र तयार पार्ने' : 'e.g., Draft written rejoinder'}
            className="w-full min-h-[38px] px-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116]"
          />
        </div>
        <div>
          <label className="block font-medium mb-1">
            {language === 'ne' ? 'सम्बन्धित मुद्दा' : 'Linked Case'}
          </label>
          <select
            value={caseId}
            onChange={(e) => setCaseId(e.target.value)}
            className="w-full min-h-[38px] px-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116]"
          >
            <option value="">{language === 'ne' ? '— सामान्य —' : '— General —'}</option>
            {cases.map((c) => (
              <option key={c.id} value={c.id}>
                {c.caseNumber}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block font-medium mb-1">
            {language === 'ne' ? 'अन्तिम मिति' : 'Due Date'}
          </label>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="w-full min-h-[38px] px-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] font-mono"
          />
        </div>
        <div className="flex gap-2">
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as TaskPriority)}
            aria-label="Priority"
            className="min-h-[38px] px-2 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116]"
          >
            <option value="low">low</option>
            <option value="medium">medium</option>
            <option value="high">high</option>
            <option value="urgent">urgent</option>
          </select>
          <button
            type="submit"
            className="min-h-[38px] px-4 rounded-lg font-semibold whitespace-nowrap cursor-pointer"
            style={{
              backgroundColor: 'var(--brand-primary)',
              color: 'var(--brand-on-primary)',
            }}
          >
            {language === 'ne' ? 'थप्नुहोस्' : 'Add'}
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] divide-y divide-[#EFE9DC] dark:divide-[#2B3340]">
        {tasks.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#78716C]">
            {language === 'ne' ? 'कुनै कार्य सूचीबद्ध छैन।' : 'No chamber tasks yet.'}
          </div>
        ) : (
          tasks.map((t) => {
            const linked = cases.find((c) => c.id === t.caseId);
            return (
              <div
                key={t.id}
                className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => void toggleStatus(t)}
                    className="min-h-[30px] px-2.5 py-1 rounded border border-[#D8CFBE] dark:border-[#2B3340] font-mono cursor-pointer shrink-0"
                  >
                    {t.status}
                  </button>
                  <div className="min-w-0">
                    <div
                      className={`font-semibold truncate ${
                        t.status === 'completed' ? 'line-through opacity-60' : ''
                      }`}
                    >
                      {t.title}
                    </div>
                    <div className="text-[11px] text-[#78716C] font-mono">
                      {t.priority} {linked ? `· ${linked.caseNumber}` : ''} {t.dueDate ? `· Due ${t.dueDate}` : ''}
                    </div>
                  </div>
                </div>
                <SyncBadgeText status={t.syncStatus} language={language} />
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export const HearingsSection: React.FC<{
  hearings: HearingRecord[];
  cases: CaseRecord[];
  actorUid: string;
  onSaveHearing: (data: Omit<HearingRecord, 'id' | 'chamberId' | 'version' | 'serverRevision' | 'syncStatus' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
}> = ({ hearings, cases, actorUid, onSaveHearing }) => {
  const { language } = useTranslation();
  const [caseId, setCaseId] = useState(cases[0]?.id ?? '');
  const [courtName, setCourtName] = useState('Supreme Court / Kathmandu District');
  const [hearingDate, setHearingDate] = useState(new Date().toISOString().slice(0, 10));
  const [hearingTime, setHearingTime] = useState('10:30');
  const [purpose, setPurpose] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetCaseId = caseId || cases[0]?.id;
    if (!targetCaseId || !courtName.trim() || !purpose.trim()) return;
    await onSaveHearing({
      caseId: targetCaseId,
      courtName: courtName.trim(),
      hearingDate,
      hearingTime: hearingTime || undefined,
      purpose: purpose.trim(),
      status: 'scheduled',
      createdByUid: actorUid,
    });
    setPurpose('');
  };

  const cycleHearingStatus = async (h: HearingRecord) => {
    const next: HearingStatus =
      h.status === 'scheduled'
        ? 'completed'
        : h.status === 'completed'
        ? 'adjourned'
        : 'scheduled';
    await onSaveHearing({
      id: h.id,
      caseId: h.caseId,
      courtName: h.courtName,
      benchOrRoom: h.benchOrRoom,
      hearingDate: h.hearingDate,
      hearingTime: h.hearingTime,
      purpose: h.purpose,
      outcomeNotes: h.outcomeNotes,
      nextDate: h.nextDate,
      status: next,
      createdByUid: h.createdByUid,
    });
  };

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => void handleCreate(e)}
        className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs items-end"
      >
        <div>
          <label className="block font-medium mb-1">
            {language === 'ne' ? 'मुद्दा *' : 'Case *'}
          </label>
          <select
            required
            value={caseId || cases[0]?.id || ''}
            onChange={(e) => setCaseId(e.target.value)}
            className="w-full min-h-[38px] px-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116]"
          >
            {cases.map((c) => (
              <option key={c.id} value={c.id}>
                {c.caseNumber} · {c.title}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block font-medium mb-1">
            {language === 'ne' ? 'अदालत *' : 'Court *'}
          </label>
          <input
            required
            value={courtName}
            onChange={(e) => setCourtName(e.target.value)}
            className="w-full min-h-[38px] px-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116]"
          />
        </div>
        <div>
          <label className="block font-medium mb-1">
            {language === 'ne' ? 'पेशी मिति र समय *' : 'Date & Time *'}
          </label>
          <div className="flex gap-1.5">
            <input
              type="date"
              required
              value={hearingDate}
              onChange={(e) => setHearingDate(e.target.value)}
              className="w-full min-h-[38px] px-2 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] font-mono"
            />
            <input
              type="time"
              value={hearingTime}
              onChange={(e) => setHearingTime(e.target.value)}
              className="min-h-[38px] px-2 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] font-mono"
            />
          </div>
        </div>
        <div>
          <label className="block font-medium mb-1">
            {language === 'ne' ? 'प्रयोजन *' : 'Purpose *'}
          </label>
          <input
            required
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            placeholder={language === 'ne' ? 'बहस / थुनछेक / आदेश' : 'Argument / Interim hearing'}
            className="w-full min-h-[38px] px-3 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116]"
          />
        </div>
        <button
          type="submit"
          disabled={cases.length === 0}
          className="min-h-[38px] px-4 rounded-lg font-semibold cursor-pointer disabled:opacity-50"
          style={{
            backgroundColor: 'var(--brand-primary)',
            color: 'var(--brand-on-primary)',
          }}
        >
          {language === 'ne' ? 'पेशी दर्ता' : 'Schedule Hearing'}
        </button>
      </form>

      <div className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] divide-y divide-[#EFE9DC] dark:divide-[#2B3340]">
        {hearings.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#78716C]">
            {language === 'ne' ? 'कुनै पेशी तालिका छैन।' : 'No court hearings scheduled yet.'}
          </div>
        ) : (
          hearings.map((h) => {
            const c = cases.find((cs) => cs.id === h.caseId);
            return (
              <div
                key={h.id}
                className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-semibold">
                    {c ? `${c.caseNumber} · ${c.title}` : h.caseId}
                  </div>
                  <div className="text-[11px] text-[#57534E] dark:text-[#B4BCC8] mt-0.5">
                    {h.courtName} · {h.purpose}
                  </div>
                </div>
                <div className="flex items-center gap-3 font-mono tabular-nums">
                  <span>
                    {h.hearingDate} {h.hearingTime || ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => void cycleHearingStatus(h)}
                    className="px-2.5 py-1 rounded border border-[#D8CFBE] dark:border-[#2B3340] cursor-pointer"
                  >
                    {h.status}
                  </button>
                  <SyncBadgeText status={h.syncStatus} language={language} />
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
