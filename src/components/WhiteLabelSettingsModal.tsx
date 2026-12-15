import React, { useEffect, useState } from 'react';
import { Check, RotateCcw, Sliders, X } from 'lucide-react';
import { WhiteLabelBrandConfig } from '../config/whiteLabelConfig';
import { useTranslation } from '../i18n/LanguageContext';
import { BrandOverrideRecord } from '../storage/offlineDb';

interface WhiteLabelSettingsModalProps {
  isOpen: boolean;
  baseBrand: WhiteLabelBrandConfig;
  currentOverride: BrandOverrideRecord | null;
  onSaveOverride: (record: BrandOverrideRecord) => Promise<void>;
  onResetOverride: (brandId: string) => Promise<void>;
  onClose: () => void;
}

const COLOR_SWATCHES = [
  { label: 'Crimson Seal', hex: '#8B1E24' },
  { label: 'Lapis Navy', hex: '#16324F' },
  { label: 'Forest Civic', hex: '#1B4D3E' },
  { label: 'Royal Indigo', hex: '#2E2B5F' },
  { label: 'Antique Ink', hex: '#292524' },
];

export const WhiteLabelSettingsModal: React.FC<WhiteLabelSettingsModalProps> = ({
  isOpen,
  baseBrand,
  currentOverride,
  onSaveOverride,
  onResetOverride,
  onClose,
}) => {
  const { t, pick } = useTranslation();
  const [firmNameEn, setFirmNameEn] = useState('');
  const [firmNameNe, setFirmNameNe] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#8B1E24');
  const [logoText, setLogoText] = useState('');
  const [officeAddressEn, setOfficeAddressEn] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setFirmNameEn(currentOverride?.firmNameEn ?? baseBrand.firmNameEn);
    setFirmNameNe(currentOverride?.firmNameNe ?? baseBrand.firmNameNe);
    setPrimaryColor(currentOverride?.primaryColor ?? baseBrand.theme.primary);
    setLogoText(currentOverride?.logoText ?? baseBrand.logo.monogram);
    setOfficeAddressEn(
      currentOverride?.officeAddressEn ?? baseBrand.contact.officeAddressEn
    );
  }, [isOpen, baseBrand, currentOverride]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveOverride({
        ...currentOverride,
        brandId: baseBrand.id,
        firmNameEn: firmNameEn.trim() || baseBrand.firmNameEn,
        firmNameNe: firmNameNe.trim() || baseBrand.firmNameNe,
        primaryColor: /^#[0-9A-Fa-f]{6}$/.test(primaryColor.trim())
          ? primaryColor.trim()
          : baseBrand.theme.primary,
        logoText: logoText.trim() || baseBrand.logo.monogram,
        logoMode:
          currentOverride?.logoMode === 'image' && currentOverride.logoImageUrl
            ? 'image'
            : 'text',
        officeAddressEn:
          officeAddressEn.trim() || baseBrand.contact.officeAddressEn,
        updatedAt: new Date().toISOString(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setSaving(true);
    try {
      await onResetOverride(baseBrand.id);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="whitelabel-settings-title"
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#FBF9F5] dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] shadow-2xl p-5 sm:p-6 text-[#1C1917] dark:text-[#F5F3EE]">
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#E5DEC9] dark:border-[#2B3340]">
          <div>
            <div className="flex items-center gap-2">
              <Sliders
                className="w-4 h-4 shrink-0"
                style={{ color: 'var(--brand-accent-text)' }}
                aria-hidden="true"
              />
              <h2
                id="whitelabel-settings-title"
                className="font-editorial text-2xl font-semibold text-[#1C1917] dark:text-[#F5F3EE]"
              >
                {t('wlModal.title')}
              </h2>
            </div>
            <p className="text-xs text-[#57534E] dark:text-[#B4BCC8] mt-0.5">
              {t('wlModal.subtitle')}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="min-h-[40px] min-w-[40px] rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#232A36] flex items-center justify-center text-[#1C1917] dark:text-[#F5F3EE] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Live Mini Preview Strip */}
        <div className="mt-4 rounded-xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#0E1116] p-3.5 flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-lg border flex items-center justify-center font-editorial font-bold text-xs tracking-wider uppercase shrink-0"
            style={{
              backgroundColor: `${primaryColor}20`,
              borderColor: primaryColor,
              color: 'var(--brand-accent-text)',
            }}
          >
            {(logoText || baseBrand.logo.monogram).slice(0, 5)}
          </div>
          <div className="min-w-0">
            <p className="font-editorial text-base font-semibold text-[#1C1917] dark:text-[#F5F3EE] truncate">
              {pick(firmNameNe || baseBrand.firmNameNe, firmNameEn || baseBrand.firmNameEn)}
            </p>
            <p className="text-[11px] text-[#57534E] dark:text-[#8B949E] truncate">
              {pick(baseBrand.contact.officeAddressNe, officeAddressEn || baseBrand.contact.officeAddressEn)}
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="wl-firm-en"
              className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
            >
              {t('wlModal.firmEn')}
            </label>
            <input
              id="wl-firm-en"
              type="text"
              value={firmNameEn}
              onChange={(e) => setFirmNameEn(e.target.value)}
              placeholder="e.g., Kathmandu Civic Law Associates"
              required
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE]"
            />
          </div>

          <div>
            <label
              htmlFor="wl-firm-ne"
              className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
            >
              {t('wlModal.firmNe')}
            </label>
            <input
              id="wl-firm-ne"
              type="text"
              value={firmNameNe}
              onChange={(e) => setFirmNameNe(e.target.value)}
              placeholder="जस्तै: काठमाडौं नागरिक कानुनी कक्ष"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="wl-logo-text"
                className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
              >
                {t('wlModal.logoText')}
              </label>
              <input
                id="wl-logo-text"
                type="text"
                maxLength={6}
                value={logoText}
                onChange={(e) => setLogoText(e.target.value)}
                placeholder="e.g., KL"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#0E1116] text-sm font-semibold uppercase text-[#1C1917] dark:text-[#F5F3EE]"
              />
            </div>

            <div>
              <label
                htmlFor="wl-color-hex"
                className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
              >
                {t('wlModal.primaryColor')}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  aria-label={t('wlModal.primaryColor')}
                  value={
                    /^#[0-9A-Fa-f]{6}$/.test(primaryColor)
                      ? primaryColor
                      : baseBrand.theme.primary
                  }
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="w-11 h-11 p-1 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#0E1116] cursor-pointer shrink-0"
                />
                <input
                  id="wl-color-hex"
                  type="text"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  placeholder="#8B1E24"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#0E1116] text-sm font-mono text-[#1C1917] dark:text-[#F5F3EE]"
                />
              </div>
            </div>
          </div>

          {/* Curated Swatches */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-[#78716C] dark:text-[#8B949E]">
              {t('wlModal.quickColors')}
            </span>
            {COLOR_SWATCHES.map((sw) => (
              <button
                key={sw.hex}
                type="button"
                onClick={() => setPrimaryColor(sw.hex)}
                aria-label={sw.label}
                className="w-7 h-7 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] cursor-pointer transition-transform hover:scale-105"
                style={{ backgroundColor: sw.hex }}
              />
            ))}
          </div>

          <div>
            <label
              htmlFor="wl-address"
              className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
            >
              {t('wlModal.address')}
            </label>
            <input
              id="wl-address"
              type="text"
              value={officeAddressEn}
              onChange={(e) => setOfficeAddressEn(e.target.value)}
              placeholder="e.g., Maitighar Mandala, Ward-11, Kathmandu"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE]"
            />
          </div>

          <div className="pt-4 border-t border-[#E5DEC9] dark:border-[#2B3340] flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => void handleReset()}
              disabled={saving}
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#1C222B] hover:bg-[#F2EDE4] dark:hover:bg-[#232A36] text-xs font-medium text-[#57534E] dark:text-[#B4BCC8] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t('wlModal.resetDefaults')}</span>
            </button>

            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              style={{
                backgroundColor: primaryColor,
                color: '#FFFFFF',
              }}
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>{t('wlModal.savePreview')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
