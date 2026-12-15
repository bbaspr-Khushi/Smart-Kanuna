import { WhiteLabelBrandConfig } from './whiteLabelConfig';

export type ServiceCategory =
  | 'Civic & Court'
  | 'Property & Tenancy'
  | 'Translation'
  | 'Sifaris'
  | 'Agreement'
  | 'Application'
  | 'Custom';

export interface ClientContextData {
  fullName: string;
  citizenshipNo: string;
  fatherGrandfatherName: string;
  address: string;
  date: string;
  caseNotes: string;
}

export interface ServiceIntakeField {
  key: string;
  label: string;
  labelNe?: string;
  placeholder: string;
  placeholderNe?: string;
  defaultValue: string;
  type: 'text' | 'date' | 'number' | 'textarea' | 'select';
  options?: string[];
  optionsNe?: string[];
  required?: boolean;
}

export interface DocumentPreviewOutput {
  referenceCode: string;
  headingEn: string;
  headingNe: string;
  addressedTo: string;
  bodyParagraphs: string[];
  clauses: { title: string; detail: string }[];
  signatoryLine: string;
}

export type PreviewOutputLanguage = 'nepali' | 'english' | 'bilingual';

export interface LegalServiceConfig {
  id: string;
  code: string;
  titleEn: string;
  titleNe: string;
  category: ServiceCategory;
  categoryNe?: string;
  turnaround: string;
  turnaroundNe?: string;
  feeEstimate: string;
  feeEstimateNe?: string;
  summary: string;
  summaryNe?: string;
  requiredClientFields: string[];
  requiredClientFieldsNe?: string[];
  requiredDocuments: string[];
  requiredDocumentsNe?: string[];
  intakeFields: ServiceIntakeField[];
  isCustom?: boolean;
  isHidden?: boolean;
  hasSampleTemplate?: boolean;
  generatePreview: (
    values: Record<string, string>,
    brand: WhiteLabelBrandConfig,
    clientContext?: Partial<ClientContextData>,
    outputLanguage?: PreviewOutputLanguage
  ) => DocumentPreviewOutput;
}

function val(values: Record<string, string>, key: string, fallback: string): string {
  const raw = values[key]?.trim();
  return raw && raw.length > 0 ? raw : fallback;
}

function ctx(
  clientContext: Partial<ClientContextData> | undefined,
  key: keyof ClientContextData,
  fallback = ''
): string {
  const raw = clientContext?.[key]?.trim();
  return raw && raw.length > 0 ? raw : fallback;
}

function appendContextClauses(
  clauses: { title: string; detail: string }[],
  clientContext?: Partial<ClientContextData>,
  outputLanguage: PreviewOutputLanguage = 'english'
): { title: string; detail: string }[] {
  const lineage = ctx(clientContext, 'fatherGrandfatherName');
  const address = ctx(clientContext, 'address');
  const date = ctx(clientContext, 'date');
  const extra: { title: string; detail: string }[] = [];
  const isNe = outputLanguage === 'nepali';

  if (lineage) {
    extra.push({
      title: isNe ? 'तीन पुस्ते विवरण (बाबु / बाजे)' : 'Father / Grandfather',
      detail: lineage,
    });
  }
  if (address) {
    extra.push({
      title: isNe ? 'स्थायी ठेगाना' : 'Permanent Address',
      detail: address,
    });
  }
  if (date) {
    extra.push({
      title: isNe ? 'मस्यौदा मिति' : 'Draft Date',
      detail: date,
    });
  }
  return [...clauses, ...extra];
}

export const SERVICE_CATEGORY_LABELS_NE: Record<string, string> = {
  'Civic & Court': 'नागरिक तथा अदालत',
  'Property & Tenancy': 'घरजग्गा तथा बहाल',
  Translation: 'कानुनी अनुवाद',
  Sifaris: 'सिफारिस पत्र',
  Agreement: 'करार / सम्झौता',
  Application: 'निवेदन पत्र',
  Custom: 'थपिएको सेवा',
};

/**
 * Centralized Legal Services & Document Templates Registry
 */
export const SERVICES_CONFIG: LegalServiceConfig[] = [
  {
    id: 'sifaris',
    code: 'DOC-01',
    titleEn: 'Sifaris (Recommendation Letter)',
    titleNe: 'सिफारिस पत्र (वडा सिफारिस)',
    category: 'Civic & Court',
    categoryNe: 'नागरिक तथा अदालत',
    turnaround: 'Same-day draft',
    turnaroundNe: 'सोही दिन तयार',
    feeEstimate: 'NPR 500 – 1,500',
    feeEstimateNe: 'रु. ५०० – १,५००',
    summary:
      'Formal municipal or ward office recommendation request for residency, relationship verification, citizenship updates, or official utility clearances.',
    summaryNe:
      'बसोबास, नाता प्रमाणित, नागरिकता प्रतिलिपि, बिजुली/पानी मिटर जडान वा सरकारी कामका लागि वडा कार्यालयमा पेश गरिने औपचारिक सिफारिस निवेदन।',
    requiredClientFields: [
      'Applicant Full Name & Nepali Citizenship Number',
      'Father / Grandfather Name (तीन पुस्ते विवरण)',
      'Permanent & Current Ward Address',
      'Specific Ward Recommendation Purpose',
    ],
    requiredClientFieldsNe: [
      'निवेदकको पूरा नाम र नागरिकता नम्बर',
      'बाबु र बाजेको नाम (तीन पुस्ते विवरण)',
      'स्थायी तथा हाल बसोबास गरेको वडा ठेगाना',
      'सिफारिस लिन खोजिएको स्पष्ट प्रयोजन',
    ],
    requiredDocuments: [
      'Copy of Nepali Citizenship Certificate (नागरिकता प्रमाणपत्र)',
      'Recent passport-size photographs (2 copies)',
      'Supporting proof (Land tax receipt / Electricity bill / Birth certificate)',
    ],
    requiredDocumentsNe: [
      'नेपाली नागरिकता प्रमाणपत्रको प्रतिलिपि',
      'हालसालै खिचिएको पासपोर्ट साइजको फोटो (२ प्रति)',
      'सहायक प्रमाण (मालपोत रसिद / बिजुलीको बिल / जन्मदर्ता प्रमाणपत्र)',
    ],
    intakeFields: [
      {
        key: 'applicantName',
        label: 'Applicant Full Name',
        labelNe: 'निवेदकको पूरा नाम',
        placeholder: 'e.g., Sita Kumari Thapa',
        placeholderNe: 'जस्तै: सीता कुमारी थापा',
        defaultValue: 'सीता कुमारी थापा (Sita Kumari Thapa)',
        type: 'text',
        required: true,
      },
      {
        key: 'wardOffice',
        label: 'Municipality & Ward No.',
        labelNe: 'नगरपालिका र वडा नं.',
        placeholder: 'e.g., Kathmandu Metropolitan City, Ward No. 28',
        placeholderNe: 'जस्तै: काठमाडौं महानगरपालिका, वडा नं. २८',
        defaultValue: 'काठमाडौं महानगरपालिका, वडा नं. २८',
        type: 'text',
        required: true,
      },
      {
        key: 'sifarisPurpose',
        label: 'Recommendation Type',
        labelNe: 'सिफारिसको प्रयोजन',
        placeholder: 'Select purpose',
        placeholderNe: 'प्रयोजन छान्नुहोस्',
        defaultValue: 'स्थायी बसोबास तथा नाता प्रमाणित सिफारिस',
        type: 'select',
        options: [
          'Permanent Residency & Relationship Verification',
          'Address & Household Utility Clearance',
          'Passport / Embassy Identity Recommendation',
          'Business Location Verification',
        ],
        optionsNe: [
          'स्थायी बसोबास तथा नाता प्रमाणित सिफारिस',
          'ठेगाना तथा धारा/बिजुली जडान सिफारिस',
          'राहदानी / दूतावास परिचय सिफारिस',
          'व्यवसाय ठेगाना प्रमाणित सिफारिस',
        ],
      },
      {
        key: 'citizenshipNo',
        label: 'Citizenship No. & District',
        labelNe: 'नागरिकता नं. र जारी जिल्ला',
        placeholder: 'e.g., 27-01-74-08421 (Kathmandu)',
        placeholderNe: 'जस्तै: २७-०१-७४-०८४२१ (काठमाडौं)',
        defaultValue: '27-01-74-08421 (Kathmandu)',
        type: 'text',
      },
      {
        key: 'supportingFacts',
        label: 'Brief Supporting Details',
        labelNe: 'संक्षिप्त विवरण तथा आधार',
        placeholder: 'Describe family relation, duration of stay, or ward parcel details...',
        placeholderNe: 'बसोबास अवधि, पारिवारिक नाता वा घरजग्गा सम्बन्धी विवरण लेख्नुहोस्...',
        defaultValue:
          'विगत वि.सं. २०७५ सालदेखि हालसम्म परिवारका सदस्यहरूसहित घर नं. ४२, बागबजार मार्गमा स्थायी रूपमा बसोबास गर्दै आएको छु।',
        type: 'textarea',
      },
    ],
    generatePreview: (values, brand, clientContext, outputLanguage = 'english') => {
      const applicant = val(values, 'applicantName', ctx(clientContext, 'fullName', 'निवेदक'));
      const ward = val(values, 'wardOffice', 'स्थानीय वडा कार्यालय');
      const purpose = val(values, 'sifarisPurpose', 'आधिकारिक सिफारिस');
      const citizenship = val(
        values,
        'citizenshipNo',
        ctx(clientContext, 'citizenshipNo', 'नागरिकता विवरण')
      );
      const facts = val(
        values,
        'supportingFacts',
        ctx(clientContext, 'caseNotes', 'पेश गरिएका प्रमाण अनुसारको विवरण।')
      );
      const extraNotes = ctx(clientContext, 'caseNotes');

      if (outputLanguage === 'nepali') {
        const paragraphsNe = [
          `महोदय, उपरोक्त सम्बन्धमा म निवेदक ${applicant} (नागरिकता नं. ${citizenship}) लाई ${purpose} को प्रयोजनका लागि आधिकारिक वडा सिफारिस पत्र आवश्यक परेको हुँदा सविनय यो निवेदन पेश गरेको छु।`,
          `व्यहोरा: ${facts}`,
        ];
        if (extraNotes && extraNotes !== facts) {
          paragraphsNe.push(`थप विवरण: ${extraNotes}`);
        }
        paragraphsNe.push(
          `उक्त व्यहोरा साँचो र सत्य हो, झूठा ठहरे कानुन बमोजिम सहुँला बुझाउँला भनी आवश्यक नागरिकता तथा प्रमाण कागजातहरूको प्रतिलिपि यसै निवेदन साथ संलग्न राखी पेश गरेको छु।`
        );

        return {
          referenceCode: `SIF-${brand.licenseNumber.slice(0, 6)}`,
          headingEn: 'Application for Official Ward Recommendation (Sifaris)',
          headingNe: `विषय: ${purpose} पाउँ बारे।`,
          addressedTo: `श्रीमान् वडा अध्यक्षज्यू,\n${ward}`,
          bodyParagraphs: paragraphsNe,
          clauses: appendContextClauses(
            [
              { title: 'माग गरिएको कार्य', detail: `${purpose} का लागि वडा सिफारिस जारी गरिदिने।` },
              { title: 'मस्यौदा सहयोगी', detail: `${brand.firmNameNe} (${brand.licenseNumber})` },
            ],
            clientContext,
            'nepali'
          ),
          signatoryLine: `निवेदक: ${applicant}`,
        };
      }

      const paragraphs = [
        `I, ${applicant} (Citizenship No. ${citizenship}), respectfully submit this application requesting an official Sifaris for the purpose of ${purpose}.`,
        `Statement of Facts: ${facts}`,
      ];
      if (extraNotes && extraNotes !== facts) {
        paragraphs.push(`Additional Case Context: ${extraNotes}`);
      }
      paragraphs.push(
        `Copies of my citizenship certificate and supporting municipal records are enclosed herewith for verification. I affirm that all particulars stated above are true and accurate.`
      );

      return {
        referenceCode: `SIF-${brand.licenseNumber.slice(0, 6)}`,
        headingEn: 'Application for Official Ward Recommendation (Sifaris)',
        headingNe: 'विषय: सिफारिस पत्र पाउँ बारे (सिफारिस निवेदन)',
        addressedTo: `To the Chairperson,\n${ward}`,
        bodyParagraphs: paragraphs,
        clauses: appendContextClauses(
          [
            { title: 'Requested Action', detail: `Issue sealed Ward Sifaris for ${purpose}.` },
            { title: 'Prepared Through', detail: `${brand.firmNameEn} (${brand.licenseNumber})` },
          ],
          clientContext,
          outputLanguage
        ),
        signatoryLine: `Applicant: ${applicant}`,
      };
    },
  },
  {
    id: 'house-rent',
    code: 'DOC-02',
    titleEn: 'House Rent Agreement',
    titleNe: 'घर बहाल सम्झौता (भाडा करार)',
    category: 'Property & Tenancy',
    categoryNe: 'घरजग्गा तथा बहाल',
    turnaround: '2–4 hours',
    turnaroundNe: '२–४ घण्टा',
    feeEstimate: 'NPR 2,000 – 4,500',
    feeEstimateNe: 'रु. २,००० – ४,५००',
    summary:
      'Bilingual residential or commercial tenancy contract detailing rent schedule, utility responsibilities, notice period, and ward tax compliance.',
    summaryNe:
      'आवासीय वा व्यावसायिक घरको मासिक भाडा, बत्ती/पानी खर्च, अग्रिम सूचना अवधि र वडा कार्यालयको बहाल कर व्यवस्थासहितको पूर्ण सम्झौता।',
    requiredClientFields: [
      'Landlord & Tenant Full Legal Names',
      'Citizenship / Passport Numbers of Both Parties',
      'Property Ward, Floor & Monthly Rent (NPR)',
      'Lease Duration & Notice Period Terms',
    ],
    requiredClientFieldsNe: [
      'घरधनी र बहालवालाको पूरा कानुनी नाम',
      'दुवै पक्षको नागरिकता वा राहदानी नम्बर',
      'घर रहेको वडा, तल्ला र मासिक भाडा रकम (रु.)',
      'सम्झौता अवधि तथा छाड्नुअघिको सूचना म्याद',
    ],
    requiredDocuments: [
      'Landlord & Tenant Citizenship / Passport copies',
      'Copy of House Ownership Certificate (Lalpurja) or Tax Receipt',
      'Two witnesses with identification details',
    ],
    requiredDocumentsNe: [
      'घरधनी र बहालवाला दुवैको नागरिकता वा राहदानी प्रतिलिपि',
      'घरजग्गा धनीपुर्जा (लालपुर्जा) वा कर तिरेको रसिदको प्रतिलिपि',
      'दुवै पक्षका तर्फबाट दुई जना साक्षीको नाम र विवरण',
    ],
    intakeFields: [
      {
        key: 'landlordName',
        label: 'Landlord (Owner) Name',
        labelNe: 'घरधनी (प्रथम पक्ष) को नाम',
        placeholder: 'e.g., Hari Bahadur Shrestha',
        placeholderNe: 'जस्तै: हरि बहादुर श्रेष्ठ',
        defaultValue: 'हरि बहादुर श्रेष्ठ (Hari Bahadur Shrestha)',
        type: 'text',
        required: true,
      },
      {
        key: 'tenantName',
        label: 'Tenant Full Name',
        labelNe: 'बहालवाला (दोस्रो पक्ष) को नाम',
        placeholder: 'e.g., Anisha Karki',
        placeholderNe: 'जस्तै: अनिषा कार्की',
        defaultValue: 'अनिषा कार्की (Anisha Karki)',
        type: 'text',
        required: true,
      },
      {
        key: 'propertyLocation',
        label: 'Premises Address & Floor',
        labelNe: 'बहालमा लिने घरको ठेगाना र तल्ला',
        placeholder: 'e.g., 2nd Floor Flat, Jhamsikhel Ward-3, Lalitpur',
        placeholderNe: 'जस्तै: दोस्रो तल्ला फ्ल्याट, झम्सिखेल वडा–३, ललितपुर',
        defaultValue: 'दोस्रो तल्ला फ्ल्याट, झम्सिखेल वडा–३, ललितपुर',
        type: 'text',
      },
      {
        key: 'monthlyRent',
        label: 'Monthly Rent (NPR)',
        labelNe: 'मासिक भाडा रकम (रु.)',
        placeholder: 'e.g., 35000',
        placeholderNe: 'जस्तै: 35000',
        defaultValue: '35000',
        type: 'number',
      },
      {
        key: 'leaseTerm',
        label: 'Term & Notice Period',
        labelNe: 'सम्झौता अवधि र पूर्वसूचना म्याद',
        placeholder: 'e.g., 24 Months · 60 Days Prior Written Notice',
        placeholderNe: 'जस्तै: २४ महिना · ६० दिनको पूर्व लिखित सूचना',
        defaultValue: '२४ महिना · ६० दिनको पूर्व लिखित सूचना',
        type: 'text',
      },
    ],
    generatePreview: (values, brand, clientContext, outputLanguage = 'english') => {
      const landlord = val(values, 'landlordName', 'घरधनी');
      const tenant = val(values, 'tenantName', ctx(clientContext, 'fullName', 'बहालवाला'));
      const location = val(values, 'propertyLocation', ctx(clientContext, 'address', 'बहालमा लिइएको स्थान'));
      const rent = val(values, 'monthlyRent', '35000');
      const term = val(values, 'leaseTerm', '२४ महिना · ६० दिनको सूचना');
      const extraNotes = ctx(clientContext, 'caseNotes');

      if (outputLanguage === 'nepali') {
        const paragraphsNe = [
          `प्रथम पक्ष घरधनी श्री ${landlord} र दोस्रो पक्ष बहालवाला श्री ${tenant} बीच प्रचलित मुलुकी देवानी संहिता, २०७४ को बहाल सम्बन्धी व्यवस्थाको अधीनमा रही ${location} स्थित घर/कक्ष बहालमा लिनेदिने विषयमा यो सम्झौता सम्पन्न गरिएको छ।`,
          `यस सम्झौता बमोजिम दोस्रो पक्षले मासिक बहाल रकम रु. ${Number(rent || 0).toLocaleString()} प्रत्येक नेपाली महिनाको ५ गतेभित्र प्रथम पक्षलाई बुझाउनुपर्नेछ तथा स्थानीय तहको नियमानुसार बहाल कर व्यवस्थापन गरिनेछ।`,
        ];
        if (extraNotes) {
          paragraphsNe.push(`विशेष शर्त तथा विवरण: ${extraNotes}`);
        }

        return {
          referenceCode: `HRA-${brand.licenseNumber.slice(0, 6)}`,
          headingEn: 'Residential / Commercial House Rent Agreement',
          headingNe: 'घर बहाल करारनामा (भाडा सम्झौता)',
          addressedTo: `प्रथम पक्ष (घरधनी): ${landlord}\nदोस्रो पक्ष (बहालवाला): ${tenant}`,
          bodyParagraphs: paragraphsNe,
          clauses: appendContextClauses(
            [
              { title: 'अवधि तथा पूर्वसूचना', detail: term },
              {
                title: 'बिजुली, पानी तथा मर्मत',
                detail: 'सब–मिटर रिडिङ अनुसारको बिजुली, खानेपानी तथा इन्टरनेट शुल्क दोस्रो पक्षले मासिक रूपमा भुक्तानी गर्नेछ।',
              },
              {
                title: 'मस्यौदा तथा कानुनी परामर्श',
                detail: `${brand.firmNameNe} · ${brand.principalNameNe}`,
              },
            ],
            clientContext,
            'nepali'
          ),
          signatoryLine: `प्रथम पक्ष: ${landlord}   |   दोस्रो पक्ष: ${tenant}`,
        };
      }

      const paragraphs = [
        `Whereas the First Party is the lawful owner of the premises located at ${location}, and the Second Party desires to occupy the said premises on lease under the prevailing Muluki Civil Code, 2074.`,
        `Both parties mutually agree to a monthly rent of NPR ${Number(rent || 0).toLocaleString()} payable on or before the 5th day of each Nepali calendar month, subject to municipal rental tax regulations.`,
      ];
      if (extraNotes) {
        paragraphs.push(`Special Stipulations & Notes: ${extraNotes}`);
      }

      return {
        referenceCode: `HRA-${brand.licenseNumber.slice(0, 6)}`,
        headingEn: 'Residential / Commercial House Rent Agreement',
        headingNe: 'घर बहाल करारनामा (भाडा सम्झौता)',
        addressedTo: `Executed between ${landlord} (First Party / Landlord) and ${tenant} (Second Party / Tenant)`,
        bodyParagraphs: paragraphs,
        clauses: appendContextClauses(
          [
            { title: 'Lease Duration & Exit', detail: term },
            {
              title: 'Utilities & Maintenance',
              detail: 'Electricity, water, and internet usage shall be settled monthly as per sub-meter readings.',
            },
            {
              title: 'Drafted & Reviewed By',
              detail: `${brand.firmNameEn} · ${brand.principalNameEn}`,
            },
          ],
          clientContext,
          outputLanguage
        ),
        signatoryLine: `First Party: ${landlord}   |   Second Party: ${tenant}`,
      };
    },
  },
  {
    id: 'waresnama',
    code: 'DOC-03',
    titleEn: 'Waresnama (Power of Attorney)',
    titleNe: 'अधिकृत वारेसनामा (अख्तियारनामा)',
    category: 'Civic & Court',
    categoryNe: 'नागरिक तथा अदालत',
    turnaround: 'Same-day draft',
    turnaroundNe: 'सोही दिन तयार',
    feeEstimate: 'NPR 2,500 – 5,000',
    feeEstimateNe: 'रु. २,५०० – ५,०००',
    summary:
      'Court-compliant authorization empowering a trusted representative to appear in legal proceedings, manage property records, or execute filings.',
    summaryNe:
      'अदालती मुद्दा, मालपोत, जग्गा नामसारी वा सरकारी कार्यालयको काममा विश्वसनीय व्यक्तिलाई प्रतिनिधित्व गर्न अधिकार दिने कानुनी लिखत।',
    requiredClientFields: [
      'Grantor (Principal) Full Name & Citizenship No.',
      'Appointed Representative (Wares) Full Name',
      'Three-Generation Lineage & Permanent Address',
      'Court Case No. or Land Parcel (Kitta) Mandate',
    ],
    requiredClientFieldsNe: [
      'वारेस दिने व्यक्तिको पूरा नाम र नागरिकता नम्बर',
      'नियुक्त वारेस (प्रतिनिधि) को पूरा नाम',
      'तीन पुस्ते विवरण र स्थायी ठेगाना',
      'मुद्दा नम्बर वा जग्गाको कित्ता नम्बर तथा अख्तियारी क्षेत्र',
    ],
    requiredDocuments: [
      'Citizenship / Passport of Grantor (Waresdine) and Attorney (Wares)',
      'Case number / Land parcel (Kitta) number details',
      'Two witnesses and recent passport photographs',
    ],
    requiredDocumentsNe: [
      'वारेस दिने र वारेस बस्ने दुवैको नागरिकता वा राहदानी प्रतिलिपि',
      'सम्बन्धित मुद्दा नम्बर वा जग्गाको लालपुर्जा / कित्ता नं. विवरण',
      'दुई जना साक्षी र हालसालैको पासपोर्ट साइज फोटो',
    ],
    intakeFields: [
      {
        key: 'grantorName',
        label: 'Grantor (Principal) Name',
        labelNe: 'वारेस दिने (मूल व्यक्ति) को नाम',
        placeholder: 'e.g., Bikash Raj Pant',
        placeholderNe: 'जस्तै: विकास राज पन्त',
        defaultValue: 'विकास राज पन्त (Bikash Raj Pant)',
        type: 'text',
        required: true,
      },
      {
        key: 'attorneyName',
        label: 'Appointed Attorney (Wares) Name',
        labelNe: 'नियुक्त वारेसको नाम',
        placeholder: 'e.g., Pradeep Kumar Pant',
        placeholderNe: 'जस्तै: प्रदीप कुमार पन्त',
        defaultValue: 'प्रदीप कुमार पन्त (Pradeep Kumar Pant)',
        type: 'text',
        required: true,
      },
      {
        key: 'waresnamaType',
        label: 'Authorization Scope',
        labelNe: 'वारेसनामाको किसिम',
        placeholder: 'Select scope',
        placeholderNe: 'किसिम छान्नुहोस्',
        defaultValue: 'अधिकृत वारेसनामा (Authorized Power of Attorney)',
        type: 'select',
        options: [
          'Authorized Power of Attorney (अधिकृत वारेसनामा)',
          'Court Litigation Representation (अदालती वारेसनामा)',
          'Land Revenue & Transfer Mandate (मालपोत सम्बन्धी)',
        ],
        optionsNe: [
          'अधिकृत वारेसनामा (Authorized Power of Attorney)',
          'अदालती वारेसनामा (Court Litigation)',
          'मालपोत तथा जग्गा नामसारी सम्बन्धी वारेसनामा',
        ],
      },
      {
        key: 'authorityDetails',
        label: 'Specific Powers & Parcel / Case Reference',
        labelNe: 'दिइएको अधिकार र कित्ता / मुद्दा विवरण',
        placeholder: 'Specify court case no., kitta no., or bank/office authority...',
        placeholderNe: 'अदालत, मालपोत, कित्ता नं. वा बैंक कार्यको स्पष्ट विवरण लेख्नुहोस्...',
        defaultValue:
          'काठमाडौं जिल्ला अदालत तथा मालपोत कार्यालय कलंकीमा कित्ता नं. ४१८ सम्बन्धी निवेदन पेश गर्न, तारेख थाम्न र नक्कल बुझिलिन अख्तियारी दिइएको।',
        type: 'textarea',
      },
    ],
    generatePreview: (values, brand, clientContext, outputLanguage = 'english') => {
      const grantor = val(values, 'grantorName', ctx(clientContext, 'fullName', 'वारेस दिने'));
      const attorney = val(values, 'attorneyName', 'नियुक्त वारेस');
      const scope = val(values, 'waresnamaType', 'अधिकृत वारेसनामा');
      const details = val(
        values,
        'authorityDetails',
        ctx(clientContext, 'caseNotes', 'कानुनी तथा प्रशासनिक कार्यको अख्तियारी।')
      );
      const citizenship = ctx(clientContext, 'citizenshipNo');
      const extraNotes = ctx(clientContext, 'caseNotes');

      if (outputLanguage === 'nepali') {
        const paragraphsNe = [
          `म ${grantor}${citizenship ? ` (नागरिकता नं. ${citizenship})` : ''} कार्यव्यस्तता तथा व्यक्तिगत कारणले स्वयं उपस्थित हुन नसक्ने भएकोले प्रचलित मुलुकी देवानी कार्यविधि संहिता बमोजिम श्री ${attorney} लाई मेरो तर्फबाट काम गर्नका लागि यो ${scope} प्रदान गर्दछु।`,
          `अख्तियारीको क्षेत्र: ${details}`,
        ];
        if (extraNotes && extraNotes !== details) {
          paragraphsNe.push(`थप निर्देशन: ${extraNotes}`);
        }
        paragraphsNe.push(
          `यस वारेसनामाको सीमाभित्र रही मेरा नियुक्त वारेसले कानुन बमोजिम गरेको सम्पूर्ण कार्य म स्वयंले गरेसरह मञ्जुर र मान्य हुने व्यहोरा प्रमाणित गर्दछु।`
        );

        return {
          referenceCode: `WAR-${brand.licenseNumber.slice(0, 6)}`,
          headingEn: `Deed of ${scope}`,
          headingNe: `अधिकृत वारेसनामा लिखत (${scope})`,
          addressedTo: `वारेस दिने: ${grantor}  →  नियुक्त वारेस: ${attorney}`,
          bodyParagraphs: paragraphsNe,
          clauses: appendContextClauses(
            [
              { title: 'मान्यता तथा बदर', detail: 'कार्य सम्पन्न नभएसम्म वा लिखित रूपमा बदर नगरेसम्म लागू रहनेछ।' },
              { title: 'मस्यौदा कक्ष', detail: `${brand.firmNameNe} (${brand.licenseNumber})` },
            ],
            clientContext,
            'nepali'
          ),
          signatoryLine: `वारेस दिने: ${grantor}   |   वारेस: ${attorney}`,
        };
      }

      const paragraphs = [
        `I, ${grantor}${citizenship ? ` (Citizenship No. ${citizenship})` : ''}, being unable to attend in person due to professional and travel commitments, hereby appoint ${attorney} as my lawful representative pursuant to the Muluki Civil Procedure Code.`,
        `Scope of Mandate: ${details}`,
      ];
      if (extraNotes && extraNotes !== details) {
        paragraphs.push(`Instruction Notes: ${extraNotes}`);
      }
      paragraphs.push(
        `Acts lawfully performed by the said representative within this written authorization shall be binding upon me as if executed personally.`
      );

      return {
        referenceCode: `WAR-${brand.licenseNumber.slice(0, 6)}`,
        headingEn: `Deed of ${scope}`,
        headingNe: 'अधिकृत वारेसनामा लिखत',
        addressedTo: `From ${grantor} (Grantor) to ${attorney} (Appointed Representative / Wares)`,
        bodyParagraphs: paragraphs,
        clauses: appendContextClauses(
          [
            { title: 'Validity & Revocation', detail: 'Remains valid until task completion or formal written revocation.' },
            { title: 'Verification Counsel', detail: `${brand.firmNameEn} (${brand.licenseNumber})` },
          ],
          clientContext,
          outputLanguage
        ),
        signatoryLine: `Grantor: ${grantor}   |   Representative: ${attorney}`,
      };
    },
  },
  {
    id: 'nibedan',
    code: 'DOC-04',
    titleEn: 'Nibedan (Legal Petition)',
    titleNe: 'निवेदन पत्र (कानुनी तथा प्रशासनिक)',
    category: 'Civic & Court',
    categoryNe: 'नागरिक तथा अदालत',
    turnaround: 'Same-day draft',
    turnaroundNe: 'सोही दिन तयार',
    feeEstimate: 'NPR 1,000 – 3,000',
    feeEstimateNe: 'रु. १,००० – ३,०००',
    summary:
      'Structured formal petition addressed to District Courts, CDO offices, Police departments, or administrative authorities with clear relief prayers.',
    summaryNe:
      'जिल्ला अदालत, जिल्ला प्रशासन कार्यालय, प्रहरी वा सरकारी निकायमा स्पष्ट मागदाबी र तथ्यसहित पेश गरिने औपचारिक निवेदन पत्र।',
    requiredClientFields: [
      'Petitioner Full Name & Citizenship Reference',
      'Target Court or Administrative Office Name',
      'Factual Chronology & Relief Sought',
      'Contact Address & Filing Date',
    ],
    requiredClientFieldsNe: [
      'निवेदकको पूरा नाम र नागरिकता विवरण',
      'निवेदन पेश गरिने अदालत वा सरकारी कार्यालयको नाम',
      'घटनाको तथ्य र माग गरिएको निर्णय / राहत',
      'सम्पर्क ठेगाना र पेश गर्ने मिति',
    ],
    requiredDocuments: [
      'Applicant Citizenship / Entity Registration Certificate',
      'Chronological evidence or prior notice copies',
      'Applicable statutory stamp / court fee receipt',
    ],
    requiredDocumentsNe: [
      'निवेदकको नागरिकता वा संस्था दर्ता प्रमाणपत्र',
      'सम्बन्धित प्रमाण, रसिद वा पूर्व सूचनाका प्रतिलिपिहरू',
      'नियमानुसार लाग्ने टिकट वा दस्तुर रसिद',
    ],
    intakeFields: [
      {
        key: 'petitionerName',
        label: 'Petitioner Full Name',
        labelNe: 'निवेदकको पूरा नाम',
        placeholder: 'e.g., Laxmi Devi Bhandari',
        placeholderNe: 'जस्तै: लक्ष्मी देवी भण्डारी',
        defaultValue: 'लक्ष्मी देवी भण्डारी (Laxmi Devi Bhandari)',
        type: 'text',
        required: true,
      },
      {
        key: 'authorityName',
        label: 'Target Court or Office',
        labelNe: 'पेश गरिने कार्यालय वा अदालत',
        placeholder: 'e.g., District Administration Office, Kathmandu',
        placeholderNe: 'जस्तै: जिल्ला प्रशासन कार्यालय, काठमाडौं',
        defaultValue: 'जिल्ला प्रशासन कार्यालय, काठमाडौं',
        type: 'text',
        required: true,
      },
      {
        key: 'subjectLine',
        label: 'Petition Subject',
        labelNe: 'निवेदनको विषय',
        placeholder: 'e.g., Request for Certified Copy & Record Correction',
        placeholderNe: 'जस्तै: प्रमाणित प्रतिलिपि तथा अभिलेख सच्याई पाउँ बारे',
        defaultValue: 'प्रमाणित प्रतिलिपि तथा अभिलेख सच्याई पाउँ बारे',
        type: 'text',
      },
      {
        key: 'prayerDetails',
        label: 'Grounds & Relief Requested',
        labelNe: 'व्यहोरा तथा मागदाबी',
        placeholder: 'Summarize the grievance and exact order or relief sought...',
        placeholderNe: 'समस्याको आधार र कार्यालयबाट चाहेको स्पष्ट निर्णय लेख्नुहोस्...',
        defaultValue:
          'पुरानो अभिलेखमा नामको हिज्जे प्राविधिक त्रुटिवश फरक पर्न गएको हुँदा संलग्न नागरिकता र शैक्षिक प्रमाणपत्र बमोजिम अभिलेख सच्याई प्रमाणित प्रतिलिपि उपलब्ध गराई पाउँ।',
        type: 'textarea',
      },
    ],
    generatePreview: (values, brand, clientContext, outputLanguage = 'english') => {
      const petitioner = val(values, 'petitionerName', ctx(clientContext, 'fullName', 'निवेदक'));
      const authority = val(values, 'authorityName', 'सम्बन्धित अधिकारीज्यू');
      const subject = val(values, 'subjectLine', 'निवेदन');
      const prayer = val(
        values,
        'prayerDetails',
        ctx(clientContext, 'caseNotes', 'निवेदन व्यहोरा।')
      );
      const citizenship = ctx(clientContext, 'citizenshipNo');
      const extraNotes = ctx(clientContext, 'caseNotes');

      if (outputLanguage === 'nepali') {
        const paragraphsNe = [
          `महोदय, उपरोक्त विषयमा म निवेदक ${petitioner}${citizenship ? ` (नागरिकता नं. ${citizenship})` : ''} सविनय निवेदन गर्दछु कि देहायको तथ्य र प्रमाणका आधारमा आवश्यक कारबाही गरिपाऊँ।`,
          `व्यहोरा र माग: ${prayer}`,
        ];
        if (extraNotes && extraNotes !== prayer) {
          paragraphsNe.push(`थप प्रसंग: ${extraNotes}`);
        }
        paragraphsNe.push(
          `तसर्थ, संलग्न प्रमाण कागजातहरूको अध्ययन गरी यथाशीघ्र न्यायिक तथा प्रशासनिक निकास प्रदान गरिदिनुहुन विनम्र अनुरोध गर्दछु।`
        );

        return {
          referenceCode: `NIB-${brand.licenseNumber.slice(0, 6)}`,
          headingEn: `Formal Petition (Nibedan) — ${subject}`,
          headingNe: `विषय: ${subject}।`,
          addressedTo: `श्रीमान् समक्ष,\n${authority}`,
          bodyParagraphs: paragraphsNe,
          clauses: appendContextClauses(
            [
              { title: 'संलग्न प्रमाण', detail: 'स्व-प्रमाणित परिचयपत्र तथा आवश्यक प्रमाण कागजातहरू।' },
              { title: 'मस्यौदा सहयोग', detail: `${brand.firmNameNe} · ${brand.contact.phone}` },
            ],
            clientContext,
            'nepali'
          ),
          signatoryLine: `भवदीय निवेदक: ${petitioner}`,
        };
      }

      const paragraphs = [
        `Respected Sir/Madam, I, ${petitioner}${citizenship ? ` (Citizenship No. ${citizenship})` : ''}, respectfully present this formal Nibedan setting out the factual background and statutory grounds for relief.`,
        `Submission & Relief Sought: ${prayer}`,
      ];
      if (extraNotes && extraNotes !== prayer) {
        paragraphs.push(`Additional Case Context: ${extraNotes}`);
      }
      paragraphs.push(
        `Therefore, I humbly pray that this honorable office review the enclosed supporting records and pass an appropriate order at the earliest convenience.`
      );

      return {
        referenceCode: `NIB-${brand.licenseNumber.slice(0, 6)}`,
        headingEn: `Formal Petition (Nibedan) — ${subject}`,
        headingNe: 'माननीय / श्रीमान् समक्ष पेश गरिएको निवेदन पत्र',
        addressedTo: `Before the ${authority}`,
        bodyParagraphs: paragraphs,
        clauses: appendContextClauses(
          [
            { title: 'Enclosures', detail: 'Self-attested identity proof and supporting annexures.' },
            { title: 'Legal Assistance', detail: `${brand.firmNameEn} · ${brand.contact.phone}` },
          ],
          clientContext,
          outputLanguage
        ),
        signatoryLine: `Respectfully submitted by: ${petitioner}`,
      };
    },
  },
  {
    id: 'legal-translation',
    code: 'DOC-05',
    titleEn: 'Certified Legal Translation',
    titleNe: 'प्रमाणित कानुनी अनुवाद',
    category: 'Translation',
    categoryNe: 'कानुनी अनुवाद',
    turnaround: '24 hours',
    turnaroundNe: '२४ घण्टाभित्र',
    feeEstimate: 'NPR 800 / page',
    feeEstimateNe: 'रु. ८०० / पृष्ठ',
    summary:
      'Verified Nepali-to-English and English-to-Nepali legal translation for immigration, visa filings, court exhibits, Lalpurja deeds, and corporate charters.',
    summaryNe:
      'भिसा, अध्यागमन, दूतावास, अदालत वा वैदेशिक अध्ययनका लागि लालपुर्जा, नागरिकता र सरकारी कागजातको शुद्ध प्रमाणित अनुवाद सेवा।',
    requiredClientFields: [
      'Passport-Exact English Name Spelling',
      'Translation Language Direction (NE ↔ EN)',
      'Source Document Category & Page Count',
      'Intended Embassy, Court, or Institutional Use',
    ],
    requiredClientFieldsNe: [
      'राहदानी (Passport) अनुसारको अङ्ग्रेजी नाम र हिज्जे',
      'अनुवाद भाषा दिशा (नेपाली ↔ अङ्ग्रेजी)',
      'मूल कागजातको प्रकार र पृष्ठ संख्या',
      'प्रयोग हुने दूतावास, अदालत वा संस्था',
    ],
    requiredDocuments: [
      'Clear scan or original document to be translated',
      'Spelling preference matching passport (for Nepali names & places)',
    ],
    requiredDocumentsNe: [
      'अनुवाद गर्नुपर्ने कागजातको स्पष्ट प्रति वा स्क्यान',
      'राहदानी अनुसारको नाम र स्थानको सही अङ्ग्रेजी हिज्जे',
    ],
    intakeFields: [
      {
        key: 'clientName',
        label: 'Document Holder Name (As on Passport)',
        labelNe: 'कागजात धनीको नाम (राहदानी अनुसार)',
        placeholder: 'e.g., Niraj Rajbhandari',
        placeholderNe: 'जस्तै: निरज राजभण्डारी (Niraj Rajbhandari)',
        defaultValue: 'निरज राजभण्डारी (Niraj Rajbhandari)',
        type: 'text',
        required: true,
      },
      {
        key: 'direction',
        label: 'Translation Direction',
        labelNe: 'अनुवाद भाषा दिशा',
        placeholder: 'Select language pair',
        placeholderNe: 'भाषा छान्नुहोस्',
        defaultValue: 'नेपालीबाट अङ्ग्रेजी (प्रमाणित)',
        type: 'select',
        options: [
          'Nepali to English (Certified)',
          'English to Nepali (Certified)',
          'Dual-Column Bilingual Verification',
        ],
        optionsNe: [
          'नेपालीबाट अङ्ग्रेजी (प्रमाणित)',
          'अङ्ग्रेजीबाट नेपाली (प्रमाणित)',
          'दुवै भाषामा तुलनात्मक प्रमाणीकरण',
        ],
      },
      {
        key: 'documentType',
        label: 'Source Document Category',
        labelNe: 'मूल कागजातको विवरण',
        placeholder: 'e.g., Land Ownership Certificate (Lalpurja) & Tax Clearance',
        placeholderNe: 'जस्तै: जग्गाधनी प्रमाणपुर्जा (लालपुर्जा) र कर चुक्ता',
        defaultValue: 'जग्गाधनी प्रमाणपुर्जा (लालपुर्जा) र कर चुक्ता',
        type: 'text',
      },
      {
        key: 'pageCount',
        label: 'Estimated Page Count',
        labelNe: 'अनुमानित पृष्ठ संख्या',
        placeholder: 'e.g., 4',
        placeholderNe: 'जस्तै: 4',
        defaultValue: '4',
        type: 'number',
      },
      {
        key: 'destinationUse',
        label: 'Intended Submission Purpose',
        labelNe: 'पेश गरिने प्रयोजन',
        placeholder: 'e.g., Embassy Visa Filing / Foreign University / Supreme Court',
        placeholderNe: 'जस्तै: दूतावास भिसा आवेदन / वैदेशिक विश्वविद्यालय',
        defaultValue: 'दूतावास भिसा तथा आर्थिक प्रायोजन आवेदन',
        type: 'text',
      },
    ],
    generatePreview: (values, brand, clientContext, outputLanguage = 'english') => {
      const client = val(values, 'clientName', ctx(clientContext, 'fullName', 'सेवाग्राही'));
      const direction = val(values, 'direction', 'नेपालीबाट अङ्ग्रेजी');
      const docType = val(values, 'documentType', 'आधिकारिक कानुनी कागजात');
      const pages = val(values, 'pageCount', '2');
      const purpose = val(values, 'destinationUse', 'आधिकारिक प्रयोजन');
      const extraNotes = ctx(clientContext, 'caseNotes');

      if (outputLanguage === 'nepali') {
        const paragraphsNe = [
          `यस कार्य आदेश मार्फत "${docType}" (${pages} पृष्ठ) को ${direction} कानुनी अनुवाद राहदानी अनुसारको शुद्ध हिज्जे र आधिकारिक कानुनी शब्दावलीको पालना सहित दर्ता गरिएको छ।`,
          `${brand.contact.officeAddressNe} मा मूल वा स्पष्ट स्क्यान प्रति प्राप्त भएपछि प्रमाणित अनुवादमा अनुवादक तथा अधिवक्ताको सही–छाप सहित उपलब्ध गराइनेछ।`,
        ];
        if (extraNotes) {
          paragraphsNe.push(`हिज्जे तथा विशेष टिपोट: ${extraNotes}`);
        }

        return {
          referenceCode: `TRN-${brand.licenseNumber.slice(0, 6)}`,
          headingEn: 'Certificate of Legal Translation Intake & Scope',
          headingNe: 'प्रमाणित कानुनी अनुवाद कार्य आदेश',
          addressedTo: `सेवाग्राही: ${client} · प्रयोजन: ${purpose}`,
          bodyParagraphs: paragraphsNe,
          clauses: appendContextClauses(
            [
              { title: 'भाषा जोडी', detail: direction },
              { title: 'अनुमानित पृष्ठ', detail: `${pages} मानक कानुनी पृष्ठ` },
              { title: 'प्रमाणित गर्ने कक्ष', detail: `${brand.firmNameNe} (${brand.licenseNumber})` },
            ],
            clientContext,
            'nepali'
          ),
          signatoryLine: `सेवाग्राही: ${client}   |   कार्यालय: ${brand.firmNameNe}`,
        };
      }

      const paragraphs = [
        `This work order logs a ${direction} legal translation request covering "${docType}" (${pages} page(s)) under strict terminology fidelity and passport-matched transliteration.`,
        `Upon submission of clear scans or originals at ${brand.contact.officeAddressEn}, the certified translation will be sealed with translator attestation and advocate verification.`,
      ];
      if (extraNotes) {
        paragraphs.push(`Transliteration / Spelling Notes: ${extraNotes}`);
      }

      return {
        referenceCode: `TRN-${brand.licenseNumber.slice(0, 6)}`,
        headingEn: 'Certificate of Legal Translation Intake & Scope',
        headingNe: 'प्रमाणित कानुनी अनुवाद कार्य आदेश',
        addressedTo: `Prepared for ${client} · Intended Use: ${purpose}`,
        bodyParagraphs: paragraphs,
        clauses: appendContextClauses(
          [
            { title: 'Language Pair', detail: direction },
            { title: 'Estimated Volume', detail: `${pages} standard legal page(s)` },
            { title: 'Certifying Practice', detail: `${brand.firmNameEn} (${brand.licenseNumber})` },
          ],
          clientContext,
          outputLanguage
        ),
        signatoryLine: `Client Reference: ${client}   |   Practice: ${brand.firmNameEn}`,
      };
    },
  },
];
