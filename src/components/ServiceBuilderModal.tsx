import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  FileText,
  Loader2,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  ServiceCategory,
  ServiceIntakeField,
} from '../config/servicesConfig';
import { useTranslation } from '../i18n/LanguageContext';
import {
  CustomServiceRecord,
  SampleTemplateRecord,
} from '../storage/offlineDb';
import {
  CUSTOM_SERVICE_CATEGORIES,
  PRESET_LEGAL_FIELDS,
} from '../utils/customServiceBuilder';
import {
  processSampleDocumentUpload,
  SampleTemplateFileType,
} from '../utils/sampleTemplateUtils';

interface CustomFieldDraftRow {
  id: string;
  key: string;
  label: string;
  type: 'text' | 'number' | 'date' | 'textarea';
  placeholder: string;
  required: boolean;
}

interface ServiceBuilderModalProps {
  isOpen: boolean;
  creatorRole: 'user' | 'admin';
  isOnline: boolean;
  nextServiceCode: string;
  editingService?: CustomServiceRecord | null;
  existingSample?: SampleTemplateRecord | null;
  onSaveService: (
    service: CustomServiceRecord,
    sampleRecord: SampleTemplateRecord | null,
    removeSample: boolean
  ) => Promise<void>;
  onClose: () => void;
}

const DEFAULT_CHECKED_KEYS = PRESET_LEGAL_FIELDS.filter(
  (f) => f.defaultChecked
).map((f) => f.key);

function slugifyFieldKey(label: string, fallbackIndex: number): string {
  const cleaned = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+(.)/g, (_, chr: string) => chr.toUpperCase())
    .replace(/[^a-zA-Z0-9]/g, '');
  if (!cleaned) return `customField${fallbackIndex + 1}`;
  return cleaned;
}

export const ServiceBuilderModal: React.FC<ServiceBuilderModalProps> = ({
  isOpen,
  creatorRole,
  isOnline,
  nextServiceCode,
  editingService,
  existingSample,
  onSaveService,
  onClose,
}) => {
  const { language, t, pick } = useTranslation();
  const [titleEn, setTitleEn] = useState('');
  const [titleNe, setTitleNe] = useState('');
  const [category, setCategory] = useState<ServiceCategory>('Sifaris');
  const [summary, setSummary] = useState('');
  const [feeEstimate, setFeeEstimate] = useState('NPR 1,000 – 2,500');
  const [turnaround, setTurnaround] = useState('Same-day draft');
  const [docsText, setDocsText] = useState('');

  // Preset legal field checkboxes + Custom field rows
  const [selectedPresetKeys, setSelectedPresetKeys] =
    useState<string[]>(DEFAULT_CHECKED_KEYS);
  const [customRows, setCustomRows] = useState<CustomFieldDraftRow[]>([]);

  // Optional Sample Document attachment inside builder
  const [sampleFileName, setSampleFileName] = useState('');
  const [sampleFileType, setSampleFileType] =
    useState<SampleTemplateFileType>('manual');
  const [sampleText, setSampleText] = useState('');
  const [sampleNote, setSampleNote] = useState<string | null>(null);
  const [removeSampleOnSave, setRemoveSampleOnSave] = useState(false);
  const [isParsingSample, setIsParsingSample] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const sampleFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setIsParsingSample(false);
    setIsSaving(false);
    setRemoveSampleOnSave(false);

    if (editingService) {
      setTitleEn(editingService.titleEn);
      setTitleNe(editingService.titleNe);
      setCategory(editingService.category);
      setSummary(editingService.summary);
      setFeeEstimate(editingService.feeEstimate);
      setTurnaround(editingService.turnaround);
      setDocsText(editingService.requiredDocuments.join('\n'));

      const presetSet = new Set(PRESET_LEGAL_FIELDS.map((p) => p.key));
      const matchedPresets = editingService.presetFieldKeys?.length
        ? editingService.presetFieldKeys
        : editingService.intakeFields
            .filter((f) => presetSet.has(f.key))
            .map((f) => f.key);
      setSelectedPresetKeys(matchedPresets);

      const extraRows: CustomFieldDraftRow[] = editingService.intakeFields
        .filter((f) => !presetSet.has(f.key))
        .map((f, idx) => ({
          id: `row_${idx}_${f.key}`,
          key: f.key,
          label: f.label,
          type:
            f.type === 'number' || f.type === 'date' || f.type === 'textarea'
              ? f.type
              : 'text',
          placeholder: f.placeholder,
          required: Boolean(f.required),
        }));
      setCustomRows(extraRows);
    } else {
      setTitleEn('');
      setTitleNe('');
      setCategory('Sifaris');
      setSummary('');
      setFeeEstimate(language === 'ne' ? 'रु. १,००० – २,५००' : 'NPR 1,000 – 2,500');
      setTurnaround(language === 'ne' ? 'सोही दिन मस्यौदा' : 'Same-day draft');
      setDocsText(
        language === 'ne'
          ? 'नेपाली नागरिकता प्रमाणपत्रको प्रतिलिपि\nसम्बन्धित वडा वा जग्गासम्बन्धी प्रमाण'
          : 'Copy of Nepali Citizenship Certificate (नागरिकता)\nRelevant supporting ward or property proof'
      );
      setSelectedPresetKeys(DEFAULT_CHECKED_KEYS);
      setCustomRows([]);
    }

    if (existingSample) {
      setSampleFileName(existingSample.fileName);
      setSampleFileType(existingSample.fileType);
      setSampleText(existingSample.extractedText);
      setSampleNote(
        t('st.loadedSampleNote', { file: existingSample.fileName })
      );
    } else {
      setSampleFileName('');
      setSampleFileType('manual');
      setSampleText('');
      setSampleNote(null);
    }
  }, [isOpen, editingService, existingSample, language, t]);

  if (!isOpen) return null;

  const togglePresetField = (key: string) => {
    setSelectedPresetKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleAddCustomRow = () => {
    setCustomRows((prev) => [
      ...prev,
      {
        id: `custom_${Date.now()}_${prev.length}`,
        key: '',
        label: '',
        type: 'text',
        placeholder: '',
        required: false,
      },
    ]);
  };

  const handleUpdateCustomRow = (
    id: string,
    patch: Partial<CustomFieldDraftRow>
  ) => {
    setCustomRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row))
    );
  };

  const handleRemoveCustomRow = (id: string) => {
    setCustomRows((prev) => prev.filter((row) => row.id !== id));
  };

  const handleSampleFilePicked = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg(null);
    setRemoveSampleOnSave(false);
    setIsParsingSample(true);
    try {
      const parsed = await processSampleDocumentUpload(file, {
        isOnline,
        serviceTitle: titleEn.trim() || titleNe.trim() || 'Custom Legal Service',
      });
      setSampleFileName(parsed.fileName);
      setSampleFileType(parsed.fileType);
      if (parsed.extractedText.trim()) {
        setSampleText(parsed.extractedText);
      }
      setSampleNote(parsed.note);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : t('sb.errSave')
      );
    } finally {
      setIsParsingSample(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitleEn = titleEn.trim();
    const cleanTitleNe = titleNe.trim();

    if (cleanTitleEn.length < 2 && cleanTitleNe.length < 2) {
      setErrorMsg(t('sb.errTitle'));
      return;
    }

    const presetFields: ServiceIntakeField[] = PRESET_LEGAL_FIELDS.filter((p) =>
      selectedPresetKeys.includes(p.key)
    ).map((p) => ({
      key: p.key,
      label: p.label,
      labelNe: p.labelNe,
      placeholder: p.placeholder,
      placeholderNe: p.placeholderNe,
      defaultValue: '',
      type: p.type,
      required: p.key === 'clientName',
    }));

    const usedKeys = new Set(presetFields.map((f) => f.key));
    const customFields: ServiceIntakeField[] = [];
    customRows.forEach((row, idx) => {
      const cleanLabel = row.label.trim();
      if (!cleanLabel) return;
      let candidateKey = row.key.trim() || slugifyFieldKey(cleanLabel, idx);
      while (usedKeys.has(candidateKey)) {
        candidateKey = `${candidateKey}_${idx + 1}`;
      }
      usedKeys.add(candidateKey);
      customFields.push({
        key: candidateKey,
        label: cleanLabel,
        labelNe: cleanLabel,
        placeholder: row.placeholder.trim() || cleanLabel,
        placeholderNe: row.placeholder.trim() || cleanLabel,
        defaultValue: '',
        type: row.type,
        required: row.required,
      });
    });

    const combinedFields = [...presetFields, ...customFields];
    if (combinedFields.length === 0) {
      setErrorMsg(t('sb.errFields'));
      return;
    }

    const now = new Date().toISOString();
    const slug = (cleanTitleEn || 'custom-service')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 28);
    const serviceId =
      editingService?.id ??
      `custom-${slug || 'doc'}-${Date.now().toString(36).slice(-4)}`;

    const requiredDocs = docsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const record: CustomServiceRecord = {
      id: serviceId,
      code: editingService?.code ?? nextServiceCode,
      titleEn: cleanTitleEn || cleanTitleNe,
      titleNe: cleanTitleNe || cleanTitleEn,
      category,
      turnaround: turnaround.trim() || (language === 'ne' ? 'सोही दिन' : 'Same-day draft'),
      feeEstimate: feeEstimate.trim() || 'NPR 1,000 – 2,500',
      summary:
        summary.trim() ||
        (language === 'ne'
          ? `${cleanTitleNe || cleanTitleEn} का लागि विवरण र मस्यौदा सेवा।`
          : `Guided legal intake and drafting for ${cleanTitleEn || cleanTitleNe}.`),
      presetFieldKeys: selectedPresetKeys,
      intakeFields: combinedFields,
      requiredDocuments: requiredDocs,
      createdBy: editingService?.createdBy ?? creatorRole,
      hidden: editingService?.hidden ?? false,
      createdAt: editingService?.createdAt ?? now,
      updatedAt: now,
    };

    const cleanSampleText = sampleText.trim();
    const sampleRecord: SampleTemplateRecord | null =
      !removeSampleOnSave && cleanSampleText
        ? {
            serviceId,
            fileName: sampleFileName.trim() || `${serviceId}-sample.txt`,
            fileType: sampleFileType,
            extractedText: cleanSampleText,
            updatedAt: now,
          }
        : null;

    setIsSaving(true);
    setErrorMsg(null);
    try {
      await onSaveService(record, sampleRecord, removeSampleOnSave);
      onClose();
    } catch {
      setErrorMsg(t('sb.errSaveFailed'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="service-builder-modal-title"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-3xl bg-[#FBF9F5] dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] rounded-t-3xl sm:rounded-2xl shadow-xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] flex items-start justify-between gap-3 shrink-0">
          <div>
            <p className="text-[11px] font-mono text-[#78716C] dark:text-[#8B949E] tabular-nums">
              {editingService ? editingService.code : nextServiceCode} · {t('sb.registryTag')}
            </p>
            <h2
              id="service-builder-modal-title"
              className="font-editorial text-xl sm:text-2xl font-semibold text-[#1C1917] dark:text-[#F5F3EE]"
            >
              {editingService ? t('sb.editTitle') : t('sb.addTitle')}
            </h2>
            <p className="text-xs text-[#57534E] dark:text-[#B4BCC8]">
              {t('sb.subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="min-h-[40px] min-w-[40px] rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#1C222B] text-[#57534E] dark:text-[#B4BCC8] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Form */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex-1 overflow-y-auto p-5 space-y-6"
        >
          {/* 1. Basic Metadata */}
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="sb-title-ne"
                  className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                >
                  {t('sb.titleNe')}
                </label>
                <input
                  id="sb-title-ne"
                  type="text"
                  value={titleNe}
                  onChange={(e) => setTitleNe(e.target.value)}
                  placeholder="जस्तै: चार किल्ला सिफारिस / राजीनामा लिखत"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE]"
                />
              </div>

              <div>
                <label
                  htmlFor="sb-title-en"
                  className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                >
                  {t('sb.titleEn')}
                </label>
                <input
                  id="sb-title-en"
                  type="text"
                  value={titleEn}
                  onChange={(e) => setTitleEn(e.target.value)}
                  placeholder="e.g., Land Boundary Sifaris / Deed of Sale"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="sb-category"
                  className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                >
                  {t('sb.category')}
                </label>
                <select
                  id="sb-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ServiceCategory)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE]"
                >
                  {CUSTOM_SERVICE_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {pick(cat.labelNe, cat.label)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="sb-fee"
                  className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                >
                  {t('sb.feeEstimate')}
                </label>
                <input
                  id="sb-fee"
                  type="text"
                  value={feeEstimate}
                  onChange={(e) => setFeeEstimate(e.target.value)}
                  placeholder="e.g., NPR 1,500 – 3,000"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#0E1116] text-sm font-mono text-[#1C1917] dark:text-[#F5F3EE]"
                />
              </div>

              <div>
                <label
                  htmlFor="sb-turnaround"
                  className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                >
                  {t('sb.turnaround')}
                </label>
                <input
                  id="sb-turnaround"
                  type="text"
                  value={turnaround}
                  onChange={(e) => setTurnaround(e.target.value)}
                  placeholder="e.g., Same-day draft"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="sb-summary"
                className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
              >
                {t('sb.summary')}
              </label>
              <textarea
                id="sb-summary"
                rows={2}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder={t('sb.summaryPh')}
                className="w-full px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE]"
              />
            </div>
          </div>

          {/* 2. Required Input Fields: Preset Checkboxes + Custom Field Rows */}
          <div className="pt-4 border-t border-[#E5DEC9] dark:border-[#2B3340] space-y-4">
            <div>
              <h3 className="text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                {t('sb.presetTitle')}
              </h3>
              <p className="text-[11px] text-[#57534E] dark:text-[#B4BCC8] mt-0.5">
                {t('sb.presetSub')}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {PRESET_LEGAL_FIELDS.map((field) => {
                const checked = selectedPresetKeys.includes(field.key);
                return (
                  <label
                    key={field.key}
                    className={`min-h-[42px] px-3 py-2 rounded-xl border flex items-center gap-2.5 text-xs cursor-pointer transition-colors ${
                      checked
                        ? 'bg-white dark:bg-[#1C222B] border-[#1C1917] dark:border-[#94A3B8] text-[#1C1917] dark:text-[#F5F3EE] font-medium'
                        : 'bg-white/60 dark:bg-[#0E1116] border-[#E5DEC9] dark:border-[#2B3340] text-[#57534E] dark:text-[#B4BCC8]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => togglePresetField(field.key)}
                      className="w-4 h-4 rounded accent-[#8B1E24] shrink-0"
                    />
                    <span className="leading-snug">
                      {pick(field.labelNe, field.label)}
                    </span>
                  </label>
                );
              })}
            </div>

            {/* Custom Field Rows */}
            <div className="space-y-2.5 pt-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                  {t('sb.customRowsTitle', { count: customRows.length })}
                </p>
                <button
                  type="button"
                  onClick={handleAddCustomRow}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('sb.addCustomField')}</span>
                </button>
              </div>

              {customRows.map((row, idx) => (
                <div
                  key={row.id}
                  className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#0E1116] p-3 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
                >
                  <div className="sm:col-span-5">
                    <input
                      type="text"
                      value={row.label}
                      onChange={(e) =>
                        handleUpdateCustomRow(row.id, { label: e.target.value })
                      }
                      aria-label={`${t('sb.fieldLabelPh')} ${idx + 1}`}
                      placeholder={t('sb.fieldLabelPh')}
                      className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#161B22] text-xs text-[#1C1917] dark:text-[#F5F3EE]"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <select
                      value={row.type}
                      onChange={(e) =>
                        handleUpdateCustomRow(row.id, {
                          type: e.target.value as CustomFieldDraftRow['type'],
                        })
                      }
                      aria-label={`${t('sb.typeText')} ${idx + 1}`}
                      className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#161B22] text-xs text-[#1C1917] dark:text-[#F5F3EE]"
                    >
                      <option value="text">{t('sb.typeText')}</option>
                      <option value="number">{t('sb.typeNumber')}</option>
                      <option value="date">{t('sb.typeDate')}</option>
                      <option value="textarea">{t('sb.typeTextarea')}</option>
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <input
                      type="text"
                      value={row.placeholder}
                      onChange={(e) =>
                        handleUpdateCustomRow(row.id, {
                          placeholder: e.target.value,
                        })
                      }
                      aria-label={`${t('sb.fieldPlaceholderPh')} ${idx + 1}`}
                      placeholder={t('sb.fieldPlaceholderPh')}
                      className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#161B22] text-xs text-[#1C1917] dark:text-[#F5F3EE]"
                    />
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleRemoveCustomRow(row.id)}
                      aria-label={t('common.remove')}
                      className="min-h-[38px] min-w-[38px] rounded-lg border border-[#FCA5A5] dark:border-[#7F1D1D] text-[#991B1B] dark:text-[#FCA5A5] flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 3. Supporting Documents Checklist */}
          <div className="pt-4 border-t border-[#E5DEC9] dark:border-[#2B3340]">
            <label
              htmlFor="sb-docs"
              className="block text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE] mb-1"
            >
              {t('sb.docsChecklist')}
            </label>
            <textarea
              id="sb-docs"
              rows={2}
              value={docsText}
              onChange={(e) => setDocsText(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#0E1116] text-xs text-[#1C1917] dark:text-[#F5F3EE]"
            />
          </div>

          {/* 4. Optional Sample Document / Template */}
          <div className="pt-4 border-t border-[#E5DEC9] dark:border-[#2B3340] space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE] flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('sb.sampleHeader')}</span>
                </h3>
                <p className="text-[11px] text-[#57534E] dark:text-[#B4BCC8] mt-0.5">
                  {t('sb.sampleSub')}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <input
                  ref={sampleFileInputRef}
                  type="file"
                  accept=".txt,.docx,image/*,.pdf,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={(e) => void handleSampleFilePicked(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isParsingSample}
                  onClick={() => sampleFileInputRef.current?.click()}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
                >
                  {isParsingSample ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      <span>{t('sb.reading')}</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t('sb.uploadSample')}</span>
                    </>
                  )}
                </button>

                {sampleText.trim().length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSampleText('');
                      setSampleFileName('');
                      setSampleNote(null);
                      setRemoveSampleOnSave(true);
                    }}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#FCA5A5] dark:border-[#7F1D1D] text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5] whitespace-nowrap cursor-pointer"
                  >
                    {t('sb.removeSample')}
                  </button>
                )}
              </div>
            </div>

            {sampleNote && (
              <p className="text-xs text-[#166534] dark:text-[#6EE7B7] bg-[#F0FDF4] dark:bg-[#132A1F] border border-[#BBF7D0] dark:border-[#1E4D33] rounded-lg px-3 py-2">
                {sampleNote}
              </p>
            )}

            <textarea
              rows={5}
              value={sampleText}
              onChange={(e) => {
                setSampleText(e.target.value);
                if (e.target.value.trim()) setRemoveSampleOnSave(false);
              }}
              aria-label={t('st.editorLabel')}
              placeholder="ऐच्छिक: अपलोड गरिएको नमूना पाठ यहाँ देखिन्छ, वा {{clientName}}, {{citizenshipNo}}, {{address}}, {{date}} राखेर आफैँ ढाँचा लेख्नुहोस्।"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#0E1116] text-xs leading-relaxed text-[#1C1917] dark:text-[#F5F3EE]"
            />
          </div>

          {errorMsg && (
            <p
              role="alert"
              className="rounded-xl border border-[#FCA5A5] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2B1416] px-4 py-2.5 text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5]"
            >
              {errorMsg}
            </p>
          )}

          {/* Footer */}
          <div className="pt-3 border-t border-[#E5DEC9] dark:border-[#2B3340] flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] whitespace-nowrap cursor-pointer"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={isSaving || isParsingSample}
              className="min-h-[44px] px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60"
              style={{
                backgroundColor: 'var(--brand-primary)',
                color: 'var(--brand-on-primary)',
              }}
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>{editingService ? t('sb.saveChanges') : t('sb.createPublish')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
