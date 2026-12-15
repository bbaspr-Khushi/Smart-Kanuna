import React, { useEffect, useRef, useState } from 'react';
import {
  Briefcase,
  Check,
  ChevronDown,
  FileText,
  FolderOpen,
  LogOut,
  Palette,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import {
  WHITE_LABEL_PROFILES,
  WhiteLabelBrandConfig,
} from '../config/whiteLabelConfig';
import { useTranslation } from '../i18n/LanguageContext';
import { ThemeMode } from '../utils/themeUtils';
import { LanguageToggle } from './LanguageToggle';
import { PWAInstallButton } from './PWAInstallButton';
import { ThemeToggle } from './ThemeToggle';

interface HeaderBarProps {
  activeBrand: WhiteLabelBrandConfig;
  savedCount: number;
  pendingSyncCount: number;
  themeMode: ThemeMode;
  isAdminAuthenticated: boolean;
  onToggleTheme: () => void;
  onSelectBrand: (brandId: string) => void;
  onLaunchTool: () => void;
  onOpenOfficeManagement: () => void;
  onOpenSavedDrafts: () => void;
  onOpenSettings: () => void;
  onOpenAdminDashboard: () => void;
  onLogoutAdmin: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  activeBrand,
  savedCount,
  pendingSyncCount,
  themeMode,
  isAdminAuthenticated,
  onToggleTheme,
  onSelectBrand,
  onLaunchTool,
  onOpenOfficeManagement,
  onOpenSavedDrafts,
  onOpenSettings,
  onOpenAdminDashboard,
  onLogoutAdmin,
}) => {
  const { language, t, pick } = useTranslation();
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setSwitcherOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSwitcherOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const primaryFirmName = pick(activeBrand.firmNameNe, activeBrand.firmNameEn);

  return (
    <header className="sticky top-0 z-30 h-14 md:h-16 bg-[#FBF9F5]/95 dark:bg-[#0E1116]/95 backdrop-blur-md border-b border-[#E5DEC9] dark:border-[#2B3340]">
      <div className="max-w-6xl mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#top"
          className="font-editorial text-base sm:text-xl font-semibold tracking-tight text-[#1C1917] dark:text-[#F5F3EE] whitespace-nowrap shrink-0 truncate max-w-[135px] sm:max-w-[240px] focus-visible:outline-2 focus-visible:outline-offset-4 rounded-sm"
          style={{ outlineColor: 'var(--brand-primary)' }}
        >
          {primaryFirmName}
        </a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-5 lg:gap-6 text-sm font-medium text-[#57534E] dark:text-[#B4BCC8]"
        >
          <a
            href="#services"
            className="hover:text-[#1C1917] dark:hover:text-[#F5F3EE] transition-colors whitespace-nowrap shrink-0"
          >
            {t('nav.services')}
          </a>
          <a
            href="#practice-areas"
            className="hover:text-[#1C1917] dark:hover:text-[#F5F3EE] transition-colors whitespace-nowrap shrink-0"
          >
            {t('nav.practiceAreas')}
          </a>
          <a
            href="#consultation"
            className="hover:text-[#1C1917] dark:hover:text-[#F5F3EE] transition-colors whitespace-nowrap shrink-0"
          >
            {t('nav.consultation')}
          </a>
        </nav>

        {/* Zone 3: Language Toggle + Admin indicator + Desktop CTA + Mobile Compact Utilities */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Desktop & Mobile Top Bar Language Toggle (नेपाली | EN) */}
          <LanguageToggle compact />

          {isAdminAuthenticated && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onOpenAdminDashboard}
                title={t('nav.adminModeActive')}
                className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#BBF7D0] dark:border-[#1E4D33] bg-[#F0FDF4] dark:bg-[#132A1F] text-xs font-semibold text-[#166534] dark:text-[#6EE7B7] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden xl:inline">{t('nav.adminModeActive')}</span>
                <span className="xl:hidden">{t('nav.adminShort')}</span>
              </button>
              <button
                type="button"
                onClick={onLogoutAdmin}
                title={t('nav.logoutAdmin')}
                aria-label={t('nav.logoutAdmin')}
                className="hidden sm:inline-flex min-h-[38px] px-2 py-1.5 rounded-lg border border-[#FCA5A5] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2B1416] text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5] items-center justify-center shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Desktop Office Management & Primary CTA */}
          <button
            type="button"
            onClick={onOpenOfficeManagement}
            className="hidden md:inline-flex min-h-[38px] px-3 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] hover:bg-[#F2EDE4] dark:hover:bg-[#212833] text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE] items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Briefcase className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{language === 'ne' ? 'कार्यालय व्यवस्थापन' : 'Office Management'}</span>
          </button>

          <button
            type="button"
            onClick={onLaunchTool}
            className="hidden md:inline-flex min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold items-center gap-1.5 transition-opacity hover:opacity-95 whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              backgroundColor: 'var(--brand-primary)',
              color: 'var(--brand-on-primary)',
            }}
          >
            <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{t('nav.documentTool')}</span>
          </button>

          {/* Mobile Compact Header Controls (<768px where hover dock does not apply) */}
          <div className="flex md:hidden items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onOpenOfficeManagement}
              title={language === 'ne' ? 'कार्यालय व्यवस्थापन' : 'Office Management'}
              aria-label={language === 'ne' ? 'कार्यालय व्यवस्थापन' : 'Office Management'}
              className="min-h-[38px] px-2 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] hover:bg-[#F2EDE4] dark:hover:bg-[#212833] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Briefcase className="w-3.5 h-3.5 text-[#57534E] dark:text-[#B4BCC8] shrink-0" aria-hidden="true" />
            </button>
            <ThemeToggle themeMode={themeMode} onToggle={onToggleTheme} />

            <button
              type="button"
              onClick={onOpenSavedDrafts}
              title={t('nav.drafts')}
              aria-label={t('nav.drafts')}
              className="min-h-[38px] px-2 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] hover:bg-[#F2EDE4] dark:hover:bg-[#212833] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FolderOpen
                className="w-3.5 h-3.5 text-[#57534E] dark:text-[#B4BCC8] shrink-0"
                aria-hidden="true"
              />
              <span className="font-mono tabular-nums text-[11px] text-[#57534E] dark:text-[#8B949E]">
                ({savedCount}
                {pendingSyncCount > 0 ? `·${pendingSyncCount}` : ''})
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              title={t('nav.whiteLabel')}
              aria-label={t('nav.whiteLabel')}
              className="min-h-[38px] px-2 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] hover:bg-[#F2EDE4] dark:hover:bg-[#212833] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Sliders
                className="w-3.5 h-3.5 text-[#57534E] dark:text-[#B4BCC8] shrink-0"
                aria-hidden="true"
              />
            </button>

            <div className="relative shrink-0" ref={menuRef}>
              <button
                type="button"
                onClick={() => setSwitcherOpen((prev) => !prev)}
                aria-expanded={switcherOpen}
                aria-haspopup="listbox"
                aria-label={t('nav.brandSwitcherTitle')}
                className="min-h-[38px] px-2 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] hover:bg-[#F2EDE4] dark:hover:bg-[#212833] text-[#1C1917] dark:text-[#F5F3EE] text-xs font-medium flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2"
                style={{ outlineColor: 'var(--brand-primary)' }}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: activeBrand.theme.primary }}
                  aria-hidden="true"
                />
                <Palette
                  className="w-3.5 h-3.5 text-[#57534E] dark:text-[#B4BCC8] hidden sm:inline shrink-0"
                  aria-hidden="true"
                />
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#57534E] dark:text-[#B4BCC8] transition-transform duration-150 shrink-0 ${
                    switcherOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {switcherOpen && (
                <div
                  role="listbox"
                  aria-label={t('nav.brandSwitcherTitle')}
                  className="absolute right-0 mt-2 w-[300px] sm:w-[340px] rounded-xl bg-white dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] shadow-lg p-2 z-50"
                >
                  <div className="px-2.5 py-2 border-b border-[#EFE9DC] dark:border-[#2B3340] mb-1">
                    <p className="text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                      {t('nav.brandSwitcherTitle')}
                    </p>
                    <p className="text-[11px] text-[#78716C] dark:text-[#8B949E] mt-0.5">
                      {t('nav.brandSwitcherSub')}
                    </p>
                  </div>
                  <div className="space-y-1">
                    {WHITE_LABEL_PROFILES.map((profile) => {
                      const isActive = profile.id === activeBrand.id;
                      const profileLabel = pick(profile.profileLabelNe, profile.profileLabel);
                      const firmPrimary = pick(profile.firmNameNe, profile.firmNameEn);
                      const firmSecondary = pick(profile.firmNameEn, profile.firmNameNe);
                      return (
                        <button
                          key={profile.id}
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          onClick={() => {
                            onSelectBrand(profile.id);
                            setSwitcherOpen(false);
                          }}
                          className={`w-full min-h-[44px] text-left px-3 py-2.5 rounded-lg flex items-start justify-between gap-3 transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-[#F2EDE4] dark:bg-[#1C222B]'
                              : 'hover:bg-[#FBF9F5] dark:hover:bg-[#1C222B]/70'
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <div className="flex items-center gap-1 mt-1 shrink-0" aria-hidden="true">
                              <span
                                className="w-3 h-3 rounded-sm"
                                style={{ backgroundColor: profile.theme.primary }}
                              />
                              <span
                                className="w-2 h-3 rounded-sm"
                                style={{ backgroundColor: profile.theme.secondary }}
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE] truncate">
                                {profileLabel} · {firmPrimary}
                              </div>
                              <div className="text-[11px] text-[#57534E] dark:text-[#B4BCC8] truncate mt-0.5">
                                {firmSecondary}
                              </div>
                              <div className="text-[11px] font-mono tabular-nums text-[#78716C] dark:text-[#8B949E] mt-0.5">
                                {profile.licenseNumber}
                              </div>
                            </div>
                          </div>
                          {isActive && (
                            <Check
                              className="w-4 h-4 shrink-0 mt-1"
                              style={{ color: 'var(--brand-accent-text)' }}
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-2 pt-2 border-t border-[#EFE9DC] dark:border-[#2B3340] flex items-center justify-between gap-2">
                    <PWAInstallButton compact />
                    <button
                      type="button"
                      onClick={() => {
                        setSwitcherOpen(false);
                        onOpenSettings();
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#F2EDE4] dark:bg-[#1C222B] text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE] cursor-pointer"
                    >
                      {t('nav.customizeBrand')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
