import React, { useState } from 'react';
import { ArrowLeftRight, Check, Copy, Type as TypeIcon, X } from 'lucide-react';
import { useTranslation } from '../i18n/LanguageContext';
import {
  preetiToUnicode,
  unicodeToPreeti,
} from '../utils/unicodePreetiConverter';

interface UnicodePreetiPanelProps {
  isOpen: boolean;
  initialUnicodeText?: string;
  onApplyToDraft?: (text: string) => void;
  onClose: () => void;
}

export const UnicodePreetiPanel: React.FC<UnicodePreetiPanelProps> = ({
  isOpen,
  initialUnicodeText = '',
  onApplyToDraft,
  onClose,
}) => {
  const { t } = useTranslation();
  const [unicodeText, setUnicodeText] = useState<string>(
    initialUnicodeText || 'नेपाल सरकार, मालपोत कार्यालय समक्ष पेश गरिएको निवेदन पत्र।'
  );
  const [preetiText, setPreetiText] = useState<string>(() =>
    unicodeToPreeti(
      initialUnicodeText || 'नेपाल सरकार, मालपोत कार्यालय समक्ष पेश गरिएको निवेदन पत्र।'
    )
  );
  const [copiedField, setCopiedField] = useState<'unicode' | 'preeti' | null>(null);

  if (!isOpen) return null;

  const handleUnicodeChange = (value: string) => {
    setUnicodeText(value);
    setPreetiText(unicodeToPreeti(value));
  };

  const handlePreetiChange = (value: string) => {
    setPreetiText(value);
    setUnicodeText(preetiToUnicode(value));
  };

  const handleCopy = async (kind: 'unicode' | 'preeti') => {
    const target = kind === 'unicode' ? unicodeText : preetiText;
    try {
      await navigator.clipboard.writeText(target);
      setCopiedField(kind);
      window.setTimeout(() => setCopiedField(null), 2000);
    } catch {
      setCopiedField(null);
    }
  };

  return (
    <aside
      aria-label={t('preeti.title')}
      className="bg-white dark:bg-[#161B22] border border-[#D8CFBE] dark:border-[#2B3340] rounded-2xl p-4 sm:p-6 shadow-sm space-y-4"
    >
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#EFE9DC] dark:border-[#2B3340]">
        <div>
          <div className="flex items-center gap-2">
            <TypeIcon
              className="w-4 h-4 shrink-0"
              style={{ color: 'var(--brand-accent-text)' }}
              aria-hidden="true"
            />
            <h3 className="font-editorial text-xl font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
              {t('preeti.title')}
            </h3>
          </div>
          <p className="text-xs text-[#57534E] dark:text-[#B4BCC8] mt-0.5">
            {t('preeti.subtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={t('common.close')}
          className="min-h-[38px] min-w-[38px] rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] flex items-center justify-center text-[#1C1917] dark:text-[#F5F3EE] cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Unicode Box */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="conv-unicode" className="text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
              {t('preeti.unicodeLabel')}
            </label>
            <button
              type="button"
              onClick={() => handleCopy('unicode')}
              className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] text-[11px] font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1 cursor-pointer"
            >
              {copiedField === 'unicode' ? (
                <>
                  <Check className="w-3 h-3 text-[#166534] dark:text-[#86EFAC]" aria-hidden="true" />
                  <span>{t('common.copied')}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" aria-hidden="true" />
                  <span>{t('preeti.copyUnicode')}</span>
                </>
              )}
            </button>
          </div>
          <textarea
            id="conv-unicode"
            rows={5}
            value={unicodeText}
            onChange={(e) => handleUnicodeChange(e.target.value)}
            placeholder={t('preeti.unicodePh')}
            className="w-full px-3 py-2.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE] placeholder:text-[#A8A29E] dark:placeholder:text-[#6E7681] focus:outline-none focus:bg-white dark:focus:bg-[#161B22] focus:border-[#1C1917] dark:focus:border-[#F5F3EE]"
          />
        </div>

        {/* Preeti Box */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="conv-preeti" className="text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
              {t('preeti.preetiLabel')}
            </label>
            <button
              type="button"
              onClick={() => handleCopy('preeti')}
              className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#252D3A] text-[11px] font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1 cursor-pointer"
            >
              {copiedField === 'preeti' ? (
                <>
                  <Check className="w-3 h-3 text-[#166534] dark:text-[#86EFAC]" aria-hidden="true" />
                  <span>{t('common.copied')}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" aria-hidden="true" />
                  <span>{t('preeti.copyPreeti')}</span>
                </>
              )}
            </button>
          </div>
          <textarea
            id="conv-preeti"
            rows={5}
            value={preetiText}
            onChange={(e) => handlePreetiChange(e.target.value)}
            placeholder={t('preeti.preetiPh')}
            className="w-full px-3 py-2.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm font-mono text-[#1C1917] dark:text-[#F5F3EE] placeholder:text-[#A8A29E] dark:placeholder:text-[#6E7681] focus:outline-none focus:bg-white dark:focus:bg-[#161B22] focus:border-[#1C1917] dark:focus:border-[#F5F3EE]"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="text-[11px] text-[#78716C] dark:text-[#8B949E] inline-flex items-center gap-1.5">
          <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('preeti.liveHint')}</span>
        </div>

        {onApplyToDraft && (
          <button
            type="button"
            onClick={() => onApplyToDraft(unicodeText)}
            className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--brand-tint)',
              color: 'var(--brand-accent-text)',
            }}
          >
            {t('preeti.insertToDraft')}
          </button>
        )}
      </div>
    </aside>
  );
};
