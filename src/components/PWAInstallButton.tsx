import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useTranslation } from '../i18n/LanguageContext';

interface PWAInstallButtonProps {
  compact?: boolean;
  fullWidth?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  fullWidth = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const { t } = useTranslation();

  if (isInstalled) {
    return null;
  }

  const buttonClasses = `${
    fullWidth
      ? 'w-full min-h-[40px] justify-start px-3'
      : 'min-h-[38px] px-3 justify-center'
  } py-1.5 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] hover:bg-[#F2EDE4] dark:hover:bg-[#212833] text-xs text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer`;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`${buttonClasses} font-semibold`}
      >
        <Download
          className="w-3.5 h-3.5 shrink-0"
          style={{ color: 'var(--brand-accent-text)' }}
          aria-hidden="true"
        />
        <span>{compact ? t('pwa.install') : t('pwa.installApp')}</span>
      </button>
    );
  }

  const modalContent =
    showGuide && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-guide-title"
          >
            <div className="w-full max-w-sm rounded-2xl bg-[#FBF9F5] dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] p-6 shadow-xl text-[#1C1917] dark:text-[#F5F3EE]">
              <div className="flex items-start justify-between gap-3">
                <h3
                  id="pwa-install-guide-title"
                  className="font-editorial text-xl font-semibold text-[#1C1917] dark:text-[#F5F3EE]"
                >
                  {t('pwa.guideTitle')}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label={t('common.close')}
                  className="min-h-[36px] min-w-[36px] rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] flex items-center justify-center text-[#1C1917] dark:text-[#F5F3EE] cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {isIOS ? (
                <div className="mt-3 text-sm text-[#44403C] dark:text-[#B4BCC8] space-y-2 leading-relaxed">
                  <p>{t('pwa.iosIntro')}</p>
                  <ol className="list-decimal list-inside space-y-1 text-xs sm:text-sm">
                    <li>{t('pwa.iosStep1')}</li>
                    <li>{t('pwa.iosStep2')}</li>
                    <li>{t('pwa.iosStep3')}</li>
                  </ol>
                </div>
              ) : (
                <div className="mt-3 text-sm text-[#44403C] dark:text-[#B4BCC8] space-y-2 leading-relaxed">
                  <p>{t('pwa.desktopIntro')}</p>
                  <p className="text-xs text-[#57534E] dark:text-[#8B949E]">
                    {t('pwa.desktopStep')}
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--brand-primary)',
                  color: 'var(--brand-on-primary)',
                }}
              >
                {t('pwa.gotIt')}
              </button>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={`${buttonClasses} font-medium`}
      >
        <Smartphone
          className="w-3.5 h-3.5 shrink-0 text-[#57534E] dark:text-[#B4BCC8]"
          aria-hidden="true"
        />
        <span>
          {compact
            ? t('pwa.install')
            : isIOS
            ? t('pwa.addToHome')
            : t('pwa.installApp')}
        </span>
      </button>

      {modalContent}
    </>
  );
};
