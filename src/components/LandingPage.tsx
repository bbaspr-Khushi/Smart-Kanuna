import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  FileText,
  Lock,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { WhiteLabelBrandConfig } from '../config/whiteLabelConfig';
import {
  LegalServiceConfig,
  SERVICE_CATEGORY_LABELS_NE,
  ServiceCategory,
} from '../config/servicesConfig';
import { useTranslation } from '../i18n/LanguageContext';
import { sanitizeExternalUrl } from '../utils/whiteLabelUtils';
import { BrandMark } from './BrandMark';

interface LandingPageProps {
  brand: WhiteLabelBrandConfig;
  services: LegalServiceConfig[];
  customLogoText?: string;
  isAdminAuthenticated: boolean;
  onOpenDocumentTool: (serviceId?: string) => void;
  onOpenAdminPortal: () => void;
  onLogoutAdmin: () => void;
}

const BASE_CATEGORY_IDS: ('All' | ServiceCategory)[] = [
  'All',
  'Civic & Court',
  'Property & Tenancy',
  'Translation',
];

export const LandingPage: React.FC<LandingPageProps> = ({
  brand,
  services,
  customLogoText,
  isAdminAuthenticated,
  onOpenDocumentTool,
  onOpenAdminPortal,
  onLogoutAdmin,
}) => {
  const { language, t, pick } = useTranslation();
  const [selectedCategory, setSelectedCategory] = useState<'All' | ServiceCategory>('All');
  const [heroImageFailed, setHeroImageFailed] = useState(false);

  // Consultation form state
  const [fullName, setFullName] = useState('');
  const [contactInput, setContactInput] = useState('');
  const [preferredService, setPreferredService] = useState(
    services[0]?.id ?? 'sifaris'
  );
  const [matterNote, setMatterNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const orderedServices = React.useMemo(() => {
    const orderMap = new Map(
      brand.recommendedServiceIds.map((id, idx) => [id, idx])
    );
    return [...services].sort((a, b) => {
      const idxA = orderMap.get(a.id) ?? 99;
      const idxB = orderMap.get(b.id) ?? 99;
      return idxA - idxB;
    });
  }, [brand.recommendedServiceIds, services]);

  const categoryFilters = React.useMemo(() => {
    const seen = new Set(BASE_CATEGORY_IDS);
    const extras: ('All' | ServiceCategory)[] = [];
    for (const srv of orderedServices) {
      if (!seen.has(srv.category)) {
        seen.add(srv.category);
        extras.push(srv.category);
      }
    }
    return [...BASE_CATEGORY_IDS, ...extras].map((catId) => ({
      id: catId,
      label:
        catId === 'All'
          ? t('landing.catAll')
          : language === 'ne'
          ? SERVICE_CATEGORY_LABELS_NE[catId] ?? catId
          : catId,
    }));
  }, [orderedServices, language, t]);

  const filteredServices: LegalServiceConfig[] =
    selectedCategory === 'All'
      ? orderedServices
      : orderedServices.filter((s) => s.category === selectedCategory);

  const firmPrimary = pick(brand.firmNameNe, brand.firmNameEn);
  const firmSecondary = pick(brand.firmNameEn, brand.firmNameNe);
  const principalPrimary = pick(brand.principalNameNe, brand.principalNameEn);
  const principalSecondary = pick(brand.principalNameEn, brand.principalNameNe);
  const addressPrimary = pick(
    brand.contact.officeAddressNe,
    brand.contact.officeAddressEn
  );
  const addressSecondary = pick(
    brand.contact.officeAddressEn,
    brand.contact.officeAddressNe
  );
  const firmTypeLabel = pick(brand.firmTypeNe, brand.firmType);
  const licenseLabel = pick(brand.licenseLabelNe, brand.licenseLabel);
  const taglineText = pick(brand.taglineNe, brand.tagline);
  const heroSummaryText = pick(brand.heroSummaryNe, brand.heroSummary);
  const officeHoursText = pick(brand.contact.officeHoursNe, brand.contact.officeHours);
  const heroCaptionText = pick(brand.heroVisual.captionNe, brand.heroVisual.caption);
  const aboutBioText = pick(
    brand.aboutBioNe || brand.heroSummaryNe,
    brand.aboutBio || brand.heroSummary
  );
  const disclaimerText = pick(brand.legalDisclaimerNe, brand.legalDisclaimer);

  const whatsappDirectUrl = `https://wa.me/${brand.contact.whatsapp}?text=${encodeURIComponent(
    language === 'ne'
      ? `नमस्ते ${firmPrimary}, मलाई कानुनी परामर्श तथा कागजात मस्यौदाबारे जानकारी चाहिएको छ।`
      : `Namaste ${brand.firmNameEn}, I would like to inquire about legal assistance.`
  )}`;

  const safeGoogleMapsUrl = sanitizeExternalUrl(brand.contact.googleMapsUrl);

  const handleConsultationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = fullName.trim();
    const trimmedContact = contactInput.trim();
    const trimmedNote = matterNote.trim();

    if (trimmedName.length < 2) {
      setFormError(t('landing.errName'));
      return;
    }
    if (trimmedContact.length < 7) {
      setFormError(t('landing.errContact'));
      return;
    }
    if (trimmedNote.length < 10) {
      setFormError(t('landing.errMatter'));
      return;
    }

    setFormError(null);
    const refId = `${brand.logo.monogram}-${String(Date.now()).slice(-5)}`;
    setSubmittedRef(refId);
  };

  const resetConsultationForm = () => {
    setFullName('');
    setContactInput('');
    setMatterNote('');
    setFormError(null);
    setSubmittedRef(null);
  };

  return (
    <main id="top" className="pb-20 md:pb-12">
      {/* 1. HERO SECTION */}
      <section className="border-b border-[#E5DEC9] dark:border-[#2B3340]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            {/* Hero Editorial Copy */}
            <div className="lg:col-span-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-3 mb-5">
                  <BrandMark
                    variant={brand.logo.variant}
                    monogram={brand.logo.monogram}
                    customLogoText={customLogoText}
                    imageUrl={brand.logo.imageUrl}
                    firmName={firmPrimary}
                    className="w-10 h-10"
                  />
                  <div className="text-xs sm:text-sm text-[#57534E] dark:text-[#B4BCC8] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-medium text-[#1C1917] dark:text-[#F5F3EE]">
                      {firmTypeLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-xs">
                      {licenseLabel}: {brand.licenseNumber}
                    </span>
                  </div>
                </div>

                <h1
                  className="font-editorial font-semibold tracking-tight text-[#1C1917] dark:text-[#F5F3EE] text-balance leading-[1.12]"
                  style={{ fontSize: 'clamp(2.05rem, 4.1vw, 3.45rem)' }}
                >
                  {firmPrimary}
                </h1>
                {firmSecondary !== firmPrimary && (
                  <p
                    className="font-editorial text-lg sm:text-2xl font-medium mt-1.5"
                    style={{ color: 'var(--brand-accent-text)' }}
                  >
                    {firmSecondary}
                  </p>
                )}

                <div className="mt-4 pt-4 border-t border-[#E5DEC9] dark:border-[#2B3340] text-sm sm:text-base text-[#1C1917] dark:text-[#F5F3EE] font-medium">
                  <span>{principalPrimary}</span>
                  {principalSecondary !== principalPrimary && (
                    <>
                      <span
                        className="mx-2 text-[#A8A29E] dark:text-[#6E7681]"
                        aria-hidden="true"
                      >
                        /
                      </span>
                      <span className="text-[#57534E] dark:text-[#B4BCC8] font-normal">
                        {principalSecondary}
                      </span>
                    </>
                  )}
                </div>

                <p className="mt-4 text-lg sm:text-xl font-editorial italic text-[#44403C] dark:text-[#D1D5DB] text-balance">
                  “{taglineText}”
                </p>

                <p className="mt-3 text-[15px] sm:text-base leading-relaxed text-[#57534E] dark:text-[#B4BCC8] max-w-2xl">
                  {heroSummaryText}
                </p>
              </div>

              {/* Primary CTA & Secondary Link */}
              <div className="mt-7 pt-6 border-t border-[#EFE9DC] dark:border-[#2B3340] flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={() => onOpenDocumentTool(orderedServices[0]?.id)}
                  className="min-h-[48px] px-6 py-3 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2.5 transition-all duration-150 hover:opacity-95 active:scale-[0.99] whitespace-nowrap shrink-0 cursor-pointer shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2"
                  style={{
                    backgroundColor: 'var(--brand-primary)',
                    color: 'var(--brand-on-primary)',
                    outlineColor: 'var(--brand-primary)',
                  }}
                >
                  <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t('landing.launchTool')}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>

                <a
                  href="#consultation"
                  className="min-h-[48px] px-5 py-3 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] hover:bg-[#F2EDE4] dark:hover:bg-[#1C222B] text-[#1C1917] dark:text-[#F5F3EE] text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>{t('landing.bookConsultation')}</span>
                </a>
              </div>
            </div>

            {/* Hero Editorial Chamber Visual */}
            <div className="lg:col-span-5 flex flex-col">
              <div className="relative flex-1 min-h-[240px] sm:min-h-[300px] lg:min-h-0 rounded-2xl overflow-hidden border border-[#E5DEC9] dark:border-[#2B3340] bg-[#F2EDE4] dark:bg-[#161B22]">
                {!heroImageFailed ? (
                  <img
                    key={brand.heroVisual.imageUrl}
                    src={brand.heroVisual.imageUrl}
                    alt={brand.heroVisual.alt}
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImageFailed(true)}
                    className="w-full h-full lg:h-full object-cover aspect-[4/3] lg:aspect-auto"
                  />
                ) : (
                  <div
                    className="w-full h-full min-h-[260px] flex flex-col items-center justify-center p-6 text-center"
                    style={{ backgroundColor: 'var(--brand-tint)' }}
                  >
                    <Scale
                      className="w-10 h-10 mb-3"
                      style={{ color: 'var(--brand-accent-text)' }}
                      aria-hidden="true"
                    />
                    <p className="font-editorial text-xl font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                      {firmPrimary}
                    </p>
                    {firmSecondary !== firmPrimary && (
                      <p className="text-sm text-[#57534E] dark:text-[#B4BCC8] mt-1">
                        {firmSecondary}
                      </p>
                    )}
                  </div>
                )}
              </div>
              <p className="mt-2.5 text-xs text-[#78716C] dark:text-[#8B949E] font-serif italic">
                {heroCaptionText}
              </p>
            </div>
          </div>

          {/* Operational Trust Strip (Full-Width below hero split) */}
          <div className="mt-8 pt-6 border-t border-[#E5DEC9] dark:border-[#2B3340] grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
            <div>
              <p className="text-xs text-[#78716C] dark:text-[#8B949E]">
                {t('landing.practiceStanding')}
              </p>
              <p className="mt-1 text-sm font-medium text-[#1C1917] dark:text-[#F5F3EE] tabular-nums">
                {t('common.est')} {brand.establishedYear} · {brand.licenseNumber}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#78716C] dark:text-[#8B949E]">
                {t('landing.chamberHours')}
              </p>
              <p className="mt-1 text-sm font-medium text-[#1C1917] dark:text-[#F5F3EE] tabular-nums">
                {officeHoursText}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#78716C] dark:text-[#8B949E]">
                {t('landing.directLine')}
              </p>
              <p className="mt-1 text-sm font-medium text-[#1C1917] dark:text-[#F5F3EE] tabular-nums">
                {brand.contact.phone}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. CENTRALIZED SERVICES & DOCUMENT TOOL GRID */}
      <section id="services" className="py-12 sm:py-16 border-b border-[#E5DEC9] dark:border-[#2B3340]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-8">
            <div>
              <p className="text-xs font-medium text-[#78716C] dark:text-[#8B949E]">
                {t('landing.servicesEyebrow')}
              </p>
              <h2 className="font-editorial text-2xl sm:text-4xl font-semibold text-[#1C1917] dark:text-[#F5F3EE] mt-1 text-balance">
                {t('landing.servicesHeading')}
              </h2>
              <p className="mt-2 text-sm sm:text-[15px] text-[#57534E] dark:text-[#B4BCC8] max-w-2xl">
                {t('landing.servicesSub')}
              </p>
            </div>

            {/* Interactive Category Filter Control */}
            <div
              role="tablist"
              aria-label={t('landing.servicesEyebrow')}
              className="flex items-center gap-1 p-1 bg-[#F2EDE4] dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] rounded-xl overflow-x-auto max-w-full"
            >
              {categoryFilters.map((cat) => {
                const active = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#1C222B] text-[#1C1917] dark:text-[#F5F3EE] shadow-xs'
                        : 'text-[#57534E] dark:text-[#B4BCC8] hover:text-[#1C1917] dark:hover:text-[#F5F3EE]'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Asymmetric Bento / Editorial Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredServices.map((service, index) => {
              const isLeadCard = index === 0 && filteredServices.length >= 4;
              const titlePrimary = pick(service.titleNe, service.titleEn);
              const titleSecondary = pick(service.titleEn, service.titleNe);
              const categoryLabel =
                language === 'ne'
                  ? service.categoryNe || SERVICE_CATEGORY_LABELS_NE[service.category] || service.category
                  : service.category;
              const turnaroundLabel = pick(service.turnaroundNe, service.turnaround);
              const summaryLabel = pick(service.summaryNe, service.summary);
              const feeLabel = pick(service.feeEstimateNe, service.feeEstimate);

              return (
                <article
                  key={service.id}
                  className={`bg-white dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] rounded-2xl p-5 sm:p-6 flex flex-col justify-between transition-colors hover:border-[#CFC4AE] dark:hover:border-[#3D4759] ${
                    isLeadCard ? 'md:col-span-2 lg:col-span-2' : ''
                  }`}
                >
                  <div>
                    {/* Unboxed Metadata Line (Zero Pill Discipline) */}
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#78716C] dark:text-[#8B949E] tabular-nums">
                      <span className="font-mono font-medium text-[#57534E] dark:text-[#B4BCC8]">
                        {service.code}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{categoryLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{turnaroundLabel}</span>
                      {service.hasSampleTemplate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span style={{ color: 'var(--brand-accent-text)' }}>
                            {t('common.sampleTemplate')}
                          </span>
                        </>
                      )}
                    </div>

                    <h3 className="font-editorial text-xl sm:text-2xl font-semibold text-[#1C1917] dark:text-[#F5F3EE] mt-2.5 text-balance">
                      {titlePrimary}
                    </h3>
                    {titleSecondary !== titlePrimary && (
                      <p
                        className="text-sm font-medium mt-0.5"
                        style={{ color: 'var(--brand-accent-text)' }}
                      >
                        {titleSecondary}
                      </p>
                    )}

                    <p className="mt-3 text-sm leading-relaxed text-[#57534E] dark:text-[#B4BCC8]">
                      {summaryLabel}
                    </p>
                  </div>

                  <div className="mt-5 pt-4 border-t border-[#EFE9DC] dark:border-[#2B3340] flex items-center justify-between gap-3">
                    <div>
                      <span className="block text-[11px] text-[#78716C] dark:text-[#8B949E]">
                        {t('landing.standardFee')}
                      </span>
                      <span className="text-xs sm:text-sm font-mono font-medium text-[#1C1917] dark:text-[#F5F3EE] tabular-nums">
                        {feeLabel}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenDocumentTool(service.id)}
                      className="min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2"
                      style={{
                        backgroundColor: 'var(--brand-tint)',
                        color: 'var(--brand-accent-text)',
                        outlineColor: 'var(--brand-primary)',
                      }}
                    >
                      <span>{t('landing.openDraftTool')}</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. DEDICATED ABOUT CHAMBER CARD & PRACTICE AREAS */}
      <section id="practice-areas" className="py-12 sm:py-16 bg-[#F2EDE4]/65 dark:bg-[#13171E] border-b border-[#E5DEC9] dark:border-[#2B3340]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
          {/* Dedicated About Chamber Card */}
          <div
            id="about-chamber"
            className="bg-white dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start"
          >
            <div className="lg:col-span-8 space-y-3">
              <p className="text-xs font-medium text-[#78716C] dark:text-[#8B949E]">
                {t('landing.aboutEyebrow')}
              </p>
              <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1C1917] dark:text-[#F5F3EE] text-balance">
                {firmPrimary}
              </h2>
              <p className="text-sm sm:text-[15px] leading-relaxed text-[#57534E] dark:text-[#B4BCC8] whitespace-pre-line">
                {aboutBioText}
              </p>
            </div>

            <dl className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-[#EFE9DC] dark:border-[#2B3340] pt-4 lg:pt-0 lg:pl-6 space-y-3 text-xs">
              <div>
                <dt className="text-[#78716C] dark:text-[#8B949E]">
                  {t('landing.principalCounsel')}
                </dt>
                <dd className="font-medium text-[#1C1917] dark:text-[#F5F3EE] mt-0.5">
                  {principalPrimary}
                </dd>
              </div>
              <div>
                <dt className="text-[#78716C] dark:text-[#8B949E]">{licenseLabel}</dt>
                <dd className="font-mono font-medium text-[#1C1917] dark:text-[#F5F3EE] mt-0.5 tabular-nums">
                  {brand.licenseNumber} · {t('common.est')} {brand.establishedYear}
                </dd>
              </div>
              <div>
                <dt className="text-[#78716C] dark:text-[#8B949E]">
                  {t('landing.location')}
                </dt>
                <dd className="font-medium text-[#1C1917] dark:text-[#F5F3EE] mt-0.5">
                  {addressPrimary}
                </dd>
              </div>
            </dl>
          </div>

          {/* Practice Areas Header & List */}
          <div>
            <div className="max-w-2xl mb-6 sm:mb-8">
              <p className="text-xs font-medium text-[#78716C] dark:text-[#8B949E]">
                {t('landing.practiceEyebrow')}
              </p>
              <h2 className="font-editorial text-2xl sm:text-4xl font-semibold text-[#1C1917] dark:text-[#F5F3EE] mt-1 text-balance">
                {t('landing.practiceHeading')}
              </h2>
            </div>

            {brand.practiceAreas.length === 0 ? (
              <div className="rounded-2xl bg-[#FBF9F5] dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] p-6 text-sm text-[#57534E] dark:text-[#B4BCC8]">
                {t('landing.practiceEmpty')}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {brand.practiceAreas.map((area, idx) => {
                  const areaPrimary = pick(area.titleNe, area.titleEn);
                  const areaSecondary = pick(area.titleEn, area.titleNe);
                  const areaDesc = pick(area.descriptionNe, area.description);
                  const areaJurisdiction = pick(area.jurisdictionNoteNe, area.jurisdictionNote);
                  return (
                    <div
                      key={`${area.index}-${idx}`}
                      className="bg-[#FBF9F5] dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] rounded-2xl p-5 sm:p-6 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-baseline justify-between gap-4">
                          <span
                            className="font-editorial text-2xl font-semibold tabular-nums"
                            style={{ color: 'var(--brand-secondary-text)' }}
                          >
                            {area.index}
                          </span>
                          <span className="text-xs text-[#78716C] dark:text-[#8B949E]">
                            {areaJurisdiction}
                          </span>
                        </div>
                        <h3 className="font-editorial text-xl sm:text-2xl font-semibold text-[#1C1917] dark:text-[#F5F3EE] mt-2">
                          {areaPrimary}
                        </h3>
                        {areaSecondary !== areaPrimary && (
                          <p className="text-sm text-[#57534E] dark:text-[#B4BCC8] mt-0.5">
                            {areaSecondary}
                          </p>
                        )}
                        <p className="mt-3 text-sm leading-relaxed text-[#57534E] dark:text-[#B4BCC8]">
                          {areaDesc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4. CONSULTATION, CONTACT & STATUTORY LEGAL DISCLAIMER */}
      <section id="consultation" className="py-12 sm:py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
            {/* Left Column: Direct Contact Channels + Legal Disclaimer */}
            <div className="lg:col-span-5 flex flex-col justify-between gap-6">
              <div>
                <p className="text-xs font-medium text-[#78716C] dark:text-[#8B949E]">
                  {t('landing.consultEyebrow')}
                </p>
                <h2 className="font-editorial text-2xl sm:text-4xl font-semibold text-[#1C1917] dark:text-[#F5F3EE] mt-1 text-balance">
                  {t('landing.consultHeading')}
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-[#57534E] dark:text-[#B4BCC8]">
                  {t('landing.consultSub')}
                </p>

                <dl className="mt-6 space-y-4 border-t border-[#E5DEC9] dark:border-[#2B3340] pt-5 text-sm">
                  <div className="flex items-start gap-3">
                    <Phone className="w-4 h-4 mt-0.5 shrink-0 text-[#57534E] dark:text-[#B4BCC8]" aria-hidden="true" />
                    <div>
                      <dt className="text-xs text-[#78716C] dark:text-[#8B949E]">
                        {t('landing.telephone')}
                      </dt>
                      <dd className="font-medium text-[#1C1917] dark:text-[#F5F3EE] tabular-nums">
                        <a
                          href={`tel:${brand.contact.phone.replace(/[^+\d]/g, '')}`}
                          className="hover:underline"
                        >
                          {brand.contact.phone}
                        </a>
                      </dd>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Mail className="w-4 h-4 mt-0.5 shrink-0 text-[#57534E] dark:text-[#B4BCC8]" aria-hidden="true" />
                    <div>
                      <dt className="text-xs text-[#78716C] dark:text-[#8B949E]">
                        {t('landing.email')}
                      </dt>
                      <dd className="font-medium text-[#1C1917] dark:text-[#F5F3EE] break-all">
                        <a href={`mailto:${brand.contact.email}`} className="hover:underline">
                          {brand.contact.email}
                        </a>
                      </dd>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <MapPin className="w-4 h-4 mt-0.5 shrink-0 text-[#57534E] dark:text-[#B4BCC8]" aria-hidden="true" />
                    <div>
                      <dt className="text-xs text-[#78716C] dark:text-[#8B949E]">
                        {t('landing.officeAddress')}
                      </dt>
                      <dd className="font-medium text-[#1C1917] dark:text-[#F5F3EE]">
                        {addressPrimary}
                      </dd>
                      {addressSecondary !== addressPrimary && (
                        <dd className="text-xs text-[#57534E] dark:text-[#B4BCC8] mt-0.5">
                          {addressSecondary}
                        </dd>
                      )}
                      {safeGoogleMapsUrl && (
                        <dd className="mt-1.5">
                          <a
                            href={safeGoogleMapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium hover:underline"
                            style={{ color: 'var(--brand-accent-text)' }}
                          >
                            <span>{t('landing.openMaps')}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                          </a>
                        </dd>
                      )}
                    </div>
                  </div>
                </dl>

                {/* Direct WhatsApp + Social Links */}
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <a
                    href={whatsappDirectUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
                    style={{
                      backgroundColor: 'var(--brand-primary)',
                      color: 'var(--brand-on-primary)',
                    }}
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t('landing.messageWhatsapp')}</span>
                  </a>

                  {brand.socialLinks.map((social) => (
                    <a
                      key={social.platform}
                      href={social.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] hover:bg-[#F2EDE4] dark:hover:bg-[#1C222B] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>{social.platform}</span>
                      <ExternalLink className="w-3 h-3 text-[#78716C] dark:text-[#8B949E]" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>

              {/* Legal Disclaimer Box */}
              <div className="rounded-2xl bg-[#F2EDE4] dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] p-4 sm:p-5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                  <ShieldCheck
                    className="w-4 h-4 shrink-0"
                    style={{ color: 'var(--brand-secondary-text)' }}
                    aria-hidden="true"
                  />
                  <span>{t('landing.disclaimerTitle')}</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#57534E] dark:text-[#B4BCC8]">
                  {disclaimerText}
                </p>
              </div>
            </div>

            {/* Right Column: Interactive Consultation Request Form */}
            <div className="lg:col-span-7">
              <div className="bg-white dark:bg-[#161B22] border border-[#E5DEC9] dark:border-[#2B3340] rounded-2xl p-5 sm:p-8">
                <h3 className="font-editorial text-xl sm:text-2xl font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                  {t('landing.formTitle')}
                </h3>
                <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#B4BCC8] mt-1">
                  {t('landing.formSub')} ({officeHoursText})
                </p>

                {submittedRef ? (
                  <div className="mt-6 rounded-xl bg-[#F2EDE4] dark:bg-[#1C222B] border border-[#E5DEC9] dark:border-[#2B3340] p-5 sm:p-6">
                    <div className="flex items-start gap-3">
                      <CheckCircle2
                        className="w-5 h-5 shrink-0 mt-0.5"
                        style={{ color: 'var(--brand-accent-text)' }}
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
                          {t('landing.consultRecorded')}
                        </p>
                        <p className="text-xs text-[#57534E] dark:text-[#B4BCC8] mt-1">
                          {t('landing.referenceId')}{' '}
                          <span className="font-mono font-medium text-[#1C1917] dark:text-[#F5F3EE] tabular-nums">
                            {submittedRef}
                          </span>{' '}
                          · {t('landing.preparedFor')} {firmPrimary}
                        </p>
                        <p className="text-xs text-[#57534E] dark:text-[#B4BCC8] mt-2 leading-relaxed">
                          {t('landing.consultThanks', { name: fullName })}
                        </p>
                        <div className="mt-4 flex flex-wrap gap-3">
                          <button
                            type="button"
                            onClick={() => onOpenDocumentTool(preferredService)}
                            className="min-h-[42px] px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                            style={{
                              backgroundColor: 'var(--brand-primary)',
                              color: 'var(--brand-on-primary)',
                            }}
                          >
                            {t('landing.launchTool')}
                          </button>
                          <button
                            type="button"
                            onClick={resetConsultationForm}
                            className="min-h-[42px] px-4 py-2 rounded-lg border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] hover:bg-[#FBF9F5] dark:hover:bg-[#1C222B] cursor-pointer"
                          >
                            {t('landing.submitAnother')}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleConsultationSubmit} className="mt-6 space-y-4" noValidate>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="consult-name"
                          className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                        >
                          {t('landing.fullName')}
                        </label>
                        <input
                          id="consult-name"
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder={t('landing.fullNamePh')}
                          className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE] placeholder:text-[#A8A29E] dark:placeholder:text-[#6E7681] focus:outline-none focus:bg-white dark:focus:bg-[#12171F] focus:border-[#1C1917] dark:focus:border-[#94A3B8]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="consult-contact"
                          className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                        >
                          {t('landing.contactLabel')}
                        </label>
                        <input
                          id="consult-contact"
                          type="text"
                          value={contactInput}
                          onChange={(e) => setContactInput(e.target.value)}
                          placeholder={t('landing.contactPh')}
                          className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE] placeholder:text-[#A8A29E] dark:placeholder:text-[#6E7681] focus:outline-none focus:bg-white dark:focus:bg-[#12171F] focus:border-[#1C1917] dark:focus:border-[#94A3B8]"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="consult-service"
                        className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                      >
                        {t('landing.serviceNeeded')}
                      </label>
                      <select
                        id="consult-service"
                        value={preferredService}
                        onChange={(e) => setPreferredService(e.target.value)}
                        className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE] focus:outline-none focus:bg-white dark:focus:bg-[#12171F] focus:border-[#1C1917] dark:focus:border-[#94A3B8]"
                      >
                        {services.map((service) => {
                          const sPrimary = pick(service.titleNe, service.titleEn);
                          const sSecondary = pick(service.titleEn, service.titleNe);
                          return (
                            <option key={service.id} value={service.id}>
                              {sSecondary !== sPrimary
                                ? `${sPrimary} — ${sSecondary}`
                                : sPrimary}
                            </option>
                          );
                        })}
                        <option value="general-counsel">{t('landing.generalConsult')}</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="consult-matter"
                        className="block text-xs font-medium text-[#1C1917] dark:text-[#F5F3EE] mb-1.5"
                      >
                        {t('landing.matterSummary')}
                      </label>
                      <textarea
                        id="consult-matter"
                        rows={4}
                        value={matterNote}
                        onChange={(e) => setMatterNote(e.target.value)}
                        placeholder={t('landing.matterPh')}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-[#FBF9F5] dark:bg-[#0E1116] text-sm text-[#1C1917] dark:text-[#F5F3EE] placeholder:text-[#A8A29E] dark:placeholder:text-[#6E7681] focus:outline-none focus:bg-white dark:focus:bg-[#12171F] focus:border-[#1C1917] dark:focus:border-[#94A3B8]"
                      />
                    </div>

                    {formError && (
                      <p role="alert" className="text-xs font-medium text-[#991B1B] dark:text-[#FCA5A5]">
                        {formError}
                      </p>
                    )}

                    <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <span className="text-xs text-[#78716C] dark:text-[#8B949E]">
                        {t('landing.confidentialNote')}
                      </span>
                      <button
                        type="submit"
                        className="min-h-[46px] px-6 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-95 cursor-pointer whitespace-nowrap shrink-0"
                        style={{
                          backgroundColor: 'var(--brand-primary)',
                          color: 'var(--brand-on-primary)',
                        }}
                      >
                        <span>{t('landing.submitConsult')}</span>
                        <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* QUIET FOOTER WITH SUBTLE ADMIN PORTAL ACCESS */}
      <footer className="border-t border-[#E5DEC9] dark:border-[#2B3340] bg-[#F2EDE4]/50 dark:bg-[#13171E] py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#57534E] dark:text-[#B4BCC8]">
          <div>
            <span className="font-editorial text-base font-semibold text-[#1C1917] dark:text-[#F5F3EE]">
              {firmPrimary}
            </span>
            {firmSecondary !== firmPrimary && (
              <>
                <span className="mx-2 text-[#A8A29E] dark:text-[#6E7681]" aria-hidden="true">
                  ·
                </span>
                <span>{firmSecondary}</span>
              </>
            )}
            <p className="mt-1 font-mono text-[11px] text-[#78716C] dark:text-[#8B949E] tabular-nums">
              {licenseLabel}: {brand.licenseNumber} · {addressPrimary}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <a href="#services" className="hover:text-[#1C1917] dark:hover:text-[#F5F3EE]">
              {t('nav.services')}
            </a>
            <a href="#about-chamber" className="hover:text-[#1C1917] dark:hover:text-[#F5F3EE]">
              {t('footer.about')}
            </a>
            <a href="#practice-areas" className="hover:text-[#1C1917] dark:hover:text-[#F5F3EE]">
              {t('nav.practiceAreas')}
            </a>
            <a href="#consultation" className="hover:text-[#1C1917] dark:hover:text-[#F5F3EE]">
              {t('nav.consultation')}
            </a>
            {safeGoogleMapsUrl && (
              <a
                href={safeGoogleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-[#1C1917] dark:hover:text-[#F5F3EE]"
              >
                <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{t('footer.googleMaps')}</span>
              </a>
            )}

            {isAdminAuthenticated ? (
              <div className="inline-flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onOpenAdminPortal}
                  className="inline-flex items-center gap-1 font-medium text-[#166534] dark:text-[#6EE7B7] hover:underline cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('footer.adminDashboard')}</span>
                </button>
                <span className="text-[#A8A29E] dark:text-[#6E7681]" aria-hidden="true">
                  ·
                </span>
                <button
                  type="button"
                  onClick={onLogoutAdmin}
                  className="inline-flex items-center gap-1 text-[#991B1B] dark:text-[#FCA5A5] hover:underline cursor-pointer"
                >
                  <LogOut className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>{t('footer.logoutAdmin')}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenAdminPortal}
                className="inline-flex items-center gap-1 text-[#78716C] dark:text-[#8B949E] hover:text-[#1C1917] dark:hover:text-[#F5F3EE] transition-colors cursor-pointer"
              >
                <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{t('footer.adminPortal')}</span>
              </button>
            )}

            <span className="text-[#78716C] dark:text-[#8B949E]">
              © {new Date().getFullYear()} {firmPrimary}
            </span>
          </div>
        </div>
      </footer>

      {/* MOBILE THUMB-ZONE BOTTOM BAR */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-[#FBF9F5]/95 dark:bg-[#0E1116]/95 backdrop-blur-md border-t border-[#E5DEC9] dark:border-[#2B3340] px-4 flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => onOpenDocumentTool(orderedServices[0]?.id)}
          className="flex-1 h-10 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          style={{
            backgroundColor: 'var(--brand-primary)',
            color: 'var(--brand-on-primary)',
          }}
        >
          <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{t('landing.launchTool')}</span>
        </button>
        <a
          href={whatsappDirectUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t('landing.messageWhatsapp')}
          className="h-10 px-3.5 rounded-xl border border-[#D8CFBE] dark:border-[#2B3340] bg-white dark:bg-[#161B22] text-[#1C1917] dark:text-[#F5F3EE] text-xs font-medium inline-flex items-center justify-center gap-1.5 shrink-0"
        >
          <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{t('mobile.whatsapp')}</span>
        </a>
      </div>
    </main>
  );
};
