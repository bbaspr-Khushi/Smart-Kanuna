import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  FileText,
  Loader2,
  Trash2,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import { ServiceIntakeField } from '../config/servicesConfig';
import { useTranslation } from '../i18n/LanguageContext';
import { SampleTemplateRecord } from '../storage/offlineDb';
import {
  processSampleDocumentUpload,
  SampleTemplateFileType,
} from '../utils/sampleTemplateUtils';

interface SampleTemplateModalProps {
  isOpen: boolean;
  service: {
    id: string;
    code: string;
    titleEn: string;
    titleNe: string;
    intakeFields: ServiceIntakeField[];
  } | null;
  existingSample: SampleTemplateRecord | null;
  isOnline: boolean;
  onSaveSample: (record: SampleTemplateRecord) => Promise<void>;
  onDeleteSample: (serviceId: string) => Promise<void>;
  onClose: () => void;
}

export const SampleTemplateModal: React.FC<SampleTemplateModalProps> = ({
  isOpen,
  service,
  existingSample,
  isOnline,
  onSaveSample,
  onDeleteSample,
  onClose,
}) => {
  const { t, pick } = useTranslation();
  const [fileName, setFileName] = useState('custom-sample.txt');
  const [fileType, setFileType] = useState<SampleTemplateFileType>('manual');
  const [templateText, setTemplateText] = useState('');
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!isOpen || !service) return;
    if (existingSample) {
      setFileName(existingSample.fileName);
      setFileType(existingSample.fileType);
      setTemplateText(existingSample.extractedText);
      setStatusNote(
        t('st.loadedSampleNote', { file: existingSample.fileName })
      );
    } else {
      setFileName(`${service.id}-sample.txt`);
      setFileType('manual');
      setTemplateText('');
      setStatusNote(null);
    }
    setErrorMsg(null);
    setIsParsing(false);
    setIsSaving(false);
  }, [isOpen, service, existingSample, t]);

  if (!isOpen || !service) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg(null);
    setIsParsing(true);
    try {
      const parsed = await processSampleDocumentUpload(file, {
        isOnline,
        serviceTitle: service.titleEn,
      });
      setFileName(parsed.fileName);
      setFileType(parsed.fileType);
      if (parsed.extractedText.trim()) {
        setTemplateText(parsed.extractedText);
      }
      setStatusNote(parsed.note);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : t('st.errEmpty')
      );
    } finally {
      setIsParsing(false);
    }
  };

  const insertPlaceholderToken = (tokenKey: string) => {
    const token = `{{${tokenKey}}}`;
    const el = textareaRef.current;
    if (!el) {
      setTemplateText((prev) => (prev ? `${prev} ${token}` : token));
      return;
    }
    const start = el.selectionStart ?? templateText.length;
    const end = el.selectionEnd ?? templateText.length;
    const next =
      templateText.slice(0, start) + token + templateText.slice(end);
    setTemplateText(next);
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = templateText.trim();
    if (!cleaned) {
      setErrorMsg(t('st.errEmpty'));
      return;
    }
    setIsSaving(true);
    setErrorMsg(null);
    try {
      await onSaveSample({
        serviceId: service.id,
        fileName: fileName.trim() || `${service.id}-sample.txt`,
        fileType,
        extractedText: cleaned,
        updatedAt: new Date().toISOString(),
      });
      onClose();
    } catch {
      setErrorMsg(t('st.errSaveFailed'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    setIsSaving(true);
    try {
      await onDeleteSample(service.id);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const tokenSuggestions = Array.from(
    new Map(
      [
        ['clientName', t('ws.fullName')],
        ['citizenshipNo', t('ws.citizenshipNo')],
        ['fatherGrandfatherName', t('ws.lineage')],
        ['address', t('ws.address')],
        ['date', t('ws.date')],
        ...service.intakeFields.map(
          (f) => [f.key, pick(f.labelNe, f.label)] as [string, string]
        ),
      ]
    ).entries()
  ).slice(0, 10);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sample-template-modal-title"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-2xl bg-[#FBF9F5] dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] rounded-t-3xl sm:rounded-2xl shadow-xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <p className="text-[11px] font-mono text-[#78716C] dark:text-[#8B949E] tabular-nums">
              {service.code} · {t('st.eyebrow')}
            </p>
            <h2
              id="sample-template-modal-title"
              className="font-editorial text-xl sm:text-2xl font-semibold text-[#1C1917] dark:text-[#F5F3EE] truncate"
            >
              {existingSample ? t('st.editTitle') : t('st.uploadTitle')}
            </h2>
            <p className="text-xs text-[#57534E] dark:text-[#B4BCC8] truncate">
              {pick(service.titleNe, service.titleEn)}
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

        {/* Body */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex-1 overflow-y-auto p-5 space-y-4"
        >
          {/* Upload Bar */}
          <div className="rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#0E1116] p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                  {t('st.uploadBoxTitle')}
                </p>
                <p className="text-[11px] text-[#57534E] dark:text-[#B4BCC8] mt-0.5">
                  {t('st.uploadBoxDesc')}
                </p>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.docx,image/*,.pdf,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={(e) => void handleFileUpload(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={isParsing}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#F2EDE4] dark:bg-[#1C222B] hover:bg-[#E7DEC9] dark:hover:bg-[#252D3A] text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                {isParsing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>{t('st.extracting')}</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    <span>{t('st.chooseFile')}</span>
                  </>
                )}
              </button>
            </div>

            {!isOnline && (
              <div className="flex items-center gap-2 text-[11px] text-[#92400E] dark:text-[#FCD34D]">
                <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t('st.offlineNote')}</span>
              </div>
            )}

            {statusNote && (
              <p className="text-xs text-[#166534] dark:text-[#6EE7B7] bg-[#F0FDF4] dark:bg-[#132A1F] border border-[#BBF7D0] dark:border-[#1E4D33] rounded-lg px-3 py-2">
                {statusNote}
              </p>
            )}

            {errorMsg && (
              <p
                role="alert"
                className="text-xs text-[#991B1B] dark:text-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#2B1416] border border-[#FCA5A5] dark:border-[#7F1D1D] rounded-lg px-3 py-2"
              >
                {errorMsg}
              </p>
            )}
          </div>

          {/* Placeholder Insertion Toolbar */}
          <div>
            <p className="text-[11px] font-medium text-[#57534E] dark:text-[#B4BCC8] mb-1.5">
              {t('st.insertTokens')}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {tokenSuggestions.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => insertPlaceholderToken(key)}
                  className="min-h-[30px] px-2.5 py-1 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] text-[11px] text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1 cursor-pointer"
                  title={`{{${key}}}`}
                >
                  <span className="font-medium">{label}</span>
                  <span className="font-mono text-[10px] text-[#78716C] dark:text-[#8B949E]">
                    {`{{${key}}}`}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Editable Sample Template Textarea */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="sample-template-editor"
                className="text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE] flex items-center gap-1.5"
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('st.editorLabel')}</span>
              </label>
              <span className="text-[11px] font-mono text-[#78716C] dark:text-[#8B949E]">
                {fileName}
              </span>
            </div>
            <textarea
              ref={textareaRef}
              id="sample-template-editor"
              rows={11}
              value={templateText}
              onChange={(e) => setTemplateText(e.target.value)}
              placeholder={`उदाहरण:\nश्रीमान् वडा अध्यक्षज्यू,\n{{address}}\n\nविषय: सिफारिस पाउँ बारे।\n\nमहोदय,\nम {{clientName}} (नागरिकता नं. {{citizenshipNo}}) ले मिति {{date}} मा निम्न व्यहोरा खुलाई यो निवेदन पेश गरेको छु:\n{{caseNotes}}`}
              className="w-full px-3.5 py-3 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#0E1116] text-xs sm:text-sm leading-relaxed text-[#1C1917] dark:text-[#F5F3EE] font-sans focus:outline-none focus:border-[#1C1917] dark:focus:border-[#94A3B8]"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-2 border-t border-[#E5DEC9] dark:border-[#2B3340] flex flex-wrap items-center justify-between gap-3">
            <div>
              {existingSample && (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleDelete()}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#FCA5A5] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2B1416] text-xs font-semibold text-[#991B1B] dark:text-[#FCA5A5] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t('st.deleteSample')}</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] whitespace-nowrap cursor-pointer"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={isSaving || isParsing}
                className="min-h-[44px] px-5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--brand-primary)',
                  color: 'var(--brand-on-primary)',
                }}
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>{t('st.saveSample')}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
