import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, GitMerge, X } from 'lucide-react';
import { useTranslation } from '../i18n/LanguageContext';
import { ChamberRole, ConflictRecord } from '../types/office';

interface ConflictResolutionModalProps {
  conflict: ConflictRecord | null;
  userRole: ChamberRole;
  onResolve: (params: {
    conflictId: string;
    strategy: 'keep_local' | 'keep_server' | 'merged';
    resolvedPayload: Record<string, unknown>;
    resolutionNote: string;
  }) => Promise<void>;
  onClose: () => void;
}

export const ConflictResolutionModal: React.FC<ConflictResolutionModalProps> = ({
  conflict,
  userRole,
  onResolve,
  onClose,
}) => {
  const { language } = useTranslation();
  const [strategy, setStrategy] = useState<'keep_local' | 'keep_server' | 'merged'>('merged');
  const [fieldChoices, setFieldChoices] = useState<Record<string, 'local' | 'server'>>({});
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canResolve = userRole === 'advocate_admin' || userRole === 'associate_lawyer';

  const resolvedPayload = useMemo(() => {
    if (!conflict) return {};
    if (strategy === 'keep_local') return { ...conflict.localData };
    if (strategy === 'keep_server') return { ...conflict.serverData };
    const merged: Record<string, unknown> = { ...conflict.serverData };
    for (const field of conflict.conflictingFields) {
      const pickSource = fieldChoices[field] ?? 'local';
      merged[field] =
        pickSource === 'local' ? conflict.localData[field] : conflict.serverData[field];
    }
    return merged;
  }, [conflict, strategy, fieldChoices]);

  if (!conflict) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canResolve) {
      setError(
        language === 'ne'
          ? 'द्वन्द्व समाधान गर्न Advocate Admin वा Associate Lawyer अनुमति आवश्यक छ।'
          : 'Only an Advocate Admin or Associate Lawyer may resolve conflicting legal records.'
      );
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onResolve({
        conflictId: conflict.id,
        strategy,
        resolvedPayload,
        resolutionNote: note.trim() || `Resolved (${strategy})`,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resolve conflict.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[#E5DEC9] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#161B22] p-6 shadow-2xl text-[#1C1917] dark:text-[#F5F3EE]"
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E5DEC9] dark:border-[#2B3340]">
          <div>
            <div className="flex items-center gap-2 text-[#B45309] dark:text-[#FCD34D]">
              <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
              <h2 className="font-editorial text-2xl font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                {language === 'ne'
                  ? 'अभिलेख द्वन्द्व समीक्षा (Conflict Pending)'
                  : 'Record Conflict Review'}
              </h2>
            </div>
            <p className="text-xs text-[#57534E] dark:text-[#B4BCC8] mt-1 font-mono tabular-nums">
              {conflict.entityType.toUpperCase()} · {conflict.entityId} · Local v{conflict.localVersion} vs Cloud rev {conflict.serverVersion}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[38px] min-w-[38px] rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {(['merged', 'keep_local', 'keep_server'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setStrategy(mode)}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                strategy === mode
                  ? 'border-transparent text-white'
                  : 'border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] text-[#57534E] dark:text-[#B4BCC8]'
              }`}
              style={
                strategy === mode ? { backgroundColor: 'var(--brand-primary)' } : undefined
              }
            >
              {mode === 'merged'
                ? language === 'ne'
                  ? 'फिल्ड अनुसार छान्नुहोस् (Merge)'
                  : 'Merge Field-by-Field'
                : mode === 'keep_local'
                ? language === 'ne'
                  ? 'स्थानीय संस्करण राख्नुहोस्'
                  : 'Keep Local Version'
                : language === 'ne'
                ? 'क्लाउड संस्करण राख्नुहोस्'
                : 'Keep Cloud Version'}
            </button>
          ))}
        </div>

        <div className="mt-4 space-y-3">
          {conflict.conflictingFields.map((field) => {
            const localVal = String(conflict.localData[field] ?? '—');
            const serverVal = String(conflict.serverData[field] ?? '—');
            const selected =
              strategy === 'keep_local'
                ? 'local'
                : strategy === 'keep_server'
                ? 'server'
                : fieldChoices[field] ?? 'local';

            return (
              <div
                key={field}
                className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#0E1116] p-3.5"
              >
                <div className="text-xs font-semibold font-mono text-[#1C1917] dark:text-[#F5F3EE] mb-2">
                  {field}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={strategy !== 'merged'}
                    onClick={() =>
                      setFieldChoices((prev) => ({ ...prev, [field]: 'local' }))
                    }
                    className={`text-left p-3 rounded-lg border text-xs transition-colors ${
                      selected === 'local'
                        ? 'border-[#8B1E24] bg-[#8B1E24]/5 dark:bg-[#8B1E24]/15'
                        : 'border-[#E5DEC9] dark:border-[#2B3340]'
                    } ${strategy === 'merged' ? 'cursor-pointer' : 'opacity-80'}`}
                  >
                    <div className="flex items-center justify-between font-semibold mb-1">
                      <span>{language === 'ne' ? 'स्थानीय (Offline)' : 'Local (Offline)'}</span>
                      {selected === 'local' && <Check className="w-3.5 h-3.5" />}
                    </div>
                    <p className="text-[#44403C] dark:text-[#B4BCC8] break-words whitespace-pre-wrap">
                      {localVal}
                    </p>
                  </button>

                  <button
                    type="button"
                    disabled={strategy !== 'merged'}
                    onClick={() =>
                      setFieldChoices((prev) => ({ ...prev, [field]: 'server' }))
                    }
                    className={`text-left p-3 rounded-lg border text-xs transition-colors ${
                      selected === 'server'
                        ? 'border-[#1D4ED8] bg-[#1D4ED8]/5 dark:bg-[#1D4ED8]/15'
                        : 'border-[#E5DEC9] dark:border-[#2B3340]'
                    } ${strategy === 'merged' ? 'cursor-pointer' : 'opacity-80'}`}
                  >
                    <div className="flex items-center justify-between font-semibold mb-1">
                      <span>{language === 'ne' ? 'क्लाउड (Server)' : 'Cloud (Server)'}</span>
                      {selected === 'server' && <Check className="w-3.5 h-3.5" />}
                    </div>
                    <p className="text-[#44403C] dark:text-[#B4BCC8] break-words whitespace-pre-wrap">
                      {serverVal}
                    </p>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4">
          <label className="block text-xs font-medium mb-1">
            {language === 'ne'
              ? 'समाधान टिप्पणी (Audit Log मा अभिलेख रहनेछ)'
              : 'Resolution Note (Recorded in Audit Log)'}
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={
              language === 'ne'
                ? 'उदा. क्लाउडको पेशी मिति र स्थानीय टिप्पणी मर्ज गरियो'
                : 'e.g., Verified court hearing date with lead advocate'
            }
            className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#0E1116] text-xs"
          />
        </div>

        {error && (
          <p className="mt-3 text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5]">
            {error}
          </p>
        )}

        <div className="mt-5 pt-4 border-t border-[#E5DEC9] dark:border-[#2B3340] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] text-xs font-medium cursor-pointer"
          >
            {language === 'ne' ? 'रद्द गर्नुहोस्' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={saving || !canResolve}
            className="min-h-[42px] px-5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: 'var(--brand-primary)',
              color: 'var(--brand-on-primary)',
            }}
          >
            <GitMerge className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {saving
                ? language === 'ne'
                  ? 'समाधान हुँदैछ...'
                  : 'Resolving...'
                : language === 'ne'
                ? 'द्वन्द्व समाधान सुरक्षित गर्नुहोस्'
                : 'Save Resolved Record'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
};
