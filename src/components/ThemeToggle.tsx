import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTranslation } from '../i18n/LanguageContext';
import { ThemeMode } from '../utils/themeUtils';

interface ThemeToggleProps {
  themeMode: ThemeMode;
  onToggle: () => void;
  showLabel?: boolean;
  fullWidth?: boolean;
  longLabel?: boolean;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  themeMode,
  onToggle,
  showLabel = false,
  fullWidth = false,
  longLabel = false,
}) => {
  const { t } = useTranslation();
  const isDark = themeMode === 'dark';

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? t('theme.toLight') : t('theme.toDark')}
      title={isDark ? t('theme.toLight') : t('theme.toDark')}
      className={`${
        fullWidth
          ? 'w-full min-h-[40px] justify-start px-3'
          : 'min-h-[38px] px-2.5 sm:px-3 justify-center'
      } py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] hover:bg-[#F2EDE4] dark:hover:bg-[#212833] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer`}
    >
      {isDark ? (
        <>
          <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
          <span className={showLabel || fullWidth ? 'inline' : 'hidden sm:inline'}>
            {longLabel ? t('theme.lightMode') : t('theme.light')}
          </span>
        </>
      ) : (
        <>
          <Moon className="w-3.5 h-3.5 text-[#57534E] shrink-0" aria-hidden="true" />
          <span className={showLabel || fullWidth ? 'inline' : 'hidden sm:inline'}>
            {longLabel ? t('theme.darkMode') : t('theme.dark')}
          </span>
        </>
      )}
    </button>
  );
};
