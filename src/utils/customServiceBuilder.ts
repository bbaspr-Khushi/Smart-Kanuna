import {
  ClientContextData,
  LegalServiceConfig,
  PreviewOutputLanguage,
  SERVICE_CATEGORY_LABELS_NE,
  ServiceCategory,
  ServiceIntakeField,
} from '../config/servicesConfig';
import { WhiteLabelBrandConfig } from '../config/whiteLabelConfig';
import {
  applyServiceOverrides,
  CustomServiceRecord,
  SampleTemplateRecord,
  ServiceOverrideRecord,
} from '../storage/offlineDb';

export interface PresetLegalFieldDef {
  key: string;
  label: string;
  labelNe: string;
  placeholder: string;
  placeholderNe: string;
  type: ServiceIntakeField['type'];
  defaultChecked: boolean;
}

export const PRESET_LEGAL_FIELDS: PresetLegalFieldDef[] = [
  {
    key: 'clientName',
    label: 'Client / Applicant Full Name',
    labelNe: 'सेवाग्राही / निवेदकको पूरा नाम',
    placeholder: 'e.g., Sita Kumari Thapa',
    placeholderNe: 'जस्तै: सीता कुमारी थापा',
    type: 'text',
    defaultChecked: true,
  },
  {
    key: 'citizenshipNo',
    label: 'Citizenship No. & District',
    labelNe: 'नागरिकता नं. र जारी जिल्ला',
    placeholder: 'e.g., 27-01-74-08421 (Kathmandu)',
    placeholderNe: 'जस्तै: २७-०१-७४-०८४२१ (काठमाडौं)',
    type: 'text',
    defaultChecked: true,
  },
  {
    key: 'fatherGrandfatherName',
    label: 'Father / Grandfather Name (तीन पुस्ते)',
    labelNe: 'बाबु / बाजेको नाम (तीन पुस्ते)',
    placeholder: 'e.g., Ram Bahadur / Hari Bahadur',
    placeholderNe: 'जस्तै: राम बहादुर / हरि बहादुर',
    type: 'text',
    defaultChecked: false,
  },
  {
    key: 'address',
    label: 'Permanent / Ward Address',
    labelNe: 'स्थायी / वडा ठेगाना',
    placeholder: 'e.g., Lalitpur Metropolitan City, Ward No. 3',
    placeholderNe: 'जस्तै: ललितपुर महानगरपालिका, वडा नं. ३',
    type: 'text',
    defaultChecked: true,
  },
  {
    key: 'kittaNo',
    label: 'Land Plot / Kitta No. & Area',
    labelNe: 'कित्ता नं. तथा जग्गाको क्षेत्रफल',
    placeholder: 'e.g., Kitta No. 418 (0-4-2-0)',
    placeholderNe: 'जस्तै: कित्ता नं. ४१८ (०–४–२–०)',
    type: 'text',
    defaultChecked: false,
  },
  {
    key: 'amount',
    label: 'Amount / Valuation / Rent (NPR)',
    labelNe: 'रकम / थैली / भाडा (रु.)',
    placeholder: 'e.g., 50000',
    placeholderNe: 'जस्तै: 50000',
    type: 'number',
    defaultChecked: false,
  },
  {
    key: 'targetAuthority',
    label: 'Target Office / Court / Counterparty',
    labelNe: 'पेश गर्ने कार्यालय / अदालत / दोस्रो पक्ष',
    placeholder: 'e.g., Ward Office No. 28 / District Court',
    placeholderNe: 'जस्तै: वडा कार्यालय नं. २८ / जिल्ला अदालत',
    type: 'text',
    defaultChecked: false,
  },
  {
    key: 'date',
    label: 'Document / Execution Date',
    labelNe: 'कागजात मिति',
    placeholder: 'YYYY-MM-DD',
    placeholderNe: 'YYYY-MM-DD',
    type: 'date',
    defaultChecked: false,
  },
  {
    key: 'caseNotes',
    label: 'Factual Summary & Special Clauses',
    labelNe: 'मुख्य व्यहोरा तथा विशेष शर्तहरू',
    placeholder: 'Summarize the core facts, terms, or relief requested...',
    placeholderNe: 'कागजातको मुख्य तथ्य, शर्त वा माग व्यहोरा लेख्नुहोस्...',
    type: 'textarea',
    defaultChecked: true,
  },
];

export const CUSTOM_SERVICE_CATEGORIES: {
  id: ServiceCategory;
  label: string;
  labelNe: string;
}[] = [
  { id: 'Sifaris', label: 'Sifaris (Recommendation)', labelNe: 'सिफारिस पत्र' },
  { id: 'Agreement', label: 'Agreement / Contract', labelNe: 'सम्झौता / करार' },
  { id: 'Application', label: 'Application / Nibedan', labelNe: 'निवेदन पत्र' },
  { id: 'Translation', label: 'Translation', labelNe: 'कानुनी अनुवाद' },
  { id: 'Custom', label: 'Custom Legal Service', labelNe: 'थपिएको सेवा' },
  { id: 'Civic & Court', label: 'Civic & Court', labelNe: 'नागरिक तथा अदालत' },
  { id: 'Property & Tenancy', label: 'Property & Tenancy', labelNe: 'घरजग्गा तथा बहाल' },
];

export function buildCustomServiceConfig(
  record: CustomServiceRecord
): LegalServiceConfig {
  const intakeFields: ServiceIntakeField[] =
    record.intakeFields.length > 0
      ? record.intakeFields
      : [
          {
            key: 'clientName',
            label: 'Client / Applicant Full Name',
            labelNe: 'सेवाग्राही / निवेदकको पूरा नाम',
            placeholder: 'e.g., Applicant Full Name',
            placeholderNe: 'जस्तै: निवेदकको पूरा नाम',
            defaultValue: '',
            type: 'text',
            required: true,
          },
          {
            key: 'caseNotes',
            label: 'Key Document Details',
            labelNe: 'मुख्य विवरण',
            placeholder: 'Enter factual particulars or requested terms...',
            placeholderNe: 'कागजातको मुख्य व्यहोरा वा शर्त लेख्नुहोस्...',
            defaultValue: '',
            type: 'textarea',
          },
        ];

  const requiredClientFields = intakeFields.map((f) => f.label);
  const requiredClientFieldsNe = intakeFields.map((f) => f.labelNe || f.label);
  const requiredDocuments =
    record.requiredDocuments.length > 0
      ? record.requiredDocuments
      : [
          'Copy of Nepali Citizenship Certificate / Valid ID',
          'Relevant supporting proof or reference record',
        ];
  const requiredDocumentsNe =
    record.requiredDocuments.length > 0
      ? record.requiredDocuments
      : [
          'नेपाली नागरिकता प्रमाणपत्र वा मान्य परिचयपत्रको प्रतिलिपि',
          'सम्बन्धित सहायक प्रमाण वा सन्दर्भ कागजात',
        ];

  return {
    id: record.id,
    code: record.code,
    titleEn: record.titleEn,
    titleNe: record.titleNe || record.titleEn,
    category: record.category,
    categoryNe: SERVICE_CATEGORY_LABELS_NE[record.category] ?? record.category,
    turnaround: record.turnaround || 'Same-day draft',
    turnaroundNe: record.turnaround || 'सोही दिन तयार',
    feeEstimate: record.feeEstimate || 'NPR 1,000 – 2,500',
    feeEstimateNe: record.feeEstimate || 'रु. १,००० – २,५००',
    summary:
      record.summary ||
      `Custom legal drafting service for ${record.titleEn}.`,
    summaryNe:
      record.summary ||
      `${record.titleNe || record.titleEn} का लागि तयार पारिएको कस्टम कानुनी मस्यौदा सेवा।`,
    requiredClientFields,
    requiredClientFieldsNe,
    requiredDocuments,
    requiredDocumentsNe,
    intakeFields,
    isCustom: true,
    isHidden: Boolean(record.hidden),
    generatePreview: (
      values: Record<string, string>,
      brand: WhiteLabelBrandConfig,
      clientContext?: Partial<ClientContextData>,
      outputLanguage: PreviewOutputLanguage = 'english'
    ) => {
      const isNe = outputLanguage === 'nepali';
      const client =
        values.clientName?.trim() ||
        clientContext?.fullName?.trim() ||
        (isNe ? 'निवेदक / प्रथम पक्ष' : 'Applicant / First Party');
      const citizenship =
        values.citizenshipNo?.trim() ||
        clientContext?.citizenshipNo?.trim() ||
        '';
      const address =
        values.address?.trim() || clientContext?.address?.trim() || '';
      const authority =
        values.targetAuthority?.trim() ||
        (isNe ? 'सम्बन्धित कार्यालय / दोस्रो पक्ष' : 'Concerned Office / Counterparty');
      const notes =
        values.caseNotes?.trim() ||
        clientContext?.caseNotes?.trim() ||
        (isNe
          ? 'सेवाग्राहीले उपलब्ध गराएका तथ्य र प्रमाण कागजातका आधारमा तयार गरिएको।'
          : 'Prepared strictly on client-provided facts and supporting records.');
      const dateVal =
        values.date?.trim() ||
        clientContext?.date?.trim() ||
        new Date().toISOString().slice(0, 10);

      const clauses: { title: string; detail: string }[] = [];
      for (const field of intakeFields) {
        const val = values[field.key]?.trim();
        if (val) {
          clauses.push({
            title: isNe ? field.labelNe || field.label : field.label,
            detail: val,
          });
        }
      }
      if (
        clientContext?.fatherGrandfatherName?.trim() &&
        !values.fatherGrandfatherName?.trim()
      ) {
        clauses.push({
          title: isNe ? 'तीन पुस्ते विवरण' : 'Father / Grandfather',
          detail: clientContext.fatherGrandfatherName.trim(),
        });
      }
      if (citizenship && !values.citizenshipNo?.trim()) {
        clauses.push({
          title: isNe ? 'नागरिकता नं.' : 'Citizenship No.',
          detail: citizenship,
        });
      }
      if (address && !values.address?.trim()) {
        clauses.push({
          title: isNe ? 'ठेगाना' : 'Address',
          detail: address,
        });
      }
      clauses.push({
        title: isNe ? 'तयार पार्ने कक्ष' : 'Prepared Through',
        detail: isNe
          ? `${brand.firmNameNe} (${brand.licenseNumber})`
          : `${brand.firmNameEn} (${brand.licenseNumber})`,
      });

      const paragraphs: string[] = isNe
        ? [
            `म / हामी ${client}${citizenship ? ` (नागरिकता नं. ${citizenship})` : ''}${address ? `, ठेगाना ${address} निवासी` : ''} ले मिति ${dateVal} मा यो ${record.titleNe || record.titleEn} सविनय पेश / सम्पन्न गरेको छु।`,
            `मुख्य व्यहोरा र विवरण: ${notes}`,
          ]
        : [
            `I / We, ${client}${citizenship ? ` (Citizenship No. ${citizenship})` : ''}${address ? `, residing at ${address}` : ''}, hereby submit and execute this ${record.titleEn} dated ${dateVal}.`,
            `Statement & Operative Particulars: ${notes}`,
          ];

      return {
        referenceCode: `${record.code.replace(/[^A-Z0-9]/gi, '').slice(0, 5) || 'CUS'}-${brand.licenseNumber.slice(0, 5)}`,
        headingEn: record.titleEn,
        headingNe: record.titleNe || record.titleEn,
        addressedTo: isNe ? `श्री / समक्ष: ${authority}` : `To / Before: ${authority}`,
        bodyParagraphs: paragraphs,
        clauses,
        signatoryLine: isNe
          ? `दस्तखत / निवेदक: ${client}   |   मिति: ${dateVal}`
          : `Executed / Submitted by: ${client}   |   Date: ${dateVal}`,
      };
    },
  };
}

export function mergeServicesCatalog(
  baseServices: LegalServiceConfig[],
  serviceOverrides: ServiceOverrideRecord[],
  customServices: CustomServiceRecord[],
  sampleTemplates: SampleTemplateRecord[],
  options: { includeHidden: boolean }
): LegalServiceConfig[] {
  const sampleSet = new Set(sampleTemplates.map((s) => s.serviceId));

  const builtInWithOverrides = applyServiceOverrides(
    baseServices,
    serviceOverrides
  ).map((srv) => ({
    ...srv,
    isCustom: false,
    hasSampleTemplate: sampleSet.has(srv.id),
  }));

  const overrideMap = new Map(
    serviceOverrides.map((ov) => [ov.serviceId, ov])
  );

  const customHydrated = customServices.map((rec) => {
    const hydrated = buildCustomServiceConfig(rec);
    const ov = overrideMap.get(rec.id);
    const isHidden = Boolean(rec.hidden || ov?.hidden);
    return {
      ...hydrated,
      feeEstimate: ov?.feeEstimate?.trim() || hydrated.feeEstimate,
      turnaround: ov?.turnaround?.trim() || hydrated.turnaround,
      summary: ov?.summary?.trim() || hydrated.summary,
      isHidden,
      hasSampleTemplate: sampleSet.has(rec.id),
    };
  });

  const combined = [...builtInWithOverrides, ...customHydrated];
  if (options.includeHidden) {
    return combined;
  }
  return combined.filter((srv) => !srv.isHidden);
}

export function generateNextCustomServiceCode(
  existingServices: LegalServiceConfig[]
): string {
  const customCount = existingServices.filter((s) => s.isCustom).length + 1;
  return `CUS-${String(customCount).padStart(2, '0')}`;
}
