import React, { useEffect, useRef, useState } from 'react';
import {
  Briefcase,
  Check,
  ChevronLeft,
  FolderOpen,
  Palette,
  Pin,
  PinOff,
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

interface RightUtilityDockProps {
  activeBrand: WhiteLabelBrandConfig;
  savedCount: number;
  pendingSyncCount: number;
  themeMode: ThemeMode;
  onToggleTheme: () => void;
  onSelectBrand: (brandId: string) => void;
  onOpenOfficeManagement: () => void;
  onOpenSavedDrafts: () => void;
  onOpenSettings: () => void;
}

export const RightUtilityDock: React.FC<RightUtilityDockProps> = ({
  activeBrand,
  savedCount,
  pendingSyncCount,
  themeMode,
  onToggleTheme,
  onSelectBrand,
  onOpenOfficeManagement,
  onOpenSavedDrafts,
  onOpenSettings,
}) => {
  const { language, t, pick } = useTranslation();
  const [isHovered, setIsHovered] = useState(false);
  const [isFocusedWithin, setIsFocusedWithin] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const dockRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const isExpanded = isHovered || isFocusedWithin || isPinned || switcherOpen;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setSwitcherOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSwitcherOpen(false);
        setIsPinned(false);
        setIsFocusedWithin(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const activeProfileLabel = pick(activeBrand.profileLabelNe, activeBrand.profileLabel);

  return (
    <aside
      aria-label={t('dock.chamberTools')}
      className="fixed right-0 top-1/2 -translate-y-1/2 z-40 hidden md:flex items-center pointer-events-none"
    >
      <div
        ref={dockRef}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onFocusCapture={(event) => {
          try {
            if (
              event.target instanceof HTMLElement &&
              event.target.matches(':focus-visible')
            ) {
              setIsFocusedWithin(true);
            }
          } catch {
            // Ignore selector errors on unsupported environments
          }
        }}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            setIsFocusedWithin(false);
          }
        }}
        className={`flex items-stretch pointer-events-auto transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform ${
          isExpanded ? 'translate-x-0' : 'translate-x-[calc(100%-36px)]'
        }`}
      >
        {/* Slim Vertical Edge Tab Handle (always peeking on the right edge) */}
        <button
          type="button"
          onClick={() => setIsPinned((prev) => !prev)}
          aria-expanded={isExpanded}
          aria-label={isPinned ? t('dock.unpin') : t('dock.pin')}
          title={isPinned ? t('dock.unpin') : t('dock.hoverHint')}
          className="w-9 self-center py-3.5 px-1 rounded-l-xl border border-r-0 border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5]/95 dark:bg-[#161B22]/95 hover:bg-[#F2EDE4] dark:hover:bg-[#212833] backdrop-blur-md shadow-md flex flex-col items-center justify-center gap-2 text-[#57534E] dark:text-[#B4BCC8] transition-colors cursor-pointer"
        >
          <ChevronLeft
            className={`w-3.5 h-3.5 transition-transform duration-200 shrink-0 ${
              isExpanded ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
          <span className="text-[10px] font-semibold uppercase tracking-[0.14em] select-none [writing-mode:vertical-rl] rotate-180">
            {t('dock.toolsVertical')}
          </span>
          {isPinned && (
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ backgroundColor: 'var(--brand-primary)' }}
              aria-hidden="true"
            />
          )}
        </button>

        {/* Vertical Utility Panel */}
        <div className="w-56 p-2.5 rounded-l-xl border border-r-0 border-[#E5DEC9] dark:border-[#2B3340] bg-[#FBF9F5]/95 dark:bg-[#161B22]/95 backdrop-blur-md shadow-xl flex flex-col gap-1.5">
          <div className="flex items-center justify-between px-1 pb-1.5 border-b border-[#EFE9DC] dark:border-[#2B3340]">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#78716C] dark:text-[#8B949E]">
              {t('dock.chamberTools')}
            </span>
            <button
              type="button"
              onClick={() => setIsPinned((prev) => !prev)}
              aria-label={isPinned ? t('dock.unpin') : t('dock.pin')}
              title={isPinned ? t('dock.unpin') : t('dock.pin')}
              className={`p-1 rounded-md text-[#57534E] dark:text-[#B4BCC8] hover:bg-[#EFE9DC] dark:hover:bg-[#212833] transition-colors cursor-pointer ${
                isPinned ? 'text-[#1C1917] dark:text-[#F5F3EE]' : ''
              }`}
            >
              {isPinned ? (
                <PinOff className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Pin className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </div>

          {/* 0. Language Toggle (नेपाली | English) */}
          <LanguageToggle fullWidth />

          {/* 1. Theme Toggle */}
          <ThemeToggle
            themeMode={themeMode}
            onToggle={onToggleTheme}
            fullWidth
            longLabel
          />

          {/* 1b. Office Management Workspace */}
          <button
            type="button"
            onClick={onOpenOfficeManagement}
            className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] hover:bg-[#F2EDE4] dark:hover:bg-[#212833] text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center justify-start gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Briefcase
              className="w-3.5 h-3.5 shrink-0"
              style={{ color: 'var(--brand-accent-text)' }}
              aria-hidden="true"
            />
            <span>{language === 'ne' ? 'कार्यालय व्यवस्थापन' : 'Office Management'}</span>
          </button>

          {/* 2. Saved Drafts & Sync Queue */}
          <button
            type="button"
            onClick={onOpenSavedDrafts}
            title={t('drafts.title')}
            aria-label={t('drafts.title')}
            className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] hover:bg-[#F2EDE4] dark:hover:bg-[#212833] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center justify-between gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <FolderOpen
                className="w-3.5 h-3.5 text-[#57534E] dark:text-[#B4BCC8] shrink-0"
                aria-hidden="true"
              />
              <span>{t('nav.drafts')}</span>
            </span>
            <span className="font-mono tabular-nums text-[11px] text-[#57534E] dark:text-[#8B949E]">
              ({savedCount}
              {pendingSyncCount > 0 ? `·${pendingSyncCount}` : ''})
            </span>
          </button>

          {/* 3. White-Label Settings */}
          <button
            type="button"
            onClick={onOpenSettings}
            title={t('nav.whiteLabel')}
            aria-label={t('nav.whiteLabel')}
            className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] hover:bg-[#F2EDE4] dark:hover:bg-[#212833] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center justify-start gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sliders
              className="w-3.5 h-3.5 text-[#57534E] dark:text-[#B4BCC8] shrink-0"
              aria-hidden="true"
            />
            <span>{t('nav.whiteLabel')}</span>
          </button>

          {/* 4. PWA Install Button */}
          <PWAInstallButton fullWidth />

          {/* 5. White-Label Demo Brand Profile Switcher */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setSwitcherOpen((prev) => !prev)}
              aria-expanded={switcherOpen}
              aria-haspopup="listbox"
              className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] hover:bg-[#F2EDE4] dark:hover:bg-[#212833] text-[#1C1917] dark:text-[#F5F3EE] text-xs font-medium flex items-center justify-between gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{ outlineColor: 'var(--brand-primary)' }}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: activeBrand.theme.primary }}
                  aria-hidden="true"
                />
                <Palette
                  className="w-3.5 h-3.5 text-[#57534E] dark:text-[#B4BCC8] shrink-0"
                  aria-hidden="true"
                />
                <span className="truncate">{activeProfileLabel}</span>
              </span>
              <ChevronLeft
                className={`w-3.5 h-3.5 text-[#57534E] dark:text-[#B4BCC8] transition-transform duration-150 shrink-0 ${
                  switcherOpen ? '-rotate-90' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {switcherOpen && (
              <div
                role="listbox"
                aria-label={t('nav.brandSwitcherTitle')}
                className="absolute right-[calc(100%+10px)] bottom-0 w-[310px] lg:w-[340px] rounded-xl bg-white dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] shadow-xl p-2 z-50"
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
                          <div
                            className="flex items-center gap-1 mt-1 shrink-0"
                            aria-hidden="true"
                          >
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
              </div>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
};
