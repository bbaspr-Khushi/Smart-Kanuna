import React from 'react';
import { Languages } from 'lucide-react';
import { useTranslation } from '../i18n/LanguageContext';

interface LanguageToggleProps {
  fullWidth?: boolean;
  compact?: boolean;
}

export const LanguageToggle: React.FC<LanguageToggleProps> = ({
  fullWidth = false,
  compact = false,
}) => {
  const { language, setLanguage, t } = useTranslation();

  if (fullWidth) {
    return (
      <div
        role="group"
        aria-label={language === 'ne' ? 'भाषा छान्नुहोस्' : 'Select UI Language'}
        className="w-full min-h-[40px] p-1 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] flex items-center gap-1"
      >
        <button
          type="button"
          onClick={() => setLanguage('ne')}
          aria-pressed={language === 'ne'}
          className={`flex-1 min-h-[30px] px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            language === 'ne'
              ? 'text-white shadow-xs'
              : 'text-[#57534E] dark:text-[#B4BCC8] hover:text-[#1C1917] dark:hover:text-[#F5F3EE]'
          }`}
          style={
            language === 'ne'
              ? {
                  backgroundColor: 'var(--brand-primary)',
                  color: 'var(--brand-on-primary)',
                }
              : undefined
          }
        >
          नेपाली
        </button>
        <button
          type="button"
          onClick={() => setLanguage('en')}
          aria-pressed={language === 'en'}
          className={`flex-1 min-h-[30px] px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            language === 'en'
              ? 'text-white shadow-xs'
              : 'text-[#57534E] dark:text-[#B4BCC8] hover:text-[#1C1917] dark:hover:text-[#F5F3EE]'
          }`}
          style={
            language === 'en'
              ? {
                  backgroundColor: 'var(--brand-primary)',
                  color: 'var(--brand-on-primary)',
                }
              : undefined
          }
        >
          English
        </button>
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label={language === 'ne' ? 'भाषा परिवर्तन' : 'UI Language Switcher'}
      title={language === 'ne' ? t('lang.switchToEn') : t('lang.switchToNe')}
      className="min-h-[38px] p-0.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] inline-flex items-center gap-0.5 shrink-0"
    >
      <Languages
        className="w-3.5 h-3.5 text-[#57534E] dark:text-[#B4BCC8] ml-1.5 mr-0.5 hidden sm:inline shrink-0"
        aria-hidden="true"
      />
      <button
        type="button"
        onClick={() => setLanguage('ne')}
        aria-pressed={language === 'ne'}
        className={`min-h-[32px] ${
          compact ? 'px-2' : 'px-2.5'
        } py-1 rounded-md text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer`}
        style={
          language === 'ne'
            ? {
                backgroundColor: 'var(--brand-primary)',
                color: 'var(--brand-on-primary)',
              }
            : undefined
        }
      >
        नेपाली
      </button>
      <button
        type="button"
        onClick={() => setLanguage('en')}
        aria-pressed={language === 'en'}
        className={`min-h-[32px] ${
          compact ? 'px-2' : 'px-2.5'
        } py-1 rounded-md text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          language !== 'en'
            ? 'text-[#57534E] dark:text-[#B4BCC8] hover:text-[#1C1917] dark:hover:text-[#F5F3EE]'
            : ''
        }`}
        style={
          language === 'en'
            ? {
                backgroundColor: 'var(--brand-primary)',
                color: 'var(--brand-on-primary)',
              }
            : undefined
        }
      >
        EN
      </button>
    </div>
  );
};
